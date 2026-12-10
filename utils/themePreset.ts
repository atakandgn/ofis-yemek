/**
 * Tema tercihi mantığı: "Tema Rengi" seçicisindeki Noel seçeneği ile kullanıcının kendi rengi arasındaki seçim.
 * Saf fonksiyonlar; tarayıcıya yalnızca `readStored`/`writeStored` dokunur ve asla fırlatmaz.
 */
export type ThemePreset = "christmas" | "custom";

export const THEME_PRESET_STORAGE_KEY = "themePreset";
export const THEME_HUE_STORAGE_KEY = "themeHue";
export const DEFAULT_THEME_HUE = 234;

/**
 * Kayıt yoksa (ya da bozuksa) Noel seçilidir; kullanıcı kendi rengini seçince "custom" saklanır ve Noel
 * bir daha zorlanmaz. Bayrak kapalıysa kayıtlı tercih ne olursa olsun Noel devre dışıdır.
 */
export function resolveThemePreset(input: { enabled: boolean; stored: string | null }): ThemePreset {
  return input.enabled && input.stored !== "custom" ? "christmas" : "custom";
}

/** Kayıtlı ton 0-359 arası tamsayı değilse varsayılan ton döner. */
export function parseStoredHue(stored: string | null): number {
  if (stored === null || !/^\d{1,3}$/.test(stored)) return DEFAULT_THEME_HUE;
  const hue = Number(stored);
  return hue <= 359 ? hue : DEFAULT_THEME_HUE;
}

/** Noel'de `<html data-theme="christmas">` yazar, aksi halde özniteliği kaldırır. */
export function applyThemeAttribute(
  root: { dataset: Record<string, string | undefined> },
  preset: ThemePreset,
): void {
  if (preset === "christmas") root.dataset.theme = "christmas";
  else delete root.dataset.theme;
}

/** `localStorage` yoksa ya da erişim hata verirse (özel pencere, engellenmiş site verisi) `null` döner. */
export function readStored(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Yazma başarısız olursa (kota, özel pencere) sessizce vazgeçer. */
export function writeStored(key: string, value: string): void {
  try {
    globalThis.localStorage?.setItem(key, value);
  } catch {
    // Tercih bu oturumda geçerli kalır; yalnızca kalıcı olmaz.
  }
}
