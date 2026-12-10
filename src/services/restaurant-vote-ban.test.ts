import assert from "node:assert/strict";
import {
  isAntepliogluName,
  normalizeRestaurantVoteName,
  ANTEPLIOGLU_BAN_REASON,
} from "../utils/restaurantVoteBan.js";
import { db, initializeDatabase } from "../db/index.js";

assert.equal(normalizeRestaurantVoteName("Antepli Oğlu"), "anteplioglu");
assert.equal(normalizeRestaurantVoteName("ANTEPLI-OGLU"), "anteplioglu");
assert.equal(isAntepliogluName("  antepli oğlu  "), true);
assert.equal(isAntepliogluName("BABACAN Ocakbaşı"), false);
assert.match(ANTEPLIOGLU_BAN_REASON, /BANLI/);

initializeDatabase();

const banned = db
  .prepare(
    "SELECT id, name, is_vote_banned, vote_ban_reason FROM restaurants WHERE is_vote_banned = 1",
  )
  .all() as Array<{
  id: number;
  name: string;
  is_vote_banned: number;
  vote_ban_reason: string | null;
}>;

assert.ok(banned.length >= 1);
assert.ok(banned.some((restaurant) => isAntepliogluName(restaurant.name)));
assert.ok(
  banned.every(
    (restaurant) =>
      restaurant.is_vote_banned === 1 &&
      Boolean(restaurant.vote_ban_reason),
  ),
);

const remainingBannedVotes = db
  .prepare(
    `SELECT COUNT(*) AS count
     FROM restaurant_votes rv
     LEFT JOIN restaurants r ON r.id = rv.restaurant_id
     WHERE r.is_vote_banned = 1
        OR (rv.restaurant_id IS NULL AND lower(trim(rv.custom_name)) LIKE '%antepli%')`,
  )
  .get() as { count: number };

assert.equal(remainingBannedVotes.count, 0);

console.log("✅ AntepliOğlu kara liste oy testi geçti");
