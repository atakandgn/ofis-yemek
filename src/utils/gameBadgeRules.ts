import type { DailyGameScoreRow } from "../repositories/game-season.repo.js";
import type { BoostId, GameId } from "../repositories/game-score.repo.js";
import type { GameBadgeCode } from "./gameBadges.js";
import { BOOST_IDS, GAME_IDS, emptyGameScores } from "./gameRules.js";
import { selectCountedDailyRows } from "./gameSeasonRules.js";

export interface BadgeMetrics {
  todayScores: Record<GameId, number>;
  todayGames: number;
  todayTotal: number;
  seasonScore: number;
  activeDays: number;
  currentStreak: number;
  attempts: number;
  boostScores: Record<BoostId, number>;
}

export const ACHIEVEMENT_RULES: ReadonlyArray<{
  code: GameBadgeCode;
  target: number;
  progress: (metrics: BadgeMetrics) => number;
}> = [
  { code: "first_bite", target: 1, progress: (m) => m.todayGames },
  { code: "snack_break", target: 100, progress: (m) => m.todayTotal },
  { code: "full_plate", target: 200, progress: (m) => m.todayTotal },
  { code: "triple_menu", target: 3, progress: (m) => m.todayGames },
  { code: "perfect_service", target: 300, progress: (m) => m.todayTotal },
  { code: "hunger_hero", target: 100, progress: (m) => m.todayScores.hunger },
  { code: "memory_master", target: 100, progress: (m) => m.todayScores.memory },
  { code: "tower_architect", target: 100, progress: (m) => m.todayScores.tower },
  { code: "courier_master", target: 100, progress: (m) => m.todayScores.courier },
  { code: "packing_professional", target: 100, progress: (m) => m.todayScores.packing },
  { code: "flavor_detective", target: 100, progress: (m) => m.todayScores.detective },
  { code: "focus_master", target: 90, progress: (m) => m.boostScores.focus },
  { code: "doner_power", target: 90, progress: (m) => m.boostScores.doner },
  { code: "ayran_power", target: 90, progress: (m) => m.boostScores.ayran },
  { code: "persistent_player", target: 25, progress: (m) => m.attempts },
  { code: "three_day_flame", target: 3, progress: (m) => m.currentStreak },
  { code: "flaming_streak", target: 7, progress: (m) => m.currentStreak },
  { code: "unstoppable_streak", target: 14, progress: (m) => m.currentStreak },
  { code: "season_regular", target: 5, progress: (m) => m.activeDays },
  { code: "season_veteran", target: 10, progress: (m) => m.activeDays },
  { code: "season_legend", target: 20, progress: (m) => m.activeDays },
  { code: "score_rookie", target: 500, progress: (m) => m.seasonScore },
  { code: "score_hunter", target: 1500, progress: (m) => m.seasonScore },
  { code: "score_legend", target: 3000, progress: (m) => m.seasonScore },
];

export function buildBadgeMetrics(rows: DailyGameScoreRow[], today: string, currentStreak: number): BadgeMetrics {
  const todayRows = rows.filter((row) => row.score_date === today);
  const todayScores = emptyGameScores();
  const boostScores = Object.fromEntries(BOOST_IDS.map((id) => [id, 0])) as Record<BoostId, number>;
  const countedTodayRows = selectCountedDailyRows(todayRows);
  const countedSeasonRows = selectCountedDailyRows(rows);

  for (const row of todayRows) todayScores[row.game_id] = Math.max(todayScores[row.game_id], row.best_league_score);
  for (const row of rows) boostScores[row.boost_id] = Math.max(boostScores[row.boost_id], row.best_league_score);

  return {
    todayScores,
    todayGames: todayRows.length,
    todayTotal: countedTodayRows.reduce((sum, row) => sum + row.best_league_score, 0),
    seasonScore: countedSeasonRows.reduce((sum, row) => sum + row.best_league_score, 0),
    activeDays: new Set(rows.map((row) => row.score_date)).size,
    currentStreak,
    attempts: rows.reduce((sum, row) => sum + row.attempts, 0),
    boostScores,
  };
}

export function achievementProgress(metrics: BadgeMetrics) {
  return ACHIEVEMENT_RULES.map((rule) => {
    const current = Math.min(rule.target, rule.progress(metrics));
    return { code: rule.code, current, target: rule.target, complete: current >= rule.target };
  });
}
