/**
 * Halı Saha — tek ayar dosyası.
 *
 * Sunucu (otoriter fizik) ve istemci (tahmin/prediction + çizim) bu dosyayı ortak kullanır.
 * Fizik değerleri "tick başına" birimdedir: sunucu saniyede TICK_RATE kez adım atar,
 * hız 2.4 demek her tick'te 2.4 birim (60 tick/sn'de ≈ 144 birim/sn) demektir.
 * Bir değeri değiştirmek için yalnızca burayı düzenlemek yeterli.
 */

// ── Zamanlama ────────────────────────────────────────────────────────────────
export const TICK_RATE = 60; // sunucu fiziği: sabit 60 tick/sn
export const TICK_MS = 1000 / TICK_RATE;
export const BROADCAST_EVERY_TICKS = 2; // 60 / 2 = saniyede 30 durum yayını
/** İstemci, diğer oyuncuları ve topu bu kadar geriden (ms) iki anlık görüntü arasında yumuşatarak çizer. */
export const INTERPOLATION_DELAY_MS = 100;
/** Sunucuda oyuncu başına bekletilecek en fazla girdi; fazlası (gecikme birikmesi) en eskiden atılır. */
export const MAX_QUEUED_INPUTS = 8;

// ── Oyuncu (disk) ────────────────────────────────────────────────────────────
export const PLAYER = {
  radius: 15,
  invMass: 0.5, // ters kütle: küçük değer = ağır
  acceleration: 0.11, // tuşa basılıyken tick başına hız artışı
  damping: 0.96, // sürtünme: her tick hız bu katsayıyla çarpılır (uç hız ≈ acc*d/(1-d) ≈ 2.6)
  kickingAcceleration: 0.075, // şut tuşu basılıyken oyuncu hafif yavaşlar
  kickingDamping: 0.955,
  bCoef: 0.5, // sekme katsayısı
} as const;

// ── Top ──────────────────────────────────────────────────────────────────────
export const BALL = {
  radius: 10,
  invMass: 1, // oyuncudan iki kat hafif
  damping: 0.99, // kaygan: çok az sürtünme
  netDamping: 0.9, // file içinde top hızla yavaşlar ("fileye takılır")
  bCoef: 0.5,
  /** Tavan hız (tick başına). Yarıçaptan küçük tutulur: top tek tick'te fileyi/direği delip geçemez. */
  maxSpeed: 9.5,
} as const;

// ── Şut ──────────────────────────────────────────────────────────────────────
export const KICK = {
  strength: 5.6, // vuruşta topa eklenen hız (tick başına)
  range: 4, // disklerin değmesine ek olarak bu kadar mesafeden de vurulabilir
} as const;

// ── Saha elemanları ──────────────────────────────────────────────────────────
export const WALLS = {
  boundaryBCoef: 1.2, // top × saha çizgisi → 0.5 × 1.2 = 0.6 sekme
  postRadius: 8,
  postBCoef: 0.9,
  netBCoef: 0.12, // file arkası topu emer
  playerBoundaryBCoef: 0, // oyuncu dış sınıra çarpınca durur
} as const;

export type FieldSize = "small" | "medium" | "large";

export interface FieldSpec {
  /** Top alanının yarı genişliği (kale çizgisi x = ±halfWidth). */
  halfWidth: number;
  halfHeight: number;
  /** Kale ağzının yarı yüksekliği (direkler y = ±goalHalf). */
  goalHalf: number;
  goalDepth: number;
  /** Oyuncuların taç/kale çizgisinin dışına çıkabileceği pay. */
  margin: number;
  kickoffRadius: number;
  /** Başlangıç dizilişinde oyuncunun orta çizgiye uzaklığı. */
  spawnX: number;
}

export const FIELD_SIZES: Record<FieldSize, FieldSpec> = {
  small: { halfWidth: 300, halfHeight: 135, goalHalf: 55, goalDepth: 28, margin: 36, kickoffRadius: 60, spawnX: 150 },
  medium: { halfWidth: 380, halfHeight: 175, goalHalf: 64, goalDepth: 30, margin: 42, kickoffRadius: 75, spawnX: 190 },
  large: { halfWidth: 520, halfHeight: 235, goalHalf: 80, goalDepth: 34, margin: 48, kickoffRadius: 90, spawnX: 260 },
};

