/**
 * Halı Saha gerçek zamanlı sunucusu (Socket.IO "/halisaha" namespace'i).
 *
 * - Kimlik: Kafa Topu soketiyle aynı JWT doğrulaması (onaylı ve profili tamam kullanıcı).
 * - Bir kullanıcı = bir oyuncu. Aynı kullanıcı yeni sekmeden bağlanırsa eski sekme devre dışı kalır.
 * - Fizik yalnızca burada çalışır (otoriter sunucu): istemciler sadece tuş girdisi gönderir.
 * - Tek global döngü: tüm maçlar sabit 60 tick/sn ilerler, durum saniyede 30 kez yayınlanır.
 * - Davetler Kafa Topu'daki gibi SSE ile (publishToUser) anında bildirilir; 2 dk sonra düşer.
 * - Karakter/kostüm seçimi (profil) veritabanında saklanır; bağlanınca okunur, hs:profile ile değişir.
 * - Maç içi ifadeler (hs:emote) sunucuda hız sınırına tabidir (spam yok).
 */
import type { Namespace, Server, Socket } from "socket.io";
import { haliSahaProfileRepo } from "../../repositories/halisaha-profile.repo.js";
import { userRepo } from "../../repositories/user.repo.js";
import { verifyToken } from "../../utils/jwt.js";
import { hasCompleteIdentity } from "../../utils/personName.js";
import { publishToUser } from "../sseHub.js";
import { BROADCAST_EVERY_TICKS, LOBBY, TICK_MS } from "./config.js";
import { DEFAULT_PROFILE, mergeProfile, type HaliSahaProfile } from "./cosmetics.js";
import { HaliSahaLobby, generateLobbyCode, normalizeLobbyCode } from "./lobby.js";
import type { HaliSahaInviteView, LobbyTeam } from "./protocol.js";

interface LobbyRuntime {
  lobby: HaliSahaLobby;
  lastChatBroadcastId: number;
}

interface InviteRecord {
  id: number;
  code: string;
  fromUserId: number;
  fromName: string;
  toUserId: number;
  createdAt: number;
  expiresAt: number;
}

const lobbies = new Map<string, LobbyRuntime>();
const userLobby = new Map<number, string>();
const userSockets = new Map<number, Socket>();
const invites = new Map<number, InviteRecord>();
const profiles = new Map<number, HaliSahaProfile>();
let inviteSeq = 0;
let nsp: Namespace | null = null;

const room = (code: string) => `hs:${code}`;

// ── Yardımcılar ──────────────────────────────────────────────────────────────

function loadProfile(userId: number): HaliSahaProfile {
  let profile = profiles.get(userId);
  if (!profile) {
    try {
      profile = haliSahaProfileRepo.get(userId);
    } catch (error) {
      console.error("Halı Saha profili okunamadı:", error);
      profile = { ...DEFAULT_PROFILE };
    }
    profiles.set(userId, profile);
  }
  return profile;
}

function respond(ack: unknown, result: { ok: boolean; error?: string; [key: string]: unknown }): void {
  if (typeof ack === "function") (ack as (value: unknown) => void)(result);
}

