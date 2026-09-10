import type { BoostId, GameId } from "../repositories/game-score.repo.js";

export const GAME_IDS: readonly GameId[] = [
  "hunger",
  "memory",
  "tower",
  "courier",
  "packing",
  "detective",
];

export const BOOST_IDS: readonly BoostId[] = ["focus", "doner", "ayran"];
export const DAILY_COUNTED_GAME_LIMIT = 3;

export function emptyGameScores(): Record<GameId, number> {
  return Object.fromEntries(GAME_IDS.map((gameId) => [gameId, 0])) as Record<
    GameId,
    number
  >;
}
