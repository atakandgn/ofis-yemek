import { Router } from "express";
import { authMiddleware } from "../middlewares/auth.js";
import { notificationController } from "../controllers/notification.controller.js";

const router = Router();

router.get("/", authMiddleware, notificationController.getMine);
router.post("/read-all", authMiddleware, notificationController.markAllRead);
router.patch("/:id/read", authMiddleware, notificationController.markRead);

export default router;
