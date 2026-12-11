/**
 * Halı Saha fiziği — saf, deterministik fonksiyonlar.
 *
 * Sunucu tüm dünyayı `stepWorld` ile ilerletir (otoriter). İstemci yalnızca kendi oyuncusunu
 * `stepPlayerSolo` ile tahmin eder; iki fonksiyon oyuncu hareketi için AYNI sırayı izler
 * (girdi → entegrasyon → sürtünme → duvarlar → başlama vuruşu bariyeri), böylece çarpışma
 * olmadığında tahmin sunucuyla birebir örtüşür.
 *
 * Koordinat sistemi: saha merkezi (0,0); kırmızı solda (x<0) kaleyi korur ve sağa hücum eder.
 */
import { BALL, FIELD_SIZES, KICK, PLAYER, POWERS, WALLS, type FieldSize, type FieldSpec, type PowerId } from "./config.js";

export type Team = "red" | "blue";

export interface Disc {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  invMass: number;
  damping: number;
  bCoef: number;
}

export interface PlayerBody extends Disc {
  id: number;
  team: Team;
  /** Şut tuşu basılı mı (yavaşlama + parlayan halka). */
  kicking: boolean;
  /** Tuş bırakılınca yeniden kurulur: her basışta en fazla bir vuruş. */
  kickArmed: boolean;
  /** Top ile temas sürüyor mu (dokunuş sayımında tekrar saymamak için). */
  touchingBall: boolean;
  // ── Özel güç çarpanları (applyPlayerModifiers ayarlar; klasik modda hep varsayılan) ──
  /** İvme çarpanı (turbo > 1, donmuş < 1). */
  accelMul: number;
  /** Şut gücü çarpanı (bombacı). */
  kickMul: number;
  /** Donmuş oyuncu şut atamaz. */
  canKick: boolean;
  /** Hayalet: diğer oyuncularla çarpışmaz. */
  ghost: boolean;
  /** Mıknatıs: menzildeki topu kendine çeker. */
  magnet: boolean;
}

/** Hareket girdisi: analog (-1..1) eksenler + şut. Klavye için eksenler -1/0/1 olur. */
export interface PlayerInput {
  mx: number;
  my: number;
  kick: boolean;
}

export const EMPTY_INPUT: PlayerInput = Object.freeze({ mx: 0, my: 0, kick: false });

type Mask = "ball" | "player" | "all";

export interface Segment {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  /** İzin verilen tarafa bakan birim normal. */
  nx: number;
  ny: number;
  twoSided: boolean;
  bCoef: number;
  mask: Mask;
  kind: "boundary" | "net" | "playerBoundary";
}

export interface StaticDisc {
  x: number;
  y: number;
  r: number;
  bCoef: number;
}

export interface Field extends FieldSpec {
  size: FieldSize;
  segments: Segment[];
  posts: StaticDisc[];
}

export interface WorldState {
  field: Field;
  ball: Disc;
  players: PlayerBody[];
}

/** Başlama vuruşu sırasında oyuncuları kendi yarı sahalarında tutar; rakip takım orta yuvarlağa giremez. */
export interface KickoffRule {
  kickingTeam: Team;
}

export type PhysicsEvent =
  | { type: "kick"; playerId: number; x: number; y: number; speed: number; super?: boolean }
  | { type: "touch"; playerId: number; x: number; y: number; speed: number }
  | { type: "bump"; a: number; b: number; x: number; y: number; impact: number }
  | { type: "wall"; x: number; y: number; impact: number }
  | { type: "post"; x: number; y: number; impact: number }
  | { type: "net"; x: number; y: number; impact: number };

export interface StepResult {
  /** Gol atan takım (top kale çizgisini tamamen geçtiyse). */
  goal: Team | null;
  events: PhysicsEvent[];
}

// ── Saha kurulumu ───────────────────────────────────────────────────────────

function segment(
  ax: number, ay: number, bx: number, by: number,
  nx: number, ny: number,
  opts: { bCoef: number; mask: Mask; kind: Segment["kind"]; twoSided?: boolean },
): Segment {
  return { ax, ay, bx, by, nx, ny, twoSided: opts.twoSided ?? false, bCoef: opts.bCoef, mask: opts.mask, kind: opts.kind };
}

