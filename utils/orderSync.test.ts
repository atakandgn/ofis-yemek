import assert from "node:assert/strict";
import type { Order } from "../types";
import { normalizeOrdersSnapshot } from "./orderSync";

const order = (
  userId: number,
  updatedAt: string,
  quantity: number | string,
): Order => ({
  userId,
  name: `user-${userId}`,
  choices: [{ item: "Tavuk Döner", quantity: quantity as number }],
  totalPrice: 100,
  createdAt: updatedAt,
  updatedAt,
  equippedBadge: null,
});

const normalized = normalizeOrdersSnapshot([
  order(1, "2026-09-11T08:00:00.000Z", 1),
  order(1, "2026-09-11T09:00:00.000Z", "2"),
  {
    ...order(2, "2026-09-11T09:00:00.000Z", 1),
    choices: [
      { item: "Ayran", quantity: 1 },
      { item: "Ayran", quantity: 2 },
    ],
  },
]);

assert.equal(normalized.length, 2, "Her kullanıcı yalnızca bir kez bulunmalı");
assert.equal(normalized.find((item) => item.userId === 1)?.choices[0]?.quantity, 2);
assert.deepEqual(normalized.find((item) => item.userId === 2)?.choices, [
  { item: "Ayran", quantity: 3 },
]);

console.log("✅ Sipariş anlık görüntüsü senkronizasyon testleri başarılı");
