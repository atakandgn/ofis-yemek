import assert from "node:assert/strict";
import { calculateLeagueScore } from "../../src/utils/gameRules";
import { createSeededRandom } from "./gameTypes";
import {
  advanceCourier, createCourierRoute, createCourierRun, courierScore,
  freezeCourierTraffic, hitsCourierObstacle, LANE_CHANGE_SECONDS, LANE_WIDTH,
  moveCourier, courierDistanceAt, courierSpeedAt, courierObstaclePose, createCourierPickups,
  ROUTE_LENGTH, type CourierRun, type CourierObstacle,
} from "./courierRules";

function randomSeed(seed: number) {
  return () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
}
function drive(run: CourierRun, seconds: number, fps = 60) {
  for (let frame = 0; frame < Math.round(seconds * fps); frame++) advanceCourier(run, 1 / fps);
}
const emptyRun = (boost: "focus" | "doner" | "ayran" = "ayran") => {
  const run = createCourierRun(boost, randomSeed(1));
  run.obstacles = [];
  run.pickups = [];
  run.phase = "playing";
  return run;
};
const obstacle = (id: number, distance: number, lane = 0): CourierObstacle => ({ id, distance, lane, kind: "car", resolved: false });

const seededRouteA = createCourierRun("doner", createSeededRandom(431));
const seededRouteB = createCourierRun("doner", createSeededRandom(431));
const differentSeedRoute = createCourierRun("doner", createSeededRandom(432));
assert.deepEqual(seededRouteA.obstacles, seededRouteB.obstacles);
assert.deepEqual(seededRouteA.pickups, seededRouteB.pickups);
assert.notDeepEqual(seededRouteA.obstacles, differentSeedRoute.obstacles);

// Loading and paused time do not consume route/countdown budgets.
const ready = createCourierRun("doner");
drive(ready, 10);
assert.equal(ready.phase, "loading");
assert.equal(ready.distance, 0);
ready.phase = "ready";
drive(ready, 3);
assert.equal(ready.phase, "ready");
ready.paused = true;
drive(ready, 10);
assert.ok(Math.abs(ready.phaseTime - 3) < 0.01);
ready.paused = false;
drive(ready, 1.02);
assert.equal(ready.phase, "playing");
assert.ok(ready.routeTime < 0.03);

const laneRun = emptyRun();
moveCourier(laneRun, -1);
drive(laneRun, 0.1, 120);
assert.ok(laneRun.x < 0 && laneRun.x > -LANE_WIDTH);
drive(laneRun, 0.1, 120);
assert.equal(laneRun.x, -LANE_WIDTH);
moveCourier(laneRun, -1);
assert.equal(laneRun.lane, -1);
moveCourier(laneRun, 1);
moveCourier(laneRun, 1);
drive(laneRun, 0.2, 120);
assert.equal(laneRun.x, LANE_WIDTH);

// The sweep catches an obstacle even when both endpoints lie outside its box.
assert.equal(hitsCourierObstacle(0, 0, 0, 100, obstacle(0, 50)), true);
assert.equal(hitsCourierObstacle(LANE_WIDTH, 0, LANE_WIDTH, 100, obstacle(0, 50)), false);
assert.equal(hitsCourierObstacle(-LANE_WIDTH, 50, LANE_WIDTH, 50, obstacle(0, 50)), true);

const crashed = emptyRun();
crashed.obstacles = [obstacle(0, 12)];
drive(crashed, 2);
assert.equal(crashed.phase, "result");
assert.equal(crashed.won, false);
assert.equal(crashed.events.filter((event) => event === "finished").length, 1);
drive(crashed, 3);
assert.equal(crashed.events.filter((event) => event === "finished").length, 1);

const shield = emptyRun("doner");
shield.obstacles = [obstacle(0, 12), obstacle(1, 60)];
drive(shield, 1);
assert.equal(shield.shield, false);
assert.equal(shield.phase, "playing");
assert.equal(shield.obstacles[0].resolved, true);
drive(shield, 5);
assert.equal(shield.won, false);
assert.equal(shield.phase, "result");
assert.equal(shield.events.filter((event) => event === "shield").length, 1);

