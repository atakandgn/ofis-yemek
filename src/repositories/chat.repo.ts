import { db } from "../db/index.js";

export interface ChatRow {
  id: number;
  user_id: number;
  username: string;
  message: string;
  created_at: string;
  is_edited: number;
}

export interface ChatMessage {
  id: number;
  userId: number;
  username: string;
  message: string;
  createdAt: string;
  isEdited: number;
}

function formatMessage(m: ChatRow): ChatMessage {
  return {
    id: m.id,
    userId: m.user_id,
    username: m.username,
    message: m.message,
    createdAt: m.created_at,
    isEdited: m.is_edited,
  };
}

export const chatRepo = {
  getRecent(limit: number): ChatMessage[] {
    const rows = db
      .prepare(
        `SELECT id, user_id, username, message, created_at, is_edited
         FROM chat_messages
         ORDER BY id DESC
         LIMIT ?`,
      )
      .all(limit) as ChatRow[];
    return rows.reverse().map(formatMessage);
  },

  findById(id: number | string): ChatRow | undefined {
    return db.prepare("SELECT * FROM chat_messages WHERE id = ?").get(id) as
      | ChatRow
      | undefined;
  },

  create(
    userId: number,
    username: string,
    message: string,
    createdAt: string,
  ): number {
    const result = db
      .prepare(
        "INSERT INTO chat_messages (user_id, username, message, created_at) VALUES (?, ?, ?, ?)",
      )
      .run(userId, username, message, createdAt);
    return result.lastInsertRowid as number;
  },

  update(id: number | string, message: string): void {
    db.prepare(
      "UPDATE chat_messages SET message = ?, is_edited = 1 WHERE id = ?",
    ).run(message, id);
  },

  delete(id: number | string): void {
    db.prepare("DELETE FROM chat_messages WHERE id = ?").run(id);
  },
};
