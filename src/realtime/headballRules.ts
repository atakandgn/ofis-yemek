export const FIELD_WIDTH = 900;
export const FIELD_HEIGHT = 480;
export const FLOOR_Y = 420;
export const GOAL_TOP = 332;
export const GOAL_DEPTH = 58;
export const PLAYER_RADIUS = 30;
export const BALL_RADIUS = 15;
export const GROUND_Y = FLOOR_Y - PLAYER_RADIUS;
export const KICK_DURATION = 0.24;

const MOVE_SPEED = 285;
const GROUND_ACCEL = 3400;
const AIR_ACCEL = 2200;
const JUMP_SPEED = 560;
const JUMP_BUFFER = 0.12;
const PLAYER_GRAVITY = 1450;

const BALL_GRAVITY = 900;
const BALL_DRAG = 0.999;
const MAX_BALL_SPEED = 1100;
const FLOOR_BOUNCE = 0.72;
const CEILING_BOUNCE = 0.72;
const WALL_BOUNCE = 0.75;
const PLAYER_BOUNCE = 0.6;
const BAR_BOUNCE = 0.62;
const BAR_RADIUS = 4;
const REST_SPEED = 45;
const ROLL_DECEL = 80;

const KICK_COOLDOWN = 0.4;
const KICK_ACTIVE = 0.12;
const KICK_REACH = 22;
const KICK_POWER = 700;

const MAX_SUBSTEP = 1 / 120;
const CONTACT_PASSES = 4;
const PENETRATION_TOLERANCE = 0.75;
const MIN_BALL_PLAYER_DISTANCE = PLAYER_RADIUS + BALL_RADIUS;

export interface HeadBallPlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  grounded: boolean;
  jumpWasPressed: boolean;
  jumpBuffer: number;
  kickCooldown: number;
  kickTimer: number;
  kickHit: boolean;
}

