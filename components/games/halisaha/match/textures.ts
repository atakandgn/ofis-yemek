/**
 * Prosedürel dokular: tüm görseller kodla (canvas 2D) çizilir, dosya yok.
 * Dokular dünya biriminin `TEX` katı çözünürlükte üretilir; kamera yakınlaşınca da keskin kalır.
 */
import type Phaser from "phaser";
import { POWERUPS, TEAM_COLORS } from "../../../../src/realtime/halisaha/config";
import { FACES, HATS } from "../../../../src/realtime/halisaha/cosmetics";
import type { Field } from "../../../../src/realtime/halisaha/physics";
import { COSTUME_EXTENT, drawBody, drawFace, drawHat } from "./avatar";

/** Dünya birimi başına doku pikseli. */
export const TEX = 4;
/** Saha (çim) dokusu daha büyük olduğu için daha düşük çözünürlükte. */
export const GRASS_TEX = 2.5;
/** Saha çevresindeki tribün bandının derinliği (dünya birimi). */
export const STANDS_DEPTH = 110;

function canvas(width: number, height: number, readback = false): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const element = document.createElement("canvas");
  element.width = Math.ceil(width);
  element.height = Math.ceil(height);
  // Piksel okunacaksa (getImageData) CPU tuvali: GPU'dan geri okuma çok yavaş.
  const context = element.getContext("2d", readback ? { willReadFrequently: true } : undefined)!;
  return [element, context];
}

