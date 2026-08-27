import { db } from "../db/index.js";

export interface OrderRow {
  id: number;
  user_id: number;
  username: string;
  choices: string;
  total_price: number;
  created_at: string;
  updated_at: string;
  is_paid: number;
  note: string | null;
}

export interface OrderItem {
  item: string;
  quantity: number;
  price?: number;
}

export interface Order {
  userId: number;
  name: string;
  choices: OrderItem[];
  totalPrice: number;
  createdAt: string;
  updatedAt: string;
  isPaid: number;
  note?: string | null;
}

function formatOrder(o: OrderRow): Order {
  return {
    userId: o.user_id,
    name: o.username,
    choices: JSON.parse(o.choices) as OrderItem[],
    totalPrice: o.total_price,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    isPaid: o.is_paid ?? 0,
    note: o.note ?? null,
  };
}

export const orderRepo = {
  getAll(): Order[] {
    const rows = db
      .prepare("SELECT * FROM orders ORDER BY username COLLATE NOCASE")
      .all() as OrderRow[];
    return rows.map(formatOrder);
  },

  findByUserId(userId: number): OrderRow | undefined {
    return db.prepare("SELECT * FROM orders WHERE user_id = ?").get(userId) as
      | OrderRow
      | undefined;
  },

  findByUsername(username: string): { id: number } | undefined {
    return db
      .prepare("SELECT id FROM users WHERE username = ?")
      .get(username) as { id: number } | undefined;
  },

  getPriceByUserId(userId: number): { total_price: number } | undefined {
    return db
      .prepare("SELECT total_price FROM orders WHERE user_id = ?")
      .get(userId) as { total_price: number } | undefined;
  },

  create(
    userId: number,
    username: string,
    choicesJson: string,
    totalPrice: number,
    now: string,
    note?: string | null,
  ): void {
    db.prepare(
      "INSERT INTO orders (user_id, username, choices, total_price, created_at, updated_at, note) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(userId, username, choicesJson, totalPrice, now, now, note ?? null);
  },

  update(
    userId: number,
    choicesJson: string,
    totalPrice: number,
    now: string,
    note?: string | null,
  ): void {
    db.prepare(
      "UPDATE orders SET choices = ?, total_price = ?, updated_at = ?, note = ? WHERE user_id = ?",
    ).run(choicesJson, totalPrice, now, note ?? null, userId);
  },

  deleteByUserId(userId: number): void {
    db.prepare("DELETE FROM orders WHERE user_id = ?").run(userId);
  },

  deleteAll(): void {
    db.prepare("DELETE FROM orders").run();
  },

  updateUsername(userId: number, newUsername: string): void {
    db.prepare("UPDATE orders SET username = ? WHERE user_id = ?").run(
      newUsername,
      userId,
    );
  },

  updatePaymentStatus(userId: number, isPaid: number): void {
    db.prepare("UPDATE orders SET is_paid = ? WHERE user_id = ?").run(isPaid, userId);
  },

  getUnpaidApproved(): Array<{
    orderId: number;
    userId: number;
    username: string;
    totalPrice: number;
  }> {
    return db
      .prepare(
        `SELECT o.id AS orderId,
                o.user_id AS userId,
                u.username,
                o.total_price AS totalPrice
         FROM orders o
         JOIN users u ON u.id = o.user_id
         WHERE o.is_paid = 0 AND u.approved = 1`,
      )
      .all() as Array<{
      orderId: number;
      userId: number;
      username: string;
      totalPrice: number;
    }>;
  },
};
