import {
  notificationRepo,
  type NotificationRow,
  type NotificationType,
} from "../repositories/notification.repo.js";
import { userRepo } from "../repositories/user.repo.js";
import { orderRepo } from "../repositories/order.repo.js";
import { publish, publishToUser } from "../realtime/sseHub.js";

const NOTIFICATION_TYPES: NotificationType[] = [
  "info",
  "success",
  "warning",
  "order",
  "payment",
  "result",
];

function formatNotification(row: NotificationRow, isRead = false) {
  return {
    id: row.id,
    title: row.title,
    message: row.message,
    type: row.type,
    targetUserId: row.target_user_id,
    createdAt: row.created_at,
    isRead: row.is_read !== undefined ? row.is_read === 1 : isRead,
    actionPath: row.automation_key?.startsWith("badge:")
      ? "/settings#badges"
      : row.automation_key?.startsWith("reward-wheel:")
        ? "/#reward-wheel"
        : null,
  };
}

interface CreateNotificationInput {
  title?: unknown;
  message?: unknown;
  type?: unknown;
  targetUserId?: unknown;
  targetGroup?: unknown;
}

function validateNotificationContent(input: CreateNotificationInput) {
  const title = typeof input.title === "string" ? input.title.trim() : "";
  const message =
    typeof input.message === "string" ? input.message.trim() : "";
  const type = input.type as NotificationType;

  if (title.length < 2 || title.length > 80) {
    throw { status: 400, message: "Başlık 2-80 karakter olmalı" };
  }
  if (message.length < 2 || message.length > 500) {
    throw { status: 400, message: "Mesaj 2-500 karakter olmalı" };
  }
  if (!NOTIFICATION_TYPES.includes(type)) {
    throw { status: 400, message: "Geçersiz bildirim türü" };
  }

  return { title, message, type };
}

function getUnpaidRecipients() {
  const recipients = new Map<
    number,
    { id: number; username: string; totalPrice: number }
  >();
  for (const order of orderRepo.getUnpaidApproved()) {
    const current = recipients.get(order.userId);
    recipients.set(order.userId, {
      id: order.userId,
      username: order.username,
      totalPrice: (current?.totalPrice ?? 0) + order.totalPrice,
    });
  }
  return Array.from(recipients.values()).sort((left, right) =>
    left.username.localeCompare(right.username, "tr-TR"),
  );
}

export const notificationService = {
  getForUser(userId: number, requestedLimit: unknown) {
    const parsedLimit = Number(requestedLimit);
    const limit = Number.isInteger(parsedLimit)
      ? Math.min(100, Math.max(1, parsedLimit))
      : 50;
    return {
      notifications: notificationRepo
        .getForUser(userId, limit)
        .map((row) => formatNotification(row)),
      unreadCount: notificationRepo.countUnread(userId),
    };
  },

  markRead(userId: number, notificationId: number) {
    if (!Number.isInteger(notificationId) || notificationId <= 0) {
      throw { status: 400, message: "Geçersiz bildirim" };
    }
    if (!notificationRepo.findVisibleById(notificationId, userId)) {
      throw { status: 404, message: "Bildirim bulunamadı" };
    }
    notificationRepo.markRead(notificationId, userId);
    return { unreadCount: notificationRepo.countUnread(userId) };
  },

  markAllRead(userId: number) {
    notificationRepo.markAllRead(userId);
    return { unreadCount: 0 };
  },

  create(input: CreateNotificationInput, createdByUserId: number | null) {
    const { title, message, type } = validateNotificationContent(input);

    let targetUserId: number | null = null;
    if (input.targetUserId !== undefined && input.targetUserId !== null) {
      targetUserId = Number(input.targetUserId);
      if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
        throw { status: 400, message: "Geçersiz hedef kullanıcı" };
      }
      const target = userRepo.findById(targetUserId);
      if (!target || !target.approved) {
        throw { status: 404, message: "Hedef kullanıcı bulunamadı" };
      }
    }

    const row = notificationRepo.create({
      title,
      message,
      type,
      targetUserId,
      createdByUserId,
    });
    const notification = formatNotification(row);
    const eventPayload = { notification };

    if (targetUserId === null) {
      publish("notificationCreated", eventPayload);
    } else {
      publishToUser(targetUserId, "notificationCreated", eventPayload);
    }

    return notification;
  },

  createAsAdmin(
    input: CreateNotificationInput,
    createdByUserId: number,
  ) {
    if (input.targetGroup === undefined || input.targetGroup === null) {
      const notification = this.create(input, createdByUserId);
      return {
        notifications: [notification],
        recipientCount: input.targetUserId == null ? null : 1,
      };
    }

    if (input.targetGroup !== "unpaid") {
      throw { status: 400, message: "Geçersiz alıcı grubu" };
    }
    if (input.targetUserId !== undefined && input.targetUserId !== null) {
      throw {
        status: 400,
        message: "Alıcı grubu ve tek kullanıcı birlikte seçilemez",
      };
    }

    validateNotificationContent(input);
    const recipients = getUnpaidRecipients();
    const notifications = recipients.map((recipient) =>
      this.create({ ...input, targetUserId: recipient.id }, createdByUserId),
    );
    return { notifications, recipientCount: recipients.length };
  },

  getRecipientGroup(group: unknown) {
    if (group !== "unpaid") {
      throw { status: 400, message: "Geçersiz alıcı grubu" };
    }
    const recipients = getUnpaidRecipients();
    return { recipients, recipientCount: recipients.length };
  },

  createSystem(input: {
    title: string;
    message: string;
    type: NotificationType;
    targetUserId?: number | null;
  }) {
    return this.create(
      {
        ...input,
        targetUserId: input.targetUserId ?? null,
      },
      null,
    );
  },

  createAutomated(input: {
    title: string;
    message: string;
    type: NotificationType;
    targetUserId: number | null;
    automationKey: string;
  }) {
    const row = notificationRepo.createAutomated(input);
    if (!row) return null;

    const notification = formatNotification(row);
    if (input.targetUserId === null) {
      publish("notificationCreated", { notification });
    } else {
      publishToUser(input.targetUserId, "notificationCreated", { notification });
    }
    return notification;
  },
};
