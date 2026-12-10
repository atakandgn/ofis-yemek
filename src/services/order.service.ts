import {
  orderRepo,
  type OrderItem,
  type Order,
} from "../repositories/order.repo.js";
import { menuRepo } from "../repositories/menu.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import { historyRepo } from "../repositories/history.repo.js";
import { favoriteOrderRepo } from "../repositories/favorite-order.repo.js";
import { settingsRepo } from "../repositories/settings.repo.js";
import { isOrderingAllowed } from "../utils/orderingRules.js";
import { publish } from "../realtime/sseHub.js";
import { notificationService } from "./notification.service.js";
import { notificationSettingsService } from "./notification-settings.service.js";
import { restaurantRepo } from "../repositories/restaurant.repo.js";
import { syncOrderLeaguePodiumBadges } from "./order-league-badge.service.js";
import { gameBadgeService } from "./game-badge.service.js";
import { db } from "../db/index.js";
import { gameRewardRepo } from "../repositories/game-reward.repo.js";
import { APP_TIMEZONE } from "../config/env.js";
import { zonedDateKey } from "../utils/notificationSchedule.js";

function normalizeActiveOrderChoices(
  choices: OrderItem[],
  menu: Array<{ name: string; price: number }>,
): OrderItem[] {
  if (!Array.isArray(choices)) return [];

  const menuByName = new Map(menu.map((item) => [item.name, item]));
  const grouped = new Map<string, OrderItem>();

  for (const choice of choices) {
    const requestedName =
      typeof choice?.item === "string" ? choice.item.trim() : "";
    const quantity = Number(choice?.quantity);
    const menuItem = menuByName.get(requestedName);

    if (
      !menuItem ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      quantity > 99
    ) {
      continue;
    }

    const current = grouped.get(menuItem.name);
    const nextQuantity = (current?.quantity ?? 0) + quantity;
    if (nextQuantity > 99) {
      throw {
        status: 400,
        message: `${menuItem.name} adedi en fazla 99 olabilir`,
      };
    }

    grouped.set(menuItem.name, {
      item: menuItem.name,
      quantity: nextQuantity,
      price: menuItem.price,
    });
  }

  return Array.from(grouped.values());
}

function favoriteFingerprint(choices: OrderItem[]): string {
  const grouped = new Map<string, number>();

  for (const choice of choices) {
    const key = choice.item.trim().toLocaleLowerCase("tr-TR");
    grouped.set(key, (grouped.get(key) ?? 0) + choice.quantity);
  }

  return JSON.stringify(
    Array.from(grouped.entries()).sort(([a], [b]) =>
      a < b ? -1 : a > b ? 1 : 0,
    ),
  );
}

function sanitizeFavoriteChoices(choices: OrderItem[]): OrderItem[] {
  if (!Array.isArray(choices)) return [];

  return choices
    .map((choice) => ({
      item: typeof choice?.item === "string" ? choice.item.trim() : "",
      quantity: Number(choice?.quantity),
      ...(Number.isFinite(Number(choice?.price))
        ? { price: Number(choice.price) }
        : {}),
    }))
    .filter(
      (choice) =>
        choice.item.length > 0 &&
        Number.isInteger(choice.quantity) &&
        choice.quantity > 0 &&
        choice.quantity <= 99,
    );
}

