import type { Request, Response, NextFunction } from "express";
import { settingsService } from "../services/settings.service.js";

export const settingsController = {
  getSettings(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(settingsService.getSettings());
    } catch (error) {
      next(error);
    }
  },

  getOrderingStatus(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(settingsService.getOrderingStatus());
    } catch (error) {
      next(error);
    }
  },

  updateSettings(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = settingsService.updateSettings(req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
};