function payloadOf(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

function broadcastLobby(runtime: LobbyRuntime): void {
  if (!nsp) return;
  const { lobby } = runtime;
  nsp.to(room(lobby.code)).emit("hs:lobby", lobby.view());
  const fresh = lobby.takeChatSince(runtime.lastChatBroadcastId);
  if (fresh.length) {
    runtime.lastChatBroadcastId = lobby.lastChatId;
    nsp.to(room(lobby.code)).emit("hs:chat", fresh);
  }
}

function inviteView(invite: InviteRecord): HaliSahaInviteView {
  const lobby = lobbies.get(invite.code)?.lobby;
  return {
    id: invite.id,
    code: invite.code,
    fromUserId: invite.fromUserId,
    fromName: invite.fromName,
    createdAt: new Date(invite.createdAt).toISOString(),
    expiresAt: new Date(invite.expiresAt).toISOString(),
    memberCount: lobby?.members.length ?? 0,
    mode: lobby?.mode ?? null,
  };
}

function dropInvites(predicate: (invite: InviteRecord) => boolean): void {
  for (const invite of [...invites.values()]) {
    if (!predicate(invite)) continue;
    invites.delete(invite.id);
    publishToUser(invite.toUserId, "halisahaInvite", { removedInviteId: invite.id });
  }
}

function lobbyOf(userId: number): LobbyRuntime | null {
  const code = userLobby.get(userId);
  return code ? lobbies.get(code) ?? null : null;
}

/** Kullanıcıyı lobisinden çıkarır; lobi boşalırsa kapatır. */
function removeFromLobby(userId: number, reason: "left" | "kicked" | "timeout" = "left"): void {
  const runtime = lobbyOf(userId);
  userLobby.delete(userId);
  const socket = userSockets.get(userId);
  if (!runtime) return;
  void socket?.leave(room(runtime.lobby.code));
  runtime.lobby.leave(userId, Date.now(), reason);
  if (runtime.lobby.members.length === 0) closeLobby(runtime);
  else broadcastLobby(runtime);
}

function closeLobby(runtime: LobbyRuntime): void {
  const { code } = runtime.lobby;
  lobbies.delete(code);
  for (const [userId, lobbyCode] of userLobby) if (lobbyCode === code) userLobby.delete(userId);
  dropInvites((invite) => invite.code === code);
}

function createUniqueCode(): string {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const code = generateLobbyCode();
    if (!lobbies.has(code)) return code;
  }
  throw new Error("Lobi kodu üretilemedi");
}

/** Maç sürerken lobiye giren/yeniden bağlanan istemciyi maça dahil eder. */
function sendMatchState(socket: Socket, runtime: LobbyRuntime): void {
  const match = runtime.lobby.match;
  if (!match) return;
  match.resetInputSequence(Number(socket.data.userId));
  socket.emit("hs:matchStart", match.startPayload());
  socket.emit("hs:s", match.snapshot());
}

function joinLobby(socket: Socket, runtime: LobbyRuntime, rejoin: boolean): void {
  const userId = Number(socket.data.userId);
  userLobby.set(userId, runtime.lobby.code);
  void socket.join(room(runtime.lobby.code));
  socket.emit("hs:chat", runtime.lobby.chat); // geçmiş sohbet
  broadcastLobby(runtime);
  if (runtime.lobby.match) sendMatchState(socket, runtime);
  else if (rejoin && runtime.lobby.lastResult) socket.emit("hs:matchEnd", runtime.lobby.lastResult);
}

// ── Dış servis (REST rotaları kullanır) ─────────────────────────────────────

export const haliSahaService = {
  listInvites(userId: number): HaliSahaInviteView[] {
    const now = Date.now();
    return [...invites.values()]
      .filter((invite) => invite.toUserId === userId && invite.expiresAt > now && lobbies.has(invite.code))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(inviteView);
  },

  declineInvite(userId: number, inviteId: number): boolean {
    const invite = invites.get(inviteId);
    if (!invite || invite.toUserId !== userId) return false;
    invites.delete(inviteId);
    const runtime = lobbies.get(invite.code);
    const user = userRepo.findById(userId);
    if (runtime) {
      runtime.lobby.system(`${user?.username ?? "Davetli"} daveti reddetti`);
      broadcastLobby(runtime);
    }
    publishToUser(userId, "halisahaInvite", { removedInviteId: inviteId });
    return true;
  },

  /** Kullanıcı hâlâ bir lobinin üyesiyse kodu (sayfa yenilense de lobiye dönebilsin). */
  currentLobbyCode(userId: number): string | null {
    const runtime = lobbyOf(userId);
    return runtime && runtime.lobby.member(userId) ? runtime.lobby.code : null;
  },

  /** Testler ve teşhis için. */
  stats() {
    return { lobbies: lobbies.size, invites: invites.size, users: userLobby.size };
  },
};

// ── Döngüler ─────────────────────────────────────────────────────────────────

let loopStartedAt = 0;
let ticksDone = 0;