export interface HeadBallBallState {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface HeadBallState {
  players: [HeadBallPlayerState, HeadBallPlayerState];
  ball: HeadBallBallState;
  goals: [number, number];
  resetIn: number;
}

export interface HeadBallInput {
  left: boolean;
  right: boolean;
  jump: boolean;
  kick: boolean;
}

export const EMPTY_HEADBALL_INPUT: HeadBallInput = {
  left: false,
  right: false,
  jump: false,
  kick: false,
};

function createPlayer(x: number): HeadBallPlayerState {
  return {
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    grounded: true,
    jumpWasPressed: false,
    jumpBuffer: 0,
    kickCooldown: 0,
    kickTimer: 0,
    kickHit: false,
  };
}

export function createHeadBallState(): HeadBallState {
  return {
    players: [createPlayer(110), createPlayer(FIELD_WIDTH - 110)],
    ball: { x: FIELD_WIDTH / 2, y: FLOOR_Y - BALL_RADIUS, vx: 0, vy: 0 },
    goals: [0, 0],
    resetIn: 0,
  };
}

export function isValidHeadBallInput(value: unknown): value is HeadBallInput {
  if (!value || typeof value !== "object") return false;
  const input = value as Record<string, unknown>;
  return ["left", "right", "jump", "kick"].every((key) => typeof input[key] === "boolean");
}

/**
 * Oyuncunun girdisi ağdan olay olarak gelir, fizik ise sabit aralıklarla çalışır.
 * İki tik arasında basılıp bırakılan bir zıplama/vuruş tuşu kaybolmasın diye
 * yükselen kenarlar bir sonraki tike kadar tutulur.
 */
export interface HeadBallInputChannel {
  held: HeadBallInput;
  jumpLatch: boolean;
  kickLatch: boolean;
}

export function createInputChannel(): HeadBallInputChannel {
  return { held: { ...EMPTY_HEADBALL_INPUT }, jumpLatch: false, kickLatch: false };
}

export function pushInput(channel: HeadBallInputChannel, input: HeadBallInput): void {
  if (input.jump && !channel.held.jump) channel.jumpLatch = true;
  if (input.kick && !channel.held.kick) channel.kickLatch = true;
  channel.held = { left: input.left, right: input.right, jump: input.jump, kick: input.kick };
}

export function readInput(channel: HeadBallInputChannel): HeadBallInput {
  const input: HeadBallInput = {
    left: channel.held.left,
    right: channel.held.right,
    jump: channel.held.jump || channel.jumpLatch,
    kick: channel.held.kick || channel.kickLatch,
  };
  channel.jumpLatch = false;
  channel.kickLatch = false;
  return input;
}

export function resetInput(channel: HeadBallInputChannel): void {
  channel.held = { ...EMPTY_HEADBALL_INPUT };
  channel.jumpLatch = false;
  channel.kickLatch = false;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function resetAfterGoal(state: HeadBallState): void {
  const goals = state.goals;
  const initial = createHeadBallState();
  state.players = initial.players;
  state.ball = initial.ball;
  state.goals = goals;
  state.resetIn = 1.1;
}

// ---------------------------------------------------------------- oyuncular

function clampPlayer(player: HeadBallPlayerState): void {
  if (player.x < PLAYER_RADIUS) {
    player.x = PLAYER_RADIUS;
    player.vx = Math.max(0, player.vx);
  } else if (player.x > FIELD_WIDTH - PLAYER_RADIUS) {
    player.x = FIELD_WIDTH - PLAYER_RADIUS;
    player.vx = Math.min(0, player.vx);
  }
  if (player.y >= GROUND_Y) {
    player.y = GROUND_Y;
    player.vy = Math.min(0, player.vy);
    player.grounded = true;
  } else {
    player.grounded = false;
  }
}

function movePlayer(player: HeadBallPlayerState, input: HeadBallInput, h: number): void {
  const direction = Number(input.right) - Number(input.left);
  const accel = (player.grounded ? GROUND_ACCEL : AIR_ACCEL) * h;
  player.vx += clamp(direction * MOVE_SPEED - player.vx, -accel, accel);
  player.x += player.vx * h;

  if (input.jump && !player.jumpWasPressed) player.jumpBuffer = JUMP_BUFFER;
  player.jumpWasPressed = input.jump;
  if (player.jumpBuffer > 0 && player.grounded) {
    player.vy = -JUMP_SPEED;
    player.grounded = false;
    player.jumpBuffer = 0;
  }
  player.jumpBuffer = Math.max(0, player.jumpBuffer - h);

  player.vy += PLAYER_GRAVITY * h;
  player.y += player.vy * h;
  clampPlayer(player);
}

function isBlocked(player: HeadBallPlayerState, pushX: number, pushY: number): boolean {
  if (pushX < 0 && player.x <= PLAYER_RADIUS + 0.01) return true;
  if (pushX > 0 && player.x >= FIELD_WIDTH - PLAYER_RADIUS - 0.01) return true;
  return pushY > 0 && player.y >= GROUND_Y - 0.01;
}

/** İki oyuncu daire gibi çarpışır: yan yana duvar olurlar, biri diğerinin kafasına inerse kayar. */
function separatePlayers(a: HeadBallPlayerState, b: HeadBallPlayerState): void {
  const minDistance = PLAYER_RADIUS * 2;
  for (let pass = 0; pass < 3; pass += 1) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.hypot(dx, dy);
    if (distance >= minDistance) return;
    const nx = distance > 1e-6 ? dx / distance : 1;
    const ny = distance > 1e-6 ? dy / distance : 0;
    const overlap = minDistance - distance;
    const aBlocked = isBlocked(a, -nx, -ny);
    const bBlocked = isBlocked(b, nx, ny);
    let wa = 0.5;
    let wb = 0.5;
    if (aBlocked && !bBlocked) { wa = 0; wb = 1; }
    else if (bBlocked && !aBlocked) { wa = 1; wb = 0; }

    a.x -= nx * overlap * wa;
    a.y -= ny * overlap * wa;
    b.x += nx * overlap * wb;
    b.y += ny * overlap * wb;

    const approach = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (approach < 0) {
      a.vx += nx * approach * wa;
      a.vy += ny * approach * wa;
      b.vx -= nx * approach * wb;
      b.vy -= ny * approach * wb;
    }
    clampPlayer(a);
    clampPlayer(b);
  }
}

// ----------------------------------------------------------------------- top

function clampBallSpeed(ball: HeadBallBallState): void {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_BALL_SPEED) {
    const scale = MAX_BALL_SPEED / speed;
    ball.vx *= scale;
    ball.vy *= scale;
  }
}

function tryKick(player: HeadBallPlayerState, index: number, ball: HeadBallBallState): boolean {
  const direction = index === 0 ? 1 : -1;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance > MIN_BALL_PLAYER_DISTANCE + KICK_REACH) return false;
  if (direction * dx < -8) return false; // top oyuncunun arkasında kaldı

  const nx = distance > 1e-6 ? dx / distance : direction;
  const ny = distance > 1e-6 ? dy / distance : 0;
  const forwardLen = Math.hypot(1, 0.5);
  let kx = 0.7 * (direction / forwardLen) + 0.3 * nx;
  let ky = 0.7 * (-0.5 / forwardLen) + 0.3 * ny;
  const length = Math.hypot(kx, ky) || 1;
  kx /= length;
  ky /= length;
  ky = Math.min(ky, -0.15); // vuruş her zaman biraz havalandırır

  ball.vx = kx * KICK_POWER + player.vx * 0.4;
  ball.vy = ky * KICK_POWER + player.vy * 0.2;
  clampBallSpeed(ball);
  return true;
}

