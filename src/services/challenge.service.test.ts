import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const tempDataDir = mkdtempSync(path.join(tmpdir(), "foody-challenge-test-"));
process.env.FOODY_DATA_DIR = tempDataDir;

const { db, initializeDatabase } = await import("../db/index.js");
const { challengeService } = await import("./challenge.service.js");

try {
  initializeDatabase();
  db.prepare(
    `INSERT INTO users (username, password, role, approved)
     VALUES (?, ?, 'user', 1)`,
  ).run("challenge-opponent", "test-password");

  const games = ["hunger", "memory", "tower", "courier", "packing", "detective", "headball"] as const;
  const scoreLimits = { hunger: 100, memory: 100, tower: 180, courier: 100, packing: 100, detective: 100, headball: 999 };
  let towerChallengeId = 0;
  for (const gameId of games) {
    const invitation = challengeService.create(1, { opponentId: 2, gameId });
    assert.equal(invitation.status, "pending");
    assert.equal(invitation.isIncoming, false);
    assert.equal(invitation.gameId, gameId);
    if (gameId === "tower") {
      towerChallengeId = invitation.id;
      assert.throws(
        () => challengeService.accept(1, invitation.id),
        (error: { status?: number }) => error.status === 403,
        "Yalnız davet edilen kişi daveti kabul edebilmeli",
      );
    }

    challengeService.accept(2, invitation.id);
    assert.equal(challengeService.ready(1, invitation.id).status, "ready");
    const started = challengeService.ready(2, invitation.id);
    assert.equal(started.status, "playing");
    if (gameId === "headball") {
      assert.equal(
        Date.parse(started.endsAt!) - Date.parse(started.startsAt!),
        90_000,
        "Kafa Topu maçı tam 90 saniye sürmeli",
      );
      assert.throws(
        () => challengeService.recordHeadballGoals(invitation.id, 1000, 0),
        (error: { status?: number }) => error.status === 400,
        "Gol skoru üst sınırının dışındaki değer reddedilmeli",
      );
    }
    assert.throws(
      () => challengeService.submitScore(1, invitation.id, { score: 10 }),
      (error: { status?: number }) => error.status === (gameId === "headball" ? 403 : 409),
      "Ortak geri sayım öncesi skor kabul edilmemeli; Head Ball istemci skoru her zaman reddedilmeli",
    );

    const startsAt = new Date(Date.now() - 1000).toISOString();
    const endsAt = new Date(Date.now() + 10_000).toISOString();
    db.prepare(
      "UPDATE game_challenges SET starts_at = ?, ends_at = ? WHERE id = ?",
    ).run(startsAt, endsAt, invitation.id);

    let result: ReturnType<typeof challengeService.list>["challenges"][number];
    if (gameId === "headball") {
      assert.throws(
        () => challengeService.submitScore(1, invitation.id, { score: 500 }),
        (error: { status?: number }) => error.status === 403,
        "Kafa Topu skorları istemciden kabul edilmemeli",
      );
      challengeService.recordHeadballGoals(invitation.id, 1, 2);
      db.prepare("UPDATE game_challenges SET ends_at = ? WHERE id = ?")
        .run(new Date(Date.now() - 1000).toISOString(), invitation.id);
      challengeService.finishHeadballMatch(invitation.id);
      result = challengeService.list(1).challenges.find((challenge) => challenge.id === invitation.id)!;
    } else {
      assert.throws(
        () => challengeService.submitScore(1, invitation.id, { score: scoreLimits[gameId] + 1 }),
        (error: { status?: number }) => error.status === 400,
        `${gameId} için skor üst sınırı doğrulanmalı`,
      );
      assert.equal(challengeService.submitScore(1, invitation.id, { score: 10 }).status, "playing");
      result = challengeService.submitScore(2, invitation.id, { score: 20 });
    }
    assert.equal(result.status, "completed");
    assert.equal(result.winnerId, 2);
    assert.equal(result.outcome, gameId === "headball" ? "loss" : "win");
  }
  const interrupted = challengeService.create(1, { opponentId: 2, gameId: "headball" });
  challengeService.accept(2, interrupted.id);
  challengeService.ready(1, interrupted.id);
  challengeService.ready(2, interrupted.id);
  assert.equal(challengeService.closeInterruptedHeadballMatches(), 1);
  const interruptedResult = challengeService.list(1).challenges.find((challenge) => challenge.id === interrupted.id)!;
  assert.equal(interruptedResult.status, "completed");
  assert.equal(interruptedResult.outcome, "no-contest");
  assert.equal(interruptedResult.challenger.score, null);
  assert.equal(interruptedResult.opponent.score, null);
  assert.equal(
    (db.prepare("SELECT COUNT(*) AS count FROM game_scores").get() as { count: number }).count,
    0,
    "Meydan okuma solo oyun ligi skorlarını değiştirmemeli",
  );
  assert.throws(
    () => challengeService.submitScore(2, towerChallengeId, { score: 90 }),
    (error: { status?: number }) => error.status === 409,
    "Tamamlanan maçta skor yeniden gönderilememeli",
  );

  db.pragma("foreign_keys = OFF");
  db.exec(`
    CREATE TEMP TABLE saved_challenge AS
      SELECT * FROM game_challenges WHERE id = ${towerChallengeId};
    DROP TABLE game_challenges;
    CREATE TABLE game_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challenger_id INTEGER NOT NULL,
      opponent_id INTEGER NOT NULL,
      game_id TEXT NOT NULL CHECK (game_id IN ('tower')),
      seed INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'ready', 'playing', 'completed', 'declined', 'cancelled', 'expired')),
      challenger_ready INTEGER NOT NULL DEFAULT 0,
      opponent_ready INTEGER NOT NULL DEFAULT 0,
      challenger_score INTEGER DEFAULT NULL,
      opponent_score INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      starts_at TEXT DEFAULT NULL,
      ends_at TEXT DEFAULT NULL,
      completed_at TEXT DEFAULT NULL,
      FOREIGN KEY (challenger_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (opponent_id) REFERENCES users(id) ON DELETE CASCADE,
      CHECK (challenger_id != opponent_id)
    );
    INSERT INTO game_challenges
      (id, challenger_id, opponent_id, game_id, seed, status, challenger_ready,
       opponent_ready, challenger_score, opponent_score, created_at, expires_at,
       starts_at, ends_at, completed_at)
    SELECT id, challenger_id, opponent_id, game_id, seed, status, challenger_ready,
           opponent_ready, challenger_score, opponent_score, created_at, expires_at,
           starts_at, ends_at, completed_at
    FROM saved_challenge;
    DROP TABLE saved_challenge;
  `);
  db.pragma("foreign_keys = ON");
  db.prepare(
    "DELETE FROM app_migrations WHERE name = 'challenge_headball_2026_10'",
  ).run();
  initializeDatabase();
  const migratedChallenge = db
    .prepare("SELECT game_id, status FROM game_challenges WHERE id = ?")
    .get(towerChallengeId) as { game_id: string; status: string };
  assert.deepEqual(migratedChallenge, { game_id: "tower", status: "completed" });
  const migratedSchema = (
    db
      .prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'game_challenges'")
      .get() as { sql: string }
  ).sql;
  assert.ok(migratedSchema.includes("'hunger'") && migratedSchema.includes("'headball'"));

  console.log("✅ Meydan okuma davet, oda, skor ve lig izolasyonu testleri başarılı");
} finally {
  db.close();
  rmSync(tempDataDir, { recursive: true, force: true });
}
