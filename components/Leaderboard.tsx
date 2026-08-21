import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Crown,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trophy,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import { LeaderboardEntry } from "../types";
import { API_BASE_URL } from "../constants";

interface LeaderboardProps {
  onClose?: () => void;
}

const podiumStyles = {
  1: {
    card: "border-amber-200 bg-gradient-to-b from-amber-50 to-white dark:border-amber-500/20 dark:from-amber-500/10 dark:to-zinc-900",
    avatar: "from-amber-400 to-orange-500 shadow-amber-200/70",
    badge: "bg-amber-400 text-amber-950",
  },
  2: {
    card: "border-slate-200 bg-gradient-to-b from-slate-100 to-white dark:border-zinc-600 dark:from-zinc-700/60 dark:to-zinc-900",
    avatar: "from-slate-400 to-slate-500 shadow-slate-200/70",
    badge: "bg-slate-300 text-slate-700",
  },
  3: {
    card: "border-orange-200 bg-gradient-to-b from-orange-50 to-white dark:border-orange-500/20 dark:from-orange-500/10 dark:to-zinc-900",
    avatar: "from-orange-400 to-amber-600 shadow-orange-200/70",
    badge: "bg-orange-400 text-white",
  },
} as const;

const Leaderboard: React.FC<LeaderboardProps> = ({ onClose }) => {
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(false);

    try {
      const token = localStorage.getItem("token");
      const res = await fetch(`${API_BASE_URL}/leaderboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) throw new Error(`Leaderboard API hatası: ${res.status}`);
      setLeaderboard(await res.json());
    } catch (loadError) {
      console.error("Leaderboard yükleme hatası:", loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard]);

  const stats = useMemo(
    () => ({
      orders: leaderboard.reduce((sum, entry) => sum + entry.totalOrders, 0),
      spent: leaderboard.reduce((sum, entry) => sum + entry.totalSpent, 0),
      members: leaderboard.length,
    }),
    [leaderboard],
  );

  const podiumOrder = (
    leaderboard.length >= 3 ? [1, 0, 2] : leaderboard.map((_, index) => index)
  ).filter((index) => leaderboard[index]);

  const podiumGridStyle =
    podiumOrder.length === 1
      ? "mx-auto max-w-[180px] grid-cols-1"
      : podiumOrder.length === 2
        ? "mx-auto max-w-[360px] grid-cols-2"
        : "grid-cols-3";

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-50 dark:bg-zinc-950">
      <header className="relative shrink-0 overflow-hidden bg-slate-950 px-5 pb-8 pt-5 text-white sm:px-7 sm:pb-10 sm:pt-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-8 h-48 w-48 rounded-full bg-violet-500/20 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.24em] text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" />
              Foody League
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Ofisin Lezzet Ligi
            </h2>
            <p className="mt-1.5 text-sm font-medium text-slate-400">
              Siparişlerin puana dönüştüğü dostça rekabet.
            </p>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Liderlik tablosunu kapat"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-slate-300 transition hover:rotate-90 hover:bg-white/20 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {!loading && !error && leaderboard.length > 0 && (
          <div className="relative mt-6 grid grid-cols-3 gap-2 sm:gap-3">
            <div className="rounded-xl border border-white/10 bg-white/[0.07] p-2.5 backdrop-blur-sm sm:p-3">
              <ShoppingBag className="mb-1.5 h-4 w-4 text-indigo-300" />
              <div className="text-lg font-extrabold sm:text-xl">{stats.orders}</div>
              <div className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">Sipariş</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.07] p-2.5 backdrop-blur-sm sm:p-3">
              <WalletCards className="mb-1.5 h-4 w-4 text-emerald-300" />
              <div className="truncate text-lg font-extrabold sm:text-xl">₺{stats.spent.toFixed(0)}</div>
              <div className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">Toplam</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.07] p-2.5 backdrop-blur-sm sm:p-3">
              <UsersRound className="mb-1.5 h-4 w-4 text-violet-300" />
              <div className="text-lg font-extrabold sm:text-xl">{stats.members}</div>
              <div className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">Katılımcı</div>
            </div>
          </div>
        )}
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-5 sm:px-6 sm:pt-6">
        {loading ? (
          <div className="space-y-4 py-6 animate-pulse">
            <div className="grid grid-cols-3 items-end gap-2">
              {[1, 2, 3].map((item) => (
                <div key={item} className={`rounded-2xl bg-slate-200 dark:bg-zinc-800 ${item === 2 ? "h-44" : "h-36"}`} />
              ))}
            </div>
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-16 rounded-2xl bg-slate-200 dark:bg-zinc-800" />
            ))}
          </div>
        ) : error ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center px-8 text-center">
            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-100 text-rose-500 dark:bg-rose-500/10">
              <Trophy className="h-7 w-7" />
            </div>
            <h3 className="font-extrabold text-slate-800 dark:text-white">Sıralama yüklenemedi</h3>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">Bağlantıyı kontrol edip tekrar deneyebilirsin.</p>
            <button
              type="button"
              onClick={loadLeaderboard}
              className="mt-5 flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-indigo-700"
            >
              <RefreshCw className="h-4 w-4" /> Tekrar dene
            </button>
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="flex min-h-[360px] flex-col items-center justify-center px-8 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-indigo-100 text-indigo-500 dark:bg-indigo-500/10">
              <Trophy className="h-8 w-8" />
            </div>
            <h3 className="font-extrabold text-slate-800 dark:text-white">Podyum henüz boş</h3>
            <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-zinc-400">İlk siparişlerle birlikte lezzet ligi burada oluşacak.</p>
          </div>
        ) : (
          <>
            <div className={`relative z-10 grid items-end gap-2 sm:gap-3 ${podiumGridStyle}`}>
              {podiumOrder.map((leaderboardIndex) => {
                const entry = leaderboard[leaderboardIndex];
                const rank = (leaderboardIndex + 1) as 1 | 2 | 3;
                const style = podiumStyles[rank];

                return (
                  <article
                    key={entry.username}
                    className={`relative flex flex-col items-center rounded-2xl border px-2 pb-3 pt-5 text-center shadow-sm sm:px-3 ${style.card} ${rank === 1 ? "min-h-[174px] pb-4 pt-6" : "min-h-[170px]"}`}
                  >
                    <span className={`absolute -top-3 flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-xs font-black shadow-sm ${style.badge}`}>
                      {rank === 1 ? <Crown className="h-4 w-4" /> : `#${rank}`}
                    </span>
                    <div className={`flex items-center justify-center rounded-full bg-gradient-to-br font-black text-white shadow-lg ${style.avatar} ${rank === 1 ? "h-14 w-14 text-xl" : "h-11 w-11 text-base"}`}>
                      {entry.username.charAt(0).toLocaleUpperCase("tr-TR")}
                    </div>
                    <h3 className="mt-2 w-full truncate text-xs font-extrabold text-slate-800 dark:text-white sm:text-sm" title={entry.username}>
                      {entry.username}
                    </h3>
                    <div className="mt-auto pt-2">
                      <span className="text-lg font-black text-indigo-600 dark:text-indigo-400 sm:text-xl">{entry.score.toFixed(0)}</span>
                      <span className="ml-1 text-[9px] font-bold uppercase text-slate-400">puan</span>
                    </div>
                    <p className="mt-0.5 text-[9px] font-semibold text-slate-400 sm:text-[10px]">{entry.totalOrders} sipariş</p>
                  </article>
                );
              })}
            </div>

            {leaderboard.length > 3 && (
              <div className="mt-7">
                <div className="mb-3 flex items-center justify-between px-1">
                  <h3 className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-400 dark:text-zinc-500">Sıralama</h3>
                  <span className="text-[11px] font-semibold text-slate-400">Puan / Sipariş</span>
                </div>
                <div className="space-y-2">
                  {leaderboard.slice(3).map((entry, index) => (
                    <article
                      key={entry.username}
                      className="group flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md hover:shadow-indigo-100/50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-indigo-500/30 dark:hover:shadow-none"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-black text-slate-500 group-hover:bg-indigo-50 group-hover:text-indigo-600 dark:bg-zinc-800 dark:text-zinc-400 dark:group-hover:bg-indigo-500/10 dark:group-hover:text-indigo-400">
                        {index + 4}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="truncate text-sm font-extrabold text-slate-800 dark:text-zinc-100">{entry.username}</h4>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-400">₺{entry.totalSpent.toFixed(0)} toplam harcama</p>
                      </div>
                      <div className="text-right">
                        <div className="text-base font-black text-indigo-600 dark:text-indigo-400">{entry.score.toFixed(0)}</div>
                        <div className="text-[10px] font-bold text-slate-400">{entry.totalOrders} sipariş</div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default Leaderboard;
