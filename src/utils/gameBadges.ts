export const BADGE_DEFINITIONS = {
  golden_doner: {
    name: "Altın Döner",
    emoji: "🥙",
    tone: "gold",
  },
  silver_tray: {
    name: "Gümüş Tepsi",
    emoji: "🍽️",
    tone: "silver",
  },
  bronze_ayran: {
    name: "Bronz Ayran",
    emoji: "🥛",
    tone: "bronze",
  },
  order_gold_fork: {
    name: "Altın Çatal",
    emoji: "🍴",
    tone: "gold",
  },
  order_silver_tray: {
    name: "Gümüş Tepsi",
    emoji: "🍽️",
    tone: "silver",
  },
  order_bronze_spoon: {
    name: "Bronz Kaşık",
    emoji: "🥄",
    tone: "bronze",
  },
  triple_menu: {
    name: "Üçlü Menü",
    emoji: "🍱",
    tone: "violet",
  },
  flaming_streak: {
    name: "Alevli Seri",
    emoji: "🔥",
    tone: "rose",
  },
  perfect_service: {
    name: "Kusursuz Servis",
    emoji: "🌟",
    tone: "amber",
  },
} as const;

export type GameBadgeCode = keyof typeof BADGE_DEFINITIONS;

export function getBadgeDefinition(code: string) {
  return BADGE_DEFINITIONS[code as GameBadgeCode] ?? {
    name: "Foody Rozeti",
    emoji: "🏅",
    tone: "indigo",
  };
}

export function seasonLabel(key: string): string {
  const [year, month] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("tr-TR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export function formatBadge(input: {
  id: number;
  badge_code: string;
  season_key: string;
}) {
  const definition = getBadgeDefinition(input.badge_code);
  const isOrderLeagueBadge = input.badge_code.startsWith("order_");
  return {
    id: input.id,
    code: input.badge_code,
    name: definition.name,
    emoji: definition.emoji,
    tone: definition.tone,
    seasonKey: input.season_key,
    seasonLabel: isOrderLeagueBadge
      ? "Ofisin Lezzet Ligi"
      : seasonLabel(input.season_key),
  };
}
