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
      const { choices, note, couponId } = req.body;
      const result = orderService.saveOrder(
        req.user.id,
        req.user.username,
        req.user.role,
        choices,
        note ?? null,
        couponId ?? null,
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

  updatePaymentStatus(req: Request, res: Response, next: NextFunction): void {
    try {
      const targetUserId = parseInt(String(req.params.userId), 10);
      const { isPaid } = req.body;
      if (typeof isPaid !== "boolean" || !Number.isInteger(targetUserId) || targetUserId <= 0) {
        res.status(400).json({ error: "Geçersiz ödeme bilgisi" });
        return;
      }
      const result = orderService.updatePaymentStatus(
        req.user.id,
        req.user.role,
        targetUserId,
        Boolean(isPaid),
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

  getPersonalHistory(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(orderService.getPersonalHistory(req.user.id));
    } catch (error) {
      next(error);
    }
  },

  addFavoriteOrder(req: Request, res: Response, next: NextFunction): void {
    try {
      const { choices, note } = req.body ?? {};
      res.status(201).json(
        orderService.addFavoriteOrder(req.user.id, choices, note ?? null),
      );
    } catch (error) {
      next(error);
    }
  },

  removeFavoriteOrder(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(
        orderService.removeFavoriteOrder(
          req.user.id,
          Number(req.params.favoriteId),
        ),
      );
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
