import { Router } from "express";
import { adminController } from "../controllers/admin.controller.js";
import { menuController } from "../controllers/menu.controller.js";
import { ordersController } from "../controllers/orders.controller.js";
import { settingsController } from "../controllers/settings.controller.js";
import { authMiddleware, requireCompleteProfile } from "../middlewares/auth.js";
import { requireRole } from "../middlewares/requireRole.js";
import { notificationController } from "../controllers/notification.controller.js";
import { notificationSettingsController } from "../controllers/notification-settings.controller.js";

const router = Router();

const adminOnly = [authMiddleware, requireCompleteProfile, requireRole("admin")];

// Dashboard and reports
router.get("/dashboard", ...adminOnly, adminController.getDashboard);
router.get(
  "/reports/orders.csv",
  ...adminOnly,
  adminController.downloadOrdersCsv,
);

// User management
router.get("/pending-users", ...adminOnly, adminController.getPendingUsers);
router.get("/users", ...adminOnly, adminController.getAllUsers);
router.post("/approve-user/:id", ...adminOnly, adminController.approveUser);
router.delete("/user/:id", ...adminOnly, adminController.deleteUser);
router.put("/user/:id", ...adminOnly, adminController.updateUser);
router.put("/user/:id/password", ...adminOnly, adminController.updateUserPassword);

// Menu management (admin)
router.get("/menu", ...adminOnly, menuController.getAdminMenu);
router.post("/menu", ...adminOnly, menuController.addMenuItem);
router.put("/menu/:id", ...adminOnly, menuController.updateMenuItem);
router.delete("/menu/:id", ...adminOnly, menuController.deleteMenuItem);
router.put(
  "/menu/:id/assign-restaurant",
  ...adminOnly,
  menuController.assignRestaurant,
);

// Settings
router.put("/settings", ...adminOnly, settingsController.updateSettings);
router.get(
  "/notification-settings",
  ...adminOnly,
  notificationSettingsController.get,
);
router.put(
  "/notification-settings",
  ...adminOnly,
  notificationSettingsController.update,
);

// Orders
router.post("/archive-orders", ...adminOnly, ordersController.archiveOrders);
router.get("/order-history", ...adminOnly, adminController.getOrderHistory);

// In-app notifications
router.get(
  "/notifications/recipients",
  ...adminOnly,
  notificationController.getRecipientGroup,
);
router.post(
  "/notifications",
  ...adminOnly,
  notificationController.sendAsAdmin,
);

export default router;
