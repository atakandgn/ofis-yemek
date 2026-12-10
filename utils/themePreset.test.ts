import assert from "node:assert/strict";
import {
  applyThemeAttribute, parseStoredHue, readStored, resolveThemePreset, writeStored,
  DEFAULT_THEME_HUE, THEME_HUE_STORAGE_KEY, THEME_PRESET_STORAGE_KEY,
} from "./themePreset";

// Kayıt anahtarları sabittir: eski kullanıcıların `themeHue` kaydı korunur
assert.equal(THEME_PRESET_STORAGE_KEY, "themePreset");
assert.equal(THEME_HUE_STORAGE_KEY, "themeHue");
assert.equal(DEFAULT_THEME_HUE, 234);

// Otomatik seçim: kayıt yoksa Noel; kullanıcı "custom" dediyse Noel zorlanmaz; bayrak kapalıysa her zaman custom
assert.equal(resolveThemePreset({ enabled: true, stored: null }), "christmas");
assert.equal(resolveThemePreset({ enabled: true, stored: "christmas" }), "christmas");
assert.equal(resolveThemePreset({ enabled: true, stored: "custom" }), "custom");
assert.equal(resolveThemePreset({ enabled: true, stored: "bozuk" }), "christmas");
assert.equal(resolveThemePreset({ enabled: false, stored: null }), "custom");
assert.equal(resolveThemePreset({ enabled: false, stored: "christmas" }), "custom");

// Bozuk ya da aralık dışı ton kaydı varsayılana düşer
assert.equal(parseStoredHue(null), 234);
assert.equal(parseStoredHue("abc"), 234);
assert.equal(parseStoredHue(""), 234);
assert.equal(parseStoredHue("400"), 234);
assert.equal(parseStoredHue("-5"), 234);
assert.equal(parseStoredHue("0"), 0);
assert.equal(parseStoredHue("167"), 167);
assert.equal(parseStoredHue("359"), 359);

// Öznitelik: Noel'de data-theme="christmas", aksi halde hiç yok
const root = { dataset: {} as Record<string, string | undefined> };
applyThemeAttribute(root, "christmas");
assert.equal(root.dataset.theme, "christmas");
applyThemeAttribute(root, "custom");
assert.equal("theme" in root.dataset, false);

// Depolama: yoksa, çalışıyorsa, kota/özel pencere hatası veriyorsa
assert.equal(readStored("themePreset"), null);
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) },
});
assert.equal(readStored("themePreset"), null);
writeStored("themePreset", "custom");
assert.equal(readStored("themePreset"), "custom");
assert.equal(memory.get("themePreset"), "custom");
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: { getItem: () => "x", setItem: () => { throw new Error("quota"); } },
});
assert.doesNotThrow(() => writeStored("themePreset", "custom"));
assert.equal(readStored("themePreset"), "x");
Object.defineProperty(globalThis, "localStorage", { configurable: true, get() { throw new Error("blocked"); } });
assert.equal(readStored("themePreset"), null);
assert.doesNotThrow(() => writeStored("themePreset", "custom"));

console.log("themePreset: ok");
