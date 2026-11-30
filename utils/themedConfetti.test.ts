import assert from "node:assert/strict";
import { CHRISTMAS_CONFETTI_COLORS, themedConfettiColors } from "./themedConfetti";

const xmas = { dataset: { theme: "christmas" } };
const plain = { dataset: {} as Record<string, string | undefined> };

const hue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return -1; // beyaz/gri: tonu yok
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};

// Noel'de, çağıranın verdiği renkler ne olursa olsun konfeti kırmızı, yeşil, altın ve beyazdır
const defaults = ["#10b981", "#0ea5e9", "#fbbf24", "#f43f5e"];
const themed = themedConfettiColors(defaults, xmas);
const hues = themed.map(hue);
assert.ok(hues.some((h) => h >= 345 || (h >= 0 && h <= 10)), "kırmızı yok");
assert.ok(hues.some((h) => h >= 120 && h <= 170), "yeşil yok");
assert.ok(hues.some((h) => h >= 35 && h <= 55), "altın yok");
assert.ok(hues.includes(-1), "beyaz yok");
assert.ok(themed.every((c) => /^#[0-9a-f]{6}$/.test(c)));
assert.notDeepEqual(themed, defaults);
assert.deepEqual(defaults, ["#10b981", "#0ea5e9", "#fbbf24", "#f43f5e"], "çağıranın dizisi değişmemeli");
assert.deepEqual(themedConfettiColors(undefined, xmas), themed);
assert.deepEqual(themed, [...CHRISTMAS_CONFETTI_COLORS]);

// Noel dışında çağıranın renkleri aynen (aynı dizi) döner; renk verilmediyse undefined, böylece canvas-confetti varsayılanını kullanır
assert.equal(themedConfettiColors(defaults, plain), defaults);
assert.equal(themedConfettiColors(undefined, plain), undefined);

// Tarayıcı olmayan ortamda (Node'da document yok) Noel sayılmaz
assert.equal(themedConfettiColors(defaults), defaults);
assert.equal(themedConfettiColors(), undefined);

console.log("themedConfetti: ok");
