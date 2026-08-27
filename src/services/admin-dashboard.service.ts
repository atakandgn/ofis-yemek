import { APP_TIMEZONE } from "../config/env.js";
import { historyRepo, type OrderHistory } from "../repositories/history.repo.js";
import { menuRepo } from "../repositories/menu.repo.js";
import { orderRepo } from "../repositories/order.repo.js";
import { restaurantRepo } from "../repositories/restaurant.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import { zonedDateKey } from "../utils/notificationSchedule.js";

const DAY_MS = 86_400_000;

export interface ReportRange {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  days: number;
}

function dateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function validDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && dateKey(date) === value;
}

export function resolveReportRange(
  requestedFrom: unknown,
  requestedTo: unknown,
  now = new Date(),
): ReportRange {
  const today = zonedDateKey(now, APP_TIMEZONE);
  const to = requestedTo === undefined || requestedTo === "" ? today : requestedTo;
  if (!validDateKey(to)) throw { status: 400, message: "Geçersiz bitiş tarihi" };
  const defaultFrom = dateKey(
    new Date(new Date(`${to}T00:00:00Z`).getTime() - 29 * DAY_MS),
  );
  const from = requestedFrom === undefined || requestedFrom === "" ? defaultFrom : requestedFrom;
  if (!validDateKey(from)) throw { status: 400, message: "Geçersiz başlangıç tarihi" };

  const fromMs = new Date(`${from}T00:00:00Z`).getTime();
  const toMs = new Date(`${to}T00:00:00Z`).getTime();
  const days = Math.round((toMs - fromMs) / DAY_MS) + 1;
  if (days < 1) throw { status: 400, message: "Başlangıç tarihi bitişten sonra olamaz" };
  if (days > 366) throw { status: 400, message: "Rapor aralığı en fazla 366 gün olabilir" };

  return {
    from,
    to,
    days,
    previousFrom: dateKey(new Date(fromMs - days * DAY_MS)),
    previousTo: dateKey(new Date(fromMs - DAY_MS)),
  };
}

function historyDate(history: OrderHistory): string {
  return zonedDateKey(new Date(history.date), APP_TIMEZONE);
}

function inRange(history: OrderHistory, from: string, to: string): boolean {
  const key = historyDate(history);
  return key >= from && key <= to;
}

export function summarizeDashboardHistories(histories: OrderHistory[]) {
  const orders = histories.flatMap((history) => history.orders);
  const revenue = orders.reduce((sum, order) => sum + (order.totalPrice ?? 0), 0);
  const totalItems = orders.reduce(
    (sum, order) => sum + order.choices.reduce((itemSum, choice) => itemSum + choice.quantity, 0),
    0,
  );
  const paidOrders = orders.filter((order) => Boolean(order.isPaid)).length;
  return {
    archiveCount: histories.length,
    orderCount: orders.length,
    totalItems,
    revenue,
    averageBasket: orders.length ? revenue / orders.length : 0,
    paymentRate: orders.length ? (paidOrders / orders.length) * 100 : 0,
  };
}

function change(current: number, previous: number): number | null {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / previous) * 100;
}

function comparison(current: ReturnType<typeof summarizeDashboardHistories>, previous: ReturnType<typeof summarizeDashboardHistories>) {
  return {
    revenue: change(current.revenue, previous.revenue),
    orderCount: change(current.orderCount, previous.orderCount),
    totalItems: change(current.totalItems, previous.totalItems),
    averageBasket: change(current.averageBasket, previous.averageBasket),
    paymentRate: change(current.paymentRate, previous.paymentRate),
  };
}

function buildDaily(histories: OrderHistory[], range: ReportRange) {
  const byDate = new Map<string, { revenue: number; orders: number; items: number }>();
  for (const history of histories) {
    const key = historyDate(history);
    const current = byDate.get(key) ?? { revenue: 0, orders: 0, items: 0 };
    current.revenue += history.orders.reduce((sum, order) => sum + (order.totalPrice ?? 0), 0);
    current.orders += history.orders.length;
    current.items += history.totalItems;
    byDate.set(key, current);
  }
  const start = new Date(`${range.from}T00:00:00Z`).getTime();
  return Array.from({ length: range.days }, (_, index) => {
    const date = dateKey(new Date(start + index * DAY_MS));
    return { date, ...(byDate.get(date) ?? { revenue: 0, orders: 0, items: 0 }) };
  });
}

export function buildTopProducts(histories: OrderHistory[]) {
  const products = new Map<string, { quantity: number; revenue: number }>();
  histories.forEach((history) =>
    history.orders.forEach((order) =>
      order.choices.forEach((choice) => {
        const current = products.get(choice.item) ?? { quantity: 0, revenue: 0 };
        current.quantity += choice.quantity;
        current.revenue += choice.quantity * (choice.price ?? 0);
        products.set(choice.item, current);
      }),
    ),
  );
  return Array.from(products, ([name, values]) => ({ name, ...values }))
    .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
    .slice(0, 8);
}

