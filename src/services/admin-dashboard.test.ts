import assert from "node:assert/strict";
import type { OrderHistory } from "../repositories/history.repo.js";
import {
  buildOrdersCsv,
  buildTopProducts,
  buildTopUsers,
  resolveReportRange,
  summarizeDashboardHistories,
} from "./admin-dashboard.service.js";

const histories: OrderHistory[] = [
  {
    id: 1,
    date: "2026-08-26T21:30:00.000Z",
    restaurantId: 2,
    restaurantName: "Test; Restoran",
    totalAmount: 300,
    totalItems: 3,
    orders: [
      {
        userId: 7,
        name: 'Ayşe "Test"',
        choices: [
          { item: "Döner", quantity: 2, price: 100 },
          { item: "Ayran", quantity: 1, price: 100 },
        ],
        totalPrice: 300,
        createdAt: "2026-08-26T21:00:00.000Z",
        updatedAt: "2026-08-26T21:00:00.000Z",
        isPaid: 1,
        equippedBadge: null,
      },
    ],
  },
];

const summary = summarizeDashboardHistories(histories);
assert.deepEqual(summary, {
  archiveCount: 1,
  orderCount: 1,
  totalItems: 3,
  revenue: 300,
  averageBasket: 300,
  paymentRate: 100,
});
assert.equal(buildTopProducts(histories)[0].name, "Döner");
assert.equal(buildTopProducts(histories)[0].quantity, 2);
assert.equal(buildTopUsers(histories)[0].username, 'Ayşe "Test"');

const range = resolveReportRange(
  "2026-08-01",
  "2026-08-30",
  new Date("2026-08-27T12:00:00Z"),
);
assert.equal(range.days, 30);
assert.equal(range.previousFrom, "2026-07-02");
assert.equal(range.previousTo, "2026-07-31");
assert.throws(() => resolveReportRange("2025-01-01", "2026-08-30"));
assert.throws(() => resolveReportRange("2026-99-99", "2026-08-30"));

const csv = buildOrdersCsv(histories);
assert.ok(csv.startsWith("\uFEFF"), "CSV UTF-8 BOM ile başlamalı");
assert.ok(csv.includes('"Test; Restoran"'));
assert.ok(csv.includes('"Ayşe ""Test"""'), "Çift tırnaklar kaçırılmalı");

console.log("✅ Admin dashboard ve CSV testleri başarılı");
