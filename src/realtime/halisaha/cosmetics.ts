/**
 * Halı Saha kataloğu: karakterler (her birinin kendine özel gücü), kostümler (şapka + yüz)
 * ve maç içi ifadeler. Sunucu gelen seçimleri buna göre doğrular; istemci de aynı listeyi çizer.
 *
 * Yeni bir kostüm eklemek için: buraya kimliğini ekle, çizimini
 * components/games/halisaha/match/avatar.ts içindeki drawHat / drawFace'e ekle.
 */
import type { PowerId } from "./config.js";

export interface CharacterDef {
  id: string;
  name: string;
  emoji: string;
  /** Kartlarda ve güç efektlerinde kullanılan vurgu rengi. */
  color: string;
  power: PowerId;
  powerName: string;
  powerDescription: string;
}

export const CHARACTERS = [
  {
    id: "roket",
    name: "Roket",
    emoji: "🚀",
    color: "#f97316",
    power: "turbo",
    powerName: "Turbo",
    powerDescription: "5 sn boyunca çok daha hızlı koşar.",
  },
  {
    id: "miknatis",
    name: "Mıknatıs",
    emoji: "🧲",
    color: "#e11d48",
    power: "magnet",
    powerName: "Top Mıknatısı",
    powerDescription: "6 sn boyunca yakındaki top ona doğru çekilir.",
  },
  {
    id: "tank",
    name: "Tank",
    emoji: "🦏",
    color: "#64748b",
    power: "tank",
    powerName: "Dev Gövde",
    powerDescription: "6 sn boyunca kocaman ve ağır olur; kimse onu itemez.",
  },
  {
    id: "bombaci",
    name: "Bombacı",
    emoji: "💣",
    color: "#facc15",
    power: "bomb",
    powerName: "Füze Şut",
    powerDescription: "7 sn boyunca şutları neredeyse iki kat sert gider.",
  },
  {
    id: "buzcu",
    name: "Buzcu",
    emoji: "❄️",
    color: "#38bdf8",
    power: "freeze",
    powerName: "Buz Dalgası",
    powerDescription: "Yakınındaki rakipleri 3 sn dondurur: yavaşlarlar ve şut atamazlar.",
  },
  {
    id: "hayalet",
    name: "Hayalet",
    emoji: "👻",
    color: "#c4b5fd",
    power: "ghost",
    powerName: "Hayalet",
    powerDescription: "5 sn boyunca oyuncuların içinden geçer; topa yine dokunur.",
  },
] as const satisfies readonly CharacterDef[];

export type CharacterId = (typeof CHARACTERS)[number]["id"];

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
] as const satisfies readonly CostumeDef[];

export const FACES = [
  { id: "none", name: "Sade", emoji: "🙂" },
  { id: "gunes", name: "Güneş Gözlüğü", emoji: "😎" },
  { id: "biyik", name: "Bıyık", emoji: "🥸" },
  { id: "palyaco", name: "Palyaço Burnu", emoji: "🤡" },
  { id: "korsan", name: "Korsan", emoji: "🏴‍☠️" },
  { id: "maske", name: "Kahraman Maskesi", emoji: "🦸" },
  { id: "inek", name: "İnek Gözlüğü", emoji: "🤓" },
] as const satisfies readonly CostumeDef[];

export type HatId = (typeof HATS)[number]["id"];
export type FaceId = (typeof FACES)[number]["id"];

export interface HaliSahaProfile {
  character: CharacterId;
  hat: HatId;
  face: FaceId;
}

export const DEFAULT_PROFILE: HaliSahaProfile = { character: "roket", hat: "none", face: "none" };

const CHARACTER_IDS: ReadonlySet<string> = new Set(CHARACTERS.map((item) => item.id));
const HAT_IDS: ReadonlySet<string> = new Set(HATS.map((item) => item.id));
const FACE_IDS: ReadonlySet<string> = new Set(FACES.map((item) => item.id));

export function characterById(id: string): (typeof CHARACTERS)[number] {
  return CHARACTERS.find((item) => item.id === id) ?? CHARACTERS[0];
}

/** Gelen (güvenilmeyen) kısmi seçimi mevcut profile uygular; geçersiz alanlar yok sayılır. */
export function mergeProfile(current: HaliSahaProfile, patch: unknown): HaliSahaProfile {
  const record = patch && typeof patch === "object" ? (patch as Record<string, unknown>) : {};
  const pick = <T extends string>(value: unknown, allowed: ReadonlySet<string>, fallback: T): T =>
    typeof value === "string" && allowed.has(value) ? (value as T) : fallback;
  return {
    character: pick(record.character, CHARACTER_IDS, current.character),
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
