import assert from "node:assert/strict";
import {
  BALL_RADIUS,
  EMPTY_HEADBALL_INPUT,
  FIELD_WIDTH,
  FLOOR_Y,
  GOAL_TOP,
  GROUND_Y,
  MAX_BALL_SPEED,
  PLAYER_RADIUS,
  createHeadBallState,
  createInputChannel,
  pushInput,
  readInput,
  resetInput,
  stepHeadBall,
  type HeadBallInput,
  type HeadBallState,
} from "./headballRules.js";

const IDLE: HeadBallInput = { ...EMPTY_HEADBALL_INPUT };
const MIN_DISTANCE = PLAYER_RADIUS + BALL_RADIUS;

function assertBallClean(state: HeadBallState, label: string): void {
  const { ball } = state;
  assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y), `${label}: top konumu sonlu olmalı`);
  assert.ok(ball.y <= FLOOR_Y - BALL_RADIUS + 0.01, `${label}: top zeminin altına geçmemeli (y=${ball.y.toFixed(1)})`);
  assert.ok(ball.y >= BALL_RADIUS - 0.01, `${label}: top tavanın üstüne çıkmamalı`);
  for (const [index, player] of state.players.entries()) {
    const distance = Math.hypot(ball.x - player.x, ball.y - player.y);
    assert.ok(
      distance >= MIN_DISTANCE - 1.5,
      `${label}: top ${index + 1}. oyuncunun içine girmemeli (mesafe=${distance.toFixed(1)}, min=${MIN_DISTANCE})`,
    );
  }
}

// 1) İki oyuncu yerdeki topu ortadan sıkıştırır: top oyuncuların içinden/altından geçmemeli.
{
  const state = createHeadBallState();
  state.players[0].x = 400;
  state.players[1].x = 520;
  state.ball.x = 460;
  state.ball.y = FLOOR_Y - BALL_RADIUS;
  const toward: [HeadBallInput, HeadBallInput] = [{ ...IDLE, right: true }, { ...IDLE, left: true }];
  for (let frame = 0; frame < 150; frame += 1) {
    stepHeadBall(state, toward, 1 / 60);
    assertBallClean(state, `sıkıştırma kare ${frame}`);
    const gap = state.players[1].x - state.players[0].x;
    assert.ok(gap >= PLAYER_RADIUS * 2 - 0.5, "iki oyuncu birbirinin içinden geçmemeli");
  }
}

// 2) Top duvar dibinde oyuncu tarafından sıkıştırılır.
{
  const state = createHeadBallState();
  state.players[0].x = 150;
  state.players[1].x = FIELD_WIDTH - 60;
  state.ball.x = 100;
  state.ball.y = FLOOR_Y - BALL_RADIUS;
  const push: [HeadBallInput, HeadBallInput] = [{ ...IDLE, left: true }, { ...IDLE }];
  for (let frame = 0; frame < 120; frame += 1) {
    stepHeadBall(state, push, 1 / 60);
    assertBallClean(state, `duvar sıkıştırması kare ${frame}`);
  }
}

// 3) Hızlı şut duran oyuncudan geçip gitmemeli (tünelleme), büyük dt ile bile.
{
  const state = createHeadBallState();
  state.players[0].x = 450;
  state.players[1].x = FIELD_WIDTH - 40;
  state.ball.x = 250;
  state.ball.y = GROUND_Y;
  state.ball.vx = 1100;
  state.ball.vy = 0;
  let bounced = false;
  for (let frame = 0; frame < 40; frame += 1) {
    stepHeadBall(state, [{ ...IDLE }, { ...IDLE }], 1 / 20);
    assert.ok(state.ball.x < state.players[0].x + 1 || bounced, "hızlı top oyuncunun öbür tarafına geçmemeli");
    if (state.ball.vx < 0) bounced = true;
  }
  assert.ok(bounced, "hızlı top oyuncudan geri sekmeli");
}

