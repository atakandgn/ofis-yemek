import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const PORT = parseInt(process.env.PORT ?? "3001", 10);

export const JWT_SECRET =
  process.env.JWT_SECRET ?? "ofis-yemek-secret-key-2026";

// Resolve to project root (two levels up from src/config/)
export const ROOT_DIR = path.resolve(__dirname, "../../");

export const DATA_DIR = process.env.FOODY_DATA_DIR ? path.resolve(process.env.FOODY_DATA_DIR) : path.join(ROOT_DIR, "data");
export const DB_PATH = path.join(DATA_DIR, "database.db");
export const BACKUP_DIR = path.join(DATA_DIR, "backup");

export const MAX_BACKUPS = 3;

export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "Europe/Istanbul";
