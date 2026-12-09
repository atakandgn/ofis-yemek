/**
 * Konfeti renkleri: Noel temasında kırmızı, yeşil, altın ve beyaz; diğer zamanlarda çağıranın renkleri aynen.
 */
export const CHRISTMAS_CONFETTI_COLORS = ["#c0213a", "#2f9e6a", "#f2b632", "#ffffff"] as const;

type ThemeRoot = { dataset: Record<string, string | undefined> };

/**
 * `root` verilmezse `document.documentElement` kullanılır; tarayıcı olmayan ortamda Noel sayılmaz.
 * Noel dışında `defaults` olduğu gibi döner (renk verilmediyse `undefined`: canvas-confetti kendi renklerini kullanır).
 */
export function themedConfettiColors(defaults: string[], root?: ThemeRoot): string[];
export function themedConfettiColors(defaults?: undefined, root?: ThemeRoot): string[] | undefined;
export function themedConfettiColors(defaults?: string[], root?: ThemeRoot): string[] | undefined {
  const target = root ?? (typeof document === "undefined" ? undefined : document.documentElement);
  return target?.dataset.theme === "christmas" ? [...CHRISTMAS_CONFETTI_COLORS] : defaults;
}
