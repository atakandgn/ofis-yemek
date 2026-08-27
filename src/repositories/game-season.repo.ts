import { db } from "../db/index.js";
import type { BoostId, GameId } from "./game-score.repo.js";

export interface GameSeasonRow {
  id: number;
  season_key: string;
  start_date: string;
  end_date: string;
  status: "open" | "closed";
  finalized_at: string | null;
  announced_at: string | null;
}

export interface DailyGameScoreRow {
  id: number;
  user_id: number;
  username: string;
  season_id: number;
  score_date: string;
  game_id: GameId;
  best_raw_score: number;
  best_league_score: number;
  boost_id: BoostId;
  attempts: number;
  achieved_at: string;
  last_played_at: string;
}

export interface GameBadgeRow {
  id: number;
  user_id: number;
  season_id: number;
  season_key: string;
  badge_code: string;
  source: "podium" | "achievement";
  rank: number | null;
  award_key: string;
  awarded_at: string;
  is_equipped: number;
}

export const gameSeasonRepo = {
  ensureSeason(input: {
    key: string;
    startDate: string;
    endDate: string;
  }): GameSeasonRow {
    db.prepare(
      `INSERT OR IGNORE INTO game_seasons
        (season_key, start_date, end_date, status)
       VALUES (?, ?, ?, 'open')`,
    ).run(input.key, input.startDate, input.endDate);
    return this.findByKey(input.key)!;
  },

  findByKey(key: string): GameSeasonRow | undefined {
    return db
      .prepare("SELECT * FROM game_seasons WHERE season_key = ?")
      .get(key) as GameSeasonRow | undefined;
  },

  list(): GameSeasonRow[] {
    return db
      .prepare("SELECT * FROM game_seasons ORDER BY season_key DESC")
      .all() as GameSeasonRow[];
  },

  getOpenBefore(key: string): GameSeasonRow[] {
    return db
      .prepare(
        "SELECT * FROM game_seasons WHERE status = 'open' AND season_key < ? ORDER BY season_key",
      )
      .all(key) as GameSeasonRow[];
  },

  closeSeason(id: number): void {
    db.prepare(
      `UPDATE game_seasons
       SET status = 'closed', finalized_at = CURRENT_TIMESTAMP
       WHERE id = ? AND status = 'open'`,
    ).run(id);
  },

  markAnnounced(id: number): void {
    db.prepare(
      "UPDATE game_seasons SET announced_at = CURRENT_TIMESTAMP WHERE id = ?",
    ).run(id);
  },

  recordDailyAttempt(input: {
    userId: number;
    seasonId: number;
    scoreDate: string;
    gameId: GameId;
    boostId: BoostId;
    rawScore: number;
    leagueScore: number;
  }): { isDailyBest: boolean; row: Omit<DailyGameScoreRow, "username"> } {
    const transaction = db.transaction(() => {
      const existing = db
        .prepare(
          `SELECT * FROM game_daily_scores
           WHERE user_id = ? AND season_id = ? AND score_date = ? AND game_id = ?`,
        )
        .get(
          input.userId,
          input.seasonId,
          input.scoreDate,
          input.gameId,
        ) as Omit<DailyGameScoreRow, "username"> | undefined;

      if (!existing) {
        db.prepare(
          `INSERT INTO game_daily_scores
            (user_id, season_id, score_date, game_id, best_raw_score,
             best_league_score, boost_id, attempts)
           VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
        ).run(
          input.userId,
          input.seasonId,
          input.scoreDate,
          input.gameId,
          input.rawScore,
          input.leagueScore,
          input.boostId,
        );
        return true;
      }

      const isDailyBest = input.leagueScore > existing.best_league_score;
      if (isDailyBest) {
        db.prepare(
          `UPDATE game_daily_scores
           SET best_raw_score = ?, best_league_score = ?, boost_id = ?,
               attempts = attempts + 1, achieved_at = CURRENT_TIMESTAMP,
               last_played_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
        ).run(input.rawScore, input.leagueScore, input.boostId, existing.id);
      } else {
        db.prepare(
          `UPDATE game_daily_scores
           SET attempts = attempts + 1, last_played_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
        ).run(existing.id);
      }
      return isDailyBest;
    });

    const isDailyBest = transaction();
    const row = db
      .prepare(
        `SELECT * FROM game_daily_scores
         WHERE user_id = ? AND season_id = ? AND score_date = ? AND game_id = ?`,
      )
      .get(
        input.userId,
        input.seasonId,
        input.scoreDate,
        input.gameId,
      ) as Omit<DailyGameScoreRow, "username">;
    return { isDailyBest, row };
  },

  getScores(seasonId: number): DailyGameScoreRow[] {
    return db
      .prepare(
        `SELECT scores.*, users.username
         FROM game_daily_scores scores
         JOIN users ON users.id = scores.user_id
         WHERE scores.season_id = ? AND users.approved = 1
         ORDER BY scores.score_date, users.username COLLATE NOCASE`,
      )
      .all(seasonId) as DailyGameScoreRow[];
  },

  awardBadge(input: {
    userId: number;
    seasonId: number;
    badgeCode: string;
    source: "podium" | "achievement";
    rank?: number | null;
    awardKey: string;
  }): number | null {
    const result = db
      .prepare(
        `INSERT OR IGNORE INTO game_badges
          (user_id, season_id, badge_code, source, rank, award_key)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.userId,
        input.seasonId,
        input.badgeCode,
        input.source,
        input.rank ?? null,
        input.awardKey,
      );
    return result.changes > 0 ? Number(result.lastInsertRowid) : null;
  },

  getBadgesForUser(userId: number): GameBadgeRow[] {
    return db
      .prepare(
        `SELECT badges.*, seasons.season_key,
                CASE WHEN equipment.badge_id = badges.id THEN 1 ELSE 0 END AS is_equipped
         FROM game_badges badges
         JOIN game_seasons seasons ON seasons.id = badges.season_id
         LEFT JOIN user_badge_equipment equipment
           ON equipment.user_id = badges.user_id
         WHERE badges.user_id = ?
         ORDER BY badges.awarded_at DESC, badges.id DESC`,
      )
      .all(userId) as GameBadgeRow[];
  },

  findOwnedBadge(userId: number, badgeId: number): GameBadgeRow | undefined {
    return db
      .prepare(
        `SELECT badges.*, seasons.season_key, 0 AS is_equipped
         FROM game_badges badges
         JOIN game_seasons seasons ON seasons.id = badges.season_id
         WHERE badges.user_id = ? AND badges.id = ?`,
      )
      .get(userId, badgeId) as GameBadgeRow | undefined;
  },

  getEquippedBadge(userId: number): GameBadgeRow | undefined {
    return db
      .prepare(
        `SELECT badges.*, seasons.season_key, 1 AS is_equipped
         FROM user_badge_equipment equipment
         JOIN game_badges badges ON badges.id = equipment.badge_id
         JOIN game_seasons seasons ON seasons.id = badges.season_id
         WHERE equipment.user_id = ? AND badges.user_id = ?`,
      )
      .get(userId, userId) as GameBadgeRow | undefined;
  },

  equipBadge(userId: number, badgeId: number | null): void {
    if (badgeId === null) {
      db.prepare("DELETE FROM user_badge_equipment WHERE user_id = ?").run(userId);
      return;
    }
    db.prepare(
      `INSERT INTO user_badge_equipment (user_id, badge_id)
       VALUES (?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         badge_id = excluded.badge_id,
         equipped_at = CURRENT_TIMESTAMP`,
    ).run(userId, badgeId);
  },
};
