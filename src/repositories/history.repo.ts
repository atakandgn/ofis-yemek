import { db } from "../db/index.js";
import type { Order } from "./order.repo.js";

export interface HistoryRow {
  id: number;
  date: string;
  orders: string;
  total_amount: number;
  total_items: number;
  restaurant_id: number | null;
  restaurant_name: string | null;
}

export interface OrderHistory {
  id: number;
  date: string;
  orders: Order[];
  totalAmount: number;
  totalItems: number;
  restaurantId: number | null;
  restaurantName: string | null;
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
      restaurantId: h.restaurant_id ?? null,
      restaurantName: h.restaurant_name ?? null,
    }));
  },

  getForUser(userId: number): Array<{
    historyId: number;
    date: string;
    restaurantName: string | null;
    order: Order;
  }> {
    return this.getAll().flatMap((archive) =>
      archive.orders
        .filter((order) => order.userId === userId)
        .map((order) => ({
          historyId: archive.id,
          date: archive.date,
          restaurantName: archive.restaurantName,
          order,
        })),
    );
  },

  create(
    date: string,
    ordersJson: string,
    totalAmount: number,
    totalItems: number,
    restaurant?: { id: number; name: string } | null,
  ): void {
    db.prepare(
      `INSERT INTO order_history
        (date, orders, total_amount, total_items, restaurant_id, restaurant_name)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      date,
      ordersJson,
      totalAmount,
      totalItems,
      restaurant?.id ?? null,
      restaurant?.name ?? null,
    );
  },
};
