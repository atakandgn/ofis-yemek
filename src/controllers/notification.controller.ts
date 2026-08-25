import type { NextFunction, Request, Response } from "express";
import { notificationService } from "../services/notification.service.js";

export const notificationController = {
  getMine(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(notificationService.getForUser(req.user.id, req.query.limit));
    } catch (error) {
      next(error);
    }
  },

  markRead(req: Request, res: Response, next: NextFunction): void {
    try {
      const id = Number(req.params.id);
      res.json(notificationService.markRead(req.user.id, id));
    } catch (error) {
      next(error);
    }
  },

  markAllRead(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(notificationService.markAllRead(req.user.id));
    } catch (error) {
      next(error);
    }
  },

  sendAsAdmin(req: Request, res: Response, next: NextFunction): void {
    try {
      const notification = notificationService.create(req.body ?? {}, req.user.id);
      res.status(201).json({ notification });
    } catch (error) {
      next(error);
    }
  },
};