export const orderService = {
  getOrders(): Order[] {
    return orderRepo.getAll();
  },

  saveOrder(
    userId: number,
    username: string,
    role: string,
    choices: OrderItem[],
    note?: string | null,
    couponId?: number | null,
  ): Order[] {
    const settings = settingsRepo.get();
    const status = isOrderingAllowed(settings);

    if (role !== "admin" && !status.allowed) {
      throw { status: 400, message: status.reason };
    }

    if (!choices || choices.length === 0) {
      throw { status: 400, message: "En az bir ürün seçmelisiniz" };
    }

    const allMenu = menuRepo.getByActiveRestaurant();
    const now = new Date().toISOString();

    const validChoices = normalizeActiveOrderChoices(choices, allMenu);
    const subtotalPrice = validChoices.reduce(
      (total, choice) => total + (choice.price ?? 0) * choice.quantity,
      0,
    );

    if (validChoices.length === 0) {
      throw { status: 400, message: "Geçerli bir ürün seçmelisiniz" };
    }

    const choicesJson = JSON.stringify(validChoices);
    const existing = orderRepo.findByUserId(userId);
    const normalizedCouponId =
      couponId === null || couponId === undefined ? null : Number(couponId);
    if (normalizedCouponId !== null &&
        (!Number.isInteger(normalizedCouponId) || normalizedCouponId <= 0)) {
      throw { status: 400, message: "Geçersiz kupon" };
    }

    let discountPercent = 0;
    if (normalizedCouponId !== null) {
      const coupon = gameRewardRepo.findCouponForOrder(userId, normalizedCouponId);
      const today = zonedDateKey(new Date(), APP_TIMEZONE);
      if (!coupon || coupon.used_at || coupon.expires_on < today) {
        throw { status: 400, message: "Kupon geçersiz veya süresi dolmuş" };
      }
      if (coupon.applied_order_id && coupon.applied_order_id !== existing?.id) {
        throw { status: 409, message: "Kupon başka bir siparişte kullanılıyor" };
      }
      discountPercent = coupon.discount_percent;
    }
    const discountAmount = Number(
      ((subtotalPrice * discountPercent) / 100).toFixed(2),
    );
    const totalPrice = Number((subtotalPrice - discountAmount).toFixed(2));

    db.transaction(() => {
      if (existing) {
        const oldPrice = existing.total_price ?? 0;
        if (existing.coupon_id && existing.coupon_id !== normalizedCouponId) {
          gameRewardRepo.releaseCoupon(existing.coupon_id);
        }
        orderRepo.update(
          userId, choicesJson, totalPrice, subtotalPrice, discountPercent,
          discountAmount, normalizedCouponId, now, note,
        );
        userRepo.adjustSpent(userId, totalPrice - oldPrice);
      } else {
        orderRepo.create(
          userId, username, choicesJson, totalPrice, subtotalPrice,
          discountPercent, discountAmount, normalizedCouponId, now, note,
        );
        userRepo.incrementStats(userId, totalPrice);
      }

      if (normalizedCouponId !== null) {
        const savedOrder = orderRepo.findByUserId(userId)!;
        gameRewardRepo.applyCoupon(normalizedCouponId, savedOrder.id);
      }

      const stats = userRepo.getStats(userId)!;
      const newScore = stats.total_orders * 10 + stats.total_spent / 10;
      userRepo.updateScore(userId, newScore);
    })();
    syncOrderLeaguePodiumBadges();
    gameBadgeService.evaluateEngagementAchievements(userId);

    const orders = orderRepo.getAll();
    publish("orderSaved", { orders, savedBy: username });
    return orders;
  },

  deleteOrder(
    requesterId: number,
    requesterRole: string,
    identifier: string,
  ): Order[] {
    let targetUserId: number;

    if (/^\d+$/.test(identifier)) {
      targetUserId = parseInt(identifier, 10);
    } else {
      const found = orderRepo.findByUsername(identifier);
      if (!found) throw { status: 404, message: "Kullanıcı bulunamadı" };
      targetUserId = found.id;
    }

    if (requesterRole !== "admin" && requesterId !== targetUserId) {
      throw { status: 403, message: "Bu siparişi silme yetkiniz yok" };
    }

    const orderToDelete = orderRepo.getPriceByUserId(targetUserId);
    if (orderToDelete) {
      const existing = orderRepo.findByUserId(targetUserId);
      if (existing?.coupon_id) gameRewardRepo.releaseCoupon(existing.coupon_id);
      orderRepo.deleteByUserId(targetUserId);
      userRepo.decrementStats(targetUserId, orderToDelete.total_price ?? 0);

      const stats = userRepo.getStats(targetUserId);
      if (stats) {
        const newScore = stats.total_orders * 10 + stats.total_spent / 10;
        userRepo.updateScore(targetUserId, newScore);
      }
    }
    syncOrderLeaguePodiumBadges();

    const orders = orderRepo.getAll();
    publish("orderDeleted", { orders });
    return orders;
  },

  getLeaderboard() {
    syncOrderLeaguePodiumBadges();
    return userRepo.getLeaderboard().map((u) => ({
      username: u.username,
      totalOrders: u.total_orders,
      totalSpent: u.total_spent,
      score: u.score,
    }));
  },

  getPersonalHistory(userId: number) {
    return {
      history: historyRepo.getForUser(userId).map(({ historyId, date, restaurantName, order }) => ({
        id: historyId,
        date,
        restaurantName,
        choices: order.choices,
        totalPrice: order.totalPrice,
        note: order.note ?? null,
      })),
      favorites: favoriteOrderRepo.getByUserId(userId),
    };
  },

  addFavoriteOrder(
    userId: number,
    choices: OrderItem[],
    note?: string | null,
  ) {
    const validChoices = sanitizeFavoriteChoices(choices);
    if (validChoices.length === 0) {
      throw { status: 400, message: "Favoriye eklenecek geçerli bir sipariş yok" };
    }

    favoriteOrderRepo.create(
      userId,
      validChoices,
      note?.trim().slice(0, 200) || null,
      favoriteFingerprint(validChoices),
    );
    gameBadgeService.evaluateEngagementAchievements(userId);
    return favoriteOrderRepo.getByUserId(userId);
  },

  removeFavoriteOrder(userId: number, favoriteId: number) {
    if (!Number.isInteger(favoriteId) || favoriteId <= 0) {
      throw { status: 400, message: "Geçersiz favori" };
    }
    if (!favoriteOrderRepo.delete(userId, favoriteId)) {
      throw { status: 404, message: "Favori bulunamadı" };
    }
    return favoriteOrderRepo.getByUserId(userId);
  },

  updatePaymentStatus(
    requesterId: number,
    requesterRole: string,
    targetUserId: number,
    isPaid: boolean,
  ): Order[] {
    // regular user can only update own payment
    if (requesterRole !== "admin" && requesterId !== targetUserId) {
      throw { status: 403, message: "Bu ödeme durumunu güncelleyemezsiniz" };
    }
    const existingOrder = orderRepo.findByUserId(targetUserId);
    if (!existingOrder) {
      throw { status: 404, message: "Sipariş bulunamadı" };
    }
    const wasPaid = existingOrder.is_paid === 1;
    orderRepo.updatePaymentStatus(targetUserId, isPaid ? 1 : 0);
    if (isPaid) gameBadgeService.evaluateEngagementAchievements(targetUserId);
    const orders = orderRepo.getAll();
    publish("paymentStatusUpdated", { orders, updatedUserId: targetUserId, isPaid });

    const notificationSettings = notificationSettingsService.get();
    if (!wasPaid && isPaid && notificationSettings.paymentConfirmationEnabled) {
      notificationService.createSystem({
        title: "Ödemen alındı ✅",
        message: "Sipariş ödemen tamamlandı olarak işaretlendi. Teşekkürler!",
        type: "payment",
        targetUserId,
      });
    } else if (
      wasPaid &&
      !isPaid &&
      requesterRole === "admin" &&
      notificationSettings.paymentReminderEnabled
    ) {
      notificationService.createSystem({
        title: "Ödeme hatırlatması 💳",
        message: "Sipariş ödemen henüz bekliyor. Uygun olduğunda ödeme panelini kullanabilirsin.",
        type: "payment",
        targetUserId,
      });
    }
    return orders;
  },

  archiveOrders() {
    const orders = db.transaction(() => {
      const orders = orderRepo.getAll();
      if (!orders.length) return [];
      const totalAmount = orders.reduce((sum, order) => sum + order.totalPrice, 0);
      const totalItems = orders.reduce(
        (sum, order) => sum + order.choices.reduce((count, choice) => count + choice.quantity, 0), 0,
      );
      for (const order of orders) {
        const stats = userRepo.getStats(order.userId);
        if (stats) userRepo.updateScore(order.userId, stats.total_orders * 15 + stats.total_spent / 10);
      }
      const restaurant = restaurantRepo.getActive();
      historyRepo.create(
        new Date().toISOString(), JSON.stringify(orders), totalAmount, totalItems,
        restaurant ? { id: restaurant.id, name: restaurant.name } : null,
      );
      gameRewardRepo.consumeAppliedCoupons();
      orderRepo.deleteAll();
      return orders;
    })();

    if (!orders.length) return { message: "Arşivlenecek sipariş yok" };
    // A committed archive must not be reported as failed if a notification fails.
    // No SSE/notification can escape a rolled-back archive.
    for (const effect of [
      () => publish("ordersArchived", { orders: [] }),
      () => syncOrderLeaguePodiumBadges(),
      () => notificationService.createSystem({
        title: "Sipariş dönemi tamamlandı 📦",
        message: `${orders.length} kişinin siparişi arşivlendi. Yemeğini sipariş sayfasından değerlendirebilirsin.`,
        type: "success",
      }),
    ]) {
      try { effect(); } catch (error) { console.error("Arşiv sonrası bildirim hatası:", error); }
    }
    console.log(`📦 ${orders.length} sipariş arşivlendi`);
    return { message: "Siparişler arşivlendi" };
  },
};
