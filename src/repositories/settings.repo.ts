import { db } from "../db/index.js";

export interface Settings {
  id: number;
  order_start_time: string;
  order_end_time: string;
  is_ordering_enabled: number;
  order_day_mode: string;
  boss_battle_enabled: number;
}

export const settingsRepo = {
  get(): Settings {
    return db.prepare("SELECT * FROM settings WHERE id = 1").get() as Settings;
  },

  update(
    startTime: string,
    endTime: string,
    enabled: number,
    mode: string,
    bossBattleEnabled: number,
  ): void {
    db.prepare(
      `
      UPDATE settings
      SET order_start_time = ?,
          order_end_time = ?,
          is_ordering_enabled = ?,
          order_day_mode = ?,
          boss_battle_enabled = ?
      WHERE id = 1
    `,
    ).run(startTime, endTime, enabled, mode, bossBattleEnabled);
  },
};
