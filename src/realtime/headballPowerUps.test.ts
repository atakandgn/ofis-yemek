import assert from "node:assert/strict";
import {
  BALL_RADIUS,
  EMPTY_HEADBALL_INPUT,
  FIELD_WIDTH,
  FLOOR_Y,
  GOAL_PAUSE,
  GOAL_TOP,
  GROUND_Y,
  KICKOFF_FREEZE,
  MAX_BALL_SPEED,
  PLAYER_RADIUS,
  POWER_UP_DURATION,
  POWER_UP_TYPES,
  RIVAL_POWER_UPS,
  SERVE_Y,
  createHeadBallState,
  startMatch,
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
  state.spawnIn = 999;
  return state;
}

function giveEffect(state: HeadBallState, player: 0 | 1, type: PowerUpType): void {
  state.players[player].effects[type] = POWER_UP_DURATION[type];
}

function kickSpeed(effect?: PowerUpType): number {
  const state = seeded();
  state.players[0].x = 300;
  state.ball.x = 352;
  state.ball.y = GROUND_Y + 10;
  if (effect) giveEffect(state, 0, effect);
  for (let frame = 0; frame < 20 && !state.events.some((event) => event.type === "kick"); frame += 1) {
    stepHeadBall(state, [{ ...IDLE, kick: true }, { ...IDLE }], 1 / 60);
  }
  return Math.hypot(state.ball.vx, state.ball.vy);
}

// 1) Vuruş güçlü; roket balonu daha da güçlendirir ama hız sınırını aşmaz.
{
  const normal = kickSpeed();
  const rocket = kickSpeed("rocket");
  assert.ok(normal > 950, `normal vuruş güçlü olmalı (${normal.toFixed(0)} px/sn)`);
  assert.ok(rocket > normal * 1.4, `roket vuruşu belirgin şekilde güçlü olmalı (${rocket.toFixed(0)} px/sn)`);
  assert.ok(rocket <= MAX_BALL_SPEED + 0.5, "roket vuruşu hız sınırını aşmamalı");
}

// 2) Balonlar tek tek, rastgele aralıklarla doğar; öncekiler dururken yenisi gelebilir (en çok 3).
{
  const state = createHeadBallState(11);
  state.players[0].y = GROUND_Y; // oyuncular kıpırdamasın
  const spawnTimes: number[] = [];
  let maxAlive = 0;
  let overlapSeen = false;
  let lastCount = 0;
  for (let frame = 0; frame < 60 * 60; frame += 1) {
    // Oyuncuları balonlardan uzak bir köşede tut (kimse toplamasın).
    state.players[0].x = 40;
    state.players[0].y = FLOOR_Y - state.players[0].r;
    state.players[1].x = FIELD_WIDTH - 40;
    stepHeadBall(state, idle(), 1 / 60);
    const spawned = state.events.filter((event) => event.type === "spawn").length;
    if (state.powerUps.length > lastCount) {
      spawnTimes.push(frame / 60);
      if (lastCount > 0) overlapSeen = true;
    }
    lastCount = state.powerUps.length;
    maxAlive = Math.max(maxAlive, state.powerUps.length);
    assert.ok(spawned >= 0);
  }
  assert.ok(spawnTimes.length >= 4, `bir dakikada birkaç balon doğmalı (${spawnTimes.length})`);
  assert.ok(maxAlive <= 3, "aynı anda en çok 3 balon olmalı");
  assert.ok(overlapSeen, "bir balon dururken diğeri de doğabilmeli");
  const gaps = spawnTimes.slice(1).map((time, index) => time - spawnTimes[index]);
  const distinct = new Set(gaps.map((gap) => gap.toFixed(1)));
  assert.ok(distinct.size >= 3, `doğma aralıkları rastgele olmalı (${gaps.map((gap) => gap.toFixed(1)).join(", ")})`);
  for (const gap of gaps) assert.ok(gap >= 3.4 && gap <= 11.6, `aralık makul olmalı (${gap.toFixed(1)} sn)`);
  for (const orb of state.powerUps) {
    assert.ok(orb.y <= GROUND_Y && orb.y >= GROUND_Y - 120, "balon zıplayınca erişilebilir yükseklikte olmalı");
  }
  // Aynı tohum aynı sonucu verir (sunucu tarafı deterministik).
  const a = createHeadBallState(5);
  const b = createHeadBallState(5);
  run(a, 20);
  run(b, 20);
  assert.deepEqual(a.powerUps, b.powerUps);
}

