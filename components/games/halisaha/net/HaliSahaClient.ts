/**
 * Halı Saha bağlantı istemcisi.
 *
 * React'ten bağımsız tek bir sınıf: Socket.IO bağlantısını, lobi durumunu ve maç ağ senkronunu
 * (MatchNet) yönetir. React tarafı `subscribe/getState` ile (useSyncExternalStore) dinler; Phaser
 * sahnesi ise `match` ve olay dinleyicileri üzerinden doğrudan okur.
 *
 * Bağlantı davranışı (Kafa Topu ile aynı kimlik doğrulama):
 *  - İlk bağlantı 3 kez üst üste başarısız olursa "failed" → hata ekranı + Tekrar Dene.
 *  - Bağlıyken kopma → "reconnecting"; Socket.IO otomatik yeniden bağlanır ve istemci lobiye
 *    kendiliğinden geri katılır (sunucu yerini korur). 20 sn içinde dönülemezse "failed".
 */
import { io, type Socket } from "socket.io-client";
import { API_BASE_URL } from "../../../../constants";
import { EMOTES_RULES } from "../../../../src/realtime/halisaha/config";
import { DEFAULT_PROFILE, type HaliSahaProfile } from "../../../../src/realtime/halisaha/cosmetics";
import type {
  ChatMessage,
  InputPacket,
  LobbySettings,
  LobbyTeam,
  LobbyView,
  MatchResult,
  MatchStartPayload,
  Snapshot,
  TimedMatchEvent,
} from "../../../../src/realtime/halisaha/protocol";
import { MatchNet } from "./MatchNet";

export type ConnectionStatus = "idle" | "connecting" | "connected" | "reconnecting" | "failed";

export interface HaliSahaClientState {
  status: ConnectionStatus;
  error: string | null;
  selfId: number | null;
  lobby: LobbyView | null;
  chat: ChatMessage[];
  /** Maç sürüyorsa başlangıç bilgisi; MatchNet `client.match` üzerinden okunur. */
  matchStart: MatchStartPayload | null;
  result: MatchResult | null;
  /** Lobiden atıldıysa / başka sekmede açıldıysa. */
  exitReason: "kicked" | "replaced" | null;
  ping: number | null;
  /** Ana menüde gösterilecek bilgi (ör. kopma sonrası lobiye dönülemedi). */
  notice: string | null;
  /** Kendi karakter + kostüm seçimimiz (sunucuda saklanır). */
  profile: HaliSahaProfile;
}

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** Başarısız sonucun hata mesajı (başarılıysa null). */
export function resultError(result: Result<object>): string | null {
  return result.ok ? null : (result as { error: string }).error;
}
type EventListener = (event: TimedMatchEvent, immediate: boolean) => void;

const INITIAL_FAIL_LIMIT = 3;
const RECONNECT_GIVE_UP_MS = 20_000;
const ACK_TIMEOUT_MS = 6_000;

export class HaliSahaClient {
  private socket: Socket | null = null;
  private state: HaliSahaClientState = {
    status: "idle",
    error: null,
    selfId: null,
    lobby: null,
    chat: [],
    matchStart: null,
    result: null,
    exitReason: null,
    ping: null,
    notice: null,
    profile: { ...DEFAULT_PROFILE },
  };
  private listeners = new Set<() => void>();
  private eventListeners = new Set<EventListener>();
  private everConnected = false;
  private failures = 0;
  private reconnectTimer: number | null = null;
  /** Bağlantı kopup dönünce yeniden katılınacak lobi. */
  private desiredCode: string | null = null;
  private pendingEvents: TimedMatchEvent[] = [];
  /** Kendi ifade zamanlarımız: sunucudaki spam sınırının aynısı (düğmeler bekleme süresini gösterir). */
  private emoteTimes: number[] = [];
  match: MatchNet | null = null;

  constructor(private readonly token: string) {}

  // ── Durum aboneliği (React) ────────────────────────────────────────────────

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getState = (): HaliSahaClientState => this.state;

