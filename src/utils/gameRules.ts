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

export function calculateLeagueScore(gameId: GameId, boostId: BoostId, rawScore: number, baseMaxScore: number): number {
  // Courier progress alone must never unlock the 90-point delivery reward.
  // Its focus bonus raises both the raw ceiling and the normalization ceiling.
  const maximum = gameId === "courier" && boostId === "focus" ? baseMaxScore * 1.2 : baseMaxScore;
  return Math.min(100, Math.round((rawScore / maximum) * 100));
}

export function emptyGameScores(): Record<GameId, number> {
  return Object.fromEntries(GAME_IDS.map((gameId) => [gameId, 0])) as Record<
    GameId,
    number
  >;
}
