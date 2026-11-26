import { db } from "../db/index.js";
import { historyRepo } from "../repositories/history.repo.js";
import type { Order } from "../repositories/order.repo.js";

export const mealReviewService = {
  list(userId: number) {
    const mine = db.prepare("SELECT history_id, rating, comment, updated_at FROM meal_reviews WHERE user_id = ?").all(userId) as Array<{ history_id: number; rating: number; comment: string; updated_at: string }>;
    const stats = db.prepare("SELECT history_id, COUNT(*) AS count, AVG(rating) AS average FROM meal_reviews GROUP BY history_id").all() as Array<{ history_id: number; count: number; average: number }>;
    return historyRepo.getAll().filter(archive => archive.orders.some(order => order.userId === userId)).slice(0, 50).map(archive => {
      const review = mine.find(item => item.history_id === archive.id);
      const summary = stats.find(item => item.history_id === archive.id);
      return {
        historyId: archive.id, date: archive.date, restaurantName: archive.restaurantName,
        items: archive.orders.filter(order => order.userId === userId).flatMap(order => order.choices.map(choice => `${choice.quantity} × ${choice.item}`)),
        review: review ? { rating: review.rating, comment: review.comment, updatedAt: review.updated_at } : null,
        count: summary?.count ?? 0, average: summary?.average ?? null,
      };
    });
  },
  save(userId: number, historyId: number, rating: unknown, comment: unknown) {
    if (!Number.isInteger(historyId) || historyId <= 0 || !Number.isInteger(rating) || Number(rating) < 1 || Number(rating) > 5 || typeof comment !== "string" || comment.length > 1000) {
      throw { status: 400, message: "1–5 arası yıldız ve en fazla 1000 karakterlik yorum girin" };
    }
    db.transaction(() => {
      const archive = db.prepare("SELECT orders FROM order_history WHERE id = ?").get(historyId) as { orders: string } | undefined;
      if (!archive) throw { status: 404, message: "Tamamlanmış sipariş dönemi bulunamadı" };
      if (!(JSON.parse(archive.orders) as Order[]).some(order => order.userId === userId)) {
        throw { status: 403, message: "Yalnızca sipariş verdiğiniz öğünü değerlendirebilirsiniz" };
      }
      db.prepare(`INSERT INTO meal_reviews (history_id, user_id, rating, comment) VALUES (?, ?, ?, ?)
        ON CONFLICT(history_id, user_id) DO UPDATE SET rating = excluded.rating, comment = excluded.comment, updated_at = CURRENT_TIMESTAMP`)
        .run(historyId, userId, rating, comment.trim());
    })();
    return { message: "Değerlendirmeniz kaydedildi" };
  },
};
