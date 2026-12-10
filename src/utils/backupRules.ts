/**
 * Veritabanı yedekleme kuralları (saf fonksiyonlar, test edilebilir).
 *
 * - Son yedek BACKUP_INTERVAL_DAYS günden eskiyse (ya da hiç yedek yoksa) yeni yedek alınır.
 * - BACKUP_RETENTION_DAYS günden eski yedekler silinir.
 * - En yeni yedek hiçbir koşulda silinmez; elde her zaman en az bir yedek kalır.
 */

export const BACKUP_INTERVAL_DAYS = 7;
export const BACKUP_RETENTION_DAYS = 45;

const DAY_MS = 24 * 60 * 60 * 1000;

// database_2026-12-10.db  veya eski biçim: database_2026-02-24_11-28-15.db
const BACKUP_NAME = /^database_(\d{4})-(\d{2})-(\d{2})(?:_(\d{2})-(\d{2})-(\d{2}))?\.db$/;

export function parseBackupDate(fileName: string): Date | null {
  const match = BACKUP_NAME.exec(fileName);
  if (!match) return null;
  const [, y, mo, d, h = "00", mi = "00", s = "00"] = match;
  const date = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function backupFileName(now: Date): string {
  return `database_${now.toISOString().slice(0, 10)}.db`;
}

export interface BackupPlan {
  /** Alınacak yeni yedeğin dosya adı; yedek gerekmiyorsa null. */
  create: string | null;
  /** Silinecek eski yedeklerin dosya adları. */
  remove: string[];
}

export function planBackups(fileNames: string[], now: Date): BackupPlan {
  const backups = fileNames
    .map((name) => ({ name, date: parseBackupDate(name) }))
    .filter((b): b is { name: string; date: Date } => b.date !== null)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  const newest = backups[0];
  const newName = backupFileName(now);
  const needsNew =
    !newest || now.getTime() - newest.date.getTime() >= BACKUP_INTERVAL_DAYS * DAY_MS;
  const create = needsNew && !fileNames.includes(newName) ? newName : null;

  // Yeni yedek alınacaksa o en yeni olur; yoksa mevcut en yeni korunur.
  const protectedName = create ?? newest?.name;
  const remove = backups
    .filter(
      (b) =>
        b.name !== protectedName &&
        now.getTime() - b.date.getTime() > BACKUP_RETENTION_DAYS * DAY_MS,
    )
    .map((b) => b.name);

  return { create, remove };
}
