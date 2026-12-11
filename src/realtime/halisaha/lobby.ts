/**
 * Halı Saha lobisi — saf iş kuralları (socket'ten bağımsız, test edilebilir).
 *
 * - Üyeler katılma sırasıyla tutulur; host çıkarsa hostluk sıradaki (bağlı) üyeye geçer.
 * - Takımlar: kırmızı / mavi (en fazla 5'er) + izleyiciler.
 * - Maç, iki takımda da 1–5 oyuncu varken ve aradaki fark en fazla 1 iken (1v1 … 5v5, 3v2 gibi)
 *   ve takımlardaki herkes hazırken başlar.
 * - Her üyenin kostüm seçimi (profil) vardır; maç başlarken kadroya kopyalanır.
 */
import { DEFAULT_SETTINGS, LOBBY, PITCH_THEMES } from "./config.js";
import { DEFAULT_PROFILE, mergeProfile, type HaliSahaProfile } from "./cosmetics.js";
import { HaliSahaMatch } from "./match.js";
import type { ChatMessage, LobbyMemberView, LobbyPhase, LobbySettings, LobbyTeam, LobbyView, MatchResult } from "./protocol.js";

export interface LobbyMember {
  userId: number;
  name: string;
  profile: HaliSahaProfile;
  team: LobbyTeam;
  ready: boolean;
  connected: boolean;
  ping: number | null;
  disconnectedAt: number | null;
}

export type LobbyResult<T extends object = object> = ({ ok: true } & T) | { ok: false; error: string };

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // karışan harfler (O/0, I/1) yok

export function generateLobbyCode(random: () => number = Math.random): string {
  let code = "";
  for (let index = 0; index < 5; index += 1) code += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
  return code;
}

export function normalizeLobbyCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9]{4,8}$/.test(code) ? code : null;
}