// 3) Bir balonu yalnızca bir kişi alır (ikisi de değse bile en yakındaki).
{
  const state = seeded();
  state.players[0].x = 400;
  state.players[1].x = 470;
  state.powerUps = [{ id: 1, type: "speed", x: 430, y: GROUND_Y - 10, ttl: 9 }];
  run(state, 0.05);
  assert.equal(state.powerUps.length, 0);
  assert.ok(state.players[0].effects.speed > 0, "en yakın oyuncu balonu almalı");
  assert.equal(state.players[1].effects.speed, 0, "diğer oyuncu aynı balondan güç almamalı");
  assert.equal(state.events.filter((event) => event.type === "powerup").length, 1);
}

// 4) Hangi balon kimi etkiler: kendi güçleri toplayana, kötü güçler rakibe.
for (const type of POWER_UP_TYPES) {
  const state = seeded();
  state.players[1].x = 700;
  state.powerUps = [{ id: 1, type, x: state.players[0].x + 15, y: GROUND_Y - 10, ttl: 9 }];
  run(state, 0.05);
  assert.equal(state.powerUps.length, 0, `${type} balonu toplanmalı`);
  const hitsRival = RIVAL_POWER_UPS.includes(type);
  const target = state.players[hitsRival ? 1 : 0];
  const other = state.players[hitsRival ? 0 : 1];
  assert.ok(target.effects[type] > POWER_UP_DURATION[type] - 0.2, `${type} doğru oyuncuya uygulanmalı`);
  assert.equal(other.effects[type], 0);
  const event = state.events.find((item) => item.type === "powerup");
  assert.equal(event?.player, 0, "olay balonu toplayanı göstermeli");
  assert.equal(event?.power, type);
}

// 5) Hız / buz / mega zıplama
{
  const travel = (effect?: PowerUpType) => {
    const state = seeded();
    if (effect) giveEffect(state, 0, effect);
    const start = state.players[0].x;
    run(state, 0.8, [{ ...IDLE, right: true }, { ...IDLE }]);
    return state.players[0].x - start;
  };
  const normal = travel();
  assert.ok(travel("speed") > normal * 1.3, "hız balonu belirgin şekilde hızlandırmalı");
  assert.ok(travel("freeze") < normal * 0.6, "buz yavaşlatmalı");
  assert.ok(travel("reverse") < 0, "ters kontrolde sağa basınca sola gitmeli");

  const apex = (boost: boolean) => {
    const state = seeded();
    if (boost) giveEffect(state, 0, "jump");
    let top = GROUND_Y;
    for (let frame = 0; frame < 120; frame += 1) {
      stepHeadBall(state, [{ ...IDLE, jump: frame === 0 }, { ...IDLE }], 1 / 60);
      top = Math.min(top, state.players[0].y);
    }
    return GROUND_Y - top;
  };
  assert.ok(apex(true) > apex(false) * 1.8, "mega zıplama çok daha yüksek olmalı");
}

// 6) Dev Kafa büyütür, Mini Rakip küçültür; oyuncu zemine oturur; süre bitince eski boy.
{
  const state = seeded();
  giveEffect(state, 0, "giant");
  giveEffect(state, 1, "shrink");
  run(state, 0.5);
  const [giant, mini] = state.players;
  assert.ok(Math.abs(giant.r - PLAYER_RADIUS * 1.45) < 0.5, `dev kafa büyümeli (r=${giant.r.toFixed(1)})`);
  assert.ok(Math.abs(mini.r - PLAYER_RADIUS * 0.65) < 0.5, `mini rakip küçülmeli (r=${mini.r.toFixed(1)})`);
  assert.ok(Math.abs(giant.y - (FLOOR_Y - giant.r)) < 0.01 && giant.grounded, "dev kafa zemine oturmalı");
  run(state, 0.5);
  assert.ok(Math.abs(mini.y - (FLOOR_Y - mini.r)) < 0.01, "küçülen oyuncu zemine inmeli");
  // Dev kafa topa daha büyük bir yüzeyle çarpar.
  state.ball.x = giant.x + 40;
  state.ball.y = giant.y - 20;
  state.ball.vx = 0;
  state.ball.vy = 0;
  run(state, 0.02);
  assert.ok(Math.hypot(state.ball.x - giant.x, state.ball.y - giant.y) >= giant.r + BALL_RADIUS - 1, "top dev kafanın içinde kalmamalı");
  run(state, POWER_UP_DURATION.giant);
  assert.ok(Math.abs(state.players[0].r - PLAYER_RADIUS) < 0.01, "etki bitince normal boy");
  assert.ok(Math.abs(state.players[1].r - PLAYER_RADIUS) < 0.01, "etki bitince normal boy");
}

