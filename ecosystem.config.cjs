/**
 * pm2 ayarı — production'da tek süreç olarak çalışır.
 *
 *   npm ci
 *   npm run build        # dist/ (arayüz) + dist-server/ (sunucu, düz JS)
 *   npm run pm2:start    # ilk kez
 *   npm run deploy       # sonraki güncellemelerde: build + kesintisiz yeniden başlatma
 *
 * Tek örnek (fork) şart: SQLite, SSE yayını ve Kafa Topu soketi süreç içi bellekte tutuluyor;
 * cluster/birden fazla örnek açılırsa kullanıcılar birbirinin canlı güncellemelerini görmez.
 */
const path = require("path");

module.exports = {
  apps: [
    {
      name: "foody-office",
      cwd: __dirname,
      script: path.join(__dirname, "dist-server", "server.js"),
      args: "--serve-client",
      exec_mode: "fork",
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: "700M",
      restart_delay: 3000,
      // Windows'ta pm2 sinyal gönderemez; kapanışı mesajla bildirir (src/server.ts dinliyor).
      shutdown_with_message: process.platform === "win32",
      kill_timeout: 5000,
      time: true,
      out_file: path.join(__dirname, "logs", "out.log"),
      error_file: path.join(__dirname, "logs", "error.log"),
      merge_logs: true,
      env: {
        NODE_ENV: "production",
        PORT: process.env.PORT || "3001",
        APP_TIMEZONE: "Europe/Istanbul",
        // Veritabanını proje dışında tutmak için (önerilir, git pull'da ezilmez):
        // FOODY_DATA_DIR: "C:\\\\FoodyData",   // Windows
        // FOODY_DATA_DIR: "/var/lib/foody",     // Linux
      },
    },
  ],
};
