/**
 * Halı Saha maçı — sunucudaki otoriter durum makinesi.
 *
 * Evreler: countdown → kickoff ⇄ play → goal → kickoff … → ended
 *          (her an "paused"a girip devam geri sayımıyla önceki evreye dönebilir)
 *
 * Saf sınıftır (zamanlayıcı/socket içermez): `step()` her çağrıldığında tam bir tick ilerler.
 * Böylece testlerde maç tick tick, deterministik biçimde oynatılabilir.
 */
import { MATCH, MAX_QUEUED_INPUTS, TICK_RATE } from "./config.js";
import {
  EMPTY_INPUT,
  createBall,
  createField,
  createPlayer,
  resetPositions,
  sanitizeInput,
  stepWorld,
  type PlayerInput,
  type Team,
  type WorldState,
} from "./physics.js";
import type {
  LobbySettings,
  MatchEvent,
  MatchPhase,
  MatchResult,
  MatchStartPayload,
  PlayerMatchStats,
  RosterEntry,
  Snapshot,
  TimedMatchEvent,
} from "./protocol.js";

interface InputChannel {
  queue: Array<{ seq: number; input: PlayerInput }>;
  last: PlayerInput;
  /** Sunucunun hesaba kattığı son girdi numarası (istemci tahmini bunu baz alır). */
  ack: number;
  /** Alınan en büyük girdi numarası (tekrar/yanlış sıralı paketleri ayıklamak için). */
  received: number;
  /** Arka arkaya kaç tick boyunca yeni girdi gelmedi. */
  starved: number;
}

interface Touch {
  id: number;
  team: Team;
}

const round = (value: number) => Math.round(value * 100) / 100;
const OTHER: Record<Team, Team> = { red: "blue", blue: "red" };
/** Kuyruk bu uzunluğu aşarsa en eski girdi atılır: ağ gecikmesi sunucuda birikmesin. */
const INPUT_QUEUE_SOFT_LIMIT = 4;
/** Bu kadar tick (≈ 0,25 sn) girdi gelmezse (sekme arka planda, ağ koptu) oyuncu durdurulur. */
const STARVED_INPUT_TICKS = 15;

let matchCounter = 0;

export class HaliSahaMatch {
  readonly id: string;
  readonly settings: LobbySettings;
  readonly world: WorldState;
  readonly roster = new Map<number, RosterEntry>();

  tick = 0;
  phase: MatchPhase = "countdown";
  /** Zamanlı evrelerde kalan tick (geri sayım, kutlama, son düdük sonrası bekleme). */
  phaseTicks: number = MATCH.countdownTicks;
  clockTicks = 0;
  overtime = false;
  overtimeTicks = 0;
  score: Record<Team, number> = { red: 0, blue: 0 };
  kickoffTeam: Team;
  finished = false;
  result: MatchResult | null = null;

  private pausedFrom: Exclude<MatchPhase, "paused"> | null = null;
  private resumeTicks = 0;
  private goalTicksElapsed = 0;
  private endAfterGoal: MatchResult["reason"] | null = null;
  private lastTouch: Touch | null = null;
  private previousTouch: Touch | null = null;
  private readonly inputs = new Map<number, InputChannel>();
  private readonly stats = new Map<number, PlayerMatchStats>();
  private readonly possession: Record<Team, number> = { red: 0, blue: 0 };
  private readonly goals: MatchResult["goals"] = [];
  private events: TimedMatchEvent[] = [];
  private lastCountdownSecond = -1;

  constructor(settings: LobbySettings, roster: RosterEntry[], options: { firstKickoff?: Team } = {}) {
    matchCounter += 1;
    this.id = `${Date.now().toString(36)}-${matchCounter}`;
    this.settings = { ...settings };
    const field = createField(settings.fieldSize);
    this.world = { field, ball: createBall(), players: [] };
    for (const entry of roster) {
      this.roster.set(entry.id, { ...entry });
      this.world.players.push(createPlayer(entry.id, entry.team));
      this.inputs.set(entry.id, { queue: [], last: EMPTY_INPUT, ack: 0, received: 0, starved: 0 });
      this.stats.set(entry.id, { id: entry.id, name: entry.name, team: entry.team, goals: 0, assists: 0, ownGoals: 0, shots: 0, touches: 0 });
    }
    this.kickoffTeam = options.firstKickoff ?? (Math.random() < 0.5 ? "red" : "blue");
    resetPositions(this.world);
  }

