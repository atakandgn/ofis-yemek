import assert from "node:assert/strict";
import { BULB_COLORS, BULB_HEIGHT, LIGHT_STRING_HEIGHT, bulbCountFor, buildLightString } from "./lightStringGeometry";

// Ampul sayısı genişlikle artar ve 12-16 arasında kalır
assert.deepEqual([320, 768, 1024, 1920, 3840].map(bulbCountFor), [12, 12, 13, 16, 16]);

// Yay sayısı: her genişlikte path'teki Q parçası sayısı (genişlik/200, 2-8 arası)
const arcs = (path: string) => (path.match(/ Q /g) ?? []).length;
assert.deepEqual([320, 400, 1440, 3840].map((w) => arcs(buildLightString(w).path)), [2, 2, 7, 8]);

for (const w of [320, 400, 768, 1440, 3840]) {
  const g = buildLightString(w);
  assert.equal(g.width, w);
  assert.equal(g.height, LIGHT_STRING_HEIGHT);
  assert.ok(g.height <= 28, "ışık dizisi 28 px'i geçmemeli");
  assert.equal(g.bulbs.length, bulbCountFor(w));
  assert.ok(g.path.startsWith("M 0 2 Q ") && g.path.endsWith(` ${w} 2`), `tel ${w} px boyunca uzanmalı`);
  // her ampul ekranın içinde ve şeridin içinde kalır
  assert.ok(g.bulbs.every((b) => b.x > 0 && b.x < w && b.y >= 0 && b.y + BULB_HEIGHT <= LIGHT_STRING_HEIGHT));
  // soldan sağa sıralı
  assert.ok(g.bulbs.every((b, i) => i === 0 || b.x > g.bulbs[i - 1].x));
  // dört renk de görünür ve sırayla tekrar eder; gecikmeler farklı ve 2.4 sn içinde
  const colors = g.bulbs.map((b) => b.color);
  assert.deepEqual(new Set(colors), new Set(BULB_COLORS));
  assert.ok(colors.every((c, i) => i < 4 || c === colors[i - 4]));
  assert.ok(g.bulbs.every((b) => b.delay >= 0 && b.delay < 2.4));
  assert.ok(new Set(g.bulbs.map((b) => b.delay)).size > g.bulbs.length / 2);
}

// Dar ekranda ampuller üst üste binmez
const narrow = buildLightString(320).bulbs;
assert.ok(narrow.every((b, i) => i === 0 || b.x - narrow[i - 1].x >= 18));

// Tel sarkar ve ampuller teli izler: yay ortasındakiler, yay uçlarındakilerden belirgin aşağıda asılır
const ys = buildLightString(400).bulbs.map((b) => b.y);
assert.ok(Math.max(...ys) - Math.min(...ys) >= 5, "tel düz görünüyor");

// Aynı genişlik her zaman aynı çizimi verir; sıfır genişlik güvenli ve boştur
assert.deepEqual(buildLightString(1440), buildLightString(1440));
assert.deepEqual(buildLightString(0).bulbs, []);

console.log("lightString: ok");
