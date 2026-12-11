import { API_BASE_URL } from "../constants";
import type { HaliSahaInviteView } from "../src/realtime/halisaha/protocol";

/** Halı Saha REST uçları: davetleri listele / reddet. Lobi ve maç trafiği Socket.IO üzerinden akar. */
const endpoint = `${API_BASE_URL}/halisaha`;

export interface HaliSahaState {
  invites: HaliSahaInviteView[];
  /** Kullanıcı hâlâ bir lobinin üyesiyse (ör. sayfa yenilendi) o lobinin kodu. */
  lobbyCode: string | null;
}

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${endpoint}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Halı Saha isteği başarısız oldu");
  return data as T;
}

export const haliSahaService = {
  state(token: string): Promise<HaliSahaState> {
    return request(token, "/state");
  },
  decline(token: string, inviteId: number): Promise<{ ok: true }> {
    return request(token, `/invites/${inviteId}/decline`, { method: "POST" });
  },
};
