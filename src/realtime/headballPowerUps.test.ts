import assert from "node:assert/strict";
import {
  BALL_RADIUS,
  EMPTY_HEADBALL_INPUT,
  FIELD_WIDTH,
  GOAL_PAUSE,
  GROUND_Y,
  MAX_BALL_SPEED,
  POWER_UP_DURATION,
  POWER_UP_TYPES,
  createHeadBallState,
  stepHeadBall,
  type HeadBallInput,
  type HeadBallState,
  type PowerUpType,
} from "./headballRules.js";

const IDLE: HeadBallInput = { ...EMPTY_HEADBALL_INPUT };
const idle = (): [HeadBallInput, HeadBallInput] => [{ ...IDLE }, { ...IDLE }];

function run(state: HeadBallState, seconds: number, inputs: [HeadBallInput, HeadBallInput] = idle()): void {
  for (let frame = 0; frame < Math.round(seconds * 60); frame += 1) stepHeadBall(state, inputs, 1 / 60);
}

function seeded(seed = 7): HeadBallState {
  const state = createHeadBallState(seed);
  state.players[1].x = FIELD_WIDTH - 40; // rakip yoldan çekilsin
  return state;
}

function giveEffect(state: HeadBallState, player: 0 | 1, type: PowerUpType): void {
  state.players[player].effects[type] = POWER_UP_DURATION[type];
}

function kickSpeed(effect?: PowerUpType): number {
  const state = seeded();
  state.spawnIn = 999;
  state.players[0].x = 300;
  state.ball.x = 352;
  state.ball.y = GROUND_Y + 10;
  if (effect) giveEffect(state, 0, effect);
  stepHeadBall(state, [{ ...IDLE, kick: true }, { ...IDLE }], 1 / 60);
  return Math.hypot(state.ball.vx, state.ball.vy);
}

// 1) Vuruş güçlendi; roket balonu daha da güçlendirir ama hız sınırını aşmaz.
{
  const normal = kickSpeed();
  const rocket = kickSpeed("rocket");
  assert.ok(normal > 950, `normal vuruş güçlü olmalı (${normal.toFixed(0)} px/sn)`);
  assert.ok(rocket > normal * 1.4, `roket vuruşu belirgin şekilde güçlü olmalı (${rocket.toFixed(0)} px/sn)`);
  assert.ok(rocket <= MAX_BALL_SPEED + 0.5, "roket vuruşu hız sınırını aşmamalı");
}

// 2) Güç balonları simetrik çift olarak, aynı türde doğar.
{
  const state = seeded(11);
  state.spawnIn = 0.05;
  run(state, 0.2);
  assert.equal(state.powerUps.length, 2, "iki balon doğmalı");
  const [a, b] = state.powerUps;
  assert.equal(a.type, b.type);
  assert.ok(POWER_UP_TYPES.includes(a.type));
  assert.ok(Math.abs(a.x + b.x - FIELD_WIDTH) < 0.01, "balonlar sahanın ortasına göre simetrik olmalı");
  assert.equal(a.y, b.y);
  assert.ok(a.y <= GROUND_Y && a.y >= GROUND_Y - 120, "balonlar zıplayınca erişilebilir yükseklikte olmalı");
  assert.ok(state.events.some((event) => event.type === "spawn"));
  // Aynı tohum aynı sonucu verir (sunucu tarafı deterministik).
  const twin = seeded(11);
  twin.spawnIn = 0.05;
  run(twin, 0.2);
  assert.deepEqual(twin.powerUps, state.powerUps);
}

// 3) Balonu toplayan etkiyi kazanır, balon kaybolur, olay yayınlanır.
for (const type of ["rocket", "speed", "jump"] as const) {
  const state = seeded();
  state.spawnIn = 999;
  state.powerUps = [{ id: 1, type, x: state.players[0].x + 20, y: GROUND_Y - 10, ttl: 9 }];
  run(state, 0.05);
  assert.equal(state.powerUps.length, 0, `${type} balonu toplanmalı`);
  assert.ok(state.players[0].effects[type] > POWER_UP_DURATION[type] - 0.2);
  assert.equal(state.players[1].effects[type], 0);
  const event = state.events.find((item) => item.type === "powerup");
  assert.equal(event?.player, 0);
  assert.equal(event?.power, type);
}

