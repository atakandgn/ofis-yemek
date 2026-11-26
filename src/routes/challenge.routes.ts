import { Router } from "express";
import { challengeController } from "../controllers/challenge.controller.js";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";

const router = Router();
router.use(authMiddleware, requireCompleteProfile);

router.get("/", challengeController.list);
router.post("/", challengeController.create);
router.post("/:id/accept", challengeController.accept);
router.post("/:id/decline", challengeController.decline);
router.post("/:id/cancel", challengeController.cancel);
router.post("/:id/ready", challengeController.ready);
router.post("/:id/score", challengeController.submitScore);

export default router;
