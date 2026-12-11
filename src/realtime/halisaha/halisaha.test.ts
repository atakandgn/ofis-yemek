/**
 * Halı Saha saf mantık testleri: fizik, maç akışı, lobi kuralları.
 * Çalıştır: node --import tsx src/realtime/halisaha/halisaha.test.ts
 */
import assert from "node:assert/strict";
import { BALL, EMOTES_RULES, FIELD_SIZES, KICK, MATCH, PLAYER, POWERS, POWERUPS, TICK_RATE, type GameMode, type PowerId } from "./config.js";
import { DEFAULT_PROFILE, FACES, HATS, POWER_IDS, SUITS, mergeProfile } from "./cosmetics.js";
import { HaliSahaLobby, normalizeLobbyCode, sanitizeChat } from "./lobby.js";
import { HaliSahaMatch } from "./match.js";
import {
  EMPTY_INPUT,
  applyPlayerModifiers,
  createBall,
  createField,
  createPlayer,
  detectGoal,
  sanitizeInput,
  spawnPosition,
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

type Settings = ConstructorParameters<typeof HaliSahaMatch>[0];
function settings(patch: Partial<Settings> = {}): Settings {
  return { durationMin: 3, goalLimit: 3, fieldSize: "medium", gameMode: "classic" as GameMode, theme: "klasik", ...patch };
}
function entry(id: number, name: string, team: "red" | "blue") {
  return { id, name, team, ...DEFAULT_PROFILE };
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
    settings({ goalLimit: 1 as 3 }),
    [entry(1, "Ali", "red"), entry(2, "Ece", "blue")],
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
    settings({ goalLimit: 0, fieldSize: "small" }),
    [entry(1, "Ali", "red"), entry(2, "Ece", "blue")],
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
    settings(),
    [entry(1, "Ali", "red"), entry(2, "Ece", "blue")],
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
  assert.equal(lobby.startBlocker(), "İki takımda da en az 1 oyuncu olmalı");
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
  assert.equal(lobby.member(5)?.team, "red", "Takımlarda yer varsa sıradaki oyuncu az olan takıma girer");
  assert.equal(lobby.mode, "3v2");
  assert.equal(lobby.setTeam(5, 5, "spectator").ok, true, "Oyuncu kendini izleyiciye alabilir");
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
  assert.equal(lobby.updateSettings(3, { gameMode: "powers" }).ok, true, "Host Özel Güçler modunu seçebilir");
  assert.equal(lobby.settings.gameMode, "powers");
  assert.equal(lobby.updateSettings(3, { gameMode: "chaos" }).ok, false, "Bilinmeyen mod reddedilmeli");
  assert.equal(lobby.settings.durationMin, 5, "Mod değişince diğer ayarlar korunmalı");
  assert.equal(lobby.settings.theme, "klasik", "Varsayılan saha teması klasik");
  assert.equal(lobby.updateSettings(3, { theme: "karli" }).ok, true, "Host saha temasını seçebilir");
  assert.equal(lobby.updateSettings(3, { theme: "mars" as never }).ok, false, "Bilinmeyen tema reddedilmeli");
  assert.equal(lobby.settings.theme, "karli");

  // Kostüm: geçersiz kimlikler yok sayılır, maç kadrosuna kopyalanır
  assert.ok(lobby.setProfile(4, { hat: "sihirbaz", face: "yok-boyle-bir-sey" }).ok);
  assert.deepEqual({ ...lobby.member(4)?.profile }, { hat: "sihirbaz", face: "none", suit: "none" });
  assert.ok(lobby.setProfile(4, { hat: "tac", face: "kahkaha", suit: "simsek" }).ok);
  assert.deepEqual({ ...lobby.member(4)?.profile }, { hat: "tac", face: "kahkaha", suit: "simsek" });
  assert.equal(lobby.view().members.find((member) => member.userId === 4)?.hat, "tac", "Lobi görünümü kostümü taşımalı");
  assert.equal(lobby.updateSettings(4, { durationMin: 10 }).ok, false, "Ayarları yalnızca host değiştirir");

  // Maç → bitiş → herkes lobiye döner
  for (const member of lobby.members) if (member.team !== "spectator") lobby.setReady(member.userId, true);
  const started = lobby.start(3);
  assert.ok(started.ok, started.ok ? "" : (started as { error: string }).error);
  assert.equal(lobby.phase, "match");
  assert.equal(lobby.match!.roster.get(4)?.face, "kahkaha", "Kadro, oyuncunun kostümünü taşımalı");
  assert.equal(lobby.match!.settings.gameMode, "powers");
  assert.equal(lobby.match!.settings.theme, "karli", "Maç seçilen temayla başlamalı");
  assert.equal(lobby.setTeam(3, 4, "blue").ok, false, "Maç sürerken takım değişmez");
  lobby.match!.forceFinish("forfeit", "red");
  lobby.finishMatch();
  assert.equal(lobby.phase, "lobby");
  assert.ok(lobby.members.every((member) => !member.ready), "Maç sonunda hazır durumları sıfırlanmalı");
}

// ── 5v5'e kadar takımlar ───────────────────────────────────────────────────
{
  const lobby = new HaliSahaLobby("FIVES", { userId: 1, name: "U1" });
  for (let id = 2; id <= 10; id += 1) assert.ok(lobby.join({ userId: id, name: `U${id}` }).ok);
  assert.equal(lobby.teamCount("red"), 5);
  assert.equal(lobby.teamCount("blue"), 5);
  assert.equal(lobby.mode, "5v5", "10 oyuncu 5v5 olmalı");
  assert.ok(lobby.join({ userId: 11, name: "U11" }).ok);
  assert.equal(lobby.member(11)?.team, "spectator", "Takımlar 5'er kişiyken fazlası izleyici olur");
  assert.equal(lobby.setTeam(11, 11, "red").ok, false, "6. oyuncu takıma giremez");
  for (let id = 12; id <= 14; id += 1) assert.ok(lobby.join({ userId: id, name: `U${id}` }).ok);
  assert.equal(lobby.join({ userId: 15, name: "U15" }).ok, false, "Lobi en fazla 14 kişi");

  // Dengesiz takımlar: 5v3 olmaz, 4v3 olur
  lobby.setTeam(1, 2, "spectator");
  lobby.setTeam(1, 4, "spectator");
  assert.equal(lobby.mode, null, "5v3 geçersiz");
  assert.match(lobby.startBlocker() ?? "", /dengesiz \(5v3\)/);
  lobby.setTeam(1, 3, "spectator");
  assert.equal(lobby.mode, "4v3", "4v3 geçerli");

  for (const member of lobby.members) if (member.team !== "spectator") lobby.setReady(member.userId, true);
  const started = lobby.start(1);
  assert.ok(started.ok, "4v3 maç başlamalı");
  if (started.ok) assert.equal(started.match.world.players.length, 7);
}

// ── Diziliş: 1–5 kişilik takımlar kendi yarı sahasında, orta yuvarlak dışında, üst üste değil ──
for (const size of ["small", "medium", "large"] as const) {
  const spec = FIELD_SIZES[size];
  for (let teamSize = 1; teamSize <= 5; teamSize += 1) {
    for (const team of ["red", "blue"] as const) {
      const spots = Array.from({ length: teamSize }, (_, index) => spawnPosition(spec, team, index, teamSize));
      for (const spot of spots) {
        assert.ok((team === "red" ? spot.x < 0 : spot.x > 0), `${size} ${teamSize}: kendi yarı sahasında`);
        assert.ok(Math.hypot(spot.x, spot.y) >= spec.kickoffRadius + PLAYER.radius, `${size} ${teamSize}: orta yuvarlak dışında`);
        assert.ok(Math.abs(spot.x) < spec.halfWidth - PLAYER.radius && Math.abs(spot.y) < spec.halfHeight - PLAYER.radius, `${size} ${teamSize}: saha içinde`);
      }
      for (let i = 0; i < spots.length; i += 1) {
        for (let j = i + 1; j < spots.length; j += 1) {
          assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y) > PLAYER.radius * 2 * POWERS.tank.radiusMul, `${size} ${teamSize}: oyuncular üst üste değil`);
        }
      }
    }
  }
}

