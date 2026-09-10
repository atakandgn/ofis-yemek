import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Clock3, Navigation, ShieldCheck, SkipForward, Trophy } from "lucide-react";
import GameImpactOverlay from "./GameImpactOverlay";
import GameSoundButton from "./GameSoundButton";
import MiniGameResult from "./MiniGameResult";
import type { MiniGameProps } from "./gameTypes";
import { useGameFeedback } from "./useGameFeedback";
import { useGameScoreSubmission } from "./useGameScoreSubmission";

interface RouteWave {
  id: number;
  orderLane: number;
  hazardLane: number;
  orderEmoji: string;
  hazardEmoji: string;
}

const LANES = [0, 1, 2] as const;
const ORDER_EMOJIS = ["🥙", "🍕", "🍔", "🌯", "🍱"];
const HAZARD_EMOJIS = ["🚧", "🚕", "🕳️", "📧"];
const TARGET_DELIVERIES = 10;

const randomItem = <T,>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length)];

function createWave(id: number): RouteWave {
  const orderLane = Math.floor(Math.random() * LANES.length);
  const otherLanes = LANES.filter((lane) => lane !== orderLane);
  return {
    id,
    orderLane,
    hazardLane: randomItem(otherLanes),
    orderEmoji: randomItem(ORDER_EMOJIS),
    hazardEmoji: randomItem(HAZARD_EMOJIS),
  };
}

