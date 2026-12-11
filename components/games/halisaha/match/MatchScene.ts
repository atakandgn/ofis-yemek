/**
 * Halı Saha maç sahnesi (Phaser 3).
 *
 * Her karede:
 *  1) Sabit 60 Hz yerel adımlar: girdi örneklenir, kendi oyuncumuz tahmin edilir, girdi sunucuya gider.
 *  2) Çizim tick'i = tahmini sunucu tick'i − 100 ms; top ve diğer oyuncular bu ana interpolasyonla çizilir.
 *  3) O ana kadar gerçekleşmiş sunucu olayları (vuruş, direk, gol…) efekt + sese dönüşür.
 *
 * Arayüz (skor, sohbet, menüler) React katmanındadır; sahne yalnızca dünyayı çizer ve olayları
 * `onHudEvent` ile React'e iletir.
 */
import Phaser from "phaser";
import { BALL, PLAYER, TEAM_COLORS, TICK_MS, VISUAL, WALLS } from "../../../../src/realtime/halisaha/config";
import type { MatchEvent, Snapshot, Team } from "../../../../src/realtime/halisaha/protocol";
import type { HaliSahaAudio } from "../audio/HaliSahaAudio";
import type { InputManager } from "../input/InputManager";
import type { HaliSahaClient } from "../net/HaliSahaClient";
import type { MatchNet, RenderFrame } from "../net/MatchNet";
import { STANDS_DEPTH, TEX, createGrassTexture, createSpriteTextures, createStadiumTexture } from "./textures";

export interface SceneDeps {
  client: HaliSahaClient;
  net: MatchNet;
  input: InputManager;
  audio: HaliSahaAudio;
  selfId: number;
  reducedMotion: boolean;
  /** Ekrandaki üst arayüzün (skor tablosu) CSS piksel yüksekliği: saha bunun altına sığdırılır. */
  hudInsetPx: number;
  onHudEvent: (event: MatchEvent) => void;
  /** Sahne her karede çizdiği anın anlık görüntüsünü buraya yazar; skor tablosu buradan okur. */
  frameSink: { snapshot: Snapshot | null };
}

interface PlayerView {
  id: number;
  team: Team;
  root: Phaser.GameObjects.Container;
  squash: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  kickRing: Phaser.GameObjects.Image;
  initials: Phaser.GameObjects.Text;
  name: Phaser.GameObjects.Text;
  shadow: Phaser.GameObjects.Image;
  ownRing: Phaser.GameObjects.Image | null;
  ownArrow: Phaser.GameObjects.Image | null;
  squashTween: Phaser.Tweens.Tween | null;
  lastX: number;
  lastY: number;
}

interface Ripple {
  side: -1 | 1;
  y: number;
  strength: number;
  bornAt: number;
}

const TRAIL_MS = 170;
const DEPTH = {
  stadium: 0,
  grass: 1,
  kickoff: 2,
  shadow: 5,
  grassBits: 6,
  trail: 8,
  player: 10,
  ball: 12,
  net: 30,
  post: 31,
  sparks: 40,
  confetti: 45,
  text: 50,
} as const;

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : name.slice(0, 2);
  return letters.toLocaleUpperCase("tr");
}

function rgb(color: number): [number, number, number] {
  return [(color >> 16) & 255, (color >> 8) & 255, color & 255];
}

export class MatchScene extends Phaser.Scene {
  private readonly deps: SceneDeps;
  private players = new Map<number, PlayerView>();
  private ballRoot!: Phaser.GameObjects.Container;
  private ballPattern!: Phaser.GameObjects.Image;
  private ballShade!: Phaser.GameObjects.Image;
  private ballFlash!: Phaser.GameObjects.Image;
  private ballShadow!: Phaser.GameObjects.Image;
  private ballSpin = 0;
  private lastBall: { x: number; y: number } | null = null;
  private trail: Array<{ x: number; y: number; t: number; speed: number }> = [];
  private trailGfx!: Phaser.GameObjects.Graphics;
  private netGfx!: Phaser.GameObjects.Graphics;
  private kickoffGfx!: Phaser.GameObjects.Graphics;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;
  private grassBits!: Phaser.GameObjects.Particles.ParticleEmitter;
  private confetti = new Map<string, Phaser.GameObjects.Particles.ParticleEmitter>();
  private ripples: Ripple[] = [];
  private camFx = { zoom: 1, x: 0, y: 0 };
  private baseZoom = 1;
  private lastTickAt = 0;
  private accumulator = 0;
  private lastFrameAt = 0;

