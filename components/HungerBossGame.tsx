import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import {
  Clock3,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";

export type BossBoostId = "focus" | "doner" | "ayran";

interface HungerBossGameProps {
  boostId: BossBoostId;
  onGoToOrder: () => void;
}

interface GameTarget {
  id: number;
  type: "food" | "hazard";
  emoji: string;
  label: string;
  x: number;
  y: number;
}

interface DamageEffect {
  id: number;
  blocked: boolean;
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
    effect: "Hedefler daha uzun süre görünür",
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

const getRandomItem = <T,>(items: T[]): T =>
  items[Math.floor(Math.random() * items.length)];

const HungerBossGame: React.FC<HungerBossGameProps> = ({
  boostId,
  onGoToOrder,
}) => {
  const durationMs = boostId === "ayran" ? 15_000 : 12_000;
  const targetLifetimeMs = boostId === "focus" ? 1_200 : 850;
  const boost = BOOST_DETAILS[boostId];

  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<"playing" | "result">("playing");
  const [score, setScore] = useState(0);
  const [bossHealth, setBossHealth] = useState(100);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [target, setTarget] = useState<GameTarget | null>(null);
  const [shieldAvailable, setShieldAvailable] = useState(boostId === "doner");
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState("Yemekleri yakala, ofis engellerinden kaç!");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [damageEffect, setDamageEffect] = useState<DamageEffect | null>(null);

  const gameAreaRef = useRef<HTMLDivElement>(null);
  const deadlineRef = useRef(0);
  const targetIdRef = useRef(0);
  const targetTimeoutRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const gameEndedRef = useRef(false);
  const scoreRef = useRef(0);
  const bossHealthRef = useRef(100);
  const shieldAvailableRef = useRef(boostId === "doner");
  const spawnTargetRef = useRef<() => void>(() => undefined);
  const audioContextRef = useRef<AudioContext | null>(null);
  const damageEffectIdRef = useRef(0);
  const damageEffectTimeoutRef = useRef<number | null>(null);

  const playDamageSound = useCallback(
    (blocked: boolean) => {
      if (!soundEnabled) return;

      const AudioContextConstructor =
        window.AudioContext ??
        (window as typeof window & {
          webkitAudioContext?: typeof AudioContext;
        }).webkitAudioContext;
      if (!AudioContextConstructor) return;

      const context =
        audioContextRef.current ?? new AudioContextConstructor();
      audioContextRef.current = context;
      if (context.state === "suspended") void context.resume();

      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;

      oscillator.type = blocked ? "sine" : "square";
      oscillator.frequency.setValueAtTime(blocked ? 420 : 170, now);
      oscillator.frequency.exponentialRampToValueAtTime(
        blocked ? 220 : 55,
        now + (blocked ? 0.12 : 0.2),
      );
      gain.gain.setValueAtTime(blocked ? 0.08 : 0.11, now);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + (blocked ? 0.12 : 0.2),
      );

      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + (blocked ? 0.12 : 0.2));
    },
    [soundEnabled],
  );

  const triggerDamageEffect = useCallback(
    (blocked: boolean) => {
      damageEffectIdRef.current += 1;
      setDamageEffect({ id: damageEffectIdRef.current, blocked });
      playDamageSound(blocked);

      if (!blocked && "vibrate" in navigator) {
        navigator.vibrate(70);
      }

      if (damageEffectTimeoutRef.current !== null) {
        window.clearTimeout(damageEffectTimeoutRef.current);
      }
      damageEffectTimeoutRef.current = window.setTimeout(() => {
        setDamageEffect(null);
        damageEffectTimeoutRef.current = null;
      }, 480);
    },
    [playDamageSound],
  );

  const clearTimers = useCallback(() => {
    if (targetTimeoutRef.current !== null) {
      window.clearTimeout(targetTimeoutRef.current);
      targetTimeoutRef.current = null;
    }
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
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

      if (
        didWin &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        confetti({
          particleCount: 90,
          spread: 85,
          startVelocity: 32,
          origin: { x: 0.5, y: 0.58 },
          colors: ["#6366f1", "#8b5cf6", "#f59e0b", "#10b981"],
          zIndex: 1400,
          disableForReducedMotion: true,
        });
      }
    },
    [clearTimers],
  );

  const createTarget = useCallback((): GameTarget => {
    const isFood = Math.random() < 0.7;
    const item = getRandomItem(isFood ? FOODS : HAZARDS);
    targetIdRef.current += 1;

    return {
      id: targetIdRef.current,
      type: isFood ? "food" : "hazard",
      emoji: item.emoji,
      label: item.label,
      x: 10 + Math.random() * 80,
      y: 25 + Math.random() * 60,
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
    return () => {
      if (damageEffectTimeoutRef.current !== null) {
        window.clearTimeout(damageEffectTimeoutRef.current);
      }
      if (audioContextRef.current?.state !== "closed") {
        void audioContextRef.current?.close();
      }
    };
  }, []);

  useEffect(() => {
    clearTimers();
    gameEndedRef.current = false;
    scoreRef.current = 0;
    bossHealthRef.current = 100;
    shieldAvailableRef.current = boostId === "doner";

    setPhase("playing");
    setScore(0);
    setBossHealth(100);
    setRemainingMs(durationMs);
    setTarget(null);
    setShieldAvailable(boostId === "doner");
    setWon(false);
    setFeedback("Yemekleri yakala, ofis engellerinden kaç!");
    setDamageEffect(null);
    if (damageEffectTimeoutRef.current !== null) {
      window.clearTimeout(damageEffectTimeoutRef.current);
      damageEffectTimeoutRef.current = null;
    }

    deadlineRef.current = Date.now() + durationMs;
    spawnTargetRef.current();
    timerIntervalRef.current = window.setInterval(() => {
      const nextRemaining = Math.max(0, deadlineRef.current - Date.now());
      setRemainingMs(nextRemaining);
      if (nextRemaining <= 0) finishGame(false);
    }, 100);

    window.setTimeout(() => {
      gameAreaRef.current?.focus({ preventScroll: true });
    }, 0);

    return () => {
      gameEndedRef.current = true;
      clearTimers();
    };
  }, [boostId, clearTimers, durationMs, finishGame, runId]);

  const handleTargetClick = (clickedTarget: GameTarget) => {
    if (gameEndedRef.current || target?.id !== clickedTarget.id) return;

    if (targetTimeoutRef.current !== null) {
      window.clearTimeout(targetTimeoutRef.current);
      targetTimeoutRef.current = null;
    }

    if (clickedTarget.type === "food") {
      const nextScore = scoreRef.current + 10;
      const nextHealth = Math.max(0, bossHealthRef.current - 10);
      scoreRef.current = nextScore;
      bossHealthRef.current = nextHealth;
      setScore(nextScore);
      setBossHealth(nextHealth);
      setFeedback(`${clickedTarget.emoji} İsabet! Boss 10 can kaybetti.`);

      if (nextHealth === 0) {
        finishGame(true);
        return;
      }
    } else if (boostId === "doner" && shieldAvailableRef.current) {
      shieldAvailableRef.current = false;
      setShieldAvailable(false);
      setFeedback("🛡️ Döner Zırhı cezayı engelledi!");
      triggerDamageEffect(true);
    } else {
      const nextScore = Math.max(0, scoreRef.current - 5);
      scoreRef.current = nextScore;
      setScore(nextScore);
      setFeedback(`${clickedTarget.emoji} Ofis engeli! 5 puan gitti.`);
      triggerDamageEffect(false);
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
    return (
      <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8">
        <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-white via-indigo-50 to-violet-100 p-6 text-center shadow-xl shadow-indigo-100/50 dark:border-white/10 dark:from-zinc-900 dark:via-indigo-950/50 dark:to-violet-950/50 dark:shadow-none sm:p-8">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-violet-600 text-4xl shadow-xl shadow-indigo-500/25">
            {rank.emoji}
          </div>
          <p className="mt-5 text-[10px] font-black uppercase tracking-[0.22em] text-indigo-500 dark:text-indigo-300">
            Görev Raporu
          </p>
          <h3 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {rank.title}
          </h3>
          <p className="mx-auto mt-2 max-w-lg text-sm font-medium text-slate-500 dark:text-zinc-400">
            {rank.message}
          </p>

          <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-zinc-700 dark:bg-zinc-800/80">
              <p className="text-2xl font-black tabular-nums text-indigo-600 dark:text-indigo-300">
                {score}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Puan
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-zinc-700 dark:bg-zinc-800/80">
              <p className="text-2xl font-black tabular-nums text-rose-500 dark:text-rose-300">
                {bossHealth}
              </p>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Kalan Boss Canı
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => setRunId((current) => current + 1)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-indigo-600 dark:hover:text-indigo-300 dark:focus:ring-indigo-900"
            >
              <RotateCcw className="h-4 w-4" />
              Tekrar Oyna
            </button>
            <button
              type="button"
              onClick={onGoToOrder}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-black text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 dark:focus:ring-indigo-800"
            >
              Siparişe Geç 🚀
            </button>
          </div>
        </div>
      </div>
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
        <button
          type="button"
          onClick={() => setSoundEnabled((current) => !current)}
          aria-label={soundEnabled ? "Oyun sesini kapat" : "Oyun sesini aç"}
          aria-pressed={soundEnabled}
          title={soundEnabled ? "Ses açık" : "Ses kapalı"}
          className="absolute right-3 top-3 z-40 flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200/80 bg-white/90 text-slate-500 shadow-sm backdrop-blur-sm transition hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:border-white/10 dark:bg-zinc-800/90 dark:text-zinc-400 dark:hover:text-indigo-300 dark:focus:ring-indigo-900"
        >
          {soundEnabled ? (
            <Volume2 className="h-4 w-4" />
          ) : (
            <VolumeX className="h-4 w-4" />
          )}
        </button>

        <div
          key={damageEffect?.id ?? "stable-arena"}
          className={`absolute inset-0 ${
            damageEffect
              ? damageEffect.blocked
                ? "animate-game-block"
                : "animate-game-damage"
              : ""
          }`}
        >
          <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle_at_center,_#818cf8_1px,_transparent_1px)] [background-size:22px_22px] dark:opacity-20" />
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

          {damageEffect && (
            <div
              className={`pointer-events-none absolute inset-0 z-30 flex items-center justify-center animate-game-impact ${
                damageEffect.blocked
                  ? "bg-cyan-400/15"
                  : "bg-rose-600/25 [box-shadow:inset_0_0_80px_rgba(190,24,93,0.65)]"
              }`}
              aria-hidden="true"
            >
              <div
                className={`rounded-2xl border px-5 py-3 text-center shadow-2xl backdrop-blur-sm ${
                  damageEffect.blocked
                    ? "border-cyan-300/50 bg-cyan-950/85 text-cyan-100"
                    : "border-rose-300/50 bg-rose-950/90 text-rose-100"
                }`}
              >
                <span className="block text-4xl">
                  {damageEffect.blocked ? "🛡️" : "💥"}
                </span>
                <span className="mt-1 block text-sm font-black uppercase tracking-[0.18em]">
                  {damageEffect.blocked ? "Bloklandı!" : "-5 Puan"}
                </span>
              </div>
            </div>
          )}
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
