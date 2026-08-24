import type { Request, Response, NextFunction } from "express";
import { settingsService } from "../services/settings.service.js";
import { menuRepo } from "../repositories/menu.repo.js";
import { publish } from "../realtime/sseHub.js";

export const menuController = {
  getPublicMenu(_req: Request, res: Response, next: NextFunction): void {
    try {
      // Returns only items from the currently active restaurant
      res.json(menuRepo.getByActiveRestaurant());
    } catch (error) {
      next(error);
    }
  },

  getAdminMenu(req: Request, res: Response, next: NextFunction): void {
    try {
      const restaurantId = req.query.restaurantId
        ? parseInt(req.query.restaurantId as string, 10)
        : undefined;
      res.json(settingsService.getMenu(false, restaurantId));
    } catch (error) {
      next(error);
    }
  },

  addMenuItem(req: Request, res: Response, next: NextFunction): void {
    try {
      const { name, price, restaurantId } = req.body as {
        name: string;
        price: number;
        restaurantId?: number;
      };
      const item = settingsService.addMenuItem(name, price, restaurantId);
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

  assignRestaurant(req: Request, res: Response, next: NextFunction): void {
    try {
      const menuId = parseInt(req.params.id as string, 10);
      const { restaurantId } = req.body as { restaurantId: number | null };
      const item = menuRepo.findById(menuId);
      if (!item) throw { status: 404, message: "Menü öğesi bulunamadı" };
      menuRepo.assignRestaurant(menuId, restaurantId ?? null);
      publish("menuUpdated", { menu: menuRepo.getByActiveRestaurant() });
      res.json({ message: "Ürün ataması güncellendi" });
    } catch (error) {
      next(error);
    }
  },
};
