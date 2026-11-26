import { randomBytes, randomInt } from "node:crypto";
import { APP_TIMEZONE } from "../config/env.js";
import { gameRewardRepo, type GameCouponRow } from "../repositories/game-reward.repo.js";
import { gameSeasonRepo } from "../repositories/game-season.repo.js";
import { nextZonedDayStart, zonedDateKey } from "../utils/notificationSchedule.js";
import { gameSeasonService } from "./game-season.service.js";
import {
  REWARD_GAME_IDS,
  REWARD_TICKET_COUNT,
  buildRewardProgress,
  getRewardState,
  rewardReadyNotificationKey,
  rewardForTicket,
} from "../utils/gameRewardRules.js";
import { notificationService } from "./notification.service.js";

function couponDto(coupon: GameCouponRow, today: string) {
  const status = coupon.used_at
    ? "used"
    : coupon.expires_on < today
      ? "expired"
      : coupon.applied_order_id
        ? "applied"
        : "available";
  return {
    id: coupon.id,
    code: coupon.code,
    discountPercent: coupon.discount_percent,
    expiresOn: coupon.expires_on,
    status,
    appliedOrderId: coupon.applied_order_id,
  };
}

function uniqueCouponCode(seasonKey: string): string {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = `FOODY-${seasonKey.replace("-", "")}-${randomBytes(4).toString("hex").toUpperCase()}`;
    if (!gameRewardRepo.couponCodeExists(code)) return code;
  }
  return `FOODY-${seasonKey.replace("-", "")}-${randomBytes(8).toString("hex").toUpperCase()}`;
}

function context(userId: number, now = new Date()) {
  const season = gameSeasonService.ensureCurrent(now);
  const scoreDate = zonedDateKey(now, APP_TIMEZONE);
  const scores = gameSeasonRepo
    .getScores(season.id)
    .filter((row) => row.user_id === userId && row.score_date === scoreDate);
  const bestScores = Object.fromEntries(
    REWARD_GAME_IDS.map((gameId) => [
      gameId,
      scores.find((row) => row.game_id === gameId)?.best_league_score ?? 0,
    ]),
  );
  const rewardProgress = buildRewardProgress(bestScores);
  return {
    season,
    scoreDate,
    ...rewardProgress,
  };
}

export const gameRewardService = {
  getStatus(userId: number, now = new Date()) {
    const rewardContext = context(userId, now);
    const { season, scoreDate, eligible } = rewardContext;
    const spinCount = gameRewardRepo.countSpins(userId, season.id, scoreDate);
    const awakenCount = gameRewardRepo.getAwakenCount(userId, season.id, scoreDate);
    const allowanceConsumed = spinCount >= 1 + awakenCount;
    return {
      state: getRewardState(eligible, allowanceConsumed),
      eligible,
      spunToday: allowanceConsumed,
      requiredScore: rewardContext.requiredScore,
      requiredGames: rewardContext.requiredGames,
      completedGames: rewardContext.completedGames,
      todayScores: rewardContext.todayScores,
      progress: rewardContext.progress,
      scoreDate,
      resetsAt: nextZonedDayStart(now, APP_TIMEZONE),
      seasonKey: season.season_key,
      seasonEndDate: season.end_date,
      coupons: gameRewardRepo
        .getCouponsForUser(userId)
        .map((coupon) => couponDto(coupon, scoreDate)),
    };
  },

  notifyIfReady(userId: number, now = new Date()) {
    const { season, scoreDate, eligible } = context(userId, now);
    const spinCount = gameRewardRepo.countSpins(userId, season.id, scoreDate);
    const awakenCount = gameRewardRepo.getAwakenCount(userId, season.id, scoreDate);
    if (!eligible || spinCount >= 1 + awakenCount) {
      return null;
    }
    return notificationService.createAutomated({
      title: "Çark hakkın hazır 🎁",
      message: "Altı oyundan üçünde günlük hedefi tamamladın. Ödül çarkı seni bekliyor!",
      type: "result",
      targetUserId: userId,
      automationKey: rewardReadyNotificationKey(userId, scoreDate),
    });
  },

  spin(userId: number, now = new Date()) {
    const { season, scoreDate, eligible } = context(userId, now);
    if (!eligible) {
      throw { status: 403, message: "Çark için bugün altı oyundan herhangi üçünde en az 90 puan almalısın" };
    }
    const spinCount = gameRewardRepo.countSpins(userId, season.id, scoreDate);
    const awakenCount = gameRewardRepo.getAwakenCount(userId, season.id, scoreDate);
    if (spinCount >= 1 + awakenCount) {
      throw { status: 409, message: "Bugünkü çark hakkını zaten kullandın" };
    }
    const discountPercent = rewardForTicket(randomInt(REWARD_TICKET_COUNT));
    try {
      const result = gameRewardRepo.createSpinWithCoupon({
        userId,
        seasonId: season.id,
        scoreDate,
        spinRound: spinCount,
        outcomePercent: discountPercent,
        expiresOn: season.end_date,
        couponCode:
          discountPercent > 0 ? uniqueCouponCode(season.season_key) : undefined,
      });
      return {
        outcome: discountPercent > 0 ? "discount" : "none",
        discountPercent,
        coupon: result.coupon ? couponDto(result.coupon, scoreDate) : null,
        status: this.getStatus(userId, now),
      };
    } catch (error: any) {
      if (String(error?.message).includes("UNIQUE constraint failed")) {
        throw { status: 409, message: "Bugünkü çark hakkını zaten kullandın" };
      }
      throw error;
    }
  },

  awaken(userId: number, now = new Date()) {
    const { season, scoreDate, eligible } = context(userId, now);
    if (!eligible) {
      throw { status: 403, message: "Çarkı uyandırmak için önce günlük oyun hedeflerini tamamlamalısın" };
    }
    const spinCount = gameRewardRepo.countSpins(userId, season.id, scoreDate);
    const awakenCount = gameRewardRepo.getAwakenCount(userId, season.id, scoreDate);
    if (spinCount < 1 + awakenCount) {
      throw { status: 409, message: "Çark zaten uyanık ve çevrilmeye hazır" };
    }
    gameRewardRepo.awaken(userId, season.id, scoreDate, spinCount);
    return this.getStatus(userId, now);
  },
};