/**
 * Büyük saha dokuları (çim, tribün) pahalıdır; saha boyutu başına bir kez üretilip saklanır.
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
export function prewarmFieldTextures(field: Field): () => void {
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
    cachedCanvas(`grass-${field.size}`, () => drawGrass(field));
    cancelNext = idle(() => {
      cachedCanvas(`stadium-${field.size}`, () => drawStadium(field));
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

export function createGrassTexture(scene: Phaser.Scene, field: Field): string {
  const key = `hs-grass-${field.size}`;
  addCanvas(scene, key, cachedCanvas(`grass-${field.size}`, () => drawGrass(field)));
  return key;
}

function drawGrass(field: Field): HTMLCanvasElement {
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
    gradient.addColorStop(0, light ? "#47a24b" : "#3b8f40");
    gradient.addColorStop(0.5, light ? "#4fac52" : "#378a3c");
    gradient.addColorStop(1, light ? "#47a24b" : "#3b8f40");
    ctx.fillStyle = gradient;
    ctx.fillRect(toX(x), 0, stripeWidth * S + 1, element.height);
  }

  // Saha dışındaki pay biraz daha koyu
  ctx.fillStyle = "rgba(10, 40, 18, 0.28)";
  ctx.fillRect(0, 0, element.width, toY(-field.halfHeight));
  ctx.fillRect(0, toY(field.halfHeight), element.width, element.height);
  ctx.fillRect(0, toY(-field.halfHeight), toX(-field.halfWidth), toY(field.halfHeight) - toY(-field.halfHeight));
  ctx.fillRect(toX(field.halfWidth), toY(-field.halfHeight), element.width, toY(field.halfHeight) - toY(-field.halfHeight));

  // Piksel gürültüsü: çim dokusu
  const image = ctx.getImageData(0, 0, element.width, element.height);
  const random = seeded(1234);
  for (let index = 0; index < image.data.length; index += 4) {
    const grain = (random() - 0.5) * 18;
    const blade = random() > 0.985 ? 14 : 0;
    image.data[index] = Math.max(0, Math.min(255, image.data[index] + grain * 0.6 + blade * 0.4));
    image.data[index + 1] = Math.max(0, Math.min(255, image.data[index + 1] + grain + blade));
    image.data[index + 2] = Math.max(0, Math.min(255, image.data[index + 2] + grain * 0.4));
  }
  ctx.putImageData(image, 0, 0);

  // Hafif "yıpranmış" lekeler (kale önleri ve orta saha)
  const wear = (x: number, y: number, radius: number, alpha: number) => {
    const gradient = ctx.createRadialGradient(toX(x), toY(y), 0, toX(x), toY(y), radius * S);
    gradient.addColorStop(0, `rgba(120, 110, 60, ${alpha})`);
    gradient.addColorStop(1, "rgba(120, 110, 60, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(toX(x - radius), toY(y - radius), radius * 2 * S, radius * 2 * S);
  };
  wear(-field.halfWidth + 30, 0, 70, 0.16);
  wear(field.halfWidth - 30, 0, 70, 0.16);
  wear(0, 0, 60, 0.1);

  // Saha çizgileri
  const W = field.halfWidth;
  const H = field.halfHeight;
  const G = field.goalHalf;
  ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.lineWidth = 2.6 * S;
  ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(255, 255, 255, 0.25)";
  ctx.shadowBlur = 3 * S;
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

  return element;
}

// ── Tribün + reklam panoları ────────────────────────────────────────────────

export function createStadiumTexture(scene: Phaser.Scene, field: Field): string {
  const key = `hs-stadium-${field.size}`;
  addCanvas(scene, key, cachedCanvas(`stadium-${field.size}`, () => drawStadium(field)));
  return key;
}

function drawStadium(field: Field): HTMLCanvasElement {
  const S = 2;
  const halfW = field.halfWidth + field.margin + STANDS_DEPTH;
  const halfH = field.halfHeight + field.margin + STANDS_DEPTH;
  const [element, ctx] = canvas(halfW * 2 * S, halfH * 2 * S);
  const toX = (x: number) => (x + halfW) * S;
  const toY = (y: number) => (y + halfH) * S;
  const grassW = field.halfWidth + field.margin;
  const grassH = field.halfHeight + field.margin;

  // Zemin: koyu beton
  const base = ctx.createRadialGradient(element.width / 2, element.height / 2, 0, element.width / 2, element.height / 2, element.width * 0.6);
  base.addColorStop(0, "#1b2a22");
  base.addColorStop(1, "#0a120e");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, element.width, element.height);

  // Kalabalık: sıra sıra renkli noktalar (formalar), arkaya doğru kararır
  const random = seeded(99);
  const shirtColors = ["#e5484d", "#3b82f6", "#f5f5f4", "#facc15", "#22c55e", "#f97316", "#a855f7", "#ec4899", "#94a3b8"];
  const rowGap = 7;
  const seatGap = 7;
  const boardGap = 26;
  for (let ring = 0; ring * rowGap < STANDS_DEPTH - boardGap; ring += 1) {
    const distance = boardGap + ring * rowGap;
    const shade = 1 - ring / ((STANDS_DEPTH - boardGap) / rowGap) * 0.55;
    const ringW = grassW + distance;
    const ringH = grassH + distance;
    const plot = (x: number, y: number) => {
      if (random() < 0.12) return; // boş koltuk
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
  const boards = [
    { text: "FOODY", bg: "#e5484d", fg: "#ffffff" },
    { text: "HALI SAHA", bg: "#0f172a", fg: "#facc15" },
    { text: "ETE", bg: "#3b82f6", fg: "#ffffff" },
    { text: "AFİYET OLSUN", bg: "#f5f5f4", fg: "#0f172a" },
    { text: "DÖNER LİGİ", bg: "#16a34a", fg: "#ffffff" },
  ];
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
  ctx.fillStyle = "#1d3b22";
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
  }

  // Güç balonu: parlak sabun köpüğü + şimşek
  {
    const B = POWERUPS.bubbleRadius * TEX;
    const size = B * 2 + 8 * TEX;
    const [element, ctx] = canvas(size, size);
    const c = size / 2;
    ctx.shadowColor = "rgba(250, 204, 21, 0.9)";
    ctx.shadowBlur = 4 * TEX;
    const fill = ctx.createRadialGradient(c - B * 0.3, c - B * 0.35, B * 0.05, c, c, B);
    fill.addColorStop(0, "rgba(255,255,255,0.85)");
    fill.addColorStop(0.35, "rgba(167, 139, 250, 0.35)");
    fill.addColorStop(0.8, "rgba(56, 189, 248, 0.4)");
    fill.addColorStop(1, "rgba(250, 204, 21, 0.85)");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(c, c, B, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.2 * TEX;
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.stroke();
    // Şimşek
    ctx.beginPath();
    ctx.moveTo(c + B * 0.12, c - B * 0.62);
    ctx.lineTo(c - B * 0.34, c + B * 0.08);
    ctx.lineTo(c - B * 0.02, c + B * 0.08);
    ctx.lineTo(c - B * 0.14, c + B * 0.62);
    ctx.lineTo(c + B * 0.36, c - B * 0.1);
    ctx.lineTo(c + B * 0.04, c - B * 0.1);
    ctx.closePath();
    ctx.fillStyle = "#fde047";
    ctx.fill();
    ctx.lineWidth = 0.6 * TEX;
    ctx.strokeStyle = "#a16207";
    ctx.stroke();
    addCanvas(scene, "hs-bubble", element);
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
    const [element, ctx] = canvas(8, 16);
    const gradient = ctx.createLinearGradient(0, 0, 0, 16);
    gradient.addColorStop(0, "#9be27a");
    gradient.addColorStop(1, "#2f7a2f");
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
    const [element, ctx] = canvas(10, 16);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 10, 16);
    addCanvas(scene, "hs-confetti", element);
  }
}
