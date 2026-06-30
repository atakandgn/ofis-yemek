import { Router } from "express";
import { voteController } from "../controllers/vote.controller.js";
import { authMiddleware } from "../middlewares/auth.js";

const router = Router();

router.get("/", authMiddleware, voteController.getVotes);
router.post("/", authMiddleware, voteController.vote);
router.delete("/", authMiddleware, voteController.removeVote);

export default router;