// ── Topun tavan hızı (file/direk delinmesin) ───────────────────────────────
{
  const w = world([]);
  w.ball.x = 0;
  w.ball.vx = 40;
  stepWorld(w, new Map(), null);
  assert.ok(Math.hypot(w.ball.vx, w.ball.vy) <= BALL.maxSpeed + 1e-9, "Top tavan hızı aşmamalı");
  assert.ok(BALL.maxSpeed < BALL.radius, "Tavan hız yarıçaptan küçük olmalı");
}

// ── Güç çarpanları (fizik) ─────────────────────────────────────────────────
{
  // Turbo: uç hız artar; istemci tahmini aynı çarpanla birebir örtüşür
  const turbo = world([createPlayer(1, "red", -400, -100)]);
  turbo.ball.y = 150;
  applyPlayerModifiers(turbo.players[0], "turbo", false);
  const predicted = createPlayer(1, "red", -400, -100);
  applyPlayerModifiers(predicted, "turbo", false);
  const run = new Map([[1, { mx: 1, my: 0, kick: false }]]);
  for (let tick = 0; tick < 150; tick += 1) {
    stepWorld(turbo, run, null);
    stepPlayerSolo(predicted, { mx: 1, my: 0, kick: false }, field, null);
  }
  const normalTerminal = (PLAYER.acceleration * PLAYER.damping) / (1 - PLAYER.damping);
  assert.ok(turbo.players[0].vx > normalTerminal * 1.5, "Turbo uç hızı belirgin artırmalı");
  assert.ok(Math.abs(turbo.players[0].x - predicted.x) < 1e-9, "Turbo tahmini sunucuyla örtüşmeli");

  // Donmuş: yavaş ve şut atamaz
  const frozen = createPlayer(1, "red", -PLAYER.radius - BALL.radius - 2, 0);
  applyPlayerModifiers(frozen, null, true);
  const frozenWorld = world([frozen]);
  const kickTry = stepWorld(frozenWorld, new Map([[1, { mx: 0, my: 0, kick: true }]]), null);
  assert.ok(!kickTry.events.some((event) => event.type === "kick"), "Donmuş oyuncu şut atamaz");

  // Bombacı: daha sert şut + "super" işareti
  const bomber = createPlayer(1, "red", -PLAYER.radius - BALL.radius - 2, 0);
  applyPlayerModifiers(bomber, "bomb", false);
  const bombWorld = world([bomber]);
  const bomb = stepWorld(bombWorld, new Map([[1, { mx: 0, my: 0, kick: true }]]), null);
  const kick = bomb.events.find((event) => event.type === "kick");
  assert.ok(kick && kick.type === "kick" && kick.super, "Bombacı şutu 'super' işaretli olmalı");
  assert.ok(bombWorld.ball.vx > KICK.strength * 1.5, "Bombacı şutu normalden çok daha sert");

  // Tank: büyür ve ağırlaşır
  const tank = createPlayer(1, "red");
  applyPlayerModifiers(tank, "tank", false);
  assert.equal(tank.r, PLAYER.radius * POWERS.tank.radiusMul);
  assert.ok(tank.invMass < PLAYER.invMass);
  applyPlayerModifiers(tank, null, false);
  assert.equal(tank.r, PLAYER.radius, "Güç bitince eski boyuta döner");

  // Hayalet: oyuncunun içinden geçer
  const ghost = createPlayer(1, "red", -40, 0);
  const wall = createPlayer(2, "blue", 0, 0);
  applyPlayerModifiers(ghost, "ghost", false);
  const ghostWorld = world([ghost, wall]);
  ghostWorld.ball.y = 150;
  for (let tick = 0; tick < 90; tick += 1) stepWorld(ghostWorld, new Map([[1, { mx: 1, my: 0, kick: false }]]), null);
  assert.ok(ghost.x > 40, "Hayalet rakibin içinden geçip arkasına çıkmalı");
  assert.ok(Math.abs(wall.x) < 1e-9, "Hayalet, içinden geçtiği oyuncuyu itmez");

  // Mıknatıs: top oyuncuya doğru çekilir
  const magnet = createPlayer(1, "red", -100, 0);
  applyPlayerModifiers(magnet, "magnet", false);
  const magnetWorld = world([magnet]);
  for (let tick = 0; tick < 30; tick += 1) stepWorld(magnetWorld, new Map(), null);
  assert.ok(magnetWorld.ball.x < -5, "Mıknatıs topu kendine çekmeli");
}

