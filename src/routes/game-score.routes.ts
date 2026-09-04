import { Router } from "express";
import { gameScoreController } from "../controllers/game-score.controller.js";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";

const router = Router();
router.use(authMiddleware, requireCompleteProfile);

router.post("/scores", gameScoreController.submit);
router.get("/seasons", gameScoreController.getSeasons);
router.get("/badges/me", gameScoreController.getMyBadges);
router.patch("/badges/equipped", gameScoreController.equipBadge);
router.get("/rewards/me", gameScoreController.getMyRewards);
router.post("/rewards/spin", gameScoreController.spinReward);
router.get("/leaderboard", gameScoreController.getLeaderboard);

export default router;
