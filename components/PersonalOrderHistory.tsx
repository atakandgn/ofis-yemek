import React, { lazy, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  Clock3,
  History,
  LoaderCircle,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Star,
  Utensils,
  WalletCards,
} from "lucide-react";
import { toast } from "react-toastify";
import { orderService } from "../services/orderService";
import { buildWrapped, periodKey, periodLabel, previousMonth, type WrappedPeriod } from "../utils/foodyWrapped";

const FoodyWrapped = lazy(() => import("./FoodyWrapped"));
const WRAPPED_SEEN_KEY = "foodyWrappedSeen";
import {
  FavoriteOrder,
  MenuItem,
  OrderItem,
  PersonalOrderHistoryEntry,
} from "../types";

interface PersonalOrderHistoryProps {
  menu: MenuItem[];
  orderingAllowed: boolean;
  onRepeat: (choices: OrderItem[], note?: string | null) => void;
  refreshKey?: number;
}

interface DisplayOrder {
  key: string;
  historyId?: number;
  favoriteId?: number;
  date: string;
  choices: OrderItem[];
  totalPrice: number;
  note: string | null;
}

const normalizeName = (name: string) =>
  name.trim().toLocaleLowerCase("tr-TR");

const getFingerprint = (choices: OrderItem[]) => {
  const grouped = new Map<string, number>();
  choices.forEach((choice) => {
    const key = normalizeName(choice.item);
    grouped.set(key, (grouped.get(key) ?? 0) + choice.quantity);
  });
  return JSON.stringify(
    Array.from(grouped.entries()).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    ),
  );
};

const getStoredTotal = (choices: OrderItem[]) =>
  choices.reduce(
    (total, choice) => total + (choice.price ?? 0) * choice.quantity,
    0,
  );

