import {
  gameScoreRepo,
  type BoostId,
  type GameId,
  type GameScoreRow,
} from "../repositories/game-score.repo.js";
import { publish } from "../realtime/sseHub.js";

const GAME_IDS: GameId[] = ["hunger", "memory", "tower"];
const BOOST_IDS: BoostId[] = ["focus", "doner", "ayran"];
const BASE_MAX_SCORE: Record<GameId, number> = {
  hunger: 100,
  memory: 100,
  tower: 180,
};
const RAW_MAX_SCORE: Record<GameId, Record<BoostId, number>> = {
  hunger: { focus: 120, doner: 100, ayran: 100 },
  memory: { focus: 120, doner: 100, ayran: 100 },
  tower: { focus: 216, doner: 180, ayran: 180 },
};

export interface GameLeaderboardEntry {
  rank: number;
  username: string;
  score: number;
  rawScore: number;
  boostId: BoostId;
  attempts: number;
}

export interface OverallGameLeaderboardEntry {
  rank: number;
  username: string;
  totalScore: number;
  gamesCompleted: number;
  bestScores: Record<GameId, number>;
}

interface GameLeaderboardResponse {
  overall: OverallGameLeaderboardEntry[];
  games: Record<GameId, GameLeaderboardEntry[]>;
  currentUser: {
    overallRank: number | null;
    gameRanks: Record<GameId, number | null>;
  };
}

function assignGameRanks(rows: GameScoreRow[], gameId: GameId): GameLeaderboardEntry[] {
  const sorted = rows
    .filter((row) => row.game_id === gameId)
    .sort(
      (a, b) =>
        b.best_league_score - a.best_league_score ||
        a.username.localeCompare(b.username, "tr"),
    );
  let rank = 0;
  let previousScore: number | null = null;
  return sorted.map((row, index) => {
    if (previousScore !== row.best_league_score) rank = index + 1;
    previousScore = row.best_league_score;
    return {
      rank,
      username: row.username,
      score: row.best_league_score,
      rawScore: row.best_raw_score,
      boostId: row.boost_id,
      attempts: row.attempts,
    };
  });
}

function buildLeaderboard(userId: number): GameLeaderboardResponse {
  const rows = gameScoreRepo.getAllApproved();
  const users = new Map<
    number,
    { username: string; bestScores: Record<GameId, number> }
  >();

  for (const row of rows) {
    const current = users.get(row.user_id) ?? {
      username: row.username,
      bestScores: { hunger: 0, memory: 0, tower: 0 },
    };
    current.bestScores[row.game_id] = row.best_league_score;
    users.set(row.user_id, current);
  }

  const sortedOverall = Array.from(users.entries())
    .map(([id, user]) => ({
      id,
      username: user.username,
      bestScores: user.bestScores,
      totalScore: GAME_IDS.reduce(
        (total, gameId) => total + user.bestScores[gameId],
        0,
      ),
      gamesCompleted: rows.filter((row) => row.user_id === id).length,
    }))
    .sort(
      (a, b) =>
        b.totalScore - a.totalScore ||
        b.gamesCompleted - a.gamesCompleted ||
        a.username.localeCompare(b.username, "tr"),
    );

  let overallRank = 0;
  let previousOverallKey = "";
  const overall = sortedOverall.map((entry, index) => {
    const key = `${entry.totalScore}:${entry.gamesCompleted}`;
    if (key !== previousOverallKey) overallRank = index + 1;
    previousOverallKey = key;
    return {
      rank: overallRank,
      username: entry.username,
      totalScore: entry.totalScore,
      gamesCompleted: entry.gamesCompleted,
      bestScores: entry.bestScores,
    };
  });

  const games = {
    hunger: assignGameRanks(rows, "hunger"),
    memory: assignGameRanks(rows, "memory"),
    tower: assignGameRanks(rows, "tower"),
  };
  const currentUsername = rows.find((row) => row.user_id === userId)?.username;

  return {
    overall,
    games,
    currentUser: {
      overallRank:
        overall.find((entry) => entry.username === currentUsername)?.rank ?? null,
      gameRanks: {
        hunger:
          games.hunger.find((entry) => entry.username === currentUsername)?.rank ??
          null,
        memory:
          games.memory.find((entry) => entry.username === currentUsername)?.rank ??
          null,
        tower:
          games.tower.find((entry) => entry.username === currentUsername)?.rank ??
          null,
      },
    },
  };
}

export const gameScoreService = {
  getLeaderboard(userId: number): GameLeaderboardResponse {
    return buildLeaderboard(userId);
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

    const leagueScore = Math.min(
      100,
      Math.round((validRawScore / BASE_MAX_SCORE[validGameId]) * 100),
    );
    const recorded = gameScoreRepo.recordAttempt(
      userId,
      validGameId,
      validBoostId,
      validRawScore,
      leagueScore,
    );
    const leaderboard = buildLeaderboard(userId);

    if (recorded.isPersonalBest) {
      publish("gameScoreUpdated", { gameId: validGameId });
    }

    return {
      rawScore: validRawScore,
      leagueScore,
      isPersonalBest: recorded.isPersonalBest,
      personalBest: recorded.score.best_league_score,
      overallRank: leaderboard.currentUser.overallRank,
      gameRank: leaderboard.currentUser.gameRanks[validGameId],
      topFive: leaderboard.games[validGameId].slice(0, 5),
    };
  },
};
