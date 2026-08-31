import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Brain, Clock3, ShieldCheck, SkipForward, Trophy } from "lucide-react";
import GameImpactOverlay from "./GameImpactOverlay";
import GameSoundButton from "./GameSoundButton";
import MiniGameResult from "./MiniGameResult";
import type { MiniGameProps } from "./gameTypes";
import { useGameFeedback } from "./useGameFeedback";
import { useGameScoreSubmission } from "./useGameScoreSubmission";

interface MemoryCard {
  id: string;
  pairId: string;
  emoji: string;
  label: string;
}

const CARD_POOL = [
  { pairId: "doner", emoji: "🥙", label: "Döner" },
  { pairId: "pizza", emoji: "🍕", label: "Pizza" },
  { pairId: "burger", emoji: "🍔", label: "Burger" },
  { pairId: "wrap", emoji: "🌯", label: "Dürüm" },
  { pairId: "chicken", emoji: "🍗", label: "Tavuk" },
  { pairId: "ayran", emoji: "🥛", label: "Ayran" },
];

const shuffle = <T,>(items: T[]): T[] => {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[randomIndex]] = [copy[randomIndex], copy[index]];
  }
  return copy;
};

const createDeck = (): MemoryCard[] =>
  shuffle(
    shuffle(CARD_POOL)
      .slice(0, 4)
      .flatMap((item) => [
        { ...item, id: `${item.pairId}-a` },
        { ...item, id: `${item.pairId}-b` },
      ]),
  );