function runMatches(): void {
  if (!nsp) return;
  const due = Math.floor((performance.now() - loopStartedAt) / TICK_MS);
  // Sunucu takılırsa (GC vb.) en fazla 6 tick telafi edilir; geri kalanı atlanır.
  let steps = Math.min(due - ticksDone, 6);
  if (due - ticksDone > 6) ticksDone = due - 6;
  while (steps > 0) {
    steps -= 1;
    ticksDone += 1;
    for (const runtime of lobbies.values()) {
      const match = runtime.lobby.match;
      if (!match) continue;
      match.step();
      const target = nsp.to(room(runtime.lobby.code));
      if (match.tick % BROADCAST_EVERY_TICKS === 0 || match.finished) {
        const events = match.drainEvents();
        if (events.length) target.emit("hs:ev", events); // olaylar güvenilir kanalda
        target.volatile.emit("hs:s", match.snapshot()); // durum: gecikirse atlanabilir
      }
      if (match.finished) {
        const result = runtime.lobby.finishMatch();
        if (result) target.emit("hs:matchEnd", result);
        broadcastLobby(runtime);
      }
    }
  }
}

function maintain(): void {
  const now = Date.now();
  for (const runtime of [...lobbies.values()]) {
    const { changed, removedUserIds } = runtime.lobby.maintain(now);
    for (const userId of removedUserIds) userLobby.delete(userId);
    if (runtime.lobby.shouldClose) {
      closeLobby(runtime);
      continue;
    }
    if (changed) broadcastLobby(runtime);
  }
  dropInvites((invite) => invite.expiresAt <= now || !lobbies.has(invite.code));
}

function sendPings(): void {
  if (!nsp) return;
  nsp.emit("hs:ping", { t: Date.now() });
  // Ping değerleri değiştiği için lobi görünümü periyodik olarak tazelenir.
  for (const runtime of lobbies.values()) {
    if (runtime.lobby.phase === "lobby") nsp.to(room(runtime.lobby.code)).emit("hs:lobby", runtime.lobby.view());
    else nsp.to(room(runtime.lobby.code)).emit("hs:pings", runtime.lobby.members.map((member) => [member.userId, member.ping]));
  }
}

// ── Bağlantı ─────────────────────────────────────────────────────────────────

