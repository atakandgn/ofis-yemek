export const FIELD_WIDTH = 900;
export const FIELD_HEIGHT = 480;
export const FLOOR_Y = 420;
/** Normal kale üst direği (kale yüksekliği FLOOR_Y - GOAL_TOP = 110 px). */
export const GOAL_TOP = 310;
export const GOAL_DEPTH = 58;
/** Normal kafa yarıçapı. Dev Kafa / Mini Rakip etkileri oyuncunun `r` değerini değiştirir. */
export const PLAYER_RADIUS = 30;
export const BALL_RADIUS = 15;
export const GROUND_Y = FLOOR_Y - PLAYER_RADIUS;
export const KICK_DURATION = 0.26;
export const GOAL_PAUSE = 3.2;
export const KICKOFF_FREEZE = 0.9;
export const POWER_UP_RADIUS = 18;
export const POWER_UP_LIFETIME = 10;
export const MAX_BALL_SPEED = 1700;
/** Servis: top bu yükseklikten bırakılır. */
export const SERVE_Y = 60;
/** Kale önündeki Kale Duvarı çubuğunun x uzaklığı (kale ağzından). */
export const SHIELD_OFFSET = 6;

export type PowerUpType =
  | "rocket" | "speed" | "jump" | "freeze" | "giant" | "shrink" | "shield" | "reverse" | "bigGoal";
export const POWER_UP_TYPES: readonly PowerUpType[] = [
  "rocket", "speed", "jump", "freeze", "giant", "shrink", "shield", "reverse", "bigGoal",
];
/** Bu balonlar toplayanı değil rakibi etkiler ("bigGoal": rakibin kalesi büyür). */
export const RIVAL_POWER_UPS: readonly PowerUpType[] = ["freeze", "shrink", "reverse", "bigGoal"];
/** Dev Kale etkisinde kale yüksekliği bu kat olur. */
export const BIG_GOAL_SCALE = 2;
/** Saniye cinsinden etki süresi. */
export const POWER_UP_DURATION: Record<PowerUpType, number> = {
  rocket: 10, speed: 8, jump: 8, freeze: 4, giant: 8, shrink: 6, shield: 7, reverse: 5, bigGoal: 6,
};

export type KickStyle = "normal" | "drive" | "lob" | "volley";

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
const SHIELD_BOUNCE = 0.85;
const BAR_RADIUS = 4;
const SHIELD_RADIUS = 5;
const REST_SPEED = 45;
const ROLL_DECEL = 80;

// Vuruş: ayak bir yay çizer; topa değdiği anda vuruş olur (oyuncu boyuyla ölçeklenir).
const KICK_COOLDOWN = 0.36;
const KICK_POWER = 1050;
/** Ayak yayı (r = PLAYER_RADIUS için, piksel). Çizim de aynı geometriyi kullanır. */
export const FOOT_PIVOT_X = 2;
export const FOOT_PIVOT_Y = 8;
export const FOOT_REACH = 32;
const FOOT_HIT_RADIUS = 18;
const KICK_TOLERANCE = 8;
/** Vuruşun ayağın öne savrulduğu (topa değebildiği) bölümü, ilerleme oranı olarak. */
const KICK_STRIKE_START = 0.1;
const KICK_STRIKE_END = 0.55;
const ROCKET_KICK_MULTIPLIER = 1.5;

const SPEED_MULTIPLIER = 1.45;
const FREEZE_MULTIPLIER = 0.45;
const MEGA_JUMP_MULTIPLIER = 1.45;
const GIANT_SCALE = 1.45;
const SHRINK_SCALE = 0.65;
const RADIUS_RATE = 110;
/** Kale direğinin büyüme/küçülme hızı (px/sn). */
const GOAL_GROW_RATE = 260;

const POWER_UP_SPAWN_MIN = 3.5;
const POWER_UP_SPAWN_MAX = 11;
const MAX_POWER_UPS = 3;
const MAX_EVENTS = 12;

const SERVE_TARGET_OFFSET = 130;

const MAX_SUBSTEP = 1 / 180;
const CONTACT_PASSES = 4;
const PENETRATION_TOLERANCE = 0.75;

