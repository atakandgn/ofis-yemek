import type { Request, Response, NextFunction } from "express";
import { orderService } from "../services/order.service.js";

export const ordersController = {
  getOrders(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(orderService.getOrders());
    } catch (error) {
      next(error);
    }
  },

  saveOrder(req: Request, res: Response, next: NextFunction): void {
    try {
      const { choices } = req.body;
      const result = orderService.saveOrder(
        req.user.id,
        req.user.username,
        req.user.role,
        choices,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  deleteOrder(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = orderService.deleteOrder(
        req.user.id,
        req.user.role,
        req.params.identifier as string,
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  getLeaderboard(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(orderService.getLeaderboard());
    } catch (error) {
      next(error);
    }
  },

  archiveOrders(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(orderService.archiveOrders());
    } catch (error) {
      next(error);
    }
  },
};
