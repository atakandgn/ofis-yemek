import { db } from "../db/index.js";

export type ChallengeGameId =
  | "hunger"
  | "memory"
  | "tower"
  | "courier"
  | "packing"
  | "detective"
  | "headball";
export type ChallengeStatus =
  | "pending"
  | "ready"
  | "playing"
  | "completed"
  | "declined"
  | "cancelled"
  | "expired";

export interface ChallengeRow {
  id: number;
  challenger_id: number;
  opponent_id: number;
  game_id: ChallengeGameId;
  seed: number;
  status: ChallengeStatus;
  challenger_ready: number;
  opponent_ready: number;
  challenger_score: number | null;
  opponent_score: number | null;
  created_at: string;
  expires_at: string;
  starts_at: string | null;
  ends_at: string | null;
  completed_at: string | null;
  challenger_username: string;
  opponent_username: string;
}

const challengeSelect = `
  SELECT c.*,
         challenger.username AS challenger_username,
         opponent.username AS opponent_username
  FROM game_challenges c
  JOIN users challenger ON challenger.id = c.challenger_id
  JOIN users opponent ON opponent.id = c.opponent_id
`;

export const challengeRepo = {
  listApprovedUsers(exceptUserId: number) {
    return db
      .prepare(
        `SELECT id, username FROM users
         WHERE approved = 1 AND id != ?
         ORDER BY username COLLATE NOCASE`,
      )
      .all(exceptUserId) as Array<{ id: number; username: string }>;
  },

  hasActiveChallenge(userId: number): boolean {
    return Boolean(
      db
        .prepare(
          `SELECT 1 FROM game_challenges
           WHERE status IN ('pending', 'ready', 'playing')
             AND (challenger_id = ? OR opponent_id = ?)
           LIMIT 1`,
        )
        .get(userId, userId),
    );
  },

  create(input: {
    challengerId: number;
    opponentId: number;
    gameId: ChallengeGameId;
    seed: number;
    createdAt: string;
    expiresAt: string;
  }): number {
    const result = db
      .prepare(
        `INSERT INTO game_challenges
          (challenger_id, opponent_id, game_id, seed, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        input.challengerId,
        input.opponentId,
        input.gameId,
        input.seed,
        input.createdAt,
        input.expiresAt,
      );
    return Number(result.lastInsertRowid);
  },

  getById(id: number): ChallengeRow | undefined {
    return db
      .prepare(`${challengeSelect} WHERE c.id = ?`)
      .get(id) as ChallengeRow | undefined;
  },

  listForUser(userId: number, since: string): ChallengeRow[] {
    return db
      .prepare(
        `${challengeSelect}
         WHERE (c.challenger_id = ? OR c.opponent_id = ?)
           AND (c.status IN ('pending', 'ready', 'playing') OR c.created_at >= ?)
         ORDER BY c.id DESC
         LIMIT 30`,
      )
      .all(userId, userId, since) as ChallengeRow[];
  },

  setStatus(id: number, from: ChallengeStatus[], to: ChallengeStatus): boolean {
    const placeholders = from.map(() => "?").join(", ");
    const result = db
      .prepare(
        `UPDATE game_challenges SET status = ?
         WHERE id = ? AND status IN (${placeholders})`,
      )
      .run(to, id, ...from);
    return result.changes === 1;
  },

  setReady(id: number, userId: number): ChallengeRow | undefined {
    const isChallenger = this.getById(id)?.challenger_id === userId;
    const column = isChallenger ? "challenger_ready" : "opponent_ready";
    db.prepare(
      `UPDATE game_challenges SET ${column} = 1 WHERE id = ? AND status = 'ready'`,
    ).run(id);
    return this.getById(id);
  },

  start(id: number, startsAt: string, endsAt: string): void {
    db.prepare(
      `UPDATE game_challenges
       SET status = 'playing', starts_at = ?, ends_at = ?
       WHERE id = ? AND status = 'ready' AND challenger_ready = 1 AND opponent_ready = 1`,
    ).run(startsAt, endsAt, id);
  },

  saveScore(id: number, userId: number, score: number): boolean {
    const row = this.getById(id);
    if (!row) return false;
    const column = row.challenger_id === userId ? "challenger_score" : "opponent_score";
    const result = db
      .prepare(
        `UPDATE game_challenges SET ${column} = ?
         WHERE id = ? AND status = 'playing' AND ${column} IS NULL`,
      )
      .run(score, id);
    return result.changes === 1;
  },

  complete(id: number, challengerScore: number | null, opponentScore: number | null, completedAt: string): void {
    db.prepare(
      `UPDATE game_challenges
       SET status = 'completed', challenger_score = ?, opponent_score = ?, completed_at = ?
       WHERE id = ? AND status = 'playing'`,
    ).run(challengerScore, opponentScore, completedAt, id);
  },

  updateHeadballGoals(id: number, challengerScore: number, opponentScore: number): boolean {
    const result = db
      .prepare(
        `UPDATE game_challenges
         SET challenger_score = ?, opponent_score = ?
         WHERE id = ? AND game_id = 'headball' AND status = 'playing'`,
      )
      .run(challengerScore, opponentScore, id);
    return result.changes === 1;
  },

  closeInterruptedHeadballMatches(completedAt: string): number {
    const result = db
      .prepare(
        `UPDATE game_challenges
         SET status = 'completed', challenger_score = NULL, opponent_score = NULL,
             completed_at = ?
         WHERE game_id = 'headball' AND status = 'playing'`,
      )
      .run(completedAt);
    return result.changes;
  },
};
