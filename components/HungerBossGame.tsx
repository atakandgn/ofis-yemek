import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { themedConfettiColors } from "../utils/themedConfetti";
import { Clock3, ShieldCheck, SkipForward, Trophy } from "lucide-react";
import GameImpactOverlay from "./games/GameImpactOverlay";
import GameSoundButton from "./games/GameSoundButton";
import MiniGameResult from "./games/MiniGameResult";
import { createSeededRandom, type BossBoostId, type MiniGameProps } from "./games/gameTypes";
import { useGameFeedback } from "./games/useGameFeedback";
import { useGameScoreSubmission } from "./games/useGameScoreSubmission";

interface GameTarget {
  id: number;
  type: "food" | "hazard";
  emoji: string;
  label: string;
  x: number;
  y: number;
}

const FOODS = [
  { emoji: "🥙", label: "Döner" },
  { emoji: "🍕", label: "Pizza" },
  { emoji: "🍔", label: "Burger" },
  { emoji: "🌯", label: "Dürüm" },
  { emoji: "🍗", label: "Tavuk" },
];

const HAZARDS = [
  { emoji: "📧", label: "Bitmeyen e-posta" },
  { emoji: "📅", label: "Son dakika toplantısı" },
  { emoji: "🐛", label: "Canlı ortam bug'ı" },
];

const BOOST_DETAILS: Record<
  BossBoostId,
  { name: string; emoji: string; effect: string }
> = {
  focus: {
    name: "Odak İksiri",
    emoji: "☕",
    effect: "Hedefler daha uzun görünür, puanlar %20 fazla",
  },
  doner: {
    name: "Döner Zırhı",
    emoji: "🥙",
    effect: "İlk engel cezasını engeller",
  },
  ayran: {
    name: "Ayran Kalkanı",
    emoji: "🥛",
    effect: "+3 saniye başlangıç süresi",
  },
};