// 7) Kale Duvarı kendi kalesine giden topu engeller.
{
  const shot = (shield: boolean) => {
    const state = seeded();
    state.players[0].x = 300;
    state.players[1].x = 600;
    if (shield) giveEffect(state, 0, "shield");
    state.ball.x = 160;
    state.ball.y = GOAL_TOP + 45;
    state.ball.vx = -700;
    state.ball.vy = 0;
    let scorer: number | null = null;
    for (let frame = 0; frame < 60 && scorer === null; frame += 1) scorer = stepHeadBall(state, idle(), 1 / 60);
    return { scorer, blocked: state.events.some((event) => event.type === "block") };
  };
  assert.equal(shot(false).scorer, 1, "duvarsız kale gol yemeli");
  const guarded = shot(true);
  assert.equal(guarded.scorer, null, "Kale Duvarı golü engellemeli");
  assert.ok(guarded.blocked, "duvar çarpması 'block' olayı vermeli");
}

// 8) Etkiler ve balonlar süresi dolunca kalkar.
{
  const state = seeded();
  giveEffect(state, 0, "freeze");
  state.powerUps = [{ id: 1, type: "speed", x: 450, y: GROUND_Y - 100, ttl: 0.3 }];
  run(state, POWER_UP_DURATION.freeze + 0.2);
  assert.equal(state.players[0].effects.freeze, 0);
  assert.equal(state.powerUps.length, 0, "süresi dolan balon kalkmalı");
}

// 9) Gol: kutlamada oyuncular donuk; sonra top yukarıdan, golü yiyene doğru atılır.
{
  const state = seeded();
  giveEffect(state, 0, "speed");
  state.powerUps = [{ id: 1, type: "jump", x: 450, y: GROUND_Y - 60, ttl: 9 }];
  state.ball.x = 60;
  state.ball.y = 380;
  state.ball.vx = -400;
  let scorer: number | null = null;
  for (let frame = 0; frame < 120 && scorer === null; frame += 1) scorer = stepHeadBall(state, idle(), 1 / 60);
  assert.equal(scorer, 1, "sol kaleye giren top 2. oyuncunun golü");
  const frozenAt = state.players[0].x;
  run(state, 1, [{ ...IDLE, right: true }, { ...IDLE }]);
  assert.equal(state.players[0].x, frozenAt, "kutlama sırasında oyuncular hareket edememeli");
  assert.ok(state.ball.x < 70, "top kutlama boyunca ağda kalmalı");

  // Kutlama biter → top ortada, yukarıda asılı bekler.
  while (state.pendingReset) stepHeadBall(state, idle(), 1 / 60);
  assert.equal(state.round, 1);
  assert.equal(state.ball.x, FIELD_WIDTH / 2);
  assert.equal(state.ball.y, SERVE_Y, "top yukarıdan başlamalı");
  assert.equal(state.powerUps.length, 0);
  assert.equal(state.players[0].effects.speed, 0);
  assert.ok(state.resetIn > 0 && state.resetIn <= KICKOFF_FREEZE);
  run(state, 0.3);
  assert.equal(state.ball.y, SERVE_Y, "bekleme bitmeden top bırakılmamalı");

  // Bırakılınca golü yiyen (sol, 1. oyuncu) tarafa doğru gider ve onun önüne düşer.
  while (state.resetIn > 0) stepHeadBall(state, idle(), 1 / 60);
  const serve = state.events.find((event) => event.type === "serve");
  assert.equal(serve?.player, 0, "servis golü yiyen oyuncuya gitmeli");
  assert.ok(state.ball.vx < -150, `top golü yiyene doğru gitmeli (vx=${state.ball.vx.toFixed(0)})`);
  let landedAt: number | null = null;
  for (let frame = 0; frame < 120 && landedAt === null; frame += 1) {
    const falling = state.ball.vy > 0;
    stepHeadBall(state, idle(), 1 / 60);
    if (falling && state.ball.vy <= 0) landedAt = state.ball.x; // yere değip sekti
  }
  assert.ok(landedAt !== null && landedAt > 150 && landedAt < 330, `top golü yiyenin önüne düşmeli (x=${landedAt?.toFixed(0)})`);
  assert.ok(Math.abs(landedAt! - state.players[0].x) < Math.abs(landedAt! - state.players[1].x), "top golü yiyene daha yakın düşmeli");

  // Yeniden başlayınca oyuncular tekrar oynayabilir.
  const resume = state.players[0].x;
  run(state, 0.3, [{ ...IDLE, right: true }, { ...IDLE }]);
  assert.ok(state.players[0].x > resume + 20);
}
{
  // Maç başı: top ortada yukarıdan, kimseye avantaj vermeden düşer.
  const state = seeded();
  startMatch(state);
  assert.equal(state.ball.y, SERVE_Y);
  run(state, KICKOFF_FREEZE + 0.05);
  assert.equal(state.ball.vx, 0, "maç başı servisi tarafsız olmalı");
  assert.ok(state.ball.y > SERVE_Y, "top düşmeye başlamalı");
}
{
  // Kutlama süresi sabit: GOAL_PAUSE sonunda oyun akar.
  const state = seeded();
  state.ball.x = 870;
  state.ball.y = 380;
  state.ball.vx = 400;
  let scorer: number | null = null;
  for (let frame = 0; frame < 60 && scorer === null; frame += 1) scorer = stepHeadBall(state, idle(), 1 / 60);
  assert.equal(scorer, 0);
  run(state, GOAL_PAUSE + 0.1);
  assert.equal(state.resetIn, 0);
  assert.ok(state.ball.vx > 150, "1. oyuncu gol atınca top 2. oyuncuya (sağa) gitmeli");
}

