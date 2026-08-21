import { Router } from "express";
import { ordersController } from "../controllers/orders.controller.js";
import { authMiddleware } from "../middlewares/auth.js";

const router = Router();

router.get("/", authMiddleware, ordersController.getOrders);
router.get("/history/me", authMiddleware, ordersController.getPersonalHistory);
router.post("/", authMiddleware, ordersController.saveOrder);
router.post("/favorites", authMiddleware, ordersController.addFavoriteOrder);
router.delete(
  "/favorites/:favoriteId",
  authMiddleware,
  ordersController.removeFavoriteOrder,
);
router.patch("/:userId/payment", authMiddleware, ordersController.updatePaymentStatus);
router.delete("/:identifier", authMiddleware, ordersController.deleteOrder);

export default router;
