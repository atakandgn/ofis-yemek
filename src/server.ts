import os from "os";
import { createServer } from "node:http";
import app from "./app.js";
import { PORT, DB_PATH } from "./config/env.js";
import { initializeDatabase } from "./db/index.js";
import { startNotificationScheduler } from "./services/notification-scheduler.service.js";
import { attachHeadballSocket } from "./realtime/headballSocket.js";

// ── Boot ─────────────────────────────────────────────────────────────────────
initializeDatabase();
const interruptedHeadballMatches = (await import("./services/challenge.service.js")).challengeService.closeInterruptedHeadballMatches();
if (interruptedHeadballMatches > 0) {
  console.warn(`⚽ ${interruptedHeadballMatches} yarım kalan Kafa Topu maçı no-contest kapatıldı`);
}
startNotificationScheduler();

const server = createServer(app);
attachHeadballSocket(server);

server.listen(PORT, "0.0.0.0", () => {
  // Resolve LAN IP
  const networkInterfaces = os.networkInterfaces();
  let localIp = "localhost";

  for (const ifaceName in networkInterfaces) {
    const ifaces = networkInterfaces[ifaceName]!;
    for (const iface of ifaces) {
      if (
        (iface.family === "IPv4" ||
          (iface.family as unknown as number) === 4) &&
        !iface.internal
      ) {
        localIp = iface.address;
        break;
      }
    }
    if (localIp !== "localhost") break;
  }

  console.log("");
  console.log("🍽️  ═══════════════════════════════════════════");
  console.log("   OFİS YEMEK SİPARİŞ SİSTEMİ");
  console.log("═══════════════════════════════════════════════");
  console.log(`💻 Sunucu: http://localhost:${PORT}`);
  console.log(`📡 Ağ:     http://${localIp}:${PORT}`);
  console.log(`📁 Veritabanı: ${DB_PATH}`);
  console.log("───────────────────────────────────────────────");
  console.log("👤 Admin Girişi:");
  console.log("   Kullanıcı: Atakan Titan");
  console.log("   Şifre: titan321");
  console.log("═══════════════════════════════════════════════");
  console.log("");
});
