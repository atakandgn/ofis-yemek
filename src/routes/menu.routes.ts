import { Router } from "express";
import { menuController } from "../controllers/menu.controller.js";

const router = Router();

// Public menu
router.get("/", menuController.getPublicMenu);

export default router;
