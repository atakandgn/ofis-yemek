/**
 * Prosedürel dokular: tüm görseller kodla (canvas 2D) çizilir, dosya yok.
 * Dokular dünya biriminin `TEX` katı çözünürlükte üretilir; kamera yakınlaşınca da keskin kalır.
 */
import type Phaser from "phaser";
import { POWERUPS, TEAM_COLORS, type PitchThemeId } from "../../../../src/realtime/halisaha/config";
import { FACES, HATS, POWER_IDS, POWER_INFO, SUITS } from "../../../../src/realtime/halisaha/cosmetics";
import type { Field } from "../../../../src/realtime/halisaha/physics";
import { COSTUME_EXTENT, drawBody, drawFace, drawHat, drawSuitCape, drawSuitFront, drawSuitTop } from "./avatar";
import { paletteOf, type PitchPalette } from "./themes";

/** Dünya birimi başına doku pikseli. */
export const TEX = 4;
/** Saha (çim) dokusu daha büyük olduğu için daha düşük çözünürlükte. */
export const GRASS_TEX = 2.5;
/** Saha çevresindeki tribün bandının derinliği (dünya birimi). */
export const STANDS_DEPTH = 110;
/** Renkli emojiler için yazı tipi yığını (tuvale emoji çizerken). */
export const EMOJI_FONT = "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', 'Segoe UI', system-ui, sans-serif";

function canvas(width: number, height: number, readback = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement("canvas");
  element.width = Math.ceil(width);
  element.height = Math.ceil(height);
  // Piksel okunacaksa (getImageData) CPU tuvali: GPU'dan geri okuma çok yavaş.
  const context = element.getContext("2d", readback ? { willReadFrequently: true } : undefined)!;
  return [element, context];
}

/**
 * Büyük saha dokuları (çim, tribün) pahalıdır; saha boyutu + tema başına bir kez üretilip saklanır.
 * Lobi beklerken `prewarmFieldTextures` ile önceden hazırlanır; böylece maç başında takılma olmaz.
 */
const fieldCanvasCache = new Map<string, HTMLCanvasElement>();

function cachedCanvas(key: string, build: () => HTMLCanvasElement): HTMLCanvasElement {
  let element = fieldCanvasCache.get(key);
  if (!element) {
    element = build();
    fieldCanvasCache.set(key, element);
  }
  return element;
}

/** Lobideyken boşta kalan zamanda çağrılır: sıradaki maçın saha dokularını hazırlar. */
export function prewarmFieldTextures(field: Field, theme: PitchThemeId = "klasik"): () => void {
  const idle = (callback: () => void): (() => void) => {
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(callback, { timeout: 1500 });
      return () => window.cancelIdleCallback(handle);
    }
    const handle = window.setTimeout(callback, 200);
    return () => window.clearTimeout(handle);
  };
  let cancelNext: (() => void) | null = null;
  const cancelFirst = idle(() => {
    cachedCanvas(`grass-${theme}-${field.size}`, () => drawGrass(field, paletteOf(theme)));
    cancelNext = idle(() => {
      cachedCanvas(`stadium-${theme}-${field.size}`, () => drawStadium(field, paletteOf(theme)));
    });
  });
  return () => {
    cancelFirst();
    cancelNext?.();
  };
}

function addCanvas(scene: Phaser.Scene, key: string, element: HTMLCanvasElement): void {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  // addImage (tuval kaynağıyla da çalışır, __BASE karesini ekler). addCanvas'ın CanvasTexture'ı ise
  // tüm tuvali getImageData ile geri okur: büyük dokuda yüzlerce ms takılma.
  scene.textures.addImage(key, element as unknown as HTMLImageElement);
}

