/**
 * Saha temalarının görünüşü: çim şeritleri, doku gürültüsü, çizgi rengi, tribün, süslemeler ve
 * havada uçuşan parçacıklar. Tema kimlikleri ve adları ortak listededir (src/realtime/halisaha/config.ts
 * → PITCH_THEMES); burada yalnızca çizim ayrıntıları var. Fizik her temada aynıdır.
 *
 * Yeni tema eklemek için: config.ts'de LOBBY.pitchThemes + PITCH_THEMES'e ekle, buraya paletini yaz.
 */
import type { PitchThemeId } from "../../../../src/realtime/halisaha/config";

export type AmbientKind = "none" | "snow" | "leaves" | "dust" | "motes";
export type GrassDecor = "none" | "floodlights" | "snowdrifts" | "footprints" | "pebbles" | "grid" | "leaves";
export type StandsStyle = "concrete" | "sea";

export interface PitchPalette {
  /** Açık şerit: kenar ve orta renkleri. */
  stripeLight: [string, string];
  /** Koyu şerit: kenar ve orta renkleri. */
  stripeDark: [string, string];
  /** Saha çizgisinin dışındaki payı karartan katman. */
  outside: string;
  /** Piksel gürültüsü: kanal ağırlıkları (r, g, b) ve şiddet. */
  grain: [number, number, number];
  grainAmount: number;
  /** Seyrek parlak/koyu benekler (çim yaprağı, çakıl, kum tanesi): kanal ekleri ve olasılık. */
  speck: [number, number, number];
  speckChance: number;
  /** Kale önü ve orta sahadaki yıpranma lekesi ("r, g, b") ve yoğunluğu. */
  wear: string;
  wearAlpha: number;
  line: string;
  lineGlow: string;
  lineGlowBlur: number;
  decor: GrassDecor;
  /** Tribün zemini (merkez → kenar), stil, seyirci renkleri ve doluluk oranı (0–1). */
  stands: [string, string];
  standsStyle: StandsStyle;
  crowd: string[];
  crowdFill: number;
  boards: Array<{ text: string; bg: string; fg: string }>;
  /** Çimin altındaki gölge katmanının rengi. */
  pitchShadow: string;
  /** Oyun tuvalinin arka planı (tribünün dışı). */
  background: string;
  /** Çarpışmada saçılan "çim parçası" rengi: üst, alt. */
  bits: [string, string];
  ambient: AmbientKind;
  /** Lobi kartındaki küçük önizleme (CSS). */
  preview: string;
}

const DEFAULT_BOARDS = [
  { text: "FOODY", bg: "#e5484d", fg: "#ffffff" },
  { text: "HALI SAHA", bg: "#0f172a", fg: "#facc15" },
  { text: "ETE", bg: "#3b82f6", fg: "#ffffff" },
  { text: "AFİYET OLSUN", bg: "#f5f5f4", fg: "#0f172a" },
  { text: "DÖNER LİGİ", bg: "#16a34a", fg: "#ffffff" },
];

const SHIRTS = ["#e5484d", "#3b82f6", "#f5f5f4", "#facc15", "#22c55e", "#f97316", "#a855f7", "#ec4899", "#94a3b8"];

const stripesPreview = (light: string, dark: string, line: string, extra = "") =>
  `${extra}linear-gradient(90deg, transparent calc(50% - 1px), ${line} calc(50% - 1px), ${line} calc(50% + 1px), transparent calc(50% + 1px)), ` +
  `repeating-linear-gradient(90deg, ${light} 0 12px, ${dark} 12px 24px)`;

