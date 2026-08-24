import { Router } from "express";
import { chatController } from "../controllers/chat.controller.js";
import { authMiddleware } from "../middlewares/auth.js";

const router = Router();

router.get("/", authMiddleware, chatController.getMessages);
router.post("/", authMiddleware, chatController.sendMessage);
router.put("/:id", authMiddleware, chatController.editMessage);
router.delete("/:id", authMiddleware, chatController.deleteMessage);

export default router;
