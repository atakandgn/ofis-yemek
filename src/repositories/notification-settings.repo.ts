import { db } from "../db/index.js";

export interface NotificationSettingsRow {
  id: number;
  payment_reminder_enabled: number;
  payment_reminder_interval_minutes: number;
  game_reminder_enabled: number;
  game_reminder_time: string;
  restaurant_change_enabled: number;
  order_cutoff_enabled: number;
  order_cutoff_minutes: number;
  vote_reminder_enabled: number;
  vote_reminder_minutes: number;
  payment_confirmation_enabled: number;
  updated_at: string;
}

export const notificationSettingsRepo = {
  get(): NotificationSettingsRow {
    return db
      .prepare("SELECT * FROM notification_settings WHERE id = 1")
      .get() as NotificationSettingsRow;
  },

  update(input: Omit<NotificationSettingsRow, "id" | "updated_at">): void {
    db.prepare(
      `UPDATE notification_settings
       SET payment_reminder_enabled = ?,
           payment_reminder_interval_minutes = ?,
           game_reminder_enabled = ?,
           game_reminder_time = ?,
           restaurant_change_enabled = ?,
           order_cutoff_enabled = ?,
           order_cutoff_minutes = ?,
           vote_reminder_enabled = ?,
           vote_reminder_minutes = ?,
           payment_confirmation_enabled = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = 1`,
    ).run(
      input.payment_reminder_enabled,
      input.payment_reminder_interval_minutes,
      input.game_reminder_enabled,
      input.game_reminder_time,
      input.restaurant_change_enabled,
      input.order_cutoff_enabled,
      input.order_cutoff_minutes,
      input.vote_reminder_enabled,
      input.vote_reminder_minutes,
      input.payment_confirmation_enabled,
    );
  },
};
