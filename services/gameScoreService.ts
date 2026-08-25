import { API_BASE_URL } from "../constants";
import type {
  BossBoostId,
  GameLeaderboardResponse,
  GameScoreSubmissionResponse,
  MiniGameId,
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

  async getLeaderboard(): Promise<GameLeaderboardResponse> {
    const response = await fetch(`${API_BASE_URL}/games/leaderboard`, {
      headers: authHeaders(),
    });
    if (!response.ok) throw new Error(await errorMessage(response));
    return response.json();
  },
};
