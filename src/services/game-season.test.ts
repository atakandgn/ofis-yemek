import assert from "node:assert/strict";
import type { DailyGameScoreRow } from "../repositories/game-season.repo.js";
import {
  buildSeasonRankingRows,
  calculateStreak,
  getSeasonBounds,
} from "../utils/gameSeasonRules.js";

function row(input: Partial<DailyGameScoreRow> & Pick<DailyGameScoreRow, "user_id" | "username" | "score_date" | "game_id" | "best_league_score" | "achieved_at">): DailyGameScoreRow {
  return {
    id: 1,
    season_id: 1,
    best_raw_score: input.best_league_score,
    boost_id: "focus",
    attempts: 1,
    last_played_at: input.achieved_at,
    ...input,
  };
}

const rankings = buildSeasonRankingRows([
  row({ user_id: 1, username: "Az gün", score_date: "2026-08-02", game_id: "hunger", best_league_score: 100, achieved_at: "2026-08-02 08:00:00" }),
  row({ user_id: 1, username: "Az gün", score_date: "2026-08-02", game_id: "memory", best_league_score: 100, achieved_at: "2026-08-02 08:01:00" }),
  row({ user_id: 2, username: "Aktif", score_date: "2026-08-01", game_id: "hunger", best_league_score: 100, achieved_at: "2026-08-01 08:00:00" }),
  row({ user_id: 2, username: "Aktif", score_date: "2026-08-02", game_id: "hunger", best_league_score: 100, achieved_at: "2026-08-02 09:00:00" }),
]);

assert.equal(rankings[0].username, "Aktif", "Eşit puanda aktif gün sayısı üstün olmalı");
assert.equal(rankings[0].totalScore, 200);
assert.equal(rankings[0].bestScores.hunger, 200);
assert.equal(calculateStreak(["2026-08-25", "2026-08-26", "2026-08-27"], "2026-08-27"), 3);
assert.equal(calculateStreak(["2026-08-25", "2026-08-26"], "2026-08-27"), 2, "Dün biten seri korunmalı");
assert.equal(calculateStreak(["2026-08-24"], "2026-08-27"), 0);

assert.deepEqual(
  getSeasonBounds(new Date("2026-08-31T20:59:59Z"), "Europe/Istanbul"),
  { key: "2026-08", startDate: "2026-08-01", endDate: "2026-08-31" },
);
assert.deepEqual(
  getSeasonBounds(new Date("2026-08-31T21:00:00Z"), "Europe/Istanbul"),
  { key: "2026-09", startDate: "2026-09-01", endDate: "2026-09-30" },
  "İstanbul gece yarısında yeni sezon başlamalı",
);

console.log("✅ Oyun sezonu sıralama ve seri testleri başarılı");
