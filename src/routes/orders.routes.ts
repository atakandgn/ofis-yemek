import { Router } from "express";
import { ordersController } from "../controllers/orders.controller.js";
import { authMiddleware } from "../middlewares/auth.js";

const router = Router();

router.get("/", authMiddleware, ordersController.getOrders);
router.post("/", authMiddleware, ordersController.saveOrder);
router.patch("/:userId/payment", authMiddleware, ordersController.updatePaymentStatus);
router.delete("/:identifier", authMiddleware, ordersController.deleteOrder);

export default router;
