import type { Request, Response, NextFunction } from "express";
import { authService } from "../services/auth.service.js";

export const authController = {
  register(req: Request, res: Response, next: NextFunction): void {
    try {
      authService.register(req.body);
      res.json({ message: "Kayıt başarılı! Admin onayı bekleniyor." });
    } catch (error) {
      next(error);
    }
  },

  login(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = authService.login(req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  me(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = authService.getMe(req.user.id);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  completeIdentity(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = authService.completeIdentity(req.user.id, req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },

  updateProfile(req: Request, res: Response, next: NextFunction): void {
    try {
      const result = authService.updateProfile(req.user.id, req.body);
      res.json(result);
    } catch (error) {
      next(error);
    }
  },
};
