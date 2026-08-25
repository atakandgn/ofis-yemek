import { Router } from "express";
import { gameScoreController } from "../controllers/game-score.controller.js";
import { authMiddleware } from "../middlewares/auth.js";

const router = Router();

router.post("/scores", authMiddleware, gameScoreController.submit);
router.get("/leaderboard", authMiddleware, gameScoreController.getLeaderboard);

export default router;
