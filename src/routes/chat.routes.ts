import { Router } from "express";
import { chatController } from "../controllers/chat.controller.js";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";

const router = Router();
router.use(authMiddleware, requireCompleteProfile);

router.get("/", chatController.getMessages);
router.post("/", chatController.sendMessage);
router.put("/:id", chatController.editMessage);
router.delete("/:id", chatController.deleteMessage);

export default router;
