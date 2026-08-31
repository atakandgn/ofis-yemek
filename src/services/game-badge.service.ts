import { gameSeasonRepo } from "../repositories/game-season.repo.js";
import { publish } from "../realtime/sseHub.js";
import { formatBadge } from "../utils/gameBadges.js";
import { syncOrderLeaguePodiumBadges } from "./order-league-badge.service.js";

function badgeDto(badge: ReturnType<typeof gameSeasonRepo.getBadgesForUser>[number]) {
  return {
    ...formatBadge(badge),
    source: badge.source,
    rank: badge.rank,
    awardedAt: badge.awarded_at,
    isEquipped: Boolean(badge.is_equipped),
  };
}

export const gameBadgeService = {
  getForUser(userId: number) {
    syncOrderLeaguePodiumBadges();
    const badges = gameSeasonRepo.getBadgesForUser(userId).map(badgeDto);
    return {
      badges,
      equippedBadge: badges.find((badge) => badge.isEquipped) ?? null,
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
