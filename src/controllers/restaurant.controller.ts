import { Request, Response, NextFunction } from "express";
import { restaurantService } from "../services/restaurant.service.js";

export const restaurantController = {
  getAll(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ restaurants: restaurantService.getAll() });
    } catch (e) {
      next(e);
    }
  },

  create(req: Request, res: Response, next: NextFunction) {
    try {
      const { name } = req.body as { name: string };
      const restaurant = restaurantService.create(name);
      res.status(201).json({ restaurant });
    } catch (e) {
      next(e);
    }
  },

  update(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseInt(req.params.id as string, 10);
      const { name } = req.body as { name: string };
      const restaurant = restaurantService.update(id, name);
      res.json({ restaurant });
    } catch (e) {
      next(e);
    }
  },

  activate(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseInt(req.params.id as string, 10);
      const restaurants = restaurantService.activate(id);
      res.json({ restaurants });
    } catch (e) {
      next(e);
    }
  },

  delete(req: Request, res: Response, next: NextFunction) {
    try {
      const id = parseInt(req.params.id as string, 10);
      restaurantService.delete(id);
      res.json({ message: "Restoran silindi" });
    } catch (e) {
      next(e);
    }
  },
};