  get durationTicks(): number {
    return this.settings.durationMin * 60 * TICK_RATE;
  }

  startPayload(): MatchStartPayload {
    return {
      matchId: this.id,
      fieldSize: this.settings.fieldSize,
      settings: { ...this.settings },
      roster: [...this.roster.values()],
      tick: this.tick,
    };
  }

  // ── Girdi ──────────────────────────────────────────────────────────────────

  pushInput(playerId: number, seq: number, raw: Partial<PlayerInput>): void {
    const channel = this.inputs.get(playerId);
    if (!channel || !Number.isInteger(seq) || seq <= channel.received) return;
    channel.received = seq;
    channel.queue.push({ seq, input: sanitizeInput(raw) });
    if (channel.queue.length > MAX_QUEUED_INPUTS) {
      const dropped = channel.queue.shift()!;
      channel.ack = dropped.seq;
      channel.last = dropped.input;
    }
  }

  /** Bağlantı koptuğunda oyuncu basılı tuşlarla koşmaya devam etmesin. */
  clearInput(playerId: number): void {
    const channel = this.inputs.get(playerId);
    if (!channel) return;
    channel.queue = [];
    channel.last = EMPTY_INPUT;
  }

  /** Yeniden bağlanan istemci sıra numarasını baştan başlatır. */
  resetInputSequence(playerId: number): void {
    const channel = this.inputs.get(playerId);
    if (!channel) return;
    channel.queue = [];
    channel.last = EMPTY_INPUT;
    channel.ack = 0;
    channel.received = 0;
  }

  private consumeInputs(): Map<number, PlayerInput> {
    const result = new Map<number, PlayerInput>();
    for (const [id, channel] of this.inputs) {
      while (channel.queue.length > INPUT_QUEUE_SOFT_LIMIT) {
        const dropped = channel.queue.shift()!;
        channel.ack = dropped.seq;
        channel.last = dropped.input;
      }
      const next = channel.queue.shift();
      if (next) {
        channel.ack = next.seq;
        channel.last = next.input;
        channel.starved = 0;
      } else {
        channel.starved += 1;
        if (channel.starved > STARVED_INPUT_TICKS) channel.last = EMPTY_INPUT;
      }
      // Kuyruk boşsa son girdi tekrarlanır (ağ titremesinde oyuncu aniden durmasın).
      result.set(id, channel.last);
    }
    return result;
  }

  // ── Oyuncu çıkışı ──────────────────────────────────────────────────────────

  removePlayer(playerId: number): void {
    this.world.players = this.world.players.filter((player) => player.id !== playerId);
    this.inputs.delete(playerId);
    if (this.lastTouch?.id === playerId) this.lastTouch = null;
    if (this.previousTouch?.id === playerId) this.previousTouch = null;
    if (this.phase === "ended" || this.finished) return;
    for (const team of ["red", "blue"] as const) {
      if (!this.world.players.some((player) => player.team === team)) {
        this.end("forfeit", OTHER[team]);
        return;
      }
    }
  }

  // ── Duraklatma ─────────────────────────────────────────────────────────────

  setPaused(paused: boolean, byName: string): boolean {
    if (paused) {
      if (this.phase === "paused" || this.phase === "ended") return false;
      this.pausedFrom = this.phase;
      this.phase = "paused";
      this.resumeTicks = 0;
      this.emit({ type: "paused", by: byName });
      return true;
    }
    if (this.phase !== "paused" || this.resumeTicks > 0) return false;
    this.resumeTicks = MATCH.resumeCountdownTicks;
    this.emit({ type: "resuming" });
    return true;
  }

  // ── Tick ───────────────────────────────────────────────────────────────────

