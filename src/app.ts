import express from "express";
import cors from "cors";
import fs from "fs";
import path from "path";
import { ROOT_DIR, SERVE_CLIENT } from "./config/env.js";

import authRoutes from "./routes/auth.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import menuRoutes from "./routes/menu.routes.js";
import ordersRoutes from "./routes/orders.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import eventsRoutes from "./routes/events.routes.js";
import restaurantRoutes from "./routes/restaurant.routes.js";
import voteRoutes from "./routes/vote.routes.js";
import gameScoreRoutes from "./routes/game-score.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import challengeRoutes from "./routes/challenge.routes.js";
import haliSahaRoutes from "./routes/halisaha.routes.js";
import { errorHandler } from "./middlewares/errorHandler.js";
import { authMiddleware, requireCompleteProfile } from "./middlewares/auth.js";
import { settingsController } from "./controllers/settings.controller.js";
import { ordersController } from "./controllers/orders.controller.js";

const app = express();

// ── Global middlewares ────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Routes ───────────────────────────────────────────────────────────────────
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use(
  "/api/admin/restaurants",
  authMiddleware,
  requireCompleteProfile,
  restaurantRoutes,
);
app.use("/api/votes", voteRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/orders", ordersRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/events", eventsRoutes);
app.use("/api/games", gameScoreRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/challenges", challengeRoutes);
app.use("/api/halisaha", haliSahaRoutes);

// ── Standalone endpoints ──────────────────────────────────────────────────────
// GET /api/ordering-status
app.get("/api/ordering-status", settingsController.getOrderingStatus);

// GET /api/leaderboard
app.get(
  "/api/leaderboard",
  authMiddleware,
  requireCompleteProfile,
  ordersController.getLeaderboard,
);

// ── Derlenmiş frontend (npm run serve) ──────────────────────────────────────
// `--serve-client` ile (exe'de her zaman) başlatılınca `vite build` çıktısı (dist/) bu sunucudan
// sunulur; dev modunda (npm run dev) frontend'i Vite verir, burası devre dışıdır.
const DIST_DIR = path.join(ROOT_DIR, "dist");
if (SERVE_CLIENT) {
  if (!fs.existsSync(path.join(DIST_DIR, "index.html"))) {
    console.warn("⚠️ dist/ bulunamadı; önce `npm run build` çalıştırın.");
  }
  // Dosya adı hash'li olanlar (assets/) uzun süre önbellekte kalabilir.
  app.use(
    "/assets",
    express.static(path.join(DIST_DIR, "assets"), { immutable: true, maxAge: "1y" }),
  );
  app.use(express.static(DIST_DIR, { index: false }));
  // React Router sayfaları: /api dışındaki her GET isteğine index.html dön.
  app.use((req, res, next) => {
    if (req.method !== "GET" || req.path.startsWith("/api")) return next();
    res.setHeader("Cache-Control", "no-cache");
    // root verilir ki yol üzerindeki noktalı klasörler (ör. .claude) "dotfile" sayılmasın.
    res.sendFile("index.html", { root: DIST_DIR });
  });
}

// ── Error handler (must be last) ─────────────────────────────────────────────
app.use(errorHandler);

export default app;
