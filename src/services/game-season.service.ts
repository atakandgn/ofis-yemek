import { APP_TIMEZONE } from "../config/env.js";
import {
  gameSeasonRepo,
  type DailyGameScoreRow,
  type GameSeasonRow,
} from "../repositories/game-season.repo.js";
import type { GameId } from "../repositories/game-score.repo.js";
import { zonedDateKey } from "../utils/notificationSchedule.js";
import {
  formatBadge,
  getBadgeDefinition,
  seasonLabel,
  type GameBadgeCode,
} from "../utils/gameBadges.js";
import { notificationService } from "./notification.service.js";
import {
  buildSeasonRankingRows,
  calculateStreak,
  getSeasonBounds,
} from "../utils/gameSeasonRules.js";

const GAME_IDS: GameId[] = ["hunger", "memory", "tower"];

export interface SeasonRankingEntry {
  userId: number;
  rank: number;
  username: string;
  totalScore: number;
  activeDays: number;
  playedGameDays: number;
  bestScores: Record<GameId, number>;
  lastScoreAt: string;
  equippedBadge: ReturnType<typeof formatBadge> | null;
}

export function buildSeasonRankings(
  rows: DailyGameScoreRow[],
): SeasonRankingEntry[] {
  return buildSeasonRankingRows(rows).map((entry) => ({
    ...entry,
    equippedBadge: null,
  }));
}

function seasonDto(season: GameSeasonRow, now = new Date()) {
  const today = zonedDateKey(now, APP_TIMEZONE);
  const current = new Date(`${today}T00:00:00Z`).getTime();
  const end = new Date(`${season.end_date}T00:00:00Z`).getTime();
  return {
    key: season.season_key,
    label: `${seasonLabel(season.season_key)} Sezonu`,
    startDate: season.start_date,
    endDate: season.end_date,
    status: season.status,
    daysRemaining: Math.max(0, Math.round((end - current) / 86_400_000)),
  };
}

function award(
  userId: number,
  season: GameSeasonRow,
  badgeCode: GameBadgeCode,
  source: "podium" | "achievement",
  awardKey: string,
  rank?: number,
): boolean {
  const badgeId = gameSeasonRepo.awardBadge({
    userId,
    seasonId: season.id,
    badgeCode,
    source,
    rank,
    awardKey,
  });
  if (badgeId === null) return false;
  const badge = getBadgeDefinition(badgeCode);
  notificationService.createAutomated({
    title: `Yeni rozet kazandın ${badge.emoji}`,
    message: `${seasonLabel(season.season_key)} sezonunda “${badge.name}” rozetini koleksiyonuna ekledin!`,
    type: "result",
    targetUserId: userId,
    automationKey: `badge:${awardKey}`,
  });
  return true;
}

function finalizeSeason(season: GameSeasonRow): void {
  const rankings = buildSeasonRankings(gameSeasonRepo.getScores(season.id));
  const podiumCodes: GameBadgeCode[] = [
    "golden_doner",
    "silver_tray",
    "bronze_ayran",
  ];
  rankings.slice(0, 3).forEach((entry, index) => {
    award(
      entry.userId,
      season,
      podiumCodes[index],
      "podium",
      `season:${season.season_key}:podium:${index + 1}`,
      index + 1,
    );
  });
  gameSeasonRepo.closeSeason(season.id);

  if (season.announced_at === null && rankings.length > 0) {
    const podium = rankings
      .slice(0, 3)
      .map((entry) => `${entry.rank}. ${entry.username}`)
      .join(" · ");
    notificationService.createAutomated({
      title: `${seasonLabel(season.season_key)} sezonu tamamlandı 🏆`,
      message: `Sezon podyumu: ${podium}`,
      type: "result",
      targetUserId: null,
      automationKey: `season:${season.season_key}:announcement`,
    });
    gameSeasonRepo.markAnnounced(season.id);
  }
}

export const gameSeasonService = {
  ensureCurrent(now = new Date()): GameSeasonRow {
    const bounds = getSeasonBounds(now, APP_TIMEZONE);
    const current = gameSeasonRepo.ensureSeason(bounds);
    for (const season of gameSeasonRepo.getOpenBefore(bounds.key)) {
      finalizeSeason(season);
    }
    return current;
  },

  getSeason(requestedKey: unknown, now = new Date()): GameSeasonRow {
    const current = this.ensureCurrent(now);
    if (requestedKey === undefined || requestedKey === null || requestedKey === "") {
      return current;
    }
    const key = String(requestedKey);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(key)) {
      throw { status: 400, message: "Geçersiz sezon" };
    }
    const season = gameSeasonRepo.findByKey(key);
    if (!season) throw { status: 404, message: "Sezon bulunamadı" };
    return season;
  },

  list(now = new Date()) {
    this.ensureCurrent(now);
    return gameSeasonRepo.list().map((season) => seasonDto(season, now));
  },

  getRankings(season: GameSeasonRow): SeasonRankingEntry[] {
    return buildSeasonRankings(gameSeasonRepo.getScores(season.id)).map((entry) => {
      const badge = gameSeasonRepo.getEquippedBadge(entry.userId);
      return {
        ...entry,
        equippedBadge: badge ? formatBadge(badge) : null,
      };
    });
  },

  getUserStats(userId: number, season: GameSeasonRow, now = new Date()) {
    const rows = gameSeasonRepo
      .getScores(season.id)
      .filter((row) => row.user_id === userId);
    const today = zonedDateKey(now, APP_TIMEZONE);
    const todayRows = rows.filter((row) => row.score_date === today);
    const rankings = this.getRankings(season);
    const entry = rankings.find((item) => item.userId === userId);
    const todayBestScores: Record<GameId, number> = {
      hunger: 0,
      memory: 0,
      tower: 0,
    };
    todayRows.forEach((row) => {
      todayBestScores[row.game_id] = row.best_league_score;
    });
    return {
      overallRank: entry?.rank ?? null,
      hasPlayedToday: todayRows.length > 0,
      seasonScore: entry?.totalScore ?? 0,
      todayScore: todayRows.reduce((sum, row) => sum + row.best_league_score, 0),
      activeDays: new Set(rows.map((row) => row.score_date)).size,
      currentStreak: calculateStreak(
        rows.map((row) => row.score_date),
        today,
      ),
      todayBestScores,
    };
  },

  evaluateAchievements(userId: number, season: GameSeasonRow, now = new Date()) {
    const rows = gameSeasonRepo
      .getScores(season.id)
      .filter((row) => row.user_id === userId);
    const today = zonedDateKey(now, APP_TIMEZONE);
    const todayRows = rows.filter((row) => row.score_date === today);
    const awarded: string[] = [];
    if (new Set(todayRows.map((row) => row.game_id)).size === GAME_IDS.length) {
      if (
        award(
          userId,
          season,
          "triple_menu",
          "achievement",
          `season:${season.season_key}:user:${userId}:triple-menu`,
        )
      ) awarded.push("triple_menu");
    }
    if (todayRows.reduce((sum, row) => sum + row.best_league_score, 0) >= 300) {
      if (
        award(
          userId,
          season,
          "perfect_service",
          "achievement",
          `season:${season.season_key}:user:${userId}:perfect-service`,
        )
      ) awarded.push("perfect_service");
    }
    if (calculateStreak(rows.map((row) => row.score_date), today) >= 7) {
      if (
        award(
          userId,
          season,
          "flaming_streak",
          "achievement",
          `season:${season.season_key}:user:${userId}:flaming-streak`,
        )
      ) awarded.push("flaming_streak");
    }
    return awarded;
  },

  toDto: seasonDto,
};
