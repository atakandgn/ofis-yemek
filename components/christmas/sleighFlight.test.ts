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
assert.equal(nextFlightDelay(0, fixed(0.9)), FIRST_FLIGHT_DELAY_MS);
assert.equal(nextFlightDelay(1, fixed(0)), MIN_FLIGHT_GAP_MS);
assert.equal(nextFlightDelay(5, fixed(0.999999)), MAX_FLIGHT_GAP_MS);

// Her üç uçuştan biri geyik sürüsü.
assert.deepEqual(
  [0, 1, 2, 3, 4, 5].map(flightKindFor),
  ["sleigh", "herd", "sleigh", "sleigh", "herd", "sleigh"],
);

// İlk uçuş rastgele ne çıkarsa çıksın soldan sağa.
assert.equal(planFlight(0, fixed(0.9)).direction, "ltr");
assert.equal(planFlight(3, fixed(0.1)).direction, "ltr");
assert.equal(planFlight(3, fixed(0.9)).direction, "rtl");

// Konum ve süre sınırları.
for (const r of [0, 0.5, 0.999999]) {
  const sleigh = planFlight(2, fixed(r));
  assert.ok(sleigh.topVh >= 12 && sleigh.topVh <= 32, `kızak yüksekliği ${sleigh.topVh}`);
  assert.ok(sleigh.durationMs >= 10_000 && sleigh.durationMs <= 13_000);

  const herd = planFlight(1, fixed(r));
  assert.ok(herd.topVh >= 6 && herd.topVh <= 16, `sürü yüksekliği ${herd.topVh}`);
  assert.ok(herd.durationMs >= 7_000 && herd.durationMs <= 9_000);
}

console.log("✅ Noel Baba uçuş planı testleri başarılı");
