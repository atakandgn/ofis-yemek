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
  isWithinTimeWindow,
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
    isWithinTimeWindow(
      new Date("2026-08-26T08:59:00Z"),
      TIME_ZONE,
      "12:00",
      "18:00",
    ),
    false,
    "Ödeme penceresi 12:00'dan önce başlamamalı",
  );
  assert.equal(
    isWithinTimeWindow(
      new Date("2026-08-26T09:00:00Z"),
      TIME_ZONE,
      "12:00",
      "18:00",
    ),
    true,
    "12:00 ödeme penceresine dahil olmalı",
  );
  assert.equal(
    isWithinTimeWindow(
      new Date("2026-08-26T15:00:00Z"),
      TIME_ZONE,
      "12:00",
      "18:00",
    ),
    true,
    "18:00 son ödeme slotu olmalı",
  );
  assert.equal(
    isWithinTimeWindow(
      new Date("2026-08-26T15:01:00Z"),
      TIME_ZONE,
      "12:00",
      "18:00",
    ),
    false,
    "18:00'dan sonra ödeme bildirimi gönderilmemeli",
  );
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
  assert.equal(created.size, 3);
  assert.equal(
    Array.from(created.values()).some((item) => item.targetUserId === 2),
    false,
    "Bugün oynayan kullanıcı oyun bildirimi almamalı",
  );

  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T07:41:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(
    created.size,
    3,
    "12:00 öncesinde ödeme bildirimi üretilmemeli",
  );

  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T09:00:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(created.size, 4, "12:00 ilk ödeme kaydını üretmeli");

  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T09:01:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(created.size, 4, "Aynı 15 dakikalık slot tekrarlanmamalı");

  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T09:15:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(created.size, 5, "Yeni 15 dakikalık dilim yeni ödeme kaydı üretmeli");

  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T15:00:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(created.size, 6, "18:00 son ödeme kaydını üretmeli");

  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T15:01:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(created.size, 6, "18:00 sonrasında ödeme kaydı üretilmemeli");

  unpaid = [];
  runNotificationAutomationWithDependencies(
    new Date("2026-08-26T09:30:00Z"), TIME_ZONE, dependencies,
  );
  assert.equal(
    Array.from(created.keys()).some((key) => key.includes("payment:10:2026-08-26T12:30")),
    false,
    "Ödenmiş, silinmiş veya arşivlenmiş sipariş hedeflenmemeli",
  );
}

testScheduleHelpers();
testAutomationTargetsAndIdempotency();
console.log("✅ Otomatik bildirim testleri başarılı");
