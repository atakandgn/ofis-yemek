import assert from "node:assert/strict";
import type { Server } from "node:http";
import app from "../app.js";
import { db, initializeDatabase } from "../db/index.js";
import { hashPassword } from "../utils/password.js";

initializeDatabase();

const username = `profile_test_${Date.now()}`;
const password = "test-password";
db.exec("BEGIN");
db.prepare(
  "INSERT INTO users (username, password, role, approved) VALUES (?, ?, 'user', 1)",
).run(username, hashPassword(password));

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
      name: "Ayşe",
      surname: "Öztürk",
    }),
  });
  assert.equal(wrongPasswordResponse.status, 401);

  const updateResponse = await fetch(`${api}/auth/profile`, {
    method: "PUT",
    headers,
    body: JSON.stringify({ currentPassword: password, name: "Ayşe", surname: "Öztürk" }),
  });
  assert.equal(updateResponse.status, 200);
  const updated = (await updateResponse.json()) as {
    user: { name: string; surname: string; profileComplete: boolean };
  };
  assert.equal(updated.user.name, "Ayşe");
  assert.equal(updated.user.profileComplete, true);

  console.log("✅ Profil kimliği auth API testleri başarılı");
} finally {
  if (server?.listening) {
    await new Promise<void>((resolve, reject) =>
      server!.close((error) => (error ? reject(error) : resolve())),
    );
  }
  db.exec("ROLLBACK");
  db.close();
}
