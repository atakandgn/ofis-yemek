import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { themedConfettiColors } from "../../utils/themedConfetti";
import { Clock3, Heart, Layers3, SkipForward, Trophy } from "lucide-react";
import GameImpactOverlay from "./GameImpactOverlay";
import GameSoundButton from "./GameSoundButton";
import MiniGameResult from "./MiniGameResult";
import type { MiniGameProps } from "./gameTypes";
import { useGameFeedback } from "./useGameFeedback";
import { useGameScoreSubmission } from "./useGameScoreSubmission";

interface TowerLayer {
  id: number;
  x: number;
  width: number;
  points: number;
}

const INITIAL_BLOCK_WIDTH = 38;
const BASE_WIDTH = 42;
const WIDTH_SHRINK_PER_LEVEL = 2.25;
const MIN_BLOCK_WIDTH = 20;
const MIN_X = 3;
const BASE_X = (100 - BASE_WIDTH) / 2;
const TARGET_LAYERS = 9;

const getMaxX = (width: number) => 100 - width - MIN_X;

function seededStart(seed: number) {
  let value = seed | 0;
  const next = () => {
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    return (value >>> 0) / 4_294_967_296;
  };
  return {
    x: MIN_X + next() * (getMaxX(INITIAL_BLOCK_WIDTH) - MIN_X),
    direction: next() < 0.5 ? -1 : 1,
  };
}

