import type { DailyGameScoreRow } from "../repositories/game-season.repo.js";
import type { GameId } from "../repositories/game-score.repo.js";
import { getZonedDateParts } from "./notificationSchedule.js";
import {
  DAILY_COUNTED_GAME_LIMIT,
  GAME_IDS,
  emptyGameScores,
} from "./gameRules.js";

export interface SeasonRankingEntryBase {
  userId: number;
  rank: number;
  username: string;
  totalScore: number;
  activeDays: number;
  playedGameDays: number;
  bestScores: Record<GameId, number>;
  lastScoreAt: string;
}

export function getSeasonBounds(date: Date, timeZone: string) {
  const parts = getZonedDateParts(date, timeZone);
  const key = `${parts.year}-${String(parts.month).padStart(2, "0")}`;
  const lastDay = new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
  return {
    key,
    startDate: `${key}-01`,
    endDate: `${key}-${String(lastDay).padStart(2, "0")}`,
  };
}

function addDays(key: string, amount: number): string {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount))
    .toISOString()
    .slice(0, 10);
}

export function calculateStreak(scoreDates: string[], today: string): number {
  const dates = new Set(scoreDates);
  let cursor = dates.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (dates.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function selectCountedDailyRows(
  rows: DailyGameScoreRow[],
): DailyGameScoreRow[] {
  const groupedRows = new Map<string, DailyGameScoreRow[]>();
  for (const row of rows) {
    const key = `${row.user_id}:${row.score_date}`;
    const dailyRows = groupedRows.get(key) ?? [];
    dailyRows.push(row);
    groupedRows.set(key, dailyRows);
  }

  return Array.from(groupedRows.values()).flatMap((dailyRows) =>
    [...dailyRows]
      .sort(
        (a, b) =>
          b.best_league_score - a.best_league_score ||
          GAME_IDS.indexOf(a.game_id) - GAME_IDS.indexOf(b.game_id),
      )
      .slice(0, DAILY_COUNTED_GAME_LIMIT),
  );
}

export function buildSeasonRankingRows(
  rows: DailyGameScoreRow[],
): SeasonRankingEntryBase[] {
  const countedRows = selectCountedDailyRows(rows);
  const users = new Map<
    number,
    {
      username: string;
      totalScore: number;
      dates: Set<string>;
      playedGameDays: number;
      bestScores: Record<GameId, number>;
      lastScoreAt: string;
    }
  >();

  for (const row of countedRows) {
    const current = users.get(row.user_id) ?? {
      username: row.username,
      totalScore: 0,
      dates: new Set<string>(),
      playedGameDays: 0,
      bestScores: emptyGameScores(),
      lastScoreAt: row.achieved_at,
    };
    current.totalScore += row.best_league_score;
    current.dates.add(row.score_date);
    current.playedGameDays += 1;
    current.bestScores[row.game_id] += row.best_league_score;
    if (row.achieved_at > current.lastScoreAt) current.lastScoreAt = row.achieved_at;
    users.set(row.user_id, current);
  }

  return Array.from(users.entries())
    .map(([userId, entry]) => ({
      userId,
      rank: 0,
      username: entry.username,
      totalScore: entry.totalScore,
      activeDays: entry.dates.size,
      playedGameDays: entry.playedGameDays,
      bestScores: entry.bestScores,
      lastScoreAt: entry.lastScoreAt,
    }))
    .sort(
      (a, b) =>
        b.totalScore - a.totalScore ||
        b.activeDays - a.activeDays ||
        b.playedGameDays - a.playedGameDays ||
        a.lastScoreAt.localeCompare(b.lastScoreAt) ||
        a.username.localeCompare(b.username, "tr"),
    )
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}
