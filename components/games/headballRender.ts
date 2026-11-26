import {
  BALL_RADIUS,
  FIELD_HEIGHT,
  FIELD_WIDTH,
  FLOOR_Y,
  GOAL_DEPTH,
  GOAL_TOP,
  FOOT_PIVOT_X,
  FOOT_PIVOT_Y,
  FOOT_REACH,
  PLAYER_RADIUS,
  POWER_UP_LIFETIME,
  POWER_UP_RADIUS,
  POWER_UP_TYPES,
  SERVE_Y,
  createHeadBallState,
  groundYOf,
  kickAngle,
  shieldX,
  type HeadBallPlayerState,
  type HeadBallPowerUp,
  type HeadBallState,
  type PowerUpType,
} from "../../src/realtime/headballRules";

// Sunucu ~30 Hz yayın yapar; çizimi bu kadar geriden izlemek iki anlık görüntü arasında akıcı interpolasyon sağlar.
export const INTERPOLATION_DELAY_MS = 90;
const MAX_EXTRAPOLATION_MS = 70;
export const MAX_BUFFERED_SNAPSHOTS = 12;

export interface TimedState {
  at: number;
  state: HeadBallState;
}

const lerp = (from: number, to: number, t: number) => from + (to - from) * t;

function interpolatePlayer(a: HeadBallPlayerState, b: HeadBallPlayerState, t: number): HeadBallPlayerState {
  return {
    ...b,
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    vx: lerp(a.vx, b.vx, t),
    vy: lerp(a.vy, b.vy, t),
    r: lerp(a.r, b.r, t),
    kickTimer: b.kickTimer,
  };
}

function extrapolate(state: HeadBallState, seconds: number): HeadBallState {
  if (state.resetIn > 0 || seconds <= 0) return state;
  const ball = {
    ...state.ball,
    x: Math.min(FIELD_WIDTH - BALL_RADIUS, Math.max(BALL_RADIUS, state.ball.x + state.ball.vx * seconds)),
    y: Math.min(FLOOR_Y - BALL_RADIUS, Math.max(BALL_RADIUS, state.ball.y + state.ball.vy * seconds)),
  };
  const move = (player: HeadBallPlayerState): HeadBallPlayerState => ({
    ...player,
    x: Math.min(FIELD_WIDTH - player.r, Math.max(player.r, player.x + player.vx * seconds)),
    y: Math.min(groundYOf(player), player.y + player.vy * seconds),
  });
  return { ...state, ball, players: [move(state.players[0]), move(state.players[1])] };
}

export function sampleState(buffer: TimedState[], renderAt: number): HeadBallState | null {
  if (buffer.length === 0) return null;
  const last = buffer[buffer.length - 1];
  if (renderAt >= last.at) return extrapolate(last.state, Math.min(renderAt - last.at, MAX_EXTRAPOLATION_MS) / 1000);
  if (renderAt <= buffer[0].at) return buffer[0].state;
  for (let index = buffer.length - 2; index >= 0; index -= 1) {
    const from = buffer[index];
    if (from.at > renderAt) continue;
    const to = buffer[index + 1];
    const t = (renderAt - from.at) / Math.max(1, to.at - from.at);
    // Gol sonrası ortadan başlama ışınlanma gibi görünmesin diye ara değerleme kesilir.
    const discontinuity = from.state.round !== to.state.round;
    if (discontinuity) return t < 0.5 ? from.state : to.state;
    return {
      ...to.state,
      goalTops: [
        lerp(from.state.goalTops[0], to.state.goalTops[0], t),
        lerp(from.state.goalTops[1], to.state.goalTops[1], t),
      ],
      players: [
        interpolatePlayer(from.state.players[0], to.state.players[0], t),
        interpolatePlayer(from.state.players[1], to.state.players[1], t),
      ],
      ball: {
        x: lerp(from.state.ball.x, to.state.ball.x, t),
        y: lerp(from.state.ball.y, to.state.ball.y, t),
        vx: lerp(from.state.ball.vx, to.state.ball.vx, t),
        vy: lerp(from.state.ball.vy, to.state.ball.vy, t),
      },
    };
  }
  return last.state;
}