const frozen = emptyRun();
freezeCourierTraffic(frozen);
moveCourier(frozen, -1);
drive(frozen, 2);
assert.equal(frozen.distance, 0);
assert.equal(frozen.x, -LANE_WIDTH);
freezeCourierTraffic(frozen);
assert.ok(frozen.freezeRemaining < 1.01);
drive(frozen, 1.1);
assert.ok(frozen.distance > 0);
assert.equal(frozen.events.filter((event) => event === "freeze").length, 1);
drive(frozen, 59.7);
assert.equal(frozen.phase, "playing");
drive(frozen, 0.3);
assert.equal(frozen.phase, "delivering");

// Identical time steps yield matching progress at common display frame rates.
const snapshots = [5, 15, 30, 60, 120].map((fps) => {
  const run = emptyRun();
  drive(run, 35, fps);
  return run.distance;
});
assert.ok(Math.max(...snapshots) - Math.min(...snapshots) < 0.0001);
for (const [boost, duration] of [["ayran", 60], ["focus", 75], ["doner", 60]] as const) {
  const run = emptyRun(boost);
  drive(run, duration - 0.1);
  assert.equal(run.phase, "playing");
  drive(run, 0.2);
  assert.equal(run.phase, "delivering");
  drive(run, 3.1);
  assert.equal(run.phase, "result");
  assert.equal(run.won, true);
  assert.equal(run.score, boost === "focus" ? 120 : 100);
}
assert.equal(courierScore(ROUTE_LENGTH, false, "doner"), 80);
assert.equal(courierScore(ROUTE_LENGTH, false, "focus"), 96);
for (const boost of ["ayran", "focus", "doner"] as const) {
  assert.equal(calculateLeagueScore("courier", boost, courierScore(ROUTE_LENGTH, false, boost), 100), 80);
  assert.equal(calculateLeagueScore("courier", boost, courierScore(ROUTE_LENGTH, true, boost), 100), 100);
}
assert.equal(calculateLeagueScore("detective", "focus", 96, 100), 96);
assert.equal(calculateLeagueScore("tower", "focus", 180, 180), 100);

assert.equal(courierDistanceAt(60), ROUTE_LENGTH);
assert.equal(courierSpeedAt(0), 28);
assert.equal(courierSpeedAt(60), 64);

// Relative sweeps include moving actors; checking only their final position
// would miss a pedestrian or an oncoming car passing across the rider.
const pedestrian: CourierObstacle = { ...obstacle(0, 100), kind: "pedestrian", encounterTime: 3, crossingDirection: 1 };
assert.equal(courierObstaclePose(pedestrian, 2).x, -LANE_WIDTH);
assert.equal(courierObstaclePose(pedestrian, 4).x, LANE_WIDTH);
assert.equal(hitsCourierObstacle(0, 100, 0, 100, pedestrian, 2, 4), true);
assert.equal(hitsCourierObstacle(0, 0, 0, 10, pedestrian, 2, 4), false);
const approaching: CourierObstacle = { ...obstacle(0, 100), kind: "oncoming", encounterTime: 3, speed: -20 };
assert.equal(courierObstaclePose(approaching, 2).distance, 120);
assert.equal(hitsCourierObstacle(0, 100, 0, 100, approaching, 2, 4), true);
const merging: CourierObstacle = { ...obstacle(0, 100, 1), kind: "traffic", encounterTime: 5, speed: 12, fromLane: -1 };
assert.equal(courierObstaclePose(merging, 3).x, -LANE_WIDTH);
assert.equal(courierObstaclePose(merging, 5).x, LANE_WIDTH);

const trafficFreeze = emptyRun();
trafficFreeze.obstacles = [approaching, pedestrian, merging];
const posesBeforeFreeze = trafficFreeze.obstacles.map((item) => courierObstaclePose(item, trafficFreeze.routeTime));
freezeCourierTraffic(trafficFreeze);
drive(trafficFreeze, 2);
assert.deepEqual(trafficFreeze.obstacles.map((item) => courierObstaclePose(item, trafficFreeze.routeTime)), posesBeforeFreeze);