export type HeadBallEventType =
  | "kick" | "swing" | "touch" | "bounce" | "wall" | "post" | "block"
  | "goal" | "kickoff" | "serve" | "spawn" | "powerup";

/** Sesleri/efektleri tetikleyen, sıra numaralı olaylar: kaybolan anlık görüntüler olayı kaçırtmaz. */
export interface HeadBallEvent {
  seq: number;
  type: HeadBallEventType;
  x: number;
  y: number;
  strength: number;
  player?: number;
  power?: PowerUpType;
  style?: KickStyle;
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
  /** Anlık kafa yarıçapı (Dev Kafa / Mini Rakip ile yumuşakça değişir). */
  r: number;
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
  /** Kalelerin anlık üst direk yüksekliği: [sol (1. oyuncunun kalesi), sağ]. Dev Kale ile değişir. */
  goalTops: [number, number];
  ball: HeadBallBallState;
  goals: [number, number];
  /** Gol kutlaması + yeniden başlama bekleyişi (sn). */
  resetIn: number;
  /** true iken gol kutlanıyor; top henüz ortaya alınmadı. */
  pendingReset: boolean;
  /** Bekleme bitince topa verilecek servis hızı (top yukarıda asılı bekler). */
  serve: { vx: number; vy: number; toward: number | null } | null;
  /** Son golü atan oyuncu (servis golü yiyene doğru atılır). */
  lastScorer: number | null;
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

function emptyEffects(): Record<PowerUpType, number> {
  return { rocket: 0, speed: 0, jump: 0, freeze: 0, giant: 0, shrink: 0, shield: 0, reverse: 0, bigGoal: 0 };
}

function createPlayer(x: number): HeadBallPlayerState {
  return {
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    r: PLAYER_RADIUS,
    grounded: true,
    jumpWasPressed: false,
    jumpBuffer: 0,
    kickCooldown: 0,
    kickTimer: 0,
    kickHit: false,
    effects: emptyEffects(),
  };
}

export function createHeadBallState(seed = (Math.random() * 0x100000000) >>> 0): HeadBallState {
  const state: HeadBallState = {
    players: [createPlayer(110), createPlayer(FIELD_WIDTH - 110)],
    goalTops: [GOAL_TOP, GOAL_TOP],
    ball: { x: FIELD_WIDTH / 2, y: FLOOR_Y - BALL_RADIUS, vx: 0, vy: 0 },
    goals: [0, 0],
    resetIn: 0,
    pendingReset: false,
    serve: null,
    lastScorer: null,
    round: 0,
    powerUps: [],
    spawnIn: 0,
    nextId: 1,
    rng: seed >>> 0,
    events: [],
    eventSeq: 0,
  };
  state.spawnIn = randomSpawnDelay(state);
  return state;
}

/** Maç başı: top orta sahada yukarıdan bırakılır. */
export function startMatch(state: HeadBallState): void {
  prepareServe(state, null);
}

function nextRandom(state: HeadBallState): number {
  state.rng = (Math.imul(state.rng, 1664525) + 1013904223) >>> 0;
  return state.rng / 0x100000000;
}

function randomSpawnDelay(state: HeadBallState): number {
  return POWER_UP_SPAWN_MIN + nextRandom(state) * (POWER_UP_SPAWN_MAX - POWER_UP_SPAWN_MIN);
}

function pushEvent(
  state: HeadBallState,
  type: HeadBallEventType,
  x: number,
  y: number,
  strength = 1,
  extra: { player?: number; power?: PowerUpType; style?: KickStyle } = {},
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

/**
 * Top orta sahada yukarıda asılı bekler; bekleme bitince bırakılır.
 * `toward` verilirse (golü yiyen oyuncu) top ona doğru, önüne düşecek şekilde atılır.
 */
function prepareServe(state: HeadBallState, toward: number | null): void {
  state.ball = { x: FIELD_WIDTH / 2, y: SERVE_Y, vx: 0, vy: 0 };
  let vx = 0;
  const vy = 60;
  if (toward !== null) {
    const startX = toward === 0 ? 110 : FIELD_WIDTH - 110;
    const targetX = startX + (toward === 0 ? SERVE_TARGET_OFFSET : -SERVE_TARGET_OFFSET);
    const drop = FLOOR_Y - BALL_RADIUS - SERVE_Y;
    const fallTime = (-vy + Math.sqrt(vy * vy + 2 * BALL_GRAVITY * drop)) / BALL_GRAVITY;
    vx = (targetX - FIELD_WIDTH / 2) / fallTime;
  }
  state.serve = { vx, vy, toward };
  state.resetIn = Math.max(state.resetIn, KICKOFF_FREEZE);
}

function releaseServe(state: HeadBallState): void {
  const serve = state.serve;
  if (!serve) return;
  state.ball.vx = serve.vx;
  state.ball.vy = serve.vy;
  state.serve = null;
  pushEvent(state, "serve", state.ball.x, state.ball.y, 1, serve.toward === null ? {} : { player: serve.toward });
}

/** Gol sonrası: kutlama bitince oyuncular ortaya döner, top golü yiyene doğru yukarıdan atılır. */
function kickoff(state: HeadBallState, conceder: number | null): void {
  state.players = [createPlayer(110), createPlayer(FIELD_WIDTH - 110)];
  state.powerUps = [];
  state.spawnIn = randomSpawnDelay(state);
  state.pendingReset = false;
  state.round += 1;
  prepareServe(state, conceder);
  pushEvent(state, "kickoff", FIELD_WIDTH / 2, SERVE_Y, 1);
}

// ---------------------------------------------------------------- oyuncular

export function targetRadius(player: HeadBallPlayerState): number {
  let scale = 1;
  if (player.effects.giant > 0) scale *= GIANT_SCALE;
  if (player.effects.shrink > 0) scale *= SHRINK_SCALE;
  return PLAYER_RADIUS * scale;
}

/** Oyuncunun savunduğu kalenin hedef üst direk yüksekliği. */
export function targetGoalTop(defender: HeadBallPlayerState): number {
  const height = FLOOR_Y - GOAL_TOP;
  return FLOOR_Y - height * (defender.effects.bigGoal > 0 ? BIG_GOAL_SCALE : 1);
}

function updateGoals(state: HeadBallState, h: number): void {
  for (let side = 0; side < 2; side += 1) {
    const target = targetGoalTop(state.players[side]);
    state.goalTops[side] += clamp(target - state.goalTops[side], -GOAL_GROW_RATE * h, GOAL_GROW_RATE * h);
  }
}

export function groundYOf(player: HeadBallPlayerState): number {
  return FLOOR_Y - player.r;
}

function clampPlayer(player: HeadBallPlayerState): void {
  if (player.x < player.r) {
    player.x = player.r;
    player.vx = Math.max(0, player.vx);
  } else if (player.x > FIELD_WIDTH - player.r) {
    player.x = FIELD_WIDTH - player.r;
    player.vx = Math.min(0, player.vx);
  }
  const ground = groundYOf(player);
  if (player.y >= ground) {
    player.y = ground;
    player.vy = Math.min(0, player.vy);
    player.grounded = true;
  } else {
    player.grounded = false;
  }
}

function movePlayer(player: HeadBallPlayerState, input: HeadBallInput, h: number): void {
  for (const type of POWER_UP_TYPES) player.effects[type] = Math.max(0, player.effects[type] - h);
  const wanted = targetRadius(player);
  player.r += clamp(wanted - player.r, -RADIUS_RATE * h, RADIUS_RATE * h);

  const speedMultiplier =
    (player.effects.speed > 0 ? SPEED_MULTIPLIER : 1) * (player.effects.freeze > 0 ? FREEZE_MULTIPLIER : 1);
  let direction = Number(input.right) - Number(input.left);
  if (player.effects.reverse > 0) direction = -direction; // Ters Kontrol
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
  if (pushX < 0 && player.x <= player.r + 0.01) return true;
  if (pushX > 0 && player.x >= FIELD_WIDTH - player.r - 0.01) return true;
  return pushY > 0 && player.y >= groundYOf(player) - 0.01;
}

/** İki oyuncu daire gibi çarpışır: yan yana duvar olurlar, biri diğerinin kafasına inerse kayar. */
function separatePlayers(a: HeadBallPlayerState, b: HeadBallPlayerState): void {
  const minDistance = a.r + b.r;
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

// ----------------------------------------------------------------------- vuruş

/** Ayağın açısı (radyan; 0 aşağı, π/2 tam ileri). Çizim ve fizik aynı eğriyi kullanır. */
export function kickAngle(timer: number): number {
  if (timer <= 0) return 0.9;
  const progress = 1 - timer / KICK_DURATION;
  if (progress < KICK_STRIKE_START) return 0.9 - (progress / KICK_STRIKE_START) * 0.55; // geri çekiş
  if (progress < KICK_STRIKE_END) {
    const t = (progress - KICK_STRIKE_START) / (KICK_STRIKE_END - KICK_STRIKE_START);
    return 0.35 + (1 - (1 - t) * (1 - t)) * 1.45; // hızlanarak öne-yukarı savrulur
  }
  return 1.8 - ((progress - KICK_STRIKE_END) / (1 - KICK_STRIKE_END)) * 0.9;
}

/** Ayağın dünya koordinatı (oyuncu boyuyla ölçeklenir). */
export function footPosition(player: HeadBallPlayerState, index: number): { x: number; y: number } {
  const direction = index === 0 ? 1 : -1;
  const scale = player.r / PLAYER_RADIUS;
  const angle = kickAngle(player.kickTimer);
  return {
    x: player.x + direction * (FOOT_PIVOT_X + Math.sin(angle) * FOOT_REACH) * scale,
    y: player.y + (FOOT_PIVOT_Y + Math.cos(angle) * FOOT_REACH) * scale,
  };
}

function clampBallSpeed(ball: HeadBallBallState): void {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > MAX_BALL_SPEED) {
    const scale = MAX_BALL_SPEED / speed;
    ball.vx *= scale;
    ball.vy *= scale;
  }
}

/**
 * Vuruş türü girdiye ve topun konumuna göre seçilir:
 * - rakip kaleye doğru basılıyken: sert, alçak şut ("drive")
 * - geriye basılıyken: yüksek aşırtma ("lob")
 * - havadayken ya da top ayak hizasının üstündeyse: vole ("volley")
 */
function kickStyleFor(
  player: HeadBallPlayerState,
  direction: number,
  input: HeadBallInput,
  ball: HeadBallBallState,
): KickStyle {
  const pressing = Number(input.right) - Number(input.left);
  const effective = player.effects.reverse > 0 ? -pressing : pressing;
  if (effective === -direction) return "lob";
  // Top kafa/gövde hizasındaysa (yerden yüksekte) ya da oyuncu havadaysa vole.
  if (!player.grounded || ball.y < player.y - 5 * (player.r / PLAYER_RADIUS)) return "volley";
  if (effective === direction) return "drive";
  return "normal";
}

const KICK_STYLE_ELEVATION: Record<KickStyle, number> = { normal: 0.46, drive: 0.22, lob: 1.0, volley: 0.26 };
const KICK_STYLE_POWER: Record<KickStyle, number> = { normal: 1, drive: 1.12, lob: 0.8, volley: 1.08 };

function tryKick(state: HeadBallState, index: number, input: HeadBallInput): boolean {
  const player = state.players[index];
  const { ball } = state;
  const direction = index === 0 ? 1 : -1;
  const scale = player.r / PLAYER_RADIUS;
  const foot = footPosition(player, index);
  const dx = ball.x - foot.x;
  const dy = ball.y - foot.y;
  const distance = Math.hypot(dx, dy);
  if (distance > BALL_RADIUS + (FOOT_HIT_RADIUS + KICK_TOLERANCE) * scale) return false;
  if (direction * (ball.x - player.x) < -6) return false; // top oyuncunun arkasında

  const style = kickStyleFor(player, direction, input, ball);
  const elevation = KICK_STYLE_ELEVATION[style];
  const baseX = direction * Math.cos(elevation);
  const baseY = -Math.sin(elevation);
  const nx = distance > 1e-6 ? dx / distance : direction;
  const ny = distance > 1e-6 ? dy / distance : 0;
  let kx = baseX * 0.8 + nx * 0.2;
  let ky = baseY * 0.8 + ny * 0.2;
  const length = Math.hypot(kx, ky) || 1;
  kx /= length;
  ky /= length;
  ky = Math.min(ky, -0.08); // yere gömülen vuruş olmasın
  if (direction * kx < 0.25) kx = direction * 0.25; // vuruş hep ileri gider

  const rocket = player.effects.rocket > 0;
  const runUp = Math.max(0, direction * player.vx) * 0.35; // koşarak vurmak güç katar
  const power = KICK_POWER * KICK_STYLE_POWER[style] * (rocket ? ROCKET_KICK_MULTIPLIER : 1) + runUp;
  ball.vx = kx * power;
  ball.vy = ky * power + Math.min(0, player.vy) * 0.15;
  clampBallSpeed(ball);
  // Top ayağın içinde kalmasın.
  const minGap = BALL_RADIUS + FOOT_HIT_RADIUS * scale;
  if (distance < minGap) {
    ball.x = foot.x + nx * minGap;
    ball.y = Math.min(foot.y + ny * minGap, FLOOR_Y - BALL_RADIUS);
  }
  pushEvent(state, "kick", ball.x, ball.y, rocket ? 1 : style === "drive" || style === "volley" ? 0.85 : 0.7, {
    player: index,
    power: rocket ? "rocket" : undefined,
    style,
  });
  return true;
}

function updateKick(state: HeadBallState, index: number, input: HeadBallInput, h: number): void {
  const player = state.players[index];
  player.kickCooldown = Math.max(0, player.kickCooldown - h);
  const before = player.kickTimer > 0 ? 1 - player.kickTimer / KICK_DURATION : 1;
  player.kickTimer = Math.max(0, player.kickTimer - h);
  if (input.kick && player.kickCooldown === 0) {
    player.kickCooldown = KICK_COOLDOWN * (player.effects.rocket > 0 ? 0.55 : 1);
    player.kickTimer = KICK_DURATION;
    player.kickHit = false;
    return;
  }
  if (player.kickTimer <= 0) return;
  const progress = 1 - player.kickTimer / KICK_DURATION;
  if (!player.kickHit && progress >= KICK_STRIKE_START && progress <= KICK_STRIKE_END) {
    player.kickHit = tryKick(state, index, input);
  }
  if (!player.kickHit && before < KICK_STRIKE_END && progress >= KICK_STRIKE_END) {
    pushEvent(state, "swing", player.x, player.y, 0.6, { player: index });
  }
}

// --------------------------------------------------------------------- çarpışma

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
  block: number;
}

function collidePlayer(ball: HeadBallBallState, player: HeadBallPlayerState, impacts: Impacts): boolean {
  const minDistance = player.r + BALL_RADIUS;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance >= minDistance) return false;
  const nx = distance > 1e-6 ? dx / distance : 0;
  const ny = distance > 1e-6 ? dy / distance : -1;
  pushBallOut(ball, nx, ny, minDistance - distance);
  impacts.touch = Math.max(impacts.touch, reflectBall(ball, nx, ny, player.vx, player.vy, PLAYER_BOUNCE));
  return true;
}