export function createField(size: FieldSize): Field {
  const spec = FIELD_SIZES[size];
  const { halfWidth: W, halfHeight: H, goalHalf: G, goalDepth: D, margin: M } = spec;
  const boundary = { bCoef: WALLS.boundaryBCoef, mask: "ball" as const, kind: "boundary" as const };
  const net = { bCoef: WALLS.netBCoef, mask: "all" as const, kind: "net" as const, twoSided: true };
  const outer = { bCoef: WALLS.playerBoundaryBCoef, mask: "player" as const, kind: "playerBoundary" as const };

  const segments: Segment[] = [
    // Top alanı: üst/alt taç çizgileri
    segment(-W, -H, W, -H, 0, 1, boundary),
    segment(-W, H, W, H, 0, -1, boundary),
    // Kale çizgileri (kale ağzı açık)
    segment(-W, -H, -W, -G, 1, 0, boundary),
    segment(-W, G, -W, H, 1, 0, boundary),
    segment(W, -H, W, -G, -1, 0, boundary),
    segment(W, G, W, H, -1, 0, boundary),
    // Sol kale filesi (yanlar + arka)
    segment(-W, -G, -W - D, -G, 0, 1, net),
    segment(-W, G, -W - D, G, 0, -1, net),
    segment(-W - D, -G, -W - D, G, 1, 0, net),
    // Sağ kale filesi
    segment(W, -G, W + D, -G, 0, 1, net),
    segment(W, G, W + D, G, 0, -1, net),
    segment(W + D, -G, W + D, G, -1, 0, net),
    // Oyuncuların dış sınırı
    segment(-W - M, -H - M, W + M, -H - M, 0, 1, outer),
    segment(-W - M, H + M, W + M, H + M, 0, -1, outer),
    segment(-W - M, -H - M, -W - M, H + M, 1, 0, outer),
    segment(W + M, -H - M, W + M, H + M, -1, 0, outer),
  ];

  const posts: StaticDisc[] = [
    { x: -W, y: -G, r: WALLS.postRadius, bCoef: WALLS.postBCoef },
    { x: -W, y: G, r: WALLS.postRadius, bCoef: WALLS.postBCoef },
    { x: W, y: -G, r: WALLS.postRadius, bCoef: WALLS.postBCoef },
    { x: W, y: G, r: WALLS.postRadius, bCoef: WALLS.postBCoef },
  ];

  return { ...spec, size, segments, posts };
}

export function createBall(): Disc {
  return { x: 0, y: 0, vx: 0, vy: 0, r: BALL.radius, invMass: BALL.invMass, damping: BALL.damping, bCoef: BALL.bCoef };
}

export function createPlayer(id: number, team: Team, x = 0, y = 0): PlayerBody {
  return {
    id, team, x, y, vx: 0, vy: 0,
    r: PLAYER.radius, invMass: PLAYER.invMass, damping: PLAYER.damping, bCoef: PLAYER.bCoef,
    kicking: false, kickArmed: true, touchingBall: false,
    accelMul: 1, kickMul: 1, canKick: true, ghost: false, magnet: false,
  };
}

/**
 * Oyuncunun aktif özel gücüne ve donma durumuna göre fizik değerlerini ayarlar.
 * Sunucu her tick, istemci de kendi oyuncusunu tahmin ederken aynı fonksiyonu çağırır.
 */
export function applyPlayerModifiers(player: PlayerBody, power: PowerId | null, frozen: boolean): void {
  const tank = power === "tank";
  player.r = tank ? PLAYER.radius * POWERS.tank.radiusMul : PLAYER.radius;
  player.invMass = tank ? POWERS.tank.invMass : PLAYER.invMass;
  player.accelMul = (power === "turbo" ? POWERS.turbo.accelMul : 1) * (frozen ? POWERS.freeze.frozenAccelMul : 1);
  player.kickMul = power === "bomb" ? POWERS.bomb.kickMul : 1;
  player.canKick = !frozen;
  player.ghost = power === "ghost";
  player.magnet = power === "magnet";
}

/**
 * Takım boyutuna göre başlangıç dizilişi: [orta çizgiye uzaklık (spawnX katı), dikey konum (halfHeight katı)].
 * Hepsi orta yuvarlağın dışında ve kendi yarı sahasında kalır.
 */
const FORMATIONS: Record<number, ReadonlyArray<readonly [number, number]>> = {
  1: [[1, 0]],
  2: [[1, -0.36], [1, 0.36]],
  3: [[0.8, -0.45], [0.8, 0.45], [1.45, 0]],
  4: [[0.75, -0.5], [0.75, 0.5], [1.4, -0.25], [1.4, 0.25]],
  5: [[0.62, 0], [0.8, -0.6], [0.8, 0.6], [1.4, -0.3], [1.4, 0.3]],
};