function updateKick(
  player: HeadBallPlayerState,
  index: number,
  input: HeadBallInput,
  ball: HeadBallBallState,
  h: number,
): void {
  player.kickCooldown = Math.max(0, player.kickCooldown - h);
  player.kickTimer = Math.max(0, player.kickTimer - h);
  if (input.kick && player.kickCooldown === 0) {
    player.kickCooldown = KICK_COOLDOWN;
    player.kickTimer = KICK_DURATION;
    player.kickHit = false;
  }
  if (player.kickTimer > KICK_DURATION - KICK_ACTIVE && !player.kickHit) {
    player.kickHit = tryKick(player, index, ball);
  }
}

function pushBallOut(ball: HeadBallBallState, nx: number, ny: number, depth: number): void {
  ball.x += nx * depth;
  ball.y += ny * depth;
}

function reflectBall(
  ball: HeadBallBallState,
  nx: number,
  ny: number,
  surfaceVx: number,
  surfaceVy: number,
  bounce: number,
): void {
  const approach = (ball.vx - surfaceVx) * nx + (ball.vy - surfaceVy) * ny;
  if (approach >= 0) return;
  const impulse = -(1 + bounce) * approach;
  ball.vx += nx * impulse;
  ball.vy += ny * impulse;
}

function collidePlayer(ball: HeadBallBallState, player: HeadBallPlayerState): boolean {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= MIN_BALL_PLAYER_DISTANCE) return false;
  const nx = distance > 1e-6 ? dx / distance : 0;
  const ny = distance > 1e-6 ? dy / distance : -1;
  pushBallOut(ball, nx, ny, MIN_BALL_PLAYER_DISTANCE - distance);
  reflectBall(ball, nx, ny, player.vx, player.vy, PLAYER_BOUNCE);
  return true;
}

function collideBar(ball: HeadBallBallState, ax: number, bx: number): boolean {
  const abx = bx - ax;
  const t = clamp(((ball.x - ax) * abx) / (abx * abx), 0, 1);
  const px = ax + abx * t;
  const dx = ball.x - px;
  const dy = ball.y - GOAL_TOP;
  const distance = Math.hypot(dx, dy);
  const minDistance = BALL_RADIUS + BAR_RADIUS;
  if (distance >= minDistance) return false;
  const nx = distance > 1e-6 ? dx / distance : 0;
  const ny = distance > 1e-6 ? dy / distance : -1;
  pushBallOut(ball, nx, ny, minDistance - distance);
  reflectBall(ball, nx, ny, 0, 0, BAR_BOUNCE);
  return true;
}

function collideBounds(ball: HeadBallBallState): void {
  if (ball.y < BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    if (ball.vy < 0) ball.vy = -ball.vy * CEILING_BOUNCE;
  }
  if (ball.y > FLOOR_Y - BALL_RADIUS) {
    ball.y = FLOOR_Y - BALL_RADIUS;
    if (ball.vy > REST_SPEED) ball.vy = -ball.vy * FLOOR_BOUNCE;
    else if (ball.vy > 0) ball.vy = 0;
  }
  if (ball.x < BALL_RADIUS) {
    ball.x = BALL_RADIUS;
    if (ball.vx < 0) ball.vx = -ball.vx * WALL_BOUNCE;
  } else if (ball.x > FIELD_WIDTH - BALL_RADIUS) {
    ball.x = FIELD_WIDTH - BALL_RADIUS;
    if (ball.vx > 0) ball.vx = -ball.vx * WALL_BOUNCE;
  }
}

function isFreeBallSpot(
  x: number,
  y: number,
  players: readonly HeadBallPlayerState[],
): boolean {
  if (x < BALL_RADIUS || x > FIELD_WIDTH - BALL_RADIUS) return false;
  if (y < BALL_RADIUS || y > FLOOR_Y - BALL_RADIUS) return false;
  for (const player of players) {
    if (Math.hypot(x - player.x, y - player.y) < MIN_BALL_PLAYER_DISTANCE - 0.05) return false;
  }
  const barDistance = (ax: number, bx: number) => {
    const t = clamp(((x - ax) * (bx - ax)) / ((bx - ax) * (bx - ax)), 0, 1);
    return Math.hypot(x - (ax + (bx - ax) * t), y - GOAL_TOP);
  };
  const minBar = BALL_RADIUS + BAR_RADIUS - 0.05;
  return barDistance(0, GOAL_DEPTH) >= minBar && barDistance(FIELD_WIDTH - GOAL_DEPTH, FIELD_WIDTH) >= minBar;
}

