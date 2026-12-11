/**
 * Halı Saha kataloğu: özel güçlerin görünen bilgileri, kostümler (süper kahraman + şapka + yüz) ve maç içi ifadeler.
 * Sunucu gelen seçimleri buna göre doğrular; istemci de aynı listeyi çizer.
 *
 * Yeni bir kostüm eklemek için: buraya kimliğini ekle, çizimini
 * components/games/halisaha/match/avatar.ts içindeki drawHat / drawFace'e ekle. Süper kahramanlar veriyle
 * tanımlanır (renkler + amblem + maske + süs); yeni kahraman için yalnızca SUITS'e satır eklemek yeterli.
 */
import type { PowerId } from "./config.js";

/** Özel güçlerin adı, simgesi, rengi ve açıklaması (balonun üstünde ve HUD'da görünür). */
export const POWER_INFO: Record<PowerId, { name: string; emoji: string; color: string; description: string }> = {
  turbo: { name: "Turbo", emoji: "🚀", color: "#f97316", description: "5 sn boyunca çok daha hızlı koşarsın." },
  magnet: { name: "Top Mıknatısı", emoji: "🧲", color: "#e11d48", description: "6 sn boyunca yakındaki top sana doğru çekilir." },
  tank: { name: "Dev Gövde", emoji: "🦏", color: "#94a3b8", description: "6 sn boyunca kocaman ve ağır olursun; kimse seni itemez." },
  bomb: { name: "Füze Şut", emoji: "💣", color: "#facc15", description: "7 sn boyunca şutların neredeyse iki kat sert gider." },
  freeze: { name: "Buz Dalgası", emoji: "❄️", color: "#38bdf8", description: "Yakınındaki rakipler 3 sn donar: yavaşlar ve şut atamaz." },
  ghost: { name: "Hayalet", emoji: "👻", color: "#c4b5fd", description: "5 sn boyunca oyuncuların içinden geçersin; topa yine dokunursun." },
};

export const POWER_IDS = Object.keys(POWER_INFO) as PowerId[];

export interface CostumeDef {
  id: string;
  name: string;
  emoji: string;
}

export const HATS = [
  { id: "none", name: "Şapkasız", emoji: "🚫" },
  { id: "tac", name: "Kral Tacı", emoji: "👑" },
  { id: "kep", name: "Kep", emoji: "🧢" },
  { id: "kovboy", name: "Kovboy", emoji: "🤠" },
  { id: "parti", name: "Parti Külahı", emoji: "🥳" },
  { id: "noel", name: "Noel Baba", emoji: "🎅" },
  { id: "viking", name: "Viking", emoji: "🪓" },
  { id: "afro", name: "Afro", emoji: "💇" },
  { id: "asci", name: "Aşçı", emoji: "👨‍🍳" },
  { id: "hale", name: "Melek Halesi", emoji: "😇" },
  { id: "sihirbaz", name: "Sihirbaz", emoji: "🧙" },
  { id: "korsansapka", name: "Korsan Şapkası", emoji: "🏴‍☠️" },
  { id: "bere", name: "Ponponlu Bere", emoji: "🧶" },
  { id: "fes", name: "Fes", emoji: "🟥" },
  { id: "kask", name: "İnşaat Kaskı", emoji: "👷" },
  { id: "tavsan", name: "Tavşan Kulakları", emoji: "🐰" },
  { id: "kedi", name: "Kedi Kulakları", emoji: "🐱" },
  { id: "unicorn", name: "Unicorn Boynuzu", emoji: "🦄" },
  { id: "cicek", name: "Çiçek Tacı", emoji: "🌼" },
  { id: "pervane", name: "Pervaneli Şapka", emoji: "🚁" },
  { id: "silindir", name: "Silindir", emoji: "🎩" },
  { id: "ninja", name: "Ninja Bandı", emoji: "🥷" },
] as const satisfies readonly CostumeDef[];

export interface FaceDef extends CostumeDef {
  /** Dolap'ta iki bölüm: yüz ifadeleri ve aksesuarlar. */
  group: "ifade" | "aksesuar";
}

