import type { BossBoostId, ChallengeGameId, MiniGameId } from "../../types";

export interface GameCatalogEntry {
  id: MiniGameId;
  name: string;
  shortName: string;
  emoji: string;
  type: string;
  duration: string;
  difficulty: string;
  description: string;
  instructions: string;
  accent: string;
  glow: string;
}

export interface ChallengeGameCatalogEntry extends Omit<GameCatalogEntry, "id"> {
  id: ChallengeGameId;
}

export interface BoostCatalogEntry {
  id: BossBoostId;
  name: string;
  emoji: string;
  tagline: string;
  strategy: string;
  accent: string;
  selected: string;
}

export const MINI_GAME_IDS: readonly MiniGameId[] = [
  "hunger",
  "memory",
  "tower",
  "courier",
  "packing",
  "detective",
];

export const BOOSTS: readonly BoostCatalogEntry[] = [
  {
    id: "focus",
    name: "Odak İksiri",
    emoji: "☕",
    tagline: "Daha rahat hedefleme, daha yüksek puan",
    strategy: "Puan avantajı",
    accent: "from-amber-400 to-orange-500",
    selected:
      "border-amber-400 bg-amber-50 ring-4 ring-amber-200/60 dark:bg-amber-950/30 dark:ring-amber-900/40",
  },
  {
    id: "doner",
    name: "Döner Zırhı",
    emoji: "🥙",
    tagline: "Bir hatayı telafi ederek devam et",
    strategy: "Hata koruması",
    accent: "from-rose-500 to-orange-500",
    selected:
      "border-rose-400 bg-rose-50 ring-4 ring-rose-200/60 dark:bg-rose-950/30 dark:ring-rose-900/40",
  },
  {
    id: "ayran",
    name: "Ayran Kalkanı",
    emoji: "🥛",
    tagline: "Karar vermek için üç saniye daha kazan",
    strategy: "Ek süre",
    accent: "from-cyan-400 to-indigo-500",
    selected:
      "border-cyan-400 bg-cyan-50 ring-4 ring-cyan-200/60 dark:bg-cyan-950/30 dark:ring-cyan-900/40",
  },
];

export const GAME_CATALOG: Record<MiniGameId, GameCatalogEntry> = {
  hunger: {
    id: "hunger",
    name: "Açlık Canavarı",
    shortName: "Açlık",
    emoji: "👹",
    type: "Refleks",
    duration: "12–15 sn",
    difficulty: "Orta",
    description: "Yemekleri yakala, ofis tuzaklarından uzak dur.",
    instructions: "Canavarı yenmek için yemeklere dokun; e-posta, toplantı ve bug tuzaklarına dokunma.",
    accent: "from-rose-500 to-orange-500",
    glow: "hover:border-rose-300 hover:shadow-rose-200/50 dark:hover:border-rose-700",
  },
  memory: {
    id: "memory",
    name: "Hafıza Tepsisi",
    shortName: "Hafıza",
    emoji: "🧠",
    type: "Hafıza",
    duration: "20–23 sn",
    difficulty: "Orta",
    description: "Kapalı kartlardaki dört yemek çiftini eşleştir.",
    instructions: "Kartlar kapanmadan yerlerini ezberle ve aynı yemekleri ikişer ikişer aç.",
    accent: "from-violet-500 to-indigo-500",
    glow: "hover:border-violet-300 hover:shadow-violet-200/50 dark:hover:border-violet-700",
  },
  tower: {
    id: "tower",
    name: "Döner Kulesi",
    shortName: "Kule",
    emoji: "🥙",
    type: "Zamanlama",
    duration: "18–21 sn",
    difficulty: "Zor",
    description: "Hareketli döner katlarını doğru anda üst üste bırak.",
    instructions: "Dokuz katı tamamlamak için blok merkezdeyken dokun veya boşluk tuşuna bas.",
    accent: "from-orange-500 to-amber-400",
    glow: "hover:border-orange-300 hover:shadow-orange-200/50 dark:hover:border-orange-700",
  },
  courier: {
    id: "courier",
    name: "Kurye Rotası",
    shortName: "Kurye",
    emoji: "🛵",
    type: "Rota",
    duration: "60–75 sn + güçler",
    difficulty: "Zor",
    description: "Hızlanan motorla yoğun trafiği aş; yayalardan kaç, yoldaki güçleri topla ve teslimatı tamamla.",
    instructions: "Sağ–sol oklarıyla veya kaydırarak şerit değiştir. İlerleyen, şerit değiştiren ve karşıdan gelen araçlara, yaya geçitlerine dikkat! Parlayan kalkan, dondurma ve çeviklik güçlerini topla. Dondurmayı boşluk tuşuyla kullan. Korumasız çarpışmada tur biter.",
    accent: "from-emerald-500 to-cyan-500",
    glow: "hover:border-emerald-300 hover:shadow-emerald-200/50 dark:hover:border-emerald-700",
  },
  packing: {
    id: "packing",
    name: "Paketleme Bandı",
    shortName: "Paketleme",
    emoji: "📦",
    type: "Dikkat",
    duration: "20–23 sn",
    difficulty: "Orta",
    description: "Sipariş fişindeki doğru ürünü paketle, bandı kaçırma.",
    instructions: "Fişteki ürünü sürükleyip pakete bırak veya doğru ürün düğmesine dokun; 10 fişi tamamla.",
    accent: "from-sky-500 to-indigo-500",
    glow: "hover:border-sky-300 hover:shadow-sky-200/50 dark:hover:border-sky-700",
  },
  detective: {
    id: "detective",
    name: "Menü Dedektifi",
    shortName: "Dedektif",
    emoji: "🕵️",
    type: "Bilgi",
    duration: "25–28 sn",
    difficulty: "Orta",
    description: "170 soruluk havuzdan malzeme denklemlerini, tarifleri ve yemek ipuçlarını çöz.",
    instructions: "Her tur havuzdan seçilen on farklı ipucunu oku; doğru yemeğe dokun veya 1, 2, 3 tuşlarından birini kullan.",
    accent: "from-fuchsia-500 to-violet-500",
    glow: "hover:border-fuchsia-300 hover:shadow-fuchsia-200/50 dark:hover:border-fuchsia-700",
  },
};

