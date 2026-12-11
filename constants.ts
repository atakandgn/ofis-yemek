// API aynı origin'den sunulur; hostname ve port dağıtımda açılan URL'den alınır.
export const API_BASE_URL = `${window.location.origin}/api`;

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
