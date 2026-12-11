import { db } from "../db/index.js";
import { normalizeProfile, type HaliSahaProfile } from "../realtime/halisaha/cosmetics.js";

interface ProfileRow {
  hat: string;
  face: string;
}

/**
 * Halı Saha kostüm seçimleri (kullanıcı başına bir satır).
 * Eski kurulumlarda tabloda kullanılmayan bir `character` kolonu (varsayılanlı) kalabilir; dokunulmaz.
 */
export const haliSahaProfileRepo = {
  get(userId: number): HaliSahaProfile {
    const row = db
      .prepare("SELECT hat, face FROM halisaha_profiles WHERE user_id = ?")
      .get(userId) as ProfileRow | undefined;
    return normalizeProfile(row);
  },

  save(userId: number, profile: HaliSahaProfile): void {
    db.prepare(
      `INSERT INTO halisaha_profiles (user_id, hat, face, updated_at)
       VALUES (?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
         hat = excluded.hat,
         face = excluded.face,
         updated_at = CURRENT_TIMESTAMP`,
    ).run(userId, profile.hat, profile.face);
  },
};
