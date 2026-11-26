import { randomInt } from "node:crypto";
import { publishToUser } from "../realtime/sseHub.js";
import { challengeRepo, type ChallengeGameId, type ChallengeRow } from "../repositories/challenge.repo.js";
import { userRepo } from "../repositories/user.repo.js";

const INVITE_LIFETIME_MS = 2 * 60_000;
const START_COUNTDOWN_MS = 3_000;
const RESULT_GRACE_MS = 3_000;
const CHALLENGE_GAME_RULES = {
  hunger: { durationMs: 12_000, maxScore: 100 },
  memory: { durationMs: 20_000, maxScore: 100 },
  tower: { durationMs: 18_000, maxScore: 180 },
  courier: { durationMs: 67_000, maxScore: 100 },
  packing: { durationMs: 20_000, maxScore: 100 },
  detective: { durationMs: 25_000, maxScore: 100 },
  headball: { durationMs: 90_000, maxScore: 999 },
} as const;
const CHALLENGE_GAME_IDS = Object.keys(CHALLENGE_GAME_RULES) as ChallengeGameId[];

function fail(status: number, message: string): never {
  throw { status, message };
}

function toDto(row: ChallengeRow, viewerId: number) {
  const winnerId =
    row.challenger_score === null && row.opponent_score === null
      ? null
      : row.challenger_score === row.opponent_score
        ? null
        : row.challenger_score === null
          ? row.opponent_id
          : row.opponent_score === null
            ? row.challenger_id
            : row.challenger_score > row.opponent_score
              ? row.challenger_id
              : row.opponent_id;
  return {
    id: row.id,
    gameId: row.game_id,
    seed: row.seed,
    status: row.status,
    challenger: { id: row.challenger_id, username: row.challenger_username, ready: Boolean(row.challenger_ready), score: row.challenger_score },
    opponent: { id: row.opponent_id, username: row.opponent_username, ready: Boolean(row.opponent_ready), score: row.opponent_score },
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    completedAt: row.completed_at,
    isIncoming: row.opponent_id === viewerId,
    winnerId,
    outcome: row.status === "completed"
      ? row.challenger_score === null && row.opponent_score === null
        ? "no-contest"
        : winnerId === null
          ? "draw"
          : winnerId === viewerId
            ? "win"
            : "loss"
      : null,
  };
}

function notify(row: ChallengeRow) {
  publishToUser(row.challenger_id, "challengeUpdated", {
    challenge: toDto(row, row.challenger_id),
  });
  publishToUser(row.opponent_id, "challengeUpdated", {
    challenge: toDto(row, row.opponent_id),
  });
}

function requireParticipant(row: ChallengeRow | undefined, userId: number): ChallengeRow {
  if (!row) fail(404, "Meydan okuma bulunamadı");
  if (row.challenger_id !== userId && row.opponent_id !== userId) {
    fail(403, "Bu meydan okumaya erişim yetkiniz yok");
  }
  return row;
}

function settleExpired(row: ChallengeRow, now: Date): ChallengeRow {
  if (
    ["pending", "ready"].includes(row.status) &&
    Date.parse(row.expires_at) <= now.getTime()
  ) {
    challengeRepo.setStatus(row.id, [row.status], "expired");
  } else if (
    row.status === "playing" &&
    row.ends_at &&
    Date.parse(row.ends_at) + RESULT_GRACE_MS <= now.getTime()
  ) {
    challengeRepo.complete(row.id, row.challenger_score, row.opponent_score, now.toISOString());
  }
  return challengeRepo.getById(row.id)!;
}

function getRequired(id: number, userId: number, now = new Date()): ChallengeRow {
  const row = requireParticipant(challengeRepo.getById(id), userId);
  return settleExpired(row, now);
}

