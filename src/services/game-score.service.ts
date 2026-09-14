import { APP_TIMEZONE } from "../config/env.js";
import {
  gameScoreRepo,
  type BoostId,
  type GameId,
} from "../repositories/game-score.repo.js";
import { gameSeasonRepo } from "../repositories/game-season.repo.js";
import { zonedDateKey } from "../utils/notificationSchedule.js";
import { formatBadge, getBadgeDefinition } from "../utils/gameBadges.js";
import { publish } from "../realtime/sseHub.js";
import { gameSeasonService } from "./game-season.service.js";
import { gameRewardService } from "./game-reward.service.js";
import { BOOST_IDS, GAME_IDS, calculateLeagueScore } from "../utils/gameRules.js";

const BASE_MAX_SCORE: Record<GameId, number> = {
  hunger: 100,
  memory: 100,
  tower: 180,
  courier: 100,
  packing: 100,
  detective: 100,
};
const RAW_MAX_SCORE: Record<GameId, Record<BoostId, number>> = {
  hunger: { focus: 120, doner: 100, ayran: 100 },
  memory: { focus: 120, doner: 100, ayran: 100 },
  tower: { focus: 216, doner: 180, ayran: 180 },
  courier: { focus: 120, doner: 100, ayran: 100 },
  packing: { focus: 120, doner: 100, ayran: 100 },
  detective: { focus: 120, doner: 100, ayran: 100 },
};

