import type { Request, Response, NextFunction } from "express";
import { verifyToken, type JwtPayload } from "../utils/jwt.js";
import { userRepo } from "../repositories/user.repo.js";
import { hasCompleteIdentity } from "../utils/personName.js";

// Extend Express Request with user payload
declare global {
  namespace Express {
    interface Request {
      user: JwtPayload;
    }
  }
}

export function requireCompleteProfile(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const user = userRepo.findById(req.user.id);
  if (!user) {
    res.status(401).json({ error: "Kullanıcı bulunamadı" });
    return;
  }
  if (!hasCompleteIdentity(user)) {
    res.status(428).json({
      error: "Devam etmek için ad ve soyad bilgilerinizi tamamlayın",
      code: "PROFILE_INCOMPLETE",
    });
    return;
  }
  next();
}

export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    res.status(401).json({ error: "Token gerekli" });
    return;
  }
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    res.status(401).json({ error: "Geçersiz token" });
  }
}
