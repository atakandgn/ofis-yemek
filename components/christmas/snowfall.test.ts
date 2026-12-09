import assert from "node:assert/strict";
import { createFlakes, flakeCountFor, shouldAnimateSnow, stepFlakes, type Flake } from "./snowfall";

const seeded = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647;
const flake = (over: Partial<Flake>): Flake => ({ x: 100, y: 100, r: 2, vy: 0, sway: 0, phase: 0, alpha: 1, ...over });

// Tanecik sayısı ekran alanıyla ölçeklenir ve 30-90 arasında kalır (dar telefon ... 4K)
assert.equal(flakeCountFor(320, 480), 30);
assert.equal(flakeCountFor(1440, 900), 65);
assert.equal(flakeCountFor(3840, 2160), 90);

// Aynı tohum aynı kar; yarıçap 1-3 px, ekran içinde, hepsi düşer ve görünür
const flakes = createFlakes(65, 1440, 900, seeded(7));
assert.deepEqual(flakes, createFlakes(65, 1440, 900, seeded(7)));
assert.equal(flakes.length, 65);
assert.ok(flakes.every((f) => f.r >= 1 && f.r <= 3 && f.x >= 0 && f.x <= 1440 && f.y >= 0 && f.y <= 900));
assert.ok(flakes.every((f) => f.vy > 0 && f.alpha >= 0.45 && f.alpha <= 0.9));

// Bir adım: taneciğin y'si tam vy*dt kadar artar; alttan çıkan -r ile yukarıdan girer
const before = flakes.map((f) => ({ ...f }));
stepFlakes(flakes, 0.5, 1440, 900, 0, seeded(3));
flakes.forEach((f, i) => {
  const b = before[i];
  if (b.y + b.vy * 0.5 <= 900 + b.r) assert.ok(Math.abs(f.y - (b.y + b.vy * 0.5)) < 1e-9, `tanecik ${i} düşmedi`);
  else assert.equal(f.y, -b.r, `tanecik ${i} yukarıdan girmedi`);
});

// Yatay sallanma: faz π/2 ve t=0'da sağa sway*dt kadar kayar
const swaying = [flake({ sway: 10, phase: Math.PI / 2 })];
stepFlakes(swaying, 0.1, 320, 480, 0, () => 0.5);
assert.ok(Math.abs(swaying[0].x - 101) < 1e-9);

// Kenar sarma: sol dışı sağdan, sağ dışı soldan girer; alt dışı yukarıdan ve rastgele x ile girer
const edge = [flake({ x: -5 }), flake({ x: 330 }), flake({ y: 481, vy: 50 })];
stepFlakes(edge, 0.1, 320, 480, 0, () => 0.5);
assert.equal(edge[0].x, 322);
assert.equal(edge[1].x, -2);
assert.equal(edge[2].y, -2);
assert.equal(edge[2].x, 160);

// Uzun süre sonra bile hiçbir tanecik ekran dışında kalmaz (320x480)
const long = createFlakes(80, 320, 480, seeded(9));
for (let i = 0; i < 10_000; i++) stepFlakes(long, 1 / 60, 320, 480, i / 60, seeded(i + 1));
assert.ok(long.every((f) => f.y >= -f.r && f.y <= 480 + f.r && f.x >= -f.r && f.x <= 320 + f.r));

// Azaltılmış hareket ve gizli sekmede çizilmez
assert.equal(shouldAnimateSnow({ reducedMotion: false, hidden: false }), true);
assert.equal(shouldAnimateSnow({ reducedMotion: true, hidden: false }), false);
assert.equal(shouldAnimateSnow({ reducedMotion: false, hidden: true }), false);

console.log("snowfall: ok");
