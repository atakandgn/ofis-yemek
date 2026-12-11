/**
 * Halı Saha saf mantık testleri: fizik, maç akışı, lobi kuralları.
 * Çalıştır: node --import tsx src/realtime/halisaha/halisaha.test.ts
 */
import assert from "node:assert/strict";
import { BALL, FIELD_SIZES, KICK, MATCH, PLAYER, TICK_RATE } from "./config.js";
import { HaliSahaLobby, normalizeLobbyCode, sanitizeChat } from "./lobby.js";
import { HaliSahaMatch } from "./match.js";
import {
  EMPTY_INPUT,
  createBall,
  createField,
  createPlayer,
  detectGoal,
  sanitizeInput,
  stepPlayerSolo,
  stepWorld,
  type PlayerInput,
  type WorldState,
} from "./physics.js";

const field = createField("medium");
const W = FIELD_SIZES.medium.halfWidth;
const H = FIELD_SIZES.medium.halfHeight;
const G = FIELD_SIZES.medium.goalHalf;

function world(players = [createPlayer(1, "red", -100, 0)]): WorldState {
  return { field, ball: createBall(), players };
}

// ── Girdi temizleme ─────────────────────────────────────────────────────────
{
  const diag = sanitizeInput({ mx: 1, my: 1, kick: true });
  assert.ok(Math.abs(Math.hypot(diag.mx, diag.my) - 1) < 1e-9, "Çapraz girdi normalize edilmeli");
  assert.deepEqual(sanitizeInput({ mx: Number.NaN, my: 7 } as unknown as PlayerInput), { mx: 0, my: 1, kick: false });
}

// ── İvme + sürtünme: uç hıza yakınsar ───────────────────────────────────────
{
  const w = world([createPlayer(1, "red", -400, -100)]);
  w.ball.y = 150; // top yoldan çekilsin
  const inputs = new Map([[1, { mx: 1, my: 0, kick: false }]]);
  for (let tick = 0; tick < 150; tick += 1) stepWorld(w, inputs, null);
  const terminal = (PLAYER.acceleration * PLAYER.damping) / (1 - PLAYER.damping);
  assert.ok(Math.abs(w.players[0].vx - terminal) < 0.05, `Uç hız ≈ ${terminal.toFixed(2)} olmalı (${w.players[0].vx})`);
  // Şut basılıyken daha yavaş
  const slow = world([createPlayer(1, "red", -400, -100)]);
  slow.ball.y = 150;
  const kickInputs = new Map([[1, { mx: 1, my: 0, kick: true }]]);
  for (let tick = 0; tick < 150; tick += 1) stepWorld(slow, kickInputs, null);
  assert.ok(slow.players[0].vx < w.players[0].vx * 0.8, "Şut tuşu basılıyken oyuncu yavaşlamalı");
}

// ── Şut: menzildeyse top güçlü vurulur, basış başına bir kez ────────────────
{
  const player = createPlayer(1, "red", -PLAYER.radius - BALL.radius - 2, 0);
  const w = world([player]);
  const result = stepWorld(w, new Map([[1, { mx: 0, my: 0, kick: true }]]), null);
  assert.ok(result.events.some((event) => event.type === "kick"), "Menzildeki top vurulmalı");
  assert.ok(w.ball.vx > KICK.strength * 0.9, "Top şut yönünde hızlanmalı");
  const again = stepWorld(w, new Map([[1, { mx: 0, my: 0, kick: true }]]), null);
  assert.ok(!again.events.some((event) => event.type === "kick"), "Tuş bırakılmadan ikinci vuruş olmamalı");
}

// ── Gol: top çizgiyi TAMAMEN geçince sayılır ────────────────────────────────
{
  const ball = createBall();
  ball.x = W + ball.r - 1; // çizgiye değiyor ama tamamen geçmedi
  ball.y = 0;
  assert.equal(detectGoal(ball, field), null, "Top çizgiyi tamamen geçmeden gol olmamalı");
  ball.x = W + ball.r + 0.5;
  assert.equal(detectGoal(ball, field), "red", "Sağ kaleye giren top kırmızının golü");
  ball.x = -W - ball.r - 0.5;
  assert.equal(detectGoal(ball, field), "blue", "Sol kaleye giren top mavinin golü");
  ball.y = G + 5;
  assert.equal(detectGoal(ball, field), null, "Kale ağzı dışı gol değil");
}

