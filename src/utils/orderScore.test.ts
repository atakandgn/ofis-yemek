import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calculateOrderScore } from "./orderScore.js";

assert.equal(calculateOrderScore({ total_orders: 0, total_spent: 0 }), 0);
assert.equal(calculateOrderScore({ total_orders: 4, total_spent: 1200 }), 4 * 15 + 120);
assert.equal(calculateOrderScore({ total_orders: 1, total_spent: 85 }), 23.5);

// Puan formülü başka bir yerde elle yazılmasın (eskiden ×10 ve ×15 karışmıştı).
for (const file of ["../services/order.service.ts", "../db/index.ts"]) {
  const source = readFileSync(new URL(file, import.meta.url), "utf8");
  assert.doesNotMatch(source, /total_orders\s*\*\s*\d+/, `${file} puanı elle hesaplıyor`);
}

console.log("✅ Sipariş puanı testleri başarılı");
