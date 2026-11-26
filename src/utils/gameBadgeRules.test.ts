import assert from "node:assert/strict";
import { ACHIEVEMENT_RULES, achievementProgress, type BadgeMetrics } from "./gameBadgeRules.js";
import { BADGE_DEFINITIONS } from "./gameBadges.js";
import {
  ENGAGEMENT_BADGE_RULES,
  engagementBadgeProgress,
  type EngagementBadgeMetrics,
} from "./engagementBadgeRules.js";

const metrics: BadgeMetrics = {
  todayScores: { hunger: 100, memory: 92, tower: 80, courier: 100, packing: 75, detective: 100 },
  todayGames: 3,
  todayTotal: 272,
  seasonScore: 1_600,
  activeDays: 11,
  currentStreak: 7,
  attempts: 28,
  boostScores: { focus: 95, doner: 91, ayran: 70 },
};

const progress = new Map(achievementProgress(metrics).map((item) => [item.code, item]));

assert.equal(Object.keys(BADGE_DEFINITIONS).length, 47, "Rozet kataloğu eksik olmamalı");
assert.equal(ACHIEVEMENT_RULES.length, 24, "Tüm başarım rozetlerinin kuralı olmalı");
assert.equal(progress.get("triple_menu")?.complete, true);
assert.equal(progress.get("perfect_service")?.complete, false);
assert.equal(progress.get("hunger_hero")?.complete, true);
assert.equal(progress.get("tower_architect")?.current, 80);
assert.equal(progress.get("courier_master")?.complete, true);
assert.equal(progress.get("packing_professional")?.current, 75);
assert.equal(progress.get("flavor_detective")?.complete, true);
assert.equal(progress.get("flaming_streak")?.complete, true);
assert.equal(progress.get("unstoppable_streak")?.complete, false);
assert.equal(progress.get("score_hunter")?.complete, true);
assert.equal(progress.get("score_legend")?.complete, false);
assert.equal(progress.get("ayran_power")?.complete, false);

for (const rule of ACHIEVEMENT_RULES) {
  assert.ok(BADGE_DEFINITIONS[rule.code], `${rule.code} için rozet tanımı bulunmalı`);
}

const engagementMetrics: EngagementBadgeMetrics = {
  totalOrders: 16,
  maxItemsInOrder: 4,
  distinctMenuItems: 7,
  paidOrders: 5,
  couponOrders: 1,
  favoriteOrders: 2,
  ordersWithNotes: 1,
  votesCast: 6,
  hasSuggestedRestaurant: 1,
};
const engagement = new Map(
  engagementBadgeProgress(engagementMetrics).map((item) => [item.code, item]),
);

assert.equal(ENGAGEMENT_BADGE_RULES.length, 17);
assert.equal(engagement.get("first_order")?.complete, true);
assert.equal(engagement.get("order_veteran")?.complete, true);
assert.equal(engagement.get("order_legend")?.complete, false);
assert.equal(engagement.get("hearty_order")?.complete, true);
assert.equal(engagement.get("feast_master")?.complete, false);
assert.equal(engagement.get("payment_hero")?.complete, true);
assert.equal(engagement.get("democracy_regular")?.complete, true);
assert.equal(engagement.get("ballot_legend")?.complete, false);
assert.equal(engagement.get("suggestion_pioneer")?.complete, true);

for (const rule of ENGAGEMENT_BADGE_RULES) {
  assert.ok(BADGE_DEFINITIONS[rule.code], `${rule.code} için rozet tanımı bulunmalı`);
}

console.log("✅ Rozet kataloğu ve ilerleme kuralları başarılı");