  step(): void {
    if (this.finished) return;
    this.tick += 1;
    switch (this.phase) {
      case "countdown":
        this.consumeInputs(); // oyuncular dondurulmuş; yalnızca girdi sırası ilerler
        this.announceCountdown(this.phaseTicks);
        this.phaseTicks -= 1;
        if (this.phaseTicks <= 0) {
          this.phase = "kickoff";
          this.emit({ type: "whistle", kind: "start" });
        }
        break;
      case "kickoff":
      case "play":
        this.stepPlay();
        break;
      case "goal":
        this.stepGoal();
        break;
      case "paused":
        this.consumeInputs();
        if (this.resumeTicks > 0) {
          this.announceCountdown(this.resumeTicks);
          this.resumeTicks -= 1;
          if (this.resumeTicks === 0 && this.pausedFrom) {
            this.phase = this.pausedFrom;
            this.pausedFrom = null;
            this.emit({ type: "resumed" });
          }
        }
        break;
      case "ended":
        this.consumeInputs();
        this.phaseTicks -= 1;
        if (this.phaseTicks <= 0) this.finished = true;
        break;
    }
  }

  private announceCountdown(ticksLeft: number): void {
    const second = Math.ceil(ticksLeft / TICK_RATE);
    if (second !== this.lastCountdownSecond && ticksLeft % TICK_RATE === 0) {
      this.lastCountdownSecond = second;
      this.emit({ type: "countdown", seconds: second });
    }
  }

  private stepPlay(): void {
    const inputs = this.consumeInputs();
    const kickoff = this.phase === "kickoff" ? { kickingTeam: this.kickoffTeam } : null;
    const result = stepWorld(this.world, inputs, kickoff);

    for (const event of result.events) {
      if (event.type === "kick" || event.type === "touch") {
        const playerId = event.playerId;
        const entry = this.roster.get(playerId);
        const stats = this.stats.get(playerId);
        if (entry && stats) {
          if (event.type === "kick") stats.shots += 1;
          else stats.touches += 1;
          if (this.lastTouch?.id !== playerId) {
            this.previousTouch = this.lastTouch;
            this.lastTouch = { id: playerId, team: entry.team };
          }
        }
        if (this.phase === "kickoff") this.phase = "play";
      }
      this.emit(event);
    }

    if (this.phase === "play" && this.lastTouch) this.possession[this.lastTouch.team] += 1;

    if (this.overtime) this.overtimeTicks += 1;
    else this.clockTicks += 1;

    if (result.goal) {
      this.handleGoal(result.goal);
      return;
    }

    if (!this.overtime && this.clockTicks >= this.durationTicks) {
      if (this.score.red === this.score.blue) {
        this.overtime = true;
        this.emit({ type: "overtime" });
      } else {
        this.end("time");
      }
    } else if (this.overtime && this.overtimeTicks >= MATCH.overtimeMaxTicks) {
      this.end("overtimeLimit");
    }
  }

  private handleGoal(team: Team): void {
    this.score[team] += 1;
    let scorerId: number | null = null;
    let assistId: number | null = null;
    let ownGoal = false;
    if (this.lastTouch) {
      scorerId = this.lastTouch.id;
      if (this.lastTouch.team === team) {
        if (this.previousTouch && this.previousTouch.team === team && this.previousTouch.id !== scorerId) {
          assistId = this.previousTouch.id;
        }
      } else {
        ownGoal = true;
      }
    }
    const scorerStats = scorerId !== null ? this.stats.get(scorerId) : undefined;
    if (scorerStats) {
      if (ownGoal) scorerStats.ownGoals += 1;
      else scorerStats.goals += 1;
    }
    const assistStats = assistId !== null ? this.stats.get(assistId) : undefined;
    if (assistStats) assistStats.assists += 1;
    this.goals.push({ team, scorerId, assistId, ownGoal, clockTicks: this.clockTicks + this.overtimeTicks });

    const { ball } = this.world;
    this.emit({
      type: "goal",
      team,
      scorerId,
      assistId,
      ownGoal,
      x: ball.x,
      y: ball.y,
      score: [this.score.red, this.score.blue],
    });

    this.phase = "goal";
    this.phaseTicks = MATCH.goalCelebrationTicks;
    this.goalTicksElapsed = 0;
    this.kickoffTeam = OTHER[team]; // golü yiyen takım başlar
    this.lastTouch = null;
    this.previousTouch = null;

    const limit = this.settings.goalLimit;
    if (this.overtime) this.endAfterGoal = "goldenGoal";
    else if (limit > 0 && this.score[team] >= limit) this.endAfterGoal = "goalLimit";
  }

