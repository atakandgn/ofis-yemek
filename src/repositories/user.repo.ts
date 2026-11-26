import { db } from "../db/index.js";

export interface UserRow {
  id: number;
  username: string;
  name: string;
  surname: string;
  password: string;
  role: string;
  approved: number;
  total_orders: number;
  total_spent: number;
  score: number;
  created_at: string;
}

export const userRepo = {
  findById(id: number): UserRow | undefined {
    return db.prepare("SELECT * FROM users WHERE id = ?").get(id) as
      | UserRow
      | undefined;
  },

  findByUsername(username: string): UserRow | undefined {
    return db
      .prepare("SELECT * FROM users WHERE LOWER(username) = LOWER(?)")
      .get(username) as UserRow | undefined;
  },

  findByExactUsername(username: string): UserRow | undefined {
    return db
      .prepare("SELECT * FROM users WHERE username = ?")
      .get(username) as UserRow | undefined;
  },

  findByUsernameExcludingId(
    username: string,
    excludeId: number,
  ): UserRow | undefined {
    return db
      .prepare(
        "SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?",
      )
      .get(username, excludeId) as UserRow | undefined;
  },

  existsById(id: number): { id: number } | undefined {
    return db.prepare("SELECT id FROM users WHERE id = ?").get(id) as
      | { id: number }
      | undefined;
  },

  create(username: string, hashedPassword: string): void {
    db.prepare(
      `INSERT INTO users (username, password, role, approved) VALUES (?, ?, 'user', 0)`,
    ).run(username, hashedPassword);
  },

  approve(id: number): void {
    db.prepare("UPDATE users SET approved = 1 WHERE id = ?").run(id);
  },

  setApproved(id: number, approved: boolean): void {
    db.prepare("UPDATE users SET approved = ? WHERE id = ?").run(
      approved ? 1 : 0,
      id,
    );
  },

  delete(id: number): void {
    db.transaction(() => {
      // These older tables were created without ON DELETE CASCADE. They must be
      // cleared before the user row or SQLite rejects the deletion.
      db.prepare("DELETE FROM orders WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM chat_messages WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM restaurant_votes WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM user_engagement_stats WHERE user_id = ?").run(id);

      db.prepare("DELETE FROM user_badge_equipment WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM game_badges WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM game_daily_scores WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM notification_reads WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM notifications WHERE target_user_id = ?").run(id);
      db.prepare(
        "UPDATE notifications SET created_by_user_id = NULL WHERE created_by_user_id = ?",
      ).run(id);
      db.prepare("DELETE FROM favorite_orders WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM game_scores WHERE user_id = ?").run(id);
      db.prepare("DELETE FROM users WHERE id = ?").run(id);
    })();
  },

  updateUsername(id: number, newUsername: string): void {
    db.prepare("UPDATE users SET username = ? WHERE id = ?").run(
      newUsername,
      id,
    );
  },

  updateIdentity(id: number, name: string, surname: string): void {
    db.prepare("UPDATE users SET name = ?, surname = ? WHERE id = ?").run(
      name,
      surname,
      id,
    );
  },

  setRole(id: number, role: string): void {
    db.prepare("UPDATE users SET role = ? WHERE id = ?").run(role, id);
  },

  updatePassword(id: number, hashedPassword: string): void {
    db.prepare("UPDATE users SET password = ? WHERE id = ?").run(
      hashedPassword,
      id,
    );
  },

  updateScore(id: number, score: number): void {
    db.prepare("UPDATE users SET score = ? WHERE id = ?").run(score, id);
  },

  incrementStats(id: number, price: number): void {
    db.prepare(
      "UPDATE users SET total_orders = total_orders + 1, total_spent = total_spent + ? WHERE id = ?",
    ).run(price, id);
  },

  adjustSpent(id: number, diff: number): void {
    db.prepare(
      "UPDATE users SET total_spent = total_spent + ? WHERE id = ?",
    ).run(diff, id);
  },

  decrementStats(id: number, price: number): void {
    db.prepare(
      "UPDATE users SET total_orders = total_orders - 1, total_spent = total_spent - ? WHERE id = ?",
    ).run(price, id);
  },

  getStats(
    id: number,
  ): { total_orders: number; total_spent: number } | undefined {
    return db
      .prepare("SELECT total_orders, total_spent FROM users WHERE id = ?")
      .get(id) as { total_orders: number; total_spent: number } | undefined;
  },

  getLeaderboard(): Array<{
    id: number;
    username: string;
    total_orders: number;
    total_spent: number;
    score: number;
  }> {
    return db
      .prepare(
        `
        SELECT id, username, total_orders, total_spent, score
        FROM users
        WHERE approved = 1 AND total_orders > 0
        ORDER BY score DESC, total_orders DESC
      `,
      )
      .all() as Array<{
      id: number;
      username: string;
      total_orders: number;
      total_spent: number;
      score: number;
    }>;
  },

  getPendingUsers(): Array<{
    id: number;
    username: string;
    created_at: string;
  }> {
    return db
      .prepare(
        `SELECT id, username, created_at FROM users WHERE approved = 0 AND role != ?`,
      )
      .all("admin") as Array<{
      id: number;
      username: string;
      created_at: string;
    }>;
  },

  getAllUsers(): UserRow[] {
    return db.prepare("SELECT * FROM users").all() as UserRow[];
  },

  getApprovedWithoutOrder(): Array<{ id: number; username: string }> {
    return db
      .prepare(
        `SELECT u.id, u.username
         FROM users u
         LEFT JOIN orders o ON o.user_id = u.id
         WHERE u.approved = 1 AND o.user_id IS NULL`,
      )
      .all() as Array<{ id: number; username: string }>;
  },

  getApprovedWithoutVote(): Array<{ id: number; username: string }> {
    return db
      .prepare(
        `SELECT u.id, u.username
         FROM users u
         LEFT JOIN restaurant_votes rv ON rv.user_id = u.id
         WHERE u.approved = 1 AND rv.user_id IS NULL`,
      )
      .all() as Array<{ id: number; username: string }>;
  },

  getApprovedUsersWithLastPlay(): Array<{
    id: number;
    username: string;
    lastPlayedAt: string | null;
  }> {
    return db
      .prepare(
        `SELECT u.id,
                u.username,
                MAX(gs.last_played_at) AS lastPlayedAt
         FROM users u
         LEFT JOIN game_scores gs ON gs.user_id = u.id
         WHERE u.approved = 1
         GROUP BY u.id, u.username`,
      )
      .all() as Array<{
      id: number;
      username: string;
      lastPlayedAt: string | null;
    }>;
  },
};