export const CHALLENGE_GAME_IDS: readonly ChallengeGameId[] = [
  ...MINI_GAME_IDS,
  "headball",
];

export const CHALLENGE_GAME_CATALOG: Record<ChallengeGameId, ChallengeGameCatalogEntry> = {
  ...GAME_CATALOG,
  headball: {
    id: "headball",
    name: "Kafa Topu",
    shortName: "Kafa Topu",
    emoji: "⚽",
    type: "Çevrimiçi futbol",
    duration: "90 sn",
    difficulty: "Rekabetçi",
    description: "Kaleni koru, topu rakip kaleye gönder.",
    instructions: "A/D ile hareket et, W ile zıpla, Space ile topa vur.",
    accent: "from-emerald-500 to-cyan-500",
    glow: "hover:border-emerald-300 hover:shadow-emerald-200/50 dark:hover:border-emerald-700",
  },
};

export const GAME_OPTIONS = MINI_GAME_IDS.map((id) => GAME_CATALOG[id]);

export const BOOST_EFFECTS: Record<
  MiniGameId,
  Record<BossBoostId, string>
> = {
  hunger: {
    focus: "Hedefler 850 ms yerine 1200 ms görünür; her yemek 10 yerine 12 puan kazandırır.",
    doner: "Dokunduğun ilk ofis engelinin puan cezasını tamamen engeller.",
    ayran: "Oyun süresini 12 saniyeden 15 saniyeye çıkarır.",
  },
  memory: {
    focus: "Kart ön izlemesini 1,6 saniyeden 2,8 saniyeye çıkarır; eşleşmeler 25 yerine 30 puan verir.",
    doner: "İlk yanlış eşleşmenin 5 puanlık cezasını engeller.",
    ayran: "Eşleştirme süresini 20 saniyeden 23 saniyeye çıkarır.",
  },
  tower: {
    focus: "Hareketli blokları %20 yavaşlatır ve başarılı yerleştirme puanlarını %20 artırır.",
    doner: "Başlangıç canını 2'den 3'e çıkarır; bir hataya daha dayanırsın.",
    ayran: "Kule kurma süresini 18 saniyeden 21 saniyeye çıkarır.",
  },
  courier: {
    focus: "Sürüşü %20 yavaşlatır: aynı rota 75 saniye sürer. Ham puanı %20 artırır.",
    doner: "Bir çarpışmayı engelleyen kalkanla başlarsın. Yoldan yeni kalkan toplayabilirsin; aynı anda bir kalkan taşınır.",
    ayran: "3 saniyelik dondurma yüküyle başlarsın. Boşluk tuşu veya Dondur ile kullan; yoldan yeniden yük toplayabilirsin. Dondurma sürüş süresine eklenir.",
  },
  packing: {
    focus: "Paketleme bandını %20 yavaşlatır; doğru ürün 10 yerine 12 puan kazandırır.",
    doner: "İlk yanlış veya süresi geçen ürünün 5 puanlık cezasını engeller.",
    ayran: "Paketleme süresini 20 saniyeden 23 saniyeye çıkarır.",
  },
  detective: {
    focus: "Her ipucunun süresini 2,5 saniyeden 3 saniyeye çıkarır; doğru cevap 10 yerine 12 puan kazandırır.",
    doner: "İlk yanlış veya süresi geçen cevabın 5 puanlık cezasını engeller.",
    ayran: "Toplam soru çözme süresini 25 saniyeden 28 saniyeye çıkarır.",
  },
};

/**
 * Halı Saha: lobi tabanlı (2–10 oyuncu + izleyici) online futbol. Bire bir skor düellosu olmadığı için
 * meydan okuma kayıtlarına (ChallengeGameId) girmez; davetler ve maç Socket.IO lobisi üzerinden yürür.
 */
export const HALISAHA_GAME = {
  id: "halisaha" as const,
  name: "Halı Saha",
  shortName: "Halı Saha",
  emoji: "🏟️",
  type: "Online takım futbolu",
  duration: "3–10 dk",
  difficulty: "Rekabetçi",
  description: "Yukarıdan bakışlı 1v1'den 5v5'e futbol; Klasik ya da ⚡ Özel Güçler modu, 7 saha teması ve kostümler. Lobi kur, arkadaşlarını davet et.",
  instructions: "WASD / oklarla koş, Space / X ile şut çek. 1–0 ifade, Enter sohbet, Esc menü.",
  accent: "from-lime-500 to-emerald-600",
  glow: "hover:border-lime-300 hover:shadow-lime-200/50 dark:hover:border-lime-700",
};

export type LauncherGameId = ChallengeGameId | "halisaha";

/** Meydan okuma penceresinde en üstte, yan yana gösterilen gerçek zamanlı çok oyunculu oyunlar. */
export const ONLINE_LAUNCHER_GAMES = [
  { ...CHALLENGE_GAME_CATALOG.headball, players: "1v1" },
  { ...HALISAHA_GAME, players: "1v1 – 5v5" },
] as const;

/** Skora dayalı bire bir düellolar (aynı oyunu aynı anda oynayıp puan karşılaştırma). */
export const SCORE_DUEL_GAME_IDS: readonly ChallengeGameId[] = MINI_GAME_IDS;
