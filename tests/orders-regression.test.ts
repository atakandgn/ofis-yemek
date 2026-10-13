import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Summary from "../components/Summary";

// Set the isolated data directory BEFORE dynamically importing any server code.
process.env.FOODY_DATA_DIR = mkdtempSync(join(tmpdir(), "foody-orders-test-"));
const { db, initializeDatabase } = await import("../src/db/index.js");
const { orderService } = await import("../src/services/order.service.js");
const { orderRepo } = await import("../src/repositories/order.repo.js");
const { signToken } = await import("../src/utils/jwt.js");
const { default: app } = await import("../src/app.js");
initializeDatabase();
const userId = Number(db.prepare("INSERT INTO users (username, name, surname, password, approved) VALUES ('ReviewTest', 'Test', 'User', 'unused', 1)").run().lastInsertRowid);
const outsider = Number(db.prepare("INSERT INTO users (username, name, surname, password, approved) VALUES ('Outsider', 'Other', 'User', 'unused', 1)").run().lastInsertRowid);
const menu = db.prepare("SELECT name, price FROM menu LIMIT 1").get() as { name: string; price: number };

const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve, reject) => { server.once("listening", resolve); server.once("error", reject); });
const address = server.address();
assert.ok(address && typeof address !== "string");
const base = `http://127.0.0.1:${address.port}/api/orders`;
async function request(path: string, method = "GET", body?: unknown, id: number | null = userId) {
  return fetch(base + path, { method, headers: {
    "Content-Type": "application/json",
    ...(id === null ? {} : { Authorization: `Bearer ${signToken({ id, username: "test", role: "user" })}` }),
  }, body: body === undefined ? undefined : JSON.stringify(body) });
}
try {
  orderService.saveOrder(userId, "ReviewTest", "admin", [{ item: menu.name, quantity: 1 }]);
  orderService.updatePaymentStatus(userId, "user", userId, true);
  orderService.saveOrder(userId, "ReviewTest", "admin", [{ item: menu.name, quantity: 1 }], "Not değişti");
  assert.equal(orderRepo.findByUserId(userId)?.is_paid, 1, "Note-only edits preserve payment");
  orderService.saveOrder(userId, "ReviewTest", "admin", [{ item: menu.name, quantity: 2 }]);
  assert.equal(orderRepo.findByUserId(userId)?.is_paid, 0, "Increased total clears payment");
  orderService.updatePaymentStatus(userId, "user", userId, true);
  orderService.saveOrder(userId, "ReviewTest", "admin", [{ item: menu.name, quantity: 1 }]);
  assert.equal(orderRepo.findByUserId(userId)?.is_paid, 0, "Decreased total needs reconciliation too");
  assert.equal((await request(`/${userId}/payment`, "PATCH", { isPaid: "false" })).status, 400);

  const order = orderRepo.getAll()[0];
  const html = renderToStaticMarkup(React.createElement(Summary, { orders: [order], menu: [{ id: 1, name: menu.name, price: 999, active: true }] })).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  assert.ok(html.includes(`Toplam Tutar ₺${order.totalPrice.toFixed(2)}`));
  assert.ok(!html.includes("999"), "Changed menu prices must not leak into saved order totals");
  const discounted = { ...order, totalPrice: 10.55, discountPercent: 50, isPaid: 1 };
  const discountedHtml = renderToStaticMarkup(React.createElement(Summary, { orders: [discounted] })).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ");
  assert.ok(discountedHtml.includes("Toplam Tutar ₺10.55"));
  assert.ok(discountedHtml.includes("Ödenen Tutar ₺10.55"));

  const season = db.prepare("SELECT id FROM game_seasons LIMIT 1").get() as { id: number };
  const spin = db.prepare("INSERT INTO game_reward_spins (user_id, season_id, score_date, outcome_percent) VALUES (?, ?, '2099-01-01', 10)").run(userId, season.id);
  const activeOrder = orderRepo.findByUserId(userId)!;
  db.prepare("INSERT INTO game_coupons (user_id, season_id, source_spin_id, code, discount_percent, expires_on, applied_order_id) VALUES (?, ?, ?, 'TEST', 10, '2099-01-02', ?)").run(userId, season.id, spin.lastInsertRowid, activeOrder.id);
  const statsBefore = db.prepare("SELECT score FROM users WHERE id = ?").get(userId);
  db.exec("CREATE TEMP TRIGGER test_archive_failure BEFORE DELETE ON orders BEGIN SELECT RAISE(ABORT, 'intentional archive failure'); END;");
  assert.throws(() => orderService.archiveOrders(), /intentional archive failure/);
  assert.deepEqual(db.prepare("SELECT score FROM users WHERE id = ?").get(userId), statsBefore);
  assert.equal((db.prepare("SELECT COUNT(*) AS n FROM order_history").get() as { n: number }).n, 0);
  assert.equal((db.prepare("SELECT used_at FROM game_coupons WHERE code = 'TEST'").get() as { used_at: string | null }).used_at, null);
  assert.ok(orderRepo.findByUserId(userId));
  db.exec("DROP TRIGGER test_archive_failure");
  orderService.archiveOrders();
  assert.equal(orderRepo.getAll().length, 0);
  assert.ok((db.prepare("SELECT used_at FROM game_coupons WHERE code = 'TEST'").get() as { used_at: string }).used_at);
  orderService.archiveOrders();
  assert.equal((db.prepare("SELECT COUNT(*) AS n FROM order_history").get() as { n: number }).n, 1);

  const meals = await (await request("/reviews/me")).json();
  assert.equal(meals.length, 1);
  assert.equal(meals[0].review, null);
  const path = `/history/${meals[0].historyId}/review`;
  assert.equal((await request(path, "PUT", { rating: 5, comment: "Lezzetli" }, null)).status, 401);
  assert.equal((await request(path, "PUT", { rating: 5, userId }, outsider)).status, 403);
  for (const rating of [0, 6, 1.5, "5", true]) assert.equal((await request(path, "PUT", { rating })).status, 400);
  assert.equal((await request(path, "PUT", { rating: 4, comment: "x".repeat(1001) })).status, 400);
  assert.equal((await request("/history/999999/review", "PUT", { rating: 4 })).status, 404);
  assert.equal((await request(path, "PUT", { rating: 5, comment: " Lezzetli " })).status, 200);
  assert.equal((await request(path, "PUT", { rating: 4, comment: "Düzenlendi" })).status, 200);
  const updated = await (await request("/reviews/me")).json();
  assert.equal(updated[0].count, 1);
  assert.equal(updated[0].average, 4);
  assert.equal(updated[0].review.comment, "Düzenlendi");
  assert.deepEqual(await (await request("/reviews/me", "GET", undefined, outsider)).json(), []);
  console.log("✅ Stored totals, payment edits, archive rollback/commit and authenticated meal reviews passed.");
  console.log(`Isolated database: ${process.env.FOODY_DATA_DIR}`);
} finally {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  db.close();
}