// 4) Üstten inen oyuncu yerdeki topa basarsa top oyuncunun altından geçip yere gömülmemeli.
{
  const state = createHeadBallState();
  state.players[0].x = 300;
  state.players[0].y = GROUND_Y - 120;
  state.players[0].grounded = false;
  state.players[0].vy = 400;
  state.players[1].x = FIELD_WIDTH - 40;
  state.ball.x = 303;
  state.ball.y = FLOOR_Y - BALL_RADIUS;
  for (let frame = 0; frame < 90; frame += 1) {
    stepHeadBall(state, [{ ...IDLE }, { ...IDLE }], 1 / 60);
    assertBallClean(state, `üstten basma kare ${frame}`);
  }
}

// 5) Havadaki oyuncu diğer oyuncunun kafasına inince içinden geçmemeli.
{
  const state = createHeadBallState();
  state.players[0].x = 400;
  state.players[1].x = 420;
  state.players[1].y = GROUND_Y - 150;
  state.players[1].grounded = false;
  state.players[1].vy = 200;
  state.ball.x = FIELD_WIDTH / 2 + 300;
  for (let frame = 0; frame < 90; frame += 1) {
    stepHeadBall(state, [{ ...IDLE }, { ...IDLE }], 1 / 60);
    const [a, b] = state.players;
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    assert.ok(distance >= PLAYER_RADIUS * 2 - 1, `oyuncular iç içe geçmemeli (kare ${frame}, mesafe=${distance.toFixed(1)})`);
  }
}

// 6) Kale: direğin altından giren top gol, üstüne düşen top direkten seker.
{
  const state = createHeadBallState();
  state.players[0].x = 400;
  state.players[1].x = 700;
  state.ball.x = 150;
  state.ball.y = GOAL_TOP + 40;
  state.ball.vx = -500;
  state.ball.vy = 0;
  let scorer: number | null = null;
  for (let frame = 0; frame < 60 && scorer === null; frame += 1) {
    scorer = stepHeadBall(state, [{ ...IDLE }, { ...IDLE }], 1 / 60);
  }
  assert.equal(scorer, 1, "sol kaleye giren top sağ oyuncuya gol yazmalı");
  assert.deepEqual(state.goals, [0, 1]);
}
{
  const state = createHeadBallState();
  state.players[0].x = 400;
  state.players[1].x = 700;
  state.ball.x = 30;
  state.ball.y = GOAL_TOP - 90;
  state.ball.vx = 0;
  state.ball.vy = 300;
  let bouncedUp = false;
  for (let frame = 0; frame < 60; frame += 1) {
    const scorer = stepHeadBall(state, [{ ...IDLE }, { ...IDLE }], 1 / 60);
    assert.equal(scorer, null, "üst direğe düşen top içeri girmemeli");
    assert.ok(state.ball.y < GOAL_TOP - BALL_RADIUS + 1, "top üst direğin içinden geçmemeli");
    if (state.ball.vy < 0) bouncedUp = true;
  }
  assert.ok(bouncedUp, "top üst direkten yukarı seken olmalı");
}

// 7) Vuruş: önündeki topa vurur, arkasındakine vurmaz, bekleme süresi vardır.
{
  const state = createHeadBallState();
  state.players[0].x = 300;
  state.players[1].x = FIELD_WIDTH - 40;
  state.ball.x = 300 + 52;
  state.ball.y = GROUND_Y + 10;
  const kick: [HeadBallInput, HeadBallInput] = [{ ...IDLE, kick: true }, { ...IDLE }];
  stepHeadBall(state, kick, 1 / 60);
  assert.ok(state.ball.vx > 350, `öndeki top rakip kaleye doğru gitmeli (vx=${state.ball.vx.toFixed(0)})`);
  assert.ok(state.ball.vy < 0, "vuruş topu havalandırmalı");
  assert.ok(state.players[0].kickTimer > 0, "vuruş animasyon sayacı başlamalı");
}
{
  const state = createHeadBallState();
  state.players[0].x = 300;
  state.players[1].x = FIELD_WIDTH - 40;
  state.ball.x = 300 - 52;
  state.ball.y = GROUND_Y + 10;
  const kick: [HeadBallInput, HeadBallInput] = [{ ...IDLE, kick: true }, { ...IDLE }];
  for (let frame = 0; frame < 10; frame += 1) stepHeadBall(state, kick, 1 / 60);
  assert.ok(state.ball.vx < 100, "arkadaki topa vuruş rakip kaleye göndermemeli");
}
{
  const state = createHeadBallState();
  state.players[0].x = 300;
  state.players[1].x = FIELD_WIDTH - 40;
  state.ball.x = 300 + 52;
  state.ball.y = GROUND_Y + 10;
  const kick: [HeadBallInput, HeadBallInput] = [{ ...IDLE, kick: true }, { ...IDLE }];
  stepHeadBall(state, kick, 1 / 60);
  const firstVx = state.ball.vx;
  state.ball.x = 300 + 52;
  state.ball.y = GROUND_Y + 10;
  state.ball.vx = 0;
  state.ball.vy = 0;
  stepHeadBall(state, kick, 1 / 60);
  assert.ok(state.ball.vx < firstVx * 0.6, "bekleme süresi dolmadan ikinci vuruş tam güçle çıkmamalı");
}

