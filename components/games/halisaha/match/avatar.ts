/**
 * Oyuncu avatarı çizimleri (canvas 2D): forma diski, şapkalar ve yüz aksesuarları.
 *
 * Aynı fonksiyonlar hem Phaser dokularını (textures.ts) hem de menüdeki önizlemeleri
 * (Dolap, lobi kartları) üretir; böylece oyunda ne görünüyorsa menüde de o görünür.
 * Bakış açısı: yukarıdan-önden, disk oyuncunun kafası gibi düşünülür (şapka üstte, yüz ortada).
 */
import { TEAM_COLORS } from "../../../../src/realtime/halisaha/config";
import type { FaceId, HatId } from "../../../../src/realtime/halisaha/cosmetics";

export interface AvatarColors {
  main: number;
  light: number;
  dark: number;
}

export const NEUTRAL_COLORS: AvatarColors = { main: 0x64748b, light: 0xcbd5e1, dark: 0x1e293b };

export function teamColors(team: "red" | "blue" | "spectator"): AvatarColors {
  return team === "spectator" ? NEUTRAL_COLORS : TEAM_COLORS[team];
}

function hex(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

/** Forma diski: renkli gövde, forma şeridi, kenar ve parlama. (c, c) merkez, R yarıçap (piksel). */
export function drawBody(ctx: CanvasRenderingContext2D, c: number, R: number, colors: AvatarColors): void {
  const body = ctx.createRadialGradient(c - R * 0.35, c - R * 0.4, R * 0.1, c, c, R);
  body.addColorStop(0, hex(colors.light));
  body.addColorStop(0.55, hex(colors.main));
  body.addColorStop(1, hex(colors.dark));
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  ctx.fillRect(c - R * 0.18, c - R, R * 0.36, R * 2);
  ctx.restore();
  ctx.lineWidth = R * 0.107;
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.beginPath();
  ctx.arc(c, c, R - R * 0.053, 0, Math.PI * 2);
  ctx.stroke();
  const gloss = ctx.createRadialGradient(c - R * 0.4, c - R * 0.45, 0, c - R * 0.4, c - R * 0.45, R * 0.55);
  gloss.addColorStop(0, "rgba(255,255,255,0.55)");
  gloss.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gloss;
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.fill();
}

function outline(ctx: CanvasRenderingContext2D, R: number, alpha = 0.55): void {
  ctx.lineWidth = Math.max(1, R * 0.07);
  ctx.strokeStyle = `rgba(0,0,0,${alpha})`;
  ctx.stroke();
}

function vertical(ctx: CanvasRenderingContext2D, y0: number, y1: number, stops: string[]): CanvasGradient {
  const gradient = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach((stop, index) => gradient.addColorStop(index / Math.max(1, stops.length - 1), stop));
  return gradient;
}

/** Şapka: diskin üst kısmına oturur, yukarı taşabilir. */
export function drawHat(ctx: CanvasRenderingContext2D, id: HatId, c: number, R: number): void {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  switch (id) {
    case "tac": {
      const base = c - R * 0.45;
      const top = c - R * 1.35;
      ctx.beginPath();
      ctx.moveTo(c - R * 0.78, base);
      ctx.lineTo(c - R * 0.86, top + R * 0.25);
      ctx.lineTo(c - R * 0.45, base - R * 0.42);
      ctx.lineTo(c, top);
      ctx.lineTo(c + R * 0.45, base - R * 0.42);
      ctx.lineTo(c + R * 0.86, top + R * 0.25);
      ctx.lineTo(c + R * 0.78, base);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, top, base, ["#fff3b0", "#ffd43b", "#e09f00"]);
      ctx.fill();
      outline(ctx, R, 0.5);
      for (const [x, y, color] of [[c, base - R * 0.2, "#e11d48"], [c - R * 0.48, base - R * 0.15, "#3b82f6"], [c + R * 0.48, base - R * 0.15, "#22c55e"]] as const) {
        ctx.beginPath();
        ctx.arc(x, y, R * 0.11, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      }
      for (const x of [c - R * 0.86, c, c + R * 0.86]) {
        ctx.beginPath();
        ctx.arc(x, x === c ? top : top + R * 0.25, R * 0.09, 0, Math.PI * 2);
        ctx.fillStyle = "#fff8d6";
        ctx.fill();
      }
      break;
    }
    case "kep": {
      // Kubbe (diskin üst yarısı) + öne bakan siperlik
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, R * 1.02, 0, Math.PI * 2);
      ctx.clip();
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.15, R * 1.05, R * 0.95, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(c + R * 1.05, c - R * 0.1);
      ctx.lineTo(c - R * 1.05, c - R * 0.1);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R, c, ["#3b4b6b", "#1e293b"]);
      ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.1, R * 0.98, R * 0.36, 0, 0, Math.PI);
      ctx.fillStyle = "#0f172a";
      ctx.fill();
      outline(ctx, R, 0.4);
      ctx.beginPath();
      ctx.arc(c, c - R * 0.98, R * 0.1, 0, Math.PI * 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      ctx.fillStyle = "#facc15";
      ctx.font = `900 ${R * 0.42}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("H", c, c - R * 0.5);
      break;
    }
    case "kovboy": {
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.5, R * 1.45, R * 0.55, 0, 0, Math.PI * 2);
      ctx.fillStyle = vertical(ctx, c - R, c, ["#b7793f", "#7c4a1e"]);
      ctx.fill();
      outline(ctx, R, 0.45);
      ctx.beginPath();
      ctx.moveTo(c - R * 0.62, c - R * 0.55);
      ctx.bezierCurveTo(c - R * 0.7, c - R * 1.45, c - R * 0.15, c - R * 1.2, c, c - R * 1.32);
      ctx.bezierCurveTo(c + R * 0.15, c - R * 1.2, c + R * 0.7, c - R * 1.45, c + R * 0.62, c - R * 0.55);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.4, c - R * 0.5, ["#c98b4e", "#8a5526"]);
      ctx.fill();
      outline(ctx, R, 0.45);
      ctx.fillStyle = "#3b2210";
      ctx.fillRect(c - R * 0.64, c - R * 0.78, R * 1.28, R * 0.18);
      break;
    }
    case "parti": {
      const tipX = c + R * 0.15;
      const tipY = c - R * 1.75;
      ctx.beginPath();
      ctx.moveTo(c - R * 0.55, c - R * 0.62);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(c + R * 0.6, c - R * 0.55);
      ctx.closePath();
      ctx.save();
      ctx.clip();
      const stripes = ["#ec4899", "#facc15", "#22d3ee", "#a855f7"];
      for (let index = 0; index < 8; index += 1) {
        ctx.fillStyle = stripes[index % stripes.length];
        ctx.beginPath();
        const y = tipY + (index / 8) * (R * 1.25);
        ctx.moveTo(c - R, y + R * 0.3);
        ctx.lineTo(c + R, y - R * 0.05);
        ctx.lineTo(c + R, y + R * 0.12);
        ctx.lineTo(c - R, y + R * 0.47);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(c - R * 0.55, c - R * 0.62);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(c + R * 0.6, c - R * 0.55);
      outline(ctx, R, 0.45);
      ctx.beginPath();
      ctx.arc(tipX, tipY, R * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = "#fde047";
      ctx.fill();
      outline(ctx, R, 0.35);
      break;
    }
    case "noel": {
      ctx.beginPath();
      ctx.moveTo(c - R * 0.8, c - R * 0.55);
      ctx.quadraticCurveTo(c - R * 0.3, c - R * 1.75, c + R * 0.75, c - R * 1.2);
      ctx.quadraticCurveTo(c + R * 0.4, c - R * 0.95, c + R * 0.8, c - R * 0.55);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.6, c - R * 0.5, ["#f87171", "#b91c1c"]);
      ctx.fill();
      outline(ctx, R, 0.4);
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.55, R * 0.92, R * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      outline(ctx, R, 0.25);
      ctx.beginPath();
      ctx.arc(c + R * 0.8, c - R * 1.18, R * 0.24, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      outline(ctx, R, 0.25);
      break;
    }
    case "viking": {
      // Boynuzlar
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.7, c - R * 0.55);
        ctx.quadraticCurveTo(c + side * R * 1.45, c - R * 0.7, c + side * R * 1.3, c - R * 1.5);
        ctx.quadraticCurveTo(c + side * R * 1.15, c - R * 0.95, c + side * R * 0.62, c - R * 0.85);
        ctx.closePath();
        ctx.fillStyle = vertical(ctx, c - R * 1.5, c - R * 0.5, ["#fffbeb", "#e7d9b0"]);
        ctx.fill();
        outline(ctx, R, 0.45);
      }
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.45, R * 0.85, R * 0.72, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.2, c - R * 0.4, ["#e2e8f0", "#7b8794"]);
      ctx.fill();
      outline(ctx, R, 0.5);
      ctx.fillStyle = "#57534e";
      ctx.fillRect(c - R * 0.86, c - R * 0.55, R * 1.72, R * 0.16);
      ctx.fillRect(c - R * 0.07, c - R * 1.15, R * 0.14, R * 0.62);
      break;
    }
    case "afro": {
      ctx.fillStyle = "#2b1a12";
      const puffs: Array<[number, number, number]> = [
        [-0.85, -0.35, 0.42], [0.85, -0.35, 0.42], [-0.65, -0.85, 0.46], [0.65, -0.85, 0.46],
        [0, -1.05, 0.55], [-0.3, -0.8, 0.45], [0.3, -0.8, 0.45], [-1.0, 0.1, 0.3], [1.0, 0.1, 0.3],
      ];
      for (const [x, y, r] of puffs) {
        ctx.beginPath();
        ctx.arc(c + x * R, c + y * R, r * R, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      for (const [x, y] of [[-0.5, -1.0], [0.2, -1.2], [0.7, -0.7]]) {
        ctx.beginPath();
        ctx.arc(c + x * R, c + y * R, R * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      // Tarak
      ctx.fillStyle = "#f472b6";
      ctx.fillRect(c + R * 0.55, c - R * 1.45, R * 0.12, R * 0.5);
      break;
    }
    case "asci": {
      ctx.fillStyle = "#ffffff";
      for (const [x, y, r] of [[-0.45, -1.15, 0.42], [0.45, -1.15, 0.42], [0, -1.35, 0.48]] as const) {
        ctx.beginPath();
        ctx.arc(c + x * R, c + y * R, r * R, 0, Math.PI * 2);
        ctx.fill();
        outline(ctx, R, 0.18);
      }
      ctx.beginPath();
      ctx.rect(c - R * 0.72, c - R * 1.05, R * 1.44, R * 0.55);
      ctx.fillStyle = vertical(ctx, c - R * 1.05, c - R * 0.5, ["#ffffff", "#e2e8f0"]);
      ctx.fill();
      outline(ctx, R, 0.3);
      break;
    }
    case "hale": {
      ctx.shadowColor = "rgba(255, 230, 120, 0.95)";
      ctx.shadowBlur = R * 0.5;
      ctx.lineWidth = R * 0.2;
      ctx.strokeStyle = "#ffe066";
      ctx.beginPath();
      ctx.ellipse(c, c - R * 1.3, R * 0.75, R * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = R * 0.06;
      ctx.strokeStyle = "#fff9db";
      ctx.stroke();
      break;
    }
    case "none":
    default:
      break;
  }
  ctx.restore();
}

/** Yüz aksesuarı: diskin ortasına (göz hizasına) çizilir. */
export function drawFace(ctx: CanvasRenderingContext2D, id: FaceId, c: number, R: number): void {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const eyeY = c - R * 0.05;
  switch (id) {
    case "gunes": {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(c + side * R * 0.4, eyeY, R * 0.34, R * 0.25, 0, 0, Math.PI * 2);
        ctx.fillStyle = vertical(ctx, eyeY - R * 0.25, eyeY + R * 0.25, ["#1f2937", "#020617"]);
        ctx.fill();
        ctx.lineWidth = R * 0.08;
        ctx.strokeStyle = "#0b0f19";
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(c + side * R * 0.4 - R * 0.1, eyeY - R * 0.08, R * 0.1, R * 0.05, -0.4, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.fill();
      }
      ctx.lineWidth = R * 0.09;
      ctx.strokeStyle = "#0b0f19";
      ctx.beginPath();
      ctx.moveTo(c - R * 0.08, eyeY - R * 0.05);
      ctx.lineTo(c + R * 0.08, eyeY - R * 0.05);
      ctx.stroke();
      break;
    }
    case "biyik": {
      const y = c + R * 0.32;
      ctx.fillStyle = "#2b1a12";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c, y);
        ctx.bezierCurveTo(c + side * R * 0.25, y - R * 0.22, c + side * R * 0.6, y - R * 0.12, c + side * R * 0.72, y - R * 0.3);
        ctx.bezierCurveTo(c + side * R * 0.75, y + R * 0.05, c + side * R * 0.35, y + R * 0.18, c, y + R * 0.06);
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(c, c + R * 0.12, R * 0.13, 0, Math.PI * 2);
      ctx.fillStyle = "#f4a3a3";
      ctx.fill();
      break;
    }
    case "palyaco": {
      ctx.beginPath();
      ctx.arc(c, c + R * 0.1, R * 0.3, 0, Math.PI * 2);
      const nose = ctx.createRadialGradient(c - R * 0.1, c, R * 0.03, c, c + R * 0.1, R * 0.3);
      nose.addColorStop(0, "#fecaca");
      nose.addColorStop(0.35, "#ef4444");
      nose.addColorStop(1, "#991b1b");
      ctx.fillStyle = nose;
      ctx.fill();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * R * 0.5, c - R * 0.22, R * 0.13, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(c + side * R * 0.5, c - R * 0.2, R * 0.06, 0, Math.PI * 2);
        ctx.fillStyle = "#111827";
        ctx.fill();
      }
      break;
    }
    case "korsan": {
      ctx.lineWidth = R * 0.08;
      ctx.strokeStyle = "#0b0f19";
      ctx.beginPath();
      ctx.moveTo(c - R * 0.95, c - R * 0.5);
      ctx.lineTo(c + R * 0.9, c + R * 0.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(c + R * 0.38, eyeY, R * 0.3, R * 0.26, 0.35, 0, Math.PI * 2);
      ctx.fillStyle = "#0b0f19";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(c - R * 0.4, eyeY, R * 0.12, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(c - R * 0.38, eyeY + R * 0.02, R * 0.06, 0, Math.PI * 2);
      ctx.fillStyle = "#111827";
      ctx.fill();
      break;
    }
    case "maske": {
      ctx.beginPath();
      ctx.moveTo(c - R * 0.95, eyeY - R * 0.1);
      ctx.quadraticCurveTo(c, eyeY - R * 0.45, c + R * 0.95, eyeY - R * 0.1);
      ctx.quadraticCurveTo(c + R * 0.8, eyeY + R * 0.35, c + R * 0.1, eyeY + R * 0.2);
      ctx.lineTo(c, eyeY + R * 0.08);
      ctx.lineTo(c - R * 0.1, eyeY + R * 0.2);
      ctx.quadraticCurveTo(c - R * 0.8, eyeY + R * 0.35, c - R * 0.95, eyeY - R * 0.1);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, eyeY - R * 0.4, eyeY + R * 0.3, ["#1f2937", "#0b0f19"]);
      ctx.fill();
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(c + side * R * 0.42, eyeY, R * 0.17, R * 0.1, side * 0.25, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }
      break;
    }
    case "inek": {
      ctx.lineWidth = R * 0.1;
      ctx.strokeStyle = "#111827";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * R * 0.4, eyeY, R * 0.3, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(255,255,255,0.85)";
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(c + side * R * 0.36, eyeY + R * 0.04, R * 0.1, 0, Math.PI * 2);
        ctx.fillStyle = "#111827";
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(c - R * 0.1, eyeY);
      ctx.lineTo(c + R * 0.1, eyeY);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(c - R * 0.06, eyeY - R * 0.1, R * 0.12, R * 0.08);
      break;
    }
    case "none":
    default:
      break;
  }
  ctx.restore();
}

/** Kostüm dokusu yarı boyutu (yarıçap katı): şapkalar diskin dışına taşar. */
export const COSTUME_EXTENT = 1.9;

export interface AvatarOptions {
  colors: AvatarColors;
  hat: HatId;
  face: FaceId;
  /** Yüz aksesuarı yoksa ortada gösterilecek baş harfler. */
  initials?: string;
}

/**
 * Menü önizlemesi: verilen tuvale avatarı sığdırarak çizer (cihaz piksel oranını dikkate alır).
 * Tuvalin CSS boyutu `cssSize` pikseldir.
 */
export function paintAvatar(canvas: HTMLCanvasElement, cssSize: number, options: AvatarOptions): void {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const size = Math.round(cssSize * dpr);
  if (canvas.width !== size) canvas.width = size;
  if (canvas.height !== size) canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  const c = size / 2;
  const R = size / (COSTUME_EXTENT * 2);
  const centerY = c + R * 0.35; // şapka için üstte yer bırak
  ctx.save();
  ctx.translate(0, centerY - c);
  drawBody(ctx, c, R, options.colors);
  if (options.face === "none" && options.initials) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = R * 0.12;
    ctx.font = `900 ${R * 0.72}px 'Segoe UI', system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.strokeText(options.initials, c, c + R * 0.04);
    ctx.fillText(options.initials, c, c + R * 0.04);
  }
  drawFace(ctx, options.face, c, R);
  drawHat(ctx, options.hat, c, R);
  ctx.restore();
}