// ── Maç akışı ────────────────────────────────────────────────────────────────
export const MATCH = {
  countdownTicks: 3 * TICK_RATE, // maç başı 3-2-1
  goalCelebrationTicks: 3 * TICK_RATE, // gol sonrası kutlama, sonra başlama vuruşu
  goalSlowMoTicks: Math.round(1.2 * TICK_RATE), // golden hemen sonra ağır çekim süresi
  goalSlowMoFactor: 3, // ağır çekimde her 3 tick'te bir fizik adımı (⅓ hız)
  resumeCountdownTicks: 3 * TICK_RATE, // duraklatmadan dönüşte geri sayım
  overtimeMaxTicks: 2 * 60 * TICK_RATE, // altın gol uzatması en fazla 2 dk
  endScreenDelayTicks: Math.round(2.5 * TICK_RATE), // son düdükten sonra maç sonu ekranına geçiş
} as const;

// ── Lobi ─────────────────────────────────────────────────────────────────────
export type GameMode = "classic" | "powers";

export const LOBBY = {
  maxMembers: 14, // 5v5 + 4 izleyici
  maxPerTeam: 5, // 1v1 … 5v5
  /** Takımlar arasındaki en fazla oyuncu farkı (2v1, 3v2, 5v4 olur; 3v1 olmaz). */
  maxTeamDiff: 1,
  durationsMin: [3, 5, 10] as const,
  goalLimits: [3, 5, 10, 0] as const, // 0 = sınırsız
  fieldSizes: ["small", "medium", "large"] as const,
  gameModes: ["classic", "powers"] as const,
  pitchThemes: ["klasik", "gece", "karli", "kumsal", "toprak", "neon", "sonbahar"] as const,
  /** Bu kadar ve fazla oyuncuda küçük saha için "büyük saha önerilir" uyarısı gösterilir. */
  crowdedPlayers: 7,
  chatMaxLength: 140,
  chatHistory: 60,
  chatMinIntervalMs: 350,
  /** Bağlantısı kopan üye bu süre içinde dönmezse lobiden çıkarılır. */
  disconnectRemoveMs: 60_000,
  /** Host'un bağlantısı bu kadar kopuk kalırsa hostluk sıradakine geçer. */
  hostHandoverMs: 8_000,
  /** Kimse bağlı değilse lobi bu sürede kapanır. */
  emptyLobbyCloseMs: 120_000,
  inviteLifetimeMs: 2 * 60_000, // Kafa Topu davetleriyle aynı: 2 dk
  pingIntervalMs: 2_000,
} as const;

export const DEFAULT_SETTINGS = {
  durationMin: 3 as (typeof LOBBY.durationsMin)[number],
  goalLimit: 3 as (typeof LOBBY.goalLimits)[number],
  fieldSize: "medium" as FieldSize,
  gameMode: "classic" as GameMode,
  theme: "klasik" as PitchThemeId,
};

/**
 * Saha temaları: host lobide seçer, maçta herkes aynı sahayı görür. Yalnızca görünüştür (fizik aynı).
 * Renk paletleri istemcide: components/games/halisaha/match/themes.ts
 */
export type PitchThemeId = (typeof LOBBY.pitchThemes)[number];
export const PITCH_THEMES: ReadonlyArray<{ id: PitchThemeId; name: string; emoji: string; description: string }> = [
  { id: "klasik", name: "Klasik Çim", emoji: "🌱", description: "Biçilmiş yeşil çim, gündüz maçı" },
  { id: "gece", name: "Gece Maçı", emoji: "🌙", description: "Projektör ışıkları altında koyu çim" },
  { id: "karli", name: "Karlı Saha", emoji: "❄️", description: "Kar yağarken turuncu çizgili saha" },
  { id: "kumsal", name: "Plaj", emoji: "🏖️", description: "Kumda futbol, etrafı deniz" },
  { id: "toprak", name: "Mahalle Toprağı", emoji: "🏚️", description: "Tozlu toprak saha, tebeşir çizgiler" },
  { id: "neon", name: "Neon Arena", emoji: "🕹️", description: "Karanlıkta parlayan çizgiler" },
  { id: "sonbahar", name: "Sonbahar", emoji: "🍂", description: "Sararmış çim, uçuşan yapraklar" },
];