  constructor(deps: SceneDeps) {
    super({ key: "hs-match" });
    this.deps = deps;
  }

  private get field() {
    return this.deps.net.field;
  }

  // ── Kurulum ────────────────────────────────────────────────────────────────

  create(): void {
    const field = this.field;
    const { halfWidth: W, halfHeight: H, margin: M } = field;
    createSpriteTextures(this, PLAYER.radius, BALL.radius, WALLS.postRadius);
    const stadium = createStadiumTexture(this, field);
    const grass = createGrassTexture(this, field);
    this.add.image(0, 0, stadium).setDisplaySize((W + M + STANDS_DEPTH) * 2, (H + M + STANDS_DEPTH) * 2).setDepth(DEPTH.stadium);
    this.add.image(0, 0, grass).setDisplaySize((W + M) * 2, (H + M) * 2).setDepth(DEPTH.grass);

    this.kickoffGfx = this.add.graphics().setDepth(DEPTH.kickoff);
    this.trailGfx = this.add.graphics().setDepth(DEPTH.trail).setBlendMode(Phaser.BlendModes.ADD);
    this.netGfx = this.add.graphics().setDepth(DEPTH.net);

    for (const post of field.posts) {
      this.add.image(post.x + 1.5, post.y + 2, "hs-shadow").setDisplaySize(post.r * 3, post.r * 3).setDepth(DEPTH.shadow);
      this.add.image(post.x, post.y, "hs-post").setScale(1 / TEX).setDepth(DEPTH.post);
    }

    // Top
    this.ballShadow = this.add.image(0, 0, "hs-shadow").setDisplaySize(BALL.radius * 2.6, BALL.radius * 2.6).setDepth(DEPTH.shadow).setAlpha(0.85);
    this.ballPattern = this.add.image(0, 0, "hs-ball").setScale(1 / TEX);
    this.ballShade = this.add.image(0, 0, "hs-ball-shade").setScale(1 / TEX);
    this.ballFlash = this.add.image(0, 0, "hs-ball-flash").setScale(1 / TEX).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD);
    this.ballRoot = this.add.container(0, 0, [this.ballPattern, this.ballShade, this.ballFlash]).setDepth(DEPTH.ball);

    // Oyuncular
    for (const entry of this.deps.net.roster.values()) this.createPlayerView(entry.id, entry.name, entry.team);

    // Parçacıklar
    this.sparks = this.add.particles(0, 0, "hs-spark", {
      lifespan: { min: 180, max: 460 },
      speed: { min: 50, max: 240 },
      scale: { start: 0.42, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    }).setDepth(DEPTH.sparks);
    this.grassBits = this.add.particles(0, 0, "hs-grass-bit", {
      lifespan: { min: 260, max: 620 },
      speed: { min: 25, max: 120 },
      scale: { start: 0.55, end: 0.1 },
      rotate: { min: 0, max: 360 },
      alpha: { start: 1, end: 0 },
      emitting: false,
    }).setDepth(DEPTH.grassBits);

    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    this.layout();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
  }

  private createPlayerView(id: number, name: string, team: Team): void {
    const own = id === this.deps.selfId;
    const shadow = this.add.image(0, 0, "hs-shadow").setDisplaySize(PLAYER.radius * 2.7, PLAYER.radius * 2.7).setDepth(DEPTH.shadow);
    const body = this.add.image(0, 0, `hs-player-${team}`).setScale(1 / TEX);
    const squash = this.add.container(0, 0, [body]);
    const kickRing = this.add.image(0, 0, "hs-kick-ring").setScale(1 / TEX).setAlpha(0);
    const initials = this.add.text(0, 0.5, initialsOf(name), {
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      fontStyle: "900",
      fontSize: "11px",
      color: "#ffffff",
      stroke: "rgba(0,0,0,0.45)",
      strokeThickness: 2,
    }).setOrigin(0.5);
    const children: Phaser.GameObjects.GameObject[] = [];
    let ownRing: Phaser.GameObjects.Image | null = null;
    let ownArrow: Phaser.GameObjects.Image | null = null;
    if (own) {
      ownRing = this.add.image(0, 0, "hs-own-ring").setScale(1 / TEX).setAlpha(0.95);
      ownArrow = this.add.image(0, -PLAYER.radius - 15, "hs-own-arrow").setScale(1 / TEX);
      children.push(ownRing);
    }
    children.push(squash, kickRing, initials);
    if (ownArrow) children.push(ownArrow);
    const root = this.add.container(0, 0, children).setDepth(DEPTH.player + (own ? 1 : 0));
    const label = own ? `${name} (sen)` : name;
    const nameText = this.add.text(0, 0, label, {
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      fontStyle: "800",
      fontSize: "8.5px",
      color: own ? "#ffe066" : "#ffffff",
      stroke: "rgba(0,0,0,0.75)",
      strokeThickness: 2.5,
    }).setOrigin(0.5, 0).setDepth(DEPTH.text);
    this.players.set(id, {
      id, team, root, squash, body, kickRing, initials, name: nameText, shadow, ownRing, ownArrow,
      squashTween: null, lastX: 0, lastY: 0,
    });
  }

