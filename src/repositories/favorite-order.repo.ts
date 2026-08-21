import { db } from "../db/index.js";
import type { OrderItem } from "./order.repo.js";

interface FavoriteOrderRow {
  id: number;
  user_id: number;
  choices: string;
  note: string | null;
  fingerprint: string;
  created_at: string;
}

export interface FavoriteOrder {
  id: number;
  choices: OrderItem[];
  note: string | null;
  fingerprint: string;
  createdAt: string;
}

function formatFavorite(row: FavoriteOrderRow): FavoriteOrder {
  return {
    id: row.id,
    choices: JSON.parse(row.choices) as OrderItem[],
    note: row.note,
    fingerprint: row.fingerprint,
    createdAt: row.created_at,
  };
}

export const favoriteOrderRepo = {
  getByUserId(userId: number): FavoriteOrder[] {
    const rows = db
      .prepare(
        "SELECT * FROM favorite_orders WHERE user_id = ? ORDER BY id DESC",
      )
      .all(userId) as FavoriteOrderRow[];
    return rows.map(formatFavorite);
  },

  create(
    userId: number,
    choices: OrderItem[],
    note: string | null,
    fingerprint: string,
  ): void {
    db.prepare(
      `INSERT OR IGNORE INTO favorite_orders
       (user_id, choices, note, fingerprint) VALUES (?, ?, ?, ?)`,
    ).run(userId, JSON.stringify(choices), note, fingerprint);
  },

  delete(userId: number, favoriteId: number): boolean {
    const result = db
      .prepare("DELETE FROM favorite_orders WHERE id = ? AND user_id = ?")
      .run(favoriteId, userId);
    return result.changes > 0;
  },
};
