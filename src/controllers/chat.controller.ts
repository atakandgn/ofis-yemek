import type { Request, Response, NextFunction } from "express";
import { chatService } from "../services/chat.service.js";

export const chatController = {
  getMessages(req: Request, res: Response, next: NextFunction): void {
    try {
      const limit = parseInt(String(req.query.limit) || "50", 10);
      res.json(chatService.getMessages(limit));
    } catch (error) {
      next(error);
    }
  },

  sendMessage(req: Request, res: Response, next: NextFunction): void {
    try {
      const { message } = req.body as { message: string };
      const result = chatService.sendMessage(
        req.user.id,
        req.user.username,
        message,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  editMessage(req: Request, res: Response, next: NextFunction): void {
    try {
      const { message } = req.body as { message: string };
      const result = chatService.editMessage(
        req.params.id as string,
        req.user.id,
        req.user.role,
        message,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  deleteMessage(req: Request, res: Response, next: NextFunction): void {
    try {
      chatService.deleteMessage(
        req.params.id as string,
        req.user.role,
        req.user.username,
      );
      res.json({
        message: "Mesaj silindi",
        chatMessageId: Number(req.params.id),
      });
    } catch (error) {
      next(error);
    }
  },
};
