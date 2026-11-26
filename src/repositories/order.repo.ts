import { db } from "../db/index.js";
import { formatBadge } from "../utils/gameBadges.js";

export interface OrderRow {
  id: number;
  user_id: number;
  username: string;
  choices: string;
  total_price: number;
  subtotal_price: number;
  discount_percent: number;
  discount_amount: number;
  coupon_id: number | null;
  coupon_code?: string | null;
  created_at: string;
  updated_at: string;
  is_paid: number;
  note: string | null;
  badge_id?: number | null;
  badge_code?: string | null;
  badge_season_key?: string | null;
  profile_name?: string | null;
  profile_surname?: string | null;
}

export interface OrderItem {
  item: string;
  quantity: number;
  price?: number;
}

export interface Order {
  userId: number;
  name: string;
  fullName?: string | null;
  choices: OrderItem[];
  totalPrice: number;
  subtotalPrice?: number;
  discountPercent?: number;
  discountAmount?: number;
  coupon?: { id: number; code: string } | null;
  createdAt: string;
  updatedAt: string;
  isPaid: number;
  note?: string | null;
  equippedBadge: ReturnType<typeof formatBadge> | null;
}

function formatOrder(o: OrderRow): Order {
  return {
    userId: o.user_id,
    name: o.username,
    fullName:
      o.profile_name?.trim() && o.profile_surname?.trim()
        ? `${o.profile_name.trim()} ${o.profile_surname.trim()}`
        : null,
    choices: JSON.parse(o.choices) as OrderItem[],
    totalPrice: o.total_price,
    subtotalPrice: o.subtotal_price || o.total_price,
    discountPercent: o.discount_percent ?? 0,
    discountAmount: o.discount_amount ?? 0,
    coupon:
      o.coupon_id && o.coupon_code
        ? { id: o.coupon_id, code: o.coupon_code }
        : null,
    createdAt: o.created_at,
    updatedAt: o.updated_at,
    isPaid: o.is_paid ?? 0,
    note: o.note ?? null,
    equippedBadge:
      o.badge_id && o.badge_code && o.badge_season_key
        ? formatBadge({
            id: o.badge_id,
            badge_code: o.badge_code,
            season_key: o.badge_season_key,
          })
        : null,
  };
}

export const orderRepo = {
  getAll(): Order[] {
    const rows = db
      .prepare(
        `SELECT orders.*,
                badges.id AS badge_id,
                badges.badge_code,
                seasons.season_key AS badge_season_key
                , coupons.code AS coupon_code
                , profile_users.name AS profile_name
                , profile_users.surname AS profile_surname
         FROM orders
         LEFT JOIN users profile_users ON profile_users.id = orders.user_id
         LEFT JOIN game_coupons coupons ON coupons.id = orders.coupon_id
         LEFT JOIN user_badge_equipment equipment
           ON equipment.user_id = orders.user_id
         LEFT JOIN game_badges badges ON badges.id = equipment.badge_id
         LEFT JOIN game_seasons seasons ON seasons.id = badges.season_id
         ORDER BY orders.username COLLATE NOCASE`,
      )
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
    subtotalPrice: number,
    discountPercent: number,
    discountAmount: number,
    couponId: number | null,
    now: string,
    note?: string | null,
  ): void {
    db.prepare(
      `INSERT INTO orders
        (user_id, username, choices, total_price, subtotal_price, discount_percent,
         discount_amount, coupon_id, created_at, updated_at, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      userId, username, choicesJson, totalPrice, subtotalPrice, discountPercent,
      discountAmount, couponId, now, now, note ?? null,
    );
  },

  update(
    userId: number,
    choicesJson: string,
    totalPrice: number,
    subtotalPrice: number,
    discountPercent: number,
    discountAmount: number,
    couponId: number | null,
    now: string,
    note?: string | null,
  ): void {
    db.prepare(
      `UPDATE orders
       SET is_paid = CASE WHEN ROUND(total_price * 100) <> ROUND(? * 100) THEN 0 ELSE is_paid END,
           choices = ?, total_price = ?, subtotal_price = ?, discount_percent = ?,
           discount_amount = ?, coupon_id = ?, updated_at = ?, note = ?
       WHERE user_id = ?`,
    ).run(
      totalPrice, choicesJson, totalPrice, subtotalPrice, discountPercent, discountAmount,
      couponId, now, note ?? null, userId,
    );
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
        `SELECT DISTINCT o.id AS orderId,
                o.user_id AS userId,
                u.username,
                o.total_price AS totalPrice
         FROM orders o
         JOIN users u ON u.id = o.user_id
         WHERE COALESCE(o.is_paid, 0) <> 1 AND u.approved = 1`,
      )
      .all() as Array<{
      orderId: number;
      userId: number;
      username: string;
      totalPrice: number;
    }>;
  },
};
