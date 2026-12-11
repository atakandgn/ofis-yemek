import path from "path";
import { fileURLToPath } from "url";
import { isSea } from "node:sea";

/**
 * Tek dosya uygulama (foody-office.exe, `npm run build:exe`) olarak mı çalışıyoruz?
 * Öyleyse proje kökü exe'nin bulunduğu klasördür: dist/, data/ ve
 * better_sqlite3.node exe'nin yanında durur.
 */
export const IS_EXE = isSea();

export const PORT = parseInt(process.env.PORT ?? "3001", 10);

export const JWT_SECRET =
  process.env.JWT_SECRET ?? "ofis-yemek-secret-key-2026";

// Proje kökü: src/config/ (ve derlenmiş dist-server/config/) iki üst klasör; exe'de exe'nin klasörü.
export const ROOT_DIR = IS_EXE
  ? path.dirname(process.execPath)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../");

/** Derlenmiş arayüz (dist/) bu sunucudan sunulsun mu? Exe'de her zaman. */
export const SERVE_CLIENT = IS_EXE || process.argv.includes("--serve-client");

export const DATA_DIR = process.env.FOODY_DATA_DIR ? path.resolve(process.env.FOODY_DATA_DIR) : path.join(ROOT_DIR, "data");
export const DB_PATH = path.join(DATA_DIR, "database.db");
export const BACKUP_DIR = path.join(DATA_DIR, "backup");

export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "Europe/Istanbul";
