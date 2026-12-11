/**
 * Oyuncu avatarı çizimleri (canvas 2D): forma diski, şapkalar, yüz ifadeleri ve aksesuarları.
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
    case "sihirbaz": {
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.55, R * 1.2, R * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#312e81";
      ctx.fill();
      outline(ctx, R, 0.45);
      ctx.beginPath();
      ctx.moveTo(c - R * 0.62, c - R * 0.6);
      ctx.quadraticCurveTo(c - R * 0.1, c - R * 1.4, c + R * 0.35, c - R * 1.95);
      ctx.quadraticCurveTo(c + R * 0.25, c - R * 1.2, c + R * 0.62, c - R * 0.6);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.95, c - R * 0.6, ["#6d28d9", "#3730a3"]);
      ctx.fill();
      outline(ctx, R, 0.45);
      ctx.fillStyle = "#fde047";
      for (const [x, y, r] of [[-0.15, -1.05, 0.12], [0.2, -1.4, 0.09], [0.05, -0.78, 0.07]] as const) star(ctx, c + x * R, c + y * R, r * R);
      break;
    }
    case "korsansapka": {
      ctx.beginPath();
      ctx.moveTo(c - R * 1.3, c - R * 0.55);
      ctx.quadraticCurveTo(c - R * 0.9, c - R * 1.5, c, c - R * 1.25);
      ctx.quadraticCurveTo(c + R * 0.9, c - R * 1.5, c + R * 1.3, c - R * 0.55);
      ctx.quadraticCurveTo(c, c - R * 0.85, c - R * 1.3, c - R * 0.55);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.45, c - R * 0.55, ["#27272a", "#09090b"]);
      ctx.fill();
      outline(ctx, R, 0.6);
      ctx.lineWidth = R * 0.07;
      ctx.strokeStyle = "#eab308";
      ctx.beginPath();
      ctx.moveTo(c - R * 1.15, c - R * 0.62);
      ctx.quadraticCurveTo(c, c - R * 0.92, c + R * 1.15, c - R * 0.62);
      ctx.stroke();
      // Kurukafa
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(c, c - R * 1.08, R * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(c - R * 0.1, c - R * 0.98, R * 0.2, R * 0.1);
      ctx.fillStyle = "#09090b";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * R * 0.07, c - R * 1.1, R * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = R * 0.06;
      ctx.strokeStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(c - R * 0.3, c - R * 0.82);
      ctx.lineTo(c + R * 0.3, c - R * 1.32);
      ctx.moveTo(c + R * 0.3, c - R * 0.82);
      ctx.lineTo(c - R * 0.3, c - R * 1.32);
      ctx.stroke();
      break;
    }
    case "bere": {
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.45, R * 0.95, R * 0.95, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.4, c - R * 0.45, ["#f87171", "#dc2626"]);
      ctx.fill();
      outline(ctx, R, 0.4);
      ctx.strokeStyle = "rgba(255,255,255,0.35)";
      ctx.lineWidth = R * 0.06;
      for (const x of [-0.5, -0.17, 0.17, 0.5]) {
        ctx.beginPath();
        ctx.moveTo(c + x * R, c - R * 0.5);
        ctx.quadraticCurveTo(c + x * R * 0.6, c - R * 1.1, c + x * R * 0.2, c - R * 1.35);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.roundRect(c - R * 1.0, c - R * 0.62, R * 2.0, R * 0.3, R * 0.12);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
      outline(ctx, R, 0.3);
      ctx.beginPath();
      ctx.arc(c, c - R * 1.48, R * 0.26, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      outline(ctx, R, 0.25);
      break;
    }
    case "fes": {
      ctx.beginPath();
      ctx.moveTo(c - R * 0.58, c - R * 0.5);
      ctx.lineTo(c - R * 0.45, c - R * 1.35);
      ctx.quadraticCurveTo(c, c - R * 1.48, c + R * 0.45, c - R * 1.35);
      ctx.lineTo(c + R * 0.58, c - R * 0.5);
      ctx.quadraticCurveTo(c, c - R * 0.38, c - R * 0.58, c - R * 0.5);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.45, c - R * 0.45, ["#ef4444", "#991b1b"]);
      ctx.fill();
      outline(ctx, R, 0.45);
      // Püskül
      ctx.lineWidth = R * 0.07;
      ctx.strokeStyle = "#0f0f0f";
      ctx.beginPath();
      ctx.moveTo(c, c - R * 1.42);
      ctx.quadraticCurveTo(c + R * 0.55, c - R * 1.45, c + R * 0.62, c - R * 0.95);
      ctx.stroke();
      ctx.fillStyle = "#0f0f0f";
      ctx.beginPath();
      ctx.ellipse(c + R * 0.63, c - R * 0.85, R * 0.08, R * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "kask": {
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.42, R * 1.18, R * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#d97706";
      ctx.fill();
      outline(ctx, R, 0.4);
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.48, R * 0.92, R * 0.88, 0, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.35, c - R * 0.45, ["#fde047", "#f59e0b"]);
      ctx.fill();
      outline(ctx, R, 0.45);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(c - R * 0.09, c - R * 1.33, R * 0.18, R * 0.85);
      ctx.beginPath();
      ctx.ellipse(c - R * 0.4, c - R * 1.0, R * 0.16, R * 0.08, -0.6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      ctx.fill();
      break;
    }
    case "tavsan": {
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(c + side * R * 0.42, c - R * 1.1);
        ctx.rotate(side * 0.22);
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 0.26, R * 0.72, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#f8fafc";
        ctx.fill();
        outline(ctx, R, 0.35);
        ctx.beginPath();
        ctx.ellipse(0, R * 0.05, R * 0.13, R * 0.52, 0, 0, Math.PI * 2);
        ctx.fillStyle = "#f9a8d4";
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      ctx.roundRect(c - R * 0.8, c - R * 0.7, R * 1.6, R * 0.2, R * 0.1);
      ctx.fillStyle = "#f472b6";
      ctx.fill();
      break;
    }
    case "kedi": {
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.25, c - R * 0.78);
        ctx.lineTo(c + side * R * 0.72, c - R * 1.45);
        ctx.lineTo(c + side * R * 0.9, c - R * 0.55);
        ctx.closePath();
        ctx.fillStyle = "#1f2937";
        ctx.fill();
        outline(ctx, R, 0.4);
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.42, c - R * 0.78);
        ctx.lineTo(c + side * R * 0.7, c - R * 1.2);
        ctx.lineTo(c + side * R * 0.8, c - R * 0.7);
        ctx.closePath();
        ctx.fillStyle = "#f9a8d4";
        ctx.fill();
      }
      ctx.lineWidth = R * 0.14;
      ctx.strokeStyle = "#1f2937";
      ctx.beginPath();
      ctx.arc(c, c + R * 0.1, R * 0.98, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      break;
    }
    case "unicorn": {
      ctx.beginPath();
      ctx.moveTo(c - R * 0.22, c - R * 0.72);
      ctx.lineTo(c + R * 0.05, c - R * 1.95);
      ctx.lineTo(c + R * 0.24, c - R * 0.72);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c - R * 1.95, c - R * 0.7, ["#fef9c3", "#fde68a", "#f9a8d4"]);
      ctx.fill();
      outline(ctx, R, 0.4);
      ctx.lineWidth = R * 0.05;
      ctx.strokeStyle = "rgba(190, 120, 50, 0.6)";
      for (const t of [0.3, 0.55, 0.78]) {
        const y = c - R * 0.72 - t * R * 1.2;
        const half = R * 0.23 * (1 - t);
        ctx.beginPath();
        ctx.moveTo(c - half + R * 0.03 * t, y + R * 0.08);
        ctx.lineTo(c + half + R * 0.03 * t, y - R * 0.05);
        ctx.stroke();
      }
      // Gökkuşağı yelesi
      const mane = ["#f87171", "#fbbf24", "#4ade80", "#60a5fa", "#c084fc"];
      mane.forEach((color, index) => {
        ctx.beginPath();
        ctx.arc(c - R * 0.55 + index * R * 0.06, c - R * 0.5 - index * R * 0.12, R * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
      break;
    }
    case "cicek": {
      const petals = ["#f472b6", "#facc15", "#a78bfa", "#fb7185", "#38bdf8"];
      for (let index = 0; index < 7; index += 1) {
        const angle = Math.PI * (1.08 + (index / 6) * 0.84);
        const x = c + Math.cos(angle) * R * 0.9;
        const y = c - R * 0.05 + Math.sin(angle) * R * 0.95;
        ctx.fillStyle = petals[index % petals.length];
        for (let petal = 0; petal < 5; petal += 1) {
          const pa = (petal / 5) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(pa) * R * 0.11, y + Math.sin(pa) * R * 0.11, R * 0.1, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(x, y, R * 0.08, 0, Math.PI * 2);
        ctx.fillStyle = "#fef08a";
        ctx.fill();
      }
      ctx.strokeStyle = "#4d7c0f";
      ctx.lineWidth = R * 0.05;
      ctx.beginPath();
      ctx.arc(c, c - R * 0.05, R * 0.95, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      break;
    }
    case "pervane": {
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, R * 1.02, 0, Math.PI * 2);
      ctx.clip();
      const segments = ["#ef4444", "#facc15", "#3b82f6", "#22c55e"];
      segments.forEach((color, index) => {
        ctx.beginPath();
        ctx.moveTo(c, c - R * 0.2);
        ctx.arc(c, c - R * 0.2, R * 1.05, Math.PI + (index * Math.PI) / 4, Math.PI + ((index + 1) * Math.PI) / 4);
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
      });
      ctx.restore();
      ctx.beginPath();
      ctx.arc(c, c - R * 0.2, R * 1.03, Math.PI, Math.PI * 2);
      outline(ctx, R, 0.35);
      ctx.fillStyle = "#475569";
      ctx.fillRect(c - R * 0.04, c - R * 1.55, R * 0.08, R * 0.35);
      ctx.save();
      ctx.translate(c, c - R * 1.55);
      ctx.rotate(0.25);
      ctx.beginPath();
      ctx.ellipse(-R * 0.42, 0, R * 0.42, R * 0.1, 0, 0, Math.PI * 2);
      ctx.ellipse(R * 0.42, 0, R * 0.42, R * 0.1, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#e11d48";
      ctx.fill();
      outline(ctx, R, 0.35);
      ctx.restore();
      break;
    }
    case "silindir": {
      ctx.beginPath();
      ctx.ellipse(c, c - R * 0.55, R * 1.05, R * 0.24, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#18181b";
      ctx.fill();
      outline(ctx, R, 0.5);
      ctx.beginPath();
      ctx.rect(c - R * 0.6, c - R * 1.7, R * 1.2, R * 1.12);
      ctx.fillStyle = vertical(ctx, c - R * 1.7, c - R * 0.58, ["#3f3f46", "#09090b"]);
      ctx.fill();
      outline(ctx, R, 0.5);
      ctx.beginPath();
      ctx.ellipse(c, c - R * 1.7, R * 0.6, R * 0.14, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#27272a";
      ctx.fill();
      ctx.fillStyle = "#b91c1c";
      ctx.fillRect(c - R * 0.6, c - R * 0.88, R * 1.2, R * 0.2);
      break;
    }
    case "ninja": {
      ctx.save();
      ctx.beginPath();
      ctx.arc(c, c, R * 1.01, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = "#111827";
      ctx.fillRect(c - R * 1.1, c - R * 0.62, R * 2.2, R * 0.34);
      ctx.restore();
      ctx.fillStyle = "#cbd5e1";
      ctx.beginPath();
      ctx.roundRect(c - R * 0.22, c - R * 0.6, R * 0.44, R * 0.3, R * 0.05);
      ctx.fill();
      ctx.fillStyle = "#b91c1c";
      ctx.beginPath();
      ctx.arc(c, c - R * 0.45, R * 0.07, 0, Math.PI * 2);
      ctx.fill();
      // Uçuşan bant uçları
      ctx.fillStyle = "#111827";
      for (const [dy, len] of [[0, 1], [0.16, 0.8]] as const) {
        ctx.beginPath();
        ctx.moveTo(c + R * 0.95, c - R * 0.55 + dy * R);
        ctx.quadraticCurveTo(c + R * (1.25 + 0.2 * len), c - R * (0.8 - dy), c + R * (1.2 + 0.5 * len), c - R * (0.35 - dy));
        ctx.lineTo(c + R * 0.95, c - R * 0.4 + dy * R);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case "none":
    default:
      break;
  }
  ctx.restore();
}

/** Beş köşeli yıldız. */
function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let index = 0; index < 10; index += 1) {
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    const radius = index % 2 === 0 ? r : r * 0.45;
    if (index === 0) ctx.moveTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
    else ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.35);
  ctx.bezierCurveTo(x - size * 1.1, y - size * 0.35, x - size * 0.45, y - size * 1.05, x, y - size * 0.4);
  ctx.bezierCurveTo(x + size * 0.45, y - size * 1.05, x + size * 1.1, y - size * 0.35, x, y + size * 0.35);
  ctx.closePath();
  ctx.fill();
}

