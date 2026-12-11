/**
 * Halı Saha uçtan uca çok oyunculu testi: gerçek HTTP + Socket.IO sunucusu, gerçek istemci soketleri.
 *
 * Senaryolar: lobi kurma, davet (SSE kaydı + REST listeleme/reddetme), davet linki/kodla katılma,
 * takım değiştirme, hazır/başlat kuralları, 1v1 / 2v1 / 2v2 / 5v5 maç başlatma, girdi → sunucu fiziği,
 * kopup geri bağlanma, host değişimi, lobiden atma, maç sonu lobiye dönüş, Özel Güçler modu,
 * karakter/kostüm seçiminin kaydı ve maç içi ifadelerin spam koruması.
 *
 * Çalıştır: node --import tsx src/realtime/halisaha/halisaha.integration.test.ts
 */
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Server } from "socket.io";
import { io as connect, type Socket } from "socket.io-client";

// Sunucu kodu içe aktarılmadan ÖNCE yalıtılmış veri klasörü
process.env.FOODY_DATA_DIR = mkdtempSync(join(tmpdir(), "halisaha-test-"));
const { db, initializeDatabase } = await import("../../db/index.js");
const { signToken } = await import("../../utils/jwt.js");
const { default: app } = await import("../../app.js");
const { attachHaliSahaSocket } = await import("./socket.js");
type LobbyView = import("./protocol.js").LobbyView;
type MatchStartPayload = import("./protocol.js").MatchStartPayload;
type Snapshot = import("./protocol.js").Snapshot;
type MatchResult = import("./protocol.js").MatchResult;
type TimedMatchEvent = import("./protocol.js").TimedMatchEvent;
type HaliSahaProfile = import("./protocol.js").HaliSahaProfile;

initializeDatabase();
const names = ["Ali", "Ece", "Can", "Deniz", "Efe", "Fatma", "Gökhan", "Hale", "Irmak", "Jale", "Kaan"];
const ids = names.map((name) =>
  Number(db.prepare("INSERT INTO users (username, name, surname, password, approved) VALUES (?, ?, 'Test', 'x', 1)").run(`hs${name}`, name).lastInsertRowid),
);
const tokens = ids.map((id, index) => signToken({ id, username: `hs${names[index]}`, role: "user" }));

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: "*" } });
attachHaliSahaSocket(io);
await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
const address = httpServer.address();
assert.ok(address && typeof address !== "string");
const origin = `http://127.0.0.1:${address.port}`;

interface Client {
  name: string;
  id: number;
  socket: Socket;
  lobby: LobbyView | null;
  matchStart: MatchStartPayload | null;
  snapshot: Snapshot | null;
  result: MatchResult | null;
  kicked: boolean;
  events: TimedMatchEvent[];
  welcomeProfile: HaliSahaProfile | null;
}

function client(index: number): Promise<Client> {
  const socket = connect(`${origin}/halisaha`, { auth: { token: tokens[index] }, transports: ["websocket"], forceNew: true, reconnection: false });
  const state: Client = { name: names[index], id: ids[index], socket, lobby: null, matchStart: null, snapshot: null, result: null, kicked: false, events: [], welcomeProfile: null };
  socket.on("hs:ev", (events: TimedMatchEvent[]) => state.events.push(...events));
  socket.on("hs:welcome", (payload: { profile: HaliSahaProfile }) => (state.welcomeProfile = payload.profile));
  socket.on("hs:lobby", (lobby: LobbyView) => (state.lobby = lobby));
  socket.on("hs:matchStart", (payload: MatchStartPayload) => (state.matchStart = payload));
  socket.on("hs:s", (snapshot: Snapshot) => (state.snapshot = snapshot));
  socket.on("hs:matchEnd", (result: MatchResult) => (state.result = result));
  socket.on("hs:kicked", () => (state.kicked = true));
  socket.on("hs:ping", (payload: { t: number }) => socket.emit("hs:pong", payload));
  return new Promise((resolve, reject) => {
    socket.once("connect", () => resolve(state));
    socket.once("connect_error", reject);
  });
}

function ask<T = { ok: boolean; error?: string }>(c: Client, event: string, payload: unknown = {}): Promise<T> {
  return c.socket.timeout(3000).emitWithAck(event, payload) as Promise<T>;
}

async function until(label: string, predicate: () => boolean, timeoutMs = 3000): Promise<void> {
  const started = Date.now();
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) throw new Error(`Zaman aşımı: ${label}`);
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
}

async function rest(index: number, path: string, method = "GET") {
  const response = await fetch(`${origin}/api/halisaha${path}`, { method, headers: { Authorization: `Bearer ${tokens[index]}` } });
  return { status: response.status, body: await response.json() };
}

