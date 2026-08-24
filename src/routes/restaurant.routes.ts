import { Router } from "express";
import { restaurantController } from "../controllers/restaurant.controller.js";
import { requireRole } from "../middlewares/requireRole.js";

const router = Router();

// All routes require admin
router.use(requireRole("admin"));

router.get("/", restaurantController.getAll);
router.post("/", restaurantController.create);
router.put("/:id", restaurantController.update);
router.post("/:id/activate", restaurantController.activate);
router.delete("/:id", restaurantController.delete);

export default router;