/** Sohbet metnini temizler: kontrol karakterleri atılır, boşluklar sadeleşir, uzunluk sınırlanır. */
export function sanitizeChat(value: unknown): string | null {
  if (typeof value !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  if (!text) return null;
  return [...text].slice(0, LOBBY.chatMaxLength).join("");
}

export function isValidSettingsPatch(patch: unknown): patch is Partial<LobbySettings> {
  if (!patch || typeof patch !== "object") return false;
  const record = patch as Record<string, unknown>;
  if ("durationMin" in record && !(LOBBY.durationsMin as readonly unknown[]).includes(record.durationMin)) return false;
  if ("goalLimit" in record && !(LOBBY.goalLimits as readonly unknown[]).includes(record.goalLimit)) return false;
  if ("fieldSize" in record && !(LOBBY.fieldSizes as readonly unknown[]).includes(record.fieldSize)) return false;
  if ("gameMode" in record && !(LOBBY.gameModes as readonly unknown[]).includes(record.gameMode)) return false;
  if ("theme" in record && !(LOBBY.pitchThemes as readonly unknown[]).includes(record.theme)) return false;
  return true;
}

const TEAM_LABEL: Record<LobbyTeam, string> = { red: "Kırmızı", blue: "Mavi", spectator: "İzleyiciler" };

export class HaliSahaLobby {
  readonly code: string;
  hostId: number;
  members: LobbyMember[] = [];
  settings: LobbySettings = { ...DEFAULT_SETTINGS };
  chat: ChatMessage[] = [];
  phase: LobbyPhase = "lobby";
  match: HaliSahaMatch | null = null;
  lastResult: MatchResult | null = null;
  readonly banned = new Set<number>();
  emptySince: number | null = null;
  private chatSeq = 0;
  private lastChatAt = new Map<number, number>();

  constructor(code: string, host: { userId: number; name: string; profile?: HaliSahaProfile }, now = Date.now()) {
    this.code = code;
    this.hostId = host.userId;
    this.members.push({
      userId: host.userId,
      name: host.name,
      profile: { ...(host.profile ?? DEFAULT_PROFILE) },
      team: "red",
      ready: false,
      connected: true,
      ping: null,
      disconnectedAt: null,
    });
    this.system(`${host.name} lobiyi kurdu. Kod: ${code}`, now);
  }

  member(userId: number): LobbyMember | undefined {
    return this.members.find((member) => member.userId === userId);
  }

  teamCount(team: LobbyTeam): number {
    return this.members.filter((member) => member.team === team).length;
  }

  get connectedCount(): number {
    return this.members.filter((member) => member.connected).length;
  }

  // ── Üyelik ─────────────────────────────────────────────────────────────────

  join(user: { userId: number; name: string; profile?: HaliSahaProfile }, now = Date.now()): LobbyResult<{ rejoined: boolean }> {
    const existing = this.member(user.userId);
    if (existing) {
      const wasDisconnected = !existing.connected;
      existing.connected = true;
      existing.disconnectedAt = null;
      existing.name = user.name;
      if (user.profile) existing.profile = { ...user.profile };
      if (wasDisconnected) this.system(`${user.name} geri döndü`, now);
      return { ok: true, rejoined: true };
    }
    if (this.banned.has(user.userId)) return { ok: false, error: "Bu lobiden çıkarıldın" };
    if (this.members.length >= LOBBY.maxMembers) return { ok: false, error: "Lobi dolu" };

    let team: LobbyTeam = "spectator";
    if (this.phase === "lobby") {
      const red = this.teamCount("red");
      const blue = this.teamCount("blue");
      if (red <= blue && red < LOBBY.maxPerTeam) team = "red";
      else if (blue < LOBBY.maxPerTeam) team = "blue";
      else if (red < LOBBY.maxPerTeam) team = "red";
    }
    this.members.push({
      userId: user.userId,
      name: user.name,
      profile: { ...(user.profile ?? DEFAULT_PROFILE) },
      team,
      ready: false,
      connected: true,
      ping: null,
      disconnectedAt: null,
    });
    this.emptySince = null;
    this.system(`${user.name} lobiye katıldı`, now);
    return { ok: true, rejoined: false };
  }

  /** Üyeyi lobiden çıkarır. Host çıkarsa hostluk sıradakine geçer. */
  leave(userId: number, now = Date.now(), reason: "left" | "kicked" | "timeout" = "left"): { removed: boolean; newHostId: number | null } {
    const member = this.member(userId);
    if (!member) return { removed: false, newHostId: null };
    this.members = this.members.filter((candidate) => candidate.userId !== userId);
    this.match?.removePlayer(userId);
    const text =
      reason === "kicked" ? `${member.name} lobiden çıkarıldı` :
      reason === "timeout" ? `${member.name} bağlantısı koptuğu için lobiden çıktı` :
      `${member.name} lobiden ayrıldı`;
    this.system(text, now);
    let newHostId: number | null = null;
    if (this.hostId === userId && this.members.length > 0) {
      newHostId = this.pickNextHost();
      if (newHostId !== null) this.setHost(newHostId, now);
    }
    return { removed: true, newHostId };
  }

  private pickNextHost(excludeId?: number): number | null {
    const candidates = this.members.filter((member) => member.userId !== excludeId);
    const next = candidates.find((member) => member.connected) ?? candidates[0];
    return next ? next.userId : null;
  }

  private setHost(userId: number, now: number): void {
    this.hostId = userId;
    const host = this.member(userId);
    if (host) {
      host.ready = false;
      this.system(`👑 Yeni host: ${host.name}`, now);
    }
  }

  setConnected(userId: number, connected: boolean, now = Date.now()): void {
    const member = this.member(userId);
    if (!member || member.connected === connected) return;
    member.connected = connected;
    member.disconnectedAt = connected ? null : now;
    if (!connected) {
      member.ping = null;
      this.system(`${member.name} bağlantısı koptu…`, now);
    }
  }

  setPing(userId: number, ping: number): void {
    const member = this.member(userId);
    if (member) member.ping = Math.max(0, Math.round(ping));
  }

  /**
   * Bakım: uzun süre kopuk kalan üyeleri çıkarır, kopuk host'un yetkisini devreder.
   * Değişiklik olduysa true döner.
   */
  maintain(now = Date.now()): { changed: boolean; removedUserIds: number[] } {
    let changed = false;
    const removedUserIds: number[] = [];
    for (const member of [...this.members]) {
      if (!member.connected && member.disconnectedAt !== null && now - member.disconnectedAt >= LOBBY.disconnectRemoveMs) {
        this.leave(member.userId, now, "timeout");
        removedUserIds.push(member.userId);
        changed = true;
      }
    }
    const host = this.member(this.hostId);
    if (host && !host.connected && host.disconnectedAt !== null && now - host.disconnectedAt >= LOBBY.hostHandoverMs) {
      const next = this.members.find((member) => member.connected && member.userId !== host.userId);
      if (next) {
        this.setHost(next.userId, now);
        changed = true;
      }
    }
    if (this.connectedCount === 0) {
      if (this.emptySince === null) this.emptySince = now;
    } else {
      this.emptySince = null;
    }
    return { changed, removedUserIds };
  }

  get shouldClose(): boolean {
    return this.members.length === 0 || (this.emptySince !== null && Date.now() - this.emptySince >= LOBBY.emptyLobbyCloseMs);
  }

  // ── Takım / hazır / ayar ───────────────────────────────────────────────────

  setTeam(actorId: number, targetId: number, team: LobbyTeam, now = Date.now()): LobbyResult {
    if (!["red", "blue", "spectator"].includes(team)) return { ok: false, error: "Geçersiz takım" };
    const target = this.member(targetId);
    if (!target) return { ok: false, error: "Oyuncu lobide değil" };
    if (actorId !== targetId && actorId !== this.hostId) return { ok: false, error: "Başkasının takımını yalnızca host değiştirebilir" };
    if (this.phase !== "lobby") return { ok: false, error: "Maç sürerken takım değiştirilemez" };
    if (target.team === team) return { ok: true };
    if (team !== "spectator" && this.teamCount(team) >= LOBBY.maxPerTeam) {
      return { ok: false, error: `${TEAM_LABEL[team]} takım dolu (en fazla ${LOBBY.maxPerTeam} kişi)` };
    }
    target.team = team;
    target.ready = false; // diziliş değişti: yeniden hazır olmalı
    if (actorId !== targetId) this.system(`Host, ${target.name} oyuncusunu ${TEAM_LABEL[team]} tarafına aldı`, now);
    return { ok: true };
  }

  setReady(userId: number, ready: boolean): LobbyResult {
    const member = this.member(userId);
    if (!member) return { ok: false, error: "Lobide değilsin" };
    if (this.phase !== "lobby") return { ok: false, error: "Maç sürüyor" };
    if (member.team === "spectator") return { ok: false, error: "Hazır olmak için bir takıma geç" };
    member.ready = ready;
    return { ok: true };
  }

  updateSettings(actorId: number, patch: unknown, now = Date.now()): LobbyResult {
    if (actorId !== this.hostId) return { ok: false, error: "Ayarları yalnızca host değiştirebilir" };
    if (this.phase !== "lobby") return { ok: false, error: "Maç sürerken ayar değişmez" };
    if (!isValidSettingsPatch(patch)) return { ok: false, error: "Geçersiz ayar" };
    const before = JSON.stringify(this.settings);
    this.settings = {
      durationMin: patch.durationMin ?? this.settings.durationMin,
      goalLimit: patch.goalLimit ?? this.settings.goalLimit,
      fieldSize: patch.fieldSize ?? this.settings.fieldSize,
      gameMode: patch.gameMode ?? this.settings.gameMode,
      theme: patch.theme ?? this.settings.theme,
    };
    if (JSON.stringify(this.settings) !== before) {
      const sizeLabel = { small: "küçük", medium: "orta", large: "büyük" }[this.settings.fieldSize];
      const goalLabel = this.settings.goalLimit === 0 ? "sınırsız" : `${this.settings.goalLimit} gol`;
      const modeLabel = this.settings.gameMode === "powers" ? "⚡ Özel Güçler" : "Klasik";
      const theme = PITCH_THEMES.find((item) => item.id === this.settings.theme);
      this.system(`Ayarlar: ${modeLabel} · ${this.settings.durationMin} dk · ${goalLabel} · ${sizeLabel} saha · ${theme?.emoji ?? ""} ${theme?.name ?? ""}`, now);
    }
    return { ok: true };
  }

  /** Kostüm seçimi. Maç sürerken de değişebilir; maça bir sonraki maçta yansır. */
  setProfile(userId: number, patch: unknown): LobbyResult<{ profile: HaliSahaProfile }> {
    const member = this.member(userId);
    if (!member) return { ok: false, error: "Lobide değilsin" };
    member.profile = mergeProfile(member.profile, patch);
    return { ok: true, profile: member.profile };
  }

  kick(actorId: number, targetId: number, now = Date.now()): LobbyResult {
    if (actorId !== this.hostId) return { ok: false, error: "Yalnızca host oyuncu atabilir" };
    if (actorId === targetId) return { ok: false, error: "Kendini atamazsın" };
    if (!this.member(targetId)) return { ok: false, error: "Oyuncu lobide değil" };
    this.leave(targetId, now, "kicked");
    this.banned.add(targetId);
    return { ok: true };
  }

  /** Davet edilen biri yasaklıysa yasağı kaldırır (host tekrar davet ettiyse). */
  unban(userId: number): void {
    this.banned.delete(userId);
  }

  // ── Maç ────────────────────────────────────────────────────────────────────

  get mode(): string | null {
    const red = this.teamCount("red");
    const blue = this.teamCount("blue");
    if (red < 1 || blue < 1 || red > LOBBY.maxPerTeam || blue > LOBBY.maxPerTeam) return null;
    if (Math.abs(red - blue) > LOBBY.maxTeamDiff) return null;
    return `${Math.max(red, blue)}v${Math.min(red, blue)}`;
  }

  startBlocker(): string | null {
    if (this.phase !== "lobby") return "Maç zaten sürüyor";
    if (!this.mode) {
      const red = this.teamCount("red");
      const blue = this.teamCount("blue");
      if (red < 1 || blue < 1) return "İki takımda da en az 1 oyuncu olmalı";
      return `Takımlar dengesiz (${red}v${blue}): aradaki fark en fazla ${LOBBY.maxTeamDiff} olabilir`;
    }
    const players = this.members.filter((member) => member.team !== "spectator");
    const offline = players.filter((member) => !member.connected);
    if (offline.length) return `${offline.map((member) => member.name).join(", ")} bağlı değil`;
    const waiting = players.filter((member) => member.userId !== this.hostId && !member.ready);
    if (waiting.length) return `Hazır bekleniyor: ${waiting.map((member) => member.name).join(", ")}`;
    return null;
  }

  start(actorId: number, now = Date.now()): LobbyResult<{ match: HaliSahaMatch }> {
    if (actorId !== this.hostId) return { ok: false, error: "Maçı yalnızca host başlatabilir" };
    const blocker = this.startBlocker();
    if (blocker) return { ok: false, error: blocker };
    const roster = this.members
      .filter((member) => member.team !== "spectator")
      .map((member) => ({ id: member.userId, name: member.name, team: member.team as "red" | "blue", ...member.profile }));
    const match = new HaliSahaMatch(this.settings, roster);
    this.match = match;
    this.phase = "match";
    this.lastResult = null;
    const modeLabel = this.settings.gameMode === "powers" ? " · ⚡ Özel Güçler" : "";
    this.system(`🏟️ Maç başladı (${this.mode}${modeLabel})`, now);
    return { ok: true, match };
  }

  /** Maç bitti: herkes lobiye döner, hazır durumları sıfırlanır. */
  finishMatch(now = Date.now()): MatchResult | null {
    const result = this.match?.result ?? null;
    this.match = null;
    this.phase = "lobby";
    this.lastResult = result;
    for (const member of this.members) member.ready = false;
    if (result) {
      const [red, blue] = result.score;
      const verdict = result.winner === null ? "Berabere" : result.winner === "red" ? "Kırmızı kazandı" : "Mavi kazandı";
      this.system(`🏁 Maç bitti: Kırmızı ${red} – ${blue} Mavi · ${verdict}`, now);
    }
    return result;
  }

  // ── Sohbet ─────────────────────────────────────────────────────────────────

  addChat(userId: number, raw: unknown, now = Date.now()): LobbyResult<{ message: ChatMessage }> {
    const member = this.member(userId);
    if (!member) return { ok: false, error: "Lobide değilsin" };
    const text = sanitizeChat(raw);
    if (!text) return { ok: false, error: "Boş mesaj" };
    const last = this.lastChatAt.get(userId) ?? 0;
    if (now - last < LOBBY.chatMinIntervalMs) return { ok: false, error: "Biraz yavaş 🙂" };
    this.lastChatAt.set(userId, now);
    const message = this.pushChat({ userId, name: member.name, text, team: member.team }, now);
    return { ok: true, message };
  }

  system(text: string, now = Date.now()): ChatMessage {
    return this.pushChat({ userId: null, name: "Sistem", text }, now);
  }

  /** Son eklenen sistem mesajlarını yayınlamak için (socket katmanı kullanır). */
  takeChatSince(id: number): ChatMessage[] {
    return this.chat.filter((message) => message.id > id);
  }

  get lastChatId(): number {
    return this.chatSeq;
  }

  private pushChat(input: Omit<ChatMessage, "id" | "at">, now: number): ChatMessage {
    this.chatSeq += 1;
    const message: ChatMessage = { id: this.chatSeq, at: now, ...input };
    this.chat.push(message);
    if (this.chat.length > LOBBY.chatHistory) this.chat.splice(0, this.chat.length - LOBBY.chatHistory);
    return message;
  }

  // ── Görünüm ────────────────────────────────────────────────────────────────

  view(): LobbyView {
    const members: LobbyMemberView[] = this.members.map((member) => ({
      userId: member.userId,
      name: member.name,
      team: member.team,
      ready: member.userId === this.hostId ? member.team !== "spectator" : member.ready,
      connected: member.connected,
      ping: member.ping,
      isHost: member.userId === this.hostId,
      ...member.profile,
    }));
    return {
      code: this.code,
      hostId: this.hostId,
      phase: this.phase,
      settings: { ...this.settings },
      members,
      mode: this.mode,
      startBlocker: this.startBlocker(),
    };
  }
}
