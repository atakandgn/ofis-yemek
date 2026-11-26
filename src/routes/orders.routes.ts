import { Router } from "express";
import { ordersController } from "../controllers/orders.controller.js";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";
import { mealReviewService } from "../services/meal-review.service.js";

const router = Router();
router.use(authMiddleware, requireCompleteProfile);

router.get("/", ordersController.getOrders);
router.get("/history/me", ordersController.getPersonalHistory);
router.get("/reviews/me", (req, res, next) => {
  try { res.json(mealReviewService.list(req.user.id)); } catch (error) { next(error); }
});
router.put("/history/:historyId/review", (req, res, next) => {
  try {
    res.json(mealReviewService.save(req.user.id, Number(req.params.historyId), req.body?.rating, req.body?.comment ?? ""));
  } catch (error) { next(error); }
});
router.post("/", ordersController.saveOrder);
router.post("/favorites", ordersController.addFavoriteOrder);
router.delete(
  "/favorites/:favoriteId",
  ordersController.removeFavoriteOrder,
);
router.patch("/:userId/payment", ordersController.updatePaymentStatus);
router.delete("/:identifier", ordersController.deleteOrder);

export default router;