function buildGameRanking(
  seasonId: number,
  gameId: GameId,
) {
  const rows = gameSeasonRepo
    .getScores(seasonId)
    .filter((row) => row.game_id === gameId);
  const users = new Map<
    number,
    {
      username: string;
      score: number;
      rawScore: number;
      boostId: BoostId;
      attempts: number;
      dates: Set<string>;
      lastScoreAt: string;
    }
  >();
  rows.forEach((row) => {
    const current = users.get(row.user_id) ?? {
      username: row.username,
      score: 0,
      rawScore: 0,
      boostId: row.boost_id,
      attempts: 0,
      dates: new Set<string>(),
      lastScoreAt: row.achieved_at,
    };
    current.score += row.best_league_score;
    current.attempts += row.attempts;
    current.dates.add(row.score_date);
    if (row.best_raw_score > current.rawScore) {
      current.rawScore = row.best_raw_score;
      current.boostId = row.boost_id;
    }
    if (row.achieved_at > current.lastScoreAt) current.lastScoreAt = row.achieved_at;
    users.set(row.user_id, current);
  });
  return Array.from(users.entries())
    .map(([userId, entry]) => ({
      userId,
      rank: 0,
      username: entry.username,
      score: entry.score,
      rawScore: entry.rawScore,
      boostId: entry.boostId,
      attempts: entry.attempts,
      activeDays: entry.dates.size,
      lastScoreAt: entry.lastScoreAt,
    }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.activeDays - a.activeDays ||
        a.lastScoreAt.localeCompare(b.lastScoreAt) ||
        a.username.localeCompare(b.username, "tr"),
    )
    .map((entry, index) => {
      const badge = gameSeasonRepo.getEquippedBadge(entry.userId);
      return {
        ...entry,
        rank: index + 1,
        equippedBadge: badge ? formatBadge(badge) : null,
      };
    });
}

function buildLeaderboard(userId: number, requestedSeason?: unknown) {
  const season = gameSeasonService.getSeason(requestedSeason);
  const overall = gameSeasonService.getRankings(season).map((entry) => ({
    rank: entry.rank,
    username: entry.username,
    totalScore: entry.totalScore,
    gamesCompleted: entry.playedGameDays,
    activeDays: entry.activeDays,
    bestScores: entry.bestScores,
    equippedBadge: entry.equippedBadge,
  }));
  const games = {
    hunger: buildGameRanking(season.id, "hunger"),
    memory: buildGameRanking(season.id, "memory"),
    tower: buildGameRanking(season.id, "tower"),
    courier: buildGameRanking(season.id, "courier"),
    packing: buildGameRanking(season.id, "packing"),
    detective: buildGameRanking(season.id, "detective"),
  };
  const stats = gameSeasonService.getUserStats(userId, season);
  return {
    season: gameSeasonService.toDto(season),
    overall,
    games,
    currentUser: {
      ...stats,
      gameRanks: {
        hunger: games.hunger.find((entry) => entry.userId === userId)?.rank ?? null,
        memory: games.memory.find((entry) => entry.userId === userId)?.rank ?? null,
        tower: games.tower.find((entry) => entry.userId === userId)?.rank ?? null,
        courier: games.courier.find((entry) => entry.userId === userId)?.rank ?? null,
        packing: games.packing.find((entry) => entry.userId === userId)?.rank ?? null,
        detective: games.detective.find((entry) => entry.userId === userId)?.rank ?? null,
      },
    },
  };
}

export const gameScoreService = {
  getLeaderboard(userId: number, requestedSeason?: unknown) {
    return buildLeaderboard(userId, requestedSeason);
  },

  submitScore(
    userId: number,
    input: { gameId?: unknown; boostId?: unknown; rawScore?: unknown },
  ) {
    const { gameId, boostId, rawScore } = input;
    if (!GAME_IDS.includes(gameId as GameId)) {
      throw { status: 400, message: "Geçersiz oyun" };
    }
    if (!BOOST_IDS.includes(boostId as BoostId)) {
      throw { status: 400, message: "Geçersiz güçlendirme" };
    }
    if (!Number.isInteger(rawScore) || Number(rawScore) < 0) {
      throw { status: 400, message: "Skor negatif olmayan tam sayı olmalı" };
    }

    const validGameId = gameId as GameId;
    const validBoostId = boostId as BoostId;
    const validRawScore = Number(rawScore);
    if (validRawScore > RAW_MAX_SCORE[validGameId][validBoostId]) {
      throw { status: 400, message: "Skor oyun sınırını aşıyor" };
    }

    const leagueScore = calculateLeagueScore(
      validGameId,
      validBoostId,
      validRawScore,
      BASE_MAX_SCORE[validGameId],
    );
    const season = gameSeasonService.ensureCurrent();
    const scoreDate = zonedDateKey(new Date(), APP_TIMEZONE);
    const daily = gameSeasonRepo.recordDailyAttempt({
      userId,
      seasonId: season.id,
      scoreDate,
      gameId: validGameId,
      boostId: validBoostId,
      rawScore: validRawScore,
      leagueScore,
    });
    const allTime = gameScoreRepo.recordAttempt(
      userId,
      validGameId,
      validBoostId,
      validRawScore,
      leagueScore,
    );
    const newBadgeCodes = gameSeasonService.evaluateAchievements(userId, season);
    gameRewardService.notifyIfReady(userId);
    const leaderboard = buildLeaderboard(userId, season.season_key);

    if (daily.isDailyBest) {
      publish("gameScoreUpdated", {
        gameId: validGameId,
        seasonKey: season.season_key,
      });
    }

    return {
      rawScore: validRawScore,
      leagueScore,
      isDailyBest: daily.isDailyBest,
      dailyBest: daily.row.best_league_score,
      dailyTotal: leaderboard.currentUser.todayScore,
      seasonScore: leaderboard.currentUser.seasonScore,
      currentStreak: leaderboard.currentUser.currentStreak,
      isPersonalBest: allTime.isPersonalBest,
      personalBest: allTime.score.best_league_score,
      overallRank: leaderboard.currentUser.overallRank,
      gameRank: leaderboard.currentUser.gameRanks[validGameId],
      topFive: leaderboard.games[validGameId].slice(0, 5),
      newBadges: newBadgeCodes.map((code) => ({ code, ...getBadgeDefinition(code) })),
      rewardStatus: gameRewardService.getStatus(userId),
    };
  },
};