// ── Top taç çizgisinden seker, file içinde yavaşlar ─────────────────────────
{
  const w = world([]);
  w.ball.x = 0;
  w.ball.y = H - BALL.radius - 1;
  w.ball.vy = 5;
  stepWorld(w, new Map(), null);
  assert.ok(w.ball.vy < 0, "Top taç çizgisinden geri sekmeli");
  assert.ok(w.ball.y <= H - BALL.radius + 1e-6, "Top saha içinde kalmalı");

  const net = world([]);
  net.ball.x = W + 5;
  net.ball.y = 0;
  net.ball.vx = 3;
  stepWorld(net, new Map(), null);
  assert.ok(net.ball.vx < 3 * BALL.netDamping + 1e-6, "File içinde top hızla yavaşlamalı");
  for (let tick = 0; tick < 120; tick += 1) stepWorld(net, new Map(), null);
  assert.ok(net.ball.x < W + FIELD_SIZES.medium.goalDepth, "Top filenin arkasından çıkmamalı");
}

// ── Direkten sekme ──────────────────────────────────────────────────────────
{
  const w = world([]);
  w.ball.x = W - 30;
  w.ball.y = G;
  w.ball.vx = 6;
  let post = false;
  for (let tick = 0; tick < 10; tick += 1) {
    if (stepWorld(w, new Map(), null).events.some((event) => event.type === "post")) post = true;
  }
  assert.ok(post, "Direğe çarpma olayı üretilmeli");
  assert.ok(w.ball.vx < 0, "Top direkten geri sekmeli");
}

// ── Başlama vuruşu: rakip orta yuvarlağa giremez ────────────────────────────
{
  const defender = createPlayer(2, "blue", 120, 0);
  const w = world([defender]);
  const left = new Map([[2, { mx: -1, my: 0, kick: false }]]);
  for (let tick = 0; tick < 200; tick += 1) stepWorld(w, left, { kickingTeam: "red" });
  assert.ok(
    Math.hypot(defender.x, defender.y) >= FIELD_SIZES.medium.kickoffRadius + PLAYER.radius - 0.01,
    "Rakip takım orta yuvarlağa girmemeli",
  );
  assert.ok(defender.x >= 0, "Oyuncu kendi yarı sahasında kalmalı");
}

// ── İstemci tahmini sunucuyla örtüşür (çarpışmasız) ─────────────────────────
{
  const server = world([createPlayer(1, "red", -200, -40)]);
  const predicted = createPlayer(1, "red", -200, -40);
  const pattern: PlayerInput[] = [
    { mx: 1, my: 0, kick: false },
    { mx: 0.7, my: -0.7, kick: true },
    { mx: -1, my: 0, kick: false },
    { mx: 0, my: 1, kick: false },
  ];
  for (let tick = 0; tick < 400; tick += 1) {
    const input = pattern[Math.floor(tick / 50) % pattern.length];
    server.ball.x = 10_000; // top uzakta
    stepWorld(server, new Map([[1, input]]), null);
    stepPlayerSolo(predicted, input, field, null);
  }
  assert.ok(Math.abs(server.players[0].x - predicted.x) < 1e-9 && Math.abs(server.players[0].y - predicted.y) < 1e-9,
    "Tahmin (stepPlayerSolo) sunucu adımıyla birebir aynı olmalı");
}

