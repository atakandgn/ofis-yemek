import type { BossBoostId } from "./gameTypes";

export const ROUTE_LENGTH = 2760;
export const ROUTE_SECONDS = 60;
export const LANE_WIDTH = 3.2;
export const LANE_CHANGE_SECONDS = 0.18;
export const FIXED_STEP = 1 / 120;
export type CourierPhase = "loading" | "ready" | "playing" | "crashed" | "delivering" | "result";
export type ObstacleKind = "barrier" | "cones" | "car" | "works" | "traffic" | "oncoming" | "pedestrian";
export interface CourierObstacle {
  id: number;
  lane: number;
  distance: number;
  kind: ObstacleKind;
  resolved: boolean;
  encounterTime?: number;
  speed?: number;
  fromLane?: number;
  crossingDirection?: number;
  hit?: boolean;
}
export type PickupKind = "shield" | "freeze" | "agility";
export interface CourierPickup {
  id: number;
  lane: number;
  distance: number;
  kind: PickupKind;
  resolved: boolean;
}
export type CourierEvent = "shield" | "crash" | "arrival" | "finished" | "freeze" | "pickup-shield" | "pickup-freeze" | "pickup-agility" | "streak";
export interface CourierRun {
  boostId: BossBoostId;
  phase: CourierPhase;
  paused: boolean;
  phaseTime: number;
  routeTime: number;
  distance: number;
  lane: number;
  x: number;
  startX: number;
  laneTime: number;
  shield: boolean;
  freezeAvailable: boolean;
  freezeRemaining: number;
  agilityRemaining: number;
  pickups: CourierPickup[];
  collected: number;
  streak: number;
  bestStreak: number;
  won: boolean;
  score: number;
  accumulator: number;
  obstacles: CourierObstacle[];
  events: CourierEvent[];
}

const KINDS: ObstacleKind[] = ["barrier", "cones", "car", "works"];
export const courierDistanceAt = (time: number) => 28 * time + 0.3 * time * time;
export const courierSpeedAt = (time: number) => 28 + 0.6 * time;

/** All traffic uses route time, so focus, freeze and pause affect it equally. */
export function courierObstaclePose(obstacle: CourierObstacle, time: number) {
  const relativeTime = time - (obstacle.encounterTime ?? 0);
  let x = obstacle.lane * LANE_WIDTH;
  if (obstacle.kind === "pedestrian") {
    x = Math.max(-6.4, Math.min(6.4, x + relativeTime * 3.2 * (obstacle.crossingDirection ?? 1)));
  } else if (obstacle.fromLane !== undefined) {
    // Indicators announce the merge; it finishes 650 ms before the encounter.
    const t = Math.max(0, Math.min(1, (relativeTime + 1.65)));
    x = (obstacle.fromLane + (obstacle.lane - obstacle.fromLane) * t) * LANE_WIDTH;
  }
  return { x, distance: obstacle.distance + (obstacle.speed ?? 0) * relativeTime };
}

export function createCourierRoute(random = Math.random): CourierObstacle[] {
  const obstacles: CourierObstacle[] = [];
  // Encounters tighten from ~2.1 s to ~1.1 s. Each row keeps an open lane;
  // moving hazards settle/cross at the scheduled encounter, not at spawn time.
  let row = 0;
  for (let time = 3; time < 57; time += 2.05 - 0.95 * time / 60 + random() * 0.2, row++) {
    const openLane = Math.floor(random() * 3) - 1;
    const lanes = [-1, 0, 1].filter((lane) => lane !== openLane);
    // Alternate scheduled moving encounters so every route contains variety.
    const pedestrian = row >= 2 && row % 6 === 2;
    const moving = !pedestrian && row >= 1 && row % 3 !== 0;
    const blocked = !pedestrian && time > 16 && random() < 0.45 + time / 150
      ? lanes
      : [lanes[Math.floor(random() * lanes.length)]];
    for (const [index, lane] of blocked.entries()) {
      const kind = pedestrian ? "pedestrian" : moving && index === 0
        ? time > 25 && row % 2 === 0 ? "oncoming" : "traffic"
        : KINDS[Math.floor(random() * KINDS.length)];
      obstacles.push({
        id: obstacles.length, lane, distance: courierDistanceAt(time), kind,
        encounterTime: time, resolved: false,
        speed: kind === "traffic" ? 10 + time * 0.12 : kind === "oncoming" ? -14 - time * 0.1 : 0,
        fromLane: kind === "traffic" && blocked.length === 1 && time > 10 ? openLane : undefined,
        crossingDirection: pedestrian ? (random() < 0.5 ? -1 : 1) : undefined,
      });
    }
  }
  return obstacles;
}