export const FACES = [
  { id: "none", name: "Sade (baş harfler)", emoji: "🙂", group: "ifade" },
  { id: "gulen", name: "Gülen", emoji: "😊", group: "ifade" },
  { id: "kahkaha", name: "Kahkaha", emoji: "😆", group: "ifade" },
  { id: "kizgin", name: "Kızgın", emoji: "😠", group: "ifade" },
  { id: "saskin", name: "Şaşkın", emoji: "😮", group: "ifade" },
  { id: "gozkirp", name: "Göz Kırpan", emoji: "😉", group: "ifade" },
  { id: "dil", name: "Dil Çıkaran", emoji: "😛", group: "ifade" },
  { id: "asik", name: "Âşık", emoji: "😍", group: "ifade" },
  { id: "yildiz", name: "Yıldız Gözlü", emoji: "🤩", group: "ifade" },
  { id: "uykulu", name: "Uykulu", emoji: "😴", group: "ifade" },
  { id: "aglayan", name: "Ağlayan", emoji: "😭", group: "ifade" },
  { id: "seytani", name: "Şeytani Sırıtış", emoji: "😈", group: "ifade" },
  { id: "sasi", name: "Şaşı", emoji: "🤪", group: "ifade" },
  { id: "gunes", name: "Güneş Gözlüğü", emoji: "😎", group: "aksesuar" },
  { id: "biyik", name: "Bıyık", emoji: "🥸", group: "aksesuar" },
  { id: "palyaco", name: "Palyaço Burnu", emoji: "🤡", group: "aksesuar" },
  { id: "korsan", name: "Korsan Bandı", emoji: "🏴‍☠️", group: "aksesuar" },
  { id: "maske", name: "Kahraman Maskesi", emoji: "🦸", group: "aksesuar" },
  { id: "inek", name: "İnek Gözlüğü", emoji: "🤓", group: "aksesuar" },
  { id: "kalpgozluk", name: "Kalp Gözlük", emoji: "💖", group: "aksesuar" },
  { id: "monokl", name: "Monokl", emoji: "🧐", group: "aksesuar" },
  { id: "sakal", name: "Gür Sakal", emoji: "🧔", group: "aksesuar" },
  { id: "cerrah", name: "Cerrah Maskesi", emoji: "😷", group: "aksesuar" },
  { id: "vampir", name: "Vampir Dişleri", emoji: "🧛", group: "aksesuar" },
  { id: "ucd", name: "3D Gözlük", emoji: "🎬", group: "aksesuar" },
] as const satisfies readonly FaceDef[];

/**
 * Süper kahraman kostümleri: pelerin (oyuncunun arkasında dalgalanır, üstünde amblem), yaka şeridi,
 * maske/kask ve başlık süsü. Hepsi bu oyuna özgü kahramanlar; forma rengi takım rengi olarak kalır.
 */
export type SuitEmblem =
  | "simsek" | "yildiz" | "kartal" | "alev" | "kar" | "kalkan" | "atom" | "harf" | "kalp" | "petek" | "gezegen" | "goz" | "girdap" | "pence";
export type SuitMask = "domino" | "bant" | "vizor" | "kukulete" | "fanus" | "yok";
export type SuitExtra = "yok" | "kediKulak" | "anten" | "kanat" | "alevSac" | "tac" | "ibik" | "boynuz";

export interface SuitDef extends CostumeDef {
  cape: string;
  lining: string;
  emblem: SuitEmblem;
  emblemColor: string;
  /** Amblemdeki harf (emblem "harf" ise). */
  letter?: string;
  mask: SuitMask;
  maskColor: string;
  extra: SuitExtra;
  extraColor: string;
}

export const SUITS = [
  { id: "none", name: "Kostümsüz", emoji: "🚫", cape: "", lining: "", emblem: "yildiz", emblemColor: "", mask: "yok", maskColor: "", extra: "yok", extraColor: "" },
  { id: "kaptan", name: "Kaptan Halı Saha", emoji: "🛡️", cape: "#1d4ed8", lining: "#dc2626", emblem: "kalkan", emblemColor: "#f8fafc", mask: "bant", maskColor: "#1e3a8a", extra: "yok", extraColor: "" },
  { id: "simsek", name: "Şimşek Kız", emoji: "⚡", cape: "#dc2626", lining: "#facc15", emblem: "simsek", emblemColor: "#facc15", mask: "domino", maskColor: "#b91c1c", extra: "yok", extraColor: "" },
  { id: "gecekartali", name: "Gece Kartalı", emoji: "🦅", cape: "#1e1b4b", lining: "#312e81", emblem: "kartal", emblemColor: "#facc15", mask: "kukulete", maskColor: "#1e1b4b", extra: "ibik", extraColor: "#facc15" },
  { id: "alevadam", name: "Alev Adam", emoji: "🔥", cape: "#ea580c", lining: "#7c2d12", emblem: "alev", emblemColor: "#fde047", mask: "domino", maskColor: "#9a3412", extra: "alevSac", extraColor: "#f97316" },
  { id: "buzkralice", name: "Buz Kraliçesi", emoji: "❄️", cape: "#0ea5e9", lining: "#e0f2fe", emblem: "kar", emblemColor: "#f0f9ff", mask: "domino", maskColor: "#0369a1", extra: "tac", extraColor: "#bae6fd" },
  { id: "demiryumruk", name: "Demir Yumruk", emoji: "🤖", cape: "#475569", lining: "#b91c1c", emblem: "pence", emblemColor: "#fbbf24", mask: "vizor", maskColor: "#64748b", extra: "yok", extraColor: "#ef4444" },
  { id: "atomkedi", name: "Atom Kedi", emoji: "🐈‍⬛", cape: "#7e22ce", lining: "#f0abfc", emblem: "atom", emblemColor: "#f0abfc", mask: "domino", maskColor: "#581c87", extra: "kediKulak", extraColor: "#581c87" },
  { id: "donerci", name: "Süper Dönerci", emoji: "🥙", cape: "#b91c1c", lining: "#fef3c7", emblem: "harf", letter: "D", emblemColor: "#fef3c7", mask: "domino", maskColor: "#7f1d1d", extra: "yok", extraColor: "" },
  { id: "yildiztozu", name: "Yıldız Tozu", emoji: "🌟", cape: "#db2777", lining: "#fde68a", emblem: "yildiz", emblemColor: "#fde68a", mask: "domino", maskColor: "#9d174d", extra: "tac", extraColor: "#fde047" },
  { id: "megakarinca", name: "Mega Karınca", emoji: "🐜", cape: "#78350f", lining: "#dc2626", emblem: "petek", emblemColor: "#fbbf24", mask: "vizor", maskColor: "#991b1b", extra: "anten", extraColor: "#1c1917" },
  { id: "kalphirsizi", name: "Kalp Hırsızı", emoji: "💘", cape: "#be185d", lining: "#111827", emblem: "kalp", emblemColor: "#fb7185", mask: "domino", maskColor: "#111827", extra: "yok", extraColor: "" },
  { id: "uzaykaptani", name: "Uzay Kaptanı", emoji: "🚀", cape: "#0f766e", lining: "#a7f3d0", emblem: "gezegen", emblemColor: "#a7f3d0", mask: "fanus", maskColor: "#99f6e4", extra: "anten", extraColor: "#f43f5e" },
  { id: "golge", name: "Gölge", emoji: "🥷", cape: "#0a0a0a", lining: "#525252", emblem: "goz", emblemColor: "#e5e5e5", mask: "kukulete", maskColor: "#171717", extra: "yok", extraColor: "" },
  { id: "ruzgar", name: "Rüzgâr Gülü", emoji: "🌪️", cape: "#14b8a6", lining: "#f0fdfa", emblem: "girdap", emblemColor: "#f0fdfa", mask: "bant", maskColor: "#0f766e", extra: "kanat", extraColor: "#ccfbf1" },
  { id: "boga", name: "Kızgın Boğa", emoji: "🐂", cape: "#991b1b", lining: "#fbbf24", emblem: "harf", letter: "B", emblemColor: "#fbbf24", mask: "bant", maskColor: "#450a0a", extra: "boynuz", extraColor: "#fef3c7" },
] as const satisfies readonly SuitDef[];