  private set(patch: Partial<HaliSahaClientState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  onMatchEvent(listener: EventListener): () => void {
    this.eventListeners.add(listener);
    return () => this.eventListeners.delete(listener);
  }

  /** Çizim zamanı gelen olayları döndürür (sahne her karede çağırır). */
  takeDueEvents(renderTick: number): TimedMatchEvent[] {
    if (!this.pendingEvents.length) return [];
    const due: TimedMatchEvent[] = [];
    const rest: TimedMatchEvent[] = [];
    for (const event of this.pendingEvents) (event.k <= renderTick ? due : rest).push(event);
    this.pendingEvents = rest;
    return due;
  }

  // ── Bağlantı ───────────────────────────────────────────────────────────────

  connect(): void {
    if (this.socket) {
      this.socket.connect();
      return;
    }
    this.set({ status: "connecting", error: null });
    const socket = io(`${new URL(API_BASE_URL).origin}/halisaha`, {
      auth: { token: this.token },
      transports: ["websocket"],
      reconnection: true,
      reconnectionDelay: 700,
      reconnectionDelayMax: 3000,
      timeout: 6000,
    });
    this.socket = socket;

    socket.on("connect", () => {
      this.everConnected = true;
      this.failures = 0;
      this.clearReconnectTimer();
      this.set({ status: "connected", error: null });
      if (this.desiredCode) void this.rejoin(this.desiredCode);
    });

    socket.on("connect_error", (error: Error) => {
      this.failures += 1;
      const authProblem = /oturum|kimlik|onaylı/i.test(error.message);
      if (authProblem) {
        socket.disconnect();
        this.set({ status: "failed", error: error.message });
        return;
      }
      if (!this.everConnected && this.failures >= INITIAL_FAIL_LIMIT) {
        socket.disconnect();
        this.set({ status: "failed", error: "Oyun sunucusuna ulaşılamadı. İnternet bağlantını kontrol edip tekrar dene." });
      }
    });

    socket.on("disconnect", (reason) => {
      if (this.state.exitReason) return;
      if (reason === "io client disconnect") return;
      this.set({ status: "reconnecting" });
      this.clearReconnectTimer();
      this.reconnectTimer = window.setTimeout(() => {
        if (this.socket?.connected) return;
        this.socket?.disconnect();
        this.set({ status: "failed", error: "Sunucuyla bağlantı koptu ve yeniden kurulamadı." });
      }, RECONNECT_GIVE_UP_MS);
    });

    socket.on("hs:welcome", (payload: { userId: number; lobbyCode?: string | null; profile?: HaliSahaProfile }) => {
      this.set({ selfId: payload.userId, ...(payload.profile ? { profile: payload.profile } : {}) });
      // Sayfa yenilendi / pencere kapatılıp açıldı ama lobiden çıkılmadı: kaldığı lobiye (ve maça) dön.
      // Açılışta başka bir lobi kurulur ya da başka koda katılınırsa sunucu sıralı işler ve son istek kazanır.
      if (payload.lobbyCode && !this.state.lobby && !this.desiredCode) void this.rejoin(payload.lobbyCode);
    });

    socket.on("hs:lobby", (lobby: LobbyView) => {
      this.desiredCode = lobby.code;
      this.set({ lobby });
    });

    socket.on("hs:chat", (messages: ChatMessage[]) => {
      if (!Array.isArray(messages) || !messages.length) return;
      const known = new Set(this.state.chat.map((message) => message.id));
      const merged = [...this.state.chat, ...messages.filter((message) => !known.has(message.id))]
        .sort((a, b) => a.id - b.id)
        .slice(-80);
      this.set({ chat: merged });
    });

    socket.on("hs:matchStart", (payload: MatchStartPayload) => {
      const selfId = this.state.selfId ?? 0;
      if (!this.match || this.match.matchId !== payload.matchId) {
        this.match = new MatchNet(payload, selfId);
        this.pendingEvents = [];
      } else {
        this.match.resetSequence(); // aynı maça yeniden bağlanıldı
      }
      this.set({ matchStart: payload, result: null });
    });

    socket.on("hs:s", (snapshot: Snapshot) => {
      this.match?.pushSnapshot(snapshot, performance.now());
    });

    socket.on("hs:ev", (events: TimedMatchEvent[]) => {
      if (!Array.isArray(events)) return;
      const selfId = this.state.selfId;
      for (const event of events) {
        // Kendi ifademiz tuşa basınca zaten gösterildi
        if (event.e.type === "emote" && event.e.playerId === selfId) continue;
        // Kendi vuruşumuzun sesi/efekti beklemeden çalsın (tahmin edilen oyuncu "şimdi"de yaşıyor).
        const immediate = event.e.type === "kick" && event.e.playerId === selfId;
        if (immediate) this.eventListeners.forEach((listener) => listener(event, true));
        else this.pendingEvents.push(event);
      }
    });

    socket.on("hs:matchEnd", (result: MatchResult) => {
      // Maç görüntüsü (donmuş son kare) maç sonu ekranının arkasında kalır; "Lobiye Dön" ile kapanır.
      this.set({ result });
    });

    socket.on("hs:ping", (payload: { t: number }) => {
      socket.emit("hs:pong", { t: payload.t });
    });

    socket.on("hs:pings", (rows: Array<[number, number | null]>) => {
      const own = rows.find((row) => row[0] === this.state.selfId);
      if (own) this.set({ ping: own[1] });
      const lobby = this.state.lobby;
      if (lobby) {
        const pings = new Map(rows);
        this.set({ lobby: { ...lobby, members: lobby.members.map((member) => ({ ...member, ping: pings.get(member.userId) ?? member.ping })) } });
      }
    });

    socket.on("hs:kicked", () => {
      this.desiredCode = null;
      this.match = null;
      this.set({ exitReason: "kicked", lobby: null, matchStart: null, chat: [] });
    });

    socket.on("hs:replaced", () => {
      this.desiredCode = null;
      this.set({ exitReason: "replaced" });
    });
  }

  /** "Lobiden çıkarıldın" ekranından ana menüye dönüş (bağlantı açık kalır). */
  clearExit(): void {
    this.desiredCode = null;
    this.set({ exitReason: null, lobby: null, chat: [], matchStart: null, result: null });
  }

  /** Hata ekranındaki "Tekrar Dene". */
  retry(): void {
    this.failures = 0;
    this.everConnected = false;
    this.set({ status: "connecting", error: null, exitReason: null });
    if (this.socket) this.socket.connect();
    else this.connect();
  }

  dispose(): void {
    this.clearReconnectTimer();
    if (this.socket?.connected && this.state.lobby) this.socket.emit("hs:leave");
    this.socket?.removeAllListeners();
    this.socket?.disconnect();
    this.socket = null;
    this.listeners.clear();
    this.eventListeners.clear();
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private request<T extends object = object>(event: string, payload?: unknown): Promise<Result<T>> {
    return new Promise((resolve) => {
      const socket = this.socket;
      if (!socket?.connected) {
        resolve({ ok: false, error: "Sunucuya bağlı değilsin" });
        return;
      }
      socket.timeout(ACK_TIMEOUT_MS).emit(event, payload ?? {}, (error: Error | null, result: Result<T>) => {
        if (error) resolve({ ok: false, error: "Sunucu yanıt vermedi" });
        else resolve(result);
      });
    });
  }

  // ── Lobi işlemleri ─────────────────────────────────────────────────────────

  async create(): Promise<Result<{ code: string }>> {
    // Sohbet istekten ÖNCE temizlenir: sunucu "lobiyi kurdu" geçmişini yanıt gelmeden gönderir.
    const previousChat = this.state.chat;
    this.set({ chat: [] });
    const result = await this.request<{ code: string }>("hs:create");
    if (result.ok) {
      this.desiredCode = result.code;
      this.set({ result: null, exitReason: null, notice: null });
    } else {
      this.set({ chat: previousChat });
    }
    return result;
  }

  /** Bağlantı geri gelince aynı lobiye dön; lobi artık yoksa ana menüde nedenini göster. */
  private async rejoin(code: string): Promise<void> {
    const result = await this.join(code);
    if (!result.ok && !this.state.lobby) {
      this.set({ notice: `Bağlantı koptuğu sırada lobiye dönülemedi: ${resultError(result)}` });
    }
  }

  /** Ana menüdeki bilgi notunu kapat. */
  clearNotice(): void {
    if (this.state.notice) this.set({ notice: null });
  }

  async join(code: string): Promise<Result<{ code: string }>> {
    const switching = this.state.lobby?.code !== code.toUpperCase();
    if (switching) this.set({ chat: [], result: null });
    const result = await this.request<{ code: string }>("hs:join", { code });
    if (result.ok) {
      this.desiredCode = result.code;
      this.set({ exitReason: null, notice: null });
    } else if (this.desiredCode === code) {
      // Lobi kapanmış: kalıcı olarak vazgeç.
      this.desiredCode = null;
      this.set({ lobby: null, matchStart: null });
      this.match = null;
    }
    return result;
  }

  leave(): void {
    this.desiredCode = null;
    this.socket?.emit("hs:leave");
    this.match = null;
    this.pendingEvents = [];
    this.set({ lobby: null, chat: [], matchStart: null, result: null });
  }

  setTeam(userId: number, team: LobbyTeam): Promise<Result> {
    return this.request("hs:team", { userId, team });
  }

  setReady(ready: boolean): Promise<Result> {
    return this.request("hs:ready", { ready });
  }

  updateSettings(patch: Partial<LobbySettings>): Promise<Result> {
    return this.request("hs:settings", patch);
  }

  kick(userId: number): Promise<Result> {
    return this.request("hs:kick", { userId });
  }

  start(): Promise<Result> {
    return this.request("hs:start");
  }

  chat(text: string): Promise<Result> {
    return this.request("hs:chat", { text });
  }

  invite(userIds: number[]): Promise<Result<{ invited: string[] }>> {
    return this.request("hs:invite", { userIds });
  }

  pause(paused: boolean): Promise<Result> {
    return this.request("hs:pause", { paused });
  }

  /** Maç sonu ekranından lobiye dönüş (sunucu zaten lobide; yalnızca yerel ekran). */
  dismissResult(): void {
    if (this.state.lobby?.phase === "match" && this.match) {
      this.set({ result: null }); // bu arada yeni maç başladıysa ona dön
      return;
    }
    this.match = null;
    this.pendingEvents = [];
    this.set({ result: null, matchStart: null });
  }

  /** Karakter / kostüm seçimini kaydeder (anında yansır, sunucu doğrular). */
  async setProfile(patch: Partial<HaliSahaProfile>): Promise<Result<{ profile: HaliSahaProfile }>> {
    const previous = this.state.profile;
    this.set({ profile: { ...previous, ...patch } });
    const result = await this.request<{ profile: HaliSahaProfile }>("hs:profile", patch);
    if (result.ok) this.set({ profile: result.profile });
    else this.set({ profile: previous });
    return result;
  }

  /** İfadenin tekrar atılabilmesine kalan süre (ms); 0 = hazır. Sunucudaki sınırın aynısı. */
  emoteCooldown(now = Date.now()): number {
    this.emoteTimes = this.emoteTimes.filter((at) => now - at < EMOTES_RULES.burstWindowMs);
    const last = this.emoteTimes[this.emoteTimes.length - 1];
    let wait = last === undefined ? 0 : EMOTES_RULES.cooldownMs - (now - last);
    if (this.emoteTimes.length >= EMOTES_RULES.burst) {
      wait = Math.max(wait, EMOTES_RULES.burstWindowMs - (now - this.emoteTimes[0]));
    }
    return Math.max(0, wait);
  }

  /**
   * Maç içi ifade. Bekleme süresi dolmadıysa gönderilmez (false). Kabul edilirse kendi ekranımızda
   * hemen gösterilmesi için yerel bir olay üretilir; diğerleri sunucu olayıyla görür.
   */
  emote(index: number): boolean {
    const selfId = this.state.selfId;
    if (!this.match?.isPlayer || selfId === null || !this.socket?.connected) return false;
    if (this.emoteCooldown() > 0) return false;
    this.emoteTimes.push(Date.now());
    this.socket.emit("hs:emote", { e: index });
    const event: TimedMatchEvent = { k: 0, e: { type: "emote", playerId: selfId, emote: index } };
    this.eventListeners.forEach((listener) => listener(event, true));
    return true;
  }

  sendInput(packet: InputPacket): void {
    if (this.socket?.connected) this.socket.emit("hs:in", packet);
  }
}
