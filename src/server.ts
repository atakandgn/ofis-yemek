import os from "os";
import { createServer } from "node:http";
import app from "./app.js";
import { PORT, DB_PATH } from "./config/env.js";
import { db, initializeDatabase } from "./db/index.js";
import { startNotificationScheduler } from "./services/notification-scheduler.service.js";
import { attachHeadballSocket } from "./realtime/headballSocket.js";
import { attachHaliSahaSocket } from "./realtime/halisaha/socket.js";

// ── Boot ─────────────────────────────────────────────────────────────────────
// Top-level await yerine async main: exe paketi (CommonJS) top-level await desteklemez.
async function main(): Promise<void> {
initializeDatabase();
const interruptedHeadballMatches = (await import("./services/challenge.service.js")).challengeService.closeInterruptedHeadballMatches();
if (interruptedHeadballMatches > 0) {
  console.warn(`⚽ ${interruptedHeadballMatches} yarım kalan Kafa Topu maçı no-contest kapatıldı`);
}
startNotificationScheduler();

const server = createServer(app);
// Kafa Topu ve Halı Saha aynı Socket.IO sunucusunu paylaşır (Halı Saha: "/halisaha" namespace'i).
const io = attachHeadballSocket(server);
attachHaliSahaSocket(io);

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
}

main().catch((error) => {
  console.error("❌ Sunucu başlatılamadı:", error);
  process.exit(1);
});

// ── Kapanış ──────────────────────────────────────────────────────────────────
// pm2 restart/stop (Linux/macOS: SIGINT, Windows: "shutdown" mesajı) ya da Ctrl+C
// geldiğinde SQLite bağlantısını düzgün kapatıp çık. SSE bağlantıları açık
// kaldığı için server.close() beklenmez.
let shuttingDown = false;
function shutdown(reason: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`🛑 Kapanıyor (${reason})`);
  try {
    db.close();
  } catch (error) {
    console.error("Veritabanı kapatılamadı:", error);
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("message", (message) => {
  if (message === "shutdown") shutdown("pm2 shutdown");
});