// ── Özel Güçler modu: rastgele güçlü balon, süre, gol sonrası sıfırlama ──
{
  const match = new HaliSahaMatch(
    settings({ gameMode: "powers" }),
    [entry(1, "Ali", "red"), entry(2, "Ece", "blue"), entry(3, "Can", "red")],
    { firstKickoff: "red", random: () => 0.5 },
  );
  match.phase = "play";
  // Balonlar kendiliğinden çıkar
  for (let tick = 0; tick < POWERUPS.firstSpawnTicks + 2; tick += 1) match.step();
  assert.equal(match.bubbleCount, 1, "İlk balon belirlenen sürede çıkmalı");
  const spawn = match.drainEvents().find((event) => event.e.type === "bubble");
  assert.ok(spawn && spawn.e.type === "bubble" && POWER_IDS.includes(spawn.e.power), "Balon olayı gücüyle yayınlanmalı");
  const puRow = match.snapshot().pu[0];
  assert.ok(puRow && puRow[3] === match.bubblePowers[0], "Snapshot balonu ve gücünü taşımalı");
  assert.ok(puRow[4] > 0 && puRow[4] <= POWERUPS.bubbleLifetimeTicks, "Snapshot balonun kalan süresini taşımalı");

  // Alınmayan balon süresi dolana kadar yerinde kalır, sonra söner
  const lonely = new HaliSahaMatch(settings({ gameMode: "powers" }), [entry(1, "Ali", "red"), entry(2, "Ece", "blue")], { random: () => 0.9 });
  lonely.phase = "play";
  lonely.placeBubble(0, -150, "bomb");
  for (let tick = 0; tick < POWERUPS.bubbleLifetimeTicks - 1; tick += 1) {
    lonely.step();
    lonely.world.players.forEach((player) => { player.x = -400; player.y = 150; });
  }
  assert.ok(lonely.bubblePowers.includes("bomb"), "Balon süresi dolmadan sönmemeli");
  for (let tick = 0; tick < 3; tick += 1) lonely.step();
  assert.ok(!lonely.bubblePowers.includes("bomb"), "Süresi dolan balon sönmeli");
  assert.ok(lonely.drainEvents().some((event) => event.e.type === "bubbleGone"));

  // Balonu kim alırsa balonun gücünü alır (oyuncuya bağlı değil)
  const roket = match.world.players.find((player) => player.id === 1)!;
  match.placeBubble(roket.x, roket.y, "turbo");
  match.step();
  assert.equal(match.powerOf(1)?.active, "turbo", "Turbo balonunu alan turbo kazanmalı");
  const powerEvent = match.drainEvents().find((event) => event.e.type === "power");
  assert.ok(powerEvent && powerEvent.e.type === "power" && powerEvent.e.power === "turbo");
  const row = match.snapshot().p.find((candidate) => candidate[0] === 1)!;
  assert.equal(row[7], "turbo", "Snapshot aktif gücü taşımalı");
  assert.ok(row[8] > 0, "Snapshot kalan süreyi taşımalı");

  // Mavi oyuncu buz balonunu alır → yakındaki rakipler (kırmızılar) donar, takım arkadaşı donmaz
  const buzcu = match.world.players.find((player) => player.id === 2)!;
  const red2 = match.world.players.find((player) => player.id === 3)!;
  buzcu.x = 100; buzcu.y = 0;
  roket.x = 150; roket.y = 30;
  red2.x = -300; red2.y = 0; // menzil dışı
  match.placeBubble(buzcu.x, buzcu.y, "freeze");
  match.step();
  assert.equal(match.powerOf(2)?.active, "freeze");
  assert.ok((match.powerOf(1)?.frozenTicks ?? 0) > 0, "Menzildeki rakip donmalı");
  assert.equal(match.powerOf(3)?.frozenTicks, 0, "Menzil dışındaki rakip donmamalı");
  assert.equal(match.snapshot().p.find((candidate) => candidate[0] === 1)![5] & 2, 2, "Donma bayrağı snapshot'ta");

  // Süre dolunca güç biter
  for (let tick = 0; tick < POWERS.turbo.durationTicks + 2; tick += 1) match.step();
  assert.equal(match.powerOf(1)?.active, null, "Turbo süresi dolunca bitmeli");
  assert.equal(match.powerOf(1)?.frozenTicks, 0, "Donma da çözülmeli");
  assert.ok(match.drainEvents().some((event) => event.e.type === "powerEnd"), "Güç bitişi yayınlanmalı");

  // Gol sonrası güçler ve balonlar sıfırlanır
  match.placeBubble(red2.x, red2.y, "ghost");
  match.step();
  assert.equal(match.powerOf(3)?.active, "ghost", "Hayalet balonunu alan hayalet olmalı");
  match.placeBubble(red2.x, red2.y, "tank");
  match.step();
  assert.equal(match.powerOf(3)?.active, "tank", "Yeni balon eski gücün yerine geçmeli");
  assert.ok(match.drainEvents().some((event) => event.e.type === "powerEnd" && event.e.playerId === 3 && event.e.power === "ghost"), "Eski güç bitişi yayınlanmalı");
  match.placeBubble(0, 100);
  match.world.ball.x = FIELD_SIZES.medium.halfWidth - 2;
  match.world.ball.y = 0;
  match.world.ball.vx = 8;
  for (let tick = 0; tick < 10 && match.phase === "play"; tick += 1) match.step();
  assert.equal(match.phase, "goal");
  for (let tick = 0; tick < MATCH.goalCelebrationTicks + 1; tick += 1) match.step();
  assert.equal(match.phase, "kickoff");
  assert.equal(match.powerOf(3)?.active, null, "Başlama vuruşunda güçler sıfırlanmalı");
  assert.equal(match.bubbleCount, 0, "Başlama vuruşunda balonlar temizlenmeli");
  match.forceFinish("time");
  assert.ok((match.result?.players.find((player) => player.id === 3)?.powerUps ?? 0) >= 1, "İstatistik toplanan gücü saymalı");
}