/**
 * Top iki oyuncu (ya da oyuncu + duvar/zemin) arasında sıkışıp hiçbir şekilde
 * çözülemiyorsa içinden/altından geçmesin diye en yakın boş noktaya fırlatılır.
 */
function rescueBall(state: HeadBallState): void {
  const { ball, players } = state;
  let best: { x: number; y: number; nx: number; ny: number; cost: number } | null = null;
  for (const player of players) {
    for (let step = 0; step < 24; step += 1) {
      const angle = (step * Math.PI * 2) / 24;
      const nx = Math.cos(angle);
      const ny = Math.sin(angle);
      const x = player.x + nx * (MIN_BALL_PLAYER_DISTANCE + 0.6);
      const y = player.y + ny * (MIN_BALL_PLAYER_DISTANCE + 0.6);
      if (!isFreeBallSpot(x, y, players)) continue;
      const cost = Math.hypot(x - ball.x, y - ball.y) - ny * 6; // eşitlikte yukarıyı tercih et
      if (!best || cost < best.cost) best = { x, y, nx, ny, cost };
    }
  }
  if (best) {
    ball.x = best.x;
    ball.y = best.y;
    ball.vx = best.nx * 300;
    ball.vy = Math.min(best.ny * 300, -140);
  } else {
    ball.x = clamp(ball.x, BALL_RADIUS, FIELD_WIDTH - BALL_RADIUS);
    ball.y = BALL_RADIUS;
    ball.vx = 0;
    ball.vy = -120;
  }
}

function resolveBallContacts(state: HeadBallState): void {
  const { ball, players } = state;
  for (let pass = 0; pass < CONTACT_PASSES; pass += 1) {
    let touched = collideBar(ball, 0, GOAL_DEPTH);
    touched = collideBar(ball, FIELD_WIDTH - GOAL_DEPTH, FIELD_WIDTH) || touched;
    for (const player of players) touched = collidePlayer(ball, player) || touched;
    collideBounds(ball);
    if (!touched) return;
  }
  const stuck = players.some(
    (player) => Math.hypot(ball.x - player.x, ball.y - player.y) < MIN_BALL_PLAYER_DISTANCE - PENETRATION_TOLERANCE,
  );
  if (stuck) rescueBall(state);
}

function simulate(state: HeadBallState, inputs: [HeadBallInput, HeadBallInput], h: number): number | null {
  const { ball, players } = state;
  for (let index = 0; index < 2; index += 1) {
    movePlayer(players[index], inputs[index], h);
  }
  separatePlayers(players[0], players[1]);
  for (let index = 0; index < 2; index += 1) {
    updateKick(players[index], index, inputs[index], ball, h);
  }

  ball.vy += BALL_GRAVITY * h;
  const drag = Math.pow(BALL_DRAG, h * 60);
  ball.vx *= drag;
  ball.vy *= drag;
  clampBallSpeed(ball);
  ball.x += ball.vx * h;
  ball.y += ball.vy * h;
  resolveBallContacts(state);
  clampBallSpeed(ball);

  if (ball.y >= FLOOR_Y - BALL_RADIUS - 0.01 && ball.vx !== 0) {
    const decel = Math.min(Math.abs(ball.vx), ROLL_DECEL * h);
    ball.vx -= Math.sign(ball.vx) * decel;
  }

  // Gol: top ağın içinde (üst direğin altında) ve kale çizgisini tamamen geçti.
  if (ball.y > GOAL_TOP) {
    if (ball.x + BALL_RADIUS < GOAL_DEPTH) {
      state.goals[1] += 1;
      resetAfterGoal(state);
      return 1;
    }
    if (ball.x - BALL_RADIUS > FIELD_WIDTH - GOAL_DEPTH) {
      state.goals[0] += 1;
      resetAfterGoal(state);
      return 0;
    }
  }
  return null;
}

export function stepHeadBall(
  state: HeadBallState,
  inputs: [HeadBallInput, HeadBallInput],
  deltaSeconds: number,
): number | null {
  const dt = clamp(deltaSeconds, 0, 1 / 20);
  if (dt === 0) return null;

  if (state.resetIn > 0) {
    state.resetIn = Math.max(0, state.resetIn - dt);
    return null;
  }

  // Küçük alt adımlar: hızlı top ince bir engelden "tünelleyip" geçemez.
  const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP));
  const h = dt / steps;
  for (let step = 0; step < steps; step += 1) {
    const scorer = simulate(state, inputs, h);
    if (scorer !== null) return scorer;
  }
  return null;
}