/** Takımdaki sıraya göre başlangıç noktası. Mavi, kırmızının ayna görüntüsüdür. */
export function spawnPosition(field: FieldSpec, team: Team, index: number, teamSize: number): { x: number; y: number } {
  const side = team === "red" ? -1 : 1;
  const formation = FORMATIONS[Math.max(1, Math.min(5, teamSize))];
  const [dx, dy] = formation[Math.min(index, formation.length - 1)];
  return { x: side * field.spawnX * dx, y: field.halfHeight * dy };
}

/** Herkesi başlangıç dizilişine, topu ortaya koyar. */
export function resetPositions(world: WorldState): void {
  world.ball.x = 0;
  world.ball.y = 0;
  world.ball.vx = 0;
  world.ball.vy = 0;
  for (const team of ["red", "blue"] as const) {
    const members = world.players.filter((player) => player.team === team);
    members.forEach((player, index) => {
      const spawn = spawnPosition(world.field, team, index, members.length);
      player.x = spawn.x;
      player.y = spawn.y;
      player.vx = 0;
      player.vy = 0;
      player.kicking = false;
      player.kickArmed = true;
      player.touchingBall = false;
    });
  }
}

// ── Girdi ───────────────────────────────────────────────────────────────────

/** Ağdan gelen girdiyi güvenli aralığa çeker; çapraz hareket düz hareketten hızlı olmaz. */
export function sanitizeInput(input: Partial<PlayerInput> | null | undefined): PlayerInput {
  let mx = Number(input?.mx);
  let my = Number(input?.my);
  if (!Number.isFinite(mx)) mx = 0;
  if (!Number.isFinite(my)) my = 0;
  mx = Math.max(-1, Math.min(1, mx));
  my = Math.max(-1, Math.min(1, my));
  const length = Math.hypot(mx, my);
  if (length > 1) {
    mx /= length;
    my /= length;
  }
  return { mx, my, kick: input?.kick === true };
}

/** Oyuncuya girdiyi uygular: ivmelenme + şut durumu (vuruşun kendisi `tryKick`). */
function applyInput(player: PlayerBody, input: PlayerInput): void {
  player.kicking = input.kick && player.canKick;
  if (!input.kick) player.kickArmed = true;
  const acceleration = (input.kick ? PLAYER.kickingAcceleration : PLAYER.acceleration) * player.accelMul;
  player.vx += input.mx * acceleration;
  player.vy += input.my * acceleration;
  player.damping = input.kick ? PLAYER.kickingDamping : PLAYER.damping;
}

function tryKick(player: PlayerBody, ball: Disc, events: PhysicsEvent[]): void {
  if (!player.kicking || !player.kickArmed) return;
  const dx = ball.x - player.x;
  const dy = ball.y - player.y;
  const distance = Math.hypot(dx, dy);
  if (distance > player.r + ball.r + KICK.range || distance === 0) return;
  const nx = dx / distance;
  const ny = dy / distance;
  const strength = KICK.strength * player.kickMul;
  ball.vx += nx * strength * ball.invMass;
  ball.vy += ny * strength * ball.invMass;
  clampSpeed(ball, BALL.maxSpeed);
  player.kickArmed = false;
  const event: PhysicsEvent = { type: "kick", playerId: player.id, x: ball.x, y: ball.y, speed: Math.hypot(ball.vx, ball.vy) };
  if (player.kickMul > 1) event.super = true;
  events.push(event);
}

function clampSpeed(disc: Disc, max: number): void {
  const speed = Math.hypot(disc.vx, disc.vy);
  if (speed <= max) return;
  disc.vx *= max / speed;
  disc.vy *= max / speed;
}

/** Mıknatıs gücü: menzildeki top oyuncuya doğru hafifçe çekilir (yakınken daha güçlü). */
function applyMagnet(player: PlayerBody, ball: Disc): void {
  const dx = player.x - ball.x;
  const dy = player.y - ball.y;
  const distance = Math.hypot(dx, dy);
  const { range, pull } = POWERS.magnet;
  if (distance >= range || distance <= player.r + ball.r + 1) return;
  const strength = pull * (1 - (distance / range) * 0.6);
  ball.vx += (dx / distance) * strength;
  ball.vy += (dy / distance) * strength;
}

// ── Çarpışmalar ─────────────────────────────────────────────────────────────

function integrate(disc: Disc, damping: number): void {
  disc.x += disc.vx;
  disc.y += disc.vy;
  disc.vx *= damping;
  disc.vy *= damping;
}

