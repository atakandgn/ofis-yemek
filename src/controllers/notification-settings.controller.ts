import type { NextFunction, Request, Response } from "express";
import { notificationSettingsService } from "../services/notification-settings.service.js";

export const notificationSettingsController = {
  get(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(notificationSettingsService.get());
    } catch (error) {
      next(error);
    }
  },

  update(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(notificationSettingsService.update(req.body ?? {}));
    } catch (error) {
      next(error);
    }
  },
};
