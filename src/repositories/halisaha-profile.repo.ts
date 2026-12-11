import { db } from "../db/index.js";
import { normalizeProfile, type HaliSahaProfile } from "../realtime/halisaha/cosmetics.js";

interface ProfileRow {
  character: string;
  hat: string;
  face: string;
}

/** Halı Saha karakter + kostüm seçimleri (kullanıcı başına bir satır). */
export const haliSahaProfileRepo = {
  get(userId: number): HaliSahaProfile {
    const row = db
      .prepare("SELECT character, hat, face FROM halisaha_profiles WHERE user_id = ?")
      .get(userId) as ProfileRow | undefined;
    return normalizeProfile(row);
  },

  save(userId: number, profile: HaliSahaProfile): void {
    db.prepare(
      `INSERT INTO halisaha_profiles (user_id, character, hat, face, updated_at)
       VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
         character = excluded.character,
         hat = excluded.hat,
         face = excluded.face,
         updated_at = CURRENT_TIMESTAMP`,
    ).run(userId, profile.character, profile.hat, profile.face);
  },
};
