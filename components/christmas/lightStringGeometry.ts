/**
 * Işık dizisi geometrisi: DOM'dan bağımsız saf fonksiyonlar. Çizim `LightString.tsx` içindedir.
 * Tel, sayfanın üstünde art arda sarkan yaylardan oluşur; ampuller telin altına eşit aralıkla asılır.
 */
export const LIGHT_STRING_HEIGHT = 28;
export const BULB_HEIGHT = 9;
export const BULB_COLORS = ["#e0364f", "#f2b632", "#2f9e6a", "#fff4d6"] as const;

/** Telin yay uçlarındaki yüksekliği (px). */
const ANCHOR_Y = 2;
/** Bir yayın ortasında telin ne kadar sarktığı (px). */
const SAG = 10;
/** Ampul soketinin telden uzaklığı (px). */
const SOCKET_GAP = 2;

export interface Bulb {
  x: number;
  /** Ampulün tele asıldığı yükseklik; gövde bundan `BULB_HEIGHT` kadar aşağı uzanır. */
  y: number;
  color: string;
  /** Yanıp sönme gecikmesi (sn). */
  delay: number;
}

export interface LightStringGeometry {
  width: number;
  height: number;
  /** SVG yolu: `M 0 2 Q cx cy x 2 Q ...` */
  path: string;
  bulbs: Bulb[];
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round2 = (value: number) => Number(value.toFixed(2));

/** Genişliğe göre ampul sayısı: 12-16. */
export function bulbCountFor(width: number): number {
  return clamp(Math.round(width / 80), 12, 16);
}

export function buildLightString(width: number): LightStringGeometry {
  if (!(width > 0)) return { width, height: LIGHT_STRING_HEIGHT, path: `M 0 ${ANCHOR_Y}`, bulbs: [] };

  const arcs = clamp(Math.round(width / 200), 2, 8);
  const arcWidth = width / arcs;
  // Kontrol noktası yay ortasında ve `2 * SAG` aşağıda: yayın en alt noktası ANCHOR_Y + SAG olur.
  const controlY = ANCHOR_Y + 2 * SAG;

  let path = `M 0 ${ANCHOR_Y}`;
  for (let k = 0; k < arcs; k++) {
    path += ` Q ${round2((k + 0.5) * arcWidth)} ${controlY} ${round2((k + 1) * arcWidth)} ${ANCHOR_Y}`;
  }

  const count = bulbCountFor(width);
  const bulbs: Bulb[] = Array.from({ length: count }, (_, i) => {
    const x = ((i + 0.5) * width) / count;
    // Yayın x'i parametreyle doğrusal artar (kontrol noktası ortada): t = yay içindeki konum.
    const t = (x % arcWidth) / arcWidth;
    const wireY = ANCHOR_Y + 4 * SAG * t * (1 - t);
    return {
      x: round2(x),
      y: round2(wireY + SOCKET_GAP),
      color: BULB_COLORS[i % BULB_COLORS.length],
      delay: round2((i * 0.37) % 2.4),
    };
  });

  return { width, height: LIGHT_STRING_HEIGHT, path, bulbs };
}
