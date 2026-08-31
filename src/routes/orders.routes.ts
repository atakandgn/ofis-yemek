import { Router } from "express";
import { ordersController } from "../controllers/orders.controller.js";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";

const router = Router();
router.use(authMiddleware, requireCompleteProfile);

router.get("/", ordersController.getOrders);
router.get("/history/me", ordersController.getPersonalHistory);
router.post("/", ordersController.saveOrder);
router.post("/favorites", ordersController.addFavoriteOrder);
router.delete(
  "/favorites/:favoriteId",
  ordersController.removeFavoriteOrder,
);
router.patch("/:userId/payment", ordersController.updatePaymentStatus);
router.delete("/:identifier", ordersController.deleteOrder);

export default router;