export function createCourierPickups(obstacles: CourierObstacle[], random = Math.random): CourierPickup[] {
  const times = [...new Set(obstacles.map((o) => o.encounterTime!))];
  const kinds: PickupKind[] = ["shield", "agility", "freeze"];
  const offset = Math.floor(random() * kinds.length);
  const pickups: CourierPickup[] = [];
  for (let row = 2; row < times.length - 1; row += 5) {
    pickups.push({
      id: pickups.length, kind: kinds[(pickups.length + offset) % kinds.length],
      lane: Math.floor(random() * 3) - 1,
      // Optional rewards sit between encounters, never inside an obstacle row.
      distance: courierDistanceAt((times[row] + times[row + 1]) / 2), resolved: false,
    });
  }
  return pickups;
}

export function createCourierRun(boostId: BossBoostId, random = Math.random): CourierRun {
  const obstacles = createCourierRoute(random);
  return {
    boostId, phase: "loading", paused: false, phaseTime: 0, routeTime: 0,
    distance: 0, lane: 0, x: 0, startX: 0, laneTime: LANE_CHANGE_SECONDS,
    shield: boostId === "doner", freezeAvailable: boostId === "ayran",
    freezeRemaining: 0, won: false, score: 0, accumulator: 0,
    obstacles, pickups: createCourierPickups(obstacles, random), events: [],
    agilityRemaining: 0, collected: 0, streak: 0, bestStreak: 0,
  };
}

export function moveCourier(run: CourierRun, direction: -1 | 1): void {
  if (run.phase !== "playing" || run.paused) return;
  const nextLane = Math.max(-1, Math.min(1, run.lane + direction));
  if (nextLane === run.lane) return;
  run.startX = run.x;
  run.laneTime = 0;
  run.lane = nextLane;
}

export function freezeCourierTraffic(run: CourierRun): void {
  if (run.phase !== "playing" || run.paused || !run.freezeAvailable || run.freezeRemaining > 0) return;
  run.freezeAvailable = false;
  run.freezeRemaining = 3;
  run.events.push("freeze");
}

export function courierScore(distance: number, delivered: boolean, boostId: BossBoostId): number {
  const base = delivered ? 100 : Math.floor(80 * Math.max(0, Math.min(1, distance / ROUTE_LENGTH)));
  return Math.floor(base * (boostId === "focus" ? 1.2 : 1));
}

export function obstacleHalfDepth(kind: ObstacleKind): number {
  return ["car", "traffic", "oncoming"].includes(kind) ? 2 : kind === "pedestrian" ? 0.35 : kind === "cones" ? 0.7 : 0.9;
}

/** Swept point vs expanded obstacle box in road-space (x, distance). */
export function hitsCourierObstacle(
  fromX: number, fromDistance: number, toX: number, toDistance: number,
  obstacle: CourierObstacle,
  fromTime = 0, toTime = fromTime,
): boolean {
  const before = courierObstaclePose(obstacle, fromTime);
  const after = courierObstaclePose(obstacle, toTime);
  const halfWidth = (obstacle.kind === "pedestrian" ? 0.35 : 1.05) + 0.45;
  return sweptBoxHit(fromX - before.x, fromDistance - before.distance,
    toX - after.x, toDistance - after.distance, halfWidth, obstacleHalfDepth(obstacle.kind) + 0.9);
}

function sweptBoxHit(fromX: number, fromZ: number, toX: number, toZ: number, halfWidth: number, halfDepth: number): boolean {
  let enter = 0;
  let exit = 1;
  for (const [from, to, center, half] of [
    [fromX, toX, 0, halfWidth],
    [fromZ, toZ, 0, halfDepth],
  ]) {
    const delta = to - from;
    if (Math.abs(delta) < 1e-9) {
      if (from < center - half || from > center + half) return false;
    } else {
      const a = (center - half - from) / delta;
      const b = (center + half - from) / delta;
      enter = Math.max(enter, Math.min(a, b));
      exit = Math.min(exit, Math.max(a, b));
      if (enter > exit) return false;
    }
  }
  return true;
}