export function attachHaliSahaSocket(io: Server): Namespace {
  const namespace = io.of("/halisaha");
  nsp = namespace;

  namespace.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (typeof token !== "string" || token.length < 10) {
      next(new Error("Kimlik doğrulaması gerekli"));
      return;
    }
    try {
      const payload = verifyToken(token);
      const user = userRepo.findById(payload.id);
      if (!user || user.approved !== 1 || !hasCompleteIdentity(user)) {
        next(new Error("Onaylı ve profili tamamlanmış kullanıcı gerekli"));
        return;
      }
      socket.data.userId = user.id;
      socket.data.username = user.username;
      next();
    } catch {
      next(new Error("Geçersiz oturum"));
    }
  });

  namespace.on("connection", (socket) => {
    const userId = Number(socket.data.userId);
    const name = String(socket.data.username);

    // Aynı kullanıcı başka sekmeden bağlandıysa eski sekmeyi devre dışı bırak.
    const previous = userSockets.get(userId);
    if (previous && previous.id !== socket.id) {
      previous.emit("hs:replaced");
      previous.disconnect(true);
    }
    userSockets.set(userId, socket);

    const isCurrent = () => userSockets.get(userId) === socket;
    const currentLobby = () => (isCurrent() ? lobbyOf(userId) : null);

    socket.on("hs:create", (_payload: unknown, ack?: unknown) => {
      if (!isCurrent()) return;
      removeFromLobby(userId);
      const code = createUniqueCode();
      const lobby = new HaliSahaLobby(code, { userId, name, profile: loadProfile(userId) });
      const runtime: LobbyRuntime = { lobby, lastChatBroadcastId: 0 };
      lobbies.set(code, runtime);
      joinLobby(socket, runtime, false);
      respond(ack, { ok: true, code });
    });

    socket.on("hs:join", (payload: unknown, ack?: unknown) => {
      if (!isCurrent()) return;
      const code = normalizeLobbyCode(payloadOf(payload).code);
      const runtime = code ? lobbies.get(code) : undefined;
      if (!code || !runtime) {
        respond(ack, { ok: false, error: "Lobi bulunamadı ya da kapandı" });
        return;
      }
      const currentCode = userLobby.get(userId);
      if (currentCode && currentCode !== code) removeFromLobby(userId);
      const result = runtime.lobby.join({ userId, name, profile: loadProfile(userId) });
      if (!result.ok) {
        respond(ack, result);
        return;
      }
      dropInvites((invite) => invite.toUserId === userId && invite.code === code);
      joinLobby(socket, runtime, result.rejoined);
      respond(ack, { ok: true, code });
    });

    socket.on("hs:leave", () => {
      if (!isCurrent()) return;
      removeFromLobby(userId);
    });

    socket.on("hs:team", (payload: unknown, ack?: unknown) => {
      const runtime = currentLobby();
      if (!runtime) return;
      const data = payloadOf(payload);
      const targetId = data.userId === undefined ? userId : Number(data.userId);
      const result = runtime.lobby.setTeam(userId, targetId, data.team as LobbyTeam);
      respond(ack, result);
      if (result.ok) broadcastLobby(runtime);
    });

    socket.on("hs:ready", (payload: unknown, ack?: unknown) => {
      const runtime = currentLobby();
      if (!runtime) return;
      const result = runtime.lobby.setReady(userId, payloadOf(payload).ready === true);
      respond(ack, result);
      if (result.ok) broadcastLobby(runtime);
    });

    socket.on("hs:settings", (payload: unknown, ack?: unknown) => {
      const runtime = currentLobby();
      if (!runtime) return;
      const result = runtime.lobby.updateSettings(userId, payload);
      respond(ack, result);
      if (result.ok) broadcastLobby(runtime);
    });

    socket.on("hs:kick", (payload: unknown, ack?: unknown) => {
      const runtime = currentLobby();
      if (!runtime) return;
      const targetId = Number(payloadOf(payload).userId);
      const result = runtime.lobby.kick(userId, targetId);
      respond(ack, result);
      if (!result.ok) return;
      userLobby.delete(targetId);
      const targetSocket = userSockets.get(targetId);
      if (targetSocket) {
        void targetSocket.leave(room(runtime.lobby.code));
        targetSocket.emit("hs:kicked", { code: runtime.lobby.code });
      }
      broadcastLobby(runtime);
    });

    socket.on("hs:start", (_payload: unknown, ack?: unknown) => {
      const runtime = currentLobby();
      if (!runtime) return;
      const result = runtime.lobby.start(userId);
      if (!result.ok) {
        respond(ack, result);
        return;
      }
      respond(ack, { ok: true });
      namespace.to(room(runtime.lobby.code)).emit("hs:matchStart", result.match.startPayload());
      broadcastLobby(runtime);
    });

    socket.on("hs:pause", (payload: unknown, ack?: unknown) => {
      const runtime = currentLobby();
      if (!runtime?.lobby.match) return;
      if (runtime.lobby.hostId !== userId) {
        respond(ack, { ok: false, error: "Yalnızca host duraklatabilir" });
        return;
      }
      const changed = runtime.lobby.match.setPaused(payloadOf(payload).paused === true, name);
      respond(ack, changed ? { ok: true } : { ok: false, error: "Şu an yapılamıyor" });
    });

    socket.on("hs:chat", (payload: unknown, ack?: unknown) => {
      const runtime = currentLobby();
      if (!runtime) return;
      const result = runtime.lobby.addChat(userId, payloadOf(payload).text);
      respond(ack, result.ok ? { ok: true } : result);
      if (result.ok) broadcastLobby(runtime);
    });

    socket.on("hs:profile", (payload: unknown, ack?: unknown) => {
      if (!isCurrent()) return;
      const profile = mergeProfile(loadProfile(userId), payload);
      profiles.set(userId, profile);
      try {
        haliSahaProfileRepo.save(userId, profile);
      } catch (error) {
        console.error("Halı Saha profili kaydedilemedi:", error);
      }
      const runtime = currentLobby();
      if (runtime) {
        runtime.lobby.setProfile(userId, profile);
        broadcastLobby(runtime);
      }
      respond(ack, { ok: true, profile });
    });

    socket.on("hs:emote", (payload: unknown, ack?: unknown) => {
      const match = currentLobby()?.lobby.match;
      if (!match) return;
      const accepted = match.emote(userId, Number(payloadOf(payload).e));
      respond(ack, accepted ? { ok: true } : { ok: false, error: "Biraz bekle 🙂" });
    });

    socket.on("hs:invite", (payload: unknown, ack?: unknown) => {
      const runtime = currentLobby();
      if (!runtime) {
        respond(ack, { ok: false, error: "Önce bir lobiye katıl" });
        return;
      }
      const raw = payloadOf(payload).userIds;
      const ids = Array.isArray(raw) ? [...new Set(raw.map(Number))].filter((id) => Number.isInteger(id) && id > 0 && id !== userId).slice(0, LOBBY.maxMembers) : [];
      const invited: string[] = [];
      const now = Date.now();
      for (const targetId of ids) {
        if (runtime.lobby.member(targetId)) continue;
        const target = userRepo.findById(targetId);
        if (!target || target.approved !== 1 || !hasCompleteIdentity(target)) continue;
        if (runtime.lobby.hostId === userId) runtime.lobby.unban(targetId);
        dropInvites((invite) => invite.toUserId === targetId && invite.code === runtime.lobby.code);
        inviteSeq += 1;
        const invite: InviteRecord = {
          id: inviteSeq,
          code: runtime.lobby.code,
          fromUserId: userId,
          fromName: name,
          toUserId: targetId,
          createdAt: now,
          expiresAt: now + LOBBY.inviteLifetimeMs,
        };
        invites.set(invite.id, invite);
        publishToUser(targetId, "halisahaInvite", { invite: inviteView(invite) });
        invited.push(target.username);
      }
      if (invited.length) {
        runtime.lobby.system(`${name} davet gönderdi: ${invited.join(", ")}`, now);
        broadcastLobby(runtime);
      }
      respond(ack, { ok: true, invited });
    });

    socket.on("hs:in", (packet: unknown) => {
      const runtime = currentLobby();
      const match = runtime?.lobby.match;
      if (!match || !Array.isArray(packet) || packet.length !== 4) return;
      const [seq, mx, my, kick] = packet as unknown[];
      match.pushInput(userId, Number(seq), { mx: Number(mx), my: Number(my), kick: kick === 1 });
    });

    socket.on("hs:pong", (payload: unknown) => {
      const sentAt = Number(payloadOf(payload).t);
      const runtime = currentLobby();
      if (!runtime || !Number.isFinite(sentAt)) return;
      const rtt = Date.now() - sentAt;
      if (rtt >= 0 && rtt < 10_000) runtime.lobby.setPing(userId, rtt);
    });

    socket.on("disconnect", () => {
      if (!isCurrent()) return;
      userSockets.delete(userId);
      const runtime = lobbyOf(userId);
      if (!runtime) return;
      runtime.lobby.setConnected(userId, false);
      runtime.lobby.match?.clearInput(userId);
      broadcastLobby(runtime);
    });

    // Bağlanır bağlanmaz: kullanıcı zaten bir lobideyse (kopma sonrası) bunu bildir.
    const existing = lobbyOf(userId);
    socket.emit("hs:welcome", { userId, name, lobbyCode: existing?.lobby.code ?? null, profile: loadProfile(userId) });
  });

  loopStartedAt = performance.now();
  ticksDone = 0;
  const loop = setInterval(runMatches, Math.max(4, Math.floor(TICK_MS / 3)));
  const maintenance = setInterval(maintain, 1000);
  const pings = setInterval(sendPings, LOBBY.pingIntervalMs);
  loop.unref?.();
  maintenance.unref?.();
  pings.unref?.();
  return namespace;
}
