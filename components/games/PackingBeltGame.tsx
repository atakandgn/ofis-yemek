import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { themedConfettiColors } from "../../utils/themedConfetti";
import { CheckCircle2, Clock3, PackageCheck, ShieldCheck, SkipForward, Trophy } from "lucide-react";
import GameImpactOverlay from "./GameImpactOverlay";
import GameSoundButton from "./GameSoundButton";
import MiniGameResult from "./MiniGameResult";
import { createSeededRandom, type MiniGameProps } from "./gameTypes";
import { useGameFeedback } from "./useGameFeedback";
import { useGameScoreSubmission } from "./useGameScoreSubmission";

interface Product {
  id: string;
  name: string;
  emoji: string;
}

const PRODUCTS: readonly Product[] = [
  { id: "doner", name: "Döner", emoji: "🥙" },
  { id: "pizza", name: "Pizza", emoji: "🍕" },
  { id: "burger", name: "Burger", emoji: "🍔" },
  { id: "wrap", name: "Dürüm", emoji: "🌯" },
  { id: "salad", name: "Salata", emoji: "🥗" },
  { id: "ayran", name: "Ayran", emoji: "🥛" },
];
const TARGET_ORDERS = 10;

const shuffle = <T,>(items: readonly T[], random: () => number): T[] => {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [next[index], next[target]] = [next[target], next[index]];
  }
  return next;
};

function createOptions(required: Product, random: () => number): Product[] {
  return shuffle([
    required,
    ...shuffle(PRODUCTS.filter((product) => product.id !== required.id), random).slice(0, 2),
  ], random);
}

