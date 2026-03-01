import { chatRepo, type ChatMessage } from "../repositories/chat.repo.js";
import { publish } from "../realtime/sseHub.js";

export const chatService = {
  getMessages(limit: number): ChatMessage[] {
    return chatRepo.getRecent(limit);
  },

  sendMessage(userId: number, username: string, message: string): ChatMessage {
    if (!message || message.trim().length === 0) {
      throw { status: 400, message: "Mesaj boş olamaz" };
    }
    if (message.length > 500) {
      throw { status: 400, message: "Mesaj en fazla 500 karakter olabilir" };
    }

    const now = new Date().toISOString();
    const id = chatRepo.create(userId, username, message.trim(), now);

    const chatMessage: ChatMessage = {
      id,
      userId,
      username,
      message: message.trim(),
      createdAt: now,
      isEdited: 0,
    };

    publish("chatMessage", { chatMessage });
    return chatMessage;
  },

  editMessage(
    msgId: number | string,
    requesterId: number,
    requesterRole: string,
    message: string,
  ): ChatMessage {
    if (!message || message.trim().length === 0) {
      throw { status: 400, message: "Mesaj boş olamaz" };
    }

    const chatMsg = chatRepo.findById(msgId);
    if (!chatMsg) throw { status: 404, message: "Mesaj bulunamadı" };

    const isAdmin = requesterRole.toLowerCase() === "admin";
    const isOwner = Number(chatMsg.user_id) === Number(requesterId);

    if (!isAdmin) {
      if (!isOwner)
        throw { status: 403, message: "Bu mesajı düzenleme yetkiniz yok" };

      const diffMs = Date.now() - new Date(chatMsg.created_at).getTime();
      if (diffMs > 60 * 1000) {
        throw {
          status: 400,
          message:
            "Mesaj gönderildikten sonra en fazla 1 dakika içerisinde düzenlenebilir",
        };
      }
    }

    chatRepo.update(msgId, message.trim());

    const updated: ChatMessage = {
      id: chatMsg.id,
      userId: chatMsg.user_id,
      username: chatMsg.username,
      message: message.trim(),
      createdAt: chatMsg.created_at,
      isEdited: 1,
    };

    publish("chatMessageEdited", { chatMessage: updated });
    return updated;
  },

  deleteMessage(
    msgId: number | string,
    requesterRole: string,
    requesterUsername: string,
  ): void {
    const chatMsg = chatRepo.findById(msgId);
    if (!chatMsg) throw { status: 404, message: "Mesaj bulunamadı" };
    if (requesterRole !== "admin")
      throw { status: 403, message: "Bu mesajı silme yetkiniz yok" };

    chatRepo.delete(msgId);
    publish("chatMessageDeleted", {
      chatMessageId: Number(msgId),
      deletedBy: requesterUsername,
    });
  },
};
