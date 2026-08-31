import { API_BASE_URL } from "../constants";
import type {
  AppNotification,
  NotificationType,
  NotificationListResponse,
} from "../types";

function authHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

async function parseResponse<T>(response: Response): Promise<T> {
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? data.message ?? "Bildirim işlemi başarısız");
  }
  return data as T;
}

export const notificationService = {
  async getRecipientGroup(
    token: string,
    group: "unpaid",
  ): Promise<{
    recipients: Array<{ id: number; username: string; totalPrice: number }>;
    recipientCount: number;
  }> {
    const response = await fetch(
      `${API_BASE_URL}/admin/notifications/recipients?group=${group}`,
      { headers: authHeaders(token) },
    );
    return parseResponse<{
      recipients: Array<{ id: number; username: string; totalPrice: number }>;
      recipientCount: number;
    }>(response);
  },

  async getMine(token: string): Promise<NotificationListResponse> {
    const response = await fetch(`${API_BASE_URL}/notifications?limit=100`, {
      headers: authHeaders(token),
    });
    return parseResponse<NotificationListResponse>(response);
  },

  async markRead(token: string, notificationId: number): Promise<{ unreadCount: number }> {
    const response = await fetch(
      `${API_BASE_URL}/notifications/${notificationId}/read`,
      {
        method: "PATCH",
        headers: authHeaders(token),
      },
    );
    return parseResponse<{ unreadCount: number }>(response);
  },

  async markAllRead(token: string): Promise<{ unreadCount: number }> {
    const response = await fetch(`${API_BASE_URL}/notifications/read-all`, {
      method: "POST",
      headers: authHeaders(token),
    });
    return parseResponse<{ unreadCount: number }>(response);
  },

  async sendAsAdmin(
    token: string,
    input: {
      title: string;
      message: string;
      type: NotificationType;
      targetUserId: number | null;
      targetGroup?: "unpaid";
    },
  ): Promise<{
    notifications: AppNotification[];
    recipientCount: number | null;
  }> {
    const response = await fetch(`${API_BASE_URL}/admin/notifications`, {
      method: "POST",
      headers: authHeaders(token),
      body: JSON.stringify(input),
    });
    return parseResponse<{
      notifications: AppNotification[];
      recipientCount: number | null;
    }>(response);
  },
};
