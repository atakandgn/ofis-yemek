import type { Request, Response } from "express";
import { verifyToken } from "../utils/jwt.js";
import {
  addClient,
  createClientId,
  removeClient,
} from "../realtime/sseHub.js";
import { orderRepo } from "../repositories/order.repo.js";
import { menuRepo } from "../repositories/menu.repo.js";
import { settingsRepo } from "../repositories/settings.repo.js";
import { isOrderingAllowed, getNextOrderDate } from "../utils/orderingRules.js";
import { userRepo } from "../repositories/user.repo.js";
import { hasCompleteIdentity } from "../utils/personName.js";

export const eventsController = {
  subscribe(req: Request, res: Response): void {
    const token =
      req.headers.authorization?.split(" ")[1] ?? String(req.query.token ?? "");

    if (!token) {
      res.status(401).json({ error: "Token gerekli" });
      return;
    }

    let user: ReturnType<typeof verifyToken>;
    try {
      user = verifyToken(token);
    } catch {
      res.status(401).json({ error: "Geçersiz token" });
      return;
    }

    const currentUser = userRepo.findById(user.id);
    if (!currentUser) {
      res.status(401).json({ error: "Kullanıcı bulunamadı" });
      return;
    }
    if (!hasCompleteIdentity(currentUser)) {
      res.status(428).json({
        error: "Devam etmek için ad ve soyad bilgilerinizi tamamlayın",
        code: "PROFILE_INCOMPLETE",
      });
      return;
    }

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.flushHeaders();

    const clientId = createClientId();
    addClient({
      id: clientId,
      res,
      userId: currentUser.id,
      username: currentUser.username,
    });

    // Send initial state
    const settings = settingsRepo.get();
    res.write(
      `data: ${JSON.stringify({
        type: "init",
        orders: orderRepo.getAll(),
        menu: menuRepo.getByActiveRestaurant(),
        settings: {
          orderStartTime: settings.order_start_time,
          orderEndTime: settings.order_end_time,
          isOrderingEnabled: settings.is_ordering_enabled === 1,
          orderDayMode: settings.order_day_mode,
          bossBattleEnabled: settings.boss_battle_enabled === 1,
          nextOrderDate: getNextOrderDate().toISOString(),
        },
        orderStatus: isOrderingAllowed(settings),
      })}\n\n`,
    );

    // Proxy veya tarayıcı boşta kalan bağlantıyı kapatmasın.
    const heartbeat = setInterval(() => {
      res.write(": keep-alive\n\n");
    }, 25000);

    req.on("close", () => {
      clearInterval(heartbeat);
      removeClient(clientId, currentUser.username);
    });
  },
};