// 8) Girdi kanalı: tik arasında basılıp bırakılan tuş kaybolmamalı.
{
  const channel = createInputChannel();
  pushInput(channel, { ...IDLE, jump: true, kick: true });
  pushInput(channel, { ...IDLE });
  const first = readInput(channel);
  assert.equal(first.jump, true, "kısa zıplama basışı bir tik boyunca korunmalı");
  assert.equal(first.kick, true, "kısa vuruş basışı bir tik boyunca korunmalı");
  const second = readInput(channel);
  assert.equal(second.jump, false);
  assert.equal(second.kick, false);
  pushInput(channel, { ...IDLE, left: true });
  assert.equal(readInput(channel).left, true);
  resetInput(channel);
  assert.deepEqual(readInput(channel), IDLE);
}

// 9) Zıplama tamponu: inişten hemen önce basılan zıplama iner inmez çalışır.
{
  const state = createHeadBallState();
  state.players[0].y = GROUND_Y - 8;
  state.players[0].vy = 150;
  state.players[0].grounded = false;
  const press: [HeadBallInput, HeadBallInput] = [{ ...IDLE, jump: true }, { ...IDLE }];
  stepHeadBall(state, press, 1 / 60);
  for (let frame = 0; frame < 6; frame += 1) stepHeadBall(state, [{ ...IDLE }, { ...IDLE }], 1 / 60);
  assert.ok(state.players[0].y < GROUND_Y - 5, "inişe yakın basılan zıplama kaybolmamalı");
}

console.log("✅ Kafa Topu fizik (sıkıştırma, tünelleme, vuruş, kale, girdi) testleri başarılı");

// 10) Rastgele girdiyle stres testi: değişmezler hiçbir karede bozulmamalı.
{
  let seed = 20240607;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const randomInput = (): HeadBallInput => ({
    left: random() < 0.4,
    right: random() < 0.4,
    jump: random() < 0.25,
    kick: random() < 0.2,
  });
  for (let match = 0; match < 12; match += 1) {
    const state = createHeadBallState();
    let held: [HeadBallInput, HeadBallInput] = [randomInput(), randomInput()];
    for (let frame = 0; frame < 3000; frame += 1) {
      if (random() < 0.08) held = [randomInput(), randomInput()];
      const dt = random() < 0.1 ? 1 / 20 : 1 / 60 + random() * 0.01;
      stepHeadBall(state, held, dt);
      if (state.resetIn > 0) continue;
      assertBallClean(state, `stres ${match}/${frame}`);
      const [a, b] = state.players;
      assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= PLAYER_RADIUS * 2 - 1.5, `stres ${match}/${frame}: oyuncular iç içe`);
      for (const player of state.players) {
        assert.ok(player.x >= PLAYER_RADIUS - 0.01 && player.x <= FIELD_WIDTH - PLAYER_RADIUS + 0.01, "oyuncu sahadan çıkmamalı");
        assert.ok(player.y <= GROUND_Y + 0.01, "oyuncu zemine gömülmemeli");
      }
      const speed = Math.hypot(state.ball.vx, state.ball.vy);
      assert.ok(speed <= MAX_BALL_SPEED + 0.5, `top hızı sınırlı olmalı (${speed.toFixed(0)})`);
    }
  }
}

console.log("✅ Kafa Topu rastgele stres testi başarılı");
