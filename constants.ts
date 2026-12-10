// API, sayfanın açıldığı makinenin 3001 portunda çalışır. Böylece sunucunun IP
// adresi değişse de (DHCP) kod değiştirmek gerekmez. Farklı bir adres gerekirse
// .env.local içinde VITE_API_URL tanımlanabilir.
export const API_BASE_URL: string =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_API_URL ??
  `${window.location.protocol}//${window.location.hostname}:3001/api`;

/**
 * Noel (yılbaşı) temasını açar/kapatır.
 * true : "Tema Rengi" seçicisinde Noel seçeneği görünür ve açılışta seçili gelir (kar yağışı + ışık dizisi).
 * false: Noel tamamen kapanır; seçenek görünmez, Noel kodu çalışmaz, uygulama eski haliyle açılır.
 */
export const CHRISTMAS_THEME_ENABLED = true;

export const MENU_OPTIONS = [
  "1 tavuk döner",
  "1.5 tavuk döner",
  "1 et döner",
  "1.5 et döner",
  "ayran",
  "kola",
] as const;

export type MenuOption = (typeof MENU_OPTIONS)[number];
