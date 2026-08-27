import { Router } from "express";
import { gameScoreController } from "../controllers/game-score.controller.js";
import { authMiddleware } from "../middlewares/auth.js";

const router = Router();

router.post("/scores", authMiddleware, gameScoreController.submit);
router.get("/seasons", authMiddleware, gameScoreController.getSeasons);
router.get("/badges/me", authMiddleware, gameScoreController.getMyBadges);
router.patch("/badges/equipped", authMiddleware, gameScoreController.equipBadge);
router.get("/leaderboard", authMiddleware, gameScoreController.getLeaderboard);

export default router;
