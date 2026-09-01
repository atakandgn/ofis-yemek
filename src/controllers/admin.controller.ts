import type { Request, Response, NextFunction } from "express";
import { adminService } from "../services/admin.service.js";
import { adminDashboardService } from "../services/admin-dashboard.service.js";

export const adminController = {
  getDashboard(req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(adminDashboardService.getDashboard(req.query.from, req.query.to));
    } catch (error) {
      next(error);
    }
  },

  downloadOrdersCsv(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = adminDashboardService.getCsv(req.query.from, req.query.to);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="foody-siparis-raporu-${result.range.from}-${result.range.to}.csv"`,
      );
      res.send(result.csv);
    } catch (error) {
      next(error);
    }
  },
  getPendingUsers(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(adminService.getPendingUsers());
    } catch (error) {
      next(error);
    }
  },

  getAllUsers(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(adminService.getAllUsers());
    } catch (error) {
      next(error);
    }
  },

  approveUser(req: Request, res: Response, next: NextFunction): void {
    try {
      adminService.approveUser(parseInt(req.params.id as string, 10));
      res.json({ message: "Kullanıcı onaylandı" });
    } catch (error) {
      next(error);
    }
  },

  deleteUser(req: Request, res: Response, next: NextFunction): void {
    try {
      adminService.deleteUser(parseInt(req.params.id as string, 10));
      res.json({ message: "Kullanıcı silindi" });
    } catch (error) {
      next(error);
    }
  },

  updateUser(req: Request, res: Response, next: NextFunction): void {
    try {
      const { username, name, surname, approved, role } = req.body as {
        username?: string;
        name?: string;
        surname?: string;
        approved?: boolean;
        role?: string;
      };
      adminService.updateUser(parseInt(req.params.id as string, 10), {
        username,
        name,
        surname,
        approved,
        role,
      });
      res.json({ message: "Kullanıcı güncellendi" });
    } catch (error) {
      next(error);
    }
  },

  getOrderHistory(_req: Request, res: Response, next: NextFunction): void {
    try {
      res.json(adminService.getOrderHistory());
    } catch (error) {
      next(error);
    }
  },

  updateUserPassword(req: Request, res: Response, next: NextFunction): void {
    try {
      const { password } = req.body as { password?: string };
      if (!password) {
        res.status(400).json({ error: "Şifre boş olamaz" });
        return;
      }
      adminService.updateUserPassword(
        parseInt(req.params.id as string, 10),
        password,
      );
      res.json({ message: "Şifre güncellendi" });
    } catch (error) {
      next(error);
    }
  },
};