  /** Ekran boyutu değişince: sahayı sığdır, yazıları kamera yakınlığına göre keskinleştir. */
  private layout(): void {
    const { width, height } = this.scale.gameSize;
    const field = this.field;
    const dpr = this.registry.get("dpr") as number | undefined ?? 1;
    const inset = this.deps.hudInsetPx * dpr;
    const viewW = (field.halfWidth + field.margin + 34) * 2;
    const viewH = (field.halfHeight + field.margin + 30) * 2;
    this.baseZoom = Math.max(0.1, Math.min(width / viewW, (height - inset) / viewH));
    const resolution = Math.max(1, Math.min(5, this.baseZoom * 1.2));
    for (const view of this.players.values()) {
      view.initials.setResolution(resolution);
      view.name.setResolution(resolution);
    }
    this.applyCamera();
  }

  private applyCamera(): void {
    const camera = this.cameras.main;
    const dpr = this.registry.get("dpr") as number | undefined ?? 1;
    const zoom = this.baseZoom * this.camFx.zoom;
    camera.setZoom(zoom);
    const insetWorld = (this.deps.hudInsetPx * dpr) / 2 / zoom;
    camera.centerOn(this.camFx.x, this.camFx.y - insetWorld);
  }

  // ── Döngü ──────────────────────────────────────────────────────────────────

  update(): void {
    const now = performance.now();
    const dt = this.lastFrameAt ? Math.min(100, now - this.lastFrameAt) : 16;
    this.lastFrameAt = now;
    this.runLocalTicks(now);

    const { net, client } = this.deps;
    const renderTick = net.renderTickAt(now);
    for (const event of client.takeDueEvents(renderTick)) this.handleEvent(event.e, false);
    const frame = net.sample(renderTick);
    if (frame) {
      this.deps.frameSink.snapshot = frame.snapshot;
      this.updateBall(frame, now);
      this.updatePlayers(frame, now, dt);
      this.drawKickoff(frame.snapshot, now);
      const edge = Math.min(1, (this.field.halfWidth - Math.abs(frame.ball.x)) / (this.field.halfWidth * 0.5));
      this.deps.audio.setExcitement(1 - Math.max(0, edge));
    }
    this.drawTrail(now);
    this.drawNets(now);
    this.applyCamera();
  }

  /** Sabit adımlı yerel tick: ekran tazeleme hızından bağımsız olarak saniyede tam 60 girdi. */
  private runLocalTicks(now: number): void {
    const { net, client, input } = this.deps;
    if (!this.lastTickAt) this.lastTickAt = now;
    this.accumulator += now - this.lastTickAt;
    this.lastTickAt = now;
    if (this.accumulator > 250) this.accumulator = TICK_MS; // sekme arka plandan döndü: yetişmeye çalışma
    while (this.accumulator >= TICK_MS) {
      this.accumulator -= TICK_MS;
      const sample = input.sample();
      if (!net.isPlayer) continue;
      client.sendInput(net.localTick(sample));
    }
  }

  private updateBall(frame: RenderFrame, now: number): void {
    const { x, y, vx, vy } = frame.ball;
    const speed = Math.hypot(vx, vy);
    this.ballRoot.setPosition(x, y);
    this.ballShadow.setPosition(x + 2.6, y + 3.4);
    if (this.lastBall) {
      const moved = Math.hypot(x - this.lastBall.x, y - this.lastBall.y);
      if (moved < 40) this.ballSpin += moved / BALL.radius;
    }
    this.lastBall = { x, y };
    const angle = speed > 0.05 ? Math.atan2(vy, vx) : this.ballRoot.rotation;
    const stretch = this.deps.reducedMotion ? 1 : 1 + Math.min(0.22, speed * 0.022);
    this.ballRoot.setRotation(angle).setScale(stretch, 1 / stretch);
    this.ballPattern.setRotation(this.ballSpin - angle);
    this.ballShade.setRotation(-angle);
    this.trail.push({ x, y, t: now, speed });
  }