const HungerBossGame: React.FC<MiniGameProps> = ({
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
  const durationMs = boostId === "ayran" ? 15_000 : 12_000;
  const targetLifetimeMs = boostId === "focus" ? 1_200 : 850;
  const boost = BOOST_DETAILS[boostId];

  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<"countdown" | "playing" | "result">("playing");
  const [score, setScore] = useState(0);
  const [bossHealth, setBossHealth] = useState(100);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [target, setTarget] = useState<GameTarget | null>(null);
  const [shieldAvailable, setShieldAvailable] = useState(boostId === "doner");
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState("Yemekleri yakala, ofis engellerinden kaç!");

  const gameAreaRef = useRef<HTMLDivElement>(null);
  const deadlineRef = useRef(0);
  const targetIdRef = useRef(0);
  const challengeSeedRef = useRef<number | null>(challengeSeed);
  challengeSeedRef.current = challengeSeed;
  const targetTimeoutRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const focusTimeoutRef = useRef<number | null>(null);
  const gameEndedRef = useRef(false);
  const scoreRef = useRef(0);
  const bossHealthRef = useRef(100);
  const shieldAvailableRef = useRef(boostId === "doner");
  const spawnTargetRef = useRef<() => void>(() => undefined);
  const randomRef = useRef(Math.random);
  const challengeFinishRef = useRef(challenge?.onFinish);
  challengeFinishRef.current = challenge?.onFinish;
  const { impact, triggerDamage, clearImpact } =
    useGameFeedback(soundEnabled, "hunger", phase === "playing");
  const {
    submission,
    submit: submitScore,
    retry: retryScore,
    reset: resetScoreSubmission,
  } = useGameScoreSubmission("hunger", boostId);

  const clearTimers = useCallback(() => {
    if (targetTimeoutRef.current !== null) {
      window.clearTimeout(targetTimeoutRef.current);
      targetTimeoutRef.current = null;
    }
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (focusTimeoutRef.current !== null) {
      window.clearTimeout(focusTimeoutRef.current);
      focusTimeoutRef.current = null;
    }
  }, []);

  const finishGame = useCallback(
    (didWin: boolean) => {
      if (gameEndedRef.current) return;
      gameEndedRef.current = true;
      clearTimers();
      setTarget(null);
      setWon(didWin);
      setPhase("result");
      if (challengeMode) challengeFinishRef.current?.(scoreRef.current);
      else void submitScore(scoreRef.current);

      if (
        didWin &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        confetti({
          particleCount: 90,
          spread: 85,
          startVelocity: 32,
          origin: { x: 0.5, y: 0.58 },
          colors: themedConfettiColors(["#6366f1", "#8b5cf6", "#f59e0b", "#10b981"]),
          zIndex: 1400,
          disableForReducedMotion: true,
        });
      }
    },
    [challengeMode, clearTimers, submitScore],
  );

  const createTarget = useCallback((): GameTarget => {
    targetIdRef.current += 1;
    const targetId = targetIdRef.current;
    const random = challengeSeedRef.current === null
      ? randomRef.current
      : createSeededRandom(challengeSeedRef.current + targetId * 104_729);
    const isFood = random() < 0.7;
    const item = (isFood ? FOODS : HAZARDS)[Math.floor(random() * (isFood ? FOODS : HAZARDS).length)];

    return {
      id: targetId,
      type: isFood ? "food" : "hazard",
      emoji: item.emoji,
      label: item.label,
      x: 10 + random() * 80,
      y: 25 + random() * 60,
    };
  }, []);

  const spawnTarget = useCallback(() => {
    if (gameEndedRef.current) return;

    setTarget(createTarget());
    if (targetTimeoutRef.current !== null) {
      window.clearTimeout(targetTimeoutRef.current);
    }
    targetTimeoutRef.current = window.setTimeout(() => {
      spawnTargetRef.current();
    }, targetLifetimeMs);
  }, [createTarget, targetLifetimeMs]);

  useEffect(() => {
    spawnTargetRef.current = spawnTarget;
  }, [spawnTarget]);

  useEffect(() => {
    clearTimers();
    clearImpact();
    resetScoreSubmission();
    gameEndedRef.current = false;
    randomRef.current = challengeSeed === null ? Math.random : createSeededRandom(challengeSeed);
    scoreRef.current = 0;
    bossHealthRef.current = 100;
    shieldAvailableRef.current = !challengeMode && boostId === "doner";

    setPhase(challengeMode ? "countdown" : "playing");
    setScore(0);
    setBossHealth(100);
    setRemainingMs(durationMs);
    setTarget(null);
    setShieldAvailable(!challengeMode && boostId === "doner");
    setWon(false);
    setFeedback("Yemekleri yakala, ofis engellerinden kaç!");

    const startsAt = challengeStartsAt ? Date.parse(challengeStartsAt) : Date.now();
    deadlineRef.current = challengeEndsAt ? Date.parse(challengeEndsAt) : startsAt + durationMs;
    let started = false;
    timerIntervalRef.current = window.setInterval(() => {
      const now = Date.now();
      const nextRemaining = Math.max(0, deadlineRef.current - now);
      setRemainingMs(nextRemaining);
      if (!started && now >= startsAt) {
        started = true;
        setPhase("playing");
        spawnTargetRef.current();
      }
      if (nextRemaining <= 0) finishGame(false);
    }, 100);

    focusTimeoutRef.current = window.setTimeout(() => {
      gameAreaRef.current?.focus({ preventScroll: true });
      focusTimeoutRef.current = null;
    }, 0);

    return () => {
      gameEndedRef.current = true;
      clearTimers();
    };
  }, [boostId, challengeEndsAt, challengeMode, challengeSeed, challengeStartsAt, clearImpact, clearTimers, durationMs, finishGame, resetScoreSubmission, runId]);

  const handleTargetClick = (clickedTarget: GameTarget) => {
    if (gameEndedRef.current || target?.id !== clickedTarget.id) return;

    if (targetTimeoutRef.current !== null) {
      window.clearTimeout(targetTimeoutRef.current);
      targetTimeoutRef.current = null;
    }

    if (clickedTarget.type === "food") {
      const earnedPoints = boostId === "focus" ? 12 : 10;
      const nextScore = scoreRef.current + earnedPoints;
      const nextHealth = Math.max(0, bossHealthRef.current - 10);
      scoreRef.current = nextScore;
      bossHealthRef.current = nextHealth;
      setScore(nextScore);
      setBossHealth(nextHealth);
      setFeedback(
        `${clickedTarget.emoji} İsabet! +${earnedPoints} puan, boss 10 can kaybetti.`,
      );

      if (nextHealth === 0) {
        finishGame(true);
        return;
      }
    } else if (boostId === "doner" && shieldAvailableRef.current) {
      shieldAvailableRef.current = false;
      setShieldAvailable(false);
      setFeedback("🛡️ Döner Zırhı cezayı engelledi!");
      triggerDamage(true);
    } else {
      const nextScore = Math.max(0, scoreRef.current - 5);
      scoreRef.current = nextScore;
      setScore(nextScore);
      setFeedback(`${clickedTarget.emoji} Ofis engeli! 5 puan gitti.`);
      triggerDamage(false);
    }

    spawnTargetRef.current();
  };

  const rank = useMemo(() => {
    if (won) {
      return {
        emoji: "🏆",
        title: "Ofisin Açlık Avcısı",
        message: "Açlık Canavarı nakavt! Mesai artık senden korksun.",
      };
    }
    if (score >= 60) {
      return {
        emoji: "⚔️",
        title: "Mesai Savaşçısı",
        message: "Boss kaçtı ama öğle arasına kadar toparlanamaz.",
      };
    }
    if (score >= 30) {
      return {
        emoji: "🍽️",
        title: "Kurumsal Gurme",
        message: "Refleksler iyi, açlık yönetimi daha da iyi.",
      };
    }
    return {
      emoji: "🌱",
      title: "Stajyer Gurme",
      message: "Bugün ısınma turuydu; asıl güç siparişten gelecek.",
    };
  }, [score, won]);

  if (phase === "result") {
    if (challengeMode) {
      return <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-center dark:border-rose-900/60 dark:bg-rose-950/20"><span className="text-4xl">👹</span><h3 className="mt-2 text-xl font-black">Skorun: {score}</h3><p className="mt-1 text-sm">Rakip skoru: {challenge.opponentScore ?? "Oynuyor"}</p></div>;
    }
    return (
      <MiniGameResult
        emoji={rank.emoji}
        title={rank.title}
        message={rank.message}
        stats={[
          { label: "Ham Puan", value: score, tone: "indigo" },
          { label: "Kalan Boss Canı", value: bossHealth, tone: "rose" },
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

  const remainingSeconds = Math.ceil(remainingMs / 1000);

  return (
    <div className="px-4 pb-5 pt-4 sm:px-7 sm:pb-7">
      <div className="mb-3 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-center dark:border-zinc-700 dark:bg-zinc-800/90">
          <Clock3 className="mx-auto mb-1 h-4 w-4 text-amber-500" />
          <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
            {remainingSeconds}
          </p>
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Saniye
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-center dark:border-zinc-700 dark:bg-zinc-800/90">
          <Trophy className="mx-auto mb-1 h-4 w-4 text-indigo-500" />
          <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
            {score}
          </p>
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Puan
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-center dark:border-zinc-700 dark:bg-zinc-800/90">
          <span className="mx-auto mb-1 block text-base">{boost.emoji}</span>
          <p className="truncate text-[11px] font-black text-slate-900 dark:text-white sm:text-xs">
            {boost.name}
          </p>
          <p className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Aktif Buff
          </p>
        </div>
      </div>

      <div className="mb-3 rounded-2xl border border-rose-200 bg-rose-50/90 p-3 dark:border-rose-900/50 dark:bg-rose-950/30">
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <span className="text-xs font-black text-rose-700 dark:text-rose-300">
            👹 Açlık Canavarı
          </span>
          <span className="text-xs font-black tabular-nums text-rose-600 dark:text-rose-300">
            {bossHealth}/100
          </span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-rose-200 dark:bg-rose-950">
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-500 to-orange-400 transition-[width] duration-200"
            style={{ width: `${bossHealth}%` }}
          />
        </div>
      </div>

      <div
        ref={gameAreaRef}
        tabIndex={-1}
        aria-label="Açlık Canavarı oyun alanı. Yemek hedefini yakalamak için boşluk veya Enter tuşuna basabilirsiniz."
        onKeyDown={(event) => {
          if (
            event.target === event.currentTarget &&
            target &&
            (event.key === "Enter" || event.key === " ")
          ) {
            event.preventDefault();
            handleTargetClick(target);
          }
        }}
        className="relative h-[clamp(240px,38vh,330px)] overflow-hidden rounded-3xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-100 outline-none ring-indigo-300 focus:ring-4 dark:border-indigo-900/60 dark:from-slate-950 dark:via-zinc-900 dark:to-indigo-950 dark:focus:ring-indigo-800"
      >
        {phase === "countdown" && <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 text-5xl font-black text-white" role="status">{challengeStartsAt ? Math.max(1, Math.ceil((Date.parse(challengeStartsAt) - Date.now()) / 1000)) : "GO"}</div>}
        <GameSoundButton
          enabled={soundEnabled}
          onToggle={onToggleSound}
          className="absolute right-3 top-3 z-40"
        />

        <div
          key={impact?.id ?? "stable-arena"}
          className={`absolute inset-0 ${
            impact
              ? impact.blocked
                ? "animate-game-block"
                : "animate-game-damage"
              : ""
          }`}
        >
          <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle_at_center,_rgb(var(--c-indigo-400))_1px,_transparent_1px)] [background-size:22px_22px] dark:opacity-20" />
          <p className="sr-only" aria-live="assertive">
            {target
              ? target.type === "food"
                ? `Yemek hedefi: ${target.label}. Yakalamak için Enter veya boşluk tuşuna basın.`
                : `Ofis engeli: ${target.label}. Tuşa basmayın.`
              : "Yeni hedef hazırlanıyor."}
          </p>
          <div className="pointer-events-none absolute inset-x-0 top-3 px-12 text-center">
            <p
              aria-live="polite"
              className="text-[11px] font-bold text-slate-500 dark:text-zinc-400"
            >
              {feedback}
            </p>
            {boostId === "doner" && (
              <p
                className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-black uppercase tracking-wider ${
                  shieldAvailable
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-400 dark:bg-zinc-800 dark:text-zinc-500"
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                Zırh {shieldAvailable ? "Hazır" : "Kullanıldı"}
              </p>
            )}
          </div>

          {target && (
            <button
              key={target.id}
              type="button"
              onClick={() => handleTargetClick(target)}
              aria-label={
                target.type === "food"
                  ? `Yemeği yakala: ${target.label}`
                  : `Ofis engeli, dokunma: ${target.label}`
              }
              style={{ left: `${target.x}%`, top: `${target.y}%` }}
              className={`absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl border-2 text-3xl shadow-xl transition-transform hover:scale-110 focus:outline-none focus:ring-4 sm:h-16 sm:w-16 sm:text-4xl ${
                target.type === "food"
                  ? "border-emerald-300 bg-white shadow-emerald-200/60 focus:ring-emerald-300 dark:border-emerald-700 dark:bg-zinc-800 dark:shadow-none"
                  : "border-rose-300 bg-rose-50 shadow-rose-200/60 focus:ring-rose-300 dark:border-rose-800 dark:bg-rose-950/70 dark:shadow-none"
              } animate-scale-in`}
            >
              <span aria-hidden="true">{target.emoji}</span>
            </button>
          )}

          <GameImpactOverlay impact={impact} />
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="hidden text-[10px] font-semibold text-slate-400 dark:text-zinc-500 sm:block">
          {boost.effect}
        </p>
        <button
          type="button"
          onClick={onGoToOrder}
          className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-indigo-300 dark:focus:ring-indigo-900"
        >
          Oyunu Geç
          <SkipForward className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default HungerBossGame;
