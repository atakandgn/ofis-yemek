import assert from "node:assert/strict";
import type { NotificationType } from "../repositories/notification.repo.js";
import {
  runNotificationAutomationWithDependencies,
  type NotificationAutomationDependencies,
} from "./notification-automation.js";
import {
  isBeforeClosingReminderDue,
  isDailyReminderDue,
  isOrderingDate,
  paymentSlotKey,
  zonedDateKey,
} from "../utils/notificationSchedule.js";

const TIME_ZONE = "Europe/Istanbul";

function testScheduleHelpers(): void {
  const local1547 = new Date("2026-08-26T12:47:00Z");
  assert.equal(zonedDateKey(local1547, TIME_ZONE), "2026-08-26");
  assert.equal(paymentSlotKey(local1547, TIME_ZONE, 15), "2026-08-26T15:45");
  assert.equal(isDailyReminderDue(local1547, TIME_ZONE, "15:00"), true);
  assert.equal(
    isBeforeClosingReminderDue(
      new Date("2026-08-26T07:40:00Z"),
      TIME_ZONE,
      "10:55",
      15,
    ),
    true,
  );
  assert.equal(
    isBeforeClosingReminderDue(
      new Date("2026-08-26T07:39:00Z"),
      TIME_ZONE,
      "10:55",
      15,
    ),
    false,
  );
  assert.equal(
    isOrderingDate(new Date("2026-08-31T07:00:00Z"), TIME_ZONE, "lastWeekday"),
    true,
  );
  assert.equal(
    isOrderingDate(new Date("2026-08-30T07:00:00Z"), TIME_ZONE, "lastWeekday"),
    false,
  );
}

function testAutomationTargetsAndIdempotency(): void {
  const created = new Map<
    string,
    { targetUserId: number; type: NotificationType }
  >();
  let unpaid = [
    { orderId: 10, userId: 1, username: "Ödeme", totalPrice: 150 },
  ];

  const dependencies: NotificationAutomationDependencies = {
    getAutomationSettings: () => ({
      paymentReminderEnabled: true,
      paymentReminderIntervalMinutes: 15,
      gameReminderEnabled: true,
      gameReminderTime: "10:00",
      restaurantChangeEnabled: true,
      orderCutoffEnabled: true,
      orderCutoffMinutes: 15,
      voteReminderEnabled: true,
      voteReminderMinutes: 90,
      paymentConfirmationEnabled: true,
    }),
    getOrderingSettings: () => ({
      id: 1,
      order_start_time: "09:00",
      order_end_time: "10:55",
      is_ordering_enabled: 1,
      order_day_mode: "always",
      boss_battle_enabled: 1,
    }),
    getUnpaidOrders: () => unpaid,
    getUsersWithoutOrder: () => [{ id: 4, username: "Siparişsiz" }],
    getUsersWithoutVote: () => [{ id: 5, username: "Oysuz" }],
    getUsersWithLastPlay: () => [
      { id: 2, username: "Bugün oynadı", lastPlayedAt: "2026-08-26 06:00:00" },
      { id: 3, username: "Oynamadı", lastPlayedAt: null },
    ],
    createNotification: (input) => {
      if (!created.has(input.automationKey)) {
        created.set(input.automationKey, {
          targetUserId: input.targetUserId,
          type: input.type,
        });
      }
      return null;
    },
  };

  const dueTime = new Date("2026-08-26T07:40:00Z");
  runNotificationAutomationWithDependencies(dueTime, TIME_ZONE, dependencies);
  assert.equal(created.size, 4);
  assert.equal(
    Array.from(created.values()).some((item) => item.targetUserId === 2),
    false,
    "Bugün oynayan kullanıcı oyun bildirimi almamalı",
  );

  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T07:41:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(created.size, 4, "Aynı zaman dilimi ikinci kayıt üretmemeli");

  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T07:45:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(created.size, 5, "Yeni 15 dakikalık dilim yeni ödeme kaydı üretmeli");

  unpaid = [];
  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T08:00:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(
    Array.from(created.keys()).some((key) => key.includes("payment:10:2026-08-26T11:00")),
    false,
    "Ödenmiş, silinmiş veya arşivlenmiş sipariş hedeflenmemeli",
  );
}

testScheduleHelpers();
testAutomationTargetsAndIdempotency();
console.log("✅ Otomatik bildirim testleri başarılı");
