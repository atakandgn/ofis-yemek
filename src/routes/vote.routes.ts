import { Router } from "express";
import { voteController } from "../controllers/vote.controller.js";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";
import { requireRole } from "../middlewares/requireRole.js";

const router = Router();
router.use(authMiddleware, requireCompleteProfile);

router.get("/", voteController.getVotes);
router.post("/", voteController.vote);
router.delete("/reset-all", requireRole("admin"), voteController.resetAllVotes);
router.delete("/", voteController.removeVote);

export default router;