// 4) Buz balonu toplayanı değil rakibi yavaşlatır.
{
  const state = seeded();
  state.spawnIn = 999;
  state.players[1].x = 700;
  state.powerUps = [{ id: 1, type: "freeze", x: state.players[0].x, y: GROUND_Y, ttl: 9 }];
  run(state, 0.05);
  assert.equal(state.players[0].effects.freeze, 0, "toplayan donmamalı");
  assert.ok(state.players[1].effects.freeze > 3.5, "rakip donmalı");
  const before = state.players[1].x;
  run(state, 1, [{ ...IDLE }, { ...IDLE, left: true }]);
  const frozenTravel = before - state.players[1].x;
  assert.ok(frozenTravel > 100 && frozenTravel < 285 * 0.7 + 30, `donmuş oyuncu yavaş gitmeli (${frozenTravel.toFixed(0)} px)`);
}

// 5) Hız balonu hareketi hızlandırır.
{
  const travel = (boost: boolean) => {
    const state = seeded();
    state.spawnIn = 999;
    if (boost) giveEffect(state, 0, "speed");
    const start = state.players[0].x;
    run(state, 0.8, [{ ...IDLE, right: true }, { ...IDLE }]);
    return state.players[0].x - start;
  };
  assert.ok(travel(true) > travel(false) * 1.3, "hız balonu belirgin şekilde hızlandırmalı");
}

// 6) Mega zıplama çok daha yükseğe çıkarır.
{
  const apex = (boost: boolean) => {
    const state = seeded();
    state.spawnIn = 999;
    if (boost) giveEffect(state, 0, "jump");
    let top = GROUND_Y;
    for (let frame = 0; frame < 120; frame += 1) {
      stepHeadBall(state, [{ ...IDLE, jump: frame === 0 }, { ...IDLE }], 1 / 60);
      top = Math.min(top, state.players[0].y);
    }
    return GROUND_Y - top;
  };
  const normal = apex(false);
  const mega = apex(true);
  assert.ok(mega > normal * 1.8, `mega zıplama çok daha yüksek olmalı (${normal.toFixed(0)} → ${mega.toFixed(0)})`);
}

// 7) Etkiler ve balonlar süresi dolunca kalkar.
{
  const state = seeded();
  state.spawnIn = 999;
  giveEffect(state, 0, "freeze");
  state.powerUps = [{ id: 1, type: "speed", x: 450, y: GROUND_Y - 100, ttl: 0.3 }];
  run(state, POWER_UP_DURATION.freeze + 0.2);
  assert.equal(state.players[0].effects.freeze, 0);
  assert.equal(state.powerUps.length, 0, "süresi dolan balon kalkmalı");
}

// 8) Gol: kutlama boyunca oyuncular donuk, bitince etkiler ve balonlar temizlenir.
{
  const state = seeded();
  state.spawnIn = 999;
  giveEffect(state, 0, "speed");
  state.powerUps = [{ id: 1, type: "jump", x: 450, y: GROUND_Y - 60, ttl: 9 }];
  state.ball.x = 60;
  state.ball.y = 380;
  state.ball.vx = -400;
  let scorer: number | null = null;
  for (let frame = 0; frame < 120 && scorer === null; frame += 1) {
    scorer = stepHeadBall(state, idle(), 1 / 60);
  }
  assert.equal(scorer, 1);
  const frozenAt = state.players[0].x;
  run(state, 1, [{ ...IDLE, right: true }, { ...IDLE }]);
  assert.equal(state.players[0].x, frozenAt, "kutlama sırasında oyuncular hareket edememeli");
  assert.equal(state.pendingReset, true);
  assert.ok(state.ball.x < 70, "top kutlama boyunca ağda kalmalı");
  run(state, GOAL_PAUSE, idle());
  assert.equal(state.pendingReset, false);
  assert.equal(state.resetIn, 0, "bekleme bitince oyun yeniden başlamalı");
  assert.equal(state.ball.x, FIELD_WIDTH / 2);
  assert.equal(state.powerUps.length, 0);
  assert.equal(state.players[0].effects.speed, 0);
  assert.equal(state.round, 1);
  // Yeniden başlayınca oyuncular tekrar oynayabilir.
  const resume = state.players[0].x;
  run(state, 0.3, [{ ...IDLE, right: true }, { ...IDLE }]);
  assert.ok(state.players[0].x > resume + 20);
}