const DonerTowerGame: React.FC<MiniGameProps> = ({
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
  const durationMs = challengeMode
    ? 18_000
    : boostId === "ayran"
      ? 21_000
      : 18_000;
  const baseSpeed = !challengeMode && boostId === "focus" ? 28.8 : 36;
  const maxLives = !challengeMode && boostId === "doner" ? 3 : 2;

  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<"countdown" | "playing" | "result">(
    challengeMode ? "countdown" : "playing",
  );
  const [layers, setLayers] = useState<TowerLayer[]>([]);
  const [currentX, setCurrentX] = useState(MIN_X);
  const [currentWidth, setCurrentWidth] = useState(INITIAL_BLOCK_WIDTH);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(maxLives);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [dropLocked, setDropLocked] = useState(false);
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState("Doğru anda bırak ve kuleyi yükselt!");

  const arenaRef = useRef<HTMLDivElement>(null);
  const animationFrameRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const unlockTimeoutRef = useRef<number | null>(null);
  const finishDelayTimeoutRef = useRef<number | null>(null);
  const focusTimeoutRef = useRef<number | null>(null);
  const deadlineRef = useRef(0);
  const lastFrameTimeRef = useRef(0);
  const currentXRef = useRef(MIN_X);
  const currentWidthRef = useRef(INITIAL_BLOCK_WIDTH);
  const directionRef = useRef(1);
  const layersRef = useRef<TowerLayer[]>([]);
  const levelRef = useRef(0);
  const scoreRef = useRef(0);
  const livesRef = useRef(maxLives);
  const dropLockedRef = useRef(false);
  const gameEndedRef = useRef(false);
  const challengeFinishRef = useRef(challenge?.onFinish);
  challengeFinishRef.current = challenge?.onFinish;
  const { impact, triggerDamage, playSuccess, clearImpact } =
    useGameFeedback(soundEnabled, "tower", phase === "playing");
  const {
    submission,
    submit: submitScore,
    retry: retryScore,
    reset: resetScoreSubmission,
  } = useGameScoreSubmission("tower", boostId);

  const clearTimers = useCallback(() => {
    if (animationFrameRef.current !== null) {
      window.cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (unlockTimeoutRef.current !== null) {
      window.clearTimeout(unlockTimeoutRef.current);
      unlockTimeoutRef.current = null;
    }
    if (finishDelayTimeoutRef.current !== null) {
      window.clearTimeout(finishDelayTimeoutRef.current);
      finishDelayTimeoutRef.current = null;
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
      dropLockedRef.current = true;
      clearTimers();
      setDropLocked(true);
      setWon(didWin);
      setPhase("result");
      if (challengeMode) challengeFinishRef.current?.(scoreRef.current);
      else void submitScore(scoreRef.current);

      if (
        didWin &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        confetti({
          particleCount: 100,
          spread: 90,
          startVelocity: 34,
          origin: { x: 0.5, y: 0.58 },
          colors: themedConfettiColors(["#f97316", "#f59e0b", "#6366f1", "#10b981"]),
          zIndex: 1400,
          disableForReducedMotion: true,
        });
      }
    },
    [challengeMode, clearTimers, submitScore],
  );

  const resetMovingLayer = useCallback((level: number, width: number) => {
    dropLockedRef.current = true;
    setDropLocked(true);
    const startFromRight = level % 2 === 1;
    const nextX = startFromRight ? getMaxX(width) : MIN_X;
    currentXRef.current = nextX;
    currentWidthRef.current = width;
    directionRef.current = startFromRight ? -1 : 1;
    lastFrameTimeRef.current = 0;
    setCurrentX(nextX);
    setCurrentWidth(width);

    unlockTimeoutRef.current = window.setTimeout(() => {
      dropLockedRef.current = false;
      setDropLocked(false);
      unlockTimeoutRef.current = null;
    }, 240);
  }, []);

  useEffect(() => {
    clearTimers();
    clearImpact();
    resetScoreSubmission();
    gameEndedRef.current = false;
    dropLockedRef.current = false;
    layersRef.current = [];
    levelRef.current = 0;
    scoreRef.current = 0;
    livesRef.current = maxLives;
    const seeded = challengeSeed === null ? null : seededStart(challengeSeed);
    const initialX = seeded?.x ?? MIN_X;
    currentXRef.current = initialX;
    currentWidthRef.current = INITIAL_BLOCK_WIDTH;
    directionRef.current = seeded?.direction ?? 1;
    lastFrameTimeRef.current = 0;

    setPhase(challengeMode ? "countdown" : "playing");
    setLayers([]);
    setCurrentX(initialX);
    setCurrentWidth(INITIAL_BLOCK_WIDTH);
    setScore(0);
    setLives(maxLives);
    setRemainingMs(durationMs);
    setDropLocked(false);
    setWon(false);
    setFeedback("Doğru anda bırak ve kuleyi yükselt!");

    const startsAt = challengeStartsAt ? Date.parse(challengeStartsAt) : Date.now();
    deadlineRef.current = challengeEndsAt
      ? Date.parse(challengeEndsAt)
      : startsAt + durationMs;
    timerIntervalRef.current = window.setInterval(() => {
      const now = Date.now();
      const nextRemaining = Math.max(0, deadlineRef.current - now);
      setRemainingMs(nextRemaining);
      if (now < startsAt) return;
      setPhase("playing");
      if (nextRemaining <= 0) finishGame(false);
    }, 100);

    const animate = (timestamp: number) => {
      if (gameEndedRef.current) return;
      if (lastFrameTimeRef.current === 0) lastFrameTimeRef.current = timestamp;
      const deltaSeconds = Math.min(
        (timestamp - lastFrameTimeRef.current) / 1000,
        0.05,
      );
      lastFrameTimeRef.current = timestamp;

      if (Date.now() >= startsAt && !dropLockedRef.current) {
        const speed = baseSpeed * (1 + levelRef.current * 0.08);
        const maxX = getMaxX(currentWidthRef.current);
        let nextX =
          currentXRef.current + directionRef.current * speed * deltaSeconds;
        if (nextX >= maxX) {
          nextX = maxX;
          directionRef.current = -1;
        } else if (nextX <= MIN_X) {
          nextX = MIN_X;
          directionRef.current = 1;
        }
        currentXRef.current = nextX;
        setCurrentX(nextX);
      }

      animationFrameRef.current = window.requestAnimationFrame(animate);
    };
    animationFrameRef.current = window.requestAnimationFrame(animate);
    focusTimeoutRef.current = window.setTimeout(() => {
      arenaRef.current?.focus({ preventScroll: true });
      focusTimeoutRef.current = null;
    }, 0);

    return () => {
      gameEndedRef.current = true;
      clearTimers();
    };
  }, [baseSpeed, boostId, challengeEndsAt, challengeMode, challengeSeed, challengeStartsAt, clearImpact, clearTimers, durationMs, finishGame, maxLives, resetScoreSubmission, runId]);

  const handleDrop = () => {
    if (
      gameEndedRef.current ||
      dropLockedRef.current ||
      (challengeStartsAt !== null && Date.now() < Date.parse(challengeStartsAt))
    ) return;

    const previousLayer = layersRef.current[layersRef.current.length - 1];
    const previousCenter = previousLayer
      ? previousLayer.x + previousLayer.width / 2
      : BASE_X + BASE_WIDTH / 2;
    const currentCenter = currentXRef.current + currentWidthRef.current / 2;
    const distance = Math.abs(currentCenter - previousCenter);
    const placementTolerance = Math.max(5, currentWidthRef.current * 0.42);
    const perfectThreshold = placementTolerance * 0.2;
    const goodThreshold = placementTolerance * 0.55;

    if (distance <= placementTolerance) {
      const basePoints =
        distance <= perfectThreshold ? 20 : distance <= goodThreshold ? 15 : 10;
      const points = boostId === "focus" ? Math.round(basePoints * 1.2) : basePoints;
      const nextLayer: TowerLayer = {
        id: levelRef.current + 1,
        x: currentXRef.current,
        width: currentWidthRef.current,
        points,
      };
      const nextLayers = [...layersRef.current, nextLayer];
      const nextScore = scoreRef.current + points;
      layersRef.current = nextLayers;
      levelRef.current = nextLayers.length;
      scoreRef.current = nextScore;
      setLayers(nextLayers);
      setScore(nextScore);
      setFeedback(
        `${
          distance <= perfectThreshold
            ? `🎯 Kusursuz yerleşim! +${points}`
            : distance <= goodThreshold
              ? `✨ Güzel yerleşim! +${points}`
              : `👍 Kat yerinde! +${points}`
        } • Sıradaki kat daha dar!`,
      );
      playSuccess();

      if (nextLayers.length === TARGET_LAYERS) {
        finishGame(true);
        return;
      }
      const nextWidth = Math.max(
        MIN_BLOCK_WIDTH,
        currentWidthRef.current - WIDTH_SHRINK_PER_LEVEL,
      );
      resetMovingLayer(nextLayers.length, nextWidth);
      return;
    }

    const nextLives = Math.max(0, livesRef.current - 1);
    livesRef.current = nextLives;
    setLives(nextLives);
    setFeedback("💥 Kat düştü! Bir can kaybettin.");
    triggerDamage(false);

    if (nextLives === 0) {
      dropLockedRef.current = true;
      setDropLocked(true);
      if (animationFrameRef.current !== null) {
        window.cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
      if (timerIntervalRef.current !== null) {
        window.clearInterval(timerIntervalRef.current);
        timerIntervalRef.current = null;
      }
      finishDelayTimeoutRef.current = window.setTimeout(() => {
        finishDelayTimeoutRef.current = null;
        finishGame(false);
      }, 430);
      return;
    }

    resetMovingLayer(levelRef.current, currentWidthRef.current);
  };

  const rank = useMemo(() => {
    if (won) {
      return {
        emoji: "🏗️",
        title: "Döner Mimarı",
        message: "Dokuz katlık mesai anıtı başarıyla tamamlandı.",
      };
    }
    if (score >= 100) {
      return {
        emoji: "🥙",
        title: "Kule Ustası",
        message: "Biraz daha süreyle plaza manzarasını kapatacaktın.",
      };
    }
    if (score >= 50) {
      return {
        emoji: "🧱",
        title: "Usta Yardımcısı",
        message: "Temel sağlam; birkaç kat daha pratik gerekiyor.",
      };
    }
    return {
      emoji: "🌯",
      title: "Dürüm Stajyeri",
      message: "Kule olmadı ama malzemeler hâlâ gayet yenilebilir.",
    };
  }, [score, won]);

  if (phase === "result") {
    if (challengeMode) {
      return (
        <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5 text-center dark:border-orange-900/60 dark:bg-orange-950/20">
          <span className="text-4xl" aria-hidden="true">🥙</span>
          <h3 className="mt-2 text-xl font-black text-slate-900 dark:text-white">Senin skorun: {score}</h3>
          <p className="mt-1 text-sm font-bold text-slate-600 dark:text-zinc-300">
            {challenge?.opponentScore === null || challenge?.opponentScore === undefined
              ? "Rakibin turunu tamamlıyor…"
              : `Rakip skoru: ${challenge.opponentScore}`}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-zinc-400">Sunucu sonucu kaydediyor. Bu maç solo lig puanını etkilemez.</p>
        </div>
      );
    }
    return (
      <MiniGameResult
        emoji={rank.emoji}
        title={rank.title}
        message={rank.message}
        stats={[
          { label: "Ham Puan", value: score, tone: "amber" },
          {
            label: "Kat",
            value: `${layers.length}/${TARGET_LAYERS}`,
            tone: "emerald",
          },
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
        <div className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-center dark:border-zinc-700 dark:bg-zinc-800/90">
          <Clock3 className="mx-auto mb-1 h-4 w-4 text-amber-500" />
          <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
            {Math.ceil(remainingMs / 1000)}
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
          <Layers3 className="mx-auto mb-1 h-4 w-4 text-orange-500" />
          <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
            {layers.length}/{TARGET_LAYERS}
          </p>
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Kat
          </p>
        </div>
      </div>

      <div className="mb-3 flex min-h-8 items-center justify-between gap-3 rounded-xl border border-orange-100 bg-orange-50/80 px-3 py-2 dark:border-orange-900/50 dark:bg-orange-950/30">
        <p aria-live="polite" className="text-[10px] font-bold text-orange-700 dark:text-orange-300 sm:text-xs">
          {feedback}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          <span className="inline-flex items-center gap-0.5" aria-label={`${lives} can kaldı`}>
            {Array.from({ length: maxLives }, (_, heart) => (
              <Heart
                key={heart}
                className={`h-4 w-4 ${
                  heart < lives
                    ? "fill-rose-500 text-rose-500"
                    : "fill-slate-200 text-slate-300 dark:fill-zinc-700 dark:text-zinc-600"
                }`}
              />
            ))}
          </span>
          <GameSoundButton enabled={soundEnabled} onToggle={onToggleSound} />
        </div>
      </div>

      <div
        ref={arenaRef}
        tabIndex={0}
        role="button"
        aria-disabled={dropLocked}
        onClick={handleDrop}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            handleDrop();
          }
        }}
        aria-label="Döner Kulesi oyun alanı. Katı bırakmak için Enter veya boşluk tuşuna basın."
        className="relative h-[clamp(270px,40vh,340px)] overflow-hidden rounded-3xl border-2 border-orange-200 bg-gradient-to-b from-sky-100 via-orange-50 to-amber-100 outline-none ring-orange-300 focus:ring-4 dark:border-orange-900/60 dark:from-slate-950 dark:via-zinc-900 dark:to-orange-950 dark:focus:ring-orange-800"
      >
        <div
          key={impact?.id ?? "stable-tower"}
          className={`absolute inset-0 ${
            impact
              ? impact.blocked
                ? "animate-game-block"
                : "animate-game-damage"
              : ""
          }`}
        >
          <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:linear-gradient(rgba(99,102,241,0.2)_1px,transparent_1px),linear-gradient(90deg,rgba(99,102,241,0.2)_1px,transparent_1px)] [background-size:24px_24px] dark:opacity-10" />

          <div
            className="absolute h-6 rounded-lg border-2 border-slate-500 bg-gradient-to-r from-slate-600 to-slate-700 shadow-lg"
            style={{ left: `${BASE_X}%`, width: `${BASE_WIDTH}%`, bottom: 12 }}
          />

          {layers.map((layer, index) => (
            <div
              key={layer.id}
              className="absolute flex h-6 items-center justify-center rounded-lg border-2 border-orange-400 bg-gradient-to-r from-orange-500 via-amber-400 to-orange-500 text-sm shadow-md shadow-orange-900/20"
              style={{
                left: `${layer.x}%`,
                width: `${layer.width}%`,
                bottom: 38 + index * 25,
              }}
              title={`Kat ${index + 1}: ${layer.points} puan`}
            >
              <span aria-hidden="true">🥙</span>
            </div>
          ))}

          <div
            className={`absolute flex h-6 items-center justify-center rounded-lg border-2 border-indigo-400 bg-gradient-to-r from-indigo-500 via-violet-500 to-indigo-500 text-sm shadow-lg shadow-indigo-500/30 ${
              dropLocked ? "opacity-50" : ""
            }`}
            style={{
              left: `${currentX}%`,
              width: `${currentWidth}%`,
              bottom: 38 + layers.length * 25,
            }}
          >
            <span aria-hidden="true">🥙</span>
          </div>

          <GameImpactOverlay impact={impact} damageLabel="-1 Can" />
        </div>
        {phase === "countdown" && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-950/70 text-center text-white backdrop-blur-sm" role="status" aria-live="assertive">
            <p className="text-xs font-black uppercase tracking-[0.2em] text-orange-200">Rakibinle aynı anda başlıyorsun</p>
            <p className="mt-2 text-6xl font-black tabular-nums">
              {challengeStartsAt && Date.now() < Date.parse(challengeStartsAt)
                ? Math.max(1, Math.ceil((Date.parse(challengeStartsAt) - Date.now()) / 1000))
                : "GO!"}
            </p>
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={handleDrop}
        disabled={dropLocked || phase !== "playing"}
        className="mt-3 w-full rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-orange-500/25 transition hover:from-orange-600 hover:to-amber-600 focus:outline-none focus:ring-4 focus:ring-orange-300 disabled:cursor-wait disabled:opacity-60 dark:focus:ring-orange-900"
      >
        Katı Bırak 🥙
      </button>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="hidden text-[10px] font-semibold text-slate-400 dark:text-zinc-500 sm:block">
          {boostId === "focus"
            ? "Odak İksiri: kule %20 daha yavaş, puanlar %20 fazla"
            : boostId === "ayran"
              ? "Ayran Kalkanı: +3 saniye"
              : "Döner Zırhı: +1 başlangıç canı"}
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

export default DonerTowerGame;
