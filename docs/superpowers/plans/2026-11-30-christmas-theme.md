# Noel Teması Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** "Tema Rengi" seçicisinde açılışta seçili gelen, kar yağışı ve ışık dizisi içeren, tek sabitle açılıp kapanan bir Noel teması eklemek.

**Architecture:** Tailwind renk paleti CSS değişkenlerine bağlanır; varsayılan değerler Tailwind'inkiyle aynıdır, Noel `<html data-theme="christmas">` altındaki tek bir değişken bloğudur. `ThemeColorContext` `preset` (`"christmas"` | `"custom"`) taşır; Noel aktifken imleç, nokta ızgarası ve giriş arka planları devre dışı kalır, kar ve ışık dizisi `App.tsx`'ten bağlanır.

**Tech Stack:** React 19, Vite 6, Tailwind 3.4 (ESM yapılandırma), TypeScript 5.8, `node:assert` testleri (`node --import tsx`), Playwright (yalnızca doğrulama, depoya eklenmez).

**Spec:** `docs/superpowers/specs/2026-11-30-christmas-theme-design.md`

## Global Constraints

- Aç/kapat: `constants.ts` içinde `CHRISTMAS_THEME_ENABLED` (`true`/`false`). `false`: Noel seçeneği görünmez, Noel kodu çalışmaz, uygulama bugünkü haliyle açılır; kayıtlı Noel tercihi yok sayılır.
- Tarayıcı kaydı `themePreset` (`"christmas"` | `"custom"`); kayıt yoksa Noel. Son ton `themeHue` anahtarında saklı kalır.
- `<html data-theme="christmas">` ilk boyamadan önce (React render'dan önce) uygulanır.
- Noel kapalıyken ya da başka renk seçiliyken bugünkü görünümde hiçbir değişiklik olmaz (renkler birebir, efektler ve kayıtlı tercihler aynen).
- Noel renk rolleri: kızılcık (ana, `indigo` yuvası), şarap/böğürtlen (`violet`), çam yeşili yüzeyler (`slate`/`zinc` yeşile çekilir), pirinç altını (`amber`), ladin yeşili başarı (`emerald`); hata (`rose`/`red`) ana kırmızıdan daha pembe ve ayrışık. Hedef değerler: kızılcık `#c0213a`, şarap `#7d1730`, çam `#1f5c45`, altın `#e3a82b`, kar `#f6f9f6`, gece çamı `#0d1a15`.
- Kar: tıklamayı engellemez, sekme gizliyken durur, `prefers-reduced-motion` açıkken çizilmez; tanecik sayısı 30–90 (tipik ekranda ~70).
- Işık dizisi: 12–16 ampul (kırmızı, altın, yeşil, beyaz), yükseklik ≤ 28 px, `prefers-reduced-motion` açıkken sabit.
- Kontrast AA (≥ 4.5:1): Noel ramplarında her tonun göreli ışıklılığı Tailwind'inkiyle aynı kalır, böylece mevcut metin/arka plan çiftleri bozulmaz.
- Kapsam dışı: oyunların tuval çizimleri, arka uç, tarihe bağlı açılış, kar/ışık için kullanıcı anahtarı, yeni yazı tipi, yeni bağımlılık.
- Yeni bileşenler `components/christmas/` altında (Tailwind `content` bu klasörü tarar). Arayüz metinleri Türkçe.
- Her commit mesajı Türkçe; sonuna iki satır eklenir: `Co-Authored-By: Claude <noreply@anthropic.com>` ve `Claude-Session: https://claude.ai/code/session_01EKzSyeHQtM8u4vLccvFxx4`.

## Review Focus

1. Tarayıcı depolaması erişilemez ya da bozuk (`themeHue="abc"`, özel pencere): uygulama çökmez, Noel açık gelir, ton 234 olur. → Task 2
2. Bayrak `false` iken tarayıcıda `themePreset="christmas"` kayıtlı: Noel görünmez, eski görünüm gelir. → Task 2, Task 7
3. 320 px dar ve 3840×2160 geniş ekran: kar sayısı 30–90, ışık dizisinde ampuller üst üste binmez, yükseklik 28 px'i geçmez. → Task 3, Task 4
4. `prefers-reduced-motion` açık ve sekme gizli: kar çizilmez/durur, ışıklar sabit yanar. → Task 3, Task 4, Task 7
5. Noel'den çıkış: son ton geri gelir, kayıtlı imleç/gökkuşağı tercihleri korunur, mevcut `!important` ton CSS'i değişkenli sınıfları yine ezer; koyu mod geçişi `data-theme`'i silmez. → Task 7

---

### Task 1: Değişkenli Tailwind paleti ve Noel rampaları

**Files:**
- Create: `theme/palette.js`
- Create: `theme/palette.test.ts`
- Create: `tests/theme/tailwind-palette.test.ts`
- Modify: `tailwind.config.js`
- Modify: `package.json` (script `test:theme`)

**Interfaces:**
- Produces (`theme/palette.js`, ESM, JSDoc tipli; hem Tailwind yapılandırması hem testler içe aktarır):
  - `PALETTE_FAMILIES: string[]` — `slate zinc red orange amber yellow lime green emerald teal cyan sky blue indigo violet purple fuchsia pink rose` (19)
  - `PALETTE_SHADES: number[]` — `[50,100,200,300,400,500,600,700,800,900,950]`
  - `colorVariable(family: string, shade: number): string` — `"--c-indigo-600"`
  - `hexToTriplet(hex: string): string` — `"#4f46e5"` → `"79 70 229"`
  - `relativeLuminance(hex: string): number`, `contrastRatio(a: string, b: string): number` — WCAG 2.x
  - `stockRamp(family: string): Record<number, string>` — `tailwindcss/colors`'tan
  - `christmasRamp(family: string): Record<number, string>` — aynı biçim, Noel tonları
  - `stockVariables()`, `christmasVariables(): Record<string, string>` — 209 anahtar (`--c-<aile>-<ton>` → `"r g b"`)
  - `paletteColors(): Record<string, Record<number, string>>` — `indigo[600] === "rgb(var(--c-indigo-600) / <alpha-value>)"`

**Noel rampa kuralı:** her aile/ton için Tailwind'in aynı rengi alınır; göreli ışıklılığı korunacak şekilde ikili aramayla HSL `L` bulunur; ton (`H`) ve doygunluk (`S`) tablodan gelir (S en fazla 1; sonuç 8 bit `#rrggbb`). "×k" Tailwind rengin kendi HSL doygunluğunun çarpanıdır, "mutlak" sabit değerdir.

| aile | H | S |
|---|---|---|
| slate | 146 | mutlak: 50–300 → 0.16, 400–600 → 0.10, 700–950 → 0.22 |
| zinc | 152 | mutlak: 50–300 → 0.08, 400–600 → 0.12, 700–950 → 0.28 |
| indigo (kızılcık) | 352 | ×0.95 |
| violet (şarap) | 338 | ×0.90 |
| purple (erik) | 312 | ×0.70 |
| fuchsia | 334 | ×0.95 |
| pink | 346 | ×0.90 |
| rose (hata, pembe) | 343 | ×1.00 |
| red | 4 | ×1.00 |
| orange (bakır) | 22 | ×0.90 |
| amber (altın) | 42 | ×0.95 |
| yellow | 47 | ×0.95 |
| lime | 112 | ×0.55 |
| green | 140 | ×0.65 |
| emerald (başarı) | 148 | ×0.75 |
| teal | 168 | ×0.75 |
| cyan (nane) | 158 | ×0.70 |
| sky (buz) | 192 | ×0.55 |
| blue | 176 | ×0.70 |

- [ ] **Step 1: Bağımlılıkları kur ve başlangıç durumunu kaydet**

Run: `npm ci` (native derleme başarısız olursa `npm ci --ignore-scripts`; arka uç gerekmez). Sonra `npx tsc --noEmit 2>&1 | tail -3; npm run build 2>&1 | tail -3; npm run test:games; npm run test:profile; npm run test:orders` komutlarını (zincirleme `;` ile, biri başarısız olsa da devam etsin) çalıştırıp çıktıyı `$SCRATCH/baseline.txt` dosyasına yaz. `$SCRATCH=/tmp/claude-0/-home-user-ofis-yemek/8f72ac50-a5aa-5159-9aa3-e481149f1c59/scratchpad`.
Expected: her komutun sonucu kaydedilir; sonraki görevlerde başlangıçta olmayan yeni bir hata çıkmamalıdır.

- [ ] **Step 2: `theme/palette.test.ts` içinde başarısız testi yaz**

```ts
import assert from "node:assert/strict";
import colors from "tailwindcss/colors";
import { PALETTE_FAMILIES, PALETTE_SHADES, hexToTriplet, relativeLuminance, contrastRatio,
  stockRamp, christmasRamp, stockVariables, christmasVariables, paletteColors } from "./palette.js";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hue = (hex: string) => { const [r, g, b] = rgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360; };

assert.equal(PALETTE_FAMILIES.length, 19);
assert.deepEqual(PALETTE_SHADES, [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
assert.equal(hexToTriplet("#4f46e5"), "79 70 229");
assert.equal(Object.keys(stockVariables()).length, 209);
assert.equal(Object.keys(christmasVariables()).length, 209);
assert.equal(stockVariables()["--c-indigo-600"], hexToTriplet(colors.indigo[600]));
assert.equal(paletteColors().indigo[600], "rgb(var(--c-indigo-600) / <alpha-value>)");

for (const f of PALETTE_FAMILIES) for (const s of PALETTE_SHADES) {           // ışıklılık eşliği
  const drift = Math.abs(relativeLuminance(christmasRamp(f)[s]) - relativeLuminance(stockRamp(f)[s]));
  assert.ok(drift <= 0.015, `${f}-${s} ışıklılık sapması ${drift}`);
}
const c600 = christmasRamp("indigo")[600];                                     // kızılcık
assert.ok(contrastRatio("#ffffff", c600) >= 4.5);
assert.ok(rgb(c600)[0] > rgb(c600)[1] * 2 && rgb(c600)[0] > rgb(c600)[2] * 2);
assert.ok(hue(c600) >= 345 && hue(c600) <= 359);
assert.ok(hue(christmasRamp("emerald")[500]) >= 135 && hue(christmasRamp("emerald")[500]) <= 160);
assert.ok(hue(christmasRamp("amber")[500]) >= 35 && hue(christmasRamp("amber")[500]) <= 50);
const snow = rgb(christmasRamp("slate")[50]), night = rgb(christmasRamp("zinc")[900]);
assert.ok(snow[1] >= snow[2] && snow[1] >= snow[0]);                           // açık zemin yeşile çalar
assert.ok(night[1] > night[0] && night[1] >= night[2]);                        // koyu zemin yeşil-siyah
assert.ok(contrastRatio(christmasRamp("slate")[900], christmasRamp("slate")[50]) >= 12);
assert.ok(hue(christmasRamp("rose")[500]) > hue(c600) - 20 && hue(christmasRamp("rose")[500]) < hue(c600));  // hata, ana kırmızıdan daha pembe
console.log("palette: ok");
```

- [ ] **Step 3: Testin başarısız olduğunu doğrula**

Run: `node --import tsx theme/palette.test.ts`
Expected: FAIL, `Cannot find module './palette.js'`.

- [ ] **Step 4: `theme/palette.js` içinde yukarıdaki arayüzü uygula**

Tablodaki kural `christmasRamp` içinde uygulanır; ışıklılık eşleştirmesi için `L ∈ [0,1]` üzerinde ikili arama kullan (sabit `H`,`S` için ışıklılık `L` ile monoton artar). `stockRamp` `tailwindcss/colors` içindeki `[family]` nesnesini döner.

- [ ] **Step 5: Testin geçtiğini doğrula**

Run: `node --import tsx theme/palette.test.ts`
Expected: `palette: ok`. Eşik testleri (hue aralıkları) başarısız olursa ramp kurallarına değil, tablodaki ton/doygunluk değerlerine ince ayar yap.

- [ ] **Step 6: `tests/theme/tailwind-palette.test.ts` içinde başarısız derleme testini yaz**

`postcss` + `tailwindcss` ile iki derleme yap: (a) Tailwind'in varsayılan yapılandırması, (b) depo `tailwind.config.js` (her ikisinde `content: [{ raw: <sınıflar>, extension: "html" }]`, girdi `@tailwind base; @tailwind utilities;`). Doğrulamalar:

```ts
// 209 sınıf: bg-<aile>-<ton> → (a)'daki "rgb(r g b / var(--tw-bg-opacity" üçlüsü,
// (b)'de "rgb(var(--c-...) / var(--tw-bg-opacity" değişkeninin :root bloğundaki üçlüsüne eşit
assert.equal(resolvedRepoTriple(f, s), stockTriple(f, s));      // 209 kez
// (b) çıktısı iki blok içerir ve her birinde 209 değişken vardır
assert.match(repoCss, /:root\s*{[^}]*--c-indigo-600:\s*79 70 229/);
assert.match(repoCss, /:root\[data-theme="christmas"\]\s*{[^}]*--c-indigo-600:/);
// ton sisteminin kaçırdığı varyantlar artık değişkene bağlı
for (const v of ["--c-indigo-900", "--c-violet-500", "--c-indigo-400", "--c-rose-200", "--c-indigo-500"])
  assert.ok(repoCss.includes(v));          // dark:focus:ring-indigo-900 from-violet-500/40 via-indigo-400/60 divide-rose-200 fill-indigo-500
// xmas: ve dark:xmas: varyantı
assert.match(repoCss, /:root\[data-theme="christmas"\] \.xmas\\:bg-slate-50/);
assert.match(repoCss, /\.dark\\:xmas\\:bg-zinc-900/);
```

- [ ] **Step 7: Testin başarısız olduğunu doğrula**

Run: `node --import tsx tests/theme/tailwind-palette.test.ts`
Expected: FAIL (değişkenler/`xmas:` yok).

- [ ] **Step 8: `tailwind.config.js` içinde paleti ve eklentiyi bağla**

```js
import plugin from 'tailwindcss/plugin';
import { paletteColors, stockVariables, christmasVariables } from './theme/palette.js';
// theme.extend.colors = paletteColors(); mevcut darkMode/content aynen kalır.
// plugins: [plugin(({ addBase, addVariant }) => {
//   addBase({ ':root': stockVariables(), ':root[data-theme="christmas"]': christmasVariables() });
//   addVariant('xmas', ':root[data-theme="christmas"] &');
// })]
```

- [ ] **Step 9: Testlerin geçtiğini doğrula ve `test:theme` komutunu ekle**

`package.json` içine `"test:theme": "node --import tsx theme/palette.test.ts && node --import tsx tests/theme/tailwind-palette.test.ts"` ekle. Sonraki görevler kendi test dosyalarını bu komuta ekler.
Run: `npm run test:theme && npx tsc --noEmit 2>&1 | tail -3 && npm run build 2>&1 | tail -3`
Expected: iki test de `ok`; `tsc` ve `build` Step 1'deki başlangıçla aynı.

- [ ] **Step 10: Commit**

```bash
git add theme tests/theme tailwind.config.js package.json
git commit -m "Noel: Tailwind paletini CSS değişkenlerine bağla, Noel rampalarını ekle"
```

---

### Task 2: Tercih mantığı, bayrak ve ThemeColorContext

**Files:**
- Modify: `constants.ts`
- Create: `utils/themePreset.ts`, `utils/themePreset.test.ts`
- Modify: `context/ThemeColorContext.tsx`, `index.tsx`, `package.json` (`test:theme`'e ekle)

**Interfaces:**
- Produces (`constants.ts`): `export const CHRISTMAS_THEME_ENABLED = true;` (açıklama satırı: `false` yapınca Noel tamamen kapanır)
- Produces (`utils/themePreset.ts`):
  - `type ThemePreset = "christmas" | "custom"`; `THEME_PRESET_STORAGE_KEY = "themePreset"`; `THEME_HUE_STORAGE_KEY = "themeHue"`; `DEFAULT_THEME_HUE = 234`
  - `resolveThemePreset(input: { enabled: boolean; stored: string | null }): ThemePreset`
  - `parseStoredHue(stored: string | null): number` — 0–359 tamsayı, aksi halde 234
  - `applyThemeAttribute(root: { dataset: Record<string, string | undefined> }, preset: ThemePreset): void`
  - `readStored(key: string): string | null` ve `writeStored(key: string, value: string): void` — `localStorage` yoksa ya da hata verirse asla fırlatmaz
- Produces (`useThemeColor()`): `{ hue: number; setHue(h: number): void; preset: ThemePreset; isChristmas: boolean; christmasAvailable: boolean; selectChristmas(): void }`

- [ ] **Step 1: `utils/themePreset.test.ts` içinde başarısız testi yaz**

```ts
assert.equal(resolveThemePreset({ enabled: true, stored: null }), "christmas");
assert.equal(resolveThemePreset({ enabled: true, stored: "christmas" }), "christmas");
assert.equal(resolveThemePreset({ enabled: true, stored: "custom" }), "custom");
assert.equal(resolveThemePreset({ enabled: true, stored: "bozuk" }), "christmas");
assert.equal(resolveThemePreset({ enabled: false, stored: null }), "custom");
assert.equal(resolveThemePreset({ enabled: false, stored: "christmas" }), "custom");
assert.equal(parseStoredHue(null), 234);  assert.equal(parseStoredHue("abc"), 234);
assert.equal(parseStoredHue("400"), 234); assert.equal(parseStoredHue("-5"), 234);
assert.equal(parseStoredHue("0"), 0);     assert.equal(parseStoredHue("359"), 359);
const root = { dataset: {} as Record<string, string | undefined> };
applyThemeAttribute(root, "christmas"); assert.equal(root.dataset.theme, "christmas");
applyThemeAttribute(root, "custom");    assert.equal("theme" in root.dataset, false);
// depolama yok / hata veriyor
assert.equal(readStored("themePreset"), null);                       // Node'da localStorage yok
Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("blocked"); } });
assert.equal(readStored("themePreset"), null);
assert.doesNotThrow(() => writeStored("themePreset", "custom"));
console.log("themePreset: ok");
```

- [ ] **Step 2: Başarısızlığı doğrula**

Run: `node --import tsx utils/themePreset.test.ts`
Expected: FAIL, modül bulunamadı.

- [ ] **Step 3: `utils/themePreset.ts` içinde arayüzü uygula; `constants.ts` içine bayrağı ekle**

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `node --import tsx utils/themePreset.test.ts`
Expected: `themePreset: ok`.

- [ ] **Step 5: `ThemeColorContext.tsx` içinde sağlayıcıyı güncelle**

Kurallar: başlangıç `preset = resolveThemePreset({ enabled: CHRISTMAS_THEME_ENABLED, stored: readStored(THEME_PRESET_STORAGE_KEY) })`, `hue = parseStoredHue(readStored(THEME_HUE_STORAGE_KEY))`. `setHue(h)` ton ve `preset="custom"` yazar (ikisini de saklar). `selectChristmas()` bayrak kapalıysa hiçbir şey yapmaz; açıksa `preset="christmas"` yazar ve saklar. `[preset, hue]` efekti: `applyThemeAttribute(document.documentElement, preset)`; `#dynamic-theme-colors` stil öğesi Noel'de boş (`""`), aksi halde `generateCSS(hue)`. `isChristmas = preset === "christmas"`, `christmasAvailable = CHRISTMAS_THEME_ENABLED`. Sağlayıcı dışındaki varsayılan bağlam değeri: `christmasAvailable:false`, `preset:"custom"`. Mevcut `generateCSS` ve dışa aktarımlar değişmez.

- [ ] **Step 6: `index.tsx` içinde ilk boyamadan önce özniteliği uygula**

`createRoot` çağrısından önce: `applyThemeAttribute(document.documentElement, resolveThemePreset({ enabled: CHRISTMAS_THEME_ENABLED, stored: readStored(THEME_PRESET_STORAGE_KEY) }))`.

- [ ] **Step 7: Doğrula ve commit**

`package.json` `test:theme` satırına `&& node --import tsx utils/themePreset.test.ts` ekle.
Run: `npm run test:theme && npx tsc --noEmit 2>&1 | tail -3`
Expected: testler `ok`, `tsc` başlangıçla aynı.

```bash
git add constants.ts utils context index.tsx package.json
git commit -m "Noel: açma/kapama bayrağı, tema tercihi mantığı ve bağlam"
```

---

### Task 3: Kar yağışı

**Files:**
- Create: `components/christmas/snowfall.ts`, `components/christmas/snowfall.test.ts`, `components/christmas/Snowfall.tsx`
- Modify: `package.json` (`test:theme`)

**Interfaces:**
- Produces (`snowfall.ts`):
  - `interface Flake { x: number; y: number; r: number; vy: number; sway: number; phase: number; alpha: number }`
  - `flakeCountFor(width: number, height: number): number` — `clamp(round(width*height/20000), 30, 90)`
  - `createFlakes(count: number, width: number, height: number, random: () => number): Flake[]` — `r ∈ [1,3]`, `x ∈ [0,width]`, `y ∈ [0,height]`
  - `stepFlakes(flakes: Flake[], dt: number, width: number, height: number, time: number, random: () => number): void` — aşağı iner, yatayda sallanır; alttan çıkan `y = -r` ile yukarıdan, yandan çıkan karşı kenardan girer
  - `shouldAnimateSnow(input: { reducedMotion: boolean; hidden: boolean }): boolean`
- Produces (`Snowfall.tsx`): varsayılan dışa aktarım `React.FC`.

- [ ] **Step 1: `snowfall.test.ts` içinde başarısız testi yaz**

```ts
assert.equal(flakeCountFor(320, 480), 30);
assert.equal(flakeCountFor(1440, 900), 65);
assert.equal(flakeCountFor(3840, 2160), 90);
const seeded = (s: number) => () => (s = (s * 48271) % 2147483647) / 2147483647;
const a = createFlakes(65, 1440, 900, seeded(7)), b = createFlakes(65, 1440, 900, seeded(7));
assert.deepEqual(a, b);
assert.equal(a.length, 65);
assert.ok(a.every((f) => f.r >= 1 && f.r <= 3 && f.x >= 0 && f.x <= 1440 && f.y >= 0 && f.y <= 900));
const y0 = a[0].y; stepFlakes(a, 0.5, 1440, 900, 0, seeded(3));
assert.ok(a[0].y > y0 || a[0].y < 0);                                   // indi ya da yukarıdan yeniden girdi
const f = createFlakes(80, 320, 480, seeded(9));
for (let i = 0; i < 10_000; i++) stepFlakes(f, 1 / 60, 320, 480, i / 60, seeded(i + 1));
assert.ok(f.every((x) => x.y >= -x.r && x.y <= 480 + x.r && x.x >= -x.r && x.x <= 320 + x.r));
assert.equal(shouldAnimateSnow({ reducedMotion: false, hidden: false }), true);
assert.equal(shouldAnimateSnow({ reducedMotion: true, hidden: false }), false);
assert.equal(shouldAnimateSnow({ reducedMotion: false, hidden: true }), false);
console.log("snowfall: ok");
```

- [ ] **Step 2: Başarısızlığı doğrula**

Run: `node --import tsx components/christmas/snowfall.test.ts`
Expected: FAIL, modül bulunamadı.

- [ ] **Step 3: `snowfall.ts` içinde arayüzü uygula**

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `node --import tsx components/christmas/snowfall.test.ts`
Expected: `snowfall: ok`.

- [ ] **Step 5: `Snowfall.tsx` bileşenini yaz**

`<canvas data-testid="xmas-snow" aria-hidden className="pointer-events-none fixed inset-0 z-[40]">`. DPR en fazla 2; `requestAnimationFrame` döngüsünde `dt` en fazla 0.05 s; `resize`, `visibilitychange` ve `(prefers-reduced-motion: reduce)` değişimini dinler, `shouldAnimateSnow` false ise döngü çalışmaz ve tuval temizlenir; unmount'ta dinleyiciler ve döngü iptal edilir. Tanecik: beyaz, `alpha` ile; `document.documentElement` `dark` sınıfı yoksa `shadowColor "rgba(120,160,185,0.85)"`, `shadowBlur 3` (beyaz zeminde kaybolmasın).

- [ ] **Step 6: Doğrula ve commit**

`package.json` `test:theme` satırına `&& node --import tsx components/christmas/snowfall.test.ts` ekle.
Run: `npm run test:theme && npx tsc --noEmit 2>&1 | tail -3`
Expected: `ok`, `tsc` başlangıçla aynı.

```bash
git add components/christmas package.json
git commit -m "Noel: hafif kar yağışı bileşeni"
```

---

### Task 4: Işık dizisi, efekt girişi ve genel stiller

**Files:**
- Create: `components/christmas/lightStringGeometry.ts`, `lightStringGeometry.test.ts`, `LightString.tsx`, `ChristmasEffects.tsx`, `christmas.css`
- Modify: `App.tsx`, `package.json` (`test:theme`)

**Interfaces:**
- Consumes: `useThemeColor()` → `{ hue, isChristmas }` (Task 2); `Snowfall` (Task 3).
- Produces (`lightStringGeometry.ts`):
  - `LIGHT_STRING_HEIGHT = 28`, `BULB_HEIGHT = 9`, `BULB_COLORS = ["#e0364f", "#f2b632", "#2f9e6a", "#fff4d6"]`
  - `interface Bulb { x: number; y: number; color: string; delay: number }`
  - `interface LightStringGeometry { width: number; height: number; path: string; bulbs: Bulb[] }`
  - `bulbCountFor(width: number): number` — `clamp(round(width/80), 12, 16)`
  - `buildLightString(width: number): LightStringGeometry` — tel `y=2`'den başlar; her yay bir `Q` parçasıdır (`"M 0 2" + " Q cx cy x 2"…`, sayılar 2 ondalık); ampuller telin altına eşit aralıkla asılır; renkler `BULB_COLORS` sırasıyla döner; `delay = (i * 0.37) % 2.4`
- Produces: `LightString.tsx` ve `ChristmasEffects.tsx` varsayılan dışa aktarımlar (`ChristmasEffects` = `Snowfall` + `LightString`); `LightString` kökü `data-testid="xmas-lights"`, ampuller `class="xmas-bulb"`.

- [ ] **Step 1: `lightStringGeometry.test.ts` içinde başarısız testi yaz**

```ts
assert.deepEqual([320, 1024, 1920, 3840].map(bulbCountFor), [12, 13, 16, 16]);
for (const w of [320, 768, 1440, 3840]) {
  const g = buildLightString(w);
  assert.equal(g.width, w); assert.equal(g.height, 28);
  assert.equal(g.bulbs.length, bulbCountFor(w));
  assert.ok(g.path.startsWith("M 0 2 Q ") && g.path.endsWith(` ${w} 2`));
  assert.ok(g.bulbs.every((b) => b.x > 0 && b.x < w && b.y >= 0 && b.y + 9 <= 28));
  assert.ok(g.bulbs.every((b, i) => i === 0 || b.x > g.bulbs[i - 1].x));
  assert.ok(g.bulbs.every((b, i) => b.color === BULB_COLORS[i % 4] && b.delay >= 0 && b.delay < 2.4));
}
const narrow = buildLightString(320).bulbs;
assert.ok(narrow.every((b, i) => i === 0 || b.x - narrow[i - 1].x >= 18));   // dar ekranda üst üste binmez
assert.deepEqual(buildLightString(1440), buildLightString(1440));
console.log("lightString: ok");
```

- [ ] **Step 2: Başarısızlığı doğrula**

Run: `node --import tsx components/christmas/lightStringGeometry.test.ts`
Expected: FAIL, modül bulunamadı.

- [ ] **Step 3: `lightStringGeometry.ts` içinde arayüzü uygula** (yay sayısı `clamp(round(width/200), 2, 8)`; ampul `y`'si telin o `x`'teki yüksekliği + 2)

- [ ] **Step 4: Testin geçtiğini doğrula**

Run: `node --import tsx components/christmas/lightStringGeometry.test.ts`
Expected: `lightString: ok`.

- [ ] **Step 5: Bileşenleri ve `christmas.css` dosyasını yaz**

- `LightString.tsx`: pencere genişliğini `resize` ile izler (`requestAnimationFrame` ile seyreltilmiş), `buildLightString(width)` sonucundan `<svg>` çizer (`fixed top-0 left-0 z-[60] pointer-events-none`, `viewBox` gerçek genişlik, tel ince koyu çizgi, ampuller `<ellipse>` + soket); ampul rengi `style={{ "--bulb": color, animationDelay: `${delay}s` }}`.
- `ChristmasEffects.tsx`: `<><Snowfall /><LightString /></>`.
- `christmas.css` (hepsi `:root[data-theme="christmas"]` ile sınırlı): `.xmas-bulb` için `@keyframes xmas-twinkle` (opaklık 0.55↔1, `drop-shadow(0 0 4px var(--bulb))`, 2.4 s) ve `@media (prefers-reduced-motion: reduce) { .xmas-bulb { animation: none; opacity: 1 } }`; `react-toastify` değişkenleri (`--toastify-color-success/error/info/warning` palete, `--toastify-color-progress-light/dark` kırmızı→altın→yeşil gradyan); kaydırma çubuğu (`::-webkit-scrollbar-thumb` `rgb(var(--c-slate-300))`, koyu modda `rgb(var(--c-zinc-600))`, hover `rgb(var(--c-amber-500)) !important`; `* { scrollbar-color }` aynı değerlerle); `.challenge-cta` kutu gölgesi/halka renkleri kızılcık ve altına çekilir.

- [ ] **Step 6: CSS denetimini teste ekle ve çalıştır**

`lightStringGeometry.test.ts` sonuna ekle (CSS dosyası Step 5'te yazıldı, bu bir karakterizasyon denetimidir):

```ts
const css = readFileSync(new URL("./christmas.css", import.meta.url), "utf8");
assert.match(css, /:root\[data-theme="christmas"\]/);
assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.xmas-bulb[\s\S]*animation:\s*none/);
```

Run: `node --import tsx components/christmas/lightStringGeometry.test.ts`
Expected: `lightString: ok`.

- [ ] **Step 7: `App.tsx` içinde bağla**

`import './components/christmas/christmas.css';` (`index.css`'ten sonra). `const ChristmasEffects = lazy(() => import('./components/christmas/ChristmasEffects'));`. `AppRoutes` içinde `const { hue, isChristmas } = useThemeColor();`; `SplashCursor` koşulu `cursorAnimationEnabled && !isChristmas`; `{isChristmas && <Suspense fallback={null}><ChristmasEffects /></Suspense>}` (`ToastContainer`'dan sonra).

- [ ] **Step 8: Doğrula ve commit**

`package.json` `test:theme` satırına `&& node --import tsx components/christmas/lightStringGeometry.test.ts` ekle.
Run: `npm run test:theme && npx tsc --noEmit 2>&1 | tail -3 && npm run build 2>&1 | tail -3`
Expected: `ok`; `tsc` ve `build` başlangıçla aynı.

```bash
git add components/christmas App.tsx package.json
git commit -m "Noel: ışık dizisi, efekt girişi, toast/kaydırma çubuğu stilleri; Noel'de imleç efekti kapalı"
```

---

### Task 5: Renk seçici, sipariş sayfası, konfeti ve şapka

**Files:**
- Create: `utils/themedConfetti.ts`, `utils/themedConfetti.test.ts`, `components/christmas/SantaHat.tsx`
- Modify: `components/ColorPicker.tsx`, `pages/OrderPage.tsx`, `components/CountdownTimer.tsx`, `components/BossBattleModal.tsx`, `components/HungerBossGame.tsx`, `package.json` (`test:theme`)

**Interfaces:**
- Consumes: `useThemeColor()` → `{ hue, setHue, isChristmas, christmasAvailable, selectChristmas }` (Task 2).
- Produces (`utils/themedConfetti.ts`):
  - `CHRISTMAS_CONFETTI_COLORS = ["#c0213a", "#2f9e6a", "#f2b632", "#ffffff"]`
  - `themedConfettiColors(defaults: string[], root?: ThemeRoot): string[]` ve `themedConfettiColors(defaults?: undefined, root?: ThemeRoot): string[] | undefined` (iki aşırı yükleme; `ThemeRoot = { dataset: Record<string, string | undefined> }`) — `root` verilmezse `document.documentElement` (Node'da `document` yoksa Noel değildir); `dataset.theme === "christmas"` ise Noel renkleri, değilse `defaults` aynen
- Produces: `SantaHat.tsx` varsayılan dışa aktarım `React.FC<{ className?: string }>` (satır içi SVG, `aria-hidden`).

- [ ] **Step 1: `utils/themedConfetti.test.ts` içinde başarısız testi yaz**

```ts
const xmas = { dataset: { theme: "christmas" } }, plain = { dataset: {} };
assert.deepEqual(themedConfettiColors(["#10b981"], xmas), CHRISTMAS_CONFETTI_COLORS);
assert.deepEqual(themedConfettiColors(undefined, xmas), CHRISTMAS_CONFETTI_COLORS);
assert.deepEqual(themedConfettiColors(["#10b981"], plain), ["#10b981"]);
assert.equal(themedConfettiColors(undefined, plain), undefined);
assert.equal(themedConfettiColors(undefined), undefined);                 // Node'da document yok
console.log("themedConfetti: ok");
```

- [ ] **Step 2: Başarısızlığı doğrula**

Run: `node --import tsx utils/themedConfetti.test.ts`
Expected: FAIL, modül bulunamadı.

- [ ] **Step 3: `utils/themedConfetti.ts` içinde uygula ve testi geçir**

Run: `node --import tsx utils/themedConfetti.test.ts`
Expected: `themedConfetti: ok`.

- [ ] **Step 4: Konfeti çağrılarını güncelle**

Beş yerde `colors` değeri `themedConfettiColors(...)` üzerinden geçer: `pages/OrderPage.tsx` içindeki `defaults` nesnesine (~satır 478) `colors: themedConfettiColors()` eklenir (canvas-confetti `undefined` rengi varsayılana düşürür); `components/CountdownTimer.tsx:146` `const colors = themedConfettiColors([...mevcut dizi])`; `components/BossBattleModal.tsx:130` ve `:139` ile `components/HungerBossGame.tsx:141` içindeki `colors: [...]` değerleri `themedConfettiColors([...])` ile sarılır. Noel dışında davranış aynıdır.

- [ ] **Step 5: `ColorPicker.tsx` içine Noel satırını ekle**

`christmasAvailable` iken "Hazır Renkler"in üstünde tam genişlikte düğme: `aria-pressed={isChristmas}`, lucide `TreePine` simgesi, metin "Noel", alt metin "Kar yağışı ve ışık dizisiyle", renk şeridi `linear-gradient(90deg, #c0213a, #e3a82b, #2f9e6a)`; tıklayınca `selectChristmas()`. Noel seçiliyken: tetikleyici düğmedeki daire ve başlık rozeti aynı şeridi gösterir, başlık adı "Noel" olur; hazır renk karelerinde seçili işareti `!isChristmas && color.hue === hue` ile verilir. Kaydırıcı ve kareler `setHue` çağırır (Noel'den çıkarır).

- [ ] **Step 6: `OrderPage.tsx` içinde Noel davranışını ekle**

`const { isChristmas } = useThemeColor();`. (a) `DotGrid` kapsayıcı `div`'i yalnızca `!isChristmas` iken çizilir. (b) İmleç ve gökkuşağı düğmeleri `disabled={isChristmas}` olur (gökkuşağında `!cursorAnimationEnabled || isChristmas`), açık/kapalı görünümü `cursorAnimationEnabled && !isChristmas` ile hesaplanır, devre dışı stil mevcut gökkuşağı düğmesindeki `disabled:` sınıflarıyla aynıdır; ipucu metinleri: "Noel temasında imleç efekti kapalı", "Noel temasında gökkuşağı modu kapalı". Kayıtlı tercihler değiştirilmez. (c) Logo: yalnızca `isChristmas` iken `<img>` ile `<SantaHat className="pointer-events-none absolute -left-1 -top-3 h-9 w-9 -rotate-12" />` birlikte bir `relative` kapsayıcıya sarılır; aksi halde `<img>` bugünkü gibi sarmalayıcısız kalır (Noel dışında DOM değişmez). Konum ekran görüntüsünde düzgün durmazsa Task 7'de ayarlanır ya da şapka çıkarılır.

- [ ] **Step 7: Doğrula ve commit**

`package.json` `test:theme` satırına `&& node --import tsx utils/themedConfetti.test.ts` ekle.
Run: `npm run test:theme && npx tsc --noEmit 2>&1 | tail -3 && npm run build 2>&1 | tail -3`
Expected: `ok`; `tsc` ve `build` başlangıçla aynı.

```bash
git add utils components pages package.json
git commit -m "Noel: renk seçicide Noel seçeneği, sipariş sayfasında efektler kapalı, Noel konfetisi ve şapka"
```

---

### Task 6: Giriş/kayıt/profil arka planı ve sabit renkler

**Files:**
- Create: `components/christmas/ChristmasBackdrop.tsx`, `tests/theme/hardcoded-colors.test.ts`
- Modify: `pages/LoginPage.tsx`, `pages/RegisterPage.tsx`, `components/ProfileCompletionModal.tsx`, `components/HungerBossGame.tsx`, `pages/OrderPage.tsx`, `components/games/RewardWheelModal.tsx`, `package.json` (`test:theme`)

**Interfaces:**
- Consumes: `useThemeColor().isChristmas` (Task 2); `xmas:` varyantı (Task 1).
- Produces: `ChristmasBackdrop.tsx` varsayılan dışa aktarım `React.FC` (`absolute inset-0`, `aria-hidden`; `bg-gradient-to-b from-zinc-950 via-zinc-900 to-emerald-950` ve iki bulanık parıltı `bg-indigo-500/20`, `bg-amber-400/10`; WebGL yok).

- [ ] **Step 1: `tests/theme/hardcoded-colors.test.ts` içinde başarısız testi yaz**

`pages/LoginPage.tsx`, `pages/RegisterPage.tsx`, `components/HungerBossGame.tsx` dosyalarını oku; hiçbirinde Tailwind'in sabit indigo/violet onaltılıklarından (`#818cf8`, `#6366f1`, `#8b5cf6`, büyük/küçük harf fark etmez) biri bulunmamalı. `components/games/RewardWheelModal.tsx` içinde `bg-[#070817]`, `bg-[#0b0d22]`, `bg-[#11142b]`, `bg-[#171a38]`, `bg-[#15182f]` geçen her satırda aynı satırda bir `xmas:bg-[` sınıfı da bulunmalı; `pages/OrderPage.tsx` içinde `dark:bg-[#151722]` geçen her satırda `dark:xmas:bg-[` bulunmalı.

- [ ] **Step 2: Başarısızlığı doğrula**

Run: `node --import tsx tests/theme/hardcoded-colors.test.ts`
Expected: FAIL (Login/Register/HungerBoss'ta sabit onaltılık var, `xmas:` sınıfları yok).

- [ ] **Step 3: `ChristmasBackdrop.tsx` bileşenini yaz; Login/Register/Profil sayfalarında kullan**

`LoginPage.tsx`/`RegisterPage.tsx`: `{isChristmas ? <ChristmasBackdrop /> : <Background />}`. `ProfileCompletionModal.tsx`: `LightRays` yalnızca `!isChristmas` iken, aksi halde `<ChristmasBackdrop />`. Koşul dışındaki her şey (karartma katmanı, kart) aynen kalır.

- [ ] **Step 4: Sabit onaltılıkları değişkenli ifadelere çevir**

`LoginPage.tsx:205` ve `RegisterPage.tsx:286` conic gradyanında `#8b5cf6` → `rgb(var(--c-violet-500))`, `#6366f1` → `rgb(var(--c-indigo-500))`; `HungerBossGame.tsx:406` içinde `#818cf8` → `rgb(var(--c-indigo-400))` (Noel dışında renk birebir aynıdır).

- [ ] **Step 5: `xmas:` düzeltmelerini ekle**

- `OrderPage.tsx:802` ("spun" ödül düğmesi): mevcut `from-cyan-500 to-indigo-600` yanına `xmas:from-emerald-500 xmas:to-teal-700` (yeşil→kırmızı çamurlaşmasın).
- `OrderPage.tsx:1244-1245`: her `dark:bg-[#151722]` yanına `dark:xmas:bg-[#0d1a15]` (aynı satırdaki `/95` kullanımına uygun şekilde `…/95`).
- `RewardWheelModal.tsx`: `#070817`→`xmas:bg-[#08120e]`, `#0b0d22`→`xmas:bg-[#0d1a15]`, `#11142b`→`xmas:bg-[#12241d]`, `#171a38`→`xmas:bg-[#183128]`, `#15182f`→`xmas:bg-[#13271f]`. `border-[#f7d66b]` (altın) ve `HeadBallGame` (zaten yeşil) değişmez.
- Çapraz gradyan taraması: `grep -rnE "(from|via)-(cyan|sky|blue|teal|emerald)-[0-9]+[^\"'\`]*to-(indigo|violet|purple|fuchsia|rose|amber|orange|pink|red)-[0-9]+" pages components` çıktısındaki kalan satırlar yalnızca `components/games/*` (kapsam dışı) ya da düşük opaklıklı `CountdownTimer` çubukları olmalı.

- [ ] **Step 6: Testin geçtiğini doğrula**

Run: `node --import tsx tests/theme/hardcoded-colors.test.ts`
Expected: `hardcoded-colors: ok`.

- [ ] **Step 7: Doğrula ve commit**

`package.json` `test:theme` satırına `&& node --import tsx tests/theme/hardcoded-colors.test.ts` ekle.
Run: `npm run test:theme && npx tsc --noEmit 2>&1 | tail -3 && npm run build 2>&1 | tail -3`
Expected: `ok`; `tsc` ve `build` başlangıçla aynı.

```bash
git add components pages tests/theme package.json
git commit -m "Noel: giriş/kayıt/profil arka planı ve sabit renklerin Noel uyumu"
```

---

### Task 7: Tarayıcı doğrulaması, ince ayar, README ve gönderim

**Files:**
- Modify: `README.md` (bölüm 6, "Veri Dizini"nden sonra `### Noel Teması`: bayrağın yeri, `false` etkisi, tarayıcı kaydı; üç-dört satır)
- Doğrulama betiği ve ekran görüntüleri: `$SCRATCH` altında (depoya eklenmez)

**Interfaces:**
- Consumes: `data-testid="xmas-snow"`, `data-testid="xmas-lights"`, `html[data-theme="christmas"]`, `localStorage.themePreset`/`themeHue`, seçicideki `aria-pressed` Noel düğmesi.

- [ ] **Step 1: Uygulamayı çalıştır ve Playwright betiğini yaz**

`npm run client -- --host 127.0.0.1 --port 4173` arka planda. `$SCRATCH/xmas-verify.mjs`: Playwright'ı `createRequire(import.meta.url)("playwright")` ile yükle (kurulu genel paket), `page.route` ile `http://10.3.0.208:3001/**` isteklerini taklit et (`/auth/me` oturum açmış kullanıcı döner; diğer uçlar `[]`/`{}`; SSE isteği iptal). Bileşen kodundaki beklenen veri biçimleri için `services/*.ts` oku.

- [ ] **Step 2: Doğrulamaları çalıştır**

| # | Durum | Beklenen |
|---|---|---|
| 1 | Boş depolama, `/login` | `html[data-theme="christmas"]`; `xmas-snow` ve `xmas-lights` var; `SplashCursor` tuvali yok |
| 2 | `/` (taklit oturum) | Seçici açılınca Noel düğmesi `aria-pressed="true"`; imleç ve gökkuşağı düğmeleri `disabled`; `DotGrid` tuvali yok; `.bg-indigo-600` öğesinin rengi kırmızı baskın (R > 2·G ve R > 2·B) |
| 3 | Seçicide başka bir renk (ton 120) | `data-theme` yok; `localStorage.themePreset === "custom"`; `.bg-indigo-600` hesaplanan rengi `hsl(120, 67%, 44%)`'e eşit; imleç düğmesi etkin ve kayıtlı `cursorAnimation` değerini gösterir; `DotGrid` geri gelir; kar/ışık yok |
| 4 | Sayfayı yenile | `custom` kalır; `themePreset` silinip yenilenince Noel gelir |
| 5 | Koyu moda geç | `data-theme` kalır; ekran görüntüsü alınır |
| 6 | `emulateMedia({ reducedMotion: "reduce" })` | Kar tuvali çizilmiyor ya da hareketsiz; `.xmas-bulb` `animation-name: none` |
| 7 | 320×640 ve 3840×2160 görünüm | `xmas-lights` yüksekliği ≤ 28 px; yatay kaydırma çubuğu oluşmaz |
| 8 | Bayrak kapalı (`constants.ts` geçici `false`, doğrulama sonrası geri alınır) + `themePreset="christmas"` kayıtlı | Noel düğmesi yok; `data-theme` yok; kar/ışık yok |
| 9 | Eşdeğerlik: `git worktree add $SCRATCH/base 799ed35` + `node_modules` bağlantısı, ikinci Vite portu | Bayrak kapalıyken ve `custom` seçiliyken `/login`, `/` için tüm öğelerin hesaplanan `color`/`backgroundColor`/`borderTopColor` dökümü `799ed35` ile aynı |

Expected: 1–9 geçer. Başarısız olan satırı kaynak kodu düzelterek gider (ışıklılık eşliği nedeniyle renk sorunları çoğunlukla `theme/palette.js` tablosundaki ton/doygunluktan gelir).

- [ ] **Step 3: Ekran görüntülerini incele ve ince ayar yap**

Giriş, kayıt, sipariş (açık/koyu), ayarlar (açık/koyu) ve mümkünse yönetim sayfasını 1440×900 ve 390×844'te kaydet; her birini `Read` ile aç. Kontrol: ışık dizisi başlık düğmelerini/rozetlerini kapatmıyor, beyaz zeminde kar görünüyor, yeşil→kırmızı çamur gradyan yok, hata (pembe) ile ana (kızılcık) ayırt ediliyor, şapka logoda düzgün duruyor (durmuyorsa `SantaHat` kullanımını kaldır). Gerekirse `theme/palette.js` tablosu, ampul boyutu/konumu, `SantaHat` yerleşimi ayarlanır; her ayarda `npm run test:theme` yeniden çalışır.

- [ ] **Step 4: README notunu ekle**

`README.md` içinde "Veri Dizini" listesinden sonra, `---` ayracından önce:

```md
### Noel Teması

`constants.ts` içindeki `CHRISTMAS_THEME_ENABLED` değeri Noel temasını açar/kapatır. `false` yapıldığında Noel seçeneği renk seçicide görünmez ve uygulama eski haliyle açılır. Kullanıcının seçimi tarayıcıda `themePreset` anahtarında saklanır; kayıt yoksa Noel seçili gelir.
```

- [ ] **Step 5: Son denetim**

Run: `npm run test:theme; npm run test:games; npm run test:profile; npm run test:orders; npx tsc --noEmit 2>&1 | tail -3; npm run build 2>&1 | tail -3; git status --short`
Expected: `test:theme` ve başlangıçta geçen testler `ok`; `tsc` ve `build` `$SCRATCH/baseline.txt` ile aynı; `git status` yalnızca README değişikliğini gösterir; `$SCRATCH` ve geçici bayrak değişikliği depoda yok.

- [ ] **Step 6: Commit ve gönder**

```bash
git add README.md
git commit -m "Noel: README'ye açma/kapama notu"
git push -u origin christmas
```

Ana ekran görüntülerinden birkaçını `SendUserFile` ile kullanıcıya gönder.
