export const FIELD_WIDTH = 900;
export const FIELD_HEIGHT = 480;
export const FLOOR_Y = 420;
export const GOAL_TOP = 332;
export const GOAL_DEPTH = 58;
export const PLAYER_RADIUS = 30;
export const BALL_RADIUS = 15;
export const GROUND_Y = FLOOR_Y - PLAYER_RADIUS;
export const KICK_DURATION = 0.24;
export const GOAL_PAUSE = 3.2;
export const KICKOFF_FREEZE = 0.9;
export const POWER_UP_RADIUS = 18;
export const MAX_BALL_SPEED = 1700;

export type PowerUpType = "rocket" | "speed" | "jump" | "freeze";
export const POWER_UP_TYPES: readonly PowerUpType[] = ["rocket", "speed", "jump", "freeze"];
/** Saniye cinsinden etki süresi. "freeze" balonu toplayanı değil rakibi yavaşlatır. */
export const POWER_UP_DURATION: Record<PowerUpType, number> = { rocket: 10, speed: 8, jump: 8, freeze: 4 };

const MOVE_SPEED = 285;
const GROUND_ACCEL = 3400;
const AIR_ACCEL = 2200;
const JUMP_SPEED = 560;
const JUMP_BUFFER = 0.12;
const PLAYER_GRAVITY = 1450;

const BALL_GRAVITY = 900;
const BALL_DRAG = 0.999;
const FLOOR_BOUNCE = 0.72;
const CEILING_BOUNCE = 0.72;
const WALL_BOUNCE = 0.75;
const PLAYER_BOUNCE = 0.7;
const BAR_BOUNCE = 0.62;
const BAR_RADIUS = 4;
const REST_SPEED = 45;
const ROLL_DECEL = 80;

const KICK_COOLDOWN = 0.4;
const KICK_ACTIVE = 0.12;
const KICK_REACH = 22;
const KICK_POWER = 1050;
const ROCKET_KICK_MULTIPLIER = 1.5;
const SPEED_MULTIPLIER = 1.45;
const FREEZE_MULTIPLIER = 0.45;
const MEGA_JUMP_MULTIPLIER = 1.45;

export const POWER_UP_LIFETIME = 11;
const POWER_UP_FIRST_SPAWN = 6;
const POWER_UP_INTERVAL = 9;
const POWER_UP_INTERVAL_JITTER = 4;
const MAX_EVENTS = 10;

const MAX_SUBSTEP = 1 / 180;
const CONTACT_PASSES = 4;
const PENETRATION_TOLERANCE = 0.75;
const MIN_BALL_PLAYER_DISTANCE = PLAYER_RADIUS + BALL_RADIUS;

export type HeadBallEventType =
  | "kick" | "swing" | "touch" | "bounce" | "wall" | "post"
  | "goal" | "kickoff" | "spawn" | "powerup";

/** Sesleri/efektleri tetikleyen, sıra numaralı olaylar: kaybolan anlık görüntüler olayı kaçırtmaz. */
export interface HeadBallEvent {
  seq: number;
  type: HeadBallEventType;
  x: number;
  y: number;
  strength: number;
  player?: number;
  power?: PowerUpType;
}

export interface HeadBallPowerUp {
  id: number;
  type: PowerUpType;
  x: number;
  y: number;
  ttl: number;
}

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
  effects: Record<PowerUpType, number>;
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
  /** Gol kutlaması + yeniden başlama bekleyişi (sn). */
  resetIn: number;
  /** true iken gol kutlanıyor; top henüz ortaya alınmadı. */
  pendingReset: boolean;
  /** Her yeniden başlangıçta artar (istemci ara değerlemeyi keser). */
  round: number;
  powerUps: HeadBallPowerUp[];
  spawnIn: number;
  nextId: number;
  rng: number;
  events: HeadBallEvent[];
  eventSeq: number;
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
    effects: { rocket: 0, speed: 0, jump: 0, freeze: 0 },
  };
}

export function createHeadBallState(seed = (Math.random() * 0x100000000) >>> 0): HeadBallState {
  return {
    players: [createPlayer(110), createPlayer(FIELD_WIDTH - 110)],
    ball: { x: FIELD_WIDTH / 2, y: FLOOR_Y - BALL_RADIUS, vx: 0, vy: 0 },
    goals: [0, 0],
    resetIn: 0,
    pendingReset: false,
    round: 0,
    powerUps: [],
    spawnIn: POWER_UP_FIRST_SPAWN,
    nextId: 1,
    rng: seed >>> 0,
    events: [],
    eventSeq: 0,
  };
}

