import { Router } from "express";
import { settingsController } from "../controllers/settings.controller.js";

const router = Router();

// GET /api/settings
router.get("/", settingsController.getSettings);

export default router;