// ── Özel Güçler modu ─────────────────────────────────────────────────────────
/**
 * Maç sırasında sahada rastgele bir güç taşıyan "güç balonları" çıkar. Balon süresi dolana kadar
 * yerinde kalır; ona ilk dokunan oyuncu balonun gücünü belirli bir süre kullanır.
 * Güçlerin adı/simgesi: cosmetics.ts → POWER_INFO. Süreler tick cinsindendir.
 */
export const POWERUPS = {
  bubbleRadius: 13,
  firstSpawnTicks: 4 * TICK_RATE, // başlama düdüğünden sonra ilk balon
  spawnMinTicks: 6 * TICK_RATE, // iki balon arası en az / en çok bekleme
  spawnMaxTicks: 10 * TICK_RATE,
  maxBubbles: 2, // sahada aynı anda en fazla
  bubbleLifetimeTicks: 15 * TICK_RATE, // alınmayan balon bu sürenin sonunda söner
  bubbleWarnTicks: 4 * TICK_RATE, // sönmesine bu kadar kala yanıp söner
  minDistanceFromPlayers: 70, // balon oyuncuların dibinde doğmasın
} as const;

export type PowerId = "turbo" | "magnet" | "tank" | "bomb" | "freeze" | "ghost";

export const POWERS = {
  /** Roket: çok daha hızlı koşar. */
  turbo: { durationTicks: 5 * TICK_RATE, accelMul: 1.6 },
  /** Mıknatıs: menzildeki top oyuncuya doğru çekilir. */
  magnet: { durationTicks: 6 * TICK_RATE, range: 130, pull: 0.12 },
  /** Tank: kocaman ve ağır olur, itilemez. */
  tank: { durationTicks: 6 * TICK_RATE, radiusMul: 1.6, invMass: 0.12 },
  /** Bombacı: şutları neredeyse iki kat sert. */
  bomb: { durationTicks: 7 * TICK_RATE, kickMul: 1.8 },
  /** Buzcu: çevresindeki rakipleri dondurur (yavaşlar, şut atamaz). durationTicks = buzcunun kendi buz halesi. */
  freeze: { durationTicks: 1 * TICK_RATE, range: 260, frozenTicks: 3 * TICK_RATE, frozenAccelMul: 0.2 },
  /** Hayalet: diğer oyuncuların içinden geçer (topa yine dokunur). */
  ghost: { durationTicks: 5 * TICK_RATE },
} as const satisfies Record<PowerId, { readonly durationTicks: number; readonly [key: string]: number }>;

// ── Maç içi ifadeler (emoji) ─────────────────────────────────────────────────
export const EMOTES_RULES = {
  /** İki ifade arası en az bekleme. */
  cooldownMs: 1200,
  /** Kısa pencere içinde en fazla bu kadar ifade (spam koruması). */
  burst: 3,
  burstWindowMs: 8000,
  /** Oyuncunun üstünde görünme süresi (istemci). */
  showMs: 1700,
} as const;

// ── Görsel / ağ eşikleri (istemci) ───────────────────────────────────────────
export const VISUAL = {
  trailMinSpeed: 3.2, // top bu hızın (tick başına) üstündeyse arkasında iz bırakır
  hardKickSpeed: 6, // bu hızın üstündeki vuruşlar ekran sarsıntısı + beyaz parlama verir
  reconcileSmoothingMs: 90, // sunucu düzeltmesinde görsel kaymayı bu sürede eritir
  snapDistance: 60, // bundan büyük farklarda yumuşatmadan doğrudan düzelt
} as const;

export const TEAM_COLORS = {
  red: { main: 0xe5484d, light: 0xff8a80, dark: 0x8f1d22, css: "#e5484d", cssLight: "#ff8a80" },
  blue: { main: 0x3b82f6, light: 0x93c5fd, dark: 0x1e3a8a, css: "#3b82f6", cssLight: "#93c5fd" },
} as const;
