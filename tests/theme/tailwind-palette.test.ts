// Derleme düzeyinde sözleşme: depo yapılandırması Tailwind'in varsayılan renklerini birebir korur,
// Noel'i tek bir değişken bloğuyla getirir ve `xmas:` varyantını sağlar.
import assert from "node:assert/strict";
import postcss from "postcss";
import tailwind from "tailwindcss";
import repoConfig from "../../tailwind.config.js";
import { PALETTE_FAMILIES, PALETTE_SHADES, christmasVariables, stockVariables } from "../../theme/palette.js";

async function compile(config: object, classes: string): Promise<string> {
  const result = await postcss([tailwind({ ...config, content: [{ raw: classes, extension: "html" }] } as never)])
    .process("@tailwind base; @tailwind utilities;", { from: undefined });
  return result.css;
}

const triplet = (text: string) => text.trim().split(/\s+/).join(" ");

/** "<selector> { a: b; --c-x: 1 2 3; }" bloğundaki özel özellikleri okur. */
function customProperties(css: string, selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = new RegExp(`(?:^|\\n|\\})\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(block, `${selector} bloğu yok`);
  return Object.fromEntries([...block[1].matchAll(/(--c-[a-z]+-\d+):\s*([^;]+);/g)].map((m) => [m[1], triplet(m[2])]));
}

const allClasses = PALETTE_FAMILIES.flatMap((f) => PALETTE_SHADES.map((s) => `bg-${f}-${s}`)).join(" ");
const stockCss = await compile({ darkMode: "selector" }, allClasses);
const repoCss = await compile(repoConfig, allClasses);

// 1) Noel kapalıyken her renk Tailwind'inkiyle aynı üçlüye çözülür (209 sınıf)
const stockTriples = new Map(
  [...stockCss.matchAll(/\.bg-([a-z]+-\d+)\s*\{[^}]*?background-color:\s*rgb\((\d+) (\d+) (\d+) \/ var\(--tw-bg-opacity/g)]
    .map((m) => [m[1], `${m[2]} ${m[3]} ${m[4]}`]),
);
const rootVariables = customProperties(repoCss, ":root");
const repoTriples = new Map(
  [...repoCss.matchAll(/\.bg-([a-z]+-\d+)\s*\{[^}]*?background-color:\s*rgb\(var\((--c-[a-z]+-\d+)\) \/ var\(--tw-bg-opacity/g)]
    .map((m) => [m[1], rootVariables[m[2]]]),
);
assert.equal(stockTriples.size, 209);
assert.equal(repoTriples.size, 209);
const mismatches = [...stockTriples].filter(([name, value]) => repoTriples.get(name) !== value);
assert.deepEqual(mismatches, [], "Noel kapalıyken Tailwind renklerinden sapan tonlar");

// 2) İki değişken bloğu: varsayılan :root ve Noel
assert.deepEqual(rootVariables, stockVariables());
assert.deepEqual(customProperties(repoCss, ':root[data-theme="christmas"]'), christmasVariables());
assert.notEqual(rootVariables["--c-indigo-600"], customProperties(repoCss, ':root[data-theme="christmas"]')["--c-indigo-600"]);

// 3) Eski ton sisteminin kaçırdığı varyantlar, rastgele opaklıklar ve xmas: artık değişkene bağlı
const variantCss = await compile(
  repoConfig,
  "dark:focus:ring-indigo-900 from-violet-500/40 via-indigo-400/60 divide-rose-200 fill-indigo-500 bg-indigo-500/15 xmas:bg-slate-50 dark:xmas:bg-zinc-900",
);
for (const expected of [
  /ring-indigo-900[^{]*\{[^}]*--tw-ring-color:\s*rgb\(var\(--c-indigo-900\)/,
  /from-violet-500\\\/40[^{]*\{[^}]*--tw-gradient-from:\s*rgb\(var\(--c-violet-500\) \/ 0\.4\)/,
  /via-indigo-400\\\/60[^{]*\{[^}]*--tw-gradient-stops:[^;]*rgb\(var\(--c-indigo-400\) \/ 0\.6\)/,
  /divide-rose-200[^{]*\{[^}]*border-color:\s*rgb\(var\(--c-rose-200\)/,
  /fill-indigo-500\s*\{[^}]*fill:\s*rgb\(var\(--c-indigo-500\)/,
  /bg-indigo-500\\\/15\s*\{[^}]*background-color:\s*rgb\(var\(--c-indigo-500\) \/ 0\.15\)/,
  /:root\[data-theme="christmas"\] \.xmas\\:bg-slate-50\s*\{[^}]*rgb\(var\(--c-slate-50\)/,
  /\.dark\\:xmas\\:bg-zinc-900[^{]*\{[^}]*rgb\(var\(--c-zinc-900\)/,
]) assert.match(variantCss, expected);
assert.match(variantCss, /\.dark\\:xmas\\:bg-zinc-900[^{]*data-theme="christmas"|data-theme="christmas"[^{]*\.dark\\:xmas\\:bg-zinc-900/);

console.log("tailwind-palette: ok");
