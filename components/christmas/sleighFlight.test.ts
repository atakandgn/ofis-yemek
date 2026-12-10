import assert from "node:assert/strict";
import {
  FIRST_FLIGHT_DELAY_MS,
  MAX_FLIGHT_GAP_MS,
  MIN_FLIGHT_GAP_MS,
  flightKindFor,
  nextFlightDelay,
  planFlight,
} from "./sleighFlight";

const fixed = (value: number) => () => value;

// İlk uçuş sabit kısa gecikmeyle, sonrakiler aralık içinde.
assert.equal(FIRST_FLIGHT_DELAY_MS, 2_500);
assert.equal(MIN_FLIGHT_GAP_MS, 4_000);
assert.equal(MAX_FLIGHT_GAP_MS, 9_000);
assert.equal(nextFlightDelay(0, fixed(0.9)), FIRST_FLIGHT_DELAY_MS);
assert.equal(nextFlightDelay(1, fixed(0)), MIN_FLIGHT_GAP_MS);
assert.equal(nextFlightDelay(5, fixed(0.999999)), MAX_FLIGHT_GAP_MS);

// Santa çoğunlukta; her beş uçuştan biri renkli geyik sürüsü.
assert.deepEqual(
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(flightKindFor),
  [
    "sleigh",
    "sleigh",
    "sleigh",
    "sleigh",
    "herd",
    "sleigh",
    "sleigh",
    "sleigh",
    "sleigh",
    "herd",
  ],
);

// Her rota farklı kenarlarda başlar ve biter; bütün kenarlar başlangıç olarak kullanılabilir.
const routes = [0, 0.25, 0.5, 0.75].map((value, index) => planFlight(index, fixed(value)));
assert.deepEqual(
  routes.map((flight) => flight.from.edge),
  ["left", "right", "top", "bottom"],
);
for (const flight of routes) {
  assert.notEqual(flight.from.edge, flight.to.edge);
}

// Rota koordinatları ekran dışında başlar/biter; ekran içindeki eksenler değişken kalır.
for (const r of [0, 0.5, 0.999999]) {
  const sleigh = planFlight(2, fixed(r));
  assert.ok(sleigh.from.xVw >= -100 && sleigh.from.xVw <= 200);
  assert.ok(sleigh.from.yVh >= -100 && sleigh.from.yVh <= 120);
  assert.ok(sleigh.to.xVw >= -100 && sleigh.to.xVw <= 200);
  assert.ok(sleigh.to.yVh >= -100 && sleigh.to.yVh <= 120);
  assert.ok(sleigh.durationMs >= 10_000 && sleigh.durationMs <= 13_000);

  const herd = planFlight(4, fixed(r));
  assert.ok(herd.durationMs >= 7_000 && herd.durationMs <= 9_000);
}

console.log("✅ Noel Baba uçuş planı testleri başarılı");