export type SuitId = (typeof SUITS)[number]["id"];

export function suitById(id: string): SuitDef {
  return (SUITS as readonly SuitDef[]).find((item) => item.id === id) ?? SUITS[0];
}

export type HatId = (typeof HATS)[number]["id"];
export type FaceId = (typeof FACES)[number]["id"];

export interface HaliSahaProfile {
  hat: HatId;
  face: FaceId;
  suit: SuitId;
}

export const DEFAULT_PROFILE: HaliSahaProfile = { hat: "none", face: "none", suit: "none" };

const HAT_IDS: ReadonlySet<string> = new Set(HATS.map((item) => item.id));
const FACE_IDS: ReadonlySet<string> = new Set(FACES.map((item) => item.id));
const SUIT_IDS: ReadonlySet<string> = new Set(SUITS.map((item) => item.id));

/** Gelen (güvenilmeyen) kısmi seçimi mevcut profile uygular; geçersiz alanlar yok sayılır. */
export function mergeProfile(current: HaliSahaProfile, patch: unknown): HaliSahaProfile {
  const record = patch && typeof patch === "object" ? (patch as Record<string, unknown>) : {};
  const pick = <T extends string>(value: unknown, allowed: ReadonlySet<string>, fallback: T): T =>
    typeof value === "string" && allowed.has(value) ? (value as T) : fallback;
  return {
    hat: pick(record.hat, HAT_IDS, current.hat),
    face: pick(record.face, FACE_IDS, current.face),
    suit: pick(record.suit, SUIT_IDS, current.suit),
  };
}

/** Veritabanından okunan değeri doğrular (eski/silinmiş kimlik varsa varsayılana döner). */
export function normalizeProfile(raw: Partial<Record<keyof HaliSahaProfile, unknown>> | null | undefined): HaliSahaProfile {
  return mergeProfile(DEFAULT_PROFILE, raw ?? {});
}

/**
 * Maç içi ifadeler: 1…9 ve 0 tuşları. Biraz sinir bozucu, biraz komik.
 * Sırası tuşlara karşılık gelir (0. eleman = "1" tuşu, 9. eleman = "0" tuşu).
 */
export const EMOTES = [
  { emoji: "😂", text: "HAHAHA" },
  { emoji: "😜", text: "Yakala beni!" },
  { emoji: "🤡", text: "Palyaço!" },
  { emoji: "😴", text: "Zzz… uyandır" },
  { emoji: "🐢", text: "Kaplumbağa!" },
  { emoji: "🔥", text: "Alev alev!" },
  { emoji: "😤", text: "Sinir oldum" },
  { emoji: "🙈", text: "Görmedim…" },
  { emoji: "😎", text: "Çok kolay" },
  { emoji: "👋", text: "Bay bay!" },
] as const;

export const EMOTE_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"] as const;