/** İki hareketli diskin çarpışması (kütle ağırlıklı). Darbe büyüklüğünü döndürür (0 = çarpışma yok). */
function collideDiscs(a: Disc, b: Disc): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = a.r + b.r;
  if (distance >= minDistance || distance === 0) return 0;
  const nx = dx / distance;
  const ny = dy / distance;
  const massFactor = a.invMass / (a.invMass + b.invMass);
  const overlap = minDistance - distance;
  a.x += nx * overlap * massFactor;
  a.y += ny * overlap * massFactor;
  b.x -= nx * overlap * (1 - massFactor);
  b.y -= ny * overlap * (1 - massFactor);
  const relative = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (relative >= 0) return 0.0001; // temas var ama birbirlerinden uzaklaşıyorlar
  const bounce = (1 + a.bCoef * b.bCoef) * relative;
  a.vx -= nx * bounce * massFactor;
  a.vy -= ny * bounce * massFactor;
  b.vx += nx * bounce * (1 - massFactor);
  b.vy += ny * bounce * (1 - massFactor);
  return -relative;
}

function collideStatic(disc: Disc, post: StaticDisc): number {
  const dx = disc.x - post.x;
  const dy = disc.y - post.y;
  const distance = Math.hypot(dx, dy);
  const minDistance = disc.r + post.r;
  if (distance >= minDistance || distance === 0) return 0;
  const nx = dx / distance;
  const ny = dy / distance;
  disc.x = post.x + nx * minDistance;
  disc.y = post.y + ny * minDistance;
  const normalSpeed = disc.vx * nx + disc.vy * ny;
  if (normalSpeed >= 0) return 0;
  const bounce = (1 + disc.bCoef * post.bCoef) * normalSpeed;
  disc.vx -= nx * bounce;
  disc.vy -= ny * bounce;
  return -normalSpeed;
}

/**
 * Disk × duvar parçası. Tek yönlü parçalar (saha sınırları) diski her zaman izin verilen tarafa
 * iter; böylece hızlı bir disk çizgiyi aşsa bile geri döner. Uçlar yuvarlak kabul edilir.
 */
function collideSegment(disc: Disc, seg: Segment): number {
  const ex = seg.bx - seg.ax;
  const ey = seg.by - seg.ay;
  const lengthSq = ex * ex + ey * ey;
  const t = ((disc.x - seg.ax) * ex + (disc.y - seg.ay) * ey) / lengthSq;
  let nx: number;
  let ny: number;
  let distance: number;
  if (t >= 0 && t <= 1) {
    const signed = (disc.x - seg.ax) * seg.nx + (disc.y - seg.ay) * seg.ny;
    if (seg.twoSided) {
      const side = signed >= 0 ? 1 : -1;
      nx = seg.nx * side;
      ny = seg.ny * side;
      distance = Math.abs(signed);
    } else {
      nx = seg.nx;
      ny = seg.ny;
      distance = signed; // negatifse çizgiyi geçmiş: yine izin verilen tarafa itilir
    }
  } else {
    const cx = t < 0 ? seg.ax : seg.bx;
    const cy = t < 0 ? seg.ay : seg.by;
    const dx = disc.x - cx;
    const dy = disc.y - cy;
    distance = Math.hypot(dx, dy);
    if (distance === 0) return 0;
    nx = dx / distance;
    ny = dy / distance;
  }
  if (distance >= disc.r) return 0;
  const push = disc.r - distance;
  disc.x += nx * push;
  disc.y += ny * push;
  const normalSpeed = disc.vx * nx + disc.vy * ny;
  if (normalSpeed >= 0) return 0;
  const bounce = (1 + disc.bCoef * seg.bCoef) * normalSpeed;
  disc.vx -= nx * bounce;
  disc.vy -= ny * bounce;
  return -normalSpeed;
}

/** Başlama vuruşu bariyeri: kendi yarı saha + (rakip için) orta yuvarlak dışı. */
export function applyKickoffBarrier(player: PlayerBody, field: FieldSpec, rule: KickoffRule | null): void {
  if (!rule) return;
  const side = player.team === "red" ? -1 : 1;
  // Kendi yarı sahası: kırmızı x ≤ 0, mavi x ≥ 0
  if (player.x * side < 0) {
    player.x = 0;
    if (player.vx * side < 0) player.vx = 0;
  }
  if (player.team === rule.kickingTeam) return;
  const limit = field.kickoffRadius + player.r;
  const distance = Math.hypot(player.x, player.y);
  if (distance >= limit) return;
  let nx: number;
  let ny: number;
  if (distance < 0.0001) {
    nx = side;
    ny = 0;
  } else {
    nx = player.x / distance;
    ny = player.y / distance;
  }
  // Yuvarlağın dışına, kendi tarafına doğru it
  if (nx * side < 0) nx = 0;
  const normalLength = Math.hypot(nx, ny) || 1;
  nx /= normalLength;
  ny /= normalLength;
  if (nx === 0 && ny === 0) nx = side;
  player.x = nx * limit;
  player.y = ny * limit;
  const inward = player.vx * nx + player.vy * ny;
  if (inward < 0) {
    player.vx -= nx * inward;
    player.vy -= ny * inward;
  }
}

