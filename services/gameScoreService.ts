import { API_BASE_URL } from "../constants";
import type {
  BossBoostId,
  GameLeaderboardResponse,
  GameScoreSubmissionResponse,
  MiniGameId,
  GameSeasonSummary,
  GameBadge,
  EquippedBadge,
  GameRewardStatus,
  GameRewardSpinResponse,
} from "../types";

const authHeaders = (): Record<string, string> => {
  const token = localStorage.getItem("token");
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string; message?: string };
    return body.error ?? body.message ?? "Oyun skoru kaydedilemedi";
  } catch {
    return "Oyun skoru kaydedilemedi";
  }
}

export const gameScoreService = {
  async submit(
    gameId: MiniGameId,
    boostId: BossBoostId,
    rawScore: number,
  ): Promise<GameScoreSubmissionResponse> {
    const response = await fetch(`${API_BASE_URL}/games/scores`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ gameId, boostId, rawScore }),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },

  async getLeaderboard(season?: string): Promise<GameLeaderboardResponse> {
    const query = season ? `?season=${encodeURIComponent(season)}` : "";
    const response = await fetch(`${API_BASE_URL}/games/leaderboard${query}`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },

  async getSeasons(): Promise<GameSeasonSummary[]> {
    const response = await fetch(`${API_BASE_URL}/games/seasons`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },

  async getBadges(): Promise<{ badges: GameBadge[]; equippedBadge: EquippedBadge | null }> {
    const response = await fetch(`${API_BASE_URL}/games/badges/me`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },

  async equipBadge(badgeId: number | null): Promise<{ equippedBadge: EquippedBadge | null }> {
    const response = await fetch(`${API_BASE_URL}/games/badges/equipped`, {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ badgeId }),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },

  async getRewards(): Promise<GameRewardStatus> {
    const response = await fetch(`${API_BASE_URL}/games/rewards/me`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },

  async spinReward(): Promise<GameRewardSpinResponse> {
    const response = await fetch(`${API_BASE_URL}/games/rewards/spin`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },

  async awakenReward(): Promise<GameRewardStatus> {
    const response = await fetch(`${API_BASE_URL}/games/rewards/awaken`, {
      method: "POST",
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },
};