const PackingBeltGame: React.FC<MiniGameProps> = ({
  boostId,
  soundEnabled,
  onToggleSound,
  onChooseGame,
  onGoToOrder,
  challenge,
}) => {
  const challengeMode = Boolean(challenge);
  const challengeStartsAt = challenge?.startsAt ?? null;
  const challengeEndsAt = challenge?.endsAt ?? null;
  const challengeSeed = challenge?.seed ?? null;
  const durationMs = boostId === "ayran" ? 23_000 : 20_000;
  const ticketDurationMs = boostId === "focus" ? 2_250 : 1_800;
  const correctPoints = boostId === "focus" ? 12 : 10;
  const initialProduct = PRODUCTS[0];

  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<"countdown" | "playing" | "result">(challengeMode ? "countdown" : "playing");
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [correctOrders, setCorrectOrders] = useState(0);
  const [requiredProduct, setRequiredProduct] = useState<Product>(initialProduct);
  const [options, setOptions] = useState<Product[]>(() => createOptions(initialProduct, Math.random));
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [shieldAvailable, setShieldAvailable] = useState(boostId === "doner");
  const [feedback, setFeedback] = useState("Fişteki ürünü bul ve pakete gönder!");
  const [won, setWon] = useState(false);

  const gameAreaRef = useRef<HTMLDivElement>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const ticketTimeoutRef = useRef<number | null>(null);
  const nextRoundTimeoutRef = useRef<number | null>(null);
  const focusTimeoutRef = useRef<number | null>(null);
  const deadlineRef = useRef(0);
  const scoreRef = useRef(0);
  const roundRef = useRef(1);
  const correctOrdersRef = useRef(0);
  const requiredProductRef = useRef<Product>(initialProduct);
  const shieldAvailableRef = useRef(boostId === "doner");
  const roundLockedRef = useRef(false);
  const gameEndedRef = useRef(false);
  const expireTicketRef = useRef<() => void>(() => undefined);
  const randomRef = useRef(Math.random);
  const challengeFinishRef = useRef(challenge?.onFinish);
  challengeFinishRef.current = challenge?.onFinish;
  const { impact, triggerDamage, playSuccess, clearImpact } =
    useGameFeedback(soundEnabled, "packing", phase === "playing");
  const {
    submission,
    submit: submitScore,
    retry: retryScore,
    reset: resetScoreSubmission,
  } = useGameScoreSubmission("packing", boostId);

  const clearTimers = useCallback(() => {
    if (timerIntervalRef.current !== null) window.clearInterval(timerIntervalRef.current);
    if (ticketTimeoutRef.current !== null) window.clearTimeout(ticketTimeoutRef.current);
    if (nextRoundTimeoutRef.current !== null) window.clearTimeout(nextRoundTimeoutRef.current);
    if (focusTimeoutRef.current !== null) window.clearTimeout(focusTimeoutRef.current);
    timerIntervalRef.current = null;
    ticketTimeoutRef.current = null;
    nextRoundTimeoutRef.current = null;
    focusTimeoutRef.current = null;
  }, []);

  const finishGame = useCallback(
    (didWin: boolean) => {
      if (gameEndedRef.current) return;
      gameEndedRef.current = true;
      clearTimers();
      setWon(didWin);
      setPhase("result");
      if (challengeMode) challengeFinishRef.current?.(scoreRef.current);
      else void submitScore(scoreRef.current);
      if (didWin && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        confetti({
          particleCount: 100,
          spread: 95,
          origin: { x: 0.5, y: 0.58 },
          colors: themedConfettiColors(["#0ea5e9", "#6366f1", "#10b981", "#f59e0b"]),
          zIndex: 1400,
          disableForReducedMotion: true,
        });
      }
    },
    [challengeMode, clearTimers, submitScore],
  );

  const startRound = useCallback(
    (nextRound: number) => {
      if (gameEndedRef.current) return;
      if (nextRound > TARGET_ORDERS) {
        finishGame(correctOrdersRef.current === TARGET_ORDERS);
        return;
      }
      const nextRequired = PRODUCTS[Math.floor(randomRef.current() * PRODUCTS.length)];
      roundRef.current = nextRound;
      requiredProductRef.current = nextRequired;
      roundLockedRef.current = false;
      setRound(nextRound);
      setRequiredProduct(nextRequired);
      setOptions(createOptions(nextRequired, randomRef.current));
      if (ticketTimeoutRef.current !== null) window.clearTimeout(ticketTimeoutRef.current);
      ticketTimeoutRef.current = window.setTimeout(
        () => expireTicketRef.current(),
        ticketDurationMs,
      );
    },
    [finishGame, ticketDurationMs],
  );

  const applyPenalty = useCallback(
    (message: string) => {
      if (boostId === "doner" && shieldAvailableRef.current) {
        shieldAvailableRef.current = false;
        setShieldAvailable(false);
        setFeedback("🛡️ Döner Zırhı hatalı paketi engelledi!");
        triggerDamage(true);
      } else {
        const nextScore = Math.max(0, scoreRef.current - 5);
        scoreRef.current = nextScore;
        setScore(nextScore);
        setFeedback(message);
        triggerDamage(false);
      }
    },
    [boostId, triggerDamage],
  );

  const finishRound = useCallback(
    (delay = 300) => {
      nextRoundTimeoutRef.current = window.setTimeout(
        () => startRound(roundRef.current + 1),
        delay,
      );
    },
    [startRound],
  );

  const expireTicket = useCallback(() => {
    if (gameEndedRef.current || roundLockedRef.current) return;
    roundLockedRef.current = true;
    applyPenalty("⌛ Ürün banttan geçti! 5 puan gitti.");
    finishRound();
  }, [applyPenalty, finishRound]);

  useEffect(() => {
    expireTicketRef.current = expireTicket;
  }, [expireTicket]);

  useEffect(() => {
    clearTimers();
    clearImpact();
    resetScoreSubmission();
    gameEndedRef.current = false;
    roundLockedRef.current = challengeMode;
    scoreRef.current = 0;
    roundRef.current = 1;
    correctOrdersRef.current = 0;
    shieldAvailableRef.current = !challengeMode && boostId === "doner";
    randomRef.current = challengeSeed === null ? Math.random : createSeededRandom(challengeSeed);
    const firstRequired = PRODUCTS[Math.floor(randomRef.current() * PRODUCTS.length)];
    requiredProductRef.current = firstRequired;
    setPhase(challengeMode ? "countdown" : "playing");
    setScore(0);
    setRound(1);
    setCorrectOrders(0);
    setRequiredProduct(firstRequired);
    setOptions(createOptions(firstRequired, randomRef.current));
    setRemainingMs(durationMs);
    setShieldAvailable(!challengeMode && boostId === "doner");
    setFeedback("Fişteki ürünü bul ve pakete gönder!");
    setWon(false);

    const startsAt = challengeStartsAt ? Date.parse(challengeStartsAt) : Date.now();
    deadlineRef.current = challengeEndsAt ? Date.parse(challengeEndsAt) : startsAt + durationMs;
    timerIntervalRef.current = window.setInterval(() => {
      const now = Date.now();
      const nextRemaining = Math.max(0, deadlineRef.current - now);
      setRemainingMs(nextRemaining);
      if (now >= startsAt && roundLockedRef.current) {
        setPhase("playing");
        roundLockedRef.current = false;
        ticketTimeoutRef.current = window.setTimeout(() => expireTicketRef.current(), ticketDurationMs);
      }
      if (nextRemaining <= 0) finishGame(false);
    }, 100);
    if (!challengeMode) ticketTimeoutRef.current = window.setTimeout(() => expireTicketRef.current(), ticketDurationMs);
    focusTimeoutRef.current = window.setTimeout(() => {
      gameAreaRef.current?.focus({ preventScroll: true });
      focusTimeoutRef.current = null;
    }, 0);

    return () => {
      gameEndedRef.current = true;
      clearTimers();
    };
  }, [boostId, challengeEndsAt, challengeMode, challengeSeed, challengeStartsAt, clearImpact, clearTimers, durationMs, finishGame, resetScoreSubmission, runId, ticketDurationMs]);

  const packProduct = (product: Product) => {
    if (gameEndedRef.current || roundLockedRef.current || phase !== "playing") return;
    roundLockedRef.current = true;
    if (ticketTimeoutRef.current !== null) window.clearTimeout(ticketTimeoutRef.current);
    if (product.id === requiredProductRef.current.id) {
      const nextCorrect = correctOrdersRef.current + 1;
      const nextScore = Math.min(
        boostId === "focus" ? 120 : 100,
        scoreRef.current + correctPoints,
      );
      correctOrdersRef.current = nextCorrect;
      scoreRef.current = nextScore;
      setCorrectOrders(nextCorrect);
      setScore(nextScore);
      setFeedback(`${product.emoji} Doğru paket! +${correctPoints} puan`);
      playSuccess();
      if (nextCorrect === TARGET_ORDERS) {
        finishGame(true);
        return;
      }
    } else {
      applyPenalty(`❌ ${product.name} bu fişte yok! 5 puan gitti.`);
    }
    finishRound();
  };

  const rank = useMemo(() => {
    if (won) return { emoji: "📦", title: "Paketleme Profesörü", message: "Banttaki her sipariş doğru pakete ulaştı." };
    if (correctOrders >= 7) return { emoji: "✅", title: "Paket Ustası", message: "Yoğun serviste bile fişlerin çoğunu doğru okudun." };
    if (correctOrders >= 4) return { emoji: "🧾", title: "Bant Görevlisi", message: "Tempo iyi; birkaç fiş daha pratik istiyor." };
    return { emoji: "🏷️", title: "Paketleme Adayı", message: "Etiketleri tanıdın; sonraki vardiya daha düzenli olacak." };
  }, [correctOrders, won]);

  if (phase === "result") {
    if (challengeMode) {
      return <div className="rounded-2xl border border-sky-200 bg-sky-50 p-5 text-center dark:border-sky-900/60 dark:bg-sky-950/20"><span className="text-4xl">📦</span><h3 className="mt-2 text-xl font-black">Skorun: {score}</h3><p className="mt-1 text-sm">Rakip skoru: {challenge?.opponentScore ?? "Oynuyor"}</p></div>;
    }
    return (
      <MiniGameResult
        emoji={rank.emoji}
        title={rank.title}
        message={rank.message}
        stats={[
          { label: "Ham Puan", value: score, tone: "indigo" },
          { label: "Doğru Paket", value: `${correctOrders}/${TARGET_ORDERS}`, tone: "emerald" },
        ]}
        boostId={boostId}
        submission={submission}
        onRetryScore={retryScore}
        onRetry={() => setRunId((current) => current + 1)}
        onChooseGame={onChooseGame}
        onGoToOrder={onGoToOrder}
      />
    );
  }

  return (
    <div className="px-4 pb-5 pt-4 sm:px-7 sm:pb-7">
      <div className="mb-3 grid grid-cols-3 gap-2">
        {[
          { Icon: Clock3, value: Math.ceil(remainingMs / 1000), label: "Saniye", tone: "text-amber-500" },
          { Icon: Trophy, value: score, label: "Puan", tone: "text-indigo-500" },
          { Icon: PackageCheck, value: `${round}/${TARGET_ORDERS}`, label: "Fiş", tone: "text-sky-500" },
        ].map(({ Icon, value, label, tone }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-center dark:border-zinc-700 dark:bg-zinc-800/90">
            <Icon className={`mx-auto mb-1 h-4 w-4 ${tone}`} />
            <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">{value}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      <div className="mb-3 flex min-h-9 items-center justify-between gap-3 rounded-xl border border-sky-100 bg-sky-50/80 px-3 py-2 dark:border-sky-900/50 dark:bg-sky-950/30">
        <p aria-live="polite" className="text-[10px] font-bold text-sky-700 dark:text-sky-300 sm:text-xs">{feedback}</p>
        <div className="flex shrink-0 items-center gap-2">
          {boostId === "doner" && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[8px] font-black uppercase ${shieldAvailable ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-400"}`}>
              <ShieldCheck className="h-3 w-3" /> {shieldAvailable ? "Zırh hazır" : "Zırh kullanıldı"}
            </span>
          )}
          <GameSoundButton enabled={soundEnabled} onToggle={onToggleSound} />
        </div>
      </div>

      <div
        ref={gameAreaRef}
        tabIndex={0}
        onKeyDown={(event) => {
          if (["1", "2", "3"].includes(event.key)) {
            event.preventDefault();
            const selected = options[Number(event.key) - 1];
            if (selected) packProduct(selected);
          }
        }}
        aria-label="Paketleme Bandı oyun alanı. Ürün seçmek için 1, 2 veya 3 tuşuna basın."
        className="relative overflow-hidden rounded-3xl border-2 border-sky-200 bg-gradient-to-br from-sky-50 via-white to-indigo-100 p-4 outline-none ring-sky-300 focus:ring-4 dark:border-sky-900/60 dark:from-slate-950 dark:via-zinc-900 dark:to-indigo-950 dark:focus:ring-sky-800 sm:p-5"
      >
        {phase === "countdown" && <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-slate-950/75 text-5xl font-black text-white" role="status">{challengeStartsAt ? Math.max(1, Math.ceil((Date.parse(challengeStartsAt) - Date.now()) / 1000)) : "GO"}</div>}
        <div key={impact?.id ?? "stable-belt"} className={`${impact ? impact.blocked ? "animate-game-block" : "animate-game-damage" : ""}`}>
          <div className="mx-auto max-w-sm rounded-2xl border-2 border-dashed border-indigo-300 bg-white/90 p-3 text-center shadow-sm dark:border-indigo-800 dark:bg-zinc-900/80">
            <p className="text-[9px] font-black uppercase tracking-[0.18em] text-indigo-500">Sipariş fişi #{round}</p>
            <p className="mt-2 text-4xl" aria-hidden="true">{requiredProduct.emoji}</p>
            <p className="mt-1 text-sm font-black text-slate-900 dark:text-white">1 × {requiredProduct.name}</p>
          </div>

          <div className="relative mt-5 overflow-hidden rounded-2xl border border-slate-300 bg-slate-200/80 p-3 dark:border-zinc-700 dark:bg-zinc-800/80">
            <div className="absolute inset-x-0 top-0 h-1 bg-slate-300 dark:bg-zinc-700">
              <div
                key={round}
                className="h-full bg-gradient-to-r from-sky-500 to-indigo-500 animate-packing-ticket-progress motion-reduce:hidden"
                style={{ animationDuration: `${ticketDurationMs}ms` }}
              />
            </div>
            <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t-2 border-dashed border-slate-400/40" />
            <div className="relative grid grid-cols-3 gap-2">
              {options.map((product, index) => (
                <button
                  key={product.id}
                  type="button"
                  draggable
                  onDragStart={(event) => event.dataTransfer.setData("text/plain", product.id)}
                  onClick={() => packProduct(product)}
                  aria-label={`${index + 1}. ürün: ${product.name}. Pakete gönder.`}
                  className="group rounded-2xl border-2 border-white bg-white p-3 text-center shadow-md transition hover:-translate-y-1 hover:border-sky-300 focus:outline-none focus:ring-4 focus:ring-sky-300 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-sky-800"
                >
                  <span className="block text-4xl transition-transform group-hover:scale-110" aria-hidden="true">{product.emoji}</span>
                  <span className="mt-1 block text-[10px] font-black text-slate-700 dark:text-zinc-200">{index + 1}. {product.name}</span>
                </button>
              ))}
            </div>
            <p className="relative mt-2 text-center text-[9px] font-bold text-slate-500 dark:text-zinc-400">
              Ürün {ticketDurationMs / 1000} saniye sonra banttan geçer
            </p>
          </div>

          <div
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              const product = options.find((item) => item.id === event.dataTransfer.getData("text/plain"));
              if (product) packProduct(product);
            }}
            className="mx-auto mt-4 flex max-w-xs items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-black text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-5 w-5" /> Ürünü buraya bırak veya dokun
          </div>
          <GameImpactOverlay impact={impact} damageLabel="-5 Puan" />
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="hidden text-[10px] font-semibold text-slate-400 dark:text-zinc-500 sm:block">
          {boostId === "focus" ? "Odak: bant %20 daha yavaş, doğru paket +12" : boostId === "ayran" ? "Ayran: +3 saniye" : "Döner: ilk hata engellenir"}
        </p>
        <button type="button" onClick={onGoToOrder} className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:text-zinc-400 dark:hover:bg-zinc-800">
          Oyunu Geç <SkipForward className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default PackingBeltGame;
