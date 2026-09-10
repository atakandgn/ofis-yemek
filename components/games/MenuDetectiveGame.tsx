import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Clock3, Search, ShieldCheck, SkipForward, Trophy } from "lucide-react";
import GameImpactOverlay from "./GameImpactOverlay";
import GameSoundButton from "./GameSoundButton";
import MiniGameResult from "./MiniGameResult";
import type { MiniGameProps } from "./gameTypes";
import {
  DETECTIVE_QUESTION_COUNT,
  DETECTIVE_POOL_SIZE,
  buildDetectiveQuestions,
  getDetectiveConfig,
  scoreDetectiveAnswer,
  type DetectiveQuestion,
} from "./menuDetectiveRules";
import { useGameFeedback } from "./useGameFeedback";
import { useGameScoreSubmission } from "./useGameScoreSubmission";

const MenuDetectiveGame: React.FC<MiniGameProps> = ({
  boostId,
  soundEnabled,
  onToggleSound,
  onChooseGame,
  onGoToOrder,
}) => {
  const config = getDetectiveConfig(boostId);
  const [runId, setRunId] = useState(0);
  const [phase, setPhase] = useState<"playing" | "result">("playing");
  const [questions, setQuestions] = useState<DetectiveQuestion[]>(() =>
    buildDetectiveQuestions(),
  );
  const [questionIndex, setQuestionIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [remainingMs, setRemainingMs] = useState(config.durationMs);
  const [shieldAvailable, setShieldAvailable] = useState(boostId === "doner");
  const [feedback, setFeedback] = useState(`${DETECTIVE_POOL_SIZE} soruluk arşivden gelen ipucunu çöz!`);
  const [completed, setCompleted] = useState(false);

  const gameAreaRef = useRef<HTMLDivElement>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const questionTimeoutRef = useRef<number | null>(null);
  const nextQuestionTimeoutRef = useRef<number | null>(null);
  const focusTimeoutRef = useRef<number | null>(null);
  const deadlineRef = useRef(0);
  const questionsRef = useRef(questions);
  const questionIndexRef = useRef(0);
  const scoreRef = useRef(0);
  const correctAnswersRef = useRef(0);
  const shieldAvailableRef = useRef(boostId === "doner");
  const questionLockedRef = useRef(false);
  const gameEndedRef = useRef(false);
  const expireQuestionRef = useRef<() => void>(() => undefined);
  const { impact, triggerDamage, playSuccess, clearImpact } =
    useGameFeedback(soundEnabled, "detective", phase === "playing");
  const {
    submission,
    submit: submitScore,
    retry: retryScore,
    reset: resetScoreSubmission,
  } = useGameScoreSubmission("detective", boostId);

  const clearTimers = useCallback(() => {
    if (timerIntervalRef.current !== null) window.clearInterval(timerIntervalRef.current);
    if (questionTimeoutRef.current !== null) window.clearTimeout(questionTimeoutRef.current);
    if (nextQuestionTimeoutRef.current !== null) window.clearTimeout(nextQuestionTimeoutRef.current);
    if (focusTimeoutRef.current !== null) window.clearTimeout(focusTimeoutRef.current);
    timerIntervalRef.current = null;
    questionTimeoutRef.current = null;
    nextQuestionTimeoutRef.current = null;
    focusTimeoutRef.current = null;
  }, []);

  const finishGame = useCallback(
    (didComplete: boolean) => {
      if (gameEndedRef.current) return;
      gameEndedRef.current = true;
      clearTimers();
      setCompleted(didComplete);
      setPhase("result");
      void submitScore(scoreRef.current);
      if (
        didComplete &&
        correctAnswersRef.current >= 8 &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        confetti({
          particleCount: 100,
          spread: 90,
          origin: { x: 0.5, y: 0.58 },
          colors: ["#d946ef", "#8b5cf6", "#6366f1", "#f59e0b"],
          zIndex: 1400,
          disableForReducedMotion: true,
        });
      }
    },
    [clearTimers, submitScore],
  );

  const scheduleQuestionTimeout = useCallback(() => {
    if (questionTimeoutRef.current !== null) {
      window.clearTimeout(questionTimeoutRef.current);
    }
    questionTimeoutRef.current = window.setTimeout(
      () => expireQuestionRef.current(),
      config.questionDurationMs,
    );
  }, [config.questionDurationMs]);

  const advanceQuestion = useCallback(() => {
    const nextIndex = questionIndexRef.current + 1;
    if (nextIndex >= questionsRef.current.length) {
      finishGame(true);
      return;
    }
    questionIndexRef.current = nextIndex;
    questionLockedRef.current = false;
    setQuestionIndex(nextIndex);
    setFeedback("Yeni ipucu geldi; lezzeti yakala!");
    scheduleQuestionTimeout();
  }, [finishGame, scheduleQuestionTimeout]);

  const answerQuestion = useCallback(
    (answerId: string | null) => {
      if (gameEndedRef.current || questionLockedRef.current) return;
      const question = questionsRef.current[questionIndexRef.current];
      if (!question) return;
      questionLockedRef.current = true;
      if (questionTimeoutRef.current !== null) {
        window.clearTimeout(questionTimeoutRef.current);
        questionTimeoutRef.current = null;
      }

      const correct = answerId === question.answerId;
      const outcome = scoreDetectiveAnswer({
        score: scoreRef.current,
        correct,
        boostId,
        shieldAvailable: shieldAvailableRef.current,
      });
      scoreRef.current = outcome.score;
      shieldAvailableRef.current = outcome.shieldAvailable;
      setScore(outcome.score);
      setShieldAvailable(outcome.shieldAvailable);

      if (correct) {
        correctAnswersRef.current += 1;
        setCorrectAnswers(correctAnswersRef.current);
        setFeedback(`🔎 Doğru cevap! +${outcome.points} puan`);
        playSuccess();
      } else if (outcome.blocked) {
        setFeedback("🛡️ Döner Zırhı bu hatanın cezasını engelledi!");
        triggerDamage(true);
      } else {
        setFeedback(
          answerId === null
            ? "⌛ İpucunun süresi doldu! 5 puan gitti."
            : "❌ Yanlış lezzet! 5 puan gitti.",
        );
        triggerDamage(false);
      }

      nextQuestionTimeoutRef.current = window.setTimeout(advanceQuestion, 260);
    },
    [advanceQuestion, boostId, playSuccess, triggerDamage],
  );

  useEffect(() => {
    expireQuestionRef.current = () => answerQuestion(null);
  }, [answerQuestion]);

  useEffect(() => {
    clearTimers();
    clearImpact();
    resetScoreSubmission();
    const nextQuestions = buildDetectiveQuestions();
    questionsRef.current = nextQuestions;
    questionIndexRef.current = 0;
    scoreRef.current = 0;
    correctAnswersRef.current = 0;
    shieldAvailableRef.current = boostId === "doner";
    questionLockedRef.current = false;
    gameEndedRef.current = false;
    setPhase("playing");
    setQuestions(nextQuestions);
    setQuestionIndex(0);
    setScore(0);
    setCorrectAnswers(0);
    setRemainingMs(config.durationMs);
    setShieldAvailable(boostId === "doner");
    setFeedback(`${DETECTIVE_POOL_SIZE} soruluk arşivden gelen ipucunu çöz!`);
    setCompleted(false);

    deadlineRef.current = Date.now() + config.durationMs;
    timerIntervalRef.current = window.setInterval(() => {
      const nextRemaining = Math.max(0, deadlineRef.current - Date.now());
      setRemainingMs(nextRemaining);
      if (nextRemaining <= 0) finishGame(false);
    }, 100);
    scheduleQuestionTimeout();
    focusTimeoutRef.current = window.setTimeout(() => {
      gameAreaRef.current?.focus({ preventScroll: true });
      focusTimeoutRef.current = null;
    }, 0);

    return () => {
      gameEndedRef.current = true;
      clearTimers();
    };
  }, [boostId, clearImpact, clearTimers, config.durationMs, finishGame, resetScoreSubmission, runId, scheduleQuestionTimeout]);

  const rank = useMemo(() => {
    if (correctAnswers === DETECTIVE_QUESTION_COUNT) {
      return { emoji: "🕵️", title: "Lezzet Dedektifi", message: "Bütün ipuçlarını çözdün; menüde senden hiçbir şey saklanamaz." };
    }
    if (correctAnswers >= 7) {
      return { emoji: "🔎", title: "Menü Müfettişi", message: "Lezzet izlerinin neredeyse tamamını doğru takip ettin." };
    }
    if (correctAnswers >= 4) {
      return { emoji: "🧩", title: "İpucu Avcısı", message: "Dosya ilerliyor; birkaç lezzet daha sorgulanmalı." };
    }
    return { emoji: "📋", title: "Dedektif Adayı", message: "Not defterin hazır; yeni ipuçları bir sonraki turda." };
  }, [correctAnswers]);

  if (phase === "result") {
    return (
      <MiniGameResult
        emoji={rank.emoji}
        title={rank.title}
        message={completed ? rank.message : `Süre doldu. ${rank.message}`}
        stats={[
          { label: "Ham Puan", value: score, tone: "indigo" },
          { label: "Doğru Cevap", value: `${correctAnswers}/${DETECTIVE_QUESTION_COUNT}`, tone: "emerald" },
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

  const question = questions[questionIndex];
  if (!question) return null;

  return (
    <div className="px-4 pb-5 pt-4 sm:px-7 sm:pb-7">
      <div className="mb-3 grid grid-cols-3 gap-2">
        {[
          { Icon: Clock3, value: Math.ceil(remainingMs / 1000), label: "Saniye", tone: "text-amber-500" },
          { Icon: Trophy, value: score, label: "Puan", tone: "text-indigo-500" },
          { Icon: Search, value: `${questionIndex + 1}/${DETECTIVE_QUESTION_COUNT}`, label: "İpucu", tone: "text-fuchsia-500" },
        ].map(({ Icon, value, label, tone }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white/90 p-2.5 text-center dark:border-zinc-700 dark:bg-zinc-800/90">
            <Icon className={`mx-auto mb-1 h-4 w-4 ${tone}`} />
            <p className="text-lg font-black tabular-nums text-slate-900 dark:text-white">{value}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
          </div>
        ))}
      </div>

      <div className="mb-3 flex min-h-9 items-center justify-between gap-3 rounded-xl border border-fuchsia-100 bg-fuchsia-50/80 px-3 py-2 dark:border-fuchsia-900/50 dark:bg-fuchsia-950/30">
        <p aria-live="polite" className="text-[10px] font-bold text-fuchsia-700 dark:text-fuchsia-300 sm:text-xs">{feedback}</p>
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
            const option = question.options[Number(event.key) - 1];
            if (option) answerQuestion(option.id);
          }
        }}
        aria-label="Menü Dedektifi oyun alanı. Cevap seçmek için 1, 2 veya 3 tuşuna basın."
        className="relative overflow-hidden rounded-3xl border-2 border-fuchsia-200 bg-gradient-to-br from-fuchsia-50 via-white to-indigo-100 p-4 outline-none ring-fuchsia-300 focus:ring-4 dark:border-fuchsia-900/60 dark:from-slate-950 dark:via-zinc-900 dark:to-fuchsia-950 dark:focus:ring-fuchsia-800 sm:p-6"
      >
        <div key={impact?.id ?? "stable-detective"} className={`${impact ? impact.blocked ? "animate-game-block" : "animate-game-damage" : ""}`}>
          <div className="mx-auto max-w-xl overflow-hidden rounded-2xl border border-fuchsia-200 bg-white/90 shadow-sm dark:border-fuchsia-900/60 dark:bg-zinc-900/80">
            <div className="h-1.5 bg-fuchsia-100 dark:bg-fuchsia-950">
              <div
                key={question.id}
                className="h-full bg-gradient-to-r from-fuchsia-500 to-violet-500 animate-detective-question-progress motion-reduce:hidden"
                style={{ animationDuration: `${config.questionDurationMs}ms` }}
              />
            </div>
            <div className="p-5 text-center sm:p-6">
              <span className="text-4xl" aria-hidden="true">🕵️‍♀️</span>
              <p className="mt-3 text-[9px] font-black uppercase tracking-[0.2em] text-fuchsia-500">Gizli lezzet ipucu</p>
              <p className="mx-auto mt-2 max-w-lg text-sm font-black leading-relaxed text-slate-800 dark:text-white sm:text-base">“{question.clue}”</p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
            {question.options.map((option, index) => (
              <button
                key={option.id}
                type="button"
                onClick={() => answerQuestion(option.id)}
                aria-label={`${index + 1}. cevap: ${option.name}`}
                className="group rounded-2xl border-2 border-white bg-white p-3 text-center shadow-md transition hover:-translate-y-1 hover:border-fuchsia-300 focus:outline-none focus:ring-4 focus:ring-fuchsia-300 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:ring-fuchsia-800 sm:p-4"
              >
                <span className="block text-3xl transition-transform group-hover:scale-110 sm:text-4xl" aria-hidden="true">{option.emoji}</span>
                <span className="mt-2 block text-[10px] font-black text-slate-700 dark:text-zinc-200 sm:text-xs">{index + 1}. {option.name}</span>
              </button>
            ))}
          </div>
          <GameImpactOverlay impact={impact} damageLabel="-5 Puan" />
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-3">
        <p className="hidden text-[10px] font-semibold text-slate-400 dark:text-zinc-500 sm:block">
          {boostId === "focus" ? "Odak: ipuçları 2,5 saniye, doğru cevap +12" : boostId === "ayran" ? "Ayran: toplam süre +3 saniye" : "Döner: ilk hata engellenir"}
        </p>
        <button type="button" onClick={onGoToOrder} className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:text-zinc-400 dark:hover:bg-zinc-800">
          Oyunu Geç <SkipForward className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};

export default MenuDetectiveGame;
