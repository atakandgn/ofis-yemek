import { APP_TIMEZONE } from "../config/env.js";
import { favoriteOrderRepo } from "../repositories/favorite-order.repo.js";
import { gameSeasonRepo, type GameSeasonRow } from "../repositories/game-season.repo.js";
import { historyRepo } from "../repositories/history.repo.js";
import { orderRepo, type OrderItem } from "../repositories/order.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import { voteRepo } from "../repositories/vote.repo.js";
import { publish } from "../realtime/sseHub.js";
import { achievementProgress, buildBadgeMetrics } from "../utils/gameBadgeRules.js";
import {
  engagementBadgeProgress,
  type EngagementBadgeMetrics,
} from "../utils/engagementBadgeRules.js";
import {
  BADGE_DEFINITIONS,
  formatBadge,
  getBadgeDefinition,
  type GameBadgeCode,
} from "../utils/gameBadges.js";
import { calculateStreak } from "../utils/gameSeasonRules.js";
import { zonedDateKey } from "../utils/notificationSchedule.js";
import { syncOrderLeaguePodiumBadges } from "./order-league-badge.service.js";
import { gameSeasonService } from "./game-season.service.js";
import { notificationService } from "./notification.service.js";

function badgeDto(badge: ReturnType<typeof gameSeasonRepo.getBadgesForUser>[number]) {
  return {
    ...formatBadge(badge),
    source: badge.source,
    rank: badge.rank,
    awardedAt: badge.awarded_at,
    isEquipped: Boolean(badge.is_equipped),
  };
}

function parseChoices(value: string): OrderItem[] {
  try {
    const choices = JSON.parse(value) as OrderItem[];
    return Array.isArray(choices) ? choices : [];
  } catch {
    return [];
  }
}

function getEngagementMetrics(userId: number): EngagementBadgeMetrics {
  const archivedOrders = historyRepo.getForUser(userId).map(({ order }) => ({
    choices: order.choices,
    isPaid: order.isPaid === 1,
    hasCoupon: Boolean(order.coupon),
    note: order.note ?? null,
  }));
  const currentOrder = orderRepo.findByUserId(userId);
  const orders = [
    ...archivedOrders,
    ...(currentOrder
      ? [{
          choices: parseChoices(currentOrder.choices),
          isPaid: currentOrder.is_paid === 1,
          hasCoupon: currentOrder.coupon_id !== null,
          note: currentOrder.note,
        }]
      : []),
  ];
  const distinctItems = new Set<string>();
  let maxOrderItems = 0;
  for (const order of orders) {
    maxOrderItems = Math.max(
      maxOrderItems,
      order.choices.reduce((total, choice) => total + choice.quantity, 0),
    );
    for (const choice of order.choices) {
      distinctItems.add(choice.item.trim().toLocaleLowerCase("tr-TR"));
    }
  }
  const userStats = userRepo.getStats(userId);
  const communityStats = voteRepo.getEngagementStats(userId);
  return {
    totalOrders: userStats?.total_orders ?? orders.length,
    maxItemsInOrder: maxOrderItems,
    distinctMenuItems: distinctItems.size,
    paidOrders: orders.filter((order) => order.isPaid).length,
    couponOrders: orders.filter((order) => order.hasCoupon).length,
    favoriteOrders: favoriteOrderRepo.getByUserId(userId).length,
    ordersWithNotes: orders.filter((order) => Boolean(order.note?.trim())).length,
    votesCast: communityStats.votesCast,
    hasSuggestedRestaurant: communityStats.hasSuggestedRestaurant,
  };
}

function awardEngagementBadge(
  userId: number,
  season: GameSeasonRow,
  code: GameBadgeCode,
): boolean {
  const awardKey = `engagement:user:${userId}:${code}`;
  const badgeId = gameSeasonRepo.awardBadge({
    userId,
    seasonId: season.id,
    badgeCode: code,
    source: "achievement",
    awardKey,
  });
  if (badgeId === null) return false;
  const badge = getBadgeDefinition(code);
  notificationService.createAutomated({
    title: `Yeni rozet kazandın ${badge.emoji}`,
    message: `Ofis katılımınla “${badge.name}” rozetini koleksiyonuna ekledin!`,
    type: "result",
    targetUserId: userId,
    automationKey: `badge:${awardKey}`,
  });
  return true;
}

export const gameBadgeService = {
  evaluateEngagementAchievements(
    userId: number,
    season = gameSeasonService.ensureCurrent(),
  ): string[] {
    const awarded: string[] = [];
    for (const achievement of engagementBadgeProgress(
      getEngagementMetrics(userId),
    )) {
      if (
        achievement.complete &&
        awardEngagementBadge(userId, season, achievement.code)
      ) {
        awarded.push(achievement.code);
      }
    }
    return awarded;
  },

  getForUser(userId: number) {
    syncOrderLeaguePodiumBadges();
    const season = gameSeasonService.ensureCurrent();
    gameSeasonService.evaluateAchievements(userId, season);
    this.evaluateEngagementAchievements(userId, season);
    const badges = gameSeasonRepo.getBadgesForUser(userId).map(badgeDto);
    const today = zonedDateKey(new Date(), APP_TIMEZONE);
    const rows = gameSeasonRepo.getScores(season.id).filter((row) => row.user_id === userId);
    const streak = calculateStreak(rows.map((row) => row.score_date), today);
    const progressByCode = new Map([
      ...achievementProgress(buildBadgeMetrics(rows, today, streak)),
      ...engagementBadgeProgress(getEngagementMetrics(userId)),
    ].map((item) => [item.code, item]));
    const ownedCodes = new Set(badges.map((badge) => badge.code));
    const catalog = Object.entries(BADGE_DEFINITIONS).map(([code, definition]) => {
      const progress = progressByCode.get(code as keyof typeof BADGE_DEFINITIONS);
      const unlocked = ownedCodes.has(code);
      return {
        code,
        ...definition,
        unlocked,
        current: progress?.current ?? (unlocked ? 1 : 0),
        target: progress?.target ?? 1,
      };
    });
    return {
      badges,
      equippedBadge: badges.find((badge) => badge.isEquipped) ?? null,
      catalog,
      stats: {
        unlocked: catalog.filter((badge) => badge.unlocked).length,
        total: catalog.length,
        completionPercent: Math.round(
          (catalog.filter((badge) => badge.unlocked).length / catalog.length) * 100,
        ),
      },
    };
  },

  getEquipped(userId: number) {
    const badge = gameSeasonRepo.getEquippedBadge(userId);
    return badge ? formatBadge(badge) : null;
  },

  equip(userId: number, input: { badgeId?: unknown }) {
    const { badgeId } = input;
    if (badgeId !== null && (!Number.isInteger(badgeId) || Number(badgeId) <= 0)) {
      throw { status: 400, message: "Geçersiz rozet" };
    }
    if (badgeId !== null && !gameSeasonRepo.findOwnedBadge(userId, Number(badgeId))) {
      throw { status: 403, message: "Yalnızca kazandığınız bir rozeti takabilirsiniz" };
    }

    gameSeasonRepo.equipBadge(userId, badgeId === null ? null : Number(badgeId));
    const equippedBadge = this.getEquipped(userId);
    publish("userBadgeUpdated", { userId, equippedBadge });
    return { equippedBadge };
  },
};
