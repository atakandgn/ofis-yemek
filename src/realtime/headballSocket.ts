import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { hasCompleteIdentity } from "../utils/personName.js";
import { challengeRepo } from "../repositories/challenge.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import { verifyToken } from "../utils/jwt.js";
import { challengeService } from "../services/challenge.service.js";
import {
  EMPTY_HEADBALL_INPUT,
  createHeadBallState,
  isValidHeadBallInput,
  stepHeadBall,
  type HeadBallInput,
  type HeadBallState,
} from "./headballRules.js";

interface HeadballRoom {
  challengeId: number;
  challengerId: number;
  opponentId: number;
  startsAt: number;
  endsAt: number;
  state: HeadBallState;
  inputs: [HeadBallInput, HeadBallInput];
  lastKick: [boolean, boolean];
  lastInputAt: Map<number, number>;
  interval: NodeJS.Timeout;
  lastTickAt: number;
  lastBroadcastAt: number;
  finished: boolean;
}

const rooms = new Map<number, HeadballRoom>();
const ROOM_TICK_MS = 1000 / 30;
const STATE_BROADCAST_MS = 50;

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
    state: createHeadBallState(),
    inputs: [{ ...EMPTY_HEADBALL_INPUT }, { ...EMPTY_HEADBALL_INPUT }],
    lastKick: [false, false],
    lastInputAt: new Map(),
    interval: undefined as unknown as NodeJS.Timeout,
    lastTickAt: Date.now(),
    lastBroadcastAt: 0,
    finished: false,
  };
  room.interval = setInterval(() => tickRoom(room, io), ROOM_TICK_MS);
  rooms.set(challengeId, room);
  return room;
}

function publishState(io: Server, room: HeadballRoom): void {
  const row = challengeRepo.getById(room.challengeId);
  if (!row) return;
  io.to(`headball:${room.challengeId}`).emit("headball:state", {
    challengeId: room.challengeId,
    state: room.state,
    startsAt: room.startsAt,
    endsAt: room.endsAt,
    serverNow: Date.now(),
    players: [
      { id: room.challengerId, username: row.challenger_username },
      { id: room.opponentId, username: row.opponent_username },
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
    const scoredBy = stepHeadBall(room.state, room.inputs, dt);
    if (scoredBy !== null) {
      const row = challengeRepo.getById(room.challengeId);
      if (row) {
        challengeService.recordHeadballGoals(room.challengeId, room.state.goals[0], room.state.goals[1]);
      }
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
      publishState(io, room);
      acknowledge?.({ ok: true });
    });

    socket.on("headball:input", (payload: unknown) => {
      if (!joinedRoom || joinedRoom.finished || !isValidHeadBallInput(payload)) return;
      const index = participantIndex(joinedRoom, userId);
      if (index === null) return;
      const now = Date.now();
      if (now - (joinedRoom.lastInputAt.get(userId) ?? 0) < 20) return;
      joinedRoom.lastInputAt.set(userId, now);
      joinedRoom.inputs[index] = { ...payload };
    });

    socket.on("disconnect", () => {
      if (!joinedRoom) return;
      const index = participantIndex(joinedRoom, userId);
      if (index !== null) joinedRoom.inputs[index] = { ...EMPTY_HEADBALL_INPUT };
      joinedRoom = null;
    });
  });

  return io;
}
