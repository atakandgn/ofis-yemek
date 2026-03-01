import type { Request, Response, NextFunction } from "express";
import { settingsService } from "../services/settings.service.js";

export const menuController = {
  getPublicMenu(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(settingsService.getMenu(true));
    } catch (error) {
      next(error);
    }
  },

  getAdminMenu(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(settingsService.getMenu(false));
    } catch (error) {
      next(error);
    }
  },

  addMenuItem(req: Request, res: Response, next: NextFunction): void {
    try {
      const { name, price } = req.body as { name: string; price: number };
      const item = settingsService.addMenuItem(name, price);
      res.json(item);
    } catch (error) {
      next(error);
    }
  },

  updateMenuItem(req: Request, res: Response, next: NextFunction): void {
    try {
      const menuId = parseInt(req.params.id as string, 10);
      const item = settingsService.updateMenuItem(menuId, req.body);
      res.json(item);
    } catch (error) {
      next(error);
    }
  },

  deleteMenuItem(req: Request, res: Response, next: NextFunction): void {
    try {
      settingsService.deleteMenuItem(parseInt(req.params.id as string, 10));
      res.json({ message: "Menü öğesi silindi" });
    } catch (error) {
      next(error);
    }
  },
};
