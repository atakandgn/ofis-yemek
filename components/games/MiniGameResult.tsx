import React from "react";
import { Gamepad2, Loader2, Medal, RefreshCw, RotateCcw } from "lucide-react";
import type { BossBoostId, GameResultStat, GameScoreSubmissionState } from "./gameTypes";

interface MiniGameResultProps {
  emoji: string;
  title: string;
  message: string;
  stats: GameResultStat[];
  boostId: BossBoostId;
  submission: GameScoreSubmissionState;
  onRetryScore: () => void;
  onRetry: () => void;
  onChooseGame: () => void;
  onGoToOrder: () => void;
}

const STAT_TONES = {
  indigo: "text-indigo-600 dark:text-indigo-300",
  rose: "text-rose-500 dark:text-rose-300",
  emerald: "text-emerald-600 dark:text-emerald-300",
  amber: "text-amber-600 dark:text-amber-300",
};

const MiniGameResult: React.FC<MiniGameResultProps> = ({
  emoji,
  title,
  message,
  stats,
  boostId,
  submission,
  onRetryScore,
  onRetry,
  onChooseGame,
  onGoToOrder,
}) => {
  const boostLabel = {
    focus: "☕ Odak İksiri",
    doner: "🥙 Döner Zırhı",
    ayran: "🥛 Ayran Kalkanı",
  }[boostId];

  return (
  <div className="px-5 pb-6 pt-5 sm:px-8 sm:pb-8">
    <div className="rounded-3xl border border-indigo-100 bg-gradient-to-br from-white via-indigo-50 to-violet-100 p-6 text-center shadow-xl shadow-indigo-100/50 dark:border-white/10 dark:from-zinc-900 dark:via-indigo-950/50 dark:to-violet-950/50 dark:shadow-none sm:p-8">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 to-violet-600 text-4xl shadow-xl shadow-indigo-500/25">
        {emoji}
      </div>

      <div className="mx-auto mt-4 max-w-lg rounded-2xl border border-indigo-100 bg-white/80 p-4 text-left dark:border-indigo-900/60 dark:bg-zinc-900/70">
        {submission.status === "saving" || submission.status === "idle" ? (
          <div className="flex items-center justify-center gap-2 py-3 text-xs font-bold text-indigo-600 dark:text-indigo-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            Oyun Ligi puanı kaydediliyor…
          </div>
        ) : submission.status === "error" ? (
          <div className="flex flex-col items-center gap-2 py-2 text-center">
            <p className="text-xs font-bold text-rose-600 dark:text-rose-300">
              {submission.error}
            </p>
            <button
              type="button"
              onClick={onRetryScore}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 px-3 py-2 text-xs font-black text-rose-600 focus:outline-none focus:ring-4 focus:ring-rose-200 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Puanı Tekrar Kaydet
            </button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-indigo-500 dark:text-indigo-300">
                  Oyun Ligi · {boostLabel}
                </p>
                <p className="mt-1 text-sm font-black text-slate-800 dark:text-white">
                  {submission.data.leagueScore} lig puanı
                  {submission.data.isDailyBest && (
                    <span className="ml-2 text-emerald-600 dark:text-emerald-300">
                      Günlük rekor!
                    </span>
                  )}
                </p>
              </div>
              <div className="text-right text-[10px] font-bold text-slate-500 dark:text-zinc-400">
                <p>Bugünkü en iyi: {submission.data.dailyBest}</p>
                <p>Bugün (en iyi 3) / sezon: {submission.data.dailyTotal} / {submission.data.seasonScore}</p>
                <p>Seri: {submission.data.currentStreak} gün 🔥</p>
                <p>Oyun sırası: #{submission.data.gameRank ?? "–"}</p>
                <p>Genel sıra: #{submission.data.overallRank ?? "–"}</p>
              </div>
            </div>
            {submission.data.newBadges.length > 0 && (
              <div className="mt-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 p-3 text-left dark:border-amber-900/60 dark:from-amber-950/30 dark:to-yellow-950/20">
                <p className="text-[9px] font-black uppercase tracking-[0.16em] text-amber-600 dark:text-amber-300">Yeni rozet kazandın!</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {submission.data.newBadges.map((badge) => (
                    <span key={badge.code} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-black text-amber-800 shadow-sm dark:bg-zinc-900 dark:text-amber-200">
                      <span className="text-base">{badge.emoji}</span> {badge.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            {submission.data.topFive.length > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-3 dark:border-zinc-800">
                <p className="mb-2 flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-slate-400">
                  <Medal className="h-3 w-3" /> Oyunun ilk beşi
                </p>
                <div className="space-y-1">
                  {submission.data.topFive.map((entry) => (
                    <div key={entry.username} className="flex items-center gap-2 text-[10px] font-bold">
                      <span className="w-6 text-slate-400">#{entry.rank}</span>
                      <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-zinc-200">{entry.username}</span>
                      <span className="text-indigo-600 dark:text-indigo-300">{entry.score} puan</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <p className="mt-5 text-[10px] font-black uppercase tracking-[0.22em] text-indigo-500 dark:text-indigo-300">
        Görev Raporu
      </p>
      <h3 className="mt-1 text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        {title}
      </h3>
      <p className="mx-auto mt-2 max-w-lg text-sm font-medium text-slate-500 dark:text-zinc-400">
        {message}
      </p>

      <div
        className="mx-auto mt-6 grid max-w-lg gap-3"
        style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
      >
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-zinc-700 dark:bg-zinc-800/80"
          >
            <p
              className={`text-2xl font-black tabular-nums ${
                STAT_TONES[stat.tone ?? "indigo"]
              }`}
            >
              {stat.value}
            </p>
            <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">
              {stat.label}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-2 sm:grid-cols-3">
        <button
          type="button"
          autoFocus
          onClick={onRetry}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-extrabold text-slate-600 transition hover:border-indigo-300 hover:text-indigo-600 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-indigo-600 dark:hover:text-indigo-300 dark:focus:ring-indigo-900"
        >
          <RotateCcw className="h-4 w-4" />
          Tekrar Oyna
        </button>
        <button
          type="button"
          onClick={onChooseGame}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-extrabold text-indigo-600 transition hover:bg-indigo-100 focus:outline-none focus:ring-4 focus:ring-indigo-200 dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-950 dark:focus:ring-indigo-900"
        >
          <Gamepad2 className="h-4 w-4" />
          Başka Oyun
        </button>
        <button
          type="button"
          onClick={onGoToOrder}
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-xs font-black text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-700 hover:to-violet-700 focus:outline-none focus:ring-4 focus:ring-indigo-300 dark:focus:ring-indigo-800"
        >
          Siparişe Geç 🚀
        </button>
      </div>
    </div>
  </div>
  );
};

export default MiniGameResult;
