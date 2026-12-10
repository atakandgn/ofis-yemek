/**
 * Sipariş Ligi (liderlik tablosu) puanı. Tek kaynak burasıdır; sipariş kaydetme,
 * silme, arşivleme ve sunucu açılışındaki yeniden hesaplama hepsi bunu kullanır.
 * Formül README §12.7 ile aynıdır.
 */
export const ORDER_SCORE_PER_ORDER = 15;
export const ORDER_SCORE_SPENT_DIVISOR = 10;

export function calculateOrderScore(stats: {
  total_orders: number;
  total_spent: number;
}): number {
  return (
    stats.total_orders * ORDER_SCORE_PER_ORDER +
    stats.total_spent / ORDER_SCORE_SPENT_DIVISOR
  );
}
