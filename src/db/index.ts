import Database from "better-sqlite3";
import fs from "fs";
import bcrypt from "bcryptjs";
import path from "path";
import { DB_PATH, DATA_DIR, BACKUP_DIR, IS_EXE, ROOT_DIR } from "../config/env.js";
import { planBackups } from "../utils/backupRules.js";
import { calculateOrderScore } from "../utils/orderScore.js";

// ─── Ensure directories exist ───────────────────────────────────────────────
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ─── Backup ─────────────────────────────────────────────────────────────────
// Haftada bir yedek alınır, 45 günden eski yedekler silinir, en yeni yedek her
// zaman kalır. Kurallar: src/utils/backupRules.ts
if (fs.existsSync(DB_PATH)) {
  try {
    if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const plan = planBackups(fs.readdirSync(BACKUP_DIR), new Date());

    if (plan.create) {
      fs.copyFileSync(DB_PATH, path.join(BACKUP_DIR, plan.create));
      console.log(`💾 Veritabanı yedeklendi: ${plan.create}`);
    }
    for (const file of plan.remove) {
      fs.unlinkSync(path.join(BACKUP_DIR, file));
      console.log(`🗑️ Eski yedek silindi: ${file}`);
    }
  } catch (error) {
    console.error("❌ Veritabanı yedeği sırasında hata:", error);
  }
}

// ─── Database instance ───────────────────────────────────────────────────────
/**
 * Exe'de `require` yalnızca Node'un kendi modüllerini yükleyebilir; better-sqlite3'ün yerel
 * bileşenini exe'nin yanındaki better_sqlite3.node dosyasından doğrudan yükle.
 */
function exeNativeBinding(): object | undefined {
  if (!IS_EXE) return undefined;
  const file = path.join(ROOT_DIR, "better_sqlite3.node");
  const addon = { exports: {} as object };
  process.dlopen(addon, file);
  return addon.exports;
}

// @types/better-sqlite3 yalnızca string yazıyor; kütüphane addon nesnesini de kabul ediyor (lib/database.js).
export const db: Database.Database = new Database(DB_PATH, {
  nativeBinding: exeNativeBinding() as unknown as string | undefined,
});

