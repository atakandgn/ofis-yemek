import assert from "node:assert/strict";
import {
  BALL_RADIUS,
  EMPTY_HEADBALL_INPUT,
  FIELD_WIDTH,
  FLOOR_Y,
  GOAL_DEPTH,
  GOAL_TOP,
  createHeadBallState,
  isValidHeadBallInput,
  stepHeadBall,
} from "./headballRules.js";

const inputs = [
  { ...EMPTY_HEADBALL_INPUT },
  { ...EMPTY_HEADBALL_INPUT },
] as const;

assert.equal(isValidHeadBallInput({ left: true, right: false, jump: false, kick: true }), true);
assert.equal(isValidHeadBallInput({ left: 1, right: false, jump: false, kick: false }), false);

const state = createHeadBallState();
assert.equal(state.players[0].x, 110);
assert.equal(state.players[1].x, FIELD_WIDTH - 110);
assert.equal(state.ball.y, FLOOR_Y - BALL_RADIUS);

const jumper = createHeadBallState();
const jumpInput = [{ ...EMPTY_HEADBALL_INPUT, jump: true }, { ...EMPTY_HEADBALL_INPUT }] as const;
stepHeadBall(jumper, [...jumpInput], 1 / 30);
assert.ok(jumper.players[0].y < FLOOR_Y - 30, "Zıplama girdisi oyuncuyu yerden kaldırmalı");
assert.equal(jumper.players[0].grounded, false);
for (let frame = 0; frame < 40; frame += 1) {
  stepHeadBall(jumper, [...jumpInput], 1 / 30);
}
assert.equal(jumper.players[0].grounded, true, "Oyuncu yere inmeli");
assert.equal(jumper.players[0].y, FLOOR_Y - 30, "Basılı tutulan zıplama tuşu inişte yeniden sıçratmamalı");

state.ball.x = -BALL_RADIUS - 1;
state.ball.y = GOAL_TOP + 20;
assert.equal(stepHeadBall(state, [...inputs], 1 / 30), 1);
assert.deepEqual(state.goals, [0, 1]);
assert.ok(state.ball.x < GOAL_DEPTH, "gol sonrası top ağda kalmalı (kutlama sırasında ortaya alınmamalı)");
assert.ok(state.resetIn > 0);
assert.equal(state.pendingReset, true);
assert.equal(state.events.at(-1)?.type, "goal");
assert.equal(state.events.at(-1)?.player, 1, "golü atan 2. oyuncu olmalı");

// Kutlama bitince top ve oyuncular ortadan başlar.
for (let frame = 0; frame < 200 && state.pendingReset; frame += 1) stepHeadBall(state, [...inputs], 1 / 20);
assert.equal(state.pendingReset, false);
assert.equal(state.ball.x, FIELD_WIDTH / 2);
assert.equal(state.round, 1);
assert.equal(state.players[0].x, 110);
assert.ok(state.events.some((event) => event.type === "kickoff"));

const outsideGoal = createHeadBallState();
outsideGoal.ball.x = -BALL_RADIUS - 1;
outsideGoal.ball.y = GOAL_TOP - 20;
stepHeadBall(outsideGoal, [...inputs], 1 / 30);
assert.equal(outsideGoal.goals[1], 0);
assert.equal(outsideGoal.ball.x, BALL_RADIUS);

console.log("✅ Kafa Topu temel fizik ve gol kuralları başarılı");