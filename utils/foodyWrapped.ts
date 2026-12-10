import type { PersonalOrderHistoryEntry } from "../types";

/** Foody Wrapped dönemi: bir ay (month 0-11) ya da bütün bir yıl. */
export type WrappedPeriod =
  | { kind: "month"; year: number; month: number }
  | { kind: "year"; year: number };

export interface WrappedSummary {
  orderCount: number;
  totalSpent: number;
  totalItems: number;
  ayranCount: number;
  favoriteItem: { name: string; count: number } | null;
  topRestaurant: { name: string; count: number } | null;
  /** Dönemdeki en pahalı sipariş tutarı. */
  biggestOrder: number;
}

const MONTHS = [
  "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
  "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
];

export function periodLabel(period: WrappedPeriod): string {
  return period.kind === "year"
    ? `${period.year}`
    : `${MONTHS[period.month]} ${period.year}`;
}

export function periodKey(period: WrappedPeriod): string {
  return period.kind === "year"
    ? `${period.year}`
    : `${period.year}-${String(period.month + 1).padStart(2, "0")}`;
}

function inPeriod(dateIso: string, period: WrappedPeriod): boolean {
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) return false;
  if (date.getFullYear() !== period.year) return false;
  return period.kind === "year" || date.getMonth() === period.month;
}

/** "1.5  Tavuk Döner" ile "1.5 tavuk döner" aynı ürün sayılsın. */
function normalizeItem(name: string): string {
  return name.replace(/\s+/g, " ").trim();
}

function topOf(counts: Map<string, number>): { name: string; count: number } | null {
  let best: { name: string; count: number } | null = null;
  for (const [name, count] of counts) {
    if (!best || count > best.count) best = { name, count };
  }
  return best;
}

export function buildWrapped(
  history: PersonalOrderHistoryEntry[],
  period: WrappedPeriod,
): WrappedSummary {
  const items = new Map<string, number>();
  const restaurants = new Map<string, number>();
  let orderCount = 0;
  let totalSpent = 0;
  let totalItems = 0;
  let ayranCount = 0;
  let biggestOrder = 0;

  for (const entry of history) {
    if (!inPeriod(entry.date, period)) continue;
    orderCount += 1;
    totalSpent += entry.totalPrice;
    biggestOrder = Math.max(biggestOrder, entry.totalPrice);
    if (entry.restaurantName) {
      restaurants.set(entry.restaurantName, (restaurants.get(entry.restaurantName) ?? 0) + 1);
    }
    for (const choice of entry.choices) {
      const name = normalizeItem(choice.item);
      if (!name) continue;
      items.set(name, (items.get(name) ?? 0) + choice.quantity);
      totalItems += choice.quantity;
      if (/ayran/i.test(name)) ayranCount += choice.quantity;
    }
  }

  return {
    orderCount,
    totalSpent: Math.round(totalSpent * 100) / 100,
    totalItems,
    ayranCount,
    favoriteItem: topOf(items),
    topRestaurant: topOf(restaurants),
    biggestOrder,
  };
}

/** Geçmişte siparişi olan dönemler, en yeniden eskiye: önce yıllar, sonra aylar. */
export function availablePeriods(history: PersonalOrderHistoryEntry[]): WrappedPeriod[] {
  const months = new Set<string>();
  const years = new Set<number>();
  for (const entry of history) {
    const date = new Date(entry.date);
    if (Number.isNaN(date.getTime())) continue;
    years.add(date.getFullYear());
    months.add(`${date.getFullYear()}-${date.getMonth()}`);
  }
  const yearPeriods: WrappedPeriod[] = [...years]
    .sort((a, b) => b - a)
    .map((year) => ({ kind: "year", year }));
  const monthPeriods: WrappedPeriod[] = [...months]
    .map((key) => key.split("-").map(Number))
    .sort((a, b) => b[0] - a[0] || b[1] - a[1])
    .map(([year, month]) => ({ kind: "month", year, month }));
  return [...yearPeriods, ...monthPeriods];
}

/** Bir önceki takvim ayı (ay başında otomatik gösterim için). */
export function previousMonth(now: Date): WrappedPeriod {
  const d = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { kind: "month", year: d.getFullYear(), month: d.getMonth() };
}

export function wrappedShareText(
  summary: WrappedSummary,
  period: WrappedPeriod,
  name: string,
): string {
  const lines = [
    `🍽️ ${name} · Foody Wrapped ${periodLabel(period)}`,
    `${summary.orderCount} sipariş · ${summary.totalItems} ürün · ₺${summary.totalSpent.toLocaleString("tr-TR")}`,
  ];
  if (summary.favoriteItem) {
    lines.push(`❤️ Favori: ${summary.favoriteItem.name} (${summary.favoriteItem.count}x)`);
  }
  if (summary.ayranCount > 0) lines.push(`🥛 ${summary.ayranCount} ayran`);
  if (summary.topRestaurant) lines.push(`🏪 En sık: ${summary.topRestaurant.name}`);
  return lines.join("\n");
}
