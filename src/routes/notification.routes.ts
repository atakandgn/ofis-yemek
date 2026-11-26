import { Router } from "express";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";
import { notificationController } from "../controllers/notification.controller.js";

const router = Router();
router.use(authMiddleware, requireCompleteProfile);

router.get("/", notificationController.getMine);
router.post("/read-all", notificationController.markAllRead);
router.patch("/:id/read", notificationController.markRead);

export default router;