// ── Maç akışı ───────────────────────────────────────────────────────────────
{
  const match = new HaliSahaMatch(
    { durationMin: 3, goalLimit: 1 as 3, fieldSize: "medium" },
    [{ id: 1, name: "Ali", team: "red" }, { id: 2, name: "Ece", team: "blue" }],
    { firstKickoff: "red" },
  );
  assert.equal(match.phase, "countdown");
  for (let tick = 0; tick < MATCH.countdownTicks; tick += 1) match.step();
  assert.equal(match.phase, "kickoff", "Geri sayımdan sonra başlama vuruşu");
  const startEvents = match.drainEvents().map((event) => event.e.type);
  assert.ok(startEvents.includes("countdown") && startEvents.includes("whistle"));

  // Kırmızı oyuncuyu topun soluna koyup sağa sürsün: kickoff → play
  let seq = 0;
  const red = match.world.players.find((player) => player.id === 1)!;
  red.x = -PLAYER.radius - BALL.radius - 1;
  red.y = 0;
  match.pushInput(1, ++seq, { mx: 1, my: 0, kick: true });
  match.step();
  assert.equal(match.phase, "play", "Topa dokunulunca oyun başlamalı");

  // Topu doğrudan sağ kaleye gönder
  match.world.ball.x = W - 5;
  match.world.ball.y = 0;
  match.world.ball.vx = 8;
  match.world.ball.vy = 0;
  for (let tick = 0; tick < 10 && match.phase === "play"; tick += 1) {
    match.pushInput(1, ++seq, EMPTY_INPUT);
    match.step();
  }
  assert.equal(match.phase, "goal", "Gol evresine geçilmeli");
  assert.deepEqual(match.score, { red: 1, blue: 0 });
  const goal = match.drainEvents().find((event) => event.e.type === "goal");
  assert.ok(goal && goal.e.type === "goal" && goal.e.scorerId === 1 && !goal.e.ownGoal, "Golü atan son dokunan kırmızı oyuncu");
  for (let tick = 0; tick < MATCH.goalCelebrationTicks + MATCH.endScreenDelayTicks + 5; tick += 1) match.step();
  assert.equal(match.finished, true, "Gol limiti dolunca maç bitmeli");
  assert.equal(match.result?.winner, "red");
  assert.equal(match.result?.reason, "goalLimit");
  assert.equal(match.result?.mvpId, 1, "Maçın oyuncusu golcü olmalı");
  assert.equal(match.snapshot().p[0][6], seq, "Snapshot, işlenen son girdi numarasını taşımalı");
}

// ── Süre biter, eşitlikte altın gol uzatması ────────────────────────────────
{
  const match = new HaliSahaMatch(
    { durationMin: 3, goalLimit: 0, fieldSize: "small" },
    [{ id: 1, name: "Ali", team: "red" }, { id: 2, name: "Ece", team: "blue" }],
  );
  match.phase = "play";
  match.clockTicks = 3 * 60 * TICK_RATE - 1;
  match.step();
  assert.equal(match.overtime, true, "Berabere bitince uzatma başlamalı");
  match.removePlayer(2);
  assert.equal(match.phase, "ended", "Takımda kimse kalmazsa maç biter");
  assert.equal(match.result?.winner, "red");
}

// ── Duraklatma ─────────────────────────────────────────────────────────────
{
  const match = new HaliSahaMatch(
    { durationMin: 3, goalLimit: 3, fieldSize: "medium" },
    [{ id: 1, name: "Ali", team: "red" }, { id: 2, name: "Ece", team: "blue" }],
  );
  match.phase = "play";
  assert.equal(match.setPaused(true, "Ali"), true);
  const clock = match.clockTicks;
  for (let tick = 0; tick < 100; tick += 1) match.step();
  assert.equal(match.clockTicks, clock, "Duraklatılınca saat durmalı");
  assert.equal(match.setPaused(false, "Ali"), true);
  for (let tick = 0; tick < MATCH.resumeCountdownTicks; tick += 1) match.step();
  assert.equal(match.phase, "play", "Geri sayımdan sonra oyun devam etmeli");
}