export function buildTopUsers(histories: OrderHistory[]) {
  const users = new Map<number, { username: string; orders: number; spent: number }>();
  histories.forEach((history) =>
    history.orders.forEach((order) => {
      const current = users.get(order.userId) ?? { username: order.name, orders: 0, spent: 0 };
      current.orders += 1;
      current.spent += order.totalPrice ?? 0;
      users.set(order.userId, current);
    }),
  );
  return Array.from(users, ([userId, values]) => ({ userId, ...values }))
    .sort((a, b) => b.spent - a.spent || b.orders - a.orders)
    .slice(0, 8);
}

function buildRestaurants(histories: OrderHistory[]) {
  const restaurants = new Map<string, { restaurantId: number | null; orders: number; revenue: number }>();
  histories.forEach((history) => {
    const name = history.restaurantName ?? "Restoran bilgisi yok";
    const current = restaurants.get(name) ?? {
      restaurantId: history.restaurantId,
      orders: 0,
      revenue: 0,
    };
    current.orders += history.orders.length;
    current.revenue += history.orders.reduce((sum, order) => sum + (order.totalPrice ?? 0), 0);
    restaurants.set(name, current);
  });
  return Array.from(restaurants, ([name, values]) => ({ name, ...values }))
    .sort((a, b) => b.revenue - a.revenue);
}

function csvCell(value: unknown): string {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

export function buildOrdersCsv(histories: OrderHistory[]): string {
  const rows: unknown[][] = [[
    "Tarih", "Kullanıcı", "Restoran", "Ürün", "Adet", "Birim Fiyat",
    "Satır Toplamı", "Sipariş Toplamı", "Ödeme Durumu",
  ]];
  histories.forEach((history) => {
    const date = historyDate(history);
    history.orders.forEach((order) => {
      if (order.choices.length === 0) {
        rows.push([date, order.name, history.restaurantName ?? "Restoran bilgisi yok", "", 0, 0, 0, order.totalPrice, order.isPaid ? "Ödendi" : "Bekliyor"]);
      }
      order.choices.forEach((choice) => rows.push([
        date,
        order.name,
        history.restaurantName ?? "Restoran bilgisi yok",
        choice.item,
        choice.quantity,
        choice.price ?? 0,
        choice.quantity * (choice.price ?? 0),
        order.totalPrice,
        order.isPaid ? "Ödendi" : "Bekliyor",
      ]));
    });
  });
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(";")).join("\r\n")}`;
}

export const adminDashboardService = {
  getDashboard(from: unknown, to: unknown, now = new Date()) {
    const range = resolveReportRange(from, to, now);
    const allHistory = historyRepo.getAll();
    const selected = allHistory.filter((history) => inRange(history, range.from, range.to));
    const previous = allHistory.filter((history) => inRange(history, range.previousFrom, range.previousTo));
    const currentSummary = summarizeDashboardHistories(selected);
    const previousSummary = summarizeDashboardHistories(previous);
    const users = userRepo.getAllUsers();
    const orders = orderRepo.getAll();
    const restaurants = restaurantRepo.getAll();
    const unpaid = orders.filter((order) => !order.isPaid);

    return {
      range,
      live: {
        approvedUsers: users.filter((user) => user.approved === 1).length,
        pendingUsers: users.filter((user) => user.approved === 0).length,
        activeOrders: orders.length,
        activeItems: orders.reduce((sum, order) => sum + order.choices.reduce((itemSum, choice) => itemSum + choice.quantity, 0), 0),
        activeRevenue: orders.reduce((sum, order) => sum + order.totalPrice, 0),
        unpaidOrders: unpaid.length,
        unpaidAmount: unpaid.reduce((sum, order) => sum + order.totalPrice, 0),
        activeRestaurant: restaurants.find((restaurant) => restaurant.isActive) ?? null,
        activeMenuItems: menuRepo.getByActiveRestaurant().length,
        restaurants: restaurants.length,
      },
      summary: currentSummary,
      comparison: comparison(currentSummary, previousSummary),
      daily: buildDaily(selected, range),
      topProducts: buildTopProducts(selected),
      topUsers: buildTopUsers(selected),
      restaurants: buildRestaurants(selected),
      recentArchives: selected,
    };
  },

  getCsv(from: unknown, to: unknown, now = new Date()) {
    const range = resolveReportRange(from, to, now);
    const histories = historyRepo.getAll().filter((history) => inRange(history, range.from, range.to));
    return { range, csv: buildOrdersCsv(histories) };
  },
};