export const challengeService = {
  list(userId: number) {
    const now = new Date();
    const since = new Date(now.getTime() - 24 * 60 * 60_000).toISOString();
    const rows = challengeRepo.listForUser(userId, since).map((row) => settleExpired(row, now));
    return {
      users: challengeRepo.listApprovedUsers(userId),
      challenges: rows.map((row) => toDto(row, userId)),
    };
  },

  create(userId: number, input: { opponentId?: unknown; gameId?: unknown }) {
    const opponentId = Number(input.opponentId);
    if (!Number.isInteger(opponentId) || opponentId <= 0 || opponentId === userId) {
      fail(400, "Geçerli bir rakip seçin");
    }
    if (!CHALLENGE_GAME_IDS.includes(input.gameId as ChallengeGameId)) {
      fail(400, "Geçersiz oyun seçimi");
    }
    const gameId = input.gameId as ChallengeGameId;
    const opponent = userRepo.findById(opponentId);
    if (!opponent || opponent.approved !== 1) fail(404, "Onaylı kullanıcı bulunamadı");
    if (challengeRepo.hasActiveChallenge(userId) || challengeRepo.hasActiveChallenge(opponentId)) {
      fail(409, "Sen veya rakibin başka bir meydan okumada");
    }

    const now = new Date();
    const id = challengeRepo.create({
      challengerId: userId,
      opponentId,
      gameId,
      seed: randomInt(1, 2_147_483_647),
      createdAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + INVITE_LIFETIME_MS).toISOString(),
    });
    const row = challengeRepo.getById(id)!;
    notify(row);
    return toDto(row, userId);
  },

  accept(userId: number, id: number) {
    let row = getRequired(id, userId);
    if (row.opponent_id !== userId) fail(403, "Bu daveti yalnızca davet edilen kişi yanıtlayabilir");
    if (row.status !== "pending") fail(409, "Bu davet artık yanıtlanamıyor");
    if (!challengeRepo.setStatus(id, ["pending"], "ready")) fail(409, "Davet aynı anda yanıtlandı");
    row = challengeRepo.getById(id)!;
    notify(row);
    return toDto(row, userId);
  },

  decline(userId: number, id: number) {
    const row = getRequired(id, userId);
    if (row.opponent_id !== userId) fail(403, "Bu daveti yalnızca davet edilen kişi reddedebilir");
    if (!challengeRepo.setStatus(id, ["pending"], "declined")) fail(409, "Bu davet artık yanıtlanamıyor");
    const updated = challengeRepo.getById(id)!;
    notify(updated);
    return toDto(updated, userId);
  },

  cancel(userId: number, id: number) {
    const row = getRequired(id, userId);
    if (row.challenger_id !== userId) fail(403, "Bu daveti yalnızca gönderen kişi iptal edebilir");
    if (!challengeRepo.setStatus(id, ["pending", "ready"], "cancelled")) fail(409, "Bu davet artık iptal edilemiyor");
    const updated = challengeRepo.getById(id)!;
    notify(updated);
    return toDto(updated, userId);
  },

  ready(userId: number, id: number) {
    let row = getRequired(id, userId);
    if (row.status !== "ready") fail(409, "Oda hazır durumda değil");
    row = challengeRepo.setReady(id, userId)!;
    if (row.challenger_ready && row.opponent_ready) {
      const startsAt = new Date(Date.now() + START_COUNTDOWN_MS);
      const endsAt = new Date(
        startsAt.getTime() + CHALLENGE_GAME_RULES[row.game_id].durationMs,
      );
      challengeRepo.start(id, startsAt.toISOString(), endsAt.toISOString());
      row = challengeRepo.getById(id)!;
    }
    notify(row);
    return toDto(row, userId);
  },

  submitScore(userId: number, id: number, input: { score?: unknown }) {
    let row = getRequired(id, userId);
    if (row.game_id === "headball") {
      fail(403, "Kafa Topu skoru yalnızca maç sunucusu tarafından kaydedilebilir");
    }
    const score = Number(input.score);
    const maxScore = CHALLENGE_GAME_RULES[row.game_id].maxScore;
    if (!Number.isInteger(score) || score < 0 || score > maxScore) {
      fail(400, `Skor 0-${maxScore} arasında tam sayı olmalı`);
    }
    if (row.status !== "playing" || !row.starts_at || !row.ends_at) fail(409, "Oyun aktif değil");
    const now = Date.now();
    if (now < Date.parse(row.starts_at)) fail(409, "Ortak geri sayım tamamlanmadı");
    if (now > Date.parse(row.ends_at) + RESULT_GRACE_MS) fail(409, "Skor gönderme süresi doldu");
    if (!challengeRepo.saveScore(id, userId, score)) fail(409, "Bu maç için skorun zaten kaydedildi");

    row = challengeRepo.getById(id)!;
    if (row.challenger_score !== null && row.opponent_score !== null) {
      challengeRepo.complete(id, row.challenger_score, row.opponent_score, new Date().toISOString());
      row = challengeRepo.getById(id)!;
    }
    notify(row);
    return toDto(row, userId);
  },

  recordHeadballGoals(id: number, challengerScore: number, opponentScore: number) {
    if (
      !Number.isInteger(challengerScore) || challengerScore < 0 || challengerScore > 999 ||
      !Number.isInteger(opponentScore) || opponentScore < 0 || opponentScore > 999
    ) {
      fail(400, "Kafa Topu gol skoru geçersiz");
    }
    const row = challengeRepo.getById(id);
    if (!row || row.game_id !== "headball" || row.status !== "playing") {
      fail(409, "Kafa Topu maçı aktif değil");
    }
    if (!challengeRepo.updateHeadballGoals(id, challengerScore, opponentScore)) {
      fail(409, "Kafa Topu skoru güncellenemedi");
    }
    const updated = challengeRepo.getById(id)!;
    notify(updated);
    return updated;
  },

  finishHeadballMatch(id: number, now = new Date()) {
    const row = challengeRepo.getById(id);
    if (!row || row.game_id !== "headball" || row.status !== "playing" || !row.ends_at) {
      return row ?? null;
    }
    if (now.getTime() < Date.parse(row.ends_at)) return row;
    challengeRepo.complete(id, row.challenger_score, row.opponent_score, now.toISOString());
    const updated = challengeRepo.getById(id)!;
    notify(updated);
    return updated;
  },

  closeInterruptedHeadballMatches(now = new Date()) {
    return challengeRepo.closeInterruptedHeadballMatches(now.toISOString());
  },
};