function segmentDistance(
  x: number, y: number, ax: number, ay: number, bx: number, by: number,
): { distance: number; px: number; py: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const t = clamp(((x - ax) * abx + (y - ay) * aby) / (abx * abx + aby * aby), 0, 1);
  const px = ax + abx * t;
  const py = ay + aby * t;
  return { distance: Math.hypot(x - px, y - py), px, py };
}

function collideSegment(
  ball: HeadBallBallState,
  ax: number, ay: number, bx: number, by: number,
  radius: number,
  bounce: number,
): number {
  const { distance, px, py } = segmentDistance(ball.x, ball.y, ax, ay, bx, by);
  const minDistance = BALL_RADIUS + radius;
  if (distance >= minDistance) return -1;
  const nx = distance > 1e-6 ? (ball.x - px) / distance : 0;
  const ny = distance > 1e-6 ? (ball.y - py) / distance : -1;
  pushBallOut(ball, nx, ny, minDistance - distance);
  return reflectBall(ball, nx, ny, 0, 0, bounce);
}

/** Kale Duvarı: kale ağzının önünde dikey bir enerji çubuğu. */
export function shieldX(owner: number): number {
  return owner === 0 ? GOAL_DEPTH + SHIELD_OFFSET : FIELD_WIDTH - GOAL_DEPTH - SHIELD_OFFSET;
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
  goalTops: readonly number[],
): boolean {
  if (x < BALL_RADIUS || x > FIELD_WIDTH - BALL_RADIUS) return false;
  if (y < BALL_RADIUS || y > FLOOR_Y - BALL_RADIUS) return false;
  for (const player of players) {
    if (Math.hypot(x - player.x, y - player.y) < player.r + BALL_RADIUS - 0.05) return false;
  }
  const minBar = BALL_RADIUS + BAR_RADIUS - 0.05;
  return (
    segmentDistance(x, y, 0, goalTops[0], GOAL_DEPTH, goalTops[0]).distance >= minBar &&
    segmentDistance(x, y, FIELD_WIDTH - GOAL_DEPTH, goalTops[1], FIELD_WIDTH, goalTops[1]).distance >= minBar
  );
}