export const PITCH_PALETTES: Record<PitchThemeId, PitchPalette> = {
  klasik: {
    stripeLight: ["#47a24b", "#4fac52"],
    stripeDark: ["#3b8f40", "#378a3c"],
    outside: "rgba(10, 40, 18, 0.28)",
    grain: [0.6, 1, 0.4],
    grainAmount: 18,
    speck: [5.6, 14, 0],
    speckChance: 0.015,
    wear: "120, 110, 60",
    wearAlpha: 0.16,
    line: "rgba(255, 255, 255, 0.82)",
    lineGlow: "rgba(255, 255, 255, 0.25)",
    lineGlowBlur: 3,
    decor: "none",
    stands: ["#1b2a22", "#0a120e"],
    standsStyle: "concrete",
    crowd: SHIRTS,
    crowdFill: 0.88,
    boards: DEFAULT_BOARDS,
    pitchShadow: "#1d3b22",
    background: "#07130c",
    bits: ["#9be27a", "#2f7a2f"],
    ambient: "none",
    preview: stripesPreview("#4fac52", "#3b8f40", "rgba(255,255,255,0.8)"),
  },
  gece: {
    stripeLight: ["#2b6c34", "#317539"],
    stripeDark: ["#245e2c", "#215829"],
    outside: "rgba(0, 0, 0, 0.42)",
    grain: [0.5, 1, 0.5],
    grainAmount: 14,
    speck: [3, 10, 3],
    speckChance: 0.01,
    wear: "70, 80, 45",
    wearAlpha: 0.12,
    line: "rgba(255, 255, 255, 0.92)",
    lineGlow: "rgba(210, 230, 255, 0.55)",
    lineGlowBlur: 5,
    decor: "floodlights",
    stands: ["#0d131c", "#020306"],
    standsStyle: "concrete",
    crowd: ["#1e293b", "#334155", "#475569", "#e5484d", "#3b82f6", "#0f172a"],
    crowdFill: 0.9,
    boards: DEFAULT_BOARDS.map((board) => ({ ...board, bg: board.bg === "#f5f5f4" ? "#cbd5e1" : board.bg })),
    pitchShadow: "#0f2414",
    background: "#020306",
    bits: ["#6fb36a", "#1f5a25"],
    ambient: "motes",
    preview: stripesPreview("#317539", "#215829", "rgba(255,255,255,0.9)", "radial-gradient(circle at 15% 0%, rgba(255,250,220,0.45), transparent 45%), radial-gradient(circle at 85% 100%, rgba(255,250,220,0.35), transparent 45%), "),
  },
  karli: {
    stripeLight: ["#eaf2f8", "#f5f9fc"],
    stripeDark: ["#dce7ef", "#d6e2eb"],
    outside: "rgba(90, 120, 150, 0.16)",
    grain: [1, 1, 1.05],
    grainAmount: 10,
    speck: [12, 12, 14],
    speckChance: 0.012,
    wear: "150, 175, 195",
    wearAlpha: 0.32,
    line: "rgba(234, 88, 12, 0.92)",
    lineGlow: "rgba(234, 88, 12, 0.25)",
    lineGlowBlur: 2,
    decor: "snowdrifts",
    stands: ["#a9bacb", "#4d6075"],
    standsStyle: "concrete",
    crowd: ["#dc2626", "#2563eb", "#f8fafc", "#16a34a", "#f59e0b", "#7c3aed", "#0f172a"],
    crowdFill: 0.75,
    boards: DEFAULT_BOARDS,
    pitchShadow: "#8aa0b6",
    background: "#26364a",
    bits: ["#ffffff", "#c7d6e4"],
    ambient: "snow",
    preview: stripesPreview("#f5f9fc", "#dce7ef", "rgba(234,88,12,0.9)"),
  },
  kumsal: {
    stripeLight: ["#ecd29b", "#f1daa8"],
    stripeDark: ["#e3c78c", "#dec185"],
    outside: "rgba(150, 110, 50, 0.16)",
    grain: [1, 0.85, 0.55],
    grainAmount: 26,
    speck: [-38, -40, -42],
    speckChance: 0.02,
    wear: "255, 245, 220",
    wearAlpha: 0.22,
    line: "rgba(29, 78, 216, 0.85)",
    lineGlow: "rgba(29, 78, 216, 0.15)",
    lineGlowBlur: 1,
    decor: "footprints",
    stands: ["#38bdf8", "#0c4a6e"],
    standsStyle: "sea",
    crowd: ["#f43f5e", "#facc15", "#22d3ee", "#f97316", "#a3e635", "#f8fafc", "#e879f9"],
    crowdFill: 0.34,
    boards: [
      { text: "FOODY", bg: "#f43f5e", fg: "#ffffff" },
      { text: "PLAJ LİGİ", bg: "#0ea5e9", fg: "#fef9c3" },
      { text: "DONDURMA", bg: "#fef9c3", fg: "#be123c" },
      { text: "AFİYET OLSUN", bg: "#f97316", fg: "#ffffff" },
    ],
    pitchShadow: "#c9a86a",
    background: "#0c4a6e",
    bits: ["#f5e0b0", "#c9a464"],
    ambient: "none",
    preview: stripesPreview("#f1daa8", "#e3c78c", "rgba(29,78,216,0.85)"),
  },
  toprak: {
    stripeLight: ["#a2734c", "#a97b53"],
    stripeDark: ["#9a6c46", "#966844"],
    outside: "rgba(40, 25, 10, 0.32)",
    grain: [1, 0.8, 0.6],
    grainAmount: 34,
    speck: [-45, -45, -40],
    speckChance: 0.03,
    wear: "70, 45, 25",
    wearAlpha: 0.26,
    line: "rgba(250, 250, 240, 0.72)",
    lineGlow: "rgba(255, 255, 255, 0.1)",
    lineGlowBlur: 1,
    decor: "pebbles",
    stands: ["#4a3b30", "#1c1612"],
    standsStyle: "concrete",
    crowd: ["#57534e", "#78716c", "#e5484d", "#3b82f6", "#facc15", "#f5f5f4"],
    crowdFill: 0.42,
    boards: [
      { text: "MAHALLE KUPASI", bg: "#1c1917", fg: "#fbbf24" },
      { text: "BAKKAL CEMAL", bg: "#b91c1c", fg: "#ffffff" },
      { text: "FOODY", bg: "#e5484d", fg: "#ffffff" },
      { text: "ÇAY OCAĞI", bg: "#f5f5f4", fg: "#7c2d12" },
    ],
    pitchShadow: "#5a3d25",
    background: "#1c1612",
    bits: ["#b58660", "#6b4426"],
    ambient: "dust",
    preview: stripesPreview("#a97b53", "#966844", "rgba(250,250,240,0.75)"),
  },
  neon: {
    stripeLight: ["#130b30", "#170d38"],
    stripeDark: ["#0f0827", "#0d0723"],
    outside: "rgba(0, 0, 0, 0.35)",
    grain: [0.7, 0.4, 1],
    grainAmount: 6,
    speck: [40, 60, 90],
    speckChance: 0.004,
    wear: "0, 0, 0",
    wearAlpha: 0,
    line: "rgba(103, 232, 249, 0.98)",
    lineGlow: "rgba(34, 211, 238, 0.95)",
    lineGlowBlur: 9,
    decor: "grid",
    stands: ["#170834", "#030108"],
    standsStyle: "concrete",
    crowd: ["#22d3ee", "#e879f9", "#a3e635", "#facc15", "#f472b6", "#818cf8"],
    crowdFill: 0.7,
    boards: [
      { text: "NEON ARENA", bg: "#0b0420", fg: "#22d3ee" },
      { text: "FOODY", bg: "#0b0420", fg: "#f472b6" },
      { text: "GAME ON", bg: "#0b0420", fg: "#a3e635" },
      { text: "HALI SAHA", bg: "#0b0420", fg: "#facc15" },
    ],
    pitchShadow: "#0a0620",
    background: "#030108",
    bits: ["#f0abfc", "#22d3ee"],
    ambient: "motes",
    preview: stripesPreview("#170d38", "#0f0827", "#22d3ee", "linear-gradient(rgba(168,85,247,0.25) 1px, transparent 1px) 0 0 / 100% 10px, "),
  },
  sonbahar: {
    stripeLight: ["#8b9a3d", "#94a344"],
    stripeDark: ["#7d8d36", "#798933"],
    outside: "rgba(40, 30, 10, 0.3)",
    grain: [0.9, 0.8, 0.3],
    grainAmount: 18,
    speck: [11, 8, 0],
    speckChance: 0.015,
    wear: "130, 90, 40",
    wearAlpha: 0.2,
    line: "rgba(255, 255, 255, 0.82)",
    lineGlow: "rgba(255, 240, 200, 0.25)",
    lineGlowBlur: 3,
    decor: "leaves",
    stands: ["#2c2015", "#0e0a06"],
    standsStyle: "concrete",
    crowd: ["#b45309", "#7c2d12", "#ca8a04", "#e5484d", "#3b82f6", "#f5f5f4", "#57534e"],
    crowdFill: 0.8,
    boards: DEFAULT_BOARDS,
    pitchShadow: "#4a4a1e",
    background: "#0e0a06",
    bits: ["#fbbf24", "#b45309"],
    ambient: "leaves",
    preview: stripesPreview("#94a344", "#7d8d36", "rgba(255,255,255,0.8)", "radial-gradient(circle at 30% 40%, #ea580c 0 3px, transparent 4px), radial-gradient(circle at 70% 70%, #facc15 0 3px, transparent 4px), "),
  },
};

export function paletteOf(theme: PitchThemeId | undefined): PitchPalette {
  return PITCH_PALETTES[theme ?? "klasik"] ?? PITCH_PALETTES.klasik;
}
