import { db } from "../db/index.js";

export type GameId =
  | "hunger"
  | "memory"
  | "tower"
  | "courier"
  | "packing"
  | "detective";
export type BoostId = "focus" | "doner" | "ayran";

export interface GameScoreRow {
  user_id: number;
  username: string;
  game_id: GameId;
  best_raw_score: number;
  best_league_score: number;
  boost_id: BoostId;
  attempts: number;
  achieved_at: string;
  last_played_at: string;
}

interface StoredGameScoreRow extends Omit<GameScoreRow, "username"> {}

export const gameScoreRepo = {
  recordAttempt(
    userId: number,
    gameId: GameId,
    boostId: BoostId,
    rawScore: number,
    leagueScore: number,
  ): { isPersonalBest: boolean; score: StoredGameScoreRow } {
    const transaction = db.transaction(() => {
      const existing = db
        .prepare(
          "SELECT * FROM game_scores WHERE user_id = ? AND game_id = ?",
        )
        .get(userId, gameId) as StoredGameScoreRow | undefined;

      if (!existing) {
        db.prepare(
          `INSERT INTO game_scores
             (user_id, game_id, best_raw_score, best_league_score, boost_id, attempts)
           VALUES (?, ?, ?, ?, ?, 1)`,
        ).run(userId, gameId, rawScore, leagueScore, boostId);
        return true;
      }

      const isPersonalBest = leagueScore > existing.best_league_score;
      if (isPersonalBest) {
        db.prepare(
          `UPDATE game_scores
           SET best_raw_score = ?, best_league_score = ?, boost_id = ?,
               attempts = attempts + 1, achieved_at = CURRENT_TIMESTAMP,
               last_played_at = CURRENT_TIMESTAMP
           WHERE user_id = ? AND game_id = ?`,
        ).run(rawScore, leagueScore, boostId, userId, gameId);
      } else {
        db.prepare(
          `UPDATE game_scores
           SET attempts = attempts + 1, last_played_at = CURRENT_TIMESTAMP
           WHERE user_id = ? AND game_id = ?`,
        ).run(userId, gameId);
      }
      return isPersonalBest;
    });

    const isPersonalBest = transaction();
    const score = db
      .prepare("SELECT * FROM game_scores WHERE user_id = ? AND game_id = ?")
      .get(userId, gameId) as StoredGameScoreRow;
    return { isPersonalBest, score };
  },

  getAllApproved(): GameScoreRow[] {
    return db
      .prepare(
        `SELECT gs.*, u.username
         FROM game_scores gs
         JOIN users u ON u.id = gs.user_id
         WHERE u.approved = 1
         ORDER BY u.username COLLATE NOCASE`,
      )
      .all() as GameScoreRow[];
  },
};