  private stepGoal(): void {
    this.goalTicksElapsed += 1;
    const slowMo = this.goalTicksElapsed <= MATCH.goalSlowMoTicks;
    // Ağır çekim: fizik yalnızca her N tick'te bir ilerler. Girdi kuyruğu her tick boşaltılır.
    const inputs = this.consumeInputs();
    if (!slowMo || this.goalTicksElapsed % MATCH.goalSlowMoFactor === 0) {
      const result = stepWorld(this.world, inputs, null);
      for (const event of result.events) {
        if (event.type === "net" || event.type === "post" || event.type === "wall") this.emit(event);
      }
    }
    this.phaseTicks -= 1;
    if (this.phaseTicks > 0) return;
    if (this.endAfterGoal) {
      this.end(this.endAfterGoal);
      return;
    }
    resetPositions(this.world);
    this.phase = "kickoff";
    this.emit({ type: "whistle", kind: "kickoff" });
  }

  private end(reason: MatchResult["reason"], forcedWinner?: Team): void {
    if (this.phase === "ended") return;
    this.phase = "ended";
    this.phaseTicks = MATCH.endScreenDelayTicks;
    this.pausedFrom = null;
    this.emit({ type: "whistle", kind: "end" });
    this.result = this.buildResult(reason, forcedWinner);
  }

  /** Lobi maçı zorla bitirmek isterse (ör. herkes çıktı). */
  forceFinish(reason: MatchResult["reason"] = "forfeit", winner?: Team): void {
    this.end(reason, winner);
    this.finished = true;
  }

  private buildResult(reason: MatchResult["reason"], forcedWinner?: Team): MatchResult {
    const players = [...this.stats.values()];
    const winner: Team | null = forcedWinner
      ?? (this.score.red === this.score.blue ? null : this.score.red > this.score.blue ? "red" : "blue");
    const totalPossession = this.possession.red + this.possession.blue;
    const redPossession = totalPossession === 0 ? 50 : Math.round((this.possession.red / totalPossession) * 100);
    const shots = { red: 0, blue: 0 };
    for (const player of players) shots[player.team] += player.shots;

    // Maçın oyuncusu: gol ve asist ağırlıklı basit bir puan.
    let mvpId: number | null = null;
    let bestScore = -Infinity;
    for (const player of players) {
      const rating =
        player.goals * 3 +
        player.assists * 2 +
        player.shots * 0.4 +
        player.touches * 0.08 -
        player.ownGoals * 2 +
        (winner === player.team ? 1 : 0);
      if (rating > bestScore) {
        bestScore = rating;
        mvpId = player.id;
      }
    }

    return {
      matchId: this.id,
      score: [this.score.red, this.score.blue],
      winner,
      reason,
      durationTicks: this.clockTicks,
      overtimeTicks: this.overtimeTicks,
      possession: { red: redPossession, blue: 100 - redPossession },
      shots,
      players,
      mvpId,
      goals: [...this.goals],
    };
  }

  // ── Yayın ──────────────────────────────────────────────────────────────────

  private emit(event: MatchEvent): void {
    this.events.push({ k: this.tick, e: event });
  }

  drainEvents(): TimedMatchEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  snapshot(): Snapshot {
    const { ball, players } = this.world;
    let phaseTicks = 0;
    if (this.phase === "countdown" || this.phase === "goal" || this.phase === "ended") phaseTicks = this.phaseTicks;
    else if (this.phase === "paused") phaseTicks = this.resumeTicks;
    return {
      m: this.id,
      k: this.tick,
      ph: this.phase,
      kt: this.phase === "kickoff" ? this.kickoffTeam : null,
      b: [round(ball.x), round(ball.y), round(ball.vx), round(ball.vy)],
      p: players.map((player) => [
        player.id,
        round(player.x),
        round(player.y),
        round(player.vx),
        round(player.vy),
        player.kicking ? 1 : 0,
        this.inputs.get(player.id)?.ack ?? 0,
      ]),
      sc: [this.score.red, this.score.blue],
      cl: this.clockTicks,
      ot: this.overtimeTicks,
      ov: this.overtime,
      pt: phaseTicks,
      pp: this.pausedFrom,
    };
  }
}
