import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { hasCompleteIdentity } from "../utils/personName.js";
import { challengeRepo } from "../repositories/challenge.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import { verifyToken } from "../utils/jwt.js";
import { challengeService } from "../services/challenge.service.js";
import {
  createHeadBallState,
  createInputChannel,
  isValidHeadBallInput,
  pushInput,
  readInput,
  resetInput,
  startMatch,
  stepHeadBall,
  type HeadBallInputChannel,
  type HeadBallState,
} from "./headballRules.js";

interface HeadballRoom {
  challengeId: number;
  challengerId: number;
  opponentId: number;
  startsAt: number;
  endsAt: number;
  usernames: [string, string];
  state: HeadBallState;
  inputs: [HeadBallInputChannel, HeadBallInputChannel];
  inputBudget: Map<number, { tokens: number; at: number }>;
  lastPublishedEventSeq: number;
  interval: NodeJS.Timeout;
  lastTickAt: number;
  lastBroadcastAt: number;
  finished: boolean;
}

const rooms = new Map<number, HeadballRoom>();
const ROOM_TICK_MS = 1000 / 60;
const STATE_BROADCAST_MS = 30; // 60 Hz tikin her ikisinde bir ≈ 30 Hz yayın
const INPUT_BURST = 60;
const INPUT_REFILL_PER_SECOND = 240;

/** Aşırı sık girdi gönderen istemciyi sınırlar; normal tuş basışlarını asla düşürmez. */
function allowInput(room: HeadballRoom, userId: number, now: number): boolean {
  const bucket = room.inputBudget.get(userId) ?? { tokens: INPUT_BURST, at: now };
  bucket.tokens = Math.min(INPUT_BURST, bucket.tokens + ((now - bucket.at) / 1000) * INPUT_REFILL_PER_SECOND);
  bucket.at = now;
  room.inputBudget.set(userId, bucket);
  if (bucket.tokens < 1) return false;
  bucket.tokens -= 1;
  return true;
}

function participantIndex(room: HeadballRoom, userId: number): 0 | 1 | null {
  if (room.challengerId === userId) return 0;
  if (room.opponentId === userId) return 1;
  return null;
}

function getOrCreateRoom(challengeId: number, io: Server): HeadballRoom | null {
  const existing = rooms.get(challengeId);
  if (existing) return existing;

  const row = challengeRepo.getById(challengeId);
  if (!row || row.game_id !== "headball" || row.status !== "playing" || !row.starts_at || !row.ends_at) {
    return null;
  }

  const room: HeadballRoom = {
    challengeId,
    challengerId: row.challenger_id,
    opponentId: row.opponent_id,
    startsAt: Date.parse(row.starts_at),
    endsAt: Date.parse(row.ends_at),
    usernames: [row.challenger_username, row.opponent_username],
    state: createHeadBallState(),
    inputs: [createInputChannel(), createInputChannel()],
    inputBudget: new Map(),
    lastPublishedEventSeq: 0,
    interval: undefined as unknown as NodeJS.Timeout,
    lastTickAt: Date.now(),
    lastBroadcastAt: 0,
    finished: false,
  };
  startMatch(room.state); // maç başında top orta sahaya yukarıdan bırakılır
  room.interval = setInterval(() => tickRoom(room, io), ROOM_TICK_MS);
  rooms.set(challengeId, room);
  return room;
}

/**
 * Anlık görüntüler her seferinde yalnızca yeni olayları taşır (ses/efekt tetikleyiciler).
 * Odaya yeni katılan istemciye ise geçmiş olaylar gönderilmez; yalnızca olay sayacı iletilir.
 */
function publishState(io: Server, room: HeadballRoom, includeEvents = true): void {
  const events = includeEvents ? room.state.events.filter((event) => event.seq > room.lastPublishedEventSeq) : [];
  if (includeEvents) room.lastPublishedEventSeq = room.state.eventSeq;
  io.to(`headball:${room.challengeId}`).emit("headball:state", {
    challengeId: room.challengeId,
    state: { ...room.state, events },
    startsAt: room.startsAt,
    endsAt: room.endsAt,
    serverNow: Date.now(),
    players: [
      { id: room.challengerId, username: room.usernames[0] },
      { id: room.opponentId, username: room.usernames[1] },
    ],
  });
}

