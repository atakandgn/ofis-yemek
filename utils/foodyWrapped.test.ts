import assert from "node:assert/strict";
import type { PersonalOrderHistoryEntry } from "../types";
import { availablePeriods, buildWrapped, previousMonth, wrappedShareText } from "./foodyWrapped";

const entry = (
  id: number,
  date: string,
  choices: Array<[string, number]>,
  totalPrice: number,
  restaurantName: string | null = "Dönerci",
): PersonalOrderHistoryEntry => ({
  id,
  date,
  choices: choices.map(([item, quantity]) => ({ item, quantity })),
  totalPrice,
  note: null,
  restaurantName,
});

const history = [
  entry(4, "2026-11-19T13:53:43.800Z", [["1.5  Tavuk Döner", 1], ["Ayran", 2]], 370),
  entry(3, "2026-11-02T10:00:00.000Z", [["1.5 Tavuk Döner", 1]], 250, "Pideci"),
  entry(2, "2026-09-14T13:28:19.165Z", [["Et Döner", 1], ["ayran", 1]], 310),
  entry(1, "2025-12-30T10:00:00.000Z", [["Kola", 1]], 60, null),
];

const nov = buildWrapped(history, { kind: "month", year: 2026, month: 10 });
assert.equal(nov.orderCount, 2);
assert.equal(nov.totalSpent, 620);
assert.equal(nov.totalItems, 4);
assert.equal(nov.ayranCount, 2);
// Fazladan boşluklu ürün adı aynı ürün sayılır.
assert.deepEqual(nov.favoriteItem, { name: "1.5 Tavuk Döner", count: 2 });
assert.equal(nov.biggestOrder, 370);

const year = buildWrapped(history, { kind: "year", year: 2026 });
assert.equal(year.orderCount, 3);
assert.equal(year.ayranCount, 3);
assert.deepEqual(year.topRestaurant, { name: "Dönerci", count: 2 });

const empty = buildWrapped(history, { kind: "month", year: 2026, month: 0 });
assert.equal(empty.orderCount, 0);
assert.equal(empty.favoriteItem, null);

assert.deepEqual(availablePeriods(history), [
  { kind: "year", year: 2026 },
  { kind: "year", year: 2025 },
  { kind: "month", year: 2026, month: 10 },
  { kind: "month", year: 2026, month: 8 },
  { kind: "month", year: 2025, month: 11 },
]);

assert.deepEqual(previousMonth(new Date(2027, 0, 5)), { kind: "month", year: 2026, month: 11 });

const text = wrappedShareText(nov, { kind: "month", year: 2026, month: 10 }, "Ayşe");
assert.match(text, /Foody Wrapped Kasım 2026/);
assert.match(text, /2 ayran/);

console.log("✅ Foody Wrapped testleri başarılı");
