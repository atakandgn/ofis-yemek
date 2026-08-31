import { gameSeasonRepo } from "../repositories/game-season.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import {
  getBadgeDefinition,
  type GameBadgeCode,
} from "../utils/gameBadges.js";
import { gameSeasonService } from "./game-season.service.js";
import { notificationService } from "./notification.service.js";

const ORDER_LEAGUE_PODIUM: ReadonlyArray<{
  rank: number;
  badgeCode: GameBadgeCode;
}> = [
  { rank: 1, badgeCode: "order_gold_fork" },
  { rank: 2, badgeCode: "order_silver_tray" },
  { rank: 3, badgeCode: "order_bronze_spoon" },
];

export function syncOrderLeaguePodiumBadges(): number {
  const podium = userRepo.getLeaderboard().slice(0, ORDER_LEAGUE_PODIUM.length);
  if (podium.length === 0) return 0;

  const season = gameSeasonService.ensureCurrent();
  let awardedCount = 0;

  podium.forEach((user, index) => {
    const award = ORDER_LEAGUE_PODIUM[index];
    const awardKey = `order-league:user:${user.id}:rank:${award.rank}`;
    const badgeId = gameSeasonRepo.awardBadge({
      userId: user.id,
      seasonId: season.id,
      badgeCode: award.badgeCode,
      source: "podium",
      rank: award.rank,
      awardKey,
    });
    if (badgeId === null) return;

    const badge = getBadgeDefinition(award.badgeCode);
    notificationService.createAutomated({
      title: `Lezzet Ligi rozeti kazandın ${badge.emoji}`,
      message: `Ofisin Lezzet Ligi'nde ${award.rank}. sıraya yükselerek “${badge.name}” rozetini koleksiyonuna ekledin!`,
      type: "result",
      targetUserId: user.id,
      automationKey: `badge:${awardKey}`,
    });
    awardedCount += 1;
  });

  return awardedCount;
}
