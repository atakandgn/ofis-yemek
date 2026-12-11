/**
 * Halı Saha kataloğu: özel güçlerin görünen bilgileri, kostümler (şapka + yüz) ve maç içi ifadeler.
 * Sunucu gelen seçimleri buna göre doğrular; istemci de aynı listeyi çizer.
 *
 * Yeni bir kostüm eklemek için: buraya kimliğini ekle, çizimini
 * components/games/halisaha/match/avatar.ts içindeki drawHat / drawFace'e ekle.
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

export type HatId = (typeof HATS)[number]["id"];
export type FaceId = (typeof FACES)[number]["id"];

export interface HaliSahaProfile {
  hat: HatId;
  face: FaceId;
}

export const DEFAULT_PROFILE: HaliSahaProfile = { hat: "none", face: "none" };

const HAT_IDS: ReadonlySet<string> = new Set(HATS.map((item) => item.id));
const FACE_IDS: ReadonlySet<string> = new Set(FACES.map((item) => item.id));

/** Gelen (güvenilmeyen) kısmi seçimi mevcut profile uygular; geçersiz alanlar yok sayılır. */
export function mergeProfile(current: HaliSahaProfile, patch: unknown): HaliSahaProfile {
  const record = patch && typeof patch === "object" ? (patch as Record<string, unknown>) : {};
  const pick = <T extends string>(value: unknown, allowed: ReadonlySet<string>, fallback: T): T =>
    typeof value === "string" && allowed.has(value) ? (value as T) : fallback;
  return {
    hat: pick(record.hat, HAT_IDS, current.hat),
    face: pick(record.face, FACE_IDS, current.face),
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
