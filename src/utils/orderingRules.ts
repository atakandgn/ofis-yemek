import type { Settings } from "../repositories/settings.repo.js";

// ────────────────────────────────────────────
// Date helpers
// ────────────────────────────────────────────

/** Returns the last weekday (Mon-Fri) of the given year/month. */
export function getLastWeekdayOfMonth(year: number, month: number): Date {
  const lastDay = new Date(year, month + 1, 0);
  while (lastDay.getDay() === 0 || lastDay.getDay() === 6) {
    lastDay.setDate(lastDay.getDate() - 1);
  }
  return lastDay;
}

/** Returns the next monthly order date (last weekday of the current or next month). */
export function getNextOrderDate(now: Date = new Date()): Date {
  let year = now.getFullYear();
  let month = now.getMonth();

  let lastWeekday = getLastWeekdayOfMonth(year, month);

  const isToday = now.toDateString() === lastWeekday.toDateString();
  const pastNoon = now.getHours() >= 12;

  // Yalnızca tarih karşılaştır: sipariş günü sabahı "geçti" sayılmasın.
  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (todayMidnight > lastWeekday || (isToday && pastNoon)) {
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
    lastWeekday = getLastWeekdayOfMonth(year, month);
  }

  return lastWeekday;
}

// ────────────────────────────────────────────
// Ordering window check
// ────────────────────────────────────────────

export interface OrderingStatus {
  allowed: boolean;
  reason?: string;
  nextOrderDate?: string;
}

export function isOrderingAllowed(settings: Settings): OrderingStatus {
  if (!settings.is_ordering_enabled) {
    return { allowed: false, reason: "Sipariş sistemi kapalı" };
  }

  const now = new Date();
  // Use local date string to avoid UTC offset issues (e.g. UTC+3 timezone)
  const toLocalDateStr = (d: Date): string => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  const today = toLocalDateStr(now);

  if (settings.order_day_mode !== "always") {
    const lastWeekday = getLastWeekdayOfMonth(
      now.getFullYear(),
      now.getMonth(),
    );
    const lastWeekdayStr = toLocalDateStr(lastWeekday);

    if (today !== lastWeekdayStr) {
      return {
        allowed: false,
        reason: "Siparişler sadece ayın son iş günü açıktır",
        nextOrderDate: getNextOrderDate().toISOString(),
      };
    }
  }

  const [startH, startM] = settings.order_start_time.split(":").map(Number);
  const [endH, endM] = settings.order_end_time.split(":").map(Number);

  const current = now.getHours() * 60 + now.getMinutes();
  const start = startH * 60 + startM;
  const end = endH * 60 + endM;

  if (current < start) {
    return {
      allowed: false,
      reason: `Sipariş saati ${settings.order_start_time}'da başlayacak`,
    };
  }
  if (current > end) {
    return {
      allowed: false,
      reason: `Sipariş saati ${settings.order_end_time}'da sona erdi`,
    };
  }

  return { allowed: true };
}
