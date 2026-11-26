import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import {
  authMiddleware,
  requireCompleteProfile,
} from "../middlewares/auth.js";

const router = Router();

router.post("/register", authController.register);
router.post("/login", authController.login);
router.get("/me", authMiddleware, authController.me);
router.patch(
  "/profile/identity",
  authMiddleware,
  authController.completeIdentity,
);
router.put(
  "/profile",
  authMiddleware,
  requireCompleteProfile,
  authController.updateProfile,
);

export default router;
