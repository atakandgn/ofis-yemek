import type { NotificationType } from "../repositories/notification.repo.js";
import {
  isBeforeClosingReminderDue,
  isDailyReminderDue,
  isOrderingDate,
  isWithinTimeWindow,
  parseDatabaseDate,
  paymentSlotKey,
  zonedDateKey,
} from "../utils/notificationSchedule.js";

const PAYMENT_REMINDER_START_TIME = "12:00";
const PAYMENT_REMINDER_END_TIME = "18:00";

export interface NotificationAutomationDependencies {
  getAutomationSettings(): {
    paymentReminderEnabled: boolean;
    paymentReminderIntervalMinutes: number;
    gameReminderEnabled: boolean;
    gameReminderTime: string;
    orderCutoffEnabled: boolean;
    orderCutoffMinutes: number;
    voteReminderEnabled: boolean;
    voteReminderMinutes: number;
  };
  getOrderingSettings(): {
    order_end_time: string;
    is_ordering_enabled: number;
    order_day_mode: string;
    boss_battle_enabled: number;
  };
  getUnpaidOrders(): Array<{
    orderId: number;
    userId: number;
    totalPrice: number;
  }>;
  getUsersWithoutOrder(): Array<{ id: number }>;
  getUsersWithoutVote(): Array<{ id: number }>;
  getUsersWithLastPlay(): Array<{ id: number; lastPlayedAt: string | null }>;
  createNotification(input: {
    title: string;
    message: string;
    type: NotificationType;
    targetUserId: number;
    automationKey: string;
  }): unknown;
}

export function runNotificationAutomationWithDependencies(
  now: Date,
  timeZone: string,
  dependencies: NotificationAutomationDependencies,
): void {
  const automation = dependencies.getAutomationSettings();
  const ordering = dependencies.getOrderingSettings();
  const today = zonedDateKey(now, timeZone);

  if (
    automation.paymentReminderEnabled &&
    isWithinTimeWindow(
      now,
      timeZone,
      PAYMENT_REMINDER_START_TIME,
      PAYMENT_REMINDER_END_TIME,
    )
  ) {
    const slot = paymentSlotKey(now, timeZone, automation.paymentReminderIntervalMinutes);
    for (const order of dependencies.getUnpaidOrders()) {
      dependencies.createNotification({
        title: "Ödeme hatırlatması 💳",
        message: `₺${order.totalPrice} tutarındaki sipariş ödemen henüz bekliyor. Ödeme yaptıysan durumunu güncelleyebilirsin.`,
        type: "payment",
        targetUserId: order.userId,
        automationKey: `payment:${order.orderId}:${slot}`,
      });
    }
  }

  if (
    automation.gameReminderEnabled &&
    ordering.boss_battle_enabled === 1 &&
    isDailyReminderDue(now, timeZone, automation.gameReminderTime)
  ) {
    for (const user of dependencies.getUsersWithLastPlay()) {
      const playedToday =
        user.lastPlayedAt !== null &&
        zonedDateKey(parseDatabaseDate(user.lastPlayedAt), timeZone) === today;
      if (playedToday) continue;
      dependencies.createNotification({
        title: "Foody Quest seni bekliyor 🎮",
        message: "Bugünkü lig skorunu bırak, sıralamaya katıl ve biraz eğlen!",
        type: "result",
        targetUserId: user.id,
        automationKey: `game:${user.id}:${today}`,
      });
    }
  }

  const validOrderingDate =
    ordering.is_ordering_enabled === 1 &&
    isOrderingDate(now, timeZone, ordering.order_day_mode);
  if (!validOrderingDate) return;

  if (
    automation.orderCutoffEnabled &&
    isBeforeClosingReminderDue(
      now,
      timeZone,
      ordering.order_end_time,
      automation.orderCutoffMinutes,
    )
  ) {
    for (const user of dependencies.getUsersWithoutOrder()) {
      dependencies.createNotification({
        title: "Sipariş için son dakikalar ⏰",
        message: `Sipariş kapanışına ${automation.orderCutoffMinutes} dakika kaldı. Seçimini tamamlamayı unutma!`,
        type: "warning",
        targetUserId: user.id,
        automationKey: `order-cutoff:${user.id}:${today}`,
      });
    }
  }

  if (
    automation.voteReminderEnabled &&
    isBeforeClosingReminderDue(
      now,
      timeZone,
      ordering.order_end_time,
      automation.voteReminderMinutes,
    )
  ) {
    for (const user of dependencies.getUsersWithoutVote()) {
      dependencies.createNotification({
        title: "Restoran seçimine katıl 🗳️",
        message: `Sipariş kapanışına ${automation.voteReminderMinutes} dakika kaldı. Bugünün restoranı için oyunu kullan!`,
        type: "result",
        targetUserId: user.id,
        automationKey: `restaurant-vote:${user.id}:${today}`,
      });
    }
  }
}