  private drawTrail(now: number): void {
    this.trail = this.trail.filter((point) => now - point.t < TRAIL_MS);
    const g = this.trailGfx;
    g.clear();
    if (this.deps.reducedMotion) return;
    for (const point of this.trail) {
      if (point.speed < VISUAL.trailMinSpeed) continue;
      const age = (now - point.t) / TRAIL_MS;
      const energy = Math.min(1, (point.speed - VISUAL.trailMinSpeed) / 3);
      g.fillStyle(0xfff6d5, (1 - age) * 0.22 * energy);
      g.fillCircle(point.x, point.y, BALL.radius * (1 - age * 0.75));
    }
  }

  private updatePlayers(frame: RenderFrame, now: number, dt: number): void {
    const { net, input, selfId } = this.deps;
    const own = net.displayPosition(now);
    for (const view of this.players.values()) {
      const remote = frame.players.get(view.id);
      if (!remote) {
        view.root.setVisible(false);
        view.shadow.setVisible(false);
        view.name.setVisible(false);
        continue;
      }
      const isSelf = view.id === selfId && net.isPlayer;
      const x = isSelf && own ? own.x : remote.x;
      const y = isSelf && own ? own.y : remote.y;
      view.root.setVisible(true).setPosition(x, y);
      view.shadow.setVisible(true).setPosition(x + 3, y + 4);
      view.name.setVisible(true).setPosition(x, y + PLAYER.radius + 6);
      view.lastX = x;
      view.lastY = y;

      const kicking = isSelf ? input.kickHeld : remote.kicking;
      const targetAlpha = kicking ? 1 : 0;
      view.kickRing.alpha += (targetAlpha - view.kickRing.alpha) * Math.min(1, dt / 45);
      view.kickRing.setScale((1 / TEX) * (1 + (kicking ? 0.05 * Math.sin(now / 55) : 0)));
      if (view.ownRing) view.ownRing.rotation += dt * 0.0016;
      if (view.ownArrow) view.ownArrow.y = -PLAYER.radius - 15 + Math.sin(now / 240) * 2.2;
    }
  }

  private drawKickoff(snapshot: Snapshot, now: number): void {
    const g = this.kickoffGfx;
    g.clear();
    if (snapshot.ph !== "kickoff" || !snapshot.kt) return;
    const color = TEAM_COLORS[snapshot.kt].main;
    const pulse = 0.5 + 0.5 * Math.sin(now / 260);
    g.fillStyle(color, 0.07 + pulse * 0.06);
    g.fillCircle(0, 0, this.field.kickoffRadius);
    g.lineStyle(2.4, color, 0.55 + pulse * 0.35);
    g.strokeCircle(0, 0, this.field.kickoffRadius);
    g.lineStyle(2, color, 0.35);
    g.lineBetween(0, -this.field.halfHeight, 0, this.field.halfHeight);
  }

  /** Ağ desenli kale fileleri; gol/şutta dalgalanır. */
  private drawNets(now: number): void {
    const g = this.netGfx;
    const { halfWidth: W, goalHalf: G, goalDepth: D } = this.field;
    g.clear();
    this.ripples = this.ripples.filter((ripple) => now - ripple.bornAt < 1600);
    for (const side of [-1, 1] as const) {
      const x0 = side * W;
      const ripples = this.ripples.filter((ripple) => ripple.side === side);
      const displace = (x: number, y: number) => {
        if (!ripples.length || this.deps.reducedMotion) return 0;
        let offset = 0;
        const depth = Math.abs(x - x0) / D;
        for (const ripple of ripples) {
          const age = now - ripple.bornAt;
          const distance = Math.abs(y - ripple.y);
          const amplitude = ripple.strength * Math.exp(-age / 420) * Math.exp(-distance / 45);
          offset += amplitude * Math.sin(distance * 0.18 - age * 0.022) * depth;
        }
        return offset * side;
      };
      // File zemini
      g.fillStyle(0x000000, 0.2);
      g.fillRect(Math.min(x0, x0 + side * D), -G, D, G * 2);
      // Ağ deseni
      g.lineStyle(0.9, 0xffffff, 0.5);
      const step = 5;
      for (let y = -G; y <= G + 0.01; y += step) {
        g.beginPath();
        for (let i = 0; i <= 6; i += 1) {
          const x = x0 + side * (D * i) / 6;
          const px = x + displace(x, y);
          if (i === 0) g.moveTo(px, y);
          else g.lineTo(px, y);
        }
        g.strokePath();
      }
      for (let d = step; d <= D + 0.01; d += step) {
        const x = x0 + side * d;
        g.beginPath();
        for (let y = -G, i = 0; y <= G + 0.01; y += step, i += 1) {
          const px = x + displace(x, y);
          if (i === 0) g.moveTo(px, y);
          else g.lineTo(px, y);
        }
        g.strokePath();
      }
      // Çerçeve + üst direk (yukarıdan bakış)
      g.lineStyle(2.2, 0xe2e8f0, 0.9);
      g.beginPath();
      g.moveTo(x0, -G);
      g.lineTo(x0 + side * D + displace(x0 + side * D, -G), -G);
      g.lineTo(x0 + side * D + displace(x0 + side * D, G), G);
      g.lineTo(x0, G);
      g.strokePath();
      g.lineStyle(4, 0xf8fafc, 1);
      g.lineBetween(x0, -G, x0, G);
    }
  }

