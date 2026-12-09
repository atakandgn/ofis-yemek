/**
 * Kar yağışı benzetimi: DOM'dan bağımsız saf fonksiyonlar. Çizim `Snowfall.tsx` içindedir.
 */
export interface Flake {
  x: number;
  y: number;
  /** Yarıçap (px). Büyük tanecik daha hızlı düşer. */
  r: number;
  /** Düşüş hızı (px/sn). */
  vy: number;
  /** Yatay sallanma genliği (px/sn). */
  sway: number;
  phase: number;
  alpha: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Ekran alanıyla ölçeklenen tanecik sayısı: 30-90 (tipik masaüstünde ~65). */
export function flakeCountFor(width: number, height: number): number {
  return clamp(Math.round((width * height) / 20000), 30, 90);
}

export function createFlakes(count: number, width: number, height: number, random: () => number): Flake[] {
  return Array.from({ length: count }, () => {
    const r = 1 + random() * 2;
    return {
      r,
      x: random() * width,
      y: random() * height,
      vy: 18 + r * 14,
      sway: 6 + random() * 10,
      phase: random() * Math.PI * 2,
      alpha: 0.45 + random() * 0.45,
    };
  });
}

/** `dt` saniye ilerletir. Alttan çıkan yukarıdan (rastgele x ile), yandan çıkan karşı kenardan girer. */
export function stepFlakes(
  flakes: Flake[],
  dt: number,
  width: number,
  height: number,
  time: number,
  random: () => number,
): void {
  for (const f of flakes) {
    f.y += f.vy * dt;
    f.x += Math.sin(time * 0.8 + f.phase) * f.sway * dt;
    if (f.y > height + f.r) {
      f.y = -f.r;
      f.x = random() * width;
    }
    if (f.x < -f.r) f.x = width + f.r;
    else if (f.x > width + f.r) f.x = -f.r;
  }
}

/** Azaltılmış hareket istenen ya da sekmesi gizli kullanıcıda kar çizilmez. */
export function shouldAnimateSnow(input: { reducedMotion: boolean; hidden: boolean }): boolean {
  return !input.reducedMotion && !input.hidden;
}