function hitsMask(mask: Mask, isBall: boolean): boolean {
  return mask === "all" || (mask === "ball") === isBall;
}

/** Topun kale çizgisini TAMAMEN geçip geçmediği: merkez, çizgiden yarıçap kadar içeride olmalı. */
export function detectGoal(ball: Disc, field: FieldSpec): Team | null {
  if (Math.abs(ball.y) >= field.goalHalf) return null;
  if (ball.x - ball.r > field.halfWidth) return "red"; // sağ kale → kırmızı attı
  if (ball.x + ball.r < -field.halfWidth) return "blue"; // sol kale → mavi attı
  return null;
}

export function ballInNet(ball: Disc, field: FieldSpec): boolean {
  return Math.abs(ball.x) > field.halfWidth && Math.abs(ball.y) < field.goalHalf;
}

/**
 * Tek oyuncuyu tek tick ilerletir (istemci tahmini). Diğer oyuncular ve top hesaba katılmaz;
 * onlarla temas sunucu düzeltmesiyle (reconciliation) gelir.
 */
export function stepPlayerSolo(player: PlayerBody, input: PlayerInput, field: Field, kickoff: KickoffRule | null): void {
  applyInput(player, input);
  integrate(player, player.damping);
  for (const post of field.posts) collideStatic(player, post);
  for (const seg of field.segments) {
    if (hitsMask(seg.mask, false)) collideSegment(player, seg);
  }
  applyKickoffBarrier(player, field, kickoff);
}

/**
 * Bütün dünyayı bir tick ilerletir. `inputs` oyuncu id'sine göre girdi; eksikse oyuncu boş girdi alır.
 * `kickoff` verilirse başlama vuruşu kısıtları uygulanır.
 */
export function stepWorld(
  world: WorldState,
  inputs: ReadonlyMap<number, PlayerInput>,
  kickoff: KickoffRule | null,
): StepResult {
  const events: PhysicsEvent[] = [];
  const { ball, players, field } = world;

  for (const player of players) applyInput(player, inputs.get(player.id) ?? EMPTY_INPUT);
  for (const player of players) tryKick(player, ball, events);
  for (const player of players) if (player.magnet) applyMagnet(player, ball);
  clampSpeed(ball, BALL.maxSpeed);

  for (const player of players) integrate(player, player.damping);
  integrate(ball, ballInNet(ball, field) ? BALL.netDamping : ball.damping);

  // Oyuncu × oyuncu (hayalet olan çarpışmaz)
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      if (players[i].ghost || players[j].ghost) continue;
      const impact = collideDiscs(players[i], players[j]);
      if (impact > 0.6) {
        events.push({
          type: "bump",
          a: players[i].id,
          b: players[j].id,
          x: (players[i].x + players[j].x) / 2,
          y: (players[i].y + players[j].y) / 2,
          impact,
        });
      }
    }
  }

  // Oyuncu × top
  for (const player of players) {
    const impact = collideDiscs(player, ball);
    if (impact > 0) {
      if (!player.touchingBall) {
        events.push({ type: "touch", playerId: player.id, x: ball.x, y: ball.y, speed: impact });
      }
      player.touchingBall = true;
    } else {
      const dx = ball.x - player.x;
      const dy = ball.y - player.y;
      // Küçük bir tolerans: top ayağa yapışık sürülürken her tick yeni dokunuş sayılmasın.
      if (Math.hypot(dx, dy) > player.r + ball.r + 1.5) player.touchingBall = false;
    }
  }

  // Direkler
  for (const post of field.posts) {
    const impact = collideStatic(ball, post);
    if (impact > 0.4) events.push({ type: "post", x: post.x, y: post.y, impact });
    for (const player of players) collideStatic(player, post);
  }

  // Duvarlar ve file
  for (const seg of field.segments) {
    if (hitsMask(seg.mask, true)) {
      const impact = collideSegment(ball, seg);
      if (impact > 0.5) {
        events.push({ type: seg.kind === "net" ? "net" : "wall", x: ball.x, y: ball.y, impact });
      }
    }
    if (hitsMask(seg.mask, false)) {
      for (const player of players) collideSegment(player, seg);
    }
  }

  for (const player of players) applyKickoffBarrier(player, field, kickoff);

  return { goal: detectGoal(ball, field), events };
}