/**
 * Top iki oyuncu (ya da oyuncu + duvar/zemin) arasında sıkışıp hiçbir şekilde
 * çözülemiyorsa içinden/altından geçmesin diye en yakın boş noktaya fırlatılır.
 */
function rescueBall(state: HeadBallState): void {
  const { ball, players } = state;
  let best: { x: number; y: number; nx: number; ny: number; cost: number } | null = null;
  for (const player of players) {
    const reach = player.r + BALL_RADIUS + 0.6;
    for (let step = 0; step < 24; step += 1) {
      const angle = (step * Math.PI * 2) / 24;
      const nx = Math.cos(angle);
      const ny = Math.sin(angle);
      const x = player.x + nx * reach;
      const y = player.y + ny * reach;
      if (!isFreeBallSpot(x, y, players, state.goalTops)) continue;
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
  const impacts: Impacts = { touch: 0, bar: 0, floor: 0, wall: 0, block: 0 };
  for (let pass = 0; pass < CONTACT_PASSES; pass += 1) {
    // Önce saha sınırları: yerin altına inmiş top yukarı alınır; ardından oyunculara karşı çözülür.
    // (Aksi halde sınır düzeltmesi topu bir oyuncunun içine itip fark edilmeden bırakabiliyordu.)
    collideBounds(ball, impacts);
    let touched = false;
    for (const [side, ax, bx] of [[0, 0, GOAL_DEPTH], [1, FIELD_WIDTH - GOAL_DEPTH, FIELD_WIDTH]]) {
      const top = state.goalTops[side];
      const impact = collideSegment(ball, ax, top, bx, top, BAR_RADIUS, BAR_BOUNCE);
      if (impact >= 0) {
        touched = true;
        impacts.bar = Math.max(impacts.bar, impact);
      }
    }
    players.forEach((player, owner) => {
      if (player.effects.shield <= 0) return;
      const x = shieldX(owner);
      const impact = collideSegment(ball, x, state.goalTops[owner] - 6, x, FLOOR_Y, SHIELD_RADIUS, SHIELD_BOUNCE);
      if (impact >= 0) {
        touched = true;
        impacts.block = Math.max(impacts.block, impact);
      }
    });
    for (const player of players) touched = collidePlayer(ball, player, impacts) || touched;
    collideBounds(ball, impacts);
    if (!touched) break;
  }
  // Hâlâ bir oyuncunun içindeyse (iki oyuncu ya da oyuncu + zemin arasında sıkıştı) kurtar.
  const stuck = players.some(
    (player) => Math.hypot(ball.x - player.x, ball.y - player.y) < player.r + BALL_RADIUS - PENETRATION_TOLERANCE,
  );
  if (stuck) rescueBall(state);
  if (impacts.touch > 150) pushEvent(state, "touch", ball.x, ball.y, impacts.touch / 900);
  if (impacts.bar > 150) pushEvent(state, "post", ball.x, ball.y, impacts.bar / 800);
  if (impacts.block > 120) pushEvent(state, "block", ball.x, ball.y, impacts.block / 800);
  if (impacts.floor > 150) pushEvent(state, "bounce", ball.x, ball.y, impacts.floor / 800);
  if (impacts.wall > 200) pushEvent(state, "wall", ball.x, ball.y, impacts.wall / 800);
}

// --------------------------------------------------------------- güç balonları

function spawnPowerUp(state: HeadBallState): void {
  const type = POWER_UP_TYPES[Math.floor(nextRandom(state) * POWER_UP_TYPES.length)];
  let x = FIELD_WIDTH / 2;
  let y = GROUND_Y - 40;
  // Oyuncuların ve diğer balonların dibinde doğmasın (birkaç deneme).
  for (let attempt = 0; attempt < 6; attempt += 1) {
    x = 130 + nextRandom(state) * (FIELD_WIDTH - 260);
    y = GROUND_Y - 6 - nextRandom(state) * 112; // normal bir zıplamayla erişilebilir yükseklikler
    const crowded =
      state.players.some((player) => Math.abs(player.x - x) < 80) ||
      state.powerUps.some((orb) => Math.hypot(orb.x - x, orb.y - y) < 90);
    if (!crowded) break;
  }
  state.powerUps.push({ id: state.nextId, type, x, y, ttl: POWER_UP_LIFETIME });
  state.nextId += 1;
  pushEvent(state, "spawn", x, y, 0.8, { power: type });
}

function updatePowerUps(state: HeadBallState, h: number): void {
  for (const orb of state.powerUps) orb.ttl -= h;
  state.powerUps = state.powerUps.filter((orb) => orb.ttl > 0);
  // Balonlar rastgele aralıklarla, öncekiler dururken de doğabilir.
  state.spawnIn -= h;
  if (state.spawnIn <= 0) {
    if (state.powerUps.length < MAX_POWER_UPS) spawnPowerUp(state);
    state.spawnIn = randomSpawnDelay(state);
  }

  state.powerUps = state.powerUps.filter((orb) => {
    let best = -1;
    let bestGap = 0;
    state.players.forEach((player, index) => {
      const gap = player.r + POWER_UP_RADIUS - Math.hypot(player.x - orb.x, player.y - orb.y);
      if (gap > bestGap) {
        best = index;
        bestGap = gap;
      }
    });
    if (best < 0) return true;
    // Balonu yalnızca bir kişi alır; bazı balonlar rakibi etkiler.
    const target = state.players[RIVAL_POWER_UPS.includes(orb.type) ? 1 - best : best];
    target.effects[orb.type] = Math.max(target.effects[orb.type], POWER_UP_DURATION[orb.type]);
    pushEvent(state, "powerup", orb.x, orb.y, 1, { player: best, power: orb.type });
    return false;
  });
}

// ------------------------------------------------------------------ simülasyon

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
  updateGoals(state, h);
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
  {
    const scorer =
      ball.y > state.goalTops[0] && ball.x + BALL_RADIUS < GOAL_DEPTH ? 1
        : ball.y > state.goalTops[1] && ball.x - BALL_RADIUS > FIELD_WIDTH - GOAL_DEPTH ? 0
          : null;
    if (scorer !== null) {
      state.goals[scorer] += 1;
      state.lastScorer = scorer;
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
        if (state.resetIn <= KICKOFF_FREEZE) {
          kickoff(state, state.lastScorer === null ? null : 1 - state.lastScorer);
        } else simulate(state, IDLE_INPUTS, h, false);
      } else if (state.resetIn === 0) {
        releaseServe(state);
      }
      continue;
    }
    const scorer = simulate(state, inputs, h, true);
    if (scorer !== null) return scorer;
  }
  return null;
}