for (const kind of ["shield", "freeze", "agility"] as const) {
  const run = emptyRun("focus");
  run.pickups = [{ id: 0, lane: 0, distance: 8, kind, resolved: false }];
  drive(run, 0.4);
  assert.equal(run.collected, 1);
  drive(run, 0.2);
  assert.equal(run.collected, 1, "Each pickup must be consumed once");
  assert.equal(run.events.filter((event) => event === `pickup-${kind}`).length, 1);
  if (kind === "shield") assert.equal(run.shield, true);
  if (kind === "freeze") {
    freezeCourierTraffic(run);
    assert.equal(run.freezeAvailable, false);
    assert.equal(run.freezeRemaining, 3);
  }
  if (kind === "agility") {
    moveCourier(run, 1);
    drive(run, 0.1, 120);
    assert.equal(run.x, LANE_WIDTH, "Agility halves the lane-change time");
    run.paused = true;
    const remaining = run.agilityRemaining;
    drive(run, 5);
    assert.equal(run.agilityRemaining, remaining);
    run.paused = false;
    drive(run, 6);
    assert.equal(run.agilityRemaining, 0);
  }
}
const recharge = emptyRun();
freezeCourierTraffic(recharge);
drive(recharge, 3.1);
recharge.pickups = [{ id: 0, lane: 0, distance: recharge.distance + 3, kind: "freeze", resolved: false }];
drive(recharge, 0.2);
assert.equal(recharge.freezeAvailable, true);
freezeCourierTraffic(recharge);
assert.equal(recharge.events.filter((event) => event === "freeze").length, 2);

// Check random layouts and actually drive their open path through the engine.
let idleLosses = 0;
for (let seed = 1; seed <= 500; seed++) {
  const route = createCourierRoute(randomSeed(seed));
  const distances = [...new Set(route.map((item) => item.distance))];
  assert.equal(distances[0], courierDistanceAt(3));
  assert.ok(distances.at(-1)! < courierDistanceAt(57));
  assert.ok(route.some((item) => item.kind === "pedestrian"));
  assert.ok(route.some((item) => item.kind === "oncoming"));
  assert.ok(route.some((item) => item.kind === "traffic"));
  const early = route.filter((item) => item.encounterTime! < 20);
  const late = route.filter((item) => item.encounterTime! >= 40);
  assert.ok(late.length > early.length, "Traffic should become denser");
  for (let i = 0; i < distances.length; i++) {
    const row = route.filter((item) => item.distance === distances[i]);
    assert.ok(row.length >= 1 && row.length <= 2);
    assert.equal(new Set(row.map((item) => item.lane)).size, row.length);
    if (i > 0) {
      const previous = route.find((item) => item.distance === distances[i - 1])!;
      assert.ok(row[0].encounterTime! - previous.encounterTime! > 2 * LANE_CHANGE_SECONDS + 0.7);
    }
  }
  const pickups = createCourierPickups(route, randomSeed(seed));
  assert.equal(new Set(pickups.map((pickup) => pickup.kind)).size, 3);
  assert.ok(pickups.every((pickup) => !distances.includes(pickup.distance)));
  const run = emptyRun();
  run.obstacles = route;
  for (let i = 0; i < 64 * 30; i++) {
    const next = run.obstacles.find((item) => !item.resolved);
    if (next && next.encounterTime! - run.routeTime < 0.65) {
      const blocked = run.obstacles.filter((item) => item.distance === next.distance).map((item) => item.lane);
      const target = [-1, 0, 1].find((lane) => !blocked.includes(lane))!;
      if (run.lane !== target) moveCourier(run, target > run.lane ? 1 : -1);
    }
    advanceCourier(run, 1 / 30);
  }
  assert.equal(run.won, true, `Unreachable route: seed ${seed}`);
  const idle = createCourierRun("ayran", randomSeed(seed));
  idle.phase = "playing";
  drive(idle, 64, 30);
  if (!idle.won) idleLosses++;
}
assert.ok(idleLosses >= 490, `Idle riders should not win: ${idleLosses}/500 losses`);
console.log(`✅ Kurye: 500 hareketli rota, yayalar, trafik, güç toplama, hız, çarpışma, zamanlama ve skor testleri geçti. Hareketsiz sürüşte ${idleLosses}/500 kayıp.`);