function nextRandom(state: HeadBallState): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 0x100000000;
}

function pushEvent(
  state: HeadBallState,
  type: HeadBallEventType,
  x: number,
  y: number,
  strength = 1,
  extra: { player?: number; power?: PowerUpType } = {},
): void {
  state.eventSeq += 1;
  state.events.push({
    seq: state.eventSeq,
    type,
    x: Math.round(x),
    y: Math.round(y),
    strength: Math.round(clamp(strength, 0, 1) * 100) / 100,
    ...extra,
  });
  if (state.events.length > MAX_EVENTS) state.events.splice(0, state.events.length - MAX_EVENTS);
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

/** Gol sonrası: kutlama bitince oyuncular ve top ortadan başlar, güç balonları temizlenir. */
function kickoff(state: HeadBallState): void {
  const initial = createHeadBallState(state.rng);
  state.players = initial.players;
  state.ball = initial.ball;
  state.powerUps = [];
  state.spawnIn = POWER_UP_FIRST_SPAWN - 2;
  state.pendingReset = false;
  state.round += 1;
  pushEvent(state, "kickoff", FIELD_WIDTH / 2, FLOOR_Y - BALL_RADIUS, 1);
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
  for (const type of POWER_UP_TYPES) player.effects[type] = Math.max(0, player.effects[type] - h);
  const speedMultiplier =
    (player.effects.speed > 0 ? SPEED_MULTIPLIER : 1) * (player.effects.freeze > 0 ? FREEZE_MULTIPLIER : 1);
  const direction = Number(input.right) - Number(input.left);
  const accel = (player.grounded ? GROUND_ACCEL : AIR_ACCEL) * Math.max(1, speedMultiplier) * h;
  player.vx += clamp(direction * MOVE_SPEED * speedMultiplier - player.vx, -accel, accel);
  player.x += player.vx * h;

  if (input.jump && !player.jumpWasPressed) player.jumpBuffer = JUMP_BUFFER;
  player.jumpWasPressed = input.jump;
  if (player.jumpBuffer > 0 && player.grounded) {
    player.vy = -JUMP_SPEED * (player.effects.jump > 0 ? MEGA_JUMP_MULTIPLIER : 1);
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

function tryKick(state: HeadBallState, player: HeadBallPlayerState, index: number): boolean {
  const { ball } = state;
  const rocket = player.effects.rocket > 0;
  const direction = index === 0 ? 1 : -1;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance > MIN_BALL_PLAYER_DISTANCE + KICK_REACH + (rocket ? 10 : 0)) return false;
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

  const power = KICK_POWER * (rocket ? ROCKET_KICK_MULTIPLIER : 1);
  ball.vx = kx * power + player.vx * 0.4;
  ball.vy = ky * power + player.vy * 0.2;
  clampBallSpeed(ball);
  pushEvent(state, "kick", ball.x, ball.y, rocket ? 1 : 0.7, { player: index, power: rocket ? "rocket" : undefined });
  return true;
}

function updateKick(state: HeadBallState, index: number, input: HeadBallInput, h: number): void {
  const player = state.players[index];
  player.kickCooldown = Math.max(0, player.kickCooldown - h);
  player.kickTimer = Math.max(0, player.kickTimer - h);
  let started = false;
  if (input.kick && player.kickCooldown === 0) {
    player.kickCooldown = KICK_COOLDOWN * (player.effects.rocket > 0 ? 0.55 : 1);
    player.kickTimer = KICK_DURATION;
    player.kickHit = false;
    started = true;
  }
  if (player.kickTimer > KICK_DURATION - KICK_ACTIVE && !player.kickHit) {
    player.kickHit = tryKick(state, player, index);
  }
  if (started && !player.kickHit) pushEvent(state, "swing", player.x, player.y, 0.6, { player: index });
}

function pushBallOut(ball: HeadBallBallState, nx: number, ny: number, depth: number): void {
  ball.x += nx * depth;
  ball.y += ny * depth;
}

/** Çarpışma şiddetini (px/sn) döndürür; ses ve efektler için kullanılır. */
function reflectBall(
  ball: HeadBallBallState,
  nx: number,
  ny: number,
  surfaceVx: number,
  surfaceVy: number,
  bounce: number,
): number {
  const approach = (ball.vx - surfaceVx) * nx + (ball.vy - surfaceVy) * ny;
  if (approach >= 0) return 0;
  const impulse = -(1 + bounce) * approach;
  ball.vx += nx * impulse;
  ball.vy += ny * impulse;
  return -approach;
}

interface Impacts {
  touch: number;
  bar: number;
  floor: number;
  wall: number;
}

function collidePlayer(ball: HeadBallBallState, player: HeadBallPlayerState, impacts: Impacts): boolean {
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= MIN_BALL_PLAYER_DISTANCE) return false;
  const nx = distance > 1e-6 ? dx / distance : 0;
  const ny = distance > 1e-6 ? dy / distance : -1;
  pushBallOut(ball, nx, ny, MIN_BALL_PLAYER_DISTANCE - distance);
  impacts.touch = Math.max(impacts.touch, reflectBall(ball, nx, ny, player.vx, player.vy, PLAYER_BOUNCE));
  return true;
}

function collideBar(ball: HeadBallBallState, ax: number, bx: number, impacts: Impacts): boolean {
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
  impacts.bar = Math.max(impacts.bar, reflectBall(ball, nx, ny, 0, 0, BAR_BOUNCE));
  return true;
}

function collideBounds(ball: HeadBallBallState, impacts: Impacts): void {
  if (ball.y < BALL_RADIUS) {
    ball.y = BALL_RADIUS;
    if (ball.vy < 0) {
      impacts.wall = Math.max(impacts.wall, -ball.vy);
      ball.vy = -ball.vy * CEILING_BOUNCE;
    }
  }
  if (ball.y > FLOOR_Y - BALL_RADIUS) {
    ball.y = FLOOR_Y - BALL_RADIUS;
    if (ball.vy > REST_SPEED) {
      impacts.floor = Math.max(impacts.floor, ball.vy);
      ball.vy = -ball.vy * FLOOR_BOUNCE;
    } else if (ball.vy > 0) ball.vy = 0;
  }
  if (ball.x < BALL_RADIUS) {
    ball.x = BALL_RADIUS;
    if (ball.vx < 0) {
      impacts.wall = Math.max(impacts.wall, -ball.vx);
      ball.vx = -ball.vx * WALL_BOUNCE;
    }
  } else if (ball.x > FIELD_WIDTH - BALL_RADIUS) {
    ball.x = FIELD_WIDTH - BALL_RADIUS;
    if (ball.vx > 0) {
      impacts.wall = Math.max(impacts.wall, ball.vx);
      ball.vx = -ball.vx * WALL_BOUNCE;
    }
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
  const impacts: Impacts = { touch: 0, bar: 0, floor: 0, wall: 0 };
  for (let pass = 0; pass < CONTACT_PASSES; pass += 1) {
    let touched = collideBar(ball, 0, GOAL_DEPTH, impacts);
    touched = collideBar(ball, FIELD_WIDTH - GOAL_DEPTH, FIELD_WIDTH, impacts) || touched;
    for (const player of players) touched = collidePlayer(ball, player, impacts) || touched;
    collideBounds(ball, impacts);
    if (!touched) break;
    if (pass === CONTACT_PASSES - 1) {
      const stuck = players.some(
        (player) => Math.hypot(ball.x - player.x, ball.y - player.y) < MIN_BALL_PLAYER_DISTANCE - PENETRATION_TOLERANCE,
      );
      if (stuck) rescueBall(state);
    }
  }
  if (impacts.touch > 150) pushEvent(state, "touch", ball.x, ball.y, impacts.touch / 900);
  if (impacts.bar > 150) pushEvent(state, "post", ball.x, ball.y, impacts.bar / 800);
  if (impacts.floor > 150) pushEvent(state, "bounce", ball.x, ball.y, impacts.floor / 800);
  if (impacts.wall > 200) pushEvent(state, "wall", ball.x, ball.y, impacts.wall / 800);
}

// --------------------------------------------------------------- güç balonları

function spawnPowerUpPair(state: HeadBallState): void {
  const type = POWER_UP_TYPES[Math.floor(nextRandom(state) * POWER_UP_TYPES.length)];
  const x = 160 + nextRandom(state) * (FIELD_WIDTH / 2 - 160 - 50);
  const y = GROUND_Y - 6 - nextRandom(state) * 112; // normal bir zıplamayla erişilebilir yükseklikler
  // Adalet için iki balon da sahanın simetrik noktalarında doğar.
  for (const bx of [x, FIELD_WIDTH - x]) {
    state.powerUps.push({ id: state.nextId, type, x: bx, y, ttl: POWER_UP_LIFETIME });
    state.nextId += 1;
  }
  state.spawnIn = POWER_UP_INTERVAL + nextRandom(state) * POWER_UP_INTERVAL_JITTER;
  pushEvent(state, "spawn", FIELD_WIDTH / 2, y, 0.8);
}

function updatePowerUps(state: HeadBallState, h: number): void {
  for (const orb of state.powerUps) orb.ttl -= h;
  state.powerUps = state.powerUps.filter((orb) => orb.ttl > 0);
  state.spawnIn -= h;
  if (state.spawnIn <= 0 && state.powerUps.length === 0) spawnPowerUpPair(state);

  const pickupDistance = PLAYER_RADIUS + POWER_UP_RADIUS;
  state.powerUps = state.powerUps.filter((orb) => {
    let best = -1;
    let bestDistance = pickupDistance;
    state.players.forEach((player, index) => {
      const distance = Math.hypot(player.x - orb.x, player.y - orb.y);
      if (distance < bestDistance) {
        best = index;
        bestDistance = distance;
      }
    });
    if (best < 0) return true;
    // "freeze" balonu toplayanı değil rakibi yavaşlatır.
    const target = state.players[orb.type === "freeze" ? 1 - best : best];
    target.effects[orb.type] = Math.max(target.effects[orb.type], POWER_UP_DURATION[orb.type]);
    pushEvent(state, "powerup", orb.x, orb.y, 1, { player: best, power: orb.type });
    return false;
  });
}

function simulate(
  state: HeadBallState,
  inputs: [HeadBallInput, HeadBallInput],
  h: number,
  live: boolean,
): number | null {
  const { ball, players } = state;
  for (let index = 0; index < 2; index += 1) {
    movePlayer(players[index], inputs[index], h);
  }
  separatePlayers(players[0], players[1]);
  if (live) {
    for (let index = 0; index < 2; index += 1) updateKick(state, index, inputs[index], h);
    updatePowerUps(state, h);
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

  if (!live) return null;
  // Gol: top ağın içinde (üst direğin altında) ve kale çizgisini tamamen geçti.
  if (ball.y > GOAL_TOP) {
    const scorer = ball.x + BALL_RADIUS < GOAL_DEPTH ? 1 : ball.x - BALL_RADIUS > FIELD_WIDTH - GOAL_DEPTH ? 0 : null;
    if (scorer !== null) {
      state.goals[scorer] += 1;
      state.resetIn = GOAL_PAUSE;
      state.pendingReset = true;
      pushEvent(state, "goal", ball.x, ball.y, 1, { player: scorer });
      return scorer;
    }
  }
  return null;
}

const IDLE_INPUTS: [HeadBallInput, HeadBallInput] = [{ ...EMPTY_HEADBALL_INPUT }, { ...EMPTY_HEADBALL_INPUT }];

export function stepHeadBall(
  state: HeadBallState,
  inputs: [HeadBallInput, HeadBallInput],
  deltaSeconds: number,
): number | null {
  const dt = clamp(deltaSeconds, 0, 1 / 20);
  if (dt === 0) return null;

  // Küçük alt adımlar: hızlı top ince bir engelden "tünelleyip" geçemez.
  const steps = Math.max(1, Math.ceil(dt / MAX_SUBSTEP));
  const h = dt / steps;
  for (let step = 0; step < steps; step += 1) {
    if (state.resetIn > 0) {
      state.resetIn = Math.max(0, state.resetIn - h);
      if (state.pendingReset) {
        // Kutlama sırasında top ağda yuvarlanır; oyuncular donuk. Süre dolmadan top ortaya alınır.
        if (state.resetIn <= KICKOFF_FREEZE) kickoff(state);
        else simulate(state, IDLE_INPUTS, h, false);
      }
      continue;
    }
    const scorer = simulate(state, inputs, h, true);
    if (scorer !== null) return scorer;
  }
  return null;
}