// ── Balon güçleri rastgele ve çeşitli: art arda aynı güç gelmez ──
{
  let seed = 7;
  const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const match = new HaliSahaMatch(settings({ gameMode: "powers" }), [entry(1, "Ali", "red"), entry(2, "Ece", "blue")], { random });
  match.phase = "play";
  const seen: PowerId[] = [];
  for (let tick = 0; tick < 120 * TICK_RATE; tick += 1) {
    match.world.players.forEach((player) => { player.x = 0; player.y = -FIELD_SIZES.medium.halfHeight + 20; });
    match.step();
    for (const event of match.drainEvents()) if (event.e.type === "bubble") seen.push(event.e.power);
  }
  assert.ok(seen.length >= 8, `Yeterince balon çıkmalı (${seen.length})`);
  assert.ok(new Set(seen).size >= 4, `Farklı güçler çıkmalı: ${seen.join(",")}`);
  for (let index = 1; index < seen.length; index += 1) assert.notEqual(seen[index], seen[index - 1], "Art arda aynı güç gelmemeli");
}

// ── Klasik modda balon çıkmaz ──────────────────────────────────────────────
{
  const match = new HaliSahaMatch(settings(), [entry(1, "Ali", "red"), entry(2, "Ece", "blue")], { random: () => 0.3 });
  match.phase = "play";
  for (let tick = 0; tick < POWERUPS.firstSpawnTicks + POWERUPS.spawnMaxTicks * 2; tick += 1) match.step();
  assert.equal(match.bubbleCount, 0, "Klasik modda güç balonu olmamalı");
  assert.ok(match.snapshot().p.every((row) => row[7] === ""), "Klasik modda kimsede güç olmamalı");
}

