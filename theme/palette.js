// Tailwind renk paleti için tek doğruluk kaynağı.
//
// - Varsayılan değerler `tailwindcss/colors`'tan gelir: Noel kapalıyken renkler Tailwind ile birebir aynıdır.
// - Noel rampaları, Tailwind'in aynı aile/ton renginin göreli ışıklılığını korur; yalnızca ton (H) ve
//   doygunluk (S) değişir. Böylece mevcut metin/arka plan çiftlerinin kontrastı bozulmaz.
// Hem `tailwind.config.js` hem testler bu dosyayı içe aktarır.
// Uzantı bilerek yazıldı: tailwindcss paketinde `exports` haritası yok, düz Node ESM uzantısız çözemez.
import colors from 'tailwindcss/colors.js';

/** Projede kullanılan tüm Tailwind renk aileleri. */
export const PALETTE_FAMILIES = [
  'slate', 'zinc', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal',
  'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose',
];

export const PALETTE_SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** @param {string} family @param {number} shade @returns {string} örn. "--c-indigo-600" */
export const colorVariable = (family, shade) => `--c-${family}-${shade}`;

/** @param {string} hex "#rrggbb" @returns {number[]} [r, g, b] (0-255) */
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** @param {number[]} rgb 0-255 (ondalık olabilir) @returns {string} "#rrggbb" */
const rgbToHex = (rgb) =>
  '#' + rgb.map((v) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0')).join('');

/** @param {string} hex @returns {string} "#4f46e5" -> "79 70 229" */
export const hexToTriplet = (hex) => hexToRgb(hex).join(' ');

/** @param {number[]} rgb 0-255 @returns {number} WCAG 2.x göreli ışıklılık */
const luminanceOfRgb = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** @param {string} hex @returns {number} */
export const relativeLuminance = (hex) => luminanceOfRgb(hexToRgb(hex));

/** @param {string} a @param {string} b @returns {number} WCAG 2.x kontrast oranı (1-21) */
export const contrastRatio = (a, b) => {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** @param {number[]} rgb 0-255 @returns {number} HSL doygunluğu (0-1) */
const hslSaturation = (rgb) => {
  const [r, g, b] = rgb.map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  return max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
};

/** @param {number} h derece @param {number} s 0-1 @param {number} l 0-1 @returns {number[]} [r, g, b] 0-255 */
const hslToRgb = (h, s, l) => {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const sector = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]];
  const m = l - c / 2;
  return sector[Math.min(5, Math.floor(hp))].map((v) => (v + m) * 255);
};

/** Sabit ton ve doygunlukta, göreli ışıklılığı `targetY` olan rengi ikili aramayla bulur. */
const colorWithLuminance = (targetY, hue, sat) => {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (luminanceOfRgb(hslToRgb(hue, sat, mid)) < targetY) lo = mid;
    else hi = mid;
  }
  return rgbToHex(hslToRgb(hue, sat, (lo + hi) / 2));
};

/** @type {Record<string, Record<number, string>>} */
const stockCache = {};
/** @type {Record<string, Record<number, string>>} */
const christmasCache = {};

/** Tailwind'in kendi rampası. @param {string} family @returns {Record<number, string>} */
export function stockRamp(family) {
  stockCache[family] ??= Object.fromEntries(PALETTE_SHADES.map((shade) => [shade, colors[family][shade]]));
  return stockCache[family];
}

// Noel rampa kuralları. `sat`: (Tailwind HSL doygunluğu, ton) -> yeni doygunluk (en fazla 1'e kırpılır).
const scaled = (k) => (stockSat) => stockSat * k;
const absolute = (light, mid, dark) => (_stockSat, shade) => (shade <= 300 ? light : shade <= 600 ? mid : dark);

const CHRISTMAS_TINTS = {
  slate: { hue: 146, sat: absolute(0.16, 0.10, 0.22) },   // kar / çam grisi (açık mod)
  zinc: { hue: 152, sat: absolute(0.08, 0.12, 0.28) },    // gece çamı (koyu mod)
  indigo: { hue: 352, sat: scaled(0.95) },                // kızılcık (ana renk)
  violet: { hue: 338, sat: scaled(0.9) },                 // şarap / böğürtlen
  purple: { hue: 312, sat: scaled(0.7) },                 // erik
  fuchsia: { hue: 334, sat: scaled(0.95) },
  pink: { hue: 346, sat: scaled(0.9) },
  rose: { hue: 343, sat: scaled(1) },                     // hata: ana kırmızıdan daha pembe
  red: { hue: 4, sat: scaled(1) },
  orange: { hue: 22, sat: scaled(0.9) },                  // bakır
  amber: { hue: 42, sat: scaled(0.95) },                  // pirinç altını
  yellow: { hue: 47, sat: scaled(0.95) },
  lime: { hue: 112, sat: scaled(0.55) },
  green: { hue: 140, sat: scaled(0.65) },
  emerald: { hue: 148, sat: scaled(0.75) },               // ladin yeşili (başarı)
  teal: { hue: 168, sat: scaled(0.75) },
  cyan: { hue: 158, sat: scaled(0.7) },                   // nane
  sky: { hue: 192, sat: scaled(0.55) },                   // buz
  blue: { hue: 176, sat: scaled(0.7) },
};

/** Noel rampası. @param {string} family @returns {Record<number, string>} */
export function christmasRamp(family) {
  if (!christmasCache[family]) {
    const { hue, sat } = CHRISTMAS_TINTS[family];
    christmasCache[family] = Object.fromEntries(
      PALETTE_SHADES.map((shade) => {
        const stockRgb = hexToRgb(stockRamp(family)[shade]);
        const targetSat = Math.min(1, sat(hslSaturation(stockRgb), shade));
        return [shade, colorWithLuminance(luminanceOfRgb(stockRgb), hue, targetSat)];
      }),
    );
  }
  return christmasCache[family];
}

/** @param {(family: string) => Record<number, string>} ramp */
const variablesOf = (ramp) =>
  Object.fromEntries(
    PALETTE_FAMILIES.flatMap((family) =>
      PALETTE_SHADES.map((shade) => [colorVariable(family, shade), hexToTriplet(ramp(family)[shade])]),
    ),
  );

/** Varsayılan (Tailwind) değişkenler: `--c-indigo-600` -> "79 70 229". */
export const stockVariables = () => variablesOf(stockRamp);

/** Noel değişkenleri: aynı anahtarlar, Noel üçlüleri. */
export const christmasVariables = () => variablesOf(christmasRamp);

/** Tailwind `theme.extend.colors` değeri: her ton bir değişkene bağlanır. */
export const paletteColors = () =>
  Object.fromEntries(
    PALETTE_FAMILIES.map((family) => [
      family,
      Object.fromEntries(
        PALETTE_SHADES.map((shade) => [shade, `rgb(var(${colorVariable(family, shade)}) / <alpha-value>)`]),
      ),
    ]),
  );
