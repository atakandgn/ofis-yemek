/**
 * Maç ağ senkronu (istemci).
 *
 * 1) Saat senkronu: sunucu tick'i ile yerel zaman arasındaki fark, gelen anlık görüntülerden
 *    "en az gecikmeli paket" mantığıyla tahmin edilir (titremeye dayanıklı).
 * 2) Interpolation: diğer oyuncular ve top, INTERPOLATION_DELAY_MS geriden, iki anlık görüntü
 *    arasında doğrusal yumuşatılarak çizilir → ışınlanma/titreme olmaz.
 * 3) Prediction + reconciliation: kendi oyuncumuz girdiye anında tepki verir (stepPlayerSolo).
 *    Sunucu durumu geldikçe onaylanan girdiler atılır, kalanlar sunucu konumundan yeniden oynatılır;
 *    oluşan küçük fark görsel olarak birkaç karede eritilir.
 */
import {
  INTERPOLATION_DELAY_MS,
  TICK_MS,
  VISUAL,
} from "../../../../src/realtime/halisaha/config";
import {
  applyPlayerModifiers,
  createField,
  createPlayer,
  stepPlayerSolo,
  type Field,
  type KickoffRule,
  type PlayerBody,
  type PlayerInput,
  type Team,
} from "../../../../src/realtime/halisaha/physics";
import { PLAYER_FLAG } from "../../../../src/realtime/halisaha/protocol";
import type {
  InputPacket,
  MatchPhase,
  MatchStartPayload,
  PitchThemeId,
  PowerId,
  RosterEntry,
  Snapshot,
  SnapshotPlayer,
} from "../../../../src/realtime/halisaha/protocol";

export interface RenderPlayer {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  kicking: boolean;
  frozen: boolean;
  power: PowerId | null;
  /** Gücün kalan tick'i. */
  powerLeft: number;
}

export interface RenderFrame {
  ball: { x: number; y: number; vx: number; vy: number };
  players: Map<number, RenderPlayer>;
  /** Çizim anına en yakın (geçmiş) anlık görüntü — skor/saat bununla gösterilir. */
  snapshot: Snapshot;
}

const MAX_SNAPSHOTS = 90;
const MAX_PENDING_INPUTS = 180;
const INTERPOLATION_TICKS = INTERPOLATION_DELAY_MS / TICK_MS;
/** Saat ofseti tahmininin yavaşça geri gevşemesi (saat kayması ve gecikme artışı için). */
const OFFSET_DECAY_PER_SNAPSHOT = 0.01;

