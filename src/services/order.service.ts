import {
  orderRepo,
  type OrderItem,
  type Order,
} from "../repositories/order.repo.js";
import { menuRepo } from "../repositories/menu.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import { historyRepo } from "../repositories/history.repo.js";
import { settingsRepo } from "../repositories/settings.repo.js";
import { isOrderingAllowed } from "../utils/orderingRules.js";
import { publish } from "../realtime/sseHub.js";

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
  ): Order[] {
    const settings = settingsRepo.get();
    const status = isOrderingAllowed(settings);

    if (role !== "admin" && !status.allowed) {
      throw { status: 400, message: status.reason };
    }

    if (!choices || choices.length === 0) {
      throw { status: 400, message: "En az bir ürün seçmelisiniz" };
    }

    const allMenu = menuRepo.getAll(false);
    const now = new Date().toISOString();

    let totalPrice = 0;
    const validChoices = choices
      .filter((c) => c.item && c.quantity > 0)
      .map((c) => {
        const menuItem = allMenu.find((m) => m.name === c.item);
        const price = menuItem ? menuItem.price : 0;
        totalPrice += price * c.quantity;
        return { ...c, price };
      });

    if (validChoices.length === 0) {
      throw { status: 400, message: "Geçerli bir ürün seçmelisiniz" };
    }

    const choicesJson = JSON.stringify(validChoices);
    const existing = orderRepo.findByUserId(userId);

    if (existing) {
      const oldPrice = existing.total_price ?? 0;
      const diff = totalPrice - oldPrice;
      orderRepo.update(userId, choicesJson, totalPrice, now, note);
      userRepo.adjustSpent(userId, diff);
    } else {
      orderRepo.create(userId, username, choicesJson, totalPrice, now, note);
      userRepo.incrementStats(userId, totalPrice);
    }

    // Recalculate score
    const stats = userRepo.getStats(userId)!;
    const newScore = stats.total_orders * 10 + stats.total_spent / 10;
    userRepo.updateScore(userId, newScore);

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
      orderRepo.deleteByUserId(targetUserId);
      userRepo.decrementStats(targetUserId, orderToDelete.total_price ?? 0);

      const stats = userRepo.getStats(targetUserId);
      if (stats) {
        const newScore = stats.total_orders * 10 + stats.total_spent / 10;
        userRepo.updateScore(targetUserId, newScore);
      }
    }

    const orders = orderRepo.getAll();
    publish("orderDeleted", { orders });
    return orders;
  },

  getLeaderboard() {
    return userRepo.getLeaderboard().map((u) => ({
      username: u.username,
      totalOrders: u.total_orders,
      totalSpent: u.total_spent,
      score: u.score,
    }));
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
    orderRepo.updatePaymentStatus(targetUserId, isPaid ? 1 : 0);
    const orders = orderRepo.getAll();
    const targetOrder = orders.find((o) => o.userId === targetUserId);
    publish("paymentStatusUpdated", { orders, updatedUserId: targetUserId, isPaid });
    return orders;
  },

  archiveOrders() {
    const orders = orderRepo.getAll();

    if (orders.length === 0) {
      return { message: "Arşivlenecek sipariş yok" };
    }

    const totalAmount = orders.reduce((sum, o) => sum + (o.totalPrice ?? 0), 0);
    const totalItems = orders.reduce(
      (sum, o) => sum + o.choices.reduce((s, c) => s + c.quantity, 0),
      0,
    );

    // Refresh scores before archiving
    for (const order of orders) {
      const existing = orderRepo.findByUserId(order.userId);
      if (existing) {
        const stats = userRepo.getStats(order.userId);
        if (stats) {
          const newScore = stats.total_orders * 15 + stats.total_spent / 10;
          userRepo.updateScore(order.userId, newScore);
        }
      }
    }

    historyRepo.create(
      new Date().toISOString(),
      JSON.stringify(orders),
      totalAmount,
      totalItems,
    );
    orderRepo.deleteAll();

    publish("ordersArchived", { orders: [] });
    console.log(`📦 ${orders.length} sipariş arşivlendi`);
    return { message: "Siparişler arşivlendi" };
  },
};
