import assert from "node:assert/strict";
import {
  REWARD_TICKET_COUNT,
  buildRewardProgress,
  getRewardState,
  rewardReadyNotificationKey,
  rewardForTicket,
} from "./gameRewardRules.js";
import { nextZonedDayStart } from "./notificationSchedule.js";

const outcomes = Array.from(
  { length: REWARD_TICKET_COUNT },
  (_, ticket) => rewardForTicket(ticket),
);

assert.equal(outcomes.filter((value) => value === 50).length, 1);
assert.equal(outcomes.filter((value) => value === 10).length, 10);
assert.equal(outcomes.filter((value) => value === 0).length, 99_989);
assert.equal((outcomes as number[]).filter((value) => value === 100).length, 0);
assert.throws(() => rewardForTicket(-1));
assert.throws(() => rewardForTicket(REWARD_TICKET_COUNT));

assert.equal(buildRewardProgress({ hunger: 90, memory: 90, tower: 90 }).eligible, true);
assert.equal(buildRewardProgress({ hunger: 100, memory: 89, tower: 100 }).eligible, false);
assert.equal(buildRewardProgress({ hunger: 100, memory: 100 }).completedGames, 2);
assert.equal(
  buildRewardProgress({ hunger: 20, memory: 90, courier: 95, detective: 100 }).eligible,
  true,
  "Altı oyundan herhangi üçü hedefe ulaştığında çark açılmalı",
);
assert.equal(
  buildRewardProgress({ hunger: 90, memory: 90, tower: 90, courier: 90 }).completedGames,
  4,
);
assert.equal(buildRewardProgress({}).requiredGames, 3);
assert.deepEqual(buildRewardProgress({ hunger: 91, memory: 88, tower: 95 }).todayScores, {
  hunger: 91,
  memory: 88,
  tower: 95,
  courier: 0,
  packing: 0,
  detective: 0,
});
assert.equal(getRewardState(false, false), "locked");
assert.equal(getRewardState(true, false), "ready");
assert.equal(getRewardState(true, true), "spun");
assert.equal(
  rewardReadyNotificationKey(42, "2026-09-03"),
  rewardReadyNotificationKey(42, "2026-09-03"),
);
assert.notEqual(
  rewardReadyNotificationKey(42, "2026-09-03"),
  rewardReadyNotificationKey(42, "2026-09-04"),
);
assert.equal(
  nextZonedDayStart(new Date("2026-09-03T20:30:00Z"), "Europe/Istanbul"),
  "2026-09-03T21:00:00.000Z",
);

console.log("✅ Ödül çarkı olasılık testleri geçti");
