import { db } from "../db/index.js";
import type { Order } from "./order.repo.js";

export interface HistoryRow {
  id: number;
  date: string;
  orders: string;
  total_amount: number;
  total_items: number;
}

export interface OrderHistory {
  id: number;
  date: string;
  orders: Order[];
  totalAmount: number;
  totalItems: number;
}

export const historyRepo = {
  getAll(): OrderHistory[] {
    const rows = db
      .prepare("SELECT * FROM order_history ORDER BY id DESC")
      .all() as HistoryRow[];
    return rows.map((h) => ({
      id: h.id,
      date: h.date,
      orders: JSON.parse(h.orders) as Order[],
      totalAmount: h.total_amount,
      totalItems: h.total_items,
    }));
  },

  getForUser(userId: number): Array<{
    historyId: number;
    date: string;
    order: Order;
  }> {
    return this.getAll().flatMap((archive) =>
      archive.orders
        .filter((order) => order.userId === userId)
        .map((order) => ({
          historyId: archive.id,
          date: archive.date,
          order,
        })),
    );
  },

  create(
    date: string,
    ordersJson: string,
    totalAmount: number,
    totalItems: number,
  ): void {
    db.prepare(
      "INSERT INTO order_history (date, orders, total_amount, total_items) VALUES (?, ?, ?, ?)",
    ).run(date, ordersJson, totalAmount, totalItems);
  },
};