// 9) Olaylar: sıra numaralı, sınırlı sayıda ve doğru türde.
{
  const state = seeded();
  state.spawnIn = 999;
  state.players[0].x = 300;
  state.ball.x = 352;
  state.ball.y = GROUND_Y + 10;
  stepHeadBall(state, [{ ...IDLE, kick: true }, { ...IDLE }], 1 / 60);
  const kick = state.events.find((event) => event.type === "kick");
  assert.ok(kick, "vuruş olayı yayınlanmalı");
  assert.equal(kick?.player, 0);

  const miss = seeded();
  miss.spawnIn = 999;
  stepHeadBall(miss, [{ ...IDLE, kick: true }, { ...IDLE }], 1 / 60);
  assert.ok(miss.events.some((event) => event.type === "swing"), "boşa savrulan vuruş 'swing' olayı vermeli");
  assert.ok(!miss.events.some((event) => event.type === "kick"));

  const bounce = seeded();
  bounce.spawnIn = 999;
  bounce.ball.x = 450;
  bounce.ball.y = 200;
  bounce.ball.vy = 600;
  run(bounce, 1);
  assert.ok(bounce.events.some((event) => event.type === "bounce"), "yere çarpan top 'bounce' olayı vermeli");

  const header = seeded();
  header.spawnIn = 999;
  header.players[0].x = 300;
  header.ball.x = 300;
  header.ball.y = header.players[0].y - 90;
  header.ball.vy = 500;
  run(header, 0.4);
  assert.ok(header.events.some((event) => event.type === "touch"), "kafaya çarpan top 'touch' olayı vermeli");

  const seqs = state.events.map((event) => event.seq);
  assert.deepEqual([...seqs].sort((a, b) => a - b), seqs, "olay numaraları artan sırada olmalı");
  const noisy = seeded();
  for (let frame = 0; frame < 600; frame += 1) {
    noisy.ball.x = 450;
    noisy.ball.y = 395;
    noisy.ball.vy = 800;
    stepHeadBall(noisy, idle(), 1 / 60);
  }
  assert.ok(noisy.events.length <= 10, "olay listesi sınırlı kalmalı");
  assert.ok(noisy.eventSeq > noisy.events.length, "eski olaylar atılmalı ama sayaç artmalı");
}

// 10) Güç balonlarıyla rastgele stres: sınırlar ve sonlu değerler korunur.
{
  let seed = 99;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const pick = (): HeadBallInput => ({ left: random() < 0.4, right: random() < 0.4, jump: random() < 0.3, kick: random() < 0.25 });
  let pickups = 0;
  for (let match = 0; match < 6; match += 1) {
    const state = createHeadBallState(match + 1);
    state.spawnIn = 1;
    let held: [HeadBallInput, HeadBallInput] = [pick(), pick()];
    for (let frame = 0; frame < 4000; frame += 1) {
      if (random() < 0.1) held = [pick(), pick()];
      const before = state.powerUps.length;
      stepHeadBall(state, held, 1 / 60);
      if (state.powerUps.length < before) pickups += 1;
      for (const player of state.players) {
        assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y));
        for (const type of POWER_UP_TYPES) {
          assert.ok(player.effects[type] >= 0 && player.effects[type] <= POWER_UP_DURATION[type] + 1e-6);
        }
      }
      assert.ok(Number.isFinite(state.ball.x) && Number.isFinite(state.ball.y));
      assert.ok(Math.hypot(state.ball.vx, state.ball.vy) <= MAX_BALL_SPEED + 0.5);
      assert.ok(state.ball.y <= 420 - BALL_RADIUS + 0.01);
      assert.ok(state.powerUps.length <= 2);
    }
  }
  assert.ok(pickups > 0, "stres testinde en az bir balon toplanmalı");
}

console.log("✅ Kafa Topu güç balonları, gol kutlaması ve olay testleri başarılı");