const PersonalOrderHistory: React.FC<PersonalOrderHistoryProps> = ({
  menu,
  orderingAllowed,
  onRepeat,
  refreshKey = 0,
}) => {
  const [history, setHistory] = useState<PersonalOrderHistoryEntry[]>([]);
  const [favorites, setFavorites] = useState<FavoriteOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTab, setActiveTab] = useState<"history" | "favorites">(
    "history",
  );
  const [showAll, setShowAll] = useState(false);
  const [updatingFavorite, setUpdatingFavorite] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await orderService.getPersonalHistory();
      setHistory(data.history);
      setFavorites(data.favorites);
    } catch (loadError) {
      console.error("Kişisel sipariş geçmişi yüklenemedi:", loadError);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory, refreshKey]);

  // Foody Wrapped: buton ile açılır. Geçen ay siparişi olan kullanıcıya, o ayın
  // özetini açana kadar butonda "Yeni" rozeti gösterilir (otomatik açılan bir
  // modal, günlük oyun modalı gibi diğer pencerelerle çakışırdı).
  const [wrappedPeriod, setWrappedPeriod] = useState<WrappedPeriod | null | undefined>(undefined);
  const lastMonth = useMemo(() => previousMonth(new Date()), []);
  const [wrappedSeen, setWrappedSeen] = useState(() => {
    try {
      return localStorage.getItem(WRAPPED_SEEN_KEY) === periodKey(lastMonth);
    } catch {
      return true;
    }
  });
  const hasNewWrapped =
    !wrappedSeen && buildWrapped(history, lastMonth).orderCount > 0;

  const openWrapped = () => {
    if (hasNewWrapped) {
      setWrappedPeriod(lastMonth);
      setWrappedSeen(true);
      try {
        localStorage.setItem(WRAPPED_SEEN_KEY, periodKey(lastMonth));
      } catch {
        /* yoksay */
      }
    } else {
      setWrappedPeriod(null);
    }
  };

  const menuByName = useMemo(
    () => new Map(menu.map((item) => [normalizeName(item.name), item])),
    [menu],
  );

  const favoriteByFingerprint = useMemo(
    () => new Map(favorites.map((favorite) => [favorite.fingerprint, favorite])),
    [favorites],
  );

  const stats = useMemo(() => {
    const itemCounts = new Map<string, { name: string; count: number }>();
    const now = new Date();
    let monthlySpent = 0;

    history.forEach((entry) => {
      const date = new Date(entry.date);
      if (
        date.getFullYear() === now.getFullYear() &&
        date.getMonth() === now.getMonth()
      ) {
        monthlySpent += entry.totalPrice;
      }

      entry.choices.forEach((choice) => {
        const key = normalizeName(choice.item);
        const current = itemCounts.get(key);
        itemCounts.set(key, {
          name: current?.name ?? choice.item,
          count: (current?.count ?? 0) + choice.quantity,
        });
      });
    });

    const mostOrdered = Array.from(itemCounts.values()).sort(
      (a, b) => b.count - a.count,
    )[0];

    return { monthlySpent, mostOrdered };
  }, [history]);

  const favoriteOrders: DisplayOrder[] = useMemo(
    () =>
      favorites.map((favorite) => ({
        key: `favorite-${favorite.id}`,
        favoriteId: favorite.id,
        date: favorite.createdAt,
        choices: favorite.choices,
        totalPrice: getStoredTotal(favorite.choices),
        note: favorite.note,
      })),
    [favorites],
  );

  const historyOrders: DisplayOrder[] = useMemo(
    () =>
      history.map((entry) => ({
        key: `history-${entry.id}`,
        historyId: entry.id,
        date: entry.date,
        choices: entry.choices,
        totalPrice: entry.totalPrice,
        note: entry.note,
      })),
    [history],
  );

  const displayOrders = activeTab === "history" ? historyOrders : favoriteOrders;
  const visibleOrders = showAll ? displayOrders : displayOrders.slice(0, 4);

  const toggleFavorite = async (order: DisplayOrder) => {
    const fingerprint = getFingerprint(order.choices);
    const existingFavorite = favoriteByFingerprint.get(fingerprint);
    setUpdatingFavorite(order.key);

    try {
      const updated = existingFavorite
        ? await orderService.removeFavoriteOrder(existingFavorite.id)
        : await orderService.addFavoriteOrder(order.choices, order.note);
      setFavorites(updated);
      toast.success(
        existingFavorite ? "Favorilerden kaldırıldı" : "Favorilere eklendi",
      );
    } catch (favoriteError) {
      console.error("Favori güncellenemedi:", favoriteError);
      toast.error("Favori güncellenemedi");
    } finally {
      setUpdatingFavorite(null);
    }
  };

  const repeatOrder = (order: DisplayOrder) => {
    const availableChoices = order.choices.flatMap((choice) => {
      const currentItem = menuByName.get(normalizeName(choice.item));
      return currentItem
        ? [{ item: currentItem.name, quantity: choice.quantity }]
        : [];
    });

    if (availableChoices.length === 0) {
      toast.error("Bu siparişteki ürünler artık güncel menüde bulunmuyor");
      return;
    }

    onRepeat(availableChoices, order.note);
    const unavailableCount = order.choices.length - availableChoices.length;
    if (unavailableCount > 0) {
      toast.info(`${unavailableCount} menü dışı ürün siparişe eklenmedi`);
    } else {
      toast.success("Sipariş güncel fiyatlarla forma aktarıldı");
    }
  };

  return (
    <section className="relative mb-10 overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-200/40 dark:border-zinc-800 dark:bg-zinc-900 dark:shadow-none">
      <div className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-indigo-200/30 blur-3xl dark:bg-indigo-500/10" />

      <div className="relative border-b border-slate-100 p-5 dark:border-zinc-800 sm:p-7">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 dark:shadow-none">
              <History className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-indigo-500 dark:text-indigo-400">
                Kişisel alan
              </p>
              <h2 className="mt-0.5 text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
                Sipariş Geçmişim
              </h2>
              <p className="mt-1 text-sm font-medium text-slate-500 dark:text-zinc-400">
                Eski seçimlerini incele, favorile veya yeniden sipariş ver.
              </p>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={openWrapped}
                  className="relative mt-3 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-3 py-2 text-xs font-black text-white shadow-md shadow-violet-500/20 transition hover:brightness-110"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Foody Wrapped
                  {hasNewWrapped && (
                    <span className="ml-1 rounded-full bg-white px-1.5 py-0.5 text-[9px] font-black uppercase text-violet-700 animate-pulse">
                      {periodLabel(lastMonth).split(" ")[0]} hazır
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>

          {!loading && !error && history.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <div className="min-w-0 rounded-2xl bg-indigo-50 px-3 py-2.5 dark:bg-indigo-500/10 sm:min-w-[125px]">
                <WalletCards className="mb-1 h-4 w-4 text-indigo-500" />
                <p className="truncate text-base font-black text-indigo-700 dark:text-indigo-300">
                  ₺{stats.monthlySpent.toLocaleString("tr-TR")}
                </p>
                <p className="truncate text-[9px] font-bold uppercase tracking-wider text-indigo-400">
                  Bu ay
                </p>
              </div>
              <div className="min-w-0 rounded-2xl bg-amber-50 px-3 py-2.5 dark:bg-amber-500/10 sm:min-w-[125px]">
                <Utensils className="mb-1 h-4 w-4 text-amber-500" />
                <p className="truncate text-base font-black text-amber-700 dark:text-amber-300" title={stats.mostOrdered?.name}>
                  {stats.mostOrdered?.name ?? "—"}
                </p>
                <p className="truncate text-[9px] font-bold uppercase tracking-wider text-amber-500/70">
                  En çok · {stats.mostOrdered?.count ?? 0}x
                </p>
              </div>
              <div className="min-w-0 rounded-2xl bg-emerald-50 px-3 py-2.5 dark:bg-emerald-500/10 sm:min-w-[110px]">
                <CalendarDays className="mb-1 h-4 w-4 text-emerald-500" />
                <p className="text-base font-black text-emerald-700 dark:text-emerald-300">
                  {history.length}
                </p>
                <p className="truncate text-[9px] font-bold uppercase tracking-wider text-emerald-500/70">
                  Geçmiş sipariş
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="relative p-5 sm:p-7">
        <div className="mb-5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab("history");
              setShowAll(false);
            }}
            className={`rounded-xl px-4 py-2 text-xs font-extrabold transition ${activeTab === "history" ? "bg-slate-900 text-white dark:bg-white dark:text-zinc-900" : "bg-slate-100 text-slate-500 hover:text-slate-800 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"}`}
          >
            Geçmiş <span className="ml-1 opacity-60">{history.length}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("favorites");
              setShowAll(false);
            }}
            className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold transition ${activeTab === "favorites" ? "bg-amber-400 text-amber-950" : "bg-slate-100 text-slate-500 hover:text-slate-800 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:text-white"}`}
          >
            <Star className="h-3.5 w-3.5" /> Favoriler
            <span className="opacity-60">{favorites.length}</span>
          </button>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((item) => (
              <div key={item} className="h-56 animate-pulse rounded-2xl bg-slate-100 dark:bg-zinc-800" />
            ))}
          </div>
        ) : error ? (
          <div className="flex min-h-48 flex-col items-center justify-center text-center">
            <AlertTriangle className="mb-3 h-8 w-8 text-rose-400" />
            <p className="font-bold text-slate-700 dark:text-zinc-200">Geçmiş yüklenemedi</p>
            <button type="button" onClick={loadHistory} className="mt-3 flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">
              <RefreshCw className="h-3.5 w-3.5" /> Tekrar dene
            </button>
          </div>
        ) : displayOrders.length === 0 ? (
          <div className="flex min-h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 text-center dark:border-zinc-700">
            {activeTab === "favorites" ? (
              <Star className="mb-3 h-8 w-8 text-amber-400" />
            ) : (
              <Clock3 className="mb-3 h-8 w-8 text-slate-300 dark:text-zinc-600" />
            )}
            <p className="font-bold text-slate-700 dark:text-zinc-200">
              {activeTab === "favorites" ? "Henüz favori siparişin yok" : "Henüz geçmiş siparişin yok"}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {activeTab === "favorites" ? "Geçmişteki yıldızlara dokunarak favori ekleyebilirsin." : "Arşivlenen siparişlerin burada görünecek."}
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2">
              {visibleOrders.map((order) => {
                const fingerprint = getFingerprint(order.choices);
                const favorite = favoriteByFingerprint.get(fingerprint);
                const lines = order.choices.map((choice) => {
                  const currentItem = menuByName.get(normalizeName(choice.item));
                  const oldPrice = choice.price;
                  const priceChanged =
                    currentItem &&
                    oldPrice !== undefined &&
                    Math.abs(currentItem.price - oldPrice) >= 0.01;
                  return { choice, currentItem, oldPrice, priceChanged };
                });
                const unavailableCount = lines.filter((line) => !line.currentItem).length;
                const availableCount = lines.length - unavailableCount;
                const currentTotal = lines.reduce(
                  (sum, line) =>
                    sum + (line.currentItem?.price ?? 0) * line.choice.quantity,
                  0,
                );
                const hasPriceChange = lines.some((line) => line.priceChanged);
                const totalDifference = currentTotal - order.totalPrice;

                return (
                  <article key={order.key} className="flex min-h-[245px] flex-col rounded-2xl border border-slate-200 bg-slate-50/60 p-4 transition hover:border-indigo-200 hover:shadow-md hover:shadow-indigo-100/40 dark:border-zinc-800 dark:bg-zinc-950/50 dark:hover:border-indigo-500/30 dark:hover:shadow-none">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-1.5 text-[11px] font-bold text-slate-400">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {new Date(order.date).toLocaleDateString("tr-TR", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })}
                        </p>
                        <p className="mt-1 text-lg font-black text-slate-800 dark:text-white">
                          ₺{order.totalPrice.toLocaleString("tr-TR")}
                          <span className="ml-1.5 text-[10px] font-bold uppercase text-slate-400">eski toplam</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleFavorite(order)}
                        disabled={updatingFavorite === order.key}
                        aria-label={favorite ? "Favorilerden kaldır" : "Favoriye ekle"}
                        title={favorite ? "Favorilerden kaldır" : "Favoriye ekle"}
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${favorite ? "bg-amber-100 text-amber-500 dark:bg-amber-500/15" : "bg-white text-slate-300 hover:bg-amber-50 hover:text-amber-400 dark:bg-zinc-800 dark:text-zinc-600"}`}
                      >
                        {updatingFavorite === order.key ? (
                          <LoaderCircle className="h-4 w-4 animate-spin" />
                        ) : (
                          <Star className={`h-4 w-4 ${favorite ? "fill-current" : ""}`} />
                        )}
                      </button>
                    </div>

                    <div className="mt-3 space-y-2">
                      {lines.map(({ choice, currentItem, oldPrice, priceChanged }, lineIndex) => (
                        <div key={`${choice.item}-${lineIndex}`} className="flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0 flex items-center gap-2">
                            <span className="flex h-6 min-w-6 items-center justify-center rounded-lg bg-white px-1.5 font-black text-indigo-600 ring-1 ring-slate-200 dark:bg-zinc-800 dark:ring-zinc-700">
                              {choice.quantity}x
                            </span>
                            <span className={`truncate font-bold ${currentItem ? "text-slate-700 dark:text-zinc-200" : "text-slate-400 line-through dark:text-zinc-600"}`}>
                              {choice.item}
                            </span>
                          </div>
                          {!currentItem ? (
                            <span className="shrink-0 rounded-md bg-rose-50 px-2 py-1 text-[9px] font-extrabold uppercase text-rose-500 dark:bg-rose-500/10">
                              Menüde yok
                            </span>
                          ) : priceChanged ? (
                            <span className="shrink-0 text-[10px] font-bold">
                              <span className="text-slate-400 line-through">₺{oldPrice?.toFixed(0)}</span>
                              <span className="ml-1 text-indigo-600 dark:text-indigo-400">₺{currentItem.price.toFixed(0)}</span>
                            </span>
                          ) : (
                            <span className="shrink-0 text-[10px] font-bold text-slate-400">₺{currentItem.price.toFixed(0)}</span>
                          )}
                        </div>
                      ))}
                    </div>

                    {order.note && (
                      <p className="mt-3 truncate rounded-lg bg-white px-2.5 py-2 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200 dark:bg-zinc-900 dark:text-zinc-400 dark:ring-zinc-800" title={order.note}>
                        <span className="font-extrabold text-slate-400">Not:</span>{" "}
                        {order.note}
                      </p>
                    )}

                    <div className="mt-auto pt-4">
                      {(hasPriceChange || unavailableCount > 0) && (
                        <div className={`mb-3 flex items-center justify-between rounded-xl px-3 py-2 ${unavailableCount > 0 ? "bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400" : "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300"}`}>
                          <span className="flex items-center gap-1.5 text-[10px] font-extrabold">
                            <AlertTriangle className="h-3.5 w-3.5" />
                            {unavailableCount > 0 ? `${unavailableCount} ürün menü dışında` : "Fiyat değişikliği var"}
                          </span>
                          <span className="text-[10px] font-black">
                            {unavailableCount > 0 ? "Uygun ürünler" : "Güncel"}: ₺{currentTotal.toFixed(0)}
                            {unavailableCount === 0 && totalDifference !== 0 && (
                              <span className="ml-1">({totalDifference > 0 ? "+" : ""}₺{totalDifference.toFixed(0)})</span>
                            )}
                          </span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => repeatOrder(order)}
                        disabled={!orderingAllowed || availableCount === 0}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-extrabold text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-white dark:text-zinc-900 dark:hover:bg-indigo-500 dark:hover:text-white"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        {!orderingAllowed ? "Siparişler kapalı" : "Bu siparişi tekrar ver"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {displayOrders.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAll((current) => !current)}
                className="mx-auto mt-5 flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-100 hover:text-indigo-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-indigo-400"
              >
                {showAll ? "Daha az göster" : `${displayOrders.length - 4} sipariş daha göster`}
                <ChevronDown className={`h-4 w-4 transition-transform ${showAll ? "rotate-180" : ""}`} />
              </button>
            )}
          </>
        )}
      </div>
      {wrappedPeriod !== undefined && (
        <Suspense fallback={null}>
          <FoodyWrapped
            history={history}
            initialPeriod={wrappedPeriod ?? undefined}
            onClose={() => setWrappedPeriod(undefined)}
          />
        </Suspense>
      )}
    </section>
  );
};

export default PersonalOrderHistory;