// ── Lobi kuralları ──────────────────────────────────────────────────────────
{
  assert.equal(normalizeLobbyCode(" ab3cd "), "AB3CD");
  assert.equal(normalizeLobbyCode("a!"), null);
  assert.equal(sanitizeChat("  merhaba\n\tdünya  "), "merhaba dünya");
  assert.equal(sanitizeChat("   "), null);

  const lobby = new HaliSahaLobby("ABCDE", { userId: 1, name: "Ali" });
  assert.equal(lobby.startBlocker(), "Takımlar 1v1, 2v1 veya 2v2 olmalı");
  assert.ok(lobby.join({ userId: 2, name: "Ece" }).ok);
  assert.equal(lobby.member(2)?.team, "blue", "İkinci oyuncu boş takıma girmeli");
  assert.equal(lobby.mode, "1v1");
  assert.match(lobby.startBlocker() ?? "", /Hazır bekleniyor: Ece/);
  assert.equal(lobby.start(2).ok, false, "Host olmayan maçı başlatamaz");
  lobby.setReady(2, true);
  assert.equal(lobby.startBlocker(), null, "1v1 ve herkes hazır → başlatılabilir");

  lobby.join({ userId: 3, name: "Can" });
  assert.equal(lobby.member(3)?.team, "red");
  assert.equal(lobby.mode, "2v1");
  lobby.join({ userId: 4, name: "Deniz" });
  assert.equal(lobby.mode, "2v2");
  lobby.join({ userId: 5, name: "Efe" });
  assert.equal(lobby.member(5)?.team, "spectator", "Takımlar doluysa izleyici olmalı");
  assert.equal(lobby.setTeam(5, 5, "red").ok, false, "Dolu takıma geçilemez");
  assert.equal(lobby.setTeam(3, 2, "spectator").ok, false, "Başkasını yalnızca host taşıyabilir");
  assert.equal(lobby.setTeam(1, 2, "spectator").ok, true, "Host herkesi taşıyabilir");
  assert.equal(lobby.mode, "2v1");

  // Host ayrılınca hostluk sıradakine geçer
  const { newHostId } = lobby.leave(1);
  assert.equal(newHostId, 2, "Hostluk katılım sırasındaki bir sonraki üyeye geçmeli");
  assert.equal(lobby.hostId, 2);

  // Kopan host belli süre sonra yetkiyi devreder
  const now = Date.now();
  lobby.setConnected(2, false, now);
  lobby.maintain(now + 9_000);
  assert.equal(lobby.hostId, 3, "Kopuk host'un yetkisi bağlı üyeye geçmeli");
  lobby.join({ userId: 2, name: "Ece" }, now + 10_000);
  assert.equal(lobby.member(2)?.connected, true, "Geri bağlanan üye lobideki yerini korumalı");

  // Kick + yasak
  assert.equal(lobby.kick(3, 5).ok, true);
  assert.equal(lobby.join({ userId: 5, name: "Efe" }).ok, false, "Atılan oyuncu tekrar giremez");
  lobby.unban(5);
  assert.equal(lobby.join({ userId: 5, name: "Efe" }).ok, true, "Yeniden davet edilen oyuncu girebilir");

  // Ayarlar
  assert.equal(lobby.updateSettings(3, { durationMin: 5, goalLimit: 0, fieldSize: "large" }).ok, true);
  assert.equal(lobby.updateSettings(3, { durationMin: 7 }).ok, false, "Geçersiz süre reddedilmeli");
  assert.equal(lobby.updateSettings(4, { durationMin: 10 }).ok, false, "Ayarları yalnızca host değiştirir");

  // Maç → bitiş → herkes lobiye döner
  for (const member of lobby.members) if (member.team !== "spectator") lobby.setReady(member.userId, true);
  const started = lobby.start(3);
  assert.ok(started.ok, started.ok ? "" : (started as { error: string }).error);
  assert.equal(lobby.phase, "match");
  assert.equal(lobby.setTeam(3, 4, "blue").ok, false, "Maç sürerken takım değişmez");
  lobby.match!.forceFinish("forfeit", "red");
  lobby.finishMatch();
  assert.equal(lobby.phase, "lobby");
  assert.ok(lobby.members.every((member) => !member.ready), "Maç sonunda hazır durumları sıfırlanmalı");
}

console.log("✅ Halı Saha fizik, maç ve lobi testleri geçti");
