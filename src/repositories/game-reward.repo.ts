import { db } from "../db/index.js";

export interface GameCouponRow {
  id: number;
  user_id: number;
  season_id: number;
  source_spin_id: number;
  code: string;
  discount_percent: 10 | 50;
  expires_on: string;
  applied_order_id: number | null;
  used_at: string | null;
  created_at: string;
}

export interface GameRewardSpinRow {
  id: number;
  user_id: number;
  season_id: number;
  score_date: string;
  spin_round: number;
  outcome_percent: 0 | 10 | 50;
  spun_at: string;
}

export const gameRewardRepo = {
  couponCodeExists(code: string): boolean {
    return Boolean(
      db.prepare("SELECT 1 FROM game_coupons WHERE code = ?").get(code),
    );
  },

  findSpin(userId: number, seasonId: number, scoreDate: string) {
    return db
      .prepare(
        `SELECT * FROM game_reward_spins
         WHERE user_id = ? AND season_id = ? AND score_date = ?
         ORDER BY spin_round DESC
         LIMIT 1`,
      )
      .get(userId, seasonId, scoreDate) as GameRewardSpinRow | undefined;
  },

  countSpins(userId: number, seasonId: number, scoreDate: string): number {
    const row = db
      .prepare(
        `SELECT COUNT(*) AS count FROM game_reward_spins
         WHERE user_id = ? AND season_id = ? AND score_date = ?`,
      )
      .get(userId, seasonId, scoreDate) as { count: number };
    return row.count;
  },

  getAwakenCount(userId: number, seasonId: number, scoreDate: string): number {
    const row = db
      .prepare(
        `SELECT awaken_count FROM game_reward_awakenings
         WHERE user_id = ? AND season_id = ? AND score_date = ?`,
      )
      .get(userId, seasonId, scoreDate) as { awaken_count: number } | undefined;
    return row?.awaken_count ?? 0;
  },

  awaken(userId: number, seasonId: number, scoreDate: string, spinCount: number): number {
    db.prepare(
      `INSERT INTO game_reward_awakenings
         (user_id, season_id, score_date, awaken_count)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(user_id, season_id, score_date) DO UPDATE SET
         awaken_count = excluded.awaken_count,
         updated_at = CURRENT_TIMESTAMP
       WHERE game_reward_awakenings.awaken_count < excluded.awaken_count`,
    ).run(userId, seasonId, scoreDate, spinCount);
    return this.getAwakenCount(userId, seasonId, scoreDate);
  },

  createSpinWithCoupon(input: {
    userId: number;
    seasonId: number;
    scoreDate: string;
    spinRound: number;
    outcomePercent: 0 | 10 | 50;
    expiresOn: string;
    couponCode?: string;
  }): { spin: GameRewardSpinRow; coupon: GameCouponRow | null } {
    return db.transaction(() => {
      const result = db
        .prepare(
          `INSERT INTO game_reward_spins
             (user_id, season_id, score_date, spin_round, outcome_percent)
           VALUES (?, ?, ?, ?, ?)`,
        )
        .run(
          input.userId,
          input.seasonId,
          input.scoreDate,
          input.spinRound,
          input.outcomePercent,
        );
      const spinId = Number(result.lastInsertRowid);
      if (input.outcomePercent > 0 && input.couponCode) {
        db.prepare(
          `INSERT INTO game_coupons
             (user_id, season_id, source_spin_id, code, discount_percent, expires_on)
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).run(
          input.userId,
          input.seasonId,
          spinId,
          input.couponCode,
          input.outcomePercent,
          input.expiresOn,
        );
      }
      const spin = db
        .prepare("SELECT * FROM game_reward_spins WHERE id = ?")
        .get(spinId) as GameRewardSpinRow;
      const coupon = db
        .prepare("SELECT * FROM game_coupons WHERE source_spin_id = ?")
        .get(spinId) as GameCouponRow | undefined;
      return { spin, coupon: coupon ?? null };
    })();
  },

  getCouponsForUser(userId: number): GameCouponRow[] {
    return db
      .prepare(
        `SELECT * FROM game_coupons
         WHERE user_id = ?
         ORDER BY created_at DESC, id DESC`,
      )
      .all(userId) as GameCouponRow[];
  },

  findCouponForOrder(userId: number, couponId: number): GameCouponRow | undefined {
    return db
      .prepare("SELECT * FROM game_coupons WHERE id = ? AND user_id = ?")
      .get(couponId, userId) as GameCouponRow | undefined;
  },

  applyCoupon(couponId: number, orderId: number): void {
    db.prepare(
      `UPDATE game_coupons
       SET applied_order_id = ?
       WHERE id = ? AND used_at IS NULL`,
    ).run(orderId, couponId);
  },

  releaseCoupon(couponId: number): void {
    db.prepare(
      `UPDATE game_coupons
       SET applied_order_id = NULL
       WHERE id = ? AND used_at IS NULL`,
    ).run(couponId);
  },

  consumeAppliedCoupons(): void {
    db.prepare(
      `UPDATE game_coupons
       SET used_at = CURRENT_TIMESTAMP, applied_order_id = NULL
       WHERE applied_order_id IS NOT NULL AND used_at IS NULL`,
    ).run();
  },
};
