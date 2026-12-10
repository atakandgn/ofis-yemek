import assert from "node:assert/strict";
import {
  PALETTE_FAMILIES, PALETTE_SHADES, colorVariable, hexToTriplet, relativeLuminance, contrastRatio,
  stockRamp, christmasRamp, stockVariables, christmasVariables, paletteColors,
} from "./palette.js";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hue = (hex: string) => {
  const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
};
const near = (a: number, b: number, eps: number) => Math.abs(a - b) <= eps;

// Yapı: 19 aile x 11 ton
assert.equal(PALETTE_FAMILIES.length, 19);
assert.deepEqual(PALETTE_SHADES, [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
assert.equal(colorVariable("indigo", 600), "--c-indigo-600");
assert.equal(Object.keys(stockVariables()).length, 209);
assert.equal(Object.keys(christmasVariables()).length, 209);
assert.deepEqual(Object.keys(christmasVariables()), Object.keys(stockVariables()));

// Elle türetilmiş değerler (Tailwind: indigo-600 = #4f46e5, slate-50 = #f8fafc)
assert.equal(hexToTriplet("#4f46e5"), "79 70 229");
assert.equal(stockVariables()["--c-indigo-600"], "79 70 229");
assert.equal(stockVariables()["--c-slate-50"], "248 250 252");
assert.equal(paletteColors().indigo[600], "rgb(var(--c-indigo-600) / <alpha-value>)");
assert.equal(paletteColors().zinc[950], "rgb(var(--c-zinc-950) / <alpha-value>)");

// WCAG yardımcıları bilinen değerlerle: beyaz 1, siyah 0, beyaz/siyah 21, #767676 beyaz üstünde ~4.54
assert.ok(near(relativeLuminance("#ffffff"), 1, 1e-9));
assert.ok(near(relativeLuminance("#000000"), 0, 1e-9));
assert.ok(near(contrastRatio("#ffffff", "#000000"), 21, 1e-9));
assert.ok(near(contrastRatio("#767676", "#ffffff"), 4.54, 0.02));

// Her Noel rampası 11 tonlu, #rrggbb ve Tailwind ile aynı göreli ışıklılıkta (kontrast eşliği)
for (const f of PALETTE_FAMILIES) {
  let previous = Infinity;
  for (const s of PALETTE_SHADES) {
    const hex = christmasRamp(f)[s];
    assert.match(hex, /^#[0-9a-f]{6}$/, `${f}-${s} biçimi`);
    const y = relativeLuminance(hex);
    const drift = Math.abs(y - relativeLuminance(stockRamp(f)[s]));
    assert.ok(drift <= 0.015, `${f}-${s} ışıklılık sapması ${drift}`);
    assert.ok(y <= previous + 1e-6, `${f}-${s} koyulaşmıyor`);
    previous = y;
  }
}

// Noel kimliği
const c600 = christmasRamp("indigo")[600];                                      // kızılcık
assert.ok(contrastRatio("#ffffff", c600) >= 4.5);                               // ana düğme metni AA
assert.ok(rgb(c600)[0] > rgb(c600)[1] * 2 && rgb(c600)[0] > rgb(c600)[2] * 2);  // kırmızı baskın
assert.ok(hue(c600) >= 345 && hue(c600) <= 359);
assert.ok(hue(christmasRamp("emerald")[500]) >= 135 && hue(christmasRamp("emerald")[500]) <= 160);
assert.ok(hue(christmasRamp("amber")[500]) >= 35 && hue(christmasRamp("amber")[500]) <= 50);
const snow = rgb(christmasRamp("slate")[50]);
const night = rgb(christmasRamp("zinc")[900]);
assert.ok(snow[1] >= snow[2] && snow[1] >= snow[0]);                            // açık zemin yeşile çalar
assert.ok(night[1] > night[0] && night[1] >= night[2]);                         // koyu zemin yeşil-siyah
assert.ok(contrastRatio(christmasRamp("slate")[900], christmasRamp("slate")[50]) >= 12);
const rose500 = hue(christmasRamp("rose")[500]);                                // hata, ana kırmızıdan daha pembe
assert.ok(rose500 > hue(c600) - 20 && rose500 < hue(c600));

console.log("palette: ok");
