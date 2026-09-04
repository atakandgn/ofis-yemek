export const REWARD_TICKET_COUNT = 100_000;
export const REWARD_REQUIRED_SCORE = 90;
export const REWARD_GAME_IDS = ["hunger", "memory", "tower"] as const;
export type RewardGameId = (typeof REWARD_GAME_IDS)[number];
export type RewardState = "locked" | "ready" | "spun";

export function getRewardState(eligible: boolean, spun: boolean): RewardState {
  return spun ? "spun" : eligible ? "ready" : "locked";
}

export function rewardReadyNotificationKey(userId: number, scoreDate: string) {
  return `reward-wheel:${scoreDate}:user:${userId}`;
}

export function buildRewardProgress(
  scores: Partial<Record<RewardGameId, number>>,
) {
  const todayScores = {
    hunger: scores.hunger ?? 0,
    memory: scores.memory ?? 0,
    tower: scores.tower ?? 0,
  };
  const progress = {
    hunger: {
      score: todayScores.hunger,
      target: REWARD_REQUIRED_SCORE,
      complete: todayScores.hunger >= REWARD_REQUIRED_SCORE,
    },
    memory: {
      score: todayScores.memory,
      target: REWARD_REQUIRED_SCORE,
      complete: todayScores.memory >= REWARD_REQUIRED_SCORE,
    },
    tower: {
      score: todayScores.tower,
      target: REWARD_REQUIRED_SCORE,
      complete: todayScores.tower >= REWARD_REQUIRED_SCORE,
    },
  };
  const completedGames = REWARD_GAME_IDS.filter(
    (gameId) => progress[gameId].complete,
  ).length;
  return {
    requiredScore: REWARD_REQUIRED_SCORE,
    todayScores,
    progress,
    completedGames,
    eligible: completedGames === REWARD_GAME_IDS.length,
  };
}

export function rewardForTicket(ticket: number): 0 | 10 | 50 {
  if (!Number.isInteger(ticket) || ticket < 0 || ticket >= REWARD_TICKET_COUNT) {
    throw new Error("Geçersiz çark bileti");
  }
  if (ticket === 0) return 50; // 1 / 100.000 = %0,001
  if (ticket <= 10) return 10; // 10 / 100.000 = %0,01
  return 0;
}
