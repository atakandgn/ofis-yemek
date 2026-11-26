import React, { useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Award,
  Crown,
  Gamepad2,
  Medal,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Trophy,
  UsersRound,
  WalletCards,
  X,
} from "lucide-react";
import type {
  GameLeaderboardResponse,
  GameSeasonSummary,
  EquippedBadge,
  LeaderboardEntry,
  MiniGameId,
} from "../types";
import { API_BASE_URL } from "../constants";
import { gameScoreService } from "../services/gameScoreService";
import { GAME_CATALOG, MINI_GAME_IDS } from "./games/gameCatalog";

interface LeaderboardProps {
  onClose?: () => void;
  gameRefreshKey?: number;
}

type LeagueTab = "orders" | "games";
type GameFilter = "overall" | MiniGameId;

interface DisplayEntry {
  rank: number;
  username: string;
  score: number;
  subtitle: string;
  detail?: string;
  equippedBadge?: EquippedBadge | null;
}

const podiumStyles = [
  {
    card: "border-amber-200 bg-gradient-to-b from-amber-50 to-white dark:border-amber-500/20 dark:from-amber-500/10 dark:to-zinc-900",
    avatar: "from-amber-400 to-orange-500 shadow-amber-200/70",
    badge: "bg-amber-400 text-amber-950",
  },
  {
    card: "border-slate-200 bg-gradient-to-b from-slate-100 to-white dark:border-zinc-600 dark:from-zinc-700/60 dark:to-zinc-900",
    avatar: "from-slate-400 to-slate-500 shadow-slate-200/70",
    badge: "bg-slate-300 text-slate-700",
  },
  {
    card: "border-orange-200 bg-gradient-to-b from-orange-50 to-white dark:border-orange-500/20 dark:from-orange-500/10 dark:to-zinc-900",
    avatar: "from-orange-400 to-amber-600 shadow-orange-200/70",
    badge: "bg-orange-400 text-white",
  },
] as const;

const PODIUM_DECORATIONS = [
  {
    Icon: Crown,
    placeLabel: "1. sıra",
    orderBadge: "Altın Çatal",
    orderBadgeClass:
      "border-amber-300 bg-amber-100 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-200",
  },
  {
    Icon: Medal,
    placeLabel: "2. sıra",
    orderBadge: "Gümüş Tepsi",
    orderBadgeClass:
      "border-slate-300 bg-slate-100 text-slate-700 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-200",
  },
  {
    Icon: Award,
    placeLabel: "3. sıra",
    orderBadge: "Bronz Kaşık",
    orderBadgeClass:
      "border-orange-300 bg-orange-100 text-orange-800 dark:border-orange-800 dark:bg-orange-950/40 dark:text-orange-200",
  },
] as const;

const GAME_FILTERS: Array<{ id: GameFilter; label: string; emoji: string }> = [
  { id: "overall", label: "Genel", emoji: "🏆" },
  ...MINI_GAME_IDS.map((id) => ({
    id,
    label: GAME_CATALOG[id].shortName,
    emoji: GAME_CATALOG[id].emoji,
  })),
];