const PREDICTED_PHASES: ReadonlySet<MatchPhase> = new Set(["kickoff", "play"]);

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export class MatchNet {
  readonly field: Field;
  readonly roster: Map<number, RosterEntry>;
  readonly matchId: string;
  /** Saha teması (yalnızca görünüş). Eski sunucudan gelmezse klasik. */
  readonly theme: PitchThemeId;
  readonly selfId: number;
  readonly selfTeam: Team | null;

  private snapshots: Snapshot[] = [];
  private tickOffset: number | null = null;

  private seq = 0;
  private pending: Array<{ seq: number; input: PlayerInput }> = [];
  private predicted: PlayerBody | null = null;
  private correction = { x: 0, y: 0 };
  private lastCorrectionAt = 0;
  private predicting = false;

  constructor(start: MatchStartPayload, selfId: number) {
    this.matchId = start.matchId;
    this.field = createField(start.fieldSize);
    this.theme = start.settings?.theme ?? "klasik";
    this.roster = new Map(start.roster.map((entry) => [entry.id, entry]));
    this.selfId = selfId;
    this.selfTeam = this.roster.get(selfId)?.team ?? null;
  }

  get isPlayer(): boolean {
    return this.selfTeam !== null;
  }

  get latest(): Snapshot | null {
    return this.snapshots[this.snapshots.length - 1] ?? null;
  }

  // ── Anlık görüntüler ───────────────────────────────────────────────────────

  pushSnapshot(snapshot: Snapshot, nowMs: number): void {
    if (snapshot.m !== this.matchId) return;
    const last = this.latest;
    if (last && snapshot.k <= last.k) return; // eski/yinelenmiş paket
    this.snapshots.push(snapshot);
    if (this.snapshots.length > MAX_SNAPSHOTS) this.snapshots.splice(0, this.snapshots.length - MAX_SNAPSHOTS);

    const sample = snapshot.k - nowMs / TICK_MS;
    this.tickOffset = this.tickOffset === null ? sample : Math.max(sample, this.tickOffset - OFFSET_DECAY_PER_SNAPSHOT);

    this.reconcile(snapshot, nowMs);
  }

  /** Yerel zamana karşılık gelen tahmini sunucu tick'i. */
  serverTickAt(nowMs: number): number {
    if (this.tickOffset === null) return this.latest?.k ?? 0;
    return nowMs / TICK_MS + this.tickOffset;
  }

  /** Diğer oyuncuların/topun çizileceği (geçmişteki) tick. */
  renderTickAt(nowMs: number): number {
    return this.serverTickAt(nowMs) - INTERPOLATION_TICKS;
  }

  /** İki anlık görüntü arasında interpolasyon. Tampon boşsa null. */
  sample(renderTick: number): RenderFrame | null {
    const list = this.snapshots;
    if (!list.length) return null;
    let older = list[0];
    let newer = list[0];
    if (renderTick <= list[0].k) {
      older = newer = list[0];
    } else if (renderTick >= list[list.length - 1].k) {
      older = newer = list[list.length - 1];
    } else {
      for (let index = list.length - 1; index > 0; index -= 1) {
        if (list[index - 1].k <= renderTick) {
          older = list[index - 1];
          newer = list[index];
          break;
        }
      }
    }
    // Konumların sıfırlandığı geçişlerde (gol → başlama vuruşu) kaydırma yapma, doğrudan atla.
    const teleport = older.ph === "goal" && newer.ph !== "goal";
    const span = newer.k - older.k;
    const t = span > 0 && !teleport ? Math.min(1, Math.max(0, (renderTick - older.k) / span)) : teleport ? (renderTick >= newer.k ? 1 : 0) : 1;

    const ball = {
      x: lerp(older.b[0], newer.b[0], t),
      y: lerp(older.b[1], newer.b[1], t),
      vx: lerp(older.b[2], newer.b[2], t),
      vy: lerp(older.b[3], newer.b[3], t),
    };
    const olderPlayers = new Map<number, SnapshotPlayer>(older.p.map((row) => [row[0], row]));
    const players = new Map<number, RenderPlayer>();
    for (const row of newer.p) {
      const previous = olderPlayers.get(row[0]) ?? row;
      const jump = Math.hypot(row[1] - previous[1], row[2] - previous[2]) > 80;
      const factor = jump ? (t >= 1 ? 1 : 0) : t;
      players.set(row[0], {
        id: row[0],
        x: lerp(previous[1], row[1], factor),
        y: lerp(previous[2], row[2], factor),
        vx: lerp(previous[3], row[3], factor),
        vy: lerp(previous[4], row[4], factor),
        kicking: ((t < 0.5 ? previous[5] : row[5]) & PLAYER_FLAG.kicking) !== 0,
        frozen: (row[5] & PLAYER_FLAG.frozen) !== 0,
        power: row[7] || null,
        powerLeft: row[8] ?? 0,
      });
    }
    return { ball, players, snapshot: t < 1 ? older : newer };
  }

  // ── Tahmin (prediction) ────────────────────────────────────────────────────

  private kickoffRule(snapshot: Snapshot | null): KickoffRule | null {
    return snapshot?.ph === "kickoff" && snapshot.kt ? { kickingTeam: snapshot.kt } : null;
  }

  /** Sabit 60 Hz yerel adım: girdiyi numaralandırır, tahmini ilerletir, gönderilecek paketi döndürür. */
  localTick(input: PlayerInput): InputPacket {
    this.seq += 1;
    const packet: InputPacket = [
      this.seq,
      Math.round(input.mx * 1000) / 1000,
      Math.round(input.my * 1000) / 1000,
      input.kick ? 1 : 0,
    ];
    if (!this.isPlayer) return packet;
    const quantized: PlayerInput = { mx: packet[1], my: packet[2], kick: input.kick };
    this.pending.push({ seq: this.seq, input: quantized });
    if (this.pending.length > MAX_PENDING_INPUTS) this.pending.splice(0, this.pending.length - MAX_PENDING_INPUTS);
    if (this.predicting && this.predicted) {
      stepPlayerSolo(this.predicted, quantized, this.field, this.kickoffRule(this.latest));
    }
    return packet;
  }

  /** Yeniden bağlanınca sunucu sırayı sıfırlar; istemci de sıfırdan başlar. */
  resetSequence(): void {
    this.seq = 0;
    this.pending = [];
    this.predicted = null;
    this.correction = { x: 0, y: 0 };
  }

  private reconcile(snapshot: Snapshot, nowMs: number): void {
    if (!this.isPlayer) return;
    const row = snapshot.p.find((candidate) => candidate[0] === this.selfId);
    if (!row) {
      this.predicting = false;
      this.predicted = null;
      return;
    }
    const ack = row[6];
    this.pending = this.pending.filter((entry) => entry.seq > ack);
    const canPredict = PREDICTED_PHASES.has(snapshot.ph);
    if (!canPredict) {
      this.predicting = false;
      this.predicted = null;
      this.correction = { x: 0, y: 0 };
      return;
    }

    const before = this.predicted && this.predicting ? this.displayPosition(nowMs) : null;
    const body = this.predicted ?? createPlayer(this.selfId, this.selfTeam!);
    // Güç (turbo, tank…) ve donma, tahmini de aynı şekilde etkiler
    applyPlayerModifiers(body, row[7] || null, (row[5] & PLAYER_FLAG.frozen) !== 0);
    body.x = row[1];
    body.y = row[2];
    body.vx = row[3];
    body.vy = row[4];
    const rule = this.kickoffRule(snapshot);
    for (const entry of this.pending) stepPlayerSolo(body, entry.input, this.field, rule);
    this.predicted = body;
    this.predicting = true;

    if (before) {
      // Görsel süreklilik: eski çizim konumu ile yeni tahmin arasındaki farkı ofset olarak tut, sonra erit.
      const dx = before.x - body.x;
      const dy = before.y - body.y;
      if (Math.hypot(dx, dy) > VISUAL.snapDistance) this.correction = { x: 0, y: 0 };
      else this.correction = { x: dx, y: dy };
      this.lastCorrectionAt = nowMs;
    }
  }

  /** Kendi oyuncumuzun çizileceği konum (tahmin + eriyen düzeltme). Tahmin yoksa null. */
  displayPosition(nowMs: number): { x: number; y: number; vx: number; vy: number } | null {
    if (!this.predicting || !this.predicted) return null;
    const elapsed = nowMs - this.lastCorrectionAt;
    const fade = Math.exp(-elapsed / VISUAL.reconcileSmoothingMs);
    return {
      x: this.predicted.x + this.correction.x * fade,
      y: this.predicted.y + this.correction.y * fade,
      vx: this.predicted.vx,
      vy: this.predicted.vy,
    };
  }

  get pendingCount(): number {
    return this.pending.length;
  }
}