/** İfade yüzleri için göz: beyaz + siyah bebek (hafif yukarı bakan parlama). */
function eye(ctx: CanvasRenderingContext2D, x: number, y: number, R: number, pupilDx = 0, pupilDy = 0): void {
  ctx.beginPath();
  ctx.ellipse(x, y, R * 0.17, R * 0.21, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.lineWidth = R * 0.05;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + pupilDx * R, y + pupilDy * R + R * 0.03, R * 0.095, 0, Math.PI * 2);
  ctx.fillStyle = "#111827";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + pupilDx * R - R * 0.03, y + pupilDy * R - R * 0.01, R * 0.03, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
}

/** Ağız çizgisi için ortak kalem. */
function mouthPen(ctx: CanvasRenderingContext2D, R: number): void {
  ctx.lineWidth = R * 0.09;
  ctx.strokeStyle = "#111827";
}

/** Yüz aksesuarı ya da ifadesi: diskin ortasına (göz hizasına) çizilir. */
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
    // ── İfadeler ──
    case "gulen": {
      eye(ctx, c - R * 0.35, eyeY, R);
      eye(ctx, c + R * 0.35, eyeY, R);
      mouthPen(ctx, R);
      ctx.beginPath();
      ctx.arc(c, c + R * 0.18, R * 0.36, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      ctx.fillStyle = "rgba(244, 114, 182, 0.45)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(c + side * R * 0.62, c + R * 0.25, R * 0.14, R * 0.08, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "kahkaha": {
      mouthPen(ctx, R);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.5, eyeY - R * 0.12);
        ctx.lineTo(c + side * R * 0.25, eyeY);
        ctx.lineTo(c + side * R * 0.5, eyeY + R * 0.12);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(c - R * 0.48, c + R * 0.18);
      ctx.quadraticCurveTo(c, c + R * 0.95, c + R * 0.48, c + R * 0.18);
      ctx.closePath();
      ctx.fillStyle = "#7f1d1d";
      ctx.fill();
      ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(c - R * 0.5, c + R * 0.16, R, R * 0.12);
      ctx.beginPath();
      ctx.arc(c, c + R * 0.72, R * 0.2, 0, Math.PI * 2);
      ctx.fillStyle = "#f87171";
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "#7dd3fc";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(c + side * R * 0.68, eyeY + R * 0.22, R * 0.07, R * 0.12, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case "kizgin": {
      eye(ctx, c - R * 0.35, eyeY + R * 0.05, R, 0.03, 0.02);
      eye(ctx, c + R * 0.35, eyeY + R * 0.05, R, -0.03, 0.02);
      mouthPen(ctx, R);
      ctx.lineWidth = R * 0.13;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.62, eyeY - R * 0.3);
        ctx.lineTo(c + side * R * 0.12, eyeY - R * 0.12);
        ctx.stroke();
      }
      ctx.lineWidth = R * 0.09;
      ctx.beginPath();
      ctx.arc(c, c + R * 0.62, R * 0.3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      // Buhar
      ctx.fillStyle = "rgba(255,255,255,0.8)";
      ctx.beginPath();
      ctx.arc(c + R * 0.78, c - R * 0.62, R * 0.1, 0, Math.PI * 2);
      ctx.arc(c + R * 0.92, c - R * 0.72, R * 0.08, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "saskin": {
      eye(ctx, c - R * 0.35, eyeY - R * 0.03, R);
      eye(ctx, c + R * 0.35, eyeY - R * 0.03, R);
      mouthPen(ctx, R);
      ctx.lineWidth = R * 0.07;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * R * 0.35, eyeY - R * 0.32, R * 0.16, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(c, c + R * 0.45, R * 0.15, R * 0.2, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#450a0a";
      ctx.fill();
      ctx.lineWidth = R * 0.07;
      ctx.stroke();
      break;
    }
    case "gozkirp": {
      eye(ctx, c - R * 0.35, eyeY, R);
      mouthPen(ctx, R);
      ctx.beginPath();
      ctx.arc(c + R * 0.35, eyeY + R * 0.06, R * 0.15, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c - R * 0.3, c + R * 0.38);
      ctx.quadraticCurveTo(c + R * 0.05, c + R * 0.6, c + R * 0.38, c + R * 0.28);
      ctx.stroke();
      break;
    }
    case "dil": {
      mouthPen(ctx, R);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * R * 0.35, eyeY + R * 0.06, R * 0.15, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(c - R * 0.38, c + R * 0.3);
      ctx.quadraticCurveTo(c, c + R * 0.48, c + R * 0.38, c + R * 0.3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c - R * 0.05, c + R * 0.38);
      ctx.lineTo(c + R * 0.28, c + R * 0.38);
      ctx.quadraticCurveTo(c + R * 0.32, c + R * 0.85, c + R * 0.1, c + R * 0.8);
      ctx.quadraticCurveTo(c - R * 0.08, c + R * 0.75, c - R * 0.05, c + R * 0.38);
      ctx.fillStyle = "#f472b6";
      ctx.fill();
      ctx.lineWidth = R * 0.05;
      ctx.stroke();
      break;
    }
    case "asik": {
      ctx.fillStyle = "#e11d48";
      heart(ctx, c - R * 0.36, eyeY + R * 0.05, R * 0.24);
      heart(ctx, c + R * 0.36, eyeY + R * 0.05, R * 0.24);
      mouthPen(ctx, R);
      ctx.beginPath();
      ctx.arc(c, c + R * 0.2, R * 0.34, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
      break;
    }
    case "yildiz": {
      ctx.fillStyle = "#facc15";
      star(ctx, c - R * 0.36, eyeY, R * 0.26);
      star(ctx, c + R * 0.36, eyeY, R * 0.26);
      ctx.lineWidth = R * 0.04;
      ctx.strokeStyle = "#a16207";
      mouthPen(ctx, R);
      ctx.beginPath();
      ctx.moveTo(c - R * 0.4, c + R * 0.26);
      ctx.quadraticCurveTo(c, c + R * 0.85, c + R * 0.4, c + R * 0.26);
      ctx.closePath();
      ctx.fillStyle = "#7f1d1d";
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "uykulu": {
      mouthPen(ctx, R);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * R * 0.35, eyeY - R * 0.02, R * 0.16, Math.PI * 0.1, Math.PI * 0.9);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.ellipse(c, c + R * 0.45, R * 0.1, R * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#e0f2fe";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = R * 0.04;
      ctx.font = `900 ${R * 0.42}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeText("z", c + R * 0.72, c - R * 0.5);
      ctx.fillText("z", c + R * 0.72, c - R * 0.5);
      ctx.font = `900 ${R * 0.3}px system-ui, sans-serif`;
      ctx.strokeText("z", c + R * 0.95, c - R * 0.8);
      ctx.fillText("z", c + R * 0.95, c - R * 0.8);
      break;
    }
    case "aglayan": {
      mouthPen(ctx, R);
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * R * 0.35, eyeY, R * 0.15, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.roundRect(c + side * R * 0.35 - R * 0.09, eyeY + R * 0.02, R * 0.18, R * 0.75, R * 0.09);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(c - R * 0.3, c + R * 0.6);
      ctx.quadraticCurveTo(c, c + R * 0.25, c + R * 0.3, c + R * 0.6);
      ctx.closePath();
      ctx.fillStyle = "#7f1d1d";
      ctx.fill();
      ctx.stroke();
      break;
    }
    case "seytani": {
      mouthPen(ctx, R);
      eye(ctx, c - R * 0.35, eyeY + R * 0.04, R, 0.04, 0);
      eye(ctx, c + R * 0.35, eyeY + R * 0.04, R, 0.04, 0);
      ctx.lineWidth = R * 0.11;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.6, eyeY - R * 0.18);
        ctx.lineTo(c + side * R * 0.15, eyeY - R * 0.2);
        ctx.stroke();
      }
      ctx.lineWidth = R * 0.08;
      ctx.beginPath();
      ctx.moveTo(c - R * 0.5, c + R * 0.25);
      ctx.quadraticCurveTo(c, c + R * 0.65, c + R * 0.55, c + R * 0.15);
      ctx.stroke();
      // Küçük boynuzlar
      ctx.fillStyle = "#b91c1c";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.38, c - R * 0.85);
        ctx.quadraticCurveTo(c + side * R * 0.62, c - R * 1.25, c + side * R * 0.7, c - R * 1.3);
        ctx.quadraticCurveTo(c + side * R * 0.68, c - R * 1.0, c + side * R * 0.68, c - R * 0.72);
        ctx.closePath();
        ctx.fill();
        outline(ctx, R, 0.4);
      }
      break;
    }
    case "sasi": {
      eye(ctx, c - R * 0.35, eyeY, R, 0.07, 0.03);
      eye(ctx, c + R * 0.35, eyeY, R, -0.07, -0.04);
      mouthPen(ctx, R);
      ctx.beginPath();
      ctx.moveTo(c - R * 0.4, c + R * 0.42);
      ctx.bezierCurveTo(c - R * 0.15, c + R * 0.25, c + R * 0.1, c + R * 0.6, c + R * 0.42, c + R * 0.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(c + R * 0.05, c + R * 0.47);
      ctx.quadraticCurveTo(c + R * 0.2, c + R * 0.8, c + R * 0.32, c + R * 0.42);
      ctx.fillStyle = "#f472b6";
      ctx.fill();
      break;
    }
    // ── Yeni aksesuarlar ──
    case "kalpgozluk": {
      ctx.fillStyle = "#ec4899";
      heart(ctx, c - R * 0.4, eyeY + R * 0.08, R * 0.34);
      heart(ctx, c + R * 0.4, eyeY + R * 0.08, R * 0.34);
      ctx.fillStyle = "rgba(255,255,255,0.55)";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(c + side * R * 0.4 - R * 0.12, eyeY - R * 0.08, R * 0.08, R * 0.04, -0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.lineWidth = R * 0.08;
      ctx.strokeStyle = "#9d174d";
      ctx.beginPath();
      ctx.moveTo(c - R * 0.1, eyeY - R * 0.02);
      ctx.lineTo(c + R * 0.1, eyeY - R * 0.02);
      ctx.stroke();
      break;
    }
    case "monokl": {
      eye(ctx, c - R * 0.35, eyeY, R);
      eye(ctx, c + R * 0.35, eyeY, R);
      ctx.lineWidth = R * 0.08;
      ctx.strokeStyle = "#ca8a04";
      ctx.beginPath();
      ctx.arc(c + R * 0.35, eyeY, R * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "rgba(186, 230, 253, 0.3)";
      ctx.fill();
      ctx.lineWidth = R * 0.03;
      ctx.beginPath();
      ctx.moveTo(c + R * 0.55, eyeY + R * 0.2);
      ctx.quadraticCurveTo(c + R * 0.8, c + R * 0.6, c + R * 0.55, c + R * 0.9);
      ctx.stroke();
      mouthPen(ctx, R);
      ctx.lineWidth = R * 0.07;
      ctx.beginPath();
      ctx.moveTo(c - R * 0.25, c + R * 0.45);
      ctx.lineTo(c + R * 0.2, c + R * 0.42);
      ctx.stroke();
      break;
    }
    case "sakal": {
      ctx.beginPath();
      ctx.moveTo(c - R * 0.92, c - R * 0.05);
      ctx.quadraticCurveTo(c - R * 0.85, c + R * 0.95, c, c + R * 1.05);
      ctx.quadraticCurveTo(c + R * 0.85, c + R * 0.95, c + R * 0.92, c - R * 0.05);
      ctx.quadraticCurveTo(c + R * 0.55, c + R * 0.35, c, c + R * 0.32);
      ctx.quadraticCurveTo(c - R * 0.55, c + R * 0.35, c - R * 0.92, c - R * 0.05);
      ctx.closePath();
      ctx.fillStyle = vertical(ctx, c, c + R, ["#78350f", "#451a03"]);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(c, c + R * 0.5, R * 0.2, R * 0.08, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#7f1d1d";
      ctx.fill();
      eye(ctx, c - R * 0.33, eyeY - R * 0.08, R);
      eye(ctx, c + R * 0.33, eyeY - R * 0.08, R);
      break;
    }
    case "cerrah": {
      eye(ctx, c - R * 0.35, eyeY - R * 0.1, R);
      eye(ctx, c + R * 0.35, eyeY - R * 0.1, R);
      ctx.beginPath();
      ctx.roundRect(c - R * 0.62, c + R * 0.08, R * 1.24, R * 0.62, R * 0.18);
      ctx.fillStyle = vertical(ctx, c, c + R * 0.7, ["#a5f3fc", "#67e8f9"]);
      ctx.fill();
      outline(ctx, R, 0.3);
      ctx.strokeStyle = "rgba(8, 145, 178, 0.6)";
      ctx.lineWidth = R * 0.04;
      for (const y of [0.28, 0.42, 0.56]) {
        ctx.beginPath();
        ctx.moveTo(c - R * 0.5, c + R * y);
        ctx.lineTo(c + R * 0.5, c + R * y);
        ctx.stroke();
      }
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = R * 0.05;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.62, c + R * 0.2);
        ctx.lineTo(c + side * R * 0.95, c - R * 0.1);
        ctx.stroke();
      }
      break;
    }
    case "vampir": {
      eye(ctx, c - R * 0.35, eyeY, R);
      eye(ctx, c + R * 0.35, eyeY, R);
      ctx.fillStyle = "#b91c1c";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(c + side * R * 0.35, eyeY + R * 0.03, R * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
      mouthPen(ctx, R);
      ctx.beginPath();
      ctx.moveTo(c - R * 0.42, c + R * 0.32);
      ctx.quadraticCurveTo(c, c + R * 0.48, c + R * 0.42, c + R * 0.32);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + side * R * 0.12, c + R * 0.38);
        ctx.lineTo(c + side * R * 0.28, c + R * 0.36);
        ctx.lineTo(c + side * R * 0.2, c + R * 0.66);
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = R * 0.03;
        ctx.stroke();
      }
      ctx.fillStyle = "#dc2626";
      ctx.beginPath();
      ctx.ellipse(c + R * 0.2, c + R * 0.75, R * 0.04, R * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "ucd": {
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.roundRect(c - R * 0.85, eyeY - R * 0.28, R * 1.7, R * 0.56, R * 0.1);
      ctx.fill();
      outline(ctx, R, 0.5);
      ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
      ctx.beginPath();
      ctx.roundRect(c - R * 0.75, eyeY - R * 0.2, R * 0.62, R * 0.4, R * 0.06);
      ctx.fill();
      ctx.fillStyle = "rgba(56, 189, 248, 0.85)";
      ctx.beginPath();
      ctx.roundRect(c + R * 0.13, eyeY - R * 0.2, R * 0.62, R * 0.4, R * 0.06);
      ctx.fill();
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
  /** Yüz seçimi yoksa ortada gösterilecek baş harfler. */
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
