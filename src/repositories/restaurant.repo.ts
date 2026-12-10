import { db } from "../db/index.js";

export interface RestaurantRow {
  id: number;
  name: string;
  is_active: number;
  is_vote_banned: number;
  vote_ban_reason: string | null;
  created_at: string;
}

export interface Restaurant {
  id: number;
  name: string;
  isActive: boolean;
  isVoteBanned: boolean;
  voteBanReason: string | null;
  createdAt: string;
}

function formatRestaurant(r: RestaurantRow): Restaurant {
  return {
    id: r.id,
    name: r.name,
    isActive: r.is_active === 1,
    isVoteBanned: r.is_vote_banned === 1,
    voteBanReason: r.vote_ban_reason,
    createdAt: r.created_at,
  };
}

export const restaurantRepo = {
  getAll(): Restaurant[] {
    return (
      db
        .prepare("SELECT * FROM restaurants ORDER BY id ASC")
        .all() as RestaurantRow[]
    ).map(formatRestaurant);
  },

  findById(id: number): RestaurantRow | undefined {
    return db.prepare("SELECT * FROM restaurants WHERE id = ?").get(id) as
      | RestaurantRow
      | undefined;
  },

  getActive(): RestaurantRow | undefined {
    return db
      .prepare("SELECT * FROM restaurants WHERE is_active = 1 LIMIT 1")
      .get() as RestaurantRow | undefined;
  },

  create(name: string): number {
    // If this is the first restaurant, make it active
    const count = (
      db.prepare("SELECT COUNT(*) as c FROM restaurants").get() as { c: number }
    ).c;
    const isActive = count === 0 ? 1 : 0;
    const result = db
      .prepare("INSERT INTO restaurants (name, is_active) VALUES (?, ?)")
      .run(name, isActive);
    return result.lastInsertRowid as number;
  },

  update(id: number, name: string): void {
    db.prepare("UPDATE restaurants SET name = ? WHERE id = ?").run(name, id);
  },

  activate(id: number): void {
    // Deactivate all, then activate the selected one
    db.prepare("UPDATE restaurants SET is_active = 0").run();
    db.prepare("UPDATE restaurants SET is_active = 1 WHERE id = ?").run(id);
  },

  delete(id: number): void {
    db.prepare("DELETE FROM restaurants WHERE id = ?").run(id);
  },

  hasMenuItems(id: number): boolean {
    const row = db
      .prepare("SELECT COUNT(*) as c FROM menu WHERE restaurant_id = ?")
      .get(id) as { c: number };
    return row.c > 0;
  },
};