const MemoryTrayGame: React.FC<MiniGameProps> = ({
  boostId,
  soundEnabled,
  onToggleSound,
  onChooseGame,
  onGoToOrder,
}) => {
  const durationMs = boostId === "ayran" ? 23_000 : 20_000;
  const previewMs = boostId === "focus" ? 2_800 : 1_600;

  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<"preview" | "playing" | "result">(
    "preview",
  );
  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [openedIds, setOpenedIds] = useState<string[]>([]);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [remainingMs, setRemainingMs] = useState(durationMs);
  const [shieldAvailable, setShieldAvailable] = useState(boostId === "doner");
  const [won, setWon] = useState(false);
  const [feedback, setFeedback] = useState("Kartları aklında tut!");

  const gridRef = useRef<HTMLDivElement>(null);
  const previewTimeoutRef = useRef<number | null>(null);
  const resolutionTimeoutRef = useRef<number | null>(null);
  const focusTimeoutRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const deadlineRef = useRef(0);
  const gameEndedRef = useRef(false);
  const lockedRef = useRef(true);
  const scoreRef = useRef(0);
  const matchedIdsRef = useRef<string[]>([]);
  const shieldAvailableRef = useRef(boostId === "doner");
  const { impact, triggerDamage, playSuccess, clearImpact } =
    useGameFeedback(soundEnabled, "memory", phase !== "result");
  const {
    submission,
    submit: submitScore,
    retry: retryScore,
    reset: resetScoreSubmission,
  } = useGameScoreSubmission("memory", boostId);

  const clearTimers = useCallback(() => {
    if (previewTimeoutRef.current !== null) {
      window.clearTimeout(previewTimeoutRef.current);
      previewTimeoutRef.current = null;
    }
    if (resolutionTimeoutRef.current !== null) {
      window.clearTimeout(resolutionTimeoutRef.current);
      resolutionTimeoutRef.current = null;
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
      lockedRef.current = true;
      clearTimers();
      setWon(didWin);
      setPhase("result");
      void submitScore(scoreRef.current);

      if (
        didWin &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        confetti({
          particleCount: 80,
          spread: 80,
          origin: { x: 0.5, y: 0.6 },
          colors: ["#6366f1", "#8b5cf6", "#10b981", "#f59e0b"],
          zIndex: 1400,
          disableForReducedMotion: true,
        });
      }
    },
    [clearTimers, submitScore],
  );

  useEffect(() => {
    clearTimers();
    clearImpact();
    resetScoreSubmission();
    const nextDeck = createDeck();
    gameEndedRef.current = false;
    lockedRef.current = true;
    scoreRef.current = 0;
    matchedIdsRef.current = [];
    shieldAvailableRef.current = boostId === "doner";

    setCards(nextDeck);
    setPhase("preview");
    setOpenedIds([]);
    setMatchedIds([]);
    setScore(0);
    setRemainingMs(durationMs);
    setShieldAvailable(boostId === "doner");
    setWon(false);
    setFeedback("Kartları aklında tut!");

    previewTimeoutRef.current = window.setTimeout(() => {
      lockedRef.current = false;
      setPhase("playing");
      setFeedback("Aynı yemekleri eşleştir.");
      deadlineRef.current = Date.now() + durationMs;
      timerIntervalRef.current = window.setInterval(() => {
        const nextRemaining = Math.max(0, deadlineRef.current - Date.now());
        setRemainingMs(nextRemaining);
        if (nextRemaining <= 0) finishGame(false);
      }, 100);
      focusTimeoutRef.current = window.setTimeout(() => {
        gridRef.current?.focus({ preventScroll: true });
        focusTimeoutRef.current = null;
      }, 0);
    }, previewMs);

    return () => {
      gameEndedRef.current = true;
      clearTimers();
    };
  }, [boostId, clearImpact, clearTimers, durationMs, finishGame, previewMs, resetScoreSubmission, runId]);

  const handleCardClick = (card: MemoryCard) => {
    if (
      phase !== "playing" ||
      lockedRef.current ||
      openedIds.includes(card.id) ||
      matchedIdsRef.current.includes(card.id)
    ) {
      return;
    }

    const nextOpened = [...openedIds, card.id];
    setOpenedIds(nextOpened);
    if (nextOpened.length < 2) return;

    lockedRef.current = true;
    const firstCard = cards.find((item) => item.id === nextOpened[0]);
    const isMatch = firstCard?.pairId === card.pairId;

    resolutionTimeoutRef.current = window.setTimeout(() => {
      if (gameEndedRef.current) return;

      if (isMatch) {
        const nextMatched = [...matchedIdsRef.current, ...nextOpened];
        const earnedPoints = boostId === "focus" ? 30 : 25;
        const nextScore = scoreRef.current + earnedPoints;
        matchedIdsRef.current = nextMatched;
        scoreRef.current = nextScore;
        setMatchedIds(nextMatched);
        setScore(nextScore);
        setFeedback(`${card.emoji} Eşleşme tamam! +${earnedPoints} puan`);
        playSuccess();
        setOpenedIds([]);

        if (nextMatched.length === cards.length) {
          finishGame(true);
          return;
        }
      } else if (boostId === "doner" && shieldAvailableRef.current) {
        shieldAvailableRef.current = false;
        setShieldAvailable(false);
        setFeedback("🛡️ Döner Zırhı ilk hatayı engelledi!");
        triggerDamage(true);
        setOpenedIds([]);
      } else {
        const nextScore = Math.max(0, scoreRef.current - 5);
        scoreRef.current = nextScore;
        setScore(nextScore);
        setFeedback("💥 Yanlış eşleşme! 5 puan gitti.");
        triggerDamage(false);
        setOpenedIds([]);
      }

      lockedRef.current = false;
      resolutionTimeoutRef.current = null;
    }, isMatch ? 380 : 650);
  };

  const rank = useMemo(() => {
    if (won) {
      return {
        emoji: "🧠",
        title: "Hafıza Şefi",
        message: "Tepsideki hiçbir lezzet senden kaçamadı.",
      };
    }
    if (score >= 60) {
      return {
        emoji: "🍽️",
        title: "Tepsi Ustası",
        message: "Menü hafızan ofis ortalamasının çok üzerinde.",
      };
    }
    if (score >= 30) {
      return {
        emoji: "🧑‍🍳",
        title: "Sipariş Çırağı",
        message: "Birkaç tur daha, bütün menü zihnine kazınacak.",
      };
    }
    return {
      emoji: "🌱",
      title: "Gurme Adayı",
      message: "Açlık hafızayı zorlamış; sipariş takviyesi şart.",
    };
  }, [score, won]);

  if (phase === "result") {
    return (
      <MiniGameResult
        emoji={rank.emoji}
        title={rank.title}
        message={rank.message}
        stats={[
          { label: "Ham Puan", value: score, tone: "indigo" },
          {
            label: "Eşleşme",
            value: `${matchedIds.length / 2}/4`,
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
          <Brain className="mx-auto mb-1 h-4 w-4 text-violet-500" />
          <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">
            {matchedIds.length / 2}/4
          </p>
          <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
            Eşleşme
          </p>
        </div>
      </div>

      <div className="mb-3 flex min-h-8 items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/80 px-3 py-2 dark:border-indigo-900/50 dark:bg-indigo-950/30">
        <p aria-live="polite" className="text-[10px] font-bold text-indigo-700 dark:text-indigo-300 sm:text-xs">
          {feedback}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {boostId === "doner" && (
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[8px] font-black uppercase ${
              shieldAvailable
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-slate-100 text-slate-400 dark:bg-zinc-800 dark:text-zinc-500"
            }`}>
              <ShieldCheck className="h-3 w-3" />
              {shieldAvailable ? "Zırh" : "Bitti"}
            </span>
          )}
          <GameSoundButton enabled={soundEnabled} onToggle={onToggleSound} />
        </div>
      </div>

      <div
        ref={gridRef}
        tabIndex={-1}
        aria-label="Hafıza Tepsisi kart alanı"
        className="relative overflow-hidden rounded-3xl border-2 border-violet-200 bg-gradient-to-br from-violet-50 via-white to-indigo-100 p-4 outline-none ring-violet-300 focus:ring-4 dark:border-violet-900/60 dark:from-slate-950 dark:via-zinc-900 dark:to-violet-950 dark:focus:ring-violet-800 sm:p-5"
      >
        <div
          key={impact?.id ?? "stable-memory"}
          className={`relative grid grid-cols-4 gap-2 sm:gap-3 ${
            impact
              ? impact.blocked
                ? "animate-game-block"
                : "animate-game-damage"
              : ""
          }`}
        >
          {cards.map((card) => {
            const isMatched = matchedIds.includes(card.id);
            const isVisible =
              phase === "preview" || openedIds.includes(card.id) || isMatched;
            return (
              <button
                key={card.id}
                type="button"
                disabled={phase !== "playing" || isMatched}
                onClick={() => handleCardClick(card)}
                aria-label={isVisible ? card.label : "Kapalı yemek kartı"}
                className={`flex aspect-[3/4] min-h-20 items-center justify-center rounded-2xl border-2 text-3xl shadow-sm transition duration-200 focus:outline-none focus:ring-4 focus:ring-violet-300 sm:min-h-24 sm:text-4xl ${
                  isVisible
                    ? isMatched
                      ? "border-emerald-300 bg-emerald-50 dark:border-emerald-700 dark:bg-emerald-950/50"
                      : "border-violet-300 bg-white dark:border-violet-700 dark:bg-zinc-800"
                    : "border-indigo-300 bg-gradient-to-br from-indigo-500 to-violet-600 text-white hover:-translate-y-1 hover:shadow-lg dark:border-indigo-700"
                }`}
              >
                <span aria-hidden="true">{isVisible ? card.emoji : "?"}</span>
              </button>
            );
          })}
          <GameImpactOverlay impact={impact} />
        </div>
      </div>

      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={onGoToOrder}
          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-indigo-300 dark:focus:ring-indigo-900"
        >
          Oyunu Geç
          <SkipForward className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default MemoryTrayGame;