function stepCourier(run: CourierRun, dt: number): void {
  run.phaseTime += dt;
  if (run.phase === "ready") {
    if (run.phaseTime >= 4) { run.phase = "playing"; run.phaseTime = 0; }
    return;
  }
  if (run.phase === "crashed" || run.phase === "delivering") {
    const delay = run.phase === "crashed" ? 1.2 : 3;
    if (run.phaseTime >= delay) {
      run.won = run.phase === "delivering";
      run.score = courierScore(run.distance, run.won, run.boostId);
      run.phase = "result";
      run.events.push("finished");
    }
    return;
  }
  if (run.phase !== "playing") return;
  const oldX = run.x;
  const oldDistance = run.distance;
  const oldTime = run.routeTime;
  run.laneTime = Math.min(LANE_CHANGE_SECONDS, run.laneTime + dt * (run.agilityRemaining > 0 ? 2 : 1));
  run.agilityRemaining = Math.max(0, run.agilityRemaining - dt);
  run.x = run.laneTime >= LANE_CHANGE_SECONDS
    ? run.lane * LANE_WIDTH
    : run.startX + (run.lane * LANE_WIDTH - run.startX) * run.laneTime / LANE_CHANGE_SECONDS;
  const frozenDt = Math.min(dt, run.freezeRemaining);
  run.freezeRemaining = Math.max(0, run.freezeRemaining - dt);
  run.routeTime = Math.min(ROUTE_SECONDS, run.routeTime + (dt - frozenDt) * (run.boostId === "focus" ? 0.8 : 1));
  // 28 -> 64 units/sec: >2x the previous route's end speed, same base duration.
  run.distance = courierDistanceAt(run.routeTime);
  for (const obstacle of run.obstacles) {
    if (obstacle.resolved) continue;
    if (hitsCourierObstacle(oldX, oldDistance, run.x, run.distance, obstacle, oldTime, run.routeTime)) {
      obstacle.resolved = true;
      obstacle.hit = true;
      run.streak = 0;
      if (run.shield) {
        run.shield = false;
        run.events.push("shield");
      } else {
        run.phase = "crashed";
        run.phaseTime = 0;
        run.events.push("crash");
        break;
      }
    } else if (run.distance > courierObstaclePose(obstacle, run.routeTime).distance + obstacleHalfDepth(obstacle.kind) + 0.9) {
      obstacle.resolved = true;
      run.streak++;
      run.bestStreak = Math.max(run.bestStreak, run.streak);
      if (run.streak % 5 === 0) run.events.push("streak");
    }
  }
  if (run.phase === "playing") for (const pickup of run.pickups) {
    if (pickup.resolved) continue;
    const x = pickup.lane * LANE_WIDTH;
    if (sweptBoxHit(oldX - x, oldDistance - pickup.distance, run.x - x, run.distance - pickup.distance, 1, 1.5)) {
      pickup.resolved = true;
      run.collected++;
      if (pickup.kind === "shield") run.shield = true;
      if (pickup.kind === "freeze") run.freezeAvailable = true;
      if (pickup.kind === "agility") run.agilityRemaining = 6;
      run.events.push(`pickup-${pickup.kind}`);
    } else if (run.distance > pickup.distance + 1.5) pickup.resolved = true;
  }
  run.score = courierScore(run.distance, false, run.boostId);
  if (run.phase === "playing" && run.routeTime >= ROUTE_SECONDS) {
    run.phase = "delivering";
    run.phaseTime = 0;
    run.events.push("arrival");
  }
}

export function advanceCourier(run: CourierRun, deltaSeconds: number): void {
  if (run.paused || run.phase === "loading" || run.phase === "result") return;
  // Cap long browser stalls; a stalled frame must not spend the player's
  // reaction window. Fixed steps otherwise preserve 30/60/120 Hz behavior.
  run.accumulator += Math.max(0, Math.min(0.25, deltaSeconds));
  while (run.accumulator + 1e-10 >= FIXED_STEP) {
    stepCourier(run, FIXED_STEP);
    run.accumulator -= FIXED_STEP;
    // stepCourier mutates the phase; TypeScript otherwise keeps the narrowing
    // from the guard above across this function call.
    if ((run.phase as CourierPhase) === "result") { run.accumulator = 0; break; }
  }
}