function drawGoal(ctx: CanvasRenderingContext2D, side: 1 | -1, top: number, growing: boolean, time: number) {
  const x = side === 1 ? 0 : FIELD_WIDTH;
  ctx.fillStyle = growing ? "rgba(45,212,191,0.16)" : "rgba(255,255,255,0.11)";
  ctx.fillRect(side === 1 ? x : x - GOAL_DEPTH, top, GOAL_DEPTH, FLOOR_Y - top);
  ctx.strokeStyle = "rgba(255,255,255,0.22)";
  ctx.lineWidth = 1;
  for (let offset = 12; offset < GOAL_DEPTH; offset += 12) {
    ctx.beginPath();
    ctx.moveTo(x + offset * side, top + 3);
    ctx.lineTo(x + offset * side, FLOOR_Y - 2);
    ctx.stroke();
  }
  for (let row = FLOOR_Y - 14; row > top; row -= 14) {
    ctx.beginPath();
    ctx.moveTo(x, row);
    ctx.lineTo(x + GOAL_DEPTH * side, row);
    ctx.stroke();
  }
  // Ön direk ve üst direk (fizikteki 4 px yarıçaplı çubuk).
  ctx.strokeStyle = growing ? `rgba(94,234,212,${0.75 + 0.25 * Math.sin(time / 110)})` : "#f8fafc";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, top);
  ctx.lineTo(x + GOAL_DEPTH * side, top);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + GOAL_DEPTH * side, top);
  ctx.lineTo(x + GOAL_DEPTH * side, FLOOR_Y);
  ctx.stroke();
  ctx.lineCap = "butt";
}

export interface PowerUpStyle {
  color: string;
  icon: string;
  label: string;
}

export const POWER_UP_STYLE: Record<PowerUpType, PowerUpStyle> = {
  rocket: { color: "#ff6a3d", icon: "🚀", label: "Roket Vuruş" },
  speed: { color: "#facc15", icon: "⚡", label: "Süper Hız" },
  jump: { color: "#34d399", icon: "🦘", label: "Mega Zıplama" },
  freeze: { color: "#7dd3fc", icon: "❄️", label: "Buz Topu" },
  giant: { color: "#f472b6", icon: "🗿", label: "Dev Kafa" },
  shrink: { color: "#a78bfa", icon: "🐜", label: "Mini Rakip" },
  shield: { color: "#e2e8f0", icon: "🛡️", label: "Kale Duvarı" },
  reverse: { color: "#fb7185", icon: "🔄", label: "Ters Kontrol" },
  bigGoal: { color: "#2dd4bf", icon: "🥅", label: "Dev Kale" },
};

/** Etkinin kimde olduğuna göre gösterge metni. */
export function effectLabel(type: PowerUpType, mine: boolean): string {
  if (type === "freeze") return mine ? "Donduruldun" : "Rakip dondu";
  if (type === "shrink") return mine ? "Küçüldün" : "Rakip küçüldü";
  if (type === "reverse") return mine ? "Kontroller ters!" : "Rakip sersem";
  if (type === "bigGoal") return mine ? "Kalen dev oldu!" : "Rakip kalesi dev!";
  return POWER_UP_STYLE[type].label;
}

/** Kısa ömürlü görsel efektler (vuruş halkası, kayan yazı). `born` performance.now() zamanıdır. */
export interface FxItem {
  kind: "ring" | "text";
  x: number;
  y: number;
  born: number;
  color: string;
  size: number;
  text?: string;
}

export interface FieldView {
  ownIndex: number;
  ballSpin: number;
  time: number;
  fx: FxItem[];
  /** Gol kutlaması: tribün zıplar. */
  celebrating: boolean;
}

