import { db } from "../db/index.js";
import { normalizeProfile, type HaliSahaProfile } from "../realtime/halisaha/cosmetics.js";

interface ProfileRow {
  hat: string;
  face: string;
  suit: string;
}

/**
 * Halı Saha kostüm seçimleri: şapka, yüz ve süper kahraman kostümü (kullanıcı başına bir satır).
 * Eski kurulumlarda tabloda kullanılmayan bir `character` kolonu (varsayılanlı) kalabilir; dokunulmaz.
 */
export const haliSahaProfileRepo = {
  get(userId: number): HaliSahaProfile {
    const row = db
      .prepare("SELECT hat, face, suit FROM halisaha_profiles WHERE user_id = ?")
      .get(userId) as ProfileRow | undefined;
    return normalizeProfile(row);
  },

  save(userId: number, profile: HaliSahaProfile): void {
    db.prepare(
      `INSERT INTO halisaha_profiles (user_id, hat, face, suit, updated_at)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
         hat = excluded.hat,
         face = excluded.face,
         suit = excluded.suit,
         updated_at = CURRENT_TIMESTAMP`,
    ).run(userId, profile.hat, profile.face, profile.suit);
  },
};