const authHeaders = (): Record<string, string> => {
  const token = localStorage.getItem("token");
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const Leaderboard: React.FC<LeaderboardProps> = ({
  onClose,
  gameRefreshKey = 0,
}) => {
  const [tab, setTab] = useState<LeagueTab>("orders");
  const [gameFilter, setGameFilter] = useState<GameFilter>("overall");
  const [orders, setOrders] = useState<LeaderboardEntry[]>([]);
  const [games, setGames] = useState<GameLeaderboardResponse | null>(null);
  const [seasons, setSeasons] = useState<GameSeasonSummary[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadLeaderboards = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [orderResponse, gameResponse, seasonResponse] = await Promise.all([
        fetch(`${API_BASE_URL}/leaderboard`, { headers: authHeaders() }),
        gameScoreService.getLeaderboard(selectedSeason || undefined),
        gameScoreService.getSeasons(),
      ]);
      if (!orderResponse.ok) {
        throw new Error(`Leaderboard API hatası: ${orderResponse.status}`);
      }
      setOrders(await orderResponse.json());
      setGames(gameResponse);
      setSeasons(seasonResponse);
      if (!selectedSeason) setSelectedSeason(gameResponse.season.key);
    } catch (loadError) {
      console.error("Leaderboard yükleme hatası:", loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [selectedSeason]);

  useEffect(() => {
    void loadLeaderboards();
  }, [gameRefreshKey, loadLeaderboards]);

  const orderStats = useMemo(
    () => ({
      orders: orders.reduce((sum, entry) => sum + entry.totalOrders, 0),
      spent: orders.reduce((sum, entry) => sum + entry.totalSpent, 0),
      members: orders.length,
    }),
    [orders],
  );

  const displayEntries = useMemo<DisplayEntry[]>(() => {
    if (tab === "orders") {
      return orders.map((entry, index) => ({
        rank: index + 1,
        username: entry.username,
        score: Math.round(entry.score),
        subtitle: `${entry.totalOrders} sipariş`,
        detail: `₺${entry.totalSpent.toFixed(0)} harcama`,
      }));
    }
    if (!games) return [];
    if (gameFilter === "overall") {
      return games.overall.map((entry) => ({
        rank: entry.rank,
        username: entry.username,
        score: entry.totalScore,
        subtitle: `${entry.activeDays} aktif gün`,
        detail: MINI_GAME_IDS.map(
          (id) => `${GAME_CATALOG[id].emoji} ${entry.bestScores[id]}`,
        ).join("  "),
        equippedBadge: entry.equippedBadge,
      }));
    }
    return games.games[gameFilter].map((entry) => ({
      rank: entry.rank,
      username: entry.username,
      score: entry.score,
      subtitle: `${entry.attempts} deneme`,
      detail: `Ham puan: ${entry.rawScore}`,
      equippedBadge: entry.equippedBadge,
    }));
  }, [gameFilter, games, orders, tab]);

  const podiumOrder = (
    displayEntries.length >= 3
      ? [1, 0, 2]
      : displayEntries.map((_, index) => index)
  ).filter((index) => displayEntries[index]);
  const podiumGridStyle =
    podiumOrder.length === 1
      ? "mx-auto max-w-[180px] grid-cols-1"
      : podiumOrder.length === 2
        ? "mx-auto max-w-[360px] grid-cols-2"
        : "grid-cols-3";
  const orderHeaderStats: Array<{
    Icon: LucideIcon;
    value: React.ReactNode;
    label: string;
  }> = [
    { Icon: ShoppingBag, value: orderStats.orders, label: "Sipariş" },
    {
      Icon: WalletCards,
      value: `₺${orderStats.spent.toFixed(0)}`,
      label: "Toplam",
    },
    { Icon: UsersRound, value: orderStats.members, label: "Katılımcı" },
  ];

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden bg-slate-50 dark:bg-zinc-950">
      <header className="relative shrink-0 overflow-hidden bg-slate-950 px-5 pb-6 pt-5 text-white sm:px-7 sm:pb-7 sm:pt-7">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-indigo-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-8 h-48 w-48 rounded-full bg-violet-500/20 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.24em] text-indigo-300">
              <Sparkles className="h-3.5 w-3.5" /> Foody League
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {tab === "orders" ? "Ofisin Lezzet Ligi" : "Foody Quest Oyun Ligi"}
            </h2>
            <p className="mt-1.5 text-sm font-medium text-slate-400">
              {tab === "orders"
                ? "Siparişlerin puana dönüştüğü dostça rekabet."
                : "Her oyunun günlük rekorunu geliştir, sezon boyunca zirveye çık."}
            </p>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} aria-label="Liderlik tablosunu kapat" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-slate-300 transition hover:rotate-90 hover:bg-white/20 hover:text-white">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="relative mt-5 grid grid-cols-2 rounded-xl border border-white/10 bg-white/[0.06] p-1">
          {([
            ["orders", "Sipariş Ligi", ShoppingBag],
            ["games", "Oyun Ligi", Gamepad2],
          ] as const).map(([id, label, Icon]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-black transition ${tab === id ? "bg-white text-slate-950 shadow" : "text-slate-400 hover:text-white"}`}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </div>

        {!loading && !error && tab === "orders" && orders.length > 0 && (
          <div className="relative mt-4 grid grid-cols-3 gap-2">
            {orderHeaderStats.map(({ Icon, value, label }) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/[0.07] p-2.5 backdrop-blur-sm">
                <Icon className="mb-1 h-4 w-4 text-indigo-300" />
                <div className="truncate text-lg font-extrabold">{value}</div>
                <div className="truncate text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</div>
              </div>
            ))}
          </div>
        )}
      </header>

      {tab === "games" && (
        <div className="shrink-0 border-b border-slate-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900 sm:px-6">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-black text-slate-800 dark:text-white">{games?.season.label ?? "Oyun sezonu"}</p>
              <p className="text-[10px] font-semibold text-slate-400">{games?.season.status === "closed" ? "Sezon tamamlandı" : `${games?.season.daysRemaining ?? 0} gün kaldı`}</p>
            </div>
            <select
              aria-label="Sezon seç"
              value={selectedSeason}
              onChange={(event) => setSelectedSeason(event.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 outline-none focus:border-indigo-400 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            >
              {seasons.map((season) => <option key={season.key} value={season.key}>{season.label}</option>)}
            </select>
          </div>
          {games && (
            <div className="mb-3 grid grid-cols-4 gap-1.5">
              {[
                [games.currentUser.todayScore, "Bugün · En iyi 3"],
                [games.currentUser.seasonScore, "Sezon"],
                [games.currentUser.activeDays, "Aktif gün"],
                [`${games.currentUser.currentStreak} 🔥`, "Seri"],
              ].map(([value, label]) => <div key={label} className="rounded-xl bg-slate-50 p-2 text-center dark:bg-zinc-800"><p className="text-sm font-black text-indigo-600 dark:text-indigo-300">{value}</p><p className="text-[8px] font-bold uppercase text-slate-400">{label}</p></div>)}
            </div>
          )}
          <div className="flex gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 dark:bg-zinc-800">
            {GAME_FILTERS.map((filter) => (
              <button key={filter.id} type="button" onClick={() => setGameFilter(filter.id)} className={`min-w-[4.5rem] flex-1 whitespace-nowrap rounded-lg px-2 py-2 text-[9px] font-black transition sm:text-[10px] ${gameFilter === filter.id ? "bg-white text-indigo-600 shadow-sm dark:bg-zinc-700 dark:text-indigo-300" : "text-slate-500 dark:text-zinc-400"}`}>
                <span className="mr-1" aria-hidden="true">{filter.emoji}</span>{filter.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-5 sm:px-6 sm:pt-6">
        {loading ? (
          <div className="space-y-4 py-6 animate-pulse">
            <div className="grid grid-cols-3 items-end gap-2">{[1, 2, 3].map((item) => <div key={item} className={`rounded-2xl bg-slate-200 dark:bg-zinc-800 ${item === 2 ? "h-44" : "h-36"}`} />)}</div>
            {[1, 2, 3].map((item) => <div key={item} className="h-16 rounded-2xl bg-slate-200 dark:bg-zinc-800" />)}
          </div>
        ) : error ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center px-8 text-center">
            <Trophy className="mb-4 h-10 w-10 text-rose-500" />
            <h3 className="font-extrabold text-slate-800 dark:text-white">Sıralama yüklenemedi</h3>
            <button type="button" onClick={() => void loadLeaderboards()} className="mt-5 flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white"><RefreshCw className="h-4 w-4" /> Tekrar dene</button>
          </div>
        ) : displayEntries.length === 0 ? (
          <div className="flex min-h-[320px] flex-col items-center justify-center px-8 text-center">
            <Trophy className="mb-4 h-12 w-12 text-indigo-500" />
            <h3 className="font-extrabold text-slate-800 dark:text-white">Podyum henüz boş</h3>
            <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-zinc-400">{tab === "games" ? "Bir mini oyun tamamlandığında ilk puan burada belirecek." : "İlk siparişlerle birlikte lezzet ligi oluşacak."}</p>
          </div>
        ) : (
          <>
            <div className={`relative z-10 grid items-end gap-2 sm:gap-3 ${podiumGridStyle}`}>
              {podiumOrder.map((entryIndex, podiumIndex) => {
                const entry = displayEntries[entryIndex];
                const style = podiumStyles[entryIndex] ?? podiumStyles[podiumIndex];
                const decoration = PODIUM_DECORATIONS[entry.rank - 1];
                const PodiumIcon = decoration?.Icon;
                return (
                  <article key={entry.username} className={`relative flex min-h-[170px] flex-col items-center rounded-2xl border px-2 pb-3 pt-5 text-center shadow-sm ${style.card}`}>
                    <span
                      title={decoration?.placeLabel ?? `${entry.rank}. sıra`}
                      aria-label={decoration?.placeLabel ?? `${entry.rank}. sıra`}
                      className={`absolute -top-3 flex h-8 min-w-8 items-center justify-center gap-1 rounded-full px-2 text-xs font-black shadow-sm ring-2 ring-white dark:ring-zinc-950 ${style.badge}`}
                    >
                      {PodiumIcon ? (
                        <PodiumIcon className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        `#${entry.rank}`
                      )}
                    </span>
                    <div className={`flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br font-black text-white shadow-lg ${style.avatar}`}>{entry.equippedBadge?.emoji ?? entry.username.charAt(0).toLocaleUpperCase("tr-TR")}</div>
                    <h3 className="mt-2 w-full truncate text-xs font-extrabold text-slate-800 dark:text-white" title={entry.username}>{entry.username}</h3>
                    {tab === "orders" && decoration && (
                      <span className={`mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-1 text-[8px] font-black uppercase tracking-wide ${decoration.orderBadgeClass}`}>
                        <PodiumIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="truncate">{decoration.orderBadge}</span>
                      </span>
                    )}
                    <div className="mt-auto pt-2"><span className="text-xl font-black text-indigo-600 dark:text-indigo-400">{entry.score}</span><span className="ml-1 text-[9px] font-bold uppercase text-slate-400">puan</span></div>
                    <p className="mt-0.5 text-[9px] font-semibold text-slate-400">{entry.subtitle}</p>
                  </article>
                );
              })}
            </div>

            {displayEntries.length > 3 && (
              <div className="mt-7 space-y-2">
                {displayEntries.slice(3).map((entry) => (
                  <article key={entry.username} className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-black text-slate-500 dark:bg-zinc-800 dark:text-zinc-400">{entry.equippedBadge?.emoji ?? `#${entry.rank}`}</div>
                    <div className="min-w-0 flex-1"><h4 className="truncate text-sm font-extrabold text-slate-800 dark:text-zinc-100">{entry.username}</h4><p className="mt-0.5 text-[10px] font-medium leading-relaxed text-slate-400">{entry.detail}</p></div>
                    <div className="text-right"><div className="text-base font-black text-indigo-600 dark:text-indigo-400">{entry.score}</div><div className="text-[10px] font-bold text-slate-400">{entry.subtitle}</div></div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
};

export default Leaderboard;
