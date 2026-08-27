import { notificationSettingsRepo } from "../repositories/notification-settings.repo.js";

export interface NotificationSettingsDto {
  paymentReminderEnabled: boolean;
  paymentReminderIntervalMinutes: number;
  gameReminderEnabled: boolean;
  gameReminderTime: string;
  restaurantChangeEnabled: boolean;
  orderCutoffEnabled: boolean;
  orderCutoffMinutes: number;
  voteReminderEnabled: boolean;
  voteReminderMinutes: number;
  paymentConfirmationEnabled: boolean;
}

function toDto(): NotificationSettingsDto {
  const row = notificationSettingsRepo.get();
  return {
    paymentReminderEnabled: row.payment_reminder_enabled === 1,
    paymentReminderIntervalMinutes: row.payment_reminder_interval_minutes,
    gameReminderEnabled: row.game_reminder_enabled === 1,
    gameReminderTime: row.game_reminder_time,
    restaurantChangeEnabled: row.restaurant_change_enabled === 1,
    orderCutoffEnabled: row.order_cutoff_enabled === 1,
    orderCutoffMinutes: row.order_cutoff_minutes,
    voteReminderEnabled: row.vote_reminder_enabled === 1,
    voteReminderMinutes: row.vote_reminder_minutes,
    paymentConfirmationEnabled: row.payment_confirmation_enabled === 1,
  };
}

function booleanValue(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function integerValue(
  value: unknown,
  fallback: number,
  min: number,
  max: number,
  fieldName: string,
): number {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw {
      status: 400,
      message: `${fieldName} ${min}-${max} arasında tam sayı olmalı`,
    };
  }
  return parsed;
}

export const notificationSettingsService = {
  get(): NotificationSettingsDto {
    return toDto();
  },

  update(input: Partial<NotificationSettingsDto>): NotificationSettingsDto {
    const current = toDto();
    const gameReminderTime = input.gameReminderTime ?? current.gameReminderTime;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(gameReminderTime)) {
      throw { status: 400, message: "Oyun bildirim saati HH:mm formatında olmalı" };
    }

    const updated: NotificationSettingsDto = {
      paymentReminderEnabled: booleanValue(
        input.paymentReminderEnabled,
        current.paymentReminderEnabled,
      ),
      paymentReminderIntervalMinutes: integerValue(
        input.paymentReminderIntervalMinutes,
        current.paymentReminderIntervalMinutes,
        1,
        1440,
        "Ödeme bildirim aralığı",
      ),
      gameReminderEnabled: booleanValue(
        input.gameReminderEnabled,
        current.gameReminderEnabled,
      ),
      gameReminderTime,
      restaurantChangeEnabled: booleanValue(
        input.restaurantChangeEnabled,
        current.restaurantChangeEnabled,
      ),
      orderCutoffEnabled: booleanValue(
        input.orderCutoffEnabled,
        current.orderCutoffEnabled,
      ),
      orderCutoffMinutes: integerValue(
        input.orderCutoffMinutes,
        current.orderCutoffMinutes,
        1,
        240,
        "Sipariş hatırlatma süresi",
      ),
      voteReminderEnabled: booleanValue(
        input.voteReminderEnabled,
        current.voteReminderEnabled,
      ),
      voteReminderMinutes: integerValue(
        input.voteReminderMinutes,
        current.voteReminderMinutes,
        1,
        240,
        "Oy hatırlatma süresi",
      ),
      paymentConfirmationEnabled: booleanValue(
        input.paymentConfirmationEnabled,
        current.paymentConfirmationEnabled,
      ),
    };

    notificationSettingsRepo.update({
      payment_reminder_enabled: updated.paymentReminderEnabled ? 1 : 0,
      payment_reminder_interval_minutes: updated.paymentReminderIntervalMinutes,
      game_reminder_enabled: updated.gameReminderEnabled ? 1 : 0,
      game_reminder_time: updated.gameReminderTime,
      restaurant_change_enabled: updated.restaurantChangeEnabled ? 1 : 0,
      order_cutoff_enabled: updated.orderCutoffEnabled ? 1 : 0,
      order_cutoff_minutes: updated.orderCutoffMinutes,
      vote_reminder_enabled: updated.voteReminderEnabled ? 1 : 0,
      vote_reminder_minutes: updated.voteReminderMinutes,
      payment_confirmation_enabled: updated.paymentConfirmationEnabled ? 1 : 0,
    });
    return updated;
  },
};