  // ── Olaylar → efekt + ses ──────────────────────────────────────────────────

  private pan(x: number): number {
    return Math.max(-1, Math.min(1, x / this.field.halfWidth)) * 0.65;
  }

  private squashPlayer(id: number, towardX: number, towardY: number, amount: number): void {
    const view = this.players.get(id);
    if (!view || this.deps.reducedMotion) return;
    const angle = Math.atan2(towardY - view.lastY, towardX - view.lastX);
    view.squashTween?.stop();
    view.squash.setRotation(angle);
    view.body.setRotation(-angle);
    const squeeze = Math.min(0.3, amount);
    view.squash.setScale(1 - squeeze, 1 + squeeze * 0.7);
    view.squashTween = this.tweens.add({
      targets: view.squash,
      scaleX: 1,
      scaleY: 1,
      duration: 380,
      ease: "Elastic.Out",
      easeParams: [1.1, 0.4],
    });
  }

  private floatText(text: string, x: number, y: number, color: string): void {
    const label = this.add.text(x, y, text, {
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      fontStyle: "900",
      fontSize: "13px",
      color,
      stroke: "rgba(0,0,0,0.8)",
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(DEPTH.text).setResolution(Math.max(1, Math.min(5, this.baseZoom * 1.2))).setScale(0.6);
    this.tweens.add({ targets: label, y: y - 22, scale: 1.05, duration: 300, ease: "Back.Out" });
    this.tweens.add({ targets: label, alpha: 0, delay: 650, duration: 350, onComplete: () => label.destroy() });
  }

  private confettiEmitter(team: Team, side: -1 | 1): Phaser.GameObjects.Particles.ParticleEmitter {
    const key = `${team}:${side}`;
    let emitter = this.confetti.get(key);
    if (!emitter) {
      const colors = TEAM_COLORS[team];
      emitter = this.add.particles(0, 0, "hs-confetti", {
        lifespan: { min: 1300, max: 2600 },
        speed: { min: 90, max: 340 },
        angle: side > 0 ? { min: 130, max: 230 } : { min: -50, max: 50 },
        scale: { start: 0.75, end: 0.35 },
        rotate: { start: 0, end: 540 },
        alpha: { start: 1, end: 0 },
        gravityY: 60,
        tint: [colors.main, colors.light, 0xffffff, 0xfde047],
        emitting: false,
      }).setDepth(DEPTH.confetti);
      this.confetti.set(key, emitter);
    }
    return emitter;
  }

  handleEvent(event: MatchEvent, immediate: boolean): void {
    const { audio, reducedMotion } = this.deps;
    const camera = this.cameras.main;
    switch (event.type) {
      case "kick": {
        const hard = event.speed >= VISUAL.hardKickSpeed;
        audio.play(hard ? "kickHard" : "kick", { pan: this.pan(event.x), rate: 0.94 + Math.random() * 0.12 });
        this.sparks.explode(hard ? 26 : 12, event.x, event.y);
        this.ballFlash.setAlpha(1);
        this.tweens.add({ targets: this.ballFlash, alpha: 0, duration: hard ? 260 : 160, ease: "Quad.Out" });
        if (hard && !reducedMotion) camera.shake(120, 0.0035);
        this.squashPlayer(event.playerId, event.x, event.y, hard ? 0.24 : 0.14);
        if (!immediate) this.grassBits.explode(4, event.x, event.y);
        break;
      }
      case "touch":
        audio.play("touch", { volume: Math.min(1, 0.45 + event.speed * 0.2), pan: this.pan(event.x), throttleMs: 50 });
        this.grassBits.explode(3, event.x, event.y);
        this.squashPlayer(event.playerId, event.x, event.y, Math.min(0.18, event.speed * 0.05));
        break;
      case "bump":
        audio.play("bump", { volume: Math.min(1, event.impact * 0.45), pan: this.pan(event.x), throttleMs: 70 });
        this.grassBits.explode(Math.min(14, 4 + Math.round(event.impact * 3)), event.x, event.y);
        this.squashPlayer(event.a, event.x, event.y, Math.min(0.3, event.impact * 0.1));
        this.squashPlayer(event.b, event.x, event.y, Math.min(0.3, event.impact * 0.1));
        break;
      case "wall":
        audio.play("wall", { volume: Math.min(1, event.impact * 0.22), pan: this.pan(event.x), throttleMs: 60 });
        this.grassBits.explode(4, event.x, event.y);
        break;
      case "post":
        audio.play("post", { volume: Math.min(1, 0.45 + event.impact * 0.12), pan: this.pan(event.x) });
        this.sparks.explode(18, event.x, event.y);
        if (!reducedMotion) camera.shake(140, 0.004);
        this.floatText("DİREK!", event.x, event.y - 16, "#fde68a");
        if (event.impact > 2) audio.play("ooh", { volume: 0.85, throttleMs: 1500 });
        break;
      case "net":
        audio.play("net", { volume: Math.min(1, 0.35 + event.impact * 0.15), pan: this.pan(event.x), throttleMs: 120 });
        this.ripples.push({ side: event.x > 0 ? 1 : -1, y: event.y, strength: Math.min(7, 2 + event.impact * 1.2), bornAt: performance.now() });
        break;
      case "goal":
        this.celebrateGoal(event.team, event.y);
        this.deps.onHudEvent(event);
        break;
      case "whistle":
        if (event.kind === "end") {
          audio.play("whistleEnd");
          audio.play("cheer", { volume: 0.55 });
        } else {
          audio.play("whistleShort");
          if (event.kind === "start") audio.play("beepGo");
        }
        this.deps.onHudEvent(event);
        break;
      case "countdown":
        audio.play("beep");
        this.deps.onHudEvent(event);
        break;
      case "overtime":
        audio.play("whistleLong");
        this.deps.onHudEvent(event);
        break;
      case "resumed":
        audio.play("whistleShort");
        this.deps.onHudEvent(event);
        break;
      case "paused":
      case "resuming":
        audio.play("whistleShort", { volume: 0.7 });
        this.deps.onHudEvent(event);
        break;
    }
  }

  private celebrateGoal(team: Team, y: number): void {
    const { audio, reducedMotion } = this.deps;
    const side: -1 | 1 = team === "red" ? 1 : -1; // kırmızı sağ kaleye atar
    const { halfWidth: W, goalDepth: D, halfHeight: H, margin: M } = this.field;
    audio.play("cheer");
    audio.play("net", { volume: 1 });
    this.ripples.push({ side, y, strength: 9, bornAt: performance.now() });
    this.confettiEmitter(team, side).explode(110, side * W, y);
    this.sparks.explode(30, side * (W + D / 2), y);
    const [r, g, b] = rgb(TEAM_COLORS[team].main);
    if (!reducedMotion) {
      this.cameras.main.flash(320, r, g, b, true);
      this.cameras.main.shake(380, 0.006);
      // Kaleye hafif zoom, sonra geri
      this.tweens.killTweensOf(this.camFx);
      this.tweens.chain({
        targets: this.camFx,
        tweens: [
          { zoom: 1.28, x: side * W * 0.55, y: y * 0.4, duration: 520, ease: "Sine.Out" },
          { zoom: 1.28, duration: 1000 },
          { zoom: 1, x: 0, y: 0, duration: 800, ease: "Sine.InOut" },
        ],
      });
    }
    // Tribünde flaş patlamaları
    for (let index = 0; index < 14; index += 1) {
      this.time.delayedCall(index * 110 + Math.random() * 90, () => {
        const top = Math.random() < 0.5;
        const x = (Math.random() * 2 - 1) * (W + M + 40);
        const yy = (top ? -1 : 1) * (H + M + 30 + Math.random() * (STANDS_DEPTH - 40));
        this.sparks.explode(3, x, yy);
      });
    }
  }
}
