import { APP_TIMEZONE } from "../config/env.js";
import { orderRepo } from "../repositories/order.repo.js";
import { settingsRepo } from "../repositories/settings.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import {
  runNotificationAutomationWithDependencies,
  type NotificationAutomationDependencies,
} from "./notification-automation.js";
import { notificationService } from "./notification.service.js";
import { notificationSettingsService } from "./notification-settings.service.js";
import { gameSeasonService } from "./game-season.service.js";

const TICK_MS = 60_000;

const dependencies: NotificationAutomationDependencies = {
  getAutomationSettings: () => notificationSettingsService.get(),
  getOrderingSettings: () => settingsRepo.get(),
  getUnpaidOrders: () => orderRepo.getUnpaidApproved(),
  getUsersWithoutOrder: () => userRepo.getApprovedWithoutOrder(),
  getUsersWithoutVote: () => userRepo.getApprovedWithoutVote(),
  getUsersWithLastPlay: () => userRepo.getApprovedUsersWithLastPlay(),
  createNotification: (input) => notificationService.createAutomated(input),
};

export function runNotificationAutomation(now = new Date()): void {
  runNotificationAutomationWithDependencies(now, APP_TIMEZONE, dependencies);
}

export function startNotificationScheduler(): NodeJS.Timeout {
  const tick = () => {
    try {
      gameSeasonService.ensureCurrent();
      runNotificationAutomation();
    } catch (error) {
      console.error("Otomatik bildirim kontrolü başarısız:", error);
    }
  };

  tick();
  const timer = setInterval(tick, TICK_MS);
  timer.unref();
  console.log(`🔔 Otomatik bildirim zamanlayıcısı başladı (${APP_TIMEZONE})`);
  return timer;
}
