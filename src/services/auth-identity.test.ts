import assert from "node:assert/strict";
import type { Server } from "node:http";
import app from "../app.js";
import { db, initializeDatabase } from "../db/index.js";
import { hashPassword } from "../utils/password.js";
import { voteRepo } from "../repositories/vote.repo.js";
import { gameBadgeService } from "./game-badge.service.js";

initializeDatabase();

const username = `profile_test_${Date.now()}`;
const adminUsername = `profile_admin_${Date.now()}`;
const password = "test-password";
db.exec("BEGIN");
const createdUser = db.prepare(
  "INSERT INTO users (username, password, role, approved) VALUES (?, ?, 'user', 1)",
).run(username, hashPassword(password));
db.prepare(
  "INSERT INTO users (username, name, surname, password, role, approved) VALUES (?, 'Test', 'Yönetici', ?, 'admin', 1)",
).run(adminUsername, hashPassword(password));

let server: Server | undefined;
try {
  server = await new Promise<Server>((resolve, reject) => {
    const listener = app.listen(0);
    listener.once("listening", () => resolve(listener));
    listener.once("error", reject);
  });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const api = `http://127.0.0.1:${address.port}/api`;

  const loginResponse = await fetch(`${api}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  assert.equal(loginResponse.status, 200);
  const login = (await loginResponse.json()) as {
    token: string;
    user: { name: string; surname: string; profileComplete: boolean };
  };
  assert.deepEqual(
    {
      name: login.user.name,
      surname: login.user.surname,
      profileComplete: login.user.profileComplete,
    },
    { name: "", surname: "", profileComplete: false },
  );
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${login.token}`,
  };

  const blockedResponse = await fetch(`${api}/orders`, { headers });
  assert.equal(blockedResponse.status, 428);
  assert.equal(
    ((await blockedResponse.json()) as { code: string }).code,
    "PROFILE_INCOMPLETE",
  );

  const meResponse = await fetch(`${api}/auth/me`, { headers });
  assert.equal(meResponse.status, 200);

  const invalidResponse = await fetch(`${api}/auth/profile/identity`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ name: "Ali2", surname: "Yılmaz" }),
  });
  assert.equal(invalidResponse.status, 400);

  const completeResponse = await fetch(`${api}/auth/profile/identity`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ name: "  Ayşe   Nur ", surname: " Öztürk " }),
  });
  assert.equal(completeResponse.status, 200);
  const completed = (await completeResponse.json()) as {
    user: { name: string; surname: string; profileComplete: boolean };
  };
  assert.deepEqual(completed.user, {
    ...completed.user,
    name: "Ayşe Nur",
    surname: "Öztürk",
    profileComplete: true,
  });

  const repeatedResponse = await fetch(`${api}/auth/profile/identity`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ name: "Başka", surname: "Kişi" }),
  });
  assert.equal(repeatedResponse.status, 409);

  const wrongPasswordResponse = await fetch(`${api}/auth/profile`, {
    method: "PUT",
    headers,
    body: JSON.stringify({
      currentPassword: "wrong-password",
    }),
  });
  assert.equal(wrongPasswordResponse.status, 401);

  const forbiddenIdentityResponse = await fetch(`${api}/auth/profile`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ currentPassword: password, name: "Ayşe", surname: "Öztürk" }),
  });
  assert.equal(forbiddenIdentityResponse.status, 403);

  const adminLoginResponse = await fetch(`${api}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: adminUsername, password }),
  });
  assert.equal(adminLoginResponse.status, 200);
  const adminLogin = (await adminLoginResponse.json()) as { token: string };
  const adminUpdateResponse = await fetch(
    `${api}/admin/user/${Number(createdUser.lastInsertRowid)}`,
    {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${adminLogin.token}`,
      },
      body: JSON.stringify({
        username,
        name: "Ayşe",
        surname: "Öztürk",
        approved: true,
        role: "user",
      }),
    },
  );
  assert.equal(adminUpdateResponse.status, 200);

  const updatedMeResponse = await fetch(`${api}/auth/me`, { headers });
  const updatedMe = (await updatedMeResponse.json()) as {
    name: string;
    surname: string;
  };
  assert.equal(updatedMe.name, "Ayşe");
  assert.equal(updatedMe.surname, "Öztürk");

  const targetUserId = Number(createdUser.lastInsertRowid);
  db.prepare(
    "INSERT INTO orders (user_id, username, choices) VALUES (?, ?, '[]')",
  ).run(targetUserId, username);
  db.prepare(
    "INSERT INTO chat_messages (user_id, username, message) VALUES (?, ?, 'test')",
  ).run(targetUserId, username);
  db.prepare(
    "INSERT INTO restaurant_votes (user_id, restaurant_id, custom_name) VALUES (?, NULL, 'Test')",
  ).run(targetUserId);
  db.prepare("UPDATE users SET total_orders = 1 WHERE id = ?").run(targetUserId);
  voteRepo.recordParticipation(targetUserId);
  voteRepo.recordSuggestion(targetUserId);
  const engagementBadges = gameBadgeService.evaluateEngagementAchievements(
    targetUserId,
  );
  assert.ok(engagementBadges.includes("first_order"));
  assert.ok(engagementBadges.includes("first_vote"));
  assert.ok(engagementBadges.includes("suggestion_pioneer"));

  const deleteResponse = await fetch(`${api}/admin/user/${targetUserId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${adminLogin.token}` },
  });
  assert.equal(deleteResponse.status, 200);
  assert.equal(
    db.prepare("SELECT id FROM users WHERE id = ?").get(targetUserId),
    undefined,
  );
  for (const table of [
    "orders",
    "chat_messages",
    "restaurant_votes",
    "user_engagement_stats",
  ]) {
    const row = db
      .prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE user_id = ?`)
      .get(targetUserId) as { count: number };
    assert.equal(row.count, 0, `${table} kullanıcıyla birlikte temizlenmeli`);
  }

  console.log(
    "✅ Profil kimliği ve bağlı kayıtlarla kullanıcı silme testleri başarılı",
  );
} finally {
  if (server?.listening) {
    await new Promise<void>((resolve, reject) =>
      server!.close((error) => (error ? reject(error) : resolve())),
    );
  }
  db.exec("ROLLBACK");
  db.close();
}