// ── İfadeler: spam koruması ────────────────────────────────────────────────
{
  const match = new HaliSahaMatch(settings(), [entry(1, "Ali", "red"), entry(2, "Ece", "blue")]);
  const t0 = 1_000_000;
  assert.equal(match.emote(1, 0, t0), true, "İlk ifade kabul edilmeli");
  assert.equal(match.emote(1, 1, t0 + 300), false, "Bekleme süresi dolmadan ikinci ifade reddedilmeli");
  assert.equal(match.emote(2, 1, t0 + 300), true, "Başka oyuncunun sınırı ayrı");
  assert.equal(match.emote(1, 2, t0 + EMOTES_RULES.cooldownMs + 10), true);
  assert.equal(match.emote(1, 3, t0 + EMOTES_RULES.cooldownMs * 2 + 20), true);
  assert.equal(match.emote(1, 4, t0 + EMOTES_RULES.cooldownMs * 3 + 30), false, "Kısa sürede 3'ten fazla ifade reddedilmeli");
  assert.equal(match.emote(1, 4, t0 + EMOTES_RULES.burstWindowMs + 10), true, "Pencere geçince yeniden atılabilmeli");
  assert.equal(match.emote(1, 99, t0 + 60_000), false, "Geçersiz ifade reddedilmeli");
  assert.equal(match.emote(42, 0, t0 + 60_000), false, "Kadroda olmayan (izleyici) ifade atamaz");
  const emotes = match.drainEvents().filter((event) => event.e.type === "emote");
  assert.equal(emotes.length, 5, "Yalnızca kabul edilen ifadeler yayınlanmalı");
}