// 10) Olaylar: sıra numaralı, sınırlı sayıda ve doğru türde.
{
  const state = seeded();
  state.players[0].x = 300;
  state.ball.x = 352;
  state.ball.y = GROUND_Y + 10;
  for (let frame = 0; frame < 20; frame += 1) stepHeadBall(state, [{ ...IDLE, kick: true }, { ...IDLE }], 1 / 60);
  const kick = state.events.find((event) => event.type === "kick");
  assert.ok(kick, "vuruş olayı yayınlanmalı");
  assert.equal(kick?.player, 0);
  assert.ok(kick?.style, "vuruş türü olayda bulunmalı");

  const miss = seeded();
  for (let frame = 0; frame < 20; frame += 1) stepHeadBall(miss, [{ ...IDLE, kick: frame < 2 }, { ...IDLE }], 1 / 60);
  assert.ok(miss.events.some((event) => event.type === "swing"), "boşa savrulan vuruş 'swing' olayı vermeli");
  assert.ok(!miss.events.some((event) => event.type === "kick"));

  const bounce = seeded();
  bounce.ball.x = 450;
  bounce.ball.y = 200;
  bounce.ball.vy = 600;
  run(bounce, 1);
  assert.ok(bounce.events.some((event) => event.type === "bounce"), "yere çarpan top 'bounce' olayı vermeli");

  const header = seeded();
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
  assert.ok(noisy.events.length <= 12, "olay listesi sınırlı kalmalı");
  assert.ok(noisy.eventSeq > noisy.events.length, "eski olaylar atılmalı ama sayaç artmalı");
}

