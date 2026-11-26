import { db } from "../db/index.js";

export type NotificationType =
  | "info"
  | "success"
  | "warning"
  | "order"
  | "payment"
  | "result";

export interface NotificationRow {
  id: number;
  title: string;
  message: string;
  type: NotificationType;
  target_user_id: number | null;
  created_by_user_id: number | null;
  automation_key?: string | null;
  created_at: string;
  is_read?: number;
}

export const notificationRepo = {
  create(input: {
    title: string;
    message: string;
    type: NotificationType;
    targetUserId: number | null;
    createdByUserId: number | null;
  }): NotificationRow {
    const result = db
      .prepare(
        `INSERT INTO notifications
          (title, message, type, target_user_id, created_by_user_id)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(
        input.title,
        input.message,
        input.type,
        input.targetUserId,
        input.createdByUserId,
      );

    return db
      .prepare("SELECT * FROM notifications WHERE id = ?")
      .get(result.lastInsertRowid) as NotificationRow;
  },

  createAutomated(input: {
    title: string;
    message: string;
    type: NotificationType;
    targetUserId: number | null;
    automationKey: string;
  }): NotificationRow | null {
    const result = db
      .prepare(
        `INSERT OR IGNORE INTO notifications
          (title, message, type, target_user_id, created_by_user_id, automation_key)
         VALUES (?, ?, ?, ?, NULL, ?)`,
      )
      .run(
        input.title,
        input.message,
        input.type,
        input.targetUserId,
        input.automationKey,
      );

    if (result.changes === 0) return null;
    return db
      .prepare("SELECT * FROM notifications WHERE id = ?")
      .get(result.lastInsertRowid) as NotificationRow;
  },

  getForUser(userId: number, limit: number): NotificationRow[] {
    return db
      .prepare(
        `SELECT n.*,
                CASE WHEN nr.notification_id IS NULL THEN 0 ELSE 1 END AS is_read
         FROM notifications n
         LEFT JOIN notification_reads nr
           ON nr.notification_id = n.id AND nr.user_id = ?
         WHERE n.target_user_id IS NULL OR n.target_user_id = ?
         ORDER BY n.id DESC
         LIMIT ?`,
      )
      .all(userId, userId, limit) as NotificationRow[];
  },

  countUnread(userId: number): number {
    const row = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM notifications n
         WHERE (n.target_user_id IS NULL OR n.target_user_id = ?)
           AND NOT EXISTS (
             SELECT 1 FROM notification_reads nr
             WHERE nr.notification_id = n.id AND nr.user_id = ?
           )`,
      )
      .get(userId, userId) as { count: number };
    return row.count;
  },

  findVisibleById(id: number, userId: number): NotificationRow | undefined {
    return db
      .prepare(
        `SELECT * FROM notifications
         WHERE id = ? AND (target_user_id IS NULL OR target_user_id = ?)`,
      )
      .get(id, userId) as NotificationRow | undefined;
  },

  markRead(notificationId: number, userId: number): void {
    db.prepare(
      `INSERT OR IGNORE INTO notification_reads (notification_id, user_id)
       VALUES (?, ?)`,
    ).run(notificationId, userId);
  },

  markAllRead(userId: number): void {
    db.prepare(
      `INSERT OR IGNORE INTO notification_reads (notification_id, user_id)
       SELECT id, ? FROM notifications
       WHERE target_user_id IS NULL OR target_user_id = ?`,
    ).run(userId, userId);
  },
};