// ── Profil doğrulama ───────────────────────────────────────────────────────
{
  assert.deepEqual(mergeProfile(DEFAULT_PROFILE, { hat: "viking", face: "gunes", suit: "gecekartali" }), { hat: "viking", face: "gunes", suit: "gecekartali" });
  assert.deepEqual(mergeProfile(DEFAULT_PROFILE, { character: "tank", hat: "<script>", face: 5, suit: "batman" }), DEFAULT_PROFILE, "Geçersiz seçim yok sayılmalı");
  assert.deepEqual(mergeProfile({ hat: "tac", face: "biyik", suit: "alevadam" }, { face: "none" }), { hat: "tac", face: "none", suit: "alevadam" }, "Kısmi güncelleme");
  assert.ok(SUITS.length >= 15, "Yeterince süper kahraman kostümü olmalı");
  assert.equal(new Set(SUITS.map((suit) => suit.id)).size, SUITS.length, "Kahraman kimlikleri benzersiz");
  assert.ok(HATS.length >= 20 && FACES.length >= 24, "Yeterince kostüm seçeneği olmalı");
  assert.equal(new Set(HATS.map((hat) => hat.id)).size, HATS.length, "Şapka kimlikleri benzersiz");
  assert.equal(new Set(FACES.map((face) => face.id)).size, FACES.length, "Yüz kimlikleri benzersiz");
}

console.log("✅ Halı Saha fizik, maç, lobi, güç ve ifade testleri geçti");