// 11) Tüm güç balonlarıyla rastgele stres: sınırlar ve sonlu değerler korunur.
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
    startMatch(state);
    let held: [HeadBallInput, HeadBallInput] = [pick(), pick()];
    for (let frame = 0; frame < 5000; frame += 1) {
      if (random() < 0.1) held = [pick(), pick()];
      // Sık sık rastgele bir güç ver ki tüm türler birlikte denensin.
      if (random() < 0.01) {
        const type = POWER_UP_TYPES[Math.floor(random() * POWER_UP_TYPES.length)];
        giveEffect(state, random() < 0.5 ? 0 : 1, type);
      }
      const before = state.events.filter((event) => event.type === "powerup").length;
      stepHeadBall(state, held, 1 / 60);
      if (state.events.filter((event) => event.type === "powerup").length > before) pickups += 1;
      for (const player of state.players) {
        assert.ok(Number.isFinite(player.x) && Number.isFinite(player.y));
        assert.ok(player.r >= PLAYER_RADIUS * 0.65 * 0.99 && player.r <= PLAYER_RADIUS * 1.45 * 1.01, `yarıçap sınırlarda (${player.r})`);
        assert.ok(player.x >= player.r - 0.01 && player.x <= FIELD_WIDTH - player.r + 0.01, "oyuncu sahada kalmalı");
        assert.ok(player.y <= FLOOR_Y - player.r + 0.01, "oyuncu zemine gömülmemeli");
        for (const type of POWER_UP_TYPES) {
          assert.ok(player.effects[type] >= 0 && player.effects[type] <= POWER_UP_DURATION[type] + 1e-6);
        }
      }
      assert.ok(Number.isFinite(state.ball.x) && Number.isFinite(state.ball.y));
      assert.ok(Math.hypot(state.ball.vx, state.ball.vy) <= MAX_BALL_SPEED + 0.5);
      assert.ok(state.ball.y <= FLOOR_Y - BALL_RADIUS + 0.01);
      assert.ok(state.powerUps.length <= 3);
      for (const top of state.goalTops) assert.ok(top >= FLOOR_Y - (FLOOR_Y - GOAL_TOP) * 2 - 0.01 && top <= GOAL_TOP + 0.01);
      if (state.resetIn === 0) {
        for (const player of state.players) {
          const gap = Math.hypot(state.ball.x - player.x, state.ball.y - player.y) - (player.r + BALL_RADIUS);
          assert.ok(gap >= -2, `top oyuncunun içine girmemeli (gap=${gap.toFixed(1)})`);
        }
      }
    }
  }
  assert.ok(pickups > 0, "stres testinde en az bir balon toplanmalı");
}

// 12) Kale boyu: normal kale büyütüldü; Dev Kale rakibin kalesini kısa süreliğine 2 katına çıkarır.
{
  assert.ok(FLOOR_Y - GOAL_TOP >= 105, `normal kale yüksekliği büyütülmeli (${FLOOR_Y - GOAL_TOP})`);
  const highShot = (bigGoal: boolean) => {
    const state = seeded();
    state.players[0].x = 300;
    state.players[1].x = 600;
    if (bigGoal) giveEffect(state, 0, "bigGoal"); // 1. oyuncunun (sol) kalesi büyür
    run(state, 0.6);
    const top = state.goalTops[0];
    state.ball.x = 160;
    state.ball.y = FLOOR_Y - (FLOOR_Y - GOAL_TOP) * 1.6; // normal direğin üstünde, dev direğin altında
    state.ball.vx = -700;
    state.ball.vy = 0;
    let scorer: number | null = null;
    for (let frame = 0; frame < 60 && scorer === null; frame += 1) scorer = stepHeadBall(state, idle(), 1 / 60);
    return { top, scorer };
  };
  const normal = highShot(false);
  const big = highShot(true);
  assert.equal(normal.top, GOAL_TOP);
  assert.ok(Math.abs(big.top - (FLOOR_Y - (FLOOR_Y - GOAL_TOP) * 2)) < 0.5, `kale 2 katına çıkmalı (direk y=${big.top})`);
  assert.equal(normal.scorer, null, "normal kalede yüksek top direğin üstünden geçmeli");
  assert.equal(big.scorer, 1, "dev kalede aynı yüksek top gol olmalı");

  // Toplayanın değil rakibin kalesi büyür, süre bitince kale normale döner.
  const state = seeded();
  state.players[1].x = 700;
  state.powerUps = [{ id: 1, type: "bigGoal", x: state.players[0].x + 15, y: GROUND_Y - 10, ttl: 9 }];
  run(state, 0.8);
  assert.equal(state.goalTops[0], GOAL_TOP, "toplayanın kalesi değişmemeli");
  assert.ok(state.goalTops[1] < GOAL_TOP - 100, "rakibin kalesi büyümeli");
  run(state, POWER_UP_DURATION.bigGoal + 0.6);
  assert.equal(state.goalTops[1], GOAL_TOP, "süre bitince kale normale dönmeli");
}

console.log("✅ Kafa Topu güç balonları, servis, gol kutlaması ve olay testleri başarılı");