const RING_MS = 420;
const TEXT_MS = 1300;

function activeEffects(player: HeadBallPlayerState): PowerUpType[] {
  return POWER_UP_TYPES.filter((type) => player.effects?.[type] > 0);
}

function drawAura(ctx: CanvasRenderingContext2D, player: HeadBallPlayerState, time: number) {
  const effects = activeEffects(player);
  effects.forEach((type, index) => {
    const style = POWER_UP_STYLE[type];
    const remaining = player.effects[type];
    // Süre bitmeden önce yanıp sönerek uyarır.
    const blink = remaining < 2 && Math.floor(time / 120) % 2 === 0 ? 0.35 : 1;
    const pulse = 0.5 + 0.5 * Math.sin(time / 170 + index);
    ctx.save();
    ctx.globalAlpha = blink;
    const glow = ctx.createRadialGradient(player.x, player.y, player.r * 0.6, player.x, player.y, player.r + 24);
    glow.addColorStop(0, "transparent");
    glow.addColorStop(0.6, `${style.color}55`);
    glow.addColorStop(1, "transparent");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r + 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = style.color;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.lineDashOffset = -time / 40;
    ctx.beginPath();
    ctx.arc(player.x, player.y, player.r + 7 + index * 5 + pulse * 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (type === "speed" && Math.abs(player.vx) > 30) {
      // Hız izleri
      const back = player.vx > 0 ? -1 : 1;
      ctx.strokeStyle = `${style.color}aa`;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (const offset of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(player.x + back * (player.r + 4), player.y + offset);
        ctx.lineTo(player.x + back * (player.r + 26 + pulse * 8), player.y + offset);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
    }
    if (type === "reverse") {
      // Sersemlik: başın üstünde dönen yıldızlar
      ctx.fillStyle = "#fde047";
      ctx.font = "13px ui-sans-serif, system-ui, sans-serif";
      ctx.textAlign = "center";
      for (let star = 0; star < 3; star += 1) {
        const a = time / 260 + (star * Math.PI * 2) / 3;
        ctx.fillText("★", player.x + Math.cos(a) * player.r * 0.8, player.y - player.r - 6 + Math.sin(a) * 6);
      }
    }
    if (type === "jump") {
      // Yay gibi yukarı oklar
      ctx.strokeStyle = `${style.color}cc`;
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      for (let chevron = 0; chevron < 2; chevron += 1) {
        const rise = ((time / 5 + chevron * 22) % 44) / 44;
        const cy = player.y + player.r + 14 - rise * 18;
        ctx.globalAlpha = blink * (1 - rise);
        ctx.beginPath();
        ctx.moveTo(player.x - 8, cy + 6);
        ctx.lineTo(player.x, cy - 2);
        ctx.lineTo(player.x + 8, cy + 6);
        ctx.stroke();
      }
      ctx.lineCap = "butt";
    }
    ctx.restore();
  });
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: HeadBallPlayerState,
  direction: 1 | -1,
  color: string,
  label: string,
  isOwn: boolean,
  time: number,
) {
  const k = player.r / PLAYER_RADIUS;
  const height = Math.max(0, groundYOf(player) - player.y);
  const shadowScale = (1 - Math.min(height / 160, 0.55)) * k;
  ctx.save();
  ctx.fillStyle = "rgba(7,25,22,0.28)";
  ctx.beginPath();
  ctx.ellipse(player.x, FLOOR_Y - 2, 28 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawAura(ctx, player, time);

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.scale(direction * k, k);

  // Bacak kafanın arkasında kalır; ayakkabı fizikteki ayak yayını izler.
  const angle = kickAngle(player.kickTimer);
  const pivotX = FOOT_PIVOT_X;
  const pivotY = FOOT_PIVOT_Y;
  const reach = FOOT_REACH;
  const footX = pivotX + Math.sin(angle) * reach;
  const footY = pivotY + Math.cos(angle) * reach;
  ctx.strokeStyle = "#17221f";
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(pivotX, pivotY);
  ctx.lineTo(footX, footY);
  ctx.stroke();
  ctx.lineCap = "butt";

  // Kafa (çarpışma dairesiyle aynı yarıçap).
  ctx.fillStyle = "#f0c49b";
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17221f";
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_RADIUS, Math.PI * 1.08, Math.PI * 1.92);
  ctx.lineTo(0, -6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_RADIUS - 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.ellipse(12, -2, 7.5, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#17221f";
  ctx.beginPath();
  ctx.arc(14.5, -1, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#7a3b2a";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(7, 12, 8, 0.15 * Math.PI, 0.7 * Math.PI);
  ctx.stroke();

  // Ayakkabı kafanın önünde çizilir.
  ctx.save();
  ctx.translate(footX, footY);
  ctx.rotate(Math.PI / 2 - angle);
  if (player.effects?.rocket > 0) {
    const flame = ctx.createRadialGradient(8, 0, 2, 8, 0, 26);
    flame.addColorStop(0, "rgba(255,170,60,0.85)");
    flame.addColorStop(1, "rgba(255,90,40,0)");
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.arc(8, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#f8fafc";
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-4, -6, 20, 12, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  if (player.effects?.freeze > 0) {
    // Buz: kafa mavi bir kabukla kaplanır.
    ctx.fillStyle = "rgba(147,211,255,0.5)";
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_RADIUS + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 2;
    for (let arm = 0; arm < 3; arm += 1) {
      const a = (arm * Math.PI) / 3 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -16, Math.sin(a) * -16);
      ctx.lineTo(Math.cos(a) * 16, Math.sin(a) * 16);
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = "#fff";
  ctx.font = "900 13px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(label, 0, -player.r - 8);
  if (isOwn) {
    const bob = Math.sin(time / 180) * 2;
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.moveTo(0, -player.r - 16 + bob);
    ctx.lineTo(-6, -player.r - 26 + bob);
    ctx.lineTo(6, -player.r - 26 + bob);
    ctx.closePath();
    ctx.fill();
  }
  const effects = activeEffects(player);
  if (effects.length > 0) {
    ctx.font = "15px ui-sans-serif, system-ui, sans-serif";
    effects.forEach((type, index) => {
      ctx.fillText(POWER_UP_STYLE[type].icon, (index - (effects.length - 1) / 2) * 20, -player.r - 34);
    });
  }
  ctx.restore();
}

function drawBall(ctx: CanvasRenderingContext2D, ball: { x: number; y: number; vx?: number; vy?: number }, spin: number) {
  const { x, y } = ball;
  const height = Math.max(0, FLOOR_Y - BALL_RADIUS - y);
  const shadowScale = 1 - Math.min(height / 380, 0.6);
  ctx.save();
  ctx.fillStyle = "rgba(7,25,22,0.26)";
  ctx.beginPath();
  ctx.ellipse(x, FLOOR_Y - 2, 14 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hızlı şutlarda ateş izi: hız arttıkça uzar ve turuncuya döner.
  const speed = Math.hypot(ball.vx ?? 0, ball.vy ?? 0);
  if (speed > 650) {
    const heat = Math.min(1, (speed - 650) / 700);
    for (let ghost = 5; ghost >= 1; ghost -= 1) {
      const back = ghost * 0.011;
      ctx.globalAlpha = (0.32 - ghost * 0.045) * (0.5 + heat * 0.5);
      ctx.fillStyle = heat > 0.45 ? "#ff8a3d" : "#fff7d6";
      ctx.beginPath();
      ctx.arc(x - (ball.vx ?? 0) * back, y - (ball.vy ?? 0) * back, BALL_RADIUS * (1 - ghost * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = "#fffdf4";
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#18302b";
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const angle of [0, 1.25, 2.5, 3.75, 5]) {
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 9, Math.sin(angle) * 9, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = "rgba(24,48,43,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, BALL_RADIUS - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPowerUp(ctx: CanvasRenderingContext2D, orb: HeadBallPowerUp, time: number) {
  const style = POWER_UP_STYLE[orb.type];
  const age = POWER_UP_LIFETIME - orb.ttl;
  const appear = Math.min(1, Math.max(0, age / 0.3));
  const scale = appear < 1 ? 1 + Math.sin(appear * Math.PI) * 0.35 * appear : 1;
  const blink = orb.ttl < 3 && Math.floor(time / 130) % 2 === 0 ? 0.35 : 1;
  const bob = Math.sin(time / 300 + orb.id * 1.7) * 4;
  ctx.save();
  ctx.translate(orb.x, orb.y + bob);
  ctx.globalAlpha = blink * appear;
  ctx.scale(scale * appear, scale * appear);

  const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, POWER_UP_RADIUS + 20);
  glow.addColorStop(0, `${style.color}99`);
  glow.addColorStop(1, `${style.color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, POWER_UP_RADIUS + 20, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `${style.color}cc`;
  ctx.lineWidth = 2;
  ctx.setLineDash([4, 6]);
  ctx.lineDashOffset = time / 30;
  ctx.beginPath();
  ctx.arc(0, 0, POWER_UP_RADIUS + 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const body = ctx.createRadialGradient(-5, -6, 2, 0, 0, POWER_UP_RADIUS);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.35, style.color);
  body.addColorStop(1, "#0f172a");
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, POWER_UP_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.font = "19px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";
  ctx.fillText(style.icon, 0, 1);
  ctx.restore();
}

// Tribün: her taraftar sabit bir renk/boy alır; gol olunca zıplayıp bayrak sallar.
const CROWD_COLORS = ["#fb654e", "#38bdf8", "#fde047", "#f8fafc", "#a78bfa", "#34d399"];
const CROWD_ROWS = [
  { y: 52, scale: 0.8, count: 46 },
  { y: 78, scale: 0.95, count: 40 },
  { y: 102, scale: 1.1, count: 34 },
];

function crowdHash(row: number, index: number): number {
  const value = Math.sin(row * 91.7 + index * 12.9898) * 43758.5453;
  return value - Math.floor(value);
}

function drawCrowd(ctx: CanvasRenderingContext2D, time: number, celebrating: boolean) {
  const stands = ctx.createLinearGradient(0, 0, 0, 120);
  stands.addColorStop(0, "#0e2723");
  stands.addColorStop(1, "#1c4a43");
  ctx.fillStyle = stands;
  ctx.fillRect(0, 0, FIELD_WIDTH, 120);
  CROWD_ROWS.forEach((row, rowIndex) => {
    for (let index = 0; index < row.count; index += 1) {
      const seed = crowdHash(rowIndex, index);
      const x = ((index + 0.5) / row.count) * FIELD_WIDTH + (seed - 0.5) * 8;
      const energy = celebrating ? 1 : 0.18;
      const hop = Math.abs(Math.sin(time / (celebrating ? 140 : 520) + seed * 20)) * (celebrating ? 9 : 2.2) * energy * row.scale;
      const r = 6.2 * row.scale;
      const y = row.y - hop;
      ctx.fillStyle = CROWD_COLORS[Math.floor(seed * CROWD_COLORS.length)];
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.roundRect(x - r * 1.15, y + r * 0.7, r * 2.3, r * 2.6, r * 0.8);
      ctx.fill();
      ctx.fillStyle = seed > 0.5 ? "#e8b98f" : "#c58c63";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (celebrating && seed > 0.45) {
        ctx.strokeStyle = CROWD_COLORS[Math.floor(seed * 7) % CROWD_COLORS.length];
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x + r, y + r);
        ctx.lineTo(x + r * 1.6 + Math.sin(time / 90 + seed * 9) * 3, y - r * 1.9);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  });
  // Reklam panosu
  ctx.fillStyle = "#0b1f1c";
  ctx.fillRect(0, 108, FIELD_WIDTH, 12);
  ctx.fillStyle = "rgba(255,255,255,0.55)";
  ctx.font = "800 8px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  for (let board = 0; board < 6; board += 1) {
    ctx.fillText("ETE • FOODY OFFICE", 75 + board * 150, 117);
  }
}

function drawShield(ctx: CanvasRenderingContext2D, owner: number, remaining: number, time: number, top: number) {
  const x = shieldX(owner);
  const blink = remaining < 2 && Math.floor(time / 120) % 2 === 0 ? 0.35 : 1;
  const pulse = 0.75 + 0.25 * Math.sin(time / 140);
  ctx.save();
  ctx.globalAlpha = blink;
  const glow = ctx.createLinearGradient(x - 18, 0, x + 18, 0);
  glow.addColorStop(0, "rgba(125,211,252,0)");
  glow.addColorStop(0.5, `rgba(186,230,253,${0.55 * pulse})`);
  glow.addColorStop(1, "rgba(125,211,252,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(x - 18, top - 10, 36, FLOOR_Y - top + 10);
  ctx.fillStyle = "rgba(240,249,255,0.92)";
  ctx.beginPath();
  ctx.roundRect(x - 4, top - 8, 8, FLOOR_Y - top + 8, 4);
  ctx.fill();
  // Akan enerji çizgileri
  ctx.strokeStyle = "rgba(56,189,248,0.9)";
  ctx.lineWidth = 2;
  for (let band = 0; band < 4; band += 1) {
    const y = top - 6 + (((time / 6 + band * 24) % (FLOOR_Y - top + 6)));
    ctx.beginPath();
    ctx.moveTo(x - 6, y);
    ctx.lineTo(x + 6, y - 6);
    ctx.stroke();
  }
  ctx.restore();
}

/** Servis bekleyişi: top yukarıda parlar, gideceği yön okla gösterilir. */
function drawServeHint(ctx: CanvasRenderingContext2D, state: HeadBallState, time: number) {
  const serve = state.serve;
  if (!serve) return;
  const { x } = state.ball;
  const y = SERVE_Y;
  const pulse = 0.5 + 0.5 * Math.sin(time / 120);
  ctx.save();
  const beam = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  beam.addColorStop(0, "rgba(255,255,255,0.16)");
  beam.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - 14, 0);
  ctx.lineTo(x + 14, 0);
  ctx.lineTo(x + 70, FLOOR_Y);
  ctx.lineTo(x - 70, FLOOR_Y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = `rgba(253,224,71,${0.5 + pulse * 0.5})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, BALL_RADIUS + 6 + pulse * 4, 0, Math.PI * 2);
  ctx.stroke();
  if (serve.toward !== null) {
    const direction = serve.toward === 0 ? -1 : 1;
    ctx.strokeStyle = "#fde047";
    ctx.fillStyle = "#fde047";
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -time / 25;
    ctx.beginPath();
    ctx.moveTo(x + direction * 28, y + 4);
    ctx.quadraticCurveTo(x + direction * 120, y - 10, x + direction * 170, y + 70);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.save();
    ctx.translate(x + direction * 170, y + 70);
    ctx.rotate(direction > 0 ? Math.PI * 0.35 : Math.PI * 0.65);
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(-6, -8);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawFx(ctx: CanvasRenderingContext2D, fx: FxItem[], time: number) {
  for (const item of fx) {
    const age = time - item.born;
    if (item.kind === "ring") {
      const t = age / RING_MS;
      if (t < 0 || t > 1) continue;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 5 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(item.x, item.y, 8 + t * item.size, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else {
      const t = age / TEXT_MS;
      if (t < 0 || t > 1) continue;
      const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : 1.1 - Math.min(0.1, (t - 0.15) * 0.3);
      ctx.save();
      ctx.globalAlpha = t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      // Kenarda çıkan yazılar ekrandan taşmasın.
      ctx.translate(Math.min(FIELD_WIDTH - 70, Math.max(70, item.x)), Math.max(40, item.y - t * 42));
      ctx.scale(pop, pop);
      ctx.font = `900 ${item.size}px ui-sans-serif, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 5;
      ctx.strokeStyle = "rgba(7,25,22,0.8)";
      ctx.lineJoin = "round";
      ctx.strokeText(item.text ?? "", 0, 0);
      ctx.fillStyle = item.color;
      ctx.fillText(item.text ?? "", 0, 0);
      ctx.restore();
    }
  }
}

const FALLBACK_PLAYERS = createHeadBallState(1).players;

export function drawField(canvas: HTMLCanvasElement, state: HeadBallState | null, view: FieldView) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== FIELD_WIDTH * ratio || canvas.height !== FIELD_HEIGHT * ratio) {
    canvas.width = FIELD_WIDTH * ratio;
    canvas.height = FIELD_HEIGHT * ratio;
  }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const turf = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  turf.addColorStop(0, "#187b59");
  turf.addColorStop(1, "#0f6048");
  ctx.fillStyle = "#173b36";
  ctx.fillRect(0, 0, FIELD_WIDTH, FIELD_HEIGHT);
  drawCrowd(ctx, view.time, view.celebrating);
  ctx.fillStyle = turf;
  ctx.fillRect(0, 120, FIELD_WIDTH, FLOOR_Y - 120);
  for (let stripe = 0; stripe < 9; stripe += 1) {
    ctx.fillStyle = stripe % 2 ? "rgba(255,255,255,0.025)" : "rgba(0,0,0,0.025)";
    ctx.fillRect(stripe * 100, 120, 100, FLOOR_Y - 120);
  }
  ctx.strokeStyle = "rgba(255,255,255,0.72)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(FIELD_WIDTH / 2, 120);
  ctx.lineTo(FIELD_WIDTH / 2, FLOOR_Y);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(FIELD_WIDTH / 2, FLOOR_Y - 2, 55, Math.PI, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#d6f3d6";
  ctx.fillRect(0, FLOOR_Y, FIELD_WIDTH, FIELD_HEIGHT - FLOOR_Y);
  ctx.fillStyle = "#f7faf4";
  ctx.fillRect(0, FLOOR_Y - 4, FIELD_WIDTH, 4);
  const goalTops = state?.goalTops ?? [GOAL_TOP, GOAL_TOP];
  const fieldPlayers = state?.players ?? FALLBACK_PLAYERS;
  drawGoal(ctx, 1, goalTops[0], fieldPlayers[0].effects.bigGoal > 0 || goalTops[0] < GOAL_TOP - 0.5, view.time);
  drawGoal(ctx, -1, goalTops[1], fieldPlayers[1].effects.bigGoal > 0 || goalTops[1] < GOAL_TOP - 0.5, view.time);

  const [left, right] = state?.players ?? FALLBACK_PLAYERS;
  [left, right].forEach((player, owner) => {
    if (player.effects.shield > 0) drawShield(ctx, owner, player.effects.shield, view.time, goalTops[owner]);
  });
  if (state) drawServeHint(ctx, state, view.time);
  for (const orb of state?.powerUps ?? []) drawPowerUp(ctx, orb, view.time);
  drawPlayer(ctx, left, 1, "#fb654e", "1", view.ownIndex === 0, view.time);
  drawPlayer(ctx, right, -1, "#38bdf8", "2", view.ownIndex === 1, view.time);
  drawBall(ctx, state?.ball ?? { x: FIELD_WIDTH / 2, y: FLOOR_Y - BALL_RADIUS }, view.ballSpin);
  drawFx(ctx, view.fx, view.time);
}
