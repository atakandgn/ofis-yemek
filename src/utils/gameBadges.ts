export type BadgeCategory =
  | "daily"
  | "mastery"
  | "streak"
  | "season"
  | "order"
  | "community"
  | "league";
export type BadgeRarity = "common" | "rare" | "epic" | "legendary";

type BadgeDefinition = {
  name: string;
  emoji: string;
  tone: string;
  description: string;
  requirement: string;
  category: BadgeCategory;
  rarity: BadgeRarity;
};

export const BADGE_DEFINITIONS = {
  golden_doner: {
    name: "Altın Döner", emoji: "🥙", tone: "gold", rarity: "legendary", category: "league",
    description: "Oyun Ligi sezonunun zirvesine çıkan şampiyon.", requirement: "Sezonu 1. sırada tamamla",
  },
  silver_tray: {
    name: "Gümüş Tepsi", emoji: "🍽️", tone: "silver", rarity: "epic", category: "league",
    description: "Oyun Ligi sezonunun ikincilik nişanı.", requirement: "Sezonu 2. sırada tamamla",
  },
  bronze_ayran: {
    name: "Bronz Ayran", emoji: "🥛", tone: "bronze", rarity: "rare", category: "league",
    description: "Oyun Ligi podyumuna çıkma hatırası.", requirement: "Sezonu 3. sırada tamamla",
  },
  order_gold_fork: {
    name: "Altın Çatal", emoji: "🍴", tone: "gold", rarity: "legendary", category: "league",
    description: "Ofisin Lezzet Ligi liderine özel.", requirement: "Lezzet Ligi'nde 1. ol",
  },
  order_silver_tray: {
    name: "Gümüş Tepsi", emoji: "🍽️", tone: "silver", rarity: "epic", category: "league",
    description: "Ofisin Lezzet Ligi ikincisine özel.", requirement: "Lezzet Ligi'nde 2. ol",
  },
  order_bronze_spoon: {
    name: "Bronz Kaşık", emoji: "🥄", tone: "bronze", rarity: "rare", category: "league",
    description: "Ofisin Lezzet Ligi üçüncüsüne özel.", requirement: "Lezzet Ligi'nde 3. ol",
  },
  first_bite: {
    name: "İlk Lokma", emoji: "😋", tone: "lime", rarity: "common", category: "daily",
    description: "Foody oyun macerasının ilk adımı.", requirement: "Bir oyun oyna",
  },
  snack_break: {
    name: "Atıştırma Molası", emoji: "🍪", tone: "orange", rarity: "common", category: "daily",
    description: "Günün oyunlarından toplam 100 puan topladın.", requirement: "Bir günde 100 puan topla",
  },
  full_plate: {
    name: "Dolu Tabak", emoji: "🍛", tone: "teal", rarity: "rare", category: "daily",
    description: "Günün oyunlarında iddialı bir toplam yakaladın.", requirement: "Bir günde 200 puan topla",
  },
  triple_menu: {
    name: "Üçlü Menü", emoji: "🍱", tone: "violet", rarity: "rare", category: "daily",
    description: "Altı oyundan üçünü aynı gün tamamladın.", requirement: "Altı oyundan üçünü aynı gün oyna",
  },
  perfect_service: {
    name: "Kusursuz Servis", emoji: "🌟", tone: "amber", rarity: "legendary", category: "daily",
    description: "Tek günde alınabilecek en yüksek toplam puana ulaştın.", requirement: "Bir günde 300 puan topla",
  },
  hunger_hero: {
    name: "Açlık Avcısı", emoji: "🍔", tone: "rose", rarity: "epic", category: "mastery",
    description: "Açlık Savaşı'nda kusursuz skor.", requirement: "Açlık Savaşı'nda 100 puan al",
  },
  memory_master: {
    name: "Hafıza Şefi", emoji: "🧠", tone: "indigo", rarity: "epic", category: "mastery",
    description: "Menü Hafızası'nın tüm eşlerini ustalıkla buldun.", requirement: "Menü Hafızası'nda 100 puan al",
  },
  tower_architect: {
    name: "Kule Mimarı", emoji: "🏗️", tone: "sky", rarity: "epic", category: "mastery",
    description: "Tepsi Kulesi'nde kusursuz denge kurdun.", requirement: "Tepsi Kulesi'nde 100 puan al",
  },
  courier_master: {
    name: "Kurye Ustası", emoji: "🛵", tone: "emerald", rarity: "epic", category: "mastery",
    description: "Kurye Rotası'nı kusursuz teslimatlarla tamamladın.", requirement: "Kurye Rotası'nda 100 puan al",
  },
  packing_professional: {
    name: "Paketleme Profesörü", emoji: "📦", tone: "blue", rarity: "epic", category: "mastery",
    description: "Paketleme Bandı'ndaki her siparişi doğru hazırladın.", requirement: "Paketleme Bandı'nda 100 puan al",
  },
  flavor_detective: {
    name: "Lezzet Dedektifi", emoji: "🕵️", tone: "fuchsia", rarity: "epic", category: "mastery",
    description: "Menü Dedektifi'ndeki bütün lezzet ipuçlarını çözdün.", requirement: "Menü Dedektifi'nde 100 puan al",
  },
  focus_master: {
    name: "Odak Ustası", emoji: "🎯", tone: "cyan", rarity: "rare", category: "mastery",
    description: "Odak güçlendirmesiyle yüksek skor yaptın.", requirement: "Odak ile 90 puan al",
  },
  doner_power: {
    name: "Döner Gücü", emoji: "🥙", tone: "orange", rarity: "rare", category: "mastery",
    description: "Döner güçlendirmesinin hakkını verdin.", requirement: "Döner ile 90 puan al",
  },
  ayran_power: {
    name: "Ayran Ferahlığı", emoji: "🥛", tone: "sky", rarity: "rare", category: "mastery",
    description: "Ayran güçlendirmesiyle yüksek skor yaptın.", requirement: "Ayran ile 90 puan al",
  },
  persistent_player: {
    name: "Pes Etmeyen", emoji: "💪", tone: "slate", rarity: "rare", category: "season",
    description: "Tekrar tekrar deneyerek ustalığını geliştirdin.", requirement: "Bir sezonda 25 deneme yap",
  },
  three_day_flame: {
    name: "Kıvılcım", emoji: "✨", tone: "orange", rarity: "common", category: "streak",
    description: "Üç günlük oyun serisi başlattın.", requirement: "3 günlük seri yap",
  },
  flaming_streak: {
    name: "Alevli Seri", emoji: "🔥", tone: "rose", rarity: "epic", category: "streak",
    description: "Bir hafta boyunca oyunlardan kopmadın.", requirement: "7 günlük seri yap",
  },
  unstoppable_streak: {
    name: "Durdurulamaz", emoji: "☄️", tone: "fuchsia", rarity: "legendary", category: "streak",
    description: "İki haftalık olağanüstü bir seri yakaladın.", requirement: "14 günlük seri yap",
  },
  season_regular: {
    name: "Müdavim", emoji: "📅", tone: "teal", rarity: "common", category: "season",
    description: "Sezon boyunca düzenli olarak oyunlara uğradın.", requirement: "Bir sezonda 5 gün oyna",
  },
  season_veteran: {
    name: "Sezon Gediklisi", emoji: "🗓️", tone: "blue", rarity: "rare", category: "season",
    description: "Sezonun en istikrarlı oyuncularından biri oldun.", requirement: "Bir sezonda 10 gün oyna",
  },
  season_legend: {
    name: "Ayın Efsanesi", emoji: "👑", tone: "gold", rarity: "legendary", category: "season",
    description: "Bir ayın büyük bölümünde oyunlara katıldın.", requirement: "Bir sezonda 20 gün oyna",
  },
  score_rookie: {
    name: "Puan Çırağı", emoji: "🌱", tone: "lime", rarity: "common", category: "season",
    description: "Sezon puanı yolculuğunda ilk eşiği geçtin.", requirement: "Bir sezonda 500 puan topla",
  },
  score_hunter: {
    name: "Puan Avcısı", emoji: "🏹", tone: "violet", rarity: "epic", category: "season",
    description: "Sezon boyunca güçlü bir toplam puana ulaştın.", requirement: "Bir sezonda 1.500 puan topla",
  },
  score_legend: {
    name: "Puan Canavarı", emoji: "🐲", tone: "emerald", rarity: "legendary", category: "season",
    description: "Sezonun en zorlu puan kilometre taşını aştın.", requirement: "Bir sezonda 3.000 puan topla",
  },
  first_order: {
    name: "İlk Sipariş", emoji: "🛍️", tone: "lime", rarity: "common", category: "order",
    description: "Ofis sofrasına ilk siparişini ekledin.", requirement: "İlk siparişini ver",
  },
  order_regular: {
    name: "Sipariş Müdavimi", emoji: "🥡", tone: "teal", rarity: "common", category: "order",
    description: "Ofis yemeklerine düzenli katılmaya başladın.", requirement: "Toplam 5 sipariş ver",
  },
  order_veteran: {
    name: "Lezzet Yolcusu", emoji: "🚚", tone: "blue", rarity: "rare", category: "order",
    description: "Pek çok öğünde ofis sofrasındaki yerini aldın.", requirement: "Toplam 15 sipariş ver",
  },
  order_legend: {
    name: "Sofra Efsanesi", emoji: "👨‍🍳", tone: "gold", rarity: "legendary", category: "order",
    description: "Ofis siparişlerinin gerçek gediklisi oldun.", requirement: "Toplam 30 sipariş ver",
  },
  hearty_order: {
    name: "Doyurucu Seçim", emoji: "🍽️", tone: "orange", rarity: "common", category: "order",
    description: "Tek siparişte dolu dolu bir menü oluşturdun.", requirement: "Tek siparişte 3 ürün seç",
  },
  feast_master: {
    name: "Ziyafet Ustası", emoji: "🍲", tone: "rose", rarity: "epic", category: "order",
    description: "Tek siparişte gerçek bir ziyafet hazırladın.", requirement: "Tek siparişte 5 ürün seç",
  },
  menu_explorer: {
    name: "Menü Kaşifi", emoji: "🧭", tone: "sky", rarity: "rare", category: "order",
    description: "Farklı lezzetleri denemekten çekinmedin.", requirement: "5 farklı ürün sipariş et",
  },
  menu_connoisseur: {
    name: "Lezzet Uzmanı", emoji: "🧑‍🍳", tone: "violet", rarity: "epic", category: "order",
    description: "Menünün büyük bölümünü deneyimledin.", requirement: "10 farklı ürün sipariş et",
  },
  punctual_payer: {
    name: "Hızlı Ödeyen", emoji: "💳", tone: "emerald", rarity: "common", category: "order",
    description: "Sipariş ödemeni tamamladın.", requirement: "1 sipariş ödemesi tamamla",
  },
  payment_hero: {
    name: "Ödeme Kahramanı", emoji: "✅", tone: "emerald", rarity: "epic", category: "order",
    description: "Ödemelerini düzenli tamamlayarak örnek oldun.", requirement: "5 sipariş ödemesi tamamla",
  },
  coupon_smart: {
    name: "İndirim Avcısı", emoji: "🎟️", tone: "amber", rarity: "rare", category: "order",
    description: "Oyun ödülünü siparişinde değerlendirdin.", requirement: "Bir siparişte kupon kullan",
  },
  favorite_keeper: {
    name: "Favorim Hazır", emoji: "❤️", tone: "rose", rarity: "common", category: "order",
    description: "Sevdiğin siparişi hızlı erişim için kaydettin.", requirement: "Bir siparişi favorilere ekle",
  },
  note_taker: {
    name: "Sipariş Detaycısı", emoji: "📝", tone: "slate", rarity: "rare", category: "order",
    description: "Sipariş notlarını özenle kullandın.", requirement: "3 siparişe not ekle",
  },
  first_vote: {
    name: "İlk Oy", emoji: "🗳️", tone: "lime", rarity: "common", category: "community",
    description: "Ofisin restoran seçimine ilk kez katıldın.", requirement: "Bir restoran oylamasına katıl",
  },
  democracy_regular: {
    name: "Sofra Demokrasisi", emoji: "🙋", tone: "sky", rarity: "rare", category: "community",
    description: "Restoran seçimlerinde düzenli söz sahibi oldun.", requirement: "5 farklı oylamaya katıl",
  },
  ballot_legend: {
    name: "Oy Sandığı Efsanesi", emoji: "🏛️", tone: "violet", rarity: "legendary", category: "community",
    description: "Ofis kararlarına uzun süre istikrarlı biçimde katıldın.", requirement: "15 farklı oylamaya katıl",
  },
  suggestion_pioneer: {
    name: "Lezzet Öncüsü", emoji: "💡", tone: "amber", rarity: "rare", category: "community",
    description: "Liste dışından yeni bir restoran önerdin.", requirement: "Yeni bir restoran öner",
  },
} as const satisfies Record<string, BadgeDefinition>;

export type GameBadgeCode = keyof typeof BADGE_DEFINITIONS;

export function getBadgeDefinition(code: string): BadgeDefinition {
  return BADGE_DEFINITIONS[code as GameBadgeCode] ?? {
    name: "Foody Rozeti", emoji: "🏅", tone: "indigo", rarity: "common", category: "season",
    description: "Foody koleksiyonundan özel bir rozet.", requirement: "Özel hedefi tamamla",
  };
}

export function seasonLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("tr-TR", {
    month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatBadge(input: { id: number; badge_code: string; season_key: string }) {
  const definition = getBadgeDefinition(input.badge_code);
  const isOrderLeagueBadge = [
    "order_gold_fork",
    "order_silver_tray",
    "order_bronze_spoon",
  ].includes(input.badge_code);
  return {
    id: input.id,
    code: input.badge_code,
    ...definition,
    seasonKey: input.season_key,
    seasonLabel: isOrderLeagueBadge
      ? "Ofisin Lezzet Ligi"
      : definition.category === "order" || definition.category === "community"
        ? "Ofis Katılımı"
        : seasonLabel(input.season_key),
  };
}
