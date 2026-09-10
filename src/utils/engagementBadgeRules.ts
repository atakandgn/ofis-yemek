import type { GameBadgeCode } from "./gameBadges.js";

export interface EngagementBadgeMetrics {
  totalOrders: number;
  maxItemsInOrder: number;
  distinctMenuItems: number;
  paidOrders: number;
  couponOrders: number;
  favoriteOrders: number;
  ordersWithNotes: number;
  votesCast: number;
  hasSuggestedRestaurant: number;
}

export const ENGAGEMENT_BADGE_RULES: ReadonlyArray<{
  code: GameBadgeCode;
  target: number;
  progress: (metrics: EngagementBadgeMetrics) => number;
}> = [
  { code: "first_order", target: 1, progress: (m) => m.totalOrders },
  { code: "order_regular", target: 5, progress: (m) => m.totalOrders },
  { code: "order_veteran", target: 15, progress: (m) => m.totalOrders },
  { code: "order_legend", target: 30, progress: (m) => m.totalOrders },
  { code: "hearty_order", target: 3, progress: (m) => m.maxItemsInOrder },
  { code: "feast_master", target: 5, progress: (m) => m.maxItemsInOrder },
  { code: "menu_explorer", target: 5, progress: (m) => m.distinctMenuItems },
  { code: "menu_connoisseur", target: 10, progress: (m) => m.distinctMenuItems },
  { code: "punctual_payer", target: 1, progress: (m) => m.paidOrders },
  { code: "payment_hero", target: 5, progress: (m) => m.paidOrders },
  { code: "coupon_smart", target: 1, progress: (m) => m.couponOrders },
  { code: "favorite_keeper", target: 1, progress: (m) => m.favoriteOrders },
  { code: "note_taker", target: 3, progress: (m) => m.ordersWithNotes },
  { code: "first_vote", target: 1, progress: (m) => m.votesCast },
  { code: "democracy_regular", target: 5, progress: (m) => m.votesCast },
  { code: "ballot_legend", target: 15, progress: (m) => m.votesCast },
  { code: "suggestion_pioneer", target: 1, progress: (m) => m.hasSuggestedRestaurant },
];

export function engagementBadgeProgress(metrics: EngagementBadgeMetrics) {
  return ENGAGEMENT_BADGE_RULES.map((rule) => {
    const current = Math.min(rule.target, rule.progress(metrics));
    return {
      code: rule.code,
      current,
      target: rule.target,
      complete: current >= rule.target,
    };
  });
}