const CourierRouteGame: React.FC<MiniGameProps> = ({
  boostId,
  soundEnabled,
  onToggleSound,
  onChooseGame,
  onGoToOrder,
}) => {
  const durationMs = boostId === "ayran" ? 21_000 : 18_000;
  const waveDurationMs = boostId === "focus" ? 1_750 : 1_400;
  const deliveryPoints = boostId === "focus" ? 12 : 10;

  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<"playing" | "result">("playing");
  const [score, setScore] = useState(0);
  const [deliveries, setDeliveries] = useState(0);
  const [courierLane, setCourierLane] = useState(1);
  const [wave, setWave] = useState<RouteWave>(() => createWave(1));
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [shieldAvailable, setShieldAvailable] = useState(boostId === "doner");
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState("Sipariş şeridine geç, engellerden kaç!");

  const arenaRef = useRef<HTMLDivElement>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const waveTimeoutRef = useRef<number | null>(null);
  const focusTimeoutRef = useRef<number | null>(null);
  const deadlineRef = useRef(0);
  const waveIdRef = useRef(1);
  const scoreRef = useRef(0);
  const deliveriesRef = useRef(0);
  const shieldAvailableRef = useRef(boostId === "doner");
  const resolvedRef = useRef(false);
  const gameEndedRef = useRef(false);
  const spawnWaveRef = useRef<() => void>(() => undefined);
  const { impact, triggerDamage, playSuccess, clearImpact } =
    useGameFeedback(soundEnabled, "courier", phase === "playing");
  const {
    submission,
    submit: submitScore,
    retry: retryScore,
    reset: resetScoreSubmission,
  } = useGameScoreSubmission("courier", boostId);

  const clearTimers = useCallback(() => {
    if (timerIntervalRef.current !== null) window.clearInterval(timerIntervalRef.current);
    if (waveTimeoutRef.current !== null) window.clearTimeout(waveTimeoutRef.current);
    if (focusTimeoutRef.current !== null) window.clearTimeout(focusTimeoutRef.current);
    timerIntervalRef.current = null;
    waveTimeoutRef.current = null;
    focusTimeoutRef.current = null;
  }, []);

  const finishGame = useCallback(
    (didWin: boolean) => {
      if (gameEndedRef.current) return;
      gameEndedRef.current = true;
      clearTimers();
      setWon(didWin);
      setPhase("result");
      void submitScore(scoreRef.current);
      if (didWin && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        confetti({
          particleCount: 100,
          spread: 90,
          origin: { x: 0.5, y: 0.58 },
          colors: ["#10b981", "#06b6d4", "#6366f1", "#f59e0b"],
          zIndex: 1400,
          disableForReducedMotion: true,
        });
      }
    },
    [clearTimers, submitScore],
  );

  const spawnWave = useCallback(() => {
    if (gameEndedRef.current) return;
    resolvedRef.current = false;
    waveIdRef.current += 1;
    setWave(createWave(waveIdRef.current));
    if (waveTimeoutRef.current !== null) window.clearTimeout(waveTimeoutRef.current);
    waveTimeoutRef.current = window.setTimeout(() => {
      if (gameEndedRef.current || resolvedRef.current) return;
      resolvedRef.current = true;
      setFeedback("💨 Sipariş geçti; yeni rota geliyor.");
      waveTimeoutRef.current = window.setTimeout(
        () => spawnWaveRef.current(),
        220,
      );
    }, waveDurationMs);
  }, [waveDurationMs]);

  useEffect(() => {
    spawnWaveRef.current = spawnWave;
  }, [spawnWave]);

  useEffect(() => {
    clearTimers();
    clearImpact();
    resetScoreSubmission();
    gameEndedRef.current = false;
    resolvedRef.current = false;
    waveIdRef.current = 1;
    scoreRef.current = 0;
    deliveriesRef.current = 0;
    shieldAvailableRef.current = boostId === "doner";
    setPhase("playing");
    setScore(0);
    setDeliveries(0);
    setCourierLane(1);
    setWave(createWave(1));
    setRemainingMs(durationMs);
    setShieldAvailable(boostId === "doner");
    setWon(false);
    setFeedback("Sipariş şeridine geç, engellerden kaç!");

    deadlineRef.current = Date.now() + durationMs;
    timerIntervalRef.current = window.setInterval(() => {
      const nextRemaining = Math.max(0, deadlineRef.current - Date.now());
      setRemainingMs(nextRemaining);
      if (nextRemaining <= 0) finishGame(false);
    }, 100);
    waveTimeoutRef.current = window.setTimeout(() => {
      if (gameEndedRef.current || resolvedRef.current) return;
      resolvedRef.current = true;
      setFeedback("💨 Sipariş geçti; yeni rota geliyor.");
      waveTimeoutRef.current = window.setTimeout(
        () => spawnWaveRef.current(),
        220,
      );
    }, waveDurationMs);
    focusTimeoutRef.current = window.setTimeout(() => {
      arenaRef.current?.focus({ preventScroll: true });
      focusTimeoutRef.current = null;
    }, 0);

    return () => {
      gameEndedRef.current = true;
      clearTimers();
    };
  }, [boostId, clearImpact, clearTimers, durationMs, finishGame, resetScoreSubmission, runId, waveDurationMs]);

  const chooseLane = (lane: number) => {
    if (gameEndedRef.current || resolvedRef.current) return;
    resolvedRef.current = true;
    setCourierLane(lane);
    if (waveTimeoutRef.current !== null) window.clearTimeout(waveTimeoutRef.current);

    if (lane === wave.orderLane) {
      const nextDeliveries = deliveriesRef.current + 1;
      const nextScore = Math.min(
        boostId === "focus" ? 120 : 100,
        scoreRef.current + deliveryPoints,
      );
      deliveriesRef.current = nextDeliveries;
      scoreRef.current = nextScore;
      setDeliveries(nextDeliveries);
      setScore(nextScore);
      setFeedback(`${wave.orderEmoji} Teslimat alındı! +${deliveryPoints} puan`);
      playSuccess();
      if (nextDeliveries === TARGET_DELIVERIES) {
        finishGame(true);
        return;
      }
    } else if (lane === wave.hazardLane) {
      if (boostId === "doner" && shieldAvailableRef.current) {
        shieldAvailableRef.current = false;
        setShieldAvailable(false);
        setFeedback("🛡️ Döner Zırhı ilk çarpışmayı engelledi!");
        triggerDamage(true);
      } else {
        const nextScore = Math.max(0, scoreRef.current - 10);
        scoreRef.current = nextScore;
        setScore(nextScore);
        setFeedback(`${wave.hazardEmoji} Çarpışma! 10 puan gitti.`);
        triggerDamage(false);
      }
    } else {
      setFeedback("✅ Şerit temiz; yeni teslimata hazırlan.");
    }

    waveTimeoutRef.current = window.setTimeout(() => spawnWaveRef.current(), 260);
  };

  const rank = useMemo(() => {
    if (won) return { emoji: "🏁", title: "Kurye Ustası", message: "On sipariş de zamanında; rota kusursuz tamamlandı." };
    if (deliveries >= 7) return { emoji: "🛵", title: "Rota Uzmanı", message: "Trafik yoğundu ama siparişlerin çoğu güvende." };
    if (deliveries >= 4) return { emoji: "🗺️", title: "Mahalle Kuryesi", message: "Rotayı öğrendin; sonraki tur çok daha hızlı olacak." };
    return { emoji: "🚦", title: "Kurye Adayı", message: "Navigasyonu açtık; bir sonraki rota seni bekliyor." };
  }, [deliveries, won]);

  if (phase === "result") {
    return (
      <MiniGameResult
        emoji={rank.emoji}
        title={rank.title}
        message={rank.message}
        stats={[
          { label: "Ham Puan", value: score, tone: "emerald" },
          { label: "Teslimat", value: `${deliveries}/${TARGET_DELIVERIES}`, tone: "indigo" },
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
          { Icon: Navigation, value: `${deliveries}/${TARGET_DELIVERIES}`, label: "Teslimat", tone: "text-emerald-500" },
        ].map(({ Icon, value, label, tone }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-center dark:border-zinc-700 dark:bg-zinc-800/90">
            <Icon className={`mx-auto mb-1 h-4 w-4 ${tone}`} />
            <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">{value}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      <div className="mb-3 flex min-h-9 items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/80 px-3 py-2 dark:border-emerald-900/50 dark:bg-emerald-950/30">
        <p aria-live="polite" className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 sm:text-xs">{feedback}</p>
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
        ref={arenaRef}
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            chooseLane(Math.max(0, courierLane - 1));
          } else if (event.key === "ArrowRight") {
            event.preventDefault();
            chooseLane(Math.min(2, courierLane + 1));
          } else if (["1", "2", "3"].includes(event.key)) {
            event.preventDefault();
            chooseLane(Number(event.key) - 1);
          }
        }}
        aria-label="Kurye Rotası oyun alanı. Şerit seçmek için yön tuşlarını veya 1, 2, 3 tuşlarını kullanın."
        className="relative h-[clamp(270px,40vh,340px)] overflow-hidden rounded-3xl border-2 border-emerald-200 bg-gradient-to-b from-sky-200 via-slate-100 to-emerald-100 outline-none ring-emerald-300 focus:ring-4 dark:border-emerald-900/60 dark:from-slate-950 dark:via-zinc-900 dark:to-emerald-950 dark:focus:ring-emerald-800"
      >
        <div key={impact?.id ?? "stable-route"} className={`absolute inset-0 ${impact ? impact.blocked ? "animate-game-block" : "animate-game-damage" : ""}`}>
          <div className="pointer-events-none absolute inset-0 grid grid-cols-3">
            {LANES.map((lane) => <span key={lane} className="border-r-2 border-dashed border-white/70 last:border-0 dark:border-white/10" />)}
          </div>
          {LANES.map((lane) => (
            <button
              key={lane}
              type="button"
              onClick={() => chooseLane(lane)}
              aria-label={`${lane + 1}. şeride geç`}
              className="absolute inset-y-0 z-10 focus:outline-none focus:ring-4 focus:ring-inset focus:ring-emerald-300/70"
              style={{ left: `${lane * 33.333}%`, width: "33.333%" }}
            />
          ))}
          <div
            key={wave.id}
            className="pointer-events-none absolute inset-x-0 top-10 grid grid-cols-3 text-center text-4xl animate-courier-road-object"
            style={{ animationDuration: `${waveDurationMs}ms` }}
          >
            {LANES.map((lane) => (
              <span key={lane} aria-hidden="true">
                {lane === wave.orderLane ? wave.orderEmoji : lane === wave.hazardLane ? wave.hazardEmoji : ""}
              </span>
            ))}
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-8 grid grid-cols-3 text-center">
            {LANES.map((lane) => <span key={lane} className={`text-4xl transition duration-200 ${courierLane === lane ? "translate-y-0 opacity-100" : "translate-y-2 opacity-20"}`}>{courierLane === lane ? "🛵" : "·"}</span>)}
          </div>
          <GameImpactOverlay impact={impact} damageLabel="-10 Puan" />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {LANES.map((lane) => (
          <button key={lane} type="button" onClick={() => chooseLane(lane)} className="rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 py-3 text-xs font-black text-white shadow-md transition hover:brightness-105 focus:outline-none focus:ring-4 focus:ring-emerald-300 dark:focus:ring-emerald-900">
            Şerit {lane + 1}
          </button>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="hidden text-[10px] font-semibold text-slate-400 dark:text-zinc-500 sm:block">
          {boostId === "focus" ? "Odak: rota %20 daha yavaş, teslimatlar +12" : boostId === "ayran" ? "Ayran: +3 saniye" : "Döner: ilk çarpışma engellenir"}
        </p>
        <button type="button" onClick={onGoToOrder} className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:text-zinc-400 dark:hover:bg-zinc-800">
          Oyunu Geç <SkipForward className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default CourierRouteGame;