function tickRoom(room: HeadballRoom, io: Server): void {
  if (room.finished) return;
  const now = Date.now();
  if (now >= room.endsAt) {
    room.finished = true;
    clearInterval(room.interval);
    challengeService.finishHeadballMatch(room.challengeId, new Date(now));
    ioEmitFinished(room);
    rooms.delete(room.challengeId);
    return;
  }

  if (now >= room.startsAt) {
    const dt = Math.min((now - room.lastTickAt) / 1000, 1 / 20);
    const scoredBy = stepHeadBall(room.state, [readInput(room.inputs[0]), readInput(room.inputs[1])], dt);
    if (scoredBy !== null) {
      try {
        challengeService.recordHeadballGoals(room.challengeId, room.state.goals[0], room.state.goals[1]);
      } catch (error) {
        console.error("Kafa Topu skoru kaydedilemedi", error);
      }
      publishState(io, room);
      room.lastBroadcastAt = now;
    }
  }
  room.lastTickAt = now;

  if (now - room.lastBroadcastAt >= STATE_BROADCAST_MS) {
    room.lastBroadcastAt = now;
    publishState(io, room);
  }
}

let activeIo: Server | null = null;
function ioEmitFinished(room: HeadballRoom): void {
  activeIo?.to(`headball:${room.challengeId}`).emit("headball:finished", {
    challengeId: room.challengeId,
    goals: room.state.goals,
  });
}

export function attachHeadballSocket(httpServer: HttpServer): Server {
  const io = new Server(httpServer, { cors: { origin: "*" } });
  activeIo = io;

  io.use((socket, next) => {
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

  io.on("connection", (socket) => {
    const userId = Number(socket.data.userId);
    let joinedRoom: HeadballRoom | null = null;

    socket.on("headball:join", (payload: unknown, acknowledge?: (result: { ok: boolean; error?: string }) => void) => {
      const challengeId = payload && typeof payload === "object"
        ? Number((payload as Record<string, unknown>).challengeId)
        : NaN;
      if (!Number.isInteger(challengeId) || challengeId <= 0) {
        acknowledge?.({ ok: false, error: "Geçersiz meydan okuma" });
        return;
      }

      const row = challengeRepo.getById(challengeId);
      if (!row || row.game_id !== "headball" || (row.challenger_id !== userId && row.opponent_id !== userId)) {
        acknowledge?.({ ok: false, error: "Bu Kafa Topu odasına erişemezsin" });
        return;
      }
      if (row.status !== "playing") {
        acknowledge?.({ ok: false, error: "Kafa Topu maçı aktif değil" });
        return;
      }

      const room = getOrCreateRoom(challengeId, io);
      if (!room) {
        acknowledge?.({ ok: false, error: "Maç durumu bulunamadı" });
        return;
      }
      const index = participantIndex(room, userId);
      if (index === null) {
        acknowledge?.({ ok: false, error: "Bu Kafa Topu odasına erişemezsin" });
        return;
      }

      joinedRoom = room;
      socket.data.challengeId = challengeId;
      socket.data.playerIndex = index;
      void socket.join(`headball:${challengeId}`);
      publishState(io, room, false);
      acknowledge?.({ ok: true });
    });

    socket.on("headball:input", (payload: unknown) => {
      if (!joinedRoom || joinedRoom.finished || !isValidHeadBallInput(payload)) return;
      const index = participantIndex(joinedRoom, userId);
      if (index === null) return;
      if (!allowInput(joinedRoom, userId, Date.now())) return;
      pushInput(joinedRoom.inputs[index], payload);
    });

    socket.on("disconnect", () => {
      if (!joinedRoom) return;
      const index = participantIndex(joinedRoom, userId);
      if (index !== null) resetInput(joinedRoom.inputs[index]);
      joinedRoom = null;
    });
  });

  return io;
}