const teamOf = (c: Client, userId: number) => c.lobby?.members.find((member) => member.userId === userId)?.team;
const sockets: Client[] = [];

try {
  // ── Kimliksiz bağlantı reddedilir ──
  await assert.rejects(
    new Promise((resolve, reject) => {
      const bad = connect(`${origin}/halisaha`, { auth: { token: "geçersiz-token-123" }, transports: ["websocket"], reconnection: false, forceNew: true });
      bad.once("connect", () => resolve(undefined));
      bad.once("connect_error", (error) => { bad.close(); reject(error); });
    }),
    /Geçersiz oturum/,
  );

  const [ali, ece, can, deniz, efe] = await Promise.all([0, 1, 2, 3, 4].map(client));
  sockets.push(ali, ece, can, deniz, efe);

  // ── Lobi kur + davet ──
  const created = await ask<{ ok: boolean; code: string }>(ali, "hs:create");
  assert.ok(created.ok && /^[A-Z0-9]{5}$/.test(created.code), "Lobi kodu üretilmeli");
  const code = created.code;
  await until("host lobi görünümü", () => ali.lobby?.code === code);
  assert.equal(ali.lobby!.hostId, ali.id, "Lobiyi kuran host olmalı");
  assert.equal(teamOf(ali, ali.id), "red");

  const invited = await ask<{ ok: boolean; invited: string[] }>(ali, "hs:invite", { userIds: [ece.id, can.id] });
  assert.deepEqual(invited.invited.sort(), ["hsCan", "hsEce"]);
  const eceInvites = await rest(1, "/state");
  assert.equal(eceInvites.body.invites.length, 1, "Davet REST ile listelenmeli");
  assert.equal(eceInvites.body.invites[0].code, code);
  const canInvite = (await rest(2, "/state")).body.invites[0];
  assert.equal((await rest(2, `/invites/${canInvite.id}/decline`, "POST")).status, 200, "Davet reddedilebilmeli");
  assert.equal((await rest(2, "/state")).body.invites.length, 0);

  // ── Davet linki / kodla katılma (1v1) ──
  assert.equal((await ask(ece, "hs:join", { code: code.toLowerCase() })).ok, true, "Küçük harfli kodla katılınabilmeli");
  assert.equal((await rest(1, "/state")).body.invites.length, 0, "Katılınca davet düşmeli");
  await until("Ece mavi takımda", () => teamOf(ali, ece.id) === "blue");
  assert.equal(ali.lobby!.mode, "1v1");
  assert.match(ali.lobby!.startBlocker ?? "", /Hazır bekleniyor/);
  assert.equal((await ask(ece, "hs:start")).ok, false, "Host olmayan başlatamaz");
  assert.equal((await ask(ali, "hs:start")).ok, false, "Herkes hazır değilken başlamaz");
  await ask(ece, "hs:ready", { ready: true });
  await until("başlatılabilir", () => ali.lobby?.startBlocker === null);

  // 1v1 maç
  assert.equal((await ask(ali, "hs:start")).ok, true);
  await until("1v1 maç başladı", () => Boolean(ali.matchStart && ece.matchStart));
  assert.equal(ali.matchStart!.roster.length, 2, "1v1 kadro");
  await until("snapshot geldi", () => Boolean(ece.snapshot));
  assert.equal(ece.snapshot!.ph, "countdown");
  assert.equal((await ask(ali, "hs:team", { userId: ali.id, team: "blue" })).ok, false, "Maçta takım değişmez");

  // Girdi → sunucu fiziği (geri sayım bitince oyuncu hareket eder)
  await until("başlama vuruşu", () => ali.snapshot?.ph === "kickoff", 4500);
  const startX = ali.snapshot!.p.find((row) => row[0] === ali.id)![1];
  let seq = 0;
  const pump = setInterval(() => ali.socket.emit("hs:in", [++seq, 1, 0, 0]), 1000 / 60);
  await until("oyuncu sağa koştu", () => {
    const row = ali.snapshot?.p.find((candidate) => candidate[0] === ali.id);
    return Boolean(row && row[1] > startX + 30 && row[6] > 0);
  });
  clearInterval(pump);
  const row = ali.snapshot!.p.find((candidate) => candidate[0] === ali.id)!;
  assert.ok(row[6] <= seq && row[6] > 0, "Snapshot işlenen girdi numarasını (ack) taşımalı");

  // Maç sırasında katılan izleyici olur ve maçı görür
  assert.equal((await ask(deniz, "hs:join", { code })).ok, true);
  await until("Deniz izleyici + maç görüntüsü", () => teamOf(ali, deniz.id) === "spectator" && Boolean(deniz.matchStart && deniz.snapshot));

  // Duraklat / devam (yalnızca host)
  assert.equal((await ask(ece, "hs:pause", { paused: true })).ok, false, "Host olmayan duraklatamaz");
  assert.equal((await ask(ali, "hs:pause", { paused: true })).ok, true);
  await until("duraklatıldı", () => ece.snapshot?.ph === "paused");
  assert.equal((await ask(ali, "hs:pause", { paused: false })).ok, true);
  await until("devam etti", () => ece.snapshot?.ph === "kickoff" || ece.snapshot?.ph === "play", 4500);

  // ── Kopup geri bağlanma (maç sırasında) ──
  ece.socket.disconnect();
  await until("Ece kopuk görünür", () => ali.lobby?.members.find((member) => member.userId === ece.id)?.connected === false);
  const ece2 = await client(1);
  sockets.push(ece2);
  assert.equal((await ask(ece2, "hs:join", { code })).ok, true, "Kopan oyuncu aynı lobiye dönebilmeli");
  await until("Ece geri döndü ve maça dahil", () =>
    ali.lobby?.members.find((member) => member.userId === ece.id)?.connected === true && Boolean(ece2.matchStart && ece2.snapshot));
  assert.equal(teamOf(ali, ece.id), "blue", "Geri dönen oyuncu takımını korumalı");
  assert.equal(ece2.matchStart!.roster.length, 2);

  // ── Hükmen bitiş → herkes lobiye döner ──
  ece2.socket.emit("hs:leave");
  await until("maç sonucu", () => Boolean(ali.result), 4000);
  assert.equal(ali.result!.reason, "forfeit");
  assert.equal(ali.result!.winner, "red");
  await until("lobiye dönüldü", () => ali.lobby?.phase === "lobby");

  // ── 2v1: Can + Efe katılır ──
  assert.equal((await ask(can, "hs:join", { code })).ok, true, "Reddeden de kodla katılabilir");
  assert.equal((await ask(efe, "hs:join", { code })).ok, true);
  await until("üyeler", () => ali.lobby?.members.length === 4);
  // Takım değiştirme: host başkasını taşır, oyuncu kendini taşır; dolu takıma geçilemez
  assert.equal((await ask(ali, "hs:team", { userId: efe.id, team: "spectator" })).ok, true);
  assert.equal((await ask(ali, "hs:team", { userId: can.id, team: "red" })).ok, true, "Host oyuncu taşıyabilmeli");
  assert.equal((await ask(deniz, "hs:team", { team: "blue" })).ok, true, "İzleyici kendini maviye alabilmeli");
  await until("2v1 dizilişi", () => ali.lobby?.mode === "2v1" && teamOf(ali, deniz.id) === "blue" && teamOf(ali, can.id) === "red");
  // 3v1 dengesiz: takıma girilir ama maç başlatılamaz
  assert.equal((await ask(efe, "hs:team", { team: "red" })).ok, true, "Takımda yer varsa geçilebilir (en fazla 5)");
  await until("3v1 dengesiz", () => ali.lobby?.mode === null && /dengesiz/.test(ali.lobby?.startBlocker ?? ""));
  assert.equal((await ask(efe, "hs:team", { team: "spectator" })).ok, true);
  await until("tekrar 2v1", () => ali.lobby?.mode === "2v1");
  assert.equal((await ask(can, "hs:team", { userId: deniz.id, team: "red" })).ok, false, "Başkasını yalnızca host taşır");
  await ask(can, "hs:ready", { ready: true });
  await ask(deniz, "hs:ready", { ready: true });
  await until("2v1 hazır", () => ali.lobby?.startBlocker === null);
  ali.result = null;
  ali.matchStart = null;
  assert.equal((await ask(ali, "hs:start")).ok, true);
  await until("2v1 maç", () => ali.matchStart?.roster.length === 3);

  // ── Host değişimi: host lobiden çıkınca sıradakine geçer ──
  ali.socket.emit("hs:leave");
  await until("yeni host", () => can.lobby?.hostId !== undefined && can.lobby.hostId !== ali.id);
  const newHost = can.lobby!.hostId;
  assert.ok([deniz.id, can.id].includes(newHost), "Hostluk katılım sırasındaki sıradaki üyeye geçmeli");
  // Kırmızıda kimse kalmadıysa maç hükmen biter; kaldıysa yeni host maçı duraklatabilir
  const hostClient = newHost === can.id ? can : deniz;
  if (can.lobby!.phase === "match") assert.equal((await ask(hostClient, "hs:pause", { paused: true })).ok, true, "Yeni host duraklatabilmeli");

  // ── Lobiden atma ──
  const kickResult = await ask(hostClient, "hs:kick", { userId: efe.id });
  assert.equal(kickResult.ok, true);
  await until("Efe atıldı", () => efe.kicked);
  assert.equal((await ask(efe, "hs:join", { code })).ok, false, "Atılan oyuncu tekrar giremez");
  await ask(hostClient, "hs:invite", { userIds: [efe.id] });
  assert.equal((await ask(efe, "hs:join", { code })).ok, true, "Host yeniden davet edince girebilir");

  // ── Sohbet ──
  const chatMessages: Array<{ text: string }> = [];
  deniz.socket.on("hs:chat", (messages: Array<{ text: string }>) => chatMessages.push(...messages));
  assert.equal((await ask(can, "hs:chat", { text: "  merhaba\nlobi  " })).ok, true);
  await until("sohbet iletildi", () => chatMessages.some((message) => message.text === "merhaba lobi"));

  // ── 2v2 kadro ──
  // Maçı bitir (kalan herkes ayrılıp dönerek değil: host maçı duraklatıp kırmızıyı boşaltır)
  if (can.lobby!.phase === "match") {
    const redPlayers = can.lobby!.members.filter((member) => member.team === "red").map((member) => member.userId);
    for (const userId of redPlayers) sockets.find((candidate) => candidate.id === userId && candidate.socket.connected)?.socket.emit("hs:leave");
    await until("maç bitti", () => deniz.lobby?.phase === "lobby", 4000);
  }
  const ali2 = await client(0);
  const ece3 = await client(1);
  sockets.push(ali2, ece3);
  const lobbyCode = deniz.lobby!.code;
  for (const c of [ali2, ece3, can]) if (!deniz.lobby!.members.some((member) => member.userId === c.id)) assert.equal((await ask(c, "hs:join", { code: lobbyCode })).ok, true);
  await until("5 üye", () => (deniz.lobby?.members.length ?? 0) >= 5);
  const host2 = sockets.find((candidate) => candidate.id === deniz.lobby!.hostId && candidate.socket.connected)!;
  const want: Record<number, "red" | "blue" | "spectator"> = { [ali.id]: "red", [can.id]: "red", [ece.id]: "blue", [deniz.id]: "blue", [efe.id]: "spectator" };
  // Önce herkesi izleyiciye al, sonra hedef dizilişi kur (otomatik takım ataması sırası önemsiz olsun)
  for (const userId of Object.keys(want)) assert.equal((await ask(host2, "hs:team", { userId: Number(userId), team: "spectator" })).ok, true);
  for (const [userId, team] of Object.entries(want)) if (team !== "spectator") assert.equal((await ask(host2, "hs:team", { userId: Number(userId), team })).ok, true);
  await until("2v2", () => deniz.lobby?.mode === "2v2");
  for (const c of [ali2, ece3, can, deniz]) if (c.id !== host2.id) await ask(c, "hs:ready", { ready: true });
  await until("2v2 hazır", () => deniz.lobby?.startBlocker === null);
  assert.equal((await ask(host2, "hs:start")).ok, true);
  await until("2v2 maç", () => deniz.matchStart?.roster.length === 4);
  assert.equal(deniz.matchStart!.settings.gameMode, "classic", "Varsayılan mod klasik");

  // ── Maç içi ifadeler: herkese gider, spam engellenir, izleyici atamaz ──
  await until("2v2 snapshot", () => deniz.snapshot?.m === deniz.matchStart?.matchId);
  assert.equal(deniz.snapshot!.p[0].length, 9, "Oyuncu satırı güç bilgisini taşır");
  assert.deepEqual(deniz.snapshot!.pu, [], "Klasik modda balon yok");
  deniz.events = [];
  assert.equal((await ask(can, "hs:emote", { e: 2 })).ok, true, "İlk ifade kabul edilmeli");
  assert.equal((await ask(can, "hs:emote", { e: 3 })).ok, false, "Hemen ardından ikinci ifade reddedilmeli (spam)");
  assert.equal((await ask(efe, "hs:emote", { e: 0 })).ok, false, "İzleyici ifade atamaz");
  assert.equal((await ask(deniz, "hs:emote", { e: 42 })).ok, false, "Geçersiz ifade reddedilir");
  await until("ifade yayınlandı", () => deniz.events.some((event) => event.e.type === "emote" && event.e.playerId === can.id && event.e.emote === 2));
  assert.equal(deniz.events.filter((event) => event.e.type === "emote").length, 1, "Reddedilen ifadeler yayınlanmaz");

  // ── Karakter + kostüm: kaydedilir, lobide görünür, yeniden bağlanınca geri gelir ──
  const saved = await ask<{ ok: boolean; profile: HaliSahaProfile }>(can, "hs:profile", { hat: "viking", face: "biyik", suit: "uzaykaptani" });
  assert.deepEqual(saved.profile, { hat: "viking", face: "biyik", suit: "uzaykaptani" });
  await until("lobide kostüm görünür", () => {
    const member = deniz.lobby?.members.find((candidate) => candidate.userId === can.id);
    return member?.hat === "viking" && member.face === "biyik" && member.suit === "uzaykaptani";
  });
  const invalid = await ask<{ ok: boolean; profile: HaliSahaProfile }>(can, "hs:profile", { hat: "uzay-kaskı" });
  assert.equal(invalid.profile.hat, "viking", "Geçersiz kostüm yok sayılır");
  const profileRow = db.prepare("SELECT hat, face, suit FROM halisaha_profiles WHERE user_id = ?").get(can.id) as { hat: string; face: string; suit: string };
  assert.deepEqual({ ...profileRow }, { hat: "viking", face: "biyik", suit: "uzaykaptani" }, "Seçim veritabanına yazılmalı");
  const can2 = await client(2);
  sockets.push(can2);
  await until("profil geri geldi", () => can2.welcomeProfile?.hat === "viking" && can2.welcomeProfile.suit === "uzaykaptani");

  // ── 5v5 + Özel Güçler modu ──
  const big = await Promise.all(Array.from({ length: 11 }, (_, index) => client(index)));
  sockets.push(...big);
  const [bigHost] = big;
  const createdBig = await ask<{ ok: boolean; code: string }>(bigHost, "hs:create");
  assert.ok(createdBig.ok);
  for (const c of big.slice(1)) assert.equal((await ask(c, "hs:join", { code: createdBig.code })).ok, true, `${c.name} katılmalı`);
  await until("11 üye", () => bigHost.lobby?.members.length === 11);
  assert.equal(bigHost.lobby!.mode, "5v5", "10 oyuncu otomatik 5v5 dağılmalı");
  assert.equal(bigHost.lobby!.members.filter((member) => member.team === "spectator").length, 1, "11. kişi izleyici");
  assert.equal((await ask(big[10], "hs:team", { team: "red" })).ok, false, "6. oyuncu takıma giremez");
  assert.equal((await ask(big[3], "hs:settings", { gameMode: "powers" })).ok, false, "Modu yalnızca host seçer");
  assert.equal((await ask(bigHost, "hs:settings", { gameMode: "powers", fieldSize: "large", theme: "neon" })).ok, true);
  assert.equal((await ask(bigHost, "hs:settings", { theme: "lav" })).ok, false, "Bilinmeyen tema reddedilir");
  await until("mod herkese yansıdı", () => big[5].lobby?.settings.gameMode === "powers");
  for (const c of big.slice(1)) if (c.lobby?.members.find((member) => member.userId === c.id)?.team !== "spectator") await ask(c, "hs:ready", { ready: true });
  await until("5v5 hazır", () => bigHost.lobby?.startBlocker === null);
  bigHost.matchStart = null;
  assert.equal((await ask(bigHost, "hs:start")).ok, true);
  await until("5v5 maç", () => big[7].matchStart?.roster.length === 10);
  assert.equal(big[7].matchStart!.settings.gameMode, "powers");
  assert.ok(big[7].matchStart!.roster.every((entry) => typeof entry.face === "string" && typeof entry.hat === "string"), "Kadro kostüm bilgisini taşır");
  assert.equal(big[7].matchStart!.roster.find((entry) => entry.id === can.id)?.hat, "viking", "Kayıtlı kostüm maça taşınır");
  assert.equal(big[7].matchStart!.roster.find((entry) => entry.id === can.id)?.suit, "uzaykaptani", "Kahraman kostümü maça taşınır");
  assert.equal(big[7].matchStart!.settings.theme, "neon", "Seçilen saha teması maça taşınır");
  await until("5v5 snapshot", () => big[10].snapshot?.m === big[10].matchStart?.matchId && big[10].snapshot!.p.length === 10);

  console.log("✅ Halı Saha çok oyunculu entegrasyon testi geçti (1v1, 2v1, 2v2, 5v5, davet, link, takım, geri bağlanma, host, kick, mod, kostüm, ifade)");
} finally {
  for (const c of sockets) c.socket.close();
  io.close();
  httpServer.close();
  db.close();
}
process.exit(0);
