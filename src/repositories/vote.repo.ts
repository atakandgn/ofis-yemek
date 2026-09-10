import { db } from "../db/index.js";

export interface VoteCount {
  restaurantId: number;
  count: number;
  usernames: string[];
}

export interface SuggestionGroup {
  restaurantName: string;
  count: number;
  usernames: string[];
}

export const voteRepo = {
  getEngagementStats(userId: number): {
    votesCast: number;
    hasSuggestedRestaurant: number;
  } {
    const row = db
      .prepare(
        `SELECT votes_cast AS votesCast,
                has_suggested_restaurant AS hasSuggestedRestaurant
         FROM user_engagement_stats
         WHERE user_id = ?`,
      )
      .get(userId) as
      | { votesCast: number; hasSuggestedRestaurant: number }
      | undefined;
    return row ?? { votesCast: 0, hasSuggestedRestaurant: 0 };
  },

  recordParticipation(userId: number): void {
    db.prepare(
      `INSERT INTO user_engagement_stats (user_id, votes_cast)
       VALUES (?, 1)
       ON CONFLICT(user_id) DO UPDATE SET
         votes_cast = votes_cast + 1,
         updated_at = CURRENT_TIMESTAMP`,
    ).run(userId);
  },

  recordSuggestion(userId: number): void {
    db.prepare(
      `INSERT INTO user_engagement_stats
         (user_id, votes_cast, has_suggested_restaurant)
       VALUES (?, 0, 1)
       ON CONFLICT(user_id) DO UPDATE SET
         has_suggested_restaurant = 1,
         updated_at = CURRENT_TIMESTAMP`,
    ).run(userId);
  },

  getVoteCounts(): VoteCount[] {
    const rows = db
      .prepare(
        `SELECT rv.restaurant_id AS restaurantId, u.username
         FROM restaurant_votes rv
         JOIN users u ON u.id = rv.user_id
         WHERE rv.restaurant_id IS NOT NULL
         ORDER BY rv.created_at ASC`,
      )
      .all() as { restaurantId: number; username: string }[];

    const map = new Map<number, string[]>();
    for (const row of rows) {
      const rid = Number(row.restaurantId);
      if (!map.has(rid)) map.set(rid, []);
      map.get(rid)!.push(row.username);
    }

    return Array.from(map.entries()).map(([restaurantId, usernames]) => ({
      restaurantId,
      count: usernames.length,
      usernames,
    }));
  },

  getSuggestions(): SuggestionGroup[] {
    const rows = db
      .prepare(
        `SELECT u.username, rv.custom_name AS restaurantName
         FROM restaurant_votes rv
         JOIN users u ON u.id = rv.user_id
         WHERE rv.restaurant_id IS NULL AND rv.custom_name IS NOT NULL
         ORDER BY rv.created_at ASC`,
      )
      .all() as { username: string; restaurantName: string }[];

    const map = new Map<string, string[]>();
    for (const row of rows) {
      const key = row.restaurantName.toLowerCase().trim();
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(row.username);
    }

    // Use first occurrence's original casing as display name
    const nameMap = new Map<string, string>();
    for (const row of rows) {
      const key = row.restaurantName.toLowerCase().trim();
      if (!nameMap.has(key)) nameMap.set(key, row.restaurantName);
    }

    return Array.from(map.entries()).map(([key, usernames]) => ({
      restaurantName: nameMap.get(key)!,
      count: usernames.length,
      usernames,
    })).sort((a, b) => b.count - a.count);
  },

  getUserVote(userId: number): { restaurantId: number | null; customName: string | null } | null {
    const row = db
      .prepare(
        "SELECT restaurant_id, custom_name FROM restaurant_votes WHERE user_id = ?",
      )
      .get(userId) as { restaurant_id: number | null; custom_name: string | null } | undefined;
    return row ? { restaurantId: row.restaurant_id, customName: row.custom_name } : null;
  },

  vote(userId: number, restaurantId: number | null, customName?: string): void {
    db.prepare(
      `INSERT INTO restaurant_votes (user_id, restaurant_id, custom_name)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         restaurant_id = excluded.restaurant_id,
         custom_name = excluded.custom_name,
         created_at = CURRENT_TIMESTAMP`,
    ).run(userId, restaurantId ?? null, customName ?? null);
  },

  removeVote(userId: number): void {
    db.prepare("DELETE FROM restaurant_votes WHERE user_id = ?").run(userId);
  },

  resetAllVotes(): void {
    db.prepare("DELETE FROM restaurant_votes").run();
  },
};