function seeded(seed: number): () => number {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

// ── Çim + çizgiler ──────────────────────────────────────────────────────────

export function createGrassTexture(scene: Phaser.Scene, field: Field, theme: PitchThemeId = "klasik"): string {
  const key = `hs-grass-${theme}-${field.size}`;
  addCanvas(scene, key, cachedCanvas(`grass-${theme}-${field.size}`, () => drawGrass(field, paletteOf(theme))));
  return key;
}

function drawGrass(field: Field, palette: PitchPalette): HTMLCanvasElement {
  const halfW = field.halfWidth + field.margin;
  const halfH = field.halfHeight + field.margin;
  const S = GRASS_TEX;
  const [element, ctx] = canvas(halfW * 2 * S, halfH * 2 * S, true);
  const toX = (x: number) => (x + halfW) * S;
  const toY = (y: number) => (y + halfH) * S;

  // Biçilmiş çim şeritleri (sahanın uzun kenarına dik)
  const stripes = 14;
  const stripeWidth = (field.halfWidth * 2) / stripes;
  const start = -field.halfWidth - Math.ceil(field.margin / stripeWidth) * stripeWidth;
  for (let index = 0, x = start; x < halfW; index += 1, x += stripeWidth) {
    const light = index % 2 === 0;
    const gradient = ctx.createLinearGradient(toX(x), 0, toX(x + stripeWidth), 0);
    const [edge, middle] = light ? palette.stripeLight : palette.stripeDark;
    gradient.addColorStop(0, edge);
    gradient.addColorStop(0.5, middle);
    gradient.addColorStop(1, edge);
    ctx.fillStyle = gradient;
    ctx.fillRect(toX(x), 0, stripeWidth * S + 1, element.height);
  }

  // Saha dışındaki pay biraz daha koyu
  ctx.fillStyle = palette.outside;
  ctx.fillRect(0, 0, element.width, toY(-field.halfHeight));
  ctx.fillRect(0, toY(field.halfHeight), element.width, element.height);
  ctx.fillRect(0, toY(-field.halfHeight), toX(-field.halfWidth), toY(field.halfHeight) - toY(-field.halfHeight));
  ctx.fillRect(toX(field.halfWidth), toY(-field.halfHeight), element.width, toY(field.halfHeight) - toY(-field.halfHeight));

  // Piksel gürültüsü: çim / kum / toprak dokusu
  const image = ctx.getImageData(0, 0, element.width, element.height);
  const random = seeded(1234);
  const [gr, gg, gb] = palette.grain;
  const [sr, sg, sb] = palette.speck;
  const speckAbove = 1 - palette.speckChance;
  for (let index = 0; index < image.data.length; index += 4) {
    const grain = (random() - 0.5) * palette.grainAmount;
    const speck = random() > speckAbove ? 1 : 0;
    image.data[index] = Math.max(0, Math.min(255, image.data[index] + grain * gr + speck * sr));
    image.data[index + 1] = Math.max(0, Math.min(255, image.data[index + 1] + grain * gg + speck * sg));
    image.data[index + 2] = Math.max(0, Math.min(255, image.data[index + 2] + grain * gb + speck * sb));
  }
  ctx.putImageData(image, 0, 0);

  // Hafif "yıpranmış" lekeler (kale önleri ve orta saha)
  const wear = (x: number, y: number, radius: number, alpha: number) => {
    const gradient = ctx.createRadialGradient(toX(x), toY(y), 0, toX(x), toY(y), radius * S);
    gradient.addColorStop(0, `rgba(${palette.wear}, ${alpha})`);
    gradient.addColorStop(1, `rgba(${palette.wear}, 0)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(toX(x - radius), toY(y - radius), radius * 2 * S, radius * 2 * S);
  };
  if (palette.wearAlpha > 0) {
    wear(-field.halfWidth + 30, 0, 70, palette.wearAlpha);
    wear(field.halfWidth - 30, 0, 70, palette.wearAlpha);
    wear(0, 0, 60, palette.wearAlpha * 0.62);
  }

  drawGrassDecor(ctx, field, palette, toX, toY, S);

  // Saha çizgileri
  const W = field.halfWidth;
  const H = field.halfHeight;
  const G = field.goalHalf;
  ctx.strokeStyle = palette.line;
  ctx.fillStyle = palette.line;
  ctx.lineWidth = 2.6 * S;
  ctx.lineJoin = "round";
  ctx.shadowColor = palette.lineGlow;
  ctx.shadowBlur = palette.lineGlowBlur * S;
  ctx.strokeRect(toX(-W), toY(-H), W * 2 * S, H * 2 * S);
  ctx.beginPath();
  ctx.moveTo(toX(0), toY(-H));
  ctx.lineTo(toX(0), toY(H));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), field.kickoffRadius * S, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(toX(0), toY(0), 3 * S, 0, Math.PI * 2);
  ctx.fill();

  const penaltyDepth = W * 0.24;
  const penaltyHalf = Math.min(H * 0.82, G * 2.5);
  const boxDepth = W * 0.085;
  const boxHalf = G * 1.45;
  for (const side of [-1, 1]) {
    const lineX = side * W;
    ctx.strokeRect(toX(side < 0 ? -W : W - penaltyDepth), toY(-penaltyHalf), penaltyDepth * S, penaltyHalf * 2 * S);
    ctx.strokeRect(toX(side < 0 ? -W : W - boxDepth), toY(-boxHalf), boxDepth * S, boxHalf * 2 * S);
    const spotX = lineX - side * W * 0.165;
    ctx.beginPath();
    ctx.arc(toX(spotX), toY(0), 2.6 * S, 0, Math.PI * 2);
    ctx.fill();
    // Ceza yayı
    const arcRadius = field.kickoffRadius * 0.78;
    const edge = lineX - side * penaltyDepth;
    const offset = Math.abs(edge - spotX);
    if (arcRadius > offset) {
      const angle = Math.acos(offset / arcRadius);
      ctx.beginPath();
      if (side < 0) ctx.arc(toX(spotX), toY(0), arcRadius * S, -angle, angle);
      else ctx.arc(toX(spotX), toY(0), arcRadius * S, Math.PI - angle, Math.PI + angle);
      ctx.stroke();
    }
    // Korner yayları
    for (const vertical of [-1, 1]) {
      ctx.beginPath();
      const startAngle = side < 0 ? (vertical < 0 ? 0 : -Math.PI / 2) : vertical < 0 ? Math.PI / 2 : Math.PI;
      ctx.arc(toX(lineX), toY(vertical * H), 11 * S, startAngle, startAngle + Math.PI / 2);
      ctx.stroke();
    }
  }

  ctx.shadowBlur = 0;
  if (palette.decor === "floodlights") {
    // Projektör ışığı havuzları çizgilerin de üstüne düşer
    ctx.globalCompositeOperation = "lighter";
    for (const [x, y] of [[-W * 0.7, -H * 0.85], [W * 0.7, -H * 0.85], [-W * 0.7, H * 0.85], [W * 0.7, H * 0.85]]) {
      const pool = ctx.createRadialGradient(toX(x), toY(y), 0, toX(x), toY(y), W * 0.75 * S);
      pool.addColorStop(0, "rgba(255, 248, 220, 0.16)");
      pool.addColorStop(1, "rgba(255, 248, 220, 0)");
      ctx.fillStyle = pool;
      ctx.fillRect(0, 0, element.width, element.height);
    }
    ctx.globalCompositeOperation = "source-over";
  }

  return element;
}

/** Temaya özel çim süslemeleri (çizgilerin altında kalır). */
function drawGrassDecor(
  ctx: CanvasRenderingContext2D,
  field: Field,
  palette: PitchPalette,
  toX: (x: number) => number,
  toY: (y: number) => number,
  S: number,
): void {
  const random = seeded(4242);
  const W = field.halfWidth + field.margin;
  const H = field.halfHeight + field.margin;
  const anywhere = () => [(random() * 2 - 1) * W, (random() * 2 - 1) * H] as const;
  switch (palette.decor) {
    case "snowdrifts": {
      // Kar yığıntıları ve yer yer görünen çim
      for (let index = 0; index < 26; index += 1) {
        const [x, y] = anywhere();
        const radius = 18 + random() * 46;
        const patch = ctx.createRadialGradient(toX(x), toY(y), 0, toX(x), toY(y), radius * S);
        const grassy = index % 3 === 0;
        patch.addColorStop(0, grassy ? "rgba(90, 140, 90, 0.22)" : "rgba(255, 255, 255, 0.55)");
        patch.addColorStop(1, grassy ? "rgba(90, 140, 90, 0)" : "rgba(255, 255, 255, 0)");
        ctx.fillStyle = patch;
        ctx.fillRect(toX(x - radius), toY(y - radius), radius * 2 * S, radius * 2 * S);
      }
      // Kenarlara birikmiş kar
      const edge = ctx.createLinearGradient(0, toY(-H), 0, toY(-H + 30));
      edge.addColorStop(0, "rgba(255,255,255,0.7)");
      edge.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = edge;
      ctx.fillRect(toX(-W), toY(-H), W * 2 * S, 30 * S);
      break;
    }
    case "footprints": {
      ctx.fillStyle = "rgba(150, 110, 60, 0.22)";
      for (let trail = 0; trail < 9; trail += 1) {
        let [x, y] = anywhere();
        const angle = random() * Math.PI * 2;
        for (let step = 0; step < 9; step += 1) {
          const side = step % 2 === 0 ? 1 : -1;
          const px = x + Math.cos(angle + Math.PI / 2) * side * 3.5;
          const py = y + Math.sin(angle + Math.PI / 2) * side * 3.5;
          ctx.beginPath();
          ctx.ellipse(toX(px), toY(py), 3.4 * S, 1.8 * S, angle, 0, Math.PI * 2);
          ctx.fill();
          x += Math.cos(angle) * 9;
          y += Math.sin(angle) * 9;
        }
      }
      // Deniz kabukları
      for (let index = 0; index < 22; index += 1) {
        const [x, y] = anywhere();
        ctx.fillStyle = index % 2 ? "rgba(255, 240, 245, 0.85)" : "rgba(251, 207, 232, 0.8)";
        ctx.beginPath();
        ctx.arc(toX(x), toY(y), (1.6 + random() * 1.4) * S, Math.PI, 0);
        ctx.fill();
      }
      break;
    }
    case "pebbles": {
      for (let index = 0; index < 160; index += 1) {
        const [x, y] = anywhere();
        const shade = 90 + Math.floor(random() * 70);
        ctx.fillStyle = `rgba(${shade}, ${shade - 8}, ${shade - 16}, 0.75)`;
        ctx.beginPath();
        ctx.ellipse(toX(x), toY(y), (1 + random() * 2.2) * S, (0.8 + random() * 1.6) * S, random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      // Su birikintisi ve lastik izi
      const [px, py] = [field.halfWidth * 0.45, field.halfHeight * 0.55];
      const puddle = ctx.createRadialGradient(toX(px), toY(py), 0, toX(px), toY(py), 34 * S);
      puddle.addColorStop(0, "rgba(70, 50, 35, 0.55)");
      puddle.addColorStop(0.7, "rgba(80, 60, 40, 0.35)");
      puddle.addColorStop(1, "rgba(80, 60, 40, 0)");
      ctx.fillStyle = puddle;
      ctx.beginPath();
      ctx.ellipse(toX(px), toY(py), 40 * S, 22 * S, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(60, 38, 20, 0.22)";
      ctx.lineWidth = 5 * S;
      ctx.setLineDash([4 * S, 3 * S]);
      for (const offset of [0, 14]) {
        ctx.beginPath();
        ctx.moveTo(toX(-W), toY(-field.halfHeight * 0.3 + offset));
        ctx.bezierCurveTo(toX(-W * 0.3), toY(-field.halfHeight * 0.7 + offset), toX(W * 0.2), toY(field.halfHeight * 0.1 + offset), toX(W), toY(-field.halfHeight * 0.4 + offset));
        ctx.stroke();
      }
      ctx.setLineDash([]);
      break;
    }
    case "grid": {
      ctx.strokeStyle = "rgba(168, 85, 247, 0.22)";
      ctx.lineWidth = 1 * S;
      for (let x = -W; x <= W; x += 40) {
        ctx.beginPath();
        ctx.moveTo(toX(x), toY(-H));
        ctx.lineTo(toX(x), toY(H));
        ctx.stroke();
      }
      for (let y = -H; y <= H; y += 40) {
        ctx.beginPath();
        ctx.moveTo(toX(-W), toY(y));
        ctx.lineTo(toX(W), toY(y));
        ctx.stroke();
      }
      const glow = ctx.createRadialGradient(toX(0), toY(0), 0, toX(0), toY(0), field.halfWidth * S);
      glow.addColorStop(0, "rgba(236, 72, 153, 0.14)");
      glow.addColorStop(1, "rgba(236, 72, 153, 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, toX(W), toY(H));
      break;
    }
    case "leaves": {
      const colors = ["#ea580c", "#f59e0b", "#b91c1c", "#facc15", "#92400e"];
      for (let index = 0; index < 140; index += 1) {
        const [x, y] = anywhere();
        ctx.save();
        ctx.translate(toX(x), toY(y));
        ctx.rotate(random() * Math.PI * 2);
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        ctx.globalAlpha = 0.55 + random() * 0.4;
        const size = (2.2 + random() * 2.2) * S;
        ctx.beginPath();
        ctx.ellipse(0, 0, size, size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case "floodlights": {
      // Hafif karartma: ışık havuzları çizgilerden sonra eklenir
      ctx.fillStyle = "rgba(0, 8, 20, 0.12)";
      ctx.fillRect(toX(-W), toY(-H), W * 2 * S, H * 2 * S);
      break;
    }
    case "none":
    default:
      break;
  }
}

// ── Tribün + reklam panoları ────────────────────────────────────────────────

export function createStadiumTexture(scene: Phaser.Scene, field: Field, theme: PitchThemeId = "klasik"): string {
  const key = `hs-stadium-${theme}-${field.size}`;
  addCanvas(scene, key, cachedCanvas(`stadium-${theme}-${field.size}`, () => drawStadium(field, paletteOf(theme))));
  return key;
}

function drawStadium(field: Field, palette: PitchPalette): HTMLCanvasElement {
  const S = 2;
  const halfW = field.halfWidth + field.margin + STANDS_DEPTH;
  const halfH = field.halfHeight + field.margin + STANDS_DEPTH;
  const [element, ctx] = canvas(halfW * 2 * S, halfH * 2 * S);
  const toX = (x: number) => (x + halfW) * S;
  const toY = (y: number) => (y + halfH) * S;
  const grassW = field.halfWidth + field.margin;
  const grassH = field.halfHeight + field.margin;

  // Zemin: beton (ya da plajda deniz)
  const base = ctx.createRadialGradient(element.width / 2, element.height / 2, 0, element.width / 2, element.height / 2, element.width * 0.6);
  base.addColorStop(0, palette.stands[0]);
  base.addColorStop(1, palette.stands[1]);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, element.width, element.height);
  const random = seeded(99);
  if (palette.standsStyle === "sea") {
    // Kumdan denize geçiş + dalga köpükleri
    const sand = 30;
    ctx.fillStyle = "#e9cf97";
    ctx.fillRect(toX(-grassW - sand), toY(-grassH - sand), (grassW + sand) * 2 * S, (grassH + sand) * 2 * S);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.6 * S;
    for (let ring = 0; ring < 8; ring += 1) {
      const distance = sand + 6 + ring * 11;
      ctx.beginPath();
      for (let x = -grassW - distance; x <= grassW + distance; x += 8) {
        const wave = Math.sin(x * 0.12 + ring) * 2.2;
        if (x === -grassW - distance) ctx.moveTo(toX(x), toY(-grassH - distance + wave));
        else ctx.lineTo(toX(x), toY(-grassH - distance + wave));
      }
      ctx.stroke();
      ctx.beginPath();
      for (let x = -grassW - distance; x <= grassW + distance; x += 8) {
        const wave = Math.sin(x * 0.12 + ring * 2) * 2.2;
        if (x === -grassW - distance) ctx.moveTo(toX(x), toY(grassH + distance + wave));
        else ctx.lineTo(toX(x), toY(grassH + distance + wave));
      }
      ctx.stroke();
    }
  }

  // Kalabalık: sıra sıra renkli noktalar (formalar / şemsiyeler), arkaya doğru kararır
  const shirtColors = palette.crowd;
  const emptyChance = 1 - palette.crowdFill;
  const rowGap = 7;
  const seatGap = 7;
  const boardGap = 26;
  for (let ring = 0; ring * rowGap < STANDS_DEPTH - boardGap; ring += 1) {
    const distance = boardGap + ring * rowGap;
    const shade = 1 - ring / ((STANDS_DEPTH - boardGap) / rowGap) * 0.55;
    const ringW = grassW + distance;
    const ringH = grassH + distance;
    const plot = (x: number, y: number) => {
      if (random() < emptyChance) return; // boş koltuk
      const color = shirtColors[Math.floor(random() * shirtColors.length)];
      ctx.globalAlpha = 0.55 * shade + random() * 0.2;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(toX(x + (random() - 0.5) * 2), toY(y + (random() - 0.5) * 2), (2.1 + random() * 0.8) * S, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.35 * shade;
      ctx.fillStyle = "#f1c9a5";
      ctx.beginPath();
      ctx.arc(toX(x), toY(y - 1.2), 1.1 * S, 0, Math.PI * 2);
      ctx.fill();
    };
    for (let x = -ringW; x <= ringW; x += seatGap) {
      plot(x, -ringH);
      plot(x, ringH);
    }
    for (let y = -ringH + seatGap; y < ringH; y += seatGap) {
      plot(-ringW, y);
      plot(ringW, y);
    }
  }
  ctx.globalAlpha = 1;

  // Reklam panoları (çimin hemen dışında)
  const boardInset = 6;
  const boardDepth = 13;
  const boards = palette.boards;
  const drawBoardRow = (x0: number, y0: number, length: number, horizontal: boolean, offset: number) => {
    const segment = 120;
    for (let position = 0, index = offset; position < length; position += segment, index += 1) {
      const board = boards[index % boards.length];
      const size = Math.min(segment - 4, length - position);
      ctx.fillStyle = board.bg;
      const x = horizontal ? x0 + position : x0;
      const y = horizontal ? y0 : y0 + position;
      const w = horizontal ? size : boardDepth;
      const h = horizontal ? boardDepth : size;
      ctx.fillRect(toX(x), toY(y), w * S, h * S);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      ctx.fillRect(toX(x), toY(y), w * S, (horizontal ? 3 : h) * S);
      ctx.save();
      ctx.translate(toX(x + w / 2), toY(y + h / 2));
      if (!horizontal) ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = board.fg;
      ctx.font = `900 ${8.5 * S}px "Arial Black", "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(board.text, 0, 0.5 * S);
      ctx.restore();
    }
  };
  const outerW = grassW + boardInset;
  const outerH = grassH + boardInset;
  drawBoardRow(-outerW, -outerH - boardDepth, outerW * 2, true, 0);
  drawBoardRow(-outerW, outerH, outerW * 2, true, 2);
  drawBoardRow(-outerW - boardDepth, -outerH, outerH * 2, false, 1);
  drawBoardRow(outerW, -outerH, outerH * 2, false, 3);

  // Çimin etrafında hafif gölge (çim tribünden "yüksekte" görünsün)
  ctx.shadowColor = "rgba(0,0,0,0.7)";
  ctx.shadowBlur = 14 * S;
  ctx.fillStyle = palette.pitchShadow;
  ctx.fillRect(toX(-grassW), toY(-grassH), grassW * 2 * S, grassH * 2 * S);

  return element;
}

// ── Oyuncu, top, efektler ───────────────────────────────────────────────────

export function createSpriteTextures(scene: Phaser.Scene, playerRadius: number, ballRadius: number, postRadius: number): void {
  const R = playerRadius * TEX;
  const pad = 6 * TEX;

  for (const team of ["red", "blue"] as const) {
    const size = (R + pad) * 2;
    const [element, ctx] = canvas(size, size);
    drawBody(ctx, size / 2, R, TEAM_COLORS[team]);
    addCanvas(scene, `hs-player-${team}`, element);
  }

  // Kostümler: şapka ve yüz aksesuarları (diskin dışına taşabilir)
  {
    const size = Math.ceil(R * COSTUME_EXTENT * 2);
    for (const hat of HATS) {
      if (hat.id === "none") continue;
      const [element, ctx] = canvas(size, size);
      drawHat(ctx, hat.id, size / 2, R);
      addCanvas(scene, `hs-hat-${hat.id}`, element);
    }
    for (const face of FACES) {
      if (face.id === "none") continue;
      const [element, ctx] = canvas(size, size);
      drawFace(ctx, face.id, size / 2, R);
      addCanvas(scene, `hs-face-${face.id}`, element);
    }
    // Süper kahraman: pelerin (gövdenin arkası), ön yüz (amblem + maske) ve başlık süsü
    for (const suit of SUITS) {
      if (suit.id === "none") continue;
      const layers = [
        [`hs-cape-${suit.id}`, drawSuitCape],
        [`hs-suit-${suit.id}`, drawSuitFront],
        [`hs-suittop-${suit.id}`, drawSuitTop],
      ] as const;
      for (const [key, draw] of layers) {
        const [element, ctx] = canvas(size, size);
        draw(ctx, suit, size / 2, R);
        addCanvas(scene, key, element);
      }
    }
  }

  // Güç balonları: her güç için kendi renginde parlak sabun köpüğü + içinde gücün simgesi
  for (const power of POWER_IDS) {
    const info = POWER_INFO[power];
    const B = POWERUPS.bubbleRadius * TEX;
    const size = B * 2 + 8 * TEX;
    const [element, ctx] = canvas(size, size);
    const c = size / 2;
    ctx.shadowColor = info.color;
    ctx.shadowBlur = 5 * TEX;
    const fill = ctx.createRadialGradient(c - B * 0.3, c - B * 0.35, B * 0.05, c, c, B);
    fill.addColorStop(0, "rgba(255,255,255,0.9)");
    fill.addColorStop(0.45, `${info.color}55`);
    fill.addColorStop(0.85, `${info.color}99`);
    fill.addColorStop(1, info.color);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(c, c, B, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.2 * TEX;
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.stroke();
    ctx.font = `${B * 1.05}px ${EMOJI_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 1.5 * TEX;
    ctx.fillText(info.emoji, c, c + B * 0.06);
    ctx.shadowBlur = 0;
    // Üst parlama
    ctx.beginPath();
    ctx.ellipse(c - B * 0.38, c - B * 0.48, B * 0.26, B * 0.13, -0.6, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fill();
    addCanvas(scene, `hs-bubble-${power}`, element);
  }

  // Güç halesi (renk Phaser'da tint ile verilir)
  {
    const auraR = R * 1.9;
    const size = Math.ceil(auraR * 2);
    const [element, ctx] = canvas(size, size);
    const c = size / 2;
    const glow = ctx.createRadialGradient(c, c, R * 0.85, c, c, auraR);
    glow.addColorStop(0, "rgba(255,255,255,0.9)");
    glow.addColorStop(0.35, "rgba(255,255,255,0.35)");
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(c, c, auraR, 0, Math.PI * 2);
    ctx.fill();
    addCanvas(scene, "hs-aura", element);
  }

  // Buz kaplaması (donmuş oyuncu)
  {
    const size = (R + pad) * 2;
    const [element, ctx] = canvas(size, size);
    const c = size / 2;
    const ice = ctx.createRadialGradient(c - R * 0.3, c - R * 0.3, R * 0.1, c, c, R * 1.08);
    ice.addColorStop(0, "rgba(240, 249, 255, 0.75)");
    ice.addColorStop(0.6, "rgba(125, 211, 252, 0.45)");
    ice.addColorStop(1, "rgba(14, 165, 233, 0.75)");
    ctx.fillStyle = ice;
    ctx.beginPath();
    ctx.arc(c, c, R * 1.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 0.7 * TEX;
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(angle) * R * 0.25, c + Math.sin(angle) * R * 0.25);
      ctx.lineTo(c + Math.cos(angle) * R * 0.95, c + Math.sin(angle) * R * 0.95);
      ctx.stroke();
    }
    ctx.lineWidth = 1.2 * TEX;
    ctx.strokeStyle = "rgba(186, 230, 253, 0.95)";
    ctx.beginPath();
    ctx.arc(c, c, R * 1.08, 0, Math.PI * 2);
    ctx.stroke();
    addCanvas(scene, "hs-ice", element);
  }

  // Ateş/kıvılcım parçacığı (turbo izi, füze şut)
  {
    const [element, ctx] = canvas(24, 24);
    const gradient = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
    gradient.addColorStop(0, "rgba(255,255,220,1)");
    gradient.addColorStop(0.35, "rgba(251,146,60,0.9)");
    gradient.addColorStop(1, "rgba(239,68,68,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 24, 24);
    addCanvas(scene, "hs-flame", element);
  }

  // Şut halkası (beyaz, parlayan)
  {
    const size = (R + pad * 2) * 2;
    const [element, ctx] = canvas(size, size);
    const c = size / 2;
    ctx.shadowColor = "rgba(255,255,255,0.95)";
    ctx.shadowBlur = 5 * TEX;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2.4 * TEX;
    ctx.beginPath();
    ctx.arc(c, c, R + 1.2 * TEX, 0, Math.PI * 2);
    ctx.stroke();
    addCanvas(scene, "hs-kick-ring", element);
  }

  // Kendi oyuncunun işareti: kesikli sarı halka
  {
    const ringR = R + 6.5 * TEX;
    const size = (ringR + 4 * TEX) * 2;
    const [element, ctx] = canvas(size, size);
    const c = size / 2;
    ctx.strokeStyle = "#ffe066";
    ctx.shadowColor = "rgba(255, 224, 102, 0.9)";
    ctx.shadowBlur = 4 * TEX;
    ctx.lineWidth = 2 * TEX;
    ctx.lineCap = "round";
    const dashes = 10;
    for (let index = 0; index < dashes; index += 1) {
      const start = (index / dashes) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(c, c, ringR, start, start + (Math.PI * 2) / dashes * 0.55);
      ctx.stroke();
    }
    addCanvas(scene, "hs-own-ring", element);
  }

  // Kendi oyuncunun üstündeki ok
  {
    const [element, ctx] = canvas(12 * TEX, 10 * TEX);
    ctx.fillStyle = "#ffe066";
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = TEX;
    ctx.beginPath();
    ctx.moveTo(1 * TEX, 1 * TEX);
    ctx.lineTo(11 * TEX, 1 * TEX);
    ctx.lineTo(6 * TEX, 8.5 * TEX);
    ctx.closePath();
    ctx.fill();
    addCanvas(scene, "hs-own-arrow", element);
  }

  // Yumuşak gölge
  {
    const size = 64;
    const [element, ctx] = canvas(size, size);
    const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gradient.addColorStop(0, "rgba(0,0,0,0.55)");
    gradient.addColorStop(0.55, "rgba(0,0,0,0.28)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);
    addCanvas(scene, "hs-shadow", element);
  }

  // Top: dönen desen + sabit gölgelendirme
  {
    const B = ballRadius * TEX;
    const size = B * 2 + 4;
    const [element, ctx] = canvas(size, size);
    const c = size / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(c, c, B, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#fafafa";
    ctx.fillRect(0, 0, size, size);
    const pentagon = (x: number, y: number, radius: number, rotation: number) => {
      ctx.beginPath();
      for (let index = 0; index < 5; index += 1) {
        const angle = rotation + (index / 5) * Math.PI * 2;
        const px = x + Math.cos(angle) * radius;
        const py = y + Math.sin(angle) * radius;
        if (index === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };
    ctx.fillStyle = "#1f2430";
    pentagon(c, c, B * 0.34, -Math.PI / 2);
    for (let index = 0; index < 5; index += 1) {
      const angle = -Math.PI / 2 + (index / 5) * Math.PI * 2 + Math.PI / 5;
      pentagon(c + Math.cos(angle) * B * 0.95, c + Math.sin(angle) * B * 0.95, B * 0.3, angle);
    }
    ctx.strokeStyle = "rgba(31,36,48,0.55)";
    ctx.lineWidth = 0.5 * TEX;
    for (let index = 0; index < 5; index += 1) {
      const angle = -Math.PI / 2 + (index / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(angle) * B * 0.34, c + Math.sin(angle) * B * 0.34);
      ctx.lineTo(c + Math.cos(angle) * B, c + Math.sin(angle) * B);
      ctx.stroke();
    }
    ctx.restore();
    addCanvas(scene, "hs-ball", element);

    const [shade, shadeCtx] = canvas(size, size);
    const gradient = shadeCtx.createRadialGradient(c - B * 0.35, c - B * 0.4, B * 0.05, c, c, B);
    gradient.addColorStop(0, "rgba(255,255,255,0.65)");
    gradient.addColorStop(0.45, "rgba(255,255,255,0)");
    gradient.addColorStop(0.85, "rgba(0,0,0,0.22)");
    gradient.addColorStop(1, "rgba(0,0,0,0.5)");
    shadeCtx.fillStyle = gradient;
    shadeCtx.beginPath();
    shadeCtx.arc(c, c, B, 0, Math.PI * 2);
    shadeCtx.fill();
    shadeCtx.strokeStyle = "rgba(0,0,0,0.45)";
    shadeCtx.lineWidth = 0.6 * TEX;
    shadeCtx.stroke();
    addCanvas(scene, "hs-ball-shade", shade);

    const [flash, flashCtx] = canvas(size, size);
    flashCtx.fillStyle = "#ffffff";
    flashCtx.shadowColor = "#ffffff";
    flashCtx.shadowBlur = 2;
    flashCtx.beginPath();
    flashCtx.arc(c, c, B, 0, Math.PI * 2);
    flashCtx.fill();
    addCanvas(scene, "hs-ball-flash", flash);
  }

  // Direk
  {
    const P = postRadius * TEX;
    const size = P * 2 + 4;
    const [element, ctx] = canvas(size, size);
    const c = size / 2;
    const gradient = ctx.createRadialGradient(c - P * 0.3, c - P * 0.3, 0, c, c, P);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.7, "#d4d8de");
    gradient.addColorStop(1, "#8b93a1");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(c, c, P, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.45)";
    ctx.lineWidth = TEX * 0.6;
    ctx.stroke();
    addCanvas(scene, "hs-post", element);
  }

  // Parçacıklar
  {
    const [element, ctx] = canvas(32, 32);
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    gradient.addColorStop(0, "rgba(255,255,255,1)");
    gradient.addColorStop(0.4, "rgba(255,255,240,0.8)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 32, 32);
    addCanvas(scene, "hs-spark", element);
  }
  {
    const [element, ctx] = canvas(10, 16);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 10, 16);
    addCanvas(scene, "hs-confetti", element);
  }
}

/** Temaya bağlı küçük dokular: saçılan zemin parçası ve havada uçuşan parçacık (kar, yaprak, toz, ışık). */
export function createThemeTextures(scene: Phaser.Scene, theme: PitchThemeId): void {
  const palette = paletteOf(theme);
  {
    const [element, ctx] = canvas(8, 16);
    const gradient = ctx.createLinearGradient(0, 0, 0, 16);
    gradient.addColorStop(0, palette.bits[0]);
    gradient.addColorStop(1, palette.bits[1]);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(8, 16);
    ctx.lineTo(0, 16);
    ctx.closePath();
    ctx.fill();
    addCanvas(scene, "hs-grass-bit", element);
  }
  {
    const [element, ctx] = canvas(24, 24);
    switch (palette.ambient) {
      case "snow": {
        const flake = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
        flake.addColorStop(0, "rgba(255,255,255,1)");
        flake.addColorStop(0.45, "rgba(255,255,255,0.85)");
        flake.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = flake;
        ctx.fillRect(0, 0, 24, 24);
        break;
      }
      case "leaves": {
        ctx.translate(12, 12);
        ctx.rotate(0.6);
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#9a3412";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        break;
      }
      case "dust": {
        const puff = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
        puff.addColorStop(0, "rgba(214, 180, 140, 0.55)");
        puff.addColorStop(1, "rgba(214, 180, 140, 0)");
        ctx.fillStyle = puff;
        ctx.fillRect(0, 0, 24, 24);
        break;
      }
      default: {
        const mote = ctx.createRadialGradient(12, 12, 0, 12, 12, 12);
        mote.addColorStop(0, "rgba(255,255,255,1)");
        mote.addColorStop(0.3, "rgba(255,255,255,0.6)");
        mote.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = mote;
        ctx.fillRect(0, 0, 24, 24);
      }
    }
    addCanvas(scene, "hs-ambient", element);
  }
}