// ─── Schema ──────────────────────────────────────────────────────────────────
function createTables(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS meal_reviews (
      history_id INTEGER NOT NULL REFERENCES order_history(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT NOT NULL DEFAULT '' CHECK (length(comment) <= 1000),
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (history_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL DEFAULT '',
      surname TEXT NOT NULL DEFAULT '',
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      approved INTEGER DEFAULT 0,
      total_orders INTEGER DEFAULT 0,
      total_spent REAL DEFAULT 0,
      score REAL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info'
        CHECK (type IN ('info', 'success', 'warning', 'order', 'payment', 'result')),
      target_user_id INTEGER DEFAULT NULL,
      created_by_user_id INTEGER DEFAULT NULL,
      automation_key TEXT DEFAULT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notification_reads (
      notification_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      read_at TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (notification_id, user_id),
      FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_notifications_target_created
      ON notifications (target_user_id, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_notification_reads_user
      ON notification_reads (user_id, notification_id);

    CREATE TABLE IF NOT EXISTS notification_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      payment_reminder_enabled INTEGER NOT NULL DEFAULT 1,
      payment_reminder_interval_minutes INTEGER NOT NULL DEFAULT 15,
      game_reminder_enabled INTEGER NOT NULL DEFAULT 1,
      game_reminder_time TEXT NOT NULL DEFAULT '10:00',
      restaurant_change_enabled INTEGER NOT NULL DEFAULT 1,
      order_cutoff_enabled INTEGER NOT NULL DEFAULT 1,
      order_cutoff_minutes INTEGER NOT NULL DEFAULT 15,
      vote_reminder_enabled INTEGER NOT NULL DEFAULT 1,
      vote_reminder_minutes INTEGER NOT NULL DEFAULT 90,
      payment_confirmation_enabled INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS menu (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      price REAL NOT NULL,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      choices TEXT NOT NULL,
      total_price REAL DEFAULT 0,
      subtotal_price REAL DEFAULT 0,
      discount_percent INTEGER DEFAULT 0,
      discount_amount REAL DEFAULT 0,
      coupon_id INTEGER DEFAULT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS order_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      orders TEXT NOT NULL,
      total_amount REAL DEFAULT 0,
      total_items INTEGER DEFAULT 0,
      restaurant_id INTEGER DEFAULT NULL,
      restaurant_name TEXT DEFAULT NULL
    );

    CREATE TABLE IF NOT EXISTS favorite_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      choices TEXT NOT NULL,
      note TEXT DEFAULT NULL,
      fingerprint TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, fingerprint),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS game_scores (
      user_id INTEGER NOT NULL,
      game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
      best_raw_score INTEGER NOT NULL DEFAULT 0,
      best_league_score INTEGER NOT NULL DEFAULT 0,
      boost_id TEXT NOT NULL CHECK (boost_id IN ('focus', 'doner', 'ayran')),
      attempts INTEGER NOT NULL DEFAULT 1,
      achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, game_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS game_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      challenger_id INTEGER NOT NULL,
      opponent_id INTEGER NOT NULL,
      game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
      seed INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'ready', 'playing', 'completed', 'declined', 'cancelled', 'expired')),
      challenger_ready INTEGER NOT NULL DEFAULT 0,
      opponent_ready INTEGER NOT NULL DEFAULT 0,
      challenger_score INTEGER DEFAULT NULL,
      opponent_score INTEGER DEFAULT NULL,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      starts_at TEXT DEFAULT NULL,
      ends_at TEXT DEFAULT NULL,
      completed_at TEXT DEFAULT NULL,
      FOREIGN KEY (challenger_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (opponent_id) REFERENCES users(id) ON DELETE CASCADE,
      CHECK (challenger_id != opponent_id)
    );

    CREATE INDEX IF NOT EXISTS idx_game_challenges_players_status
      ON game_challenges (challenger_id, opponent_id, status, created_at DESC);

    CREATE INDEX IF NOT EXISTS idx_game_scores_game_league
      ON game_scores (game_id, best_league_score DESC);

    CREATE TABLE IF NOT EXISTS game_seasons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      season_key TEXT NOT NULL UNIQUE,
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
      finalized_at TEXT DEFAULT NULL,
      announced_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS game_daily_scores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      season_id INTEGER NOT NULL,
      score_date TEXT NOT NULL,
      game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
      best_raw_score INTEGER NOT NULL DEFAULT 0,
      best_league_score INTEGER NOT NULL DEFAULT 0,
      boost_id TEXT NOT NULL CHECK (boost_id IN ('focus', 'doner', 'ayran')),
      attempts INTEGER NOT NULL DEFAULT 1,
      achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      last_played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, season_id, score_date, game_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_daily_scores_season_user
      ON game_daily_scores (season_id, user_id, score_date);

    CREATE TABLE IF NOT EXISTS game_badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      season_id INTEGER NOT NULL,
      badge_code TEXT NOT NULL,
      source TEXT NOT NULL CHECK (source IN ('podium', 'achievement')),
      rank INTEGER DEFAULT NULL,
      award_key TEXT NOT NULL UNIQUE,
      awarded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_game_badges_user
      ON game_badges (user_id, awarded_at DESC);

    CREATE TABLE IF NOT EXISTS game_reward_spins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      season_id INTEGER NOT NULL,
      score_date TEXT NOT NULL,
      spin_round INTEGER NOT NULL DEFAULT 0,
      outcome_percent INTEGER NOT NULL CHECK (outcome_percent IN (0, 10, 50)),
      spun_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(user_id, season_id, score_date, spin_round),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS game_reward_awakenings (
      user_id INTEGER NOT NULL,
      season_id INTEGER NOT NULL,
      score_date TEXT NOT NULL,
      awaken_count INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, season_id, score_date),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS game_coupons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      season_id INTEGER NOT NULL,
      source_spin_id INTEGER NOT NULL UNIQUE,
      code TEXT NOT NULL UNIQUE,
      discount_percent INTEGER NOT NULL CHECK (discount_percent IN (10, 50)),
      expires_on TEXT NOT NULL,
      applied_order_id INTEGER DEFAULT NULL,
      used_at TEXT DEFAULT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE,
      FOREIGN KEY (source_spin_id) REFERENCES game_reward_spins(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_game_coupons_user
      ON game_coupons (user_id, expires_on DESC);

    CREATE TABLE IF NOT EXISTS user_badge_equipment (
      user_id INTEGER PRIMARY KEY,
      badge_id INTEGER NOT NULL,
      equipped_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (badge_id) REFERENCES game_badges(id) ON DELETE CASCADE
    );

    -- Halı Saha: oyuncunun seçtiği karakter ve kostümler
    CREATE TABLE IF NOT EXISTS halisaha_profiles (
      user_id INTEGER PRIMARY KEY,
      hat TEXT NOT NULL DEFAULT 'none',
      face TEXT NOT NULL DEFAULT 'none',
      suit TEXT NOT NULL DEFAULT 'none',
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_engagement_stats (
      user_id INTEGER PRIMARY KEY,
      votes_cast INTEGER NOT NULL DEFAULT 0 CHECK (votes_cast >= 0),
      has_suggested_restaurant INTEGER NOT NULL DEFAULT 0
        CHECK (has_suggested_restaurant IN (0, 1)),
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      order_start_time TEXT DEFAULT '09:00',
      order_end_time TEXT DEFAULT '10:55',
      is_ordering_enabled INTEGER DEFAULT 1,
      order_day_mode TEXT DEFAULT 'always',
      boss_battle_enabled INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      is_edited INTEGER DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS restaurants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      is_active INTEGER DEFAULT 0,
      is_vote_banned INTEGER DEFAULT 0,
      vote_ban_reason TEXT DEFAULT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

// ─── Migrations ───────────────────────────────────────────────────────────────
function runMigrations(): void {
  // Halı Saha süper kahraman kostümü (önceki sürümde tablo bu kolon olmadan oluşturulmuş olabilir)
  const haliSahaProfileColumns = db.prepare("PRAGMA table_info(halisaha_profiles)").all() as Array<{ name: string }>;
  if (haliSahaProfileColumns.length && !haliSahaProfileColumns.some((column) => column.name === "suit")) {
    db.exec("ALTER TABLE halisaha_profiles ADD COLUMN suit TEXT NOT NULL DEFAULT 'none'");
  }

  // In-app notifications. These are persisted and delivered live over SSE;
  // they deliberately do not depend on Web Push or HTTPS.
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        message TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'info'
          CHECK (type IN ('info', 'success', 'warning', 'order', 'payment', 'result')),
        target_user_id INTEGER DEFAULT NULL,
        created_by_user_id INTEGER DEFAULT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (target_user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL
      );

      CREATE TABLE IF NOT EXISTS notification_reads (
        notification_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        read_at TEXT DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (notification_id, user_id),
        FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_notifications_target_created
        ON notifications (target_user_id, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_notification_reads_user
        ON notification_reads (user_id, notification_id);
    `);

    const notificationColumns = db
      .prepare("PRAGMA table_info(notifications)")
      .all() as Array<{ name: string }>;
    if (!notificationColumns.some((column) => column.name === "automation_key")) {
      db.exec("ALTER TABLE notifications ADD COLUMN automation_key TEXT DEFAULT NULL");
    }
    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_automation_key
        ON notifications (automation_key)
        WHERE automation_key IS NOT NULL;

      CREATE TABLE IF NOT EXISTS notification_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        payment_reminder_enabled INTEGER NOT NULL DEFAULT 1,
        payment_reminder_interval_minutes INTEGER NOT NULL DEFAULT 15,
        game_reminder_enabled INTEGER NOT NULL DEFAULT 1,
        game_reminder_time TEXT NOT NULL DEFAULT '10:00',
        restaurant_change_enabled INTEGER NOT NULL DEFAULT 1,
        order_cutoff_enabled INTEGER NOT NULL DEFAULT 1,
        order_cutoff_minutes INTEGER NOT NULL DEFAULT 15,
        vote_reminder_enabled INTEGER NOT NULL DEFAULT 1,
        vote_reminder_minutes INTEGER NOT NULL DEFAULT 90,
        payment_confirmation_enabled INTEGER NOT NULL DEFAULT 1,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      INSERT OR IGNORE INTO notification_settings (id) VALUES (1);

      CREATE TABLE IF NOT EXISTS app_migrations (
        name TEXT PRIMARY KEY,
        applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const challengeGamesMigration = db
      .prepare(
        "SELECT name FROM app_migrations WHERE name = 'challenge_headball_2026_10'",
      )
      .get();
    if (!challengeGamesMigration) {
      const challengeTableSql = (
        db
          .prepare(
            "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'game_challenges'",
          )
          .get() as { sql?: string } | undefined
      )?.sql;

      if (!challengeTableSql?.includes("'hunger'") || !challengeTableSql.includes("'headball'")) {
        db.pragma("foreign_keys = OFF");
        try {
          db.transaction(() => {
            db.exec(`
              CREATE TABLE game_challenges_all_games_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                challenger_id INTEGER NOT NULL,
                opponent_id INTEGER NOT NULL,
                game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective', 'headball')),
                seed INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'ready', 'playing', 'completed', 'declined', 'cancelled', 'expired')),
                challenger_ready INTEGER NOT NULL DEFAULT 0,
                opponent_ready INTEGER NOT NULL DEFAULT 0,
                challenger_score INTEGER DEFAULT NULL,
                opponent_score INTEGER DEFAULT NULL,
                created_at TEXT NOT NULL,
                expires_at TEXT NOT NULL,
                starts_at TEXT DEFAULT NULL,
                ends_at TEXT DEFAULT NULL,
                completed_at TEXT DEFAULT NULL,
                FOREIGN KEY (challenger_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (opponent_id) REFERENCES users(id) ON DELETE CASCADE,
                CHECK (challenger_id != opponent_id)
              );

              INSERT INTO game_challenges_all_games_new
                (id, challenger_id, opponent_id, game_id, seed, status,
                 challenger_ready, opponent_ready, challenger_score, opponent_score,
                 created_at, expires_at, starts_at, ends_at, completed_at)
              SELECT id, challenger_id, opponent_id, game_id, seed, status,
                     challenger_ready, opponent_ready, challenger_score, opponent_score,
                     created_at, expires_at, starts_at, ends_at, completed_at
              FROM game_challenges;

              DROP TABLE game_challenges;
              ALTER TABLE game_challenges_all_games_new RENAME TO game_challenges;
              CREATE INDEX idx_game_challenges_players_status
                ON game_challenges (challenger_id, opponent_id, status, created_at DESC);
            `);
            db.prepare(
              "INSERT INTO app_migrations (name) VALUES ('challenge_headball_2026_10')",
            ).run();
          })();
        } finally {
          db.pragma("foreign_keys = ON");
        }
      } else {
        db.prepare(
          "INSERT INTO app_migrations (name) VALUES ('challenge_headball_2026_10')",
        ).run();
      }
    }

    const defaultsMigration = db
      .prepare(
        "SELECT name FROM app_migrations WHERE name = 'notification_defaults_2026_08'",
      )
      .get();
    if (!defaultsMigration) {
      const migrateDefaults = db.transaction(() => {
        db.prepare(
          `UPDATE notification_settings
           SET game_reminder_time = CASE
                 WHEN game_reminder_time = '15:00' THEN '10:00'
                 ELSE game_reminder_time
               END,
               vote_reminder_minutes = CASE
                 WHEN vote_reminder_minutes = 30 THEN 90
                 ELSE vote_reminder_minutes
               END
           WHERE id = 1`,
        ).run();
        db.prepare(
          "INSERT INTO app_migrations (name) VALUES ('notification_defaults_2026_08')",
        ).run();
      });
      migrateDefaults();
    }
  } catch (error) {
    console.error("Bildirim tabloları oluşturulurken hata:", error);
  }

  // Persistent Foody Quest scores
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS game_scores (
        user_id INTEGER NOT NULL,
        game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
        best_raw_score INTEGER NOT NULL DEFAULT 0,
        best_league_score INTEGER NOT NULL DEFAULT 0,
        boost_id TEXT NOT NULL CHECK (boost_id IN ('focus', 'doner', 'ayran')),
        attempts INTEGER NOT NULL DEFAULT 1,
        achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, game_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_game_scores_game_league
        ON game_scores (game_id, best_league_score DESC);

      CREATE TABLE IF NOT EXISTS game_seasons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        season_key TEXT NOT NULL UNIQUE,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
        finalized_at TEXT DEFAULT NULL,
        announced_at TEXT DEFAULT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );

      CREATE TABLE IF NOT EXISTS game_daily_scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        season_id INTEGER NOT NULL,
        score_date TEXT NOT NULL,
        game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
        best_raw_score INTEGER NOT NULL DEFAULT 0,
        best_league_score INTEGER NOT NULL DEFAULT 0,
        boost_id TEXT NOT NULL CHECK (boost_id IN ('focus', 'doner', 'ayran')),
        attempts INTEGER NOT NULL DEFAULT 1,
        achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        last_played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, season_id, score_date, game_id),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_daily_scores_season_user
        ON game_daily_scores (season_id, user_id, score_date);

      CREATE TABLE IF NOT EXISTS game_badges (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        season_id INTEGER NOT NULL,
        badge_code TEXT NOT NULL,
        source TEXT NOT NULL CHECK (source IN ('podium', 'achievement')),
        rank INTEGER DEFAULT NULL,
        award_key TEXT NOT NULL UNIQUE,
        awarded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_game_badges_user
        ON game_badges (user_id, awarded_at DESC);

      CREATE TABLE IF NOT EXISTS user_badge_equipment (
        user_id INTEGER PRIMARY KEY,
        badge_id INTEGER NOT NULL,
        equipped_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (badge_id) REFERENCES game_badges(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS game_reward_spins (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        season_id INTEGER NOT NULL,
        score_date TEXT NOT NULL,
        spin_round INTEGER NOT NULL DEFAULT 0,
        outcome_percent INTEGER NOT NULL CHECK (outcome_percent IN (0, 10, 50)),
        spun_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, season_id, score_date, spin_round),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS game_reward_awakenings (
        user_id INTEGER NOT NULL,
        season_id INTEGER NOT NULL,
        score_date TEXT NOT NULL,
        awaken_count INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, season_id, score_date),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS game_coupons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        season_id INTEGER NOT NULL,
        source_spin_id INTEGER NOT NULL UNIQUE,
        code TEXT NOT NULL UNIQUE,
        discount_percent INTEGER NOT NULL CHECK (discount_percent IN (10, 50)),
        expires_on TEXT NOT NULL,
        applied_order_id INTEGER DEFAULT NULL,
        used_at TEXT DEFAULT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE,
        FOREIGN KEY (source_spin_id) REFERENCES game_reward_spins(id) ON DELETE CASCADE
      );
      CREATE INDEX IF NOT EXISTS idx_game_coupons_user
        ON game_coupons (user_id, expires_on DESC);
    `);

    const fiveGamesMigration = db
      .prepare(
        "SELECT name FROM app_migrations WHERE name = 'game_catalog_five_games_2026_09'",
      )
      .get();
    if (!fiveGamesMigration) {
      db.pragma("foreign_keys = OFF");
      try {
        db.transaction(() => {
          db.exec(`
            CREATE TABLE game_scores_new (
              user_id INTEGER NOT NULL,
              game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
              best_raw_score INTEGER NOT NULL DEFAULT 0,
              best_league_score INTEGER NOT NULL DEFAULT 0,
              boost_id TEXT NOT NULL CHECK (boost_id IN ('focus', 'doner', 'ayran')),
              attempts INTEGER NOT NULL DEFAULT 1,
              achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              last_played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              PRIMARY KEY (user_id, game_id),
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            INSERT INTO game_scores_new
              (user_id, game_id, best_raw_score, best_league_score, boost_id,
               attempts, achieved_at, last_played_at)
            SELECT user_id, game_id, best_raw_score, best_league_score, boost_id,
                   attempts, achieved_at, last_played_at
            FROM game_scores;

            CREATE TABLE game_daily_scores_new (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              user_id INTEGER NOT NULL,
              season_id INTEGER NOT NULL,
              score_date TEXT NOT NULL,
              game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
              best_raw_score INTEGER NOT NULL DEFAULT 0,
              best_league_score INTEGER NOT NULL DEFAULT 0,
              boost_id TEXT NOT NULL CHECK (boost_id IN ('focus', 'doner', 'ayran')),
              attempts INTEGER NOT NULL DEFAULT 1,
              achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              last_played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
              UNIQUE(user_id, season_id, score_date, game_id),
              FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
              FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
            );

            INSERT INTO game_daily_scores_new
              (id, user_id, season_id, score_date, game_id, best_raw_score,
               best_league_score, boost_id, attempts, achieved_at, last_played_at)
            SELECT id, user_id, season_id, score_date, game_id, best_raw_score,
                   best_league_score, boost_id, attempts, achieved_at, last_played_at
            FROM game_daily_scores;

            DROP TABLE game_daily_scores;
            DROP TABLE game_scores;
            ALTER TABLE game_scores_new RENAME TO game_scores;
            ALTER TABLE game_daily_scores_new RENAME TO game_daily_scores;
            CREATE INDEX idx_game_scores_game_league
              ON game_scores (game_id, best_league_score DESC);
            CREATE INDEX idx_daily_scores_season_user
              ON game_daily_scores (season_id, user_id, score_date);
            INSERT INTO app_migrations (name)
              VALUES ('game_catalog_five_games_2026_09');
          `);
        })();
      } finally {
        db.pragma("foreign_keys = ON");
      }
    }

    const sixGamesMigration = db
      .prepare(
        "SELECT name FROM app_migrations WHERE name = 'game_catalog_six_games_2026_09'",
      )
      .get();
    if (!sixGamesMigration) {
      const scoreTableSql = (
        db
          .prepare(
            "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'game_scores'",
          )
          .get() as { sql?: string } | undefined
      )?.sql;
      const dailyScoreTableSql = (
        db
          .prepare(
            "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'game_daily_scores'",
          )
          .get() as { sql?: string } | undefined
      )?.sql;
      const alreadyAcceptsDetective =
        scoreTableSql?.includes("'detective'") === true &&
        dailyScoreTableSql?.includes("'detective'") === true;

      if (alreadyAcceptsDetective) {
        db.prepare(
          "INSERT INTO app_migrations (name) VALUES ('game_catalog_six_games_2026_09')",
        ).run();
      } else {
        db.pragma("foreign_keys = OFF");
        try {
          db.transaction(() => {
            db.exec(`
              CREATE TABLE game_scores_six_new (
                user_id INTEGER NOT NULL,
                game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
                best_raw_score INTEGER NOT NULL DEFAULT 0,
                best_league_score INTEGER NOT NULL DEFAULT 0,
                boost_id TEXT NOT NULL CHECK (boost_id IN ('focus', 'doner', 'ayran')),
                attempts INTEGER NOT NULL DEFAULT 1,
                achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                last_played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, game_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
              );

              INSERT INTO game_scores_six_new
                (user_id, game_id, best_raw_score, best_league_score, boost_id,
                 attempts, achieved_at, last_played_at)
              SELECT user_id, game_id, best_raw_score, best_league_score, boost_id,
                     attempts, achieved_at, last_played_at
              FROM game_scores;

              CREATE TABLE game_daily_scores_six_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                season_id INTEGER NOT NULL,
                score_date TEXT NOT NULL,
                game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower', 'courier', 'packing', 'detective')),
                best_raw_score INTEGER NOT NULL DEFAULT 0,
                best_league_score INTEGER NOT NULL DEFAULT 0,
                boost_id TEXT NOT NULL CHECK (boost_id IN ('focus', 'doner', 'ayran')),
                attempts INTEGER NOT NULL DEFAULT 1,
                achieved_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                last_played_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, season_id, score_date, game_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
              );

              INSERT INTO game_daily_scores_six_new
                (id, user_id, season_id, score_date, game_id, best_raw_score,
                 best_league_score, boost_id, attempts, achieved_at, last_played_at)
              SELECT id, user_id, season_id, score_date, game_id, best_raw_score,
                     best_league_score, boost_id, attempts, achieved_at, last_played_at
              FROM game_daily_scores;

              DROP TABLE game_daily_scores;
              DROP TABLE game_scores;
              ALTER TABLE game_scores_six_new RENAME TO game_scores;
              ALTER TABLE game_daily_scores_six_new RENAME TO game_daily_scores;
              CREATE INDEX idx_game_scores_game_league
                ON game_scores (game_id, best_league_score DESC);
              CREATE INDEX idx_daily_scores_season_user
                ON game_daily_scores (season_id, user_id, score_date);
              INSERT INTO app_migrations (name)
                VALUES ('game_catalog_six_games_2026_09');
            `);
          })();
        } finally {
          db.pragma("foreign_keys = ON");
        }
      }
    }

    const rewardRoundsMigration = db
      .prepare(
        "SELECT name FROM app_migrations WHERE name = 'game_reward_rounds_2026_09'",
      )
      .get();
    if (!rewardRoundsMigration) {
      const rewardSpinColumns = db
        .prepare("PRAGMA table_info(game_reward_spins)")
        .all() as Array<{ name: string }>;

      if (!rewardSpinColumns.some((column) => column.name === "spin_round")) {
        db.pragma("foreign_keys = OFF");
        try {
          db.transaction(() => {
            db.exec(`
              CREATE TABLE game_reward_spins_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                season_id INTEGER NOT NULL,
                score_date TEXT NOT NULL,
                spin_round INTEGER NOT NULL DEFAULT 0,
                outcome_percent INTEGER NOT NULL CHECK (outcome_percent IN (0, 10, 50)),
                spun_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(user_id, season_id, score_date, spin_round),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
              );

              INSERT INTO game_reward_spins_new
                (id, user_id, season_id, score_date, spin_round, outcome_percent, spun_at)
              SELECT id, user_id, season_id, score_date, 0, outcome_percent, spun_at
              FROM game_reward_spins;

              CREATE TABLE game_coupons_new (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                season_id INTEGER NOT NULL,
                source_spin_id INTEGER NOT NULL UNIQUE,
                code TEXT NOT NULL UNIQUE,
                discount_percent INTEGER NOT NULL CHECK (discount_percent IN (10, 50)),
                expires_on TEXT NOT NULL,
                applied_order_id INTEGER DEFAULT NULL,
                used_at TEXT DEFAULT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE,
                FOREIGN KEY (source_spin_id) REFERENCES game_reward_spins_new(id) ON DELETE CASCADE
              );

              INSERT INTO game_coupons_new
                (id, user_id, season_id, source_spin_id, code, discount_percent,
                 expires_on, applied_order_id, used_at, created_at)
              SELECT id, user_id, season_id, source_spin_id, code, discount_percent,
                     expires_on, applied_order_id, used_at, created_at
              FROM game_coupons;

              DROP TABLE game_coupons;
              DROP TABLE game_reward_spins;
              ALTER TABLE game_reward_spins_new RENAME TO game_reward_spins;
              ALTER TABLE game_coupons_new RENAME TO game_coupons;
              CREATE INDEX idx_game_coupons_user
                ON game_coupons (user_id, expires_on DESC);
            `);
          })();
        } finally {
          db.pragma("foreign_keys = ON");
        }
      }

      db.exec(`
        CREATE TABLE IF NOT EXISTS game_reward_awakenings (
          user_id INTEGER NOT NULL,
          season_id INTEGER NOT NULL,
          score_date TEXT NOT NULL,
          awaken_count INTEGER NOT NULL DEFAULT 0,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (user_id, season_id, score_date),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (season_id) REFERENCES game_seasons(id) ON DELETE CASCADE
        );
      `);
      db.prepare(
        "INSERT INTO app_migrations (name) VALUES ('game_reward_rounds_2026_09')",
      ).run();
    }

    const seasonMigration = db
      .prepare(
        "SELECT name FROM app_migrations WHERE name = 'game_seasons_2026_08'",
      )
      .get();
    if (!seasonMigration) {
      const migrateSeasonScores = db.transaction(() => {
        db.exec(`
          INSERT OR IGNORE INTO game_seasons
            (season_key, start_date, end_date, status)
          SELECT DISTINCT
            substr(date(achieved_at, '+3 hours'), 1, 7),
            substr(date(achieved_at, '+3 hours'), 1, 7) || '-01',
            date(substr(date(achieved_at, '+3 hours'), 1, 7) || '-01', '+1 month', '-1 day'),
            CASE
              WHEN substr(date(achieved_at, '+3 hours'), 1, 7) < strftime('%Y-%m', 'now', '+3 hours')
                THEN 'closed'
              ELSE 'open'
            END
          FROM game_scores;

          INSERT OR IGNORE INTO game_daily_scores
            (user_id, season_id, score_date, game_id, best_raw_score,
             best_league_score, boost_id, attempts, achieved_at, last_played_at)
          SELECT
            gs.user_id,
            season.id,
            date(gs.achieved_at, '+3 hours'),
            gs.game_id,
            gs.best_raw_score,
            gs.best_league_score,
            gs.boost_id,
            1,
            gs.achieved_at,
            gs.last_played_at
          FROM game_scores gs
          JOIN game_seasons season
            ON season.season_key = substr(date(gs.achieved_at, '+3 hours'), 1, 7);

          INSERT INTO app_migrations (name) VALUES ('game_seasons_2026_08');
        `);
      });
      migrateSeasonScores();
    }
  } catch (error) {
    console.error("Oyun skor tablosu oluşturulurken hata:", error);
  }

  // Reward coupon pricing snapshot on live orders.
  try {
    const orderColumns = db
      .prepare("PRAGMA table_info(orders)")
      .all() as Array<{ name: string }>;
    if (!orderColumns.some((column) => column.name === "subtotal_price")) {
      db.exec("ALTER TABLE orders ADD COLUMN subtotal_price REAL DEFAULT 0");
      db.exec("UPDATE orders SET subtotal_price = total_price");
    }
    if (!orderColumns.some((column) => column.name === "discount_percent")) {
      db.exec("ALTER TABLE orders ADD COLUMN discount_percent INTEGER DEFAULT 0");
    }
    if (!orderColumns.some((column) => column.name === "discount_amount")) {
      db.exec("ALTER TABLE orders ADD COLUMN discount_amount REAL DEFAULT 0");
    }
    if (!orderColumns.some((column) => column.name === "coupon_id")) {
      db.exec("ALTER TABLE orders ADD COLUMN coupon_id INTEGER DEFAULT NULL");
    }
  } catch (error) {
    console.error("Sipariş kupon alanları eklenirken hata:", error);
  }

  // settings.boss_battle_enabled
  try {
    const settingsColumns = db
      .prepare("PRAGMA table_info(settings)")
      .all() as Array<{ name: string }>;
    if (!settingsColumns.some((column) => column.name === "boss_battle_enabled")) {
      db.exec(
        "ALTER TABLE settings ADD COLUMN boss_battle_enabled INTEGER DEFAULT 1",
      );
      console.log("⚔️ Boss Battle ayarı eklendi");
    }
  } catch (error) {
    console.error("Boss Battle ayarı eklenirken hata:", error);
  }

  // order_history restaurant snapshot
  try {
    const historyColumns = db
      .prepare("PRAGMA table_info(order_history)")
      .all() as Array<{ name: string }>;
    if (!historyColumns.some((column) => column.name === "restaurant_id")) {
      db.exec("ALTER TABLE order_history ADD COLUMN restaurant_id INTEGER DEFAULT NULL");
    }
    if (!historyColumns.some((column) => column.name === "restaurant_name")) {
      db.exec("ALTER TABLE order_history ADD COLUMN restaurant_name TEXT DEFAULT NULL");
    }
  } catch (error) {
    console.error("Sipariş geçmişi restoran snapshot migrasyonu başarısız:", error);
  }

  // chat_messages.is_edited
  try {
    db.prepare(
      "ALTER TABLE chat_messages ADD COLUMN is_edited INTEGER DEFAULT 0",
    ).run();
  } catch {
    /* already exists */
  }

  // users.score
  try {
    const columns = db.prepare("PRAGMA table_info(users)").all() as Array<{
      name: string;
    }>;
    if (!columns.some((c) => c.name === "score")) {
      db.exec("ALTER TABLE users ADD COLUMN score REAL DEFAULT 0");
      console.log("✅ Score kolonu eklendi");
    }
  } catch (error) {
    console.error("Score kolonu eklenirken hata:", error);
  }

  // orders.is_paid
  try {
    db.prepare("ALTER TABLE orders ADD COLUMN is_paid INTEGER DEFAULT 0").run();
    console.log("✅ orders.is_paid kolonu eklendi");
  } catch {
    /* already exists */
  }

  // orders.note
  try {
    db.prepare("ALTER TABLE orders ADD COLUMN note TEXT DEFAULT NULL").run();
    console.log("✅ orders.note kolonu eklendi");
  } catch {
    /* already exists */
  }

  // Her kullanıcının yalnızca bir aktif siparişi olabilir. Eski sürümlerde bu
  // garanti olmadığı için oluşmuş tekrarları en güncel kaydı koruyarak temizle.
  try {
    const ensureSingleActiveOrder = db.transaction(() => {
      const duplicateUsers = db
        .prepare(
          `SELECT user_id
           FROM orders
           GROUP BY user_id
           HAVING COUNT(*) > 1`,
        )
        .all() as Array<{ user_id: number }>;

      const duplicateRows = db.prepare(
        `SELECT id, coupon_id
         FROM orders
         WHERE user_id = ?
         ORDER BY datetime(updated_at) DESC, id DESC`,
      );
      const reconcileAppliedCoupon = db.prepare(
        `UPDATE game_coupons
         SET applied_order_id = CASE WHEN id = ? THEN ? ELSE NULL END
         WHERE applied_order_id = ?`,
      );
      const deleteOrder = db.prepare("DELETE FROM orders WHERE id = ?");

      for (const { user_id } of duplicateUsers) {
        const rows = duplicateRows.all(user_id) as Array<{
          id: number;
          coupon_id: number | null;
        }>;
        const keepId = rows[0]?.id;
        if (!keepId) continue;

        for (const duplicate of rows.slice(1)) {
          reconcileAppliedCoupon.run(rows[0].coupon_id, keepId, duplicate.id);
          deleteOrder.run(duplicate.id);
        }
      }

      db.exec(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_single_active_user ON orders (user_id)",
      );
    });

    ensureSingleActiveOrder();
  } catch (error) {
    console.error("Aktif sipariş tekilleştirme migrasyonu başarısız:", error);
  }

  // menu.restaurant_id – create default restaurant first, then assign
  try {
    const menuCols = db.prepare("PRAGMA table_info(menu)").all() as Array<{
      name: string;
    }>;
    if (!menuCols.some((c) => c.name === "restaurant_id")) {
      db.exec(
        "ALTER TABLE menu ADD COLUMN restaurant_id INTEGER DEFAULT NULL REFERENCES restaurants(id)",
      );
      console.log("✅ menu.restaurant_id kolonu eklendi");

      // Ensure a default restaurant exists and assign all current items to it
      let defaultRestaurant = db
        .prepare(
          "SELECT id FROM restaurants WHERE name = 'Varsayılan Restoran' LIMIT 1",
        )
        .get() as { id: number } | undefined;

      if (!defaultRestaurant) {
        const r = db
          .prepare(
            "INSERT INTO restaurants (name, is_active) VALUES ('Varsayılan Restoran', 1)",
          )
          .run();
        defaultRestaurant = { id: r.lastInsertRowid as number };
        console.log("🏪 Varsayılan restoran oluşturuldu");
      }

      db.prepare(
        "UPDATE menu SET restaurant_id = ? WHERE restaurant_id IS NULL",
      ).run(defaultRestaurant.id);
      console.log("🍽️ Mevcut menü öğeleri varsayılan restorana atandı");
    }
  } catch (error) {
    console.error("restaurant_id migrasyonu sırasında hata:", error);
  }

  // restaurant_votes table
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS restaurant_votes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL UNIQUE,
        restaurant_id INTEGER DEFAULT NULL,
        custom_name TEXT DEFAULT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
      )
    `);
    console.log("✅ restaurant_votes tablosu hazır");
  } catch (error) {
    console.error("restaurant_votes tablosu oluşturulurken hata:", error);
  }

  // restaurant_votes.custom_name migration for existing tables
  try {
    db.prepare("ALTER TABLE restaurant_votes ADD COLUMN custom_name TEXT DEFAULT NULL").run();
    console.log("✅ restaurant_votes.custom_name kolonu eklendi");
  } catch {
    /* already exists */
  }

  // Lifetime community badge progress. An existing active vote counts as the
  // user's first participation when this feature is introduced.
  try {
    db.exec(`
      CREATE TABLE IF NOT EXISTS user_engagement_stats (
        user_id INTEGER PRIMARY KEY,
        votes_cast INTEGER NOT NULL DEFAULT 0 CHECK (votes_cast >= 0),
        has_suggested_restaurant INTEGER NOT NULL DEFAULT 0
          CHECK (has_suggested_restaurant IN (0, 1)),
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
      INSERT OR IGNORE INTO user_engagement_stats
        (user_id, votes_cast, has_suggested_restaurant)
      SELECT user_id,
             1,
             CASE WHEN custom_name IS NOT NULL THEN 1 ELSE 0 END
      FROM restaurant_votes;
    `);
  } catch (error) {
    console.error("Topluluk rozeti ilerlemesi oluşturulurken hata:", error);
  }

  // restaurant_votes.restaurant_id NOT NULL kısıtlamasını kaldır (NULL = "Diğer" oyu)
  try {
    const cols = db.prepare("PRAGMA table_info(restaurant_votes)").all() as Array<{ name: string; notnull: number }>;
    const ridCol = cols.find((c) => c.name === "restaurant_id");
    if (ridCol && ridCol.notnull === 1) {
      db.exec(`
        CREATE TABLE IF NOT EXISTS restaurant_votes_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL UNIQUE,
          restaurant_id INTEGER DEFAULT NULL,
          custom_name TEXT DEFAULT NULL,
          created_at TEXT DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (restaurant_id) REFERENCES restaurants(id)
        );
        INSERT INTO restaurant_votes_new (id, user_id, restaurant_id, custom_name, created_at)
          SELECT id, user_id, restaurant_id, custom_name, created_at FROM restaurant_votes;
        DROP TABLE restaurant_votes;
        ALTER TABLE restaurant_votes_new RENAME TO restaurant_votes;
      `);
      console.log("✅ restaurant_votes.restaurant_id NOT NULL kısıtlaması kaldırıldı");
    }
  } catch (error) {
    console.error("restaurant_votes migration hatası:", error);
  }

  // Existing accounts intentionally start incomplete and fill these on login.
  try {
    const userColumns = db.prepare("PRAGMA table_info(users)").all() as Array<{
      name: string;
    }>;
    if (!userColumns.some((column) => column.name === "name")) {
      db.exec("ALTER TABLE users ADD COLUMN name TEXT NOT NULL DEFAULT ''");
    }
    if (!userColumns.some((column) => column.name === "surname")) {
      db.exec("ALTER TABLE users ADD COLUMN surname TEXT NOT NULL DEFAULT ''");
    }
    console.log("✅ users ad-soyad alanları hazır");
  } catch (error) {
    console.error("users ad-soyad migration hatası:", error);
  }

  // restaurants vote ban fields
  try {
    const restaurantColumns = db
      .prepare("PRAGMA table_info(restaurants)")
      .all() as Array<{ name: string }>;
    if (!restaurantColumns.some((column) => column.name === "is_vote_banned")) {
      db.exec("ALTER TABLE restaurants ADD COLUMN is_vote_banned INTEGER DEFAULT 0");
    }
    if (!restaurantColumns.some((column) => column.name === "vote_ban_reason")) {
      db.exec("ALTER TABLE restaurants ADD COLUMN vote_ban_reason TEXT DEFAULT NULL");
    }

    const banReason =
      "BANLI: AntepliOğlu affedilmedi. Unutulmadı.⚰️ Sipariş verilmeyecek. Mr. SummerBuy için adalet! ⚖️";
    const restaurantRows = db
      .prepare("SELECT id, name FROM restaurants")
      .all() as Array<{ id: number; name: string }>;

    const normalizedName = (name: string) =>
      name
        .toLocaleLowerCase("tr-TR")
        .normalize("NFKC")
        .replace(/[ıiİ]/g, "i")
        .replace(/[ğĞ]/g, "g")
        .replace(/[üÜ]/g, "u")
        .replace(/[şŞ]/g, "s")
        .replace(/[öÖ]/g, "o")
        .replace(/[çÇ]/g, "c")
        .replace(/[^a-z0-9]/g, "");

    db.transaction(() => {
      for (const restaurant of restaurantRows) {
        if (normalizedName(restaurant.name) !== "anteplioglu") continue;

        db.prepare(
          "UPDATE restaurants SET is_vote_banned = 1, vote_ban_reason = ? WHERE id = ?",
        ).run(banReason, restaurant.id);
        db.prepare(
          "DELETE FROM restaurant_votes WHERE restaurant_id = ?",
        ).run(restaurant.id);
      }

      const suggestions = db
        .prepare(
          "SELECT rowid, custom_name FROM restaurant_votes WHERE restaurant_id IS NULL AND custom_name IS NOT NULL",
        )
        .all() as Array<{ rowid: number; custom_name: string }>;
      const deleteSuggestion = db.prepare("DELETE FROM restaurant_votes WHERE rowid = ?");
      for (const suggestion of suggestions) {
        if (normalizedName(suggestion.custom_name) === "anteplioglu") {
          deleteSuggestion.run(suggestion.rowid);
        }
      }
    })();
  } catch (error) {
    console.error("Restoran kara liste migrasyonu başarısız:", error);
  }
}

// ─── Seed ─────────────────────────────────────────────────────────────────────
function seedData(): void {
  // Default admin
  const adminExists = db
    .prepare("SELECT id FROM users WHERE username = ?")
    .get("Atakan");
  if (!adminExists) {
    const hashedPassword = bcrypt.hashSync("titan321", 10);
    db.prepare(
      `INSERT INTO users (username, password, role, approved) VALUES (?, ?, 'admin', 1)`,
    ).run("Atakan", hashedPassword);
    console.log("👤 Varsayılan admin oluşturuldu (Atakan)");
  }

  // Recalculate scores
  const users = db
    .prepare(
      "SELECT id, total_orders, total_spent FROM users WHERE total_orders > 0",
    )
    .all() as Array<{ id: number; total_orders: number; total_spent: number }>;

  for (const user of users) {
    const score = calculateOrderScore(user);
    db.prepare("UPDATE users SET score = ? WHERE id = ?").run(score, user.id);
  }
  if (users.length > 0) {
    console.log(`📊 ${users.length} kullanıcının puanı yeniden hesaplandı`);
  }

  // Default restaurant (fresh install)
  const restaurantCount = (
    db.prepare("SELECT COUNT(*) as count FROM restaurants").get() as {
      count: number;
    }
  ).count;
  let defaultRestaurantId: number;
  if (restaurantCount === 0) {
    const r = db
      .prepare(
        "INSERT INTO restaurants (name, is_active) VALUES ('Varsayılan Restoran', 1)",
      )
      .run();
    defaultRestaurantId = r.lastInsertRowid as number;
    console.log("🏪 Varsayılan restoran oluşturuldu");
  } else {
    const active = db
      .prepare("SELECT id FROM restaurants WHERE is_active = 1 LIMIT 1")
      .get() as { id: number } | undefined;
    const any = db.prepare("SELECT id FROM restaurants LIMIT 1").get() as
      | { id: number }
      | undefined;
    defaultRestaurantId = (active ?? any)!.id;
  }

  // Default menu
  const menuCount = (
    db.prepare("SELECT COUNT(*) as count FROM menu").get() as { count: number }
  ).count;
  if (menuCount === 0) {
    const ins = db.prepare(
      "INSERT INTO menu (name, price, active, restaurant_id) VALUES (?, ?, 1, ?)",
    );
    ins.run("Tavuk Döner", 130, defaultRestaurantId);
    ins.run("Et Döner", 250, defaultRestaurantId);
    ins.run("Ayran", 40, defaultRestaurantId);
    ins.run("Kola", 60, defaultRestaurantId);
    console.log("🍽️ Varsayılan menü oluşturuldu");
  }

  // Default settings
  const settingsExist = db
    .prepare("SELECT id FROM settings WHERE id = 1")
    .get();
  if (!settingsExist) {
    db.prepare(
      `INSERT INTO settings (id, order_start_time, order_end_time, is_ordering_enabled, order_day_mode, boss_battle_enabled)
       VALUES (1, '09:00', '10:55', 1, 'always', 1)`,
    ).run();
    console.log("⚙️ Varsayılan ayarlar oluşturuldu");
  }
}

// ─── Public init ─────────────────────────────────────────────────────────────
export function initializeDatabase(): void {
  createTables();
  runMigrations();
  seedData();
  console.log("✅ SQLite veritabanı başlatıldı:", DB_PATH);
}
