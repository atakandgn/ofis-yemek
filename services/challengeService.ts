import { API_BASE_URL } from "../constants";
import type { ChallengeGameId, ChallengeListResponse, GameChallenge } from "../types";

const endpoint = `${API_BASE_URL}/challenges`;

async function request<T>(token: string, path = "", init?: RequestInit): Promise<T> {
  const response = await fetch(`${endpoint}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error ?? "Meydan okuma isteği başarısız oldu");
  }
  return data as T;
}

function post<T>(token: string, path: string, body?: unknown): Promise<T> {
  return request<T>(token, path, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export const challengeService = {
  list(token: string): Promise<ChallengeListResponse> {
    return request(token);
  },
  create(token: string, opponentId: number, gameId: ChallengeGameId): Promise<GameChallenge> {
    return post(token, "", { opponentId, gameId });
  },
  accept(token: string, id: number): Promise<GameChallenge> {
    return post(token, `/${id}/accept`);
  },
  decline(token: string, id: number): Promise<GameChallenge> {
    return post(token, `/${id}/decline`);
  },
  cancel(token: string, id: number): Promise<GameChallenge> {
    return post(token, `/${id}/cancel`);
  },
  ready(token: string, id: number): Promise<GameChallenge> {
    return post(token, `/${id}/ready`);
  },
  submitScore(token: string, id: number, score: number): Promise<GameChallenge> {
    return post(token, `/${id}/score`, { score });
  },
};
