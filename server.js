import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import os from 'os';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;
const JWT_SECRET = 'ofis-yemek-secret-key-2026';

// Ensure data directory exists
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Database setup
const DB_PATH = path.join(DATA_DIR, 'database.db');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}


// ============================================ YEDEKLEME (BACKUP) SİSTEMİ ============================================
if (fs.existsSync(DB_PATH)) {
  const BACKUP_DIR = path.join(DATA_DIR, 'backup');
  const MAX_BACKUPS = 3; // Tutulacak maksimum yedek sayısı
  
  // Backup klasörü yoksa oluştur
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  // Tarih ve saat formatı: YYYY-MM-DD_HH-mm-ss
  const now = new Date();
  const timestamp = now.toISOString().replace(/T/, '_').replace(/:/g, '-').split('.')[0];
  const backupFileName = `database_${timestamp}.db`;
  const backupFilePath = path.join(BACKUP_DIR, backupFileName);

  try {
    // 1. Yeni yedeği al
    fs.copyFileSync(DB_PATH, backupFilePath);
    console.log(`💾 Veritabanı yedeği başarıyla alındı: data/backup/${backupFileName}`);

    // --- ESKİ YEDEKLERİ TEMİZLEME İŞLEMİ ---
    // 2. Klasördeki dosyaları oku ve sadece bizim veritabanı yedeklerimizi filtrele
    const files = fs.readdirSync(BACKUP_DIR);
    const backupFiles = files.filter(f => f.startsWith('database_') && f.endsWith('.db'));

    // 3. Dosyaları ismine göre sırala (İsimdeki tarih formatından dolayı eskiden yeniye sıralanır)
    backupFiles.sort();

    // 4. Eğer limit aşılmışsa, en baştaki (en eski) dosyaları sil
    if (backupFiles.length > MAX_BACKUPS) {
      const filesToDelete = backupFiles.slice(0, backupFiles.length - MAX_BACKUPS);
      
      filesToDelete.forEach(file => {
        const filePath = path.join(BACKUP_DIR, file);
        fs.unlinkSync(filePath);
        console.log(`🗑️ Eski yedek silindi: ${file}`);
      });
    }

  } catch (error) {
    console.error('❌ Veritabanı yedeği veya temizliği sırasında hata oluştu:', error);
  }
}
// ====================================================================================================================

const db = new Database(DB_PATH);

// SSE clients
let clients = [];

// Middleware
app.use(cors());
app.use(express.json());

// Initialize database tables
function initializeDatabase() {
  // Create tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      approved INTEGER DEFAULT 0,
      total_orders INTEGER DEFAULT 0,
      total_spent REAL DEFAULT 0,
      score REAL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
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
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS order_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      orders TEXT NOT NULL,
      total_amount REAL DEFAULT 0,
      total_items INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS game_scores (
      user_id INTEGER NOT NULL,
      game_id TEXT NOT NULL CHECK (game_id IN ('hunger', 'memory', 'tower')),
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

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      order_start_time TEXT DEFAULT '09:00',
      order_end_time TEXT DEFAULT '10:55',
      is_ordering_enabled INTEGER DEFAULT 1,
      order_day_mode TEXT DEFAULT 'always'
    );

    CREATE TABLE IF NOT EXISTS chat_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      username TEXT NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      is_edited INTEGER DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  // Migration: Add is_edited column to chat_messages if it doesn't exist
  try {
    db.prepare('ALTER TABLE chat_messages ADD COLUMN is_edited INTEGER DEFAULT 0').run();
  } catch (e) {
    // Column already exists or table doesn't exist yet
  }

  // Migration: Add score column if it doesn't exist
  try {
    const columns = db.prepare('PRAGMA table_info(users)').all();
    const hasScoreColumn = columns.some(col => col.name === 'score');
    if (!hasScoreColumn) {
      db.exec('ALTER TABLE users ADD COLUMN score REAL DEFAULT 0');
      console.log('✅ Score kolonu eklendi');
    }
  } catch (error) {
    console.error('Score kolonu eklenirken hata:', error);
  }

  // Insert default admin if not exists
  const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('Atakan');
  if (!adminExists) {
    const hashedPassword = bcrypt.hashSync('titan321', 10);
    db.prepare(`
      INSERT INTO users (username, password, role, approved) 
      VALUES (?, ?, 'admin', 1)
    `).run('Atakan', hashedPassword);
    console.log('👤 Varsayılan admin oluşturuldu (Atakan)');
  }

  // Recalculate scores for all existing users
  const users = db.prepare('SELECT id, total_orders, total_spent FROM users WHERE total_orders > 0').all();
  for (const user of users) {
    const score = (user.total_orders * 10) + (user.total_spent / 10);
    db.prepare('UPDATE users SET score = ? WHERE id = ?').run(score, user.id);
  }
  if (users.length > 0) {
    console.log(`📊 ${users.length} kullanıcının puanı yeniden hesaplandı`);
  }

  // Insert default menu if empty
  const menuCount = db.prepare('SELECT COUNT(*) as count FROM menu').get();
  if (menuCount.count === 0) {
    const insertMenu = db.prepare('INSERT INTO menu (name, price, active) VALUES (?, ?, 1)');
    insertMenu.run('Tavuk Döner', 130);
    insertMenu.run('Et Döner', 250);
    insertMenu.run('Ayran', 40);
    insertMenu.run('Kola', 60);
    console.log('🍽️ Varsayılan menü oluşturuldu');
  }

  // Insert default settings if not exists
  const settingsExist = db.prepare('SELECT id FROM settings WHERE id = 1').get();
  if (!settingsExist) {
    db.prepare(`
      INSERT INTO settings (id, order_start_time, order_end_time, is_ordering_enabled, order_day_mode)
      VALUES (1, '09:00', '10:55', 1, 'always')
    `).run();
    console.log('⚙️ Varsayılan ayarlar oluşturuldu');
  }

  console.log('✅ SQLite veritabanı başlatıldı:', DB_PATH);
}

initializeDatabase();

// Auth middleware
function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Token gerekli' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    return res.status(401).json({ error: 'Geçersiz token' });
  }
}

function adminMiddleware(req, res, next) {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin yetkisi gerekli' });
  }
  next();
}

// Helper functions
function getSettings() {
  return db.prepare('SELECT * FROM settings WHERE id = 1').get();
}

function getLastWeekdayOfMonth(year, month) {
  const lastDay = new Date(year, month + 1, 0);
  while (lastDay.getDay() === 0 || lastDay.getDay() === 6) {
    lastDay.setDate(lastDay.getDate() - 1);
  }
  return lastDay;
}

function getNextOrderDate() {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth();

  let lastWeekday = getLastWeekdayOfMonth(year, month);

  if (now > lastWeekday || (now.toDateString() === lastWeekday.toDateString() && now.getHours() >= 12)) {
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
    lastWeekday = getLastWeekdayOfMonth(year, month);
  }

  return lastWeekday;
}

function isOrderingAllowed() {
  const settings = getSettings();
  if (!settings.is_ordering_enabled) {
    return { allowed: false, reason: 'Sipariş sistemi kapalı' };
  }

  const now = new Date();
  // Use local date string to avoid UTC offset issues (e.g. UTC+3 timezone)
  const toLocalDateStr = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };
  const today = toLocalDateStr(now);

  if (settings.order_day_mode !== 'always') {
    const lastWeekday = getLastWeekdayOfMonth(now.getFullYear(), now.getMonth());
    const lastWeekdayStr = toLocalDateStr(lastWeekday);

    if (today !== lastWeekdayStr) {
      return {
        allowed: false,
        reason: 'Siparişler sadece ayın son iş günü açıktır',
        nextOrderDate: getNextOrderDate().toISOString()
      };
    }
  }

  const [startH, startM] = settings.order_start_time.split(':').map(Number);
  const [endH, endM] = settings.order_end_time.split(':').map(Number);

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  if (currentMinutes < startMinutes) {
    return { allowed: false, reason: `Sipariş saati ${settings.order_start_time}'da başlayacak` };
  }
  if (currentMinutes > endMinutes) {
    return { allowed: false, reason: `Sipariş saati ${settings.order_end_time}'da sona erdi` };
  }

  return { allowed: true };
}

function notifyClients(type, data) {
  const message = JSON.stringify({ type, ...data });
  clients.forEach(client => {
    client.res.write(`data: ${message}\n\n`);
  });
  if (clients.length > 0) {
    console.log(`📢 \x1b[36m${clients.length}\x1b[0m istemciye '\x1b[33m${type}\x1b[0m' bildirimi gönderildi`);
  }
}

const GAME_IDS = ['hunger', 'memory', 'tower'];
const BOOST_IDS = ['focus', 'doner', 'ayran'];
const GAME_BASE_MAX = { hunger: 100, memory: 100, tower: 180 };
const GAME_RAW_MAX = {
  hunger: { focus: 120, doner: 100, ayran: 100 },
  memory: { focus: 120, doner: 100, ayran: 100 },
  tower: { focus: 216, doner: 180, ayran: 180 }
};

function buildGameLeaderboard(userId) {
  const rows = db.prepare(`
    SELECT gs.*, u.username
    FROM game_scores gs
    JOIN users u ON u.id = gs.user_id
    WHERE u.approved = 1
  `).all();
  const users = new Map();
  for (const row of rows) {
    const current = users.get(row.user_id) || {
      username: row.username,
      bestScores: { hunger: 0, memory: 0, tower: 0 },
      gamesCompleted: 0
    };
    current.bestScores[row.game_id] = row.best_league_score;
    current.gamesCompleted += 1;
    users.set(row.user_id, current);
  }

  const sortedOverall = [...users.entries()].map(([id, user]) => ({
    id,
    ...user,
    totalScore: GAME_IDS.reduce((sum, gameId) => sum + user.bestScores[gameId], 0)
  })).sort((a, b) =>
    b.totalScore - a.totalScore ||
    b.gamesCompleted - a.gamesCompleted ||
    a.username.localeCompare(b.username, 'tr')
  );
  let rank = 0;
  let previousKey = '';
  const overall = sortedOverall.map((entry, index) => {
    const key = `${entry.totalScore}:${entry.gamesCompleted}`;
    if (key !== previousKey) rank = index + 1;
    previousKey = key;
    return {
      rank,
      username: entry.username,
      totalScore: entry.totalScore,
      gamesCompleted: entry.gamesCompleted,
      bestScores: entry.bestScores
    };
  });

  const games = {};
  for (const gameId of GAME_IDS) {
    let gameRank = 0;
    let previousScore = null;
    games[gameId] = rows.filter(row => row.game_id === gameId)
      .sort((a, b) => b.best_league_score - a.best_league_score || a.username.localeCompare(b.username, 'tr'))
      .map((row, index) => {
        if (row.best_league_score !== previousScore) gameRank = index + 1;
        previousScore = row.best_league_score;
        return {
          rank: gameRank,
          username: row.username,
          score: row.best_league_score,
          rawScore: row.best_raw_score,
          boostId: row.boost_id,
          attempts: row.attempts
        };
      });
  }

  const currentUsername = db.prepare('SELECT username FROM users WHERE id = ?').get(userId)?.username;
  return {
    overall,
    games,
    currentUser: {
      overallRank: overall.find(entry => entry.username === currentUsername)?.rank ?? null,
      gameRanks: {
        hunger: games.hunger.find(entry => entry.username === currentUsername)?.rank ?? null,
        memory: games.memory.find(entry => entry.username === currentUsername)?.rank ?? null,
        tower: games.tower.find(entry => entry.username === currentUsername)?.rank ?? null
      }
    }
  };
}

function getOrdersFormatted() {
  const orders = db.prepare('SELECT * FROM orders ORDER BY username COLLATE NOCASE').all();
  return orders.map(o => ({
    userId: o.user_id,
    name: o.username,
    choices: JSON.parse(o.choices),
    totalPrice: o.total_price,
    createdAt: o.created_at,
    updatedAt: o.updated_at
  }));
}

function getMenuFormatted(activeOnly = true) {
  const query = activeOnly
    ? 'SELECT * FROM menu WHERE active = 1'
    : 'SELECT * FROM menu';
  return db.prepare(query).all().map(m => ({
    id: m.id,
    name: m.name,
    price: m.price,
    active: m.active === 1
  }));
}

// ============ AUTH ROUTES ============

app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Kullanıcı adı ve şifre gerekli' });
    }
    if (password.length < 4) {
      return res.status(400).json({ error: 'Şifre en az 4 karakter olmalı' });
    }

    const existingUser = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?)').get(username);
    if (existingUser) {
      return res.status(400).json({ error: 'Bu kullanıcı adı zaten kullanılıyor' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    db.prepare(`
      INSERT INTO users (username, password, role, approved) 
      VALUES (?, ?, 'user', 0)
    `).run(username, hashedPassword);

    notifyClients('newUserRegistered', { username });
    res.json({ message: 'Kayıt başarılı! Admin onayı bekleniyor.' });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Kayıt sırasında hata oluştu' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?)').get(username);

    if (!user) {
      return res.status(401).json({ error: 'Kullanıcı bulunamadı' });
    }

    if (!bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: 'Şifre hatalı' });
    }

    if (!user.approved) {
      return res.status(403).json({ error: 'Hesabınız henüz onaylanmadı. Admin onayı bekleniyor.' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        stats: { totalOrders: user.total_orders, totalSpent: user.total_spent }
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Giriş sırasında hata oluştu' });
  }
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Kullanıcı bulunamadı' });
  }
  res.json({
    id: user.id,
    username: user.username,
    role: user.role,
    stats: { totalOrders: user.total_orders, totalSpent: user.total_spent }
  });
});

// Update user profile (username and/or password)
app.put('/api/auth/profile', authMiddleware, async (req, res) => {
  try {
    const { currentPassword, newUsername, newPassword } = req.body;

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'Kullanıcı bulunamadı' });
    }

    // Mevcut şifre doğrulama
    if (!currentPassword || !bcrypt.compareSync(currentPassword, user.password)) {
      return res.status(401).json({ error: 'Mevcut şifre hatalı' });
    }

    // Username güncelleme
    if (newUsername && newUsername !== user.username) {
      if (newUsername.length < 2) {
        return res.status(400).json({ error: 'Kullanıcı adı en az 2 karakter olmalı' });
      }
      const existing = db.prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) AND id != ?').get(newUsername, user.id);
      if (existing) {
        return res.status(400).json({ error: 'Bu kullanıcı adı zaten kullanılıyor' });
      }
      db.prepare('UPDATE users SET username = ? WHERE id = ?').run(newUsername, user.id);
      db.prepare('UPDATE orders SET username = ? WHERE user_id = ?').run(newUsername, user.id);
    }

    // Şifre güncelleme
    if (newPassword) {
      if (newPassword.length < 4) {
        return res.status(400).json({ error: 'Yeni şifre en az 4 karakter olmalı' });
      }
      const hashedPassword = bcrypt.hashSync(newPassword, 10);
      db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, user.id);
    }

    // Güncel kullanıcı bilgilerini al
    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

    // Yeni token oluştur (username değişmiş olabilir)
    const token = jwt.sign(
      { id: updatedUser.id, username: updatedUser.username, role: updatedUser.role },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.json({
      message: 'Profil güncellendi',
      token,
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        role: updatedUser.role,
        stats: { totalOrders: updatedUser.total_orders, totalSpent: updatedUser.total_spent }
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Profil güncellenirken hata oluştu' });
  }
});

// ============ ADMIN ROUTES ============

app.get('/api/admin/pending-users', authMiddleware, adminMiddleware, (req, res) => {
  const pending = db.prepare('SELECT id, username, created_at FROM users WHERE approved = 0 AND role != ?').all('admin');
  res.json(pending.map(u => ({ id: u.id, username: u.username, createdAt: u.created_at })));
});

app.get('/api/admin/users', authMiddleware, adminMiddleware, (req, res) => {
  const users = db.prepare('SELECT * FROM users').all();
  res.json(users.map(u => ({
    id: u.id,
    username: u.username,
    role: u.role,
    approved: u.approved === 1,
    createdAt: u.created_at,
    stats: { totalOrders: u.total_orders, totalSpent: u.total_spent }
  })));
});

app.post('/api/admin/approve-user/:id', authMiddleware, adminMiddleware, (req, res) => {
  const userId = parseInt(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

  if (!user) {
    return res.status(404).json({ error: 'Kullanıcı bulunamadı' });
  }

  db.prepare('UPDATE users SET approved = 1 WHERE id = ?').run(userId);
  res.json({ message: 'Kullanıcı onaylandı' });
});

app.delete('/api/admin/user/:id', authMiddleware, adminMiddleware, (req, res) => {
  const userId = parseInt(req.params.id);
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);

  if (user?.role === 'admin') {
    return res.status(400).json({ error: 'Admin kullanıcı silinemez' });
  }

  db.prepare('DELETE FROM game_scores WHERE user_id = ?').run(userId);
  db.prepare('DELETE FROM users WHERE id = ?').run(userId);
  db.prepare('DELETE FROM orders WHERE user_id = ?').run(userId);

  res.json({ message: 'Kullanıcı silindi' });
});

// ============ MENU ROUTES ============

app.get('/api/menu', (req, res) => {
  res.json(getMenuFormatted(true));
});

app.get('/api/admin/menu', authMiddleware, adminMiddleware, (req, res) => {
  res.json(getMenuFormatted(false));
});

app.post('/api/admin/menu', authMiddleware, adminMiddleware, (req, res) => {
  const { name, price } = req.body;
  if (!name || price === undefined) {
    return res.status(400).json({ error: 'İsim ve fiyat gerekli' });
  }

  const result = db.prepare('INSERT INTO menu (name, price, active) VALUES (?, ?, 1)').run(name, parseFloat(price));

  notifyClients('menuUpdated', { menu: getMenuFormatted(true) });
  res.json({ id: result.lastInsertRowid, name, price: parseFloat(price), active: true });
});

app.put('/api/admin/menu/:id', authMiddleware, adminMiddleware, (req, res) => {
  const { name, price, active } = req.body;
  const menuId = parseInt(req.params.id);

  const item = db.prepare('SELECT * FROM menu WHERE id = ?').get(menuId);
  if (!item) {
    return res.status(404).json({ error: 'Menü öğesi bulunamadı' });
  }

  const newName = name || item.name;
  const newPrice = price !== undefined ? parseFloat(price) : item.price;
  const newActive = active !== undefined ? (active ? 1 : 0) : item.active;

  db.prepare('UPDATE menu SET name = ?, price = ?, active = ? WHERE id = ?').run(newName, newPrice, newActive, menuId);

  notifyClients('menuUpdated', { menu: getMenuFormatted(true) });
  res.json({ id: menuId, name: newName, price: newPrice, active: newActive === 1 });
});

app.delete('/api/admin/menu/:id', authMiddleware, adminMiddleware, (req, res) => {
  db.prepare('DELETE FROM menu WHERE id = ?').run(parseInt(req.params.id));

  notifyClients('menuUpdated', { menu: getMenuFormatted(true) });
  res.json({ message: 'Menü öğesi silindi' });
});

// ============ SETTINGS ROUTES ============

app.get('/api/ordering-status', (req, res) => {
  res.json(isOrderingAllowed());
});

app.get('/api/settings', (req, res) => {
  const settings = getSettings();
  const nextOrderDate = getNextOrderDate();

  res.json({
    orderStartTime: settings.order_start_time,
    orderEndTime: settings.order_end_time,
    isOrderingEnabled: settings.is_ordering_enabled === 1,
    orderDayMode: settings.order_day_mode,
    nextOrderDate: nextOrderDate.toISOString(),
    orderStatus: isOrderingAllowed()
  });
});

app.put('/api/admin/settings', authMiddleware, adminMiddleware, (req, res) => {
  const { orderStartTime, orderEndTime, isOrderingEnabled, orderDayMode } = req.body;
  const settings = getSettings();

  const newStartTime = orderStartTime || settings.order_start_time;
  const newEndTime = orderEndTime || settings.order_end_time;
  const newEnabled = isOrderingEnabled !== undefined ? (isOrderingEnabled ? 1 : 0) : settings.is_ordering_enabled;
  const newMode = orderDayMode || settings.order_day_mode;

  db.prepare(`
    UPDATE settings SET 
      order_start_time = ?, 
      order_end_time = ?, 
      is_ordering_enabled = ?, 
      order_day_mode = ?
    WHERE id = 1
  `).run(newStartTime, newEndTime, newEnabled, newMode);

  const updatedSettings = {
    orderStartTime: newStartTime,
    orderEndTime: newEndTime,
    isOrderingEnabled: newEnabled === 1,
    orderDayMode: newMode
  };

  notifyClients('settingsUpdated', { settings: updatedSettings, orderStatus: isOrderingAllowed() });
  res.json(updatedSettings);
});

// ============ ORDER ROUTES ============

app.get('/api/events', (req, res) => {
  const token = req.headers.authorization?.split(' ')[1] || req.query.token;

  if (!token) {
    return res.status(401).json({ error: 'Token gerekli' });
  }

  let user;
  try {
    user = jwt.verify(token, JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Geçersiz token' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const clientId = Date.now();
  const newClient = { id: clientId, res, userId: user.id };
  clients.push(newClient);
  console.log(`🔗 Kullanıcı bağlandı: \x1b[32m\x1b[1m${user.username}\x1b[0m (ID: \x1b[36m${clientId}\x1b[0m). Toplam: \x1b[36m\x1b[1m${clients.length}\x1b[0m`);

  const orders = getOrdersFormatted();
  const menu = getMenuFormatted(true);
  const settings = getSettings();
  const nextOrderDate = getNextOrderDate();

  res.write(`data: ${JSON.stringify({
    type: 'init',
    orders,
    menu,
    settings: {
      orderStartTime: settings.order_start_time,
      orderEndTime: settings.order_end_time,
      isOrderingEnabled: settings.is_ordering_enabled === 1,
      orderDayMode: settings.order_day_mode,
      nextOrderDate: nextOrderDate.toISOString()
    },
    orderStatus: isOrderingAllowed()
  })}\n\n`);

  req.on('close', () => {
    clients = clients.filter(client => client.id !== clientId);
    console.log(`❌ Kullanıcı ayrıldı ${user.username} \x1b[32m\x1b[1m${user.username}\x1b[0m (ID: \x1b[31m${clientId}\x1b[0m). Kalan: \x1b[31m\x1b[1m${clients.length}\x1b[0m`);
  });
});

app.get('/api/orders', authMiddleware, (req, res) => {
  res.json(getOrdersFormatted());
});

app.post('/api/orders', authMiddleware, (req, res) => {
  const orderStatus = isOrderingAllowed();

  if (req.user.role !== 'admin' && !orderStatus.allowed) {
    return res.status(400).json({ error: orderStatus.reason });
  }

  const { choices } = req.body;
  if (!choices || choices.length === 0) {
    return res.status(400).json({ error: 'En az bir ürün seçmelisiniz' });
  }

  const menu = getMenuFormatted(false);
  const now = new Date().toISOString();

  let totalPrice = 0;
  const validChoices = choices.filter(c => c.item && c.quantity > 0).map(c => {
    const menuItem = menu.find(m => m.name === c.item);
    const price = menuItem ? menuItem.price : 0;
    totalPrice += price * c.quantity;
    return { ...c, price };
  });

  if (validChoices.length === 0) {
    return res.status(400).json({ error: 'Geçerli bir ürün seçmelisiniz' });
  }

  const existingOrder = db.prepare('SELECT * FROM orders WHERE user_id = ?').get(req.user.id);
  const choicesJson = JSON.stringify(validChoices);

  if (existingOrder) {
    // Eski fiyatı çıkar, yeni fiyatı ekle
    const oldPrice = existingOrder.total_price || 0;
    const priceDiff = totalPrice - oldPrice;

    db.prepare('UPDATE orders SET choices = ?, total_price = ?, updated_at = ? WHERE user_id = ?')
      .run(choicesJson, totalPrice, now, req.user.id);

    // Kullanıcı istatistiklerini güncelle
    db.prepare('UPDATE users SET total_spent = total_spent + ? WHERE id = ?')
      .run(priceDiff, req.user.id);

    // Score'u yeniden hesapla
    const user = db.prepare('SELECT total_orders, total_spent FROM users WHERE id = ?').get(req.user.id);
    const newScore = (user.total_orders * 10) + (user.total_spent / 10);
    db.prepare('UPDATE users SET score = ? WHERE id = ?').run(newScore, req.user.id);
  } else {
    db.prepare('INSERT INTO orders (user_id, username, choices, total_price, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(req.user.id, req.user.username, choicesJson, totalPrice, now, now);

    // Update user stats
    db.prepare('UPDATE users SET total_orders = total_orders + 1, total_spent = total_spent + ? WHERE id = ?')
      .run(totalPrice, req.user.id);

    // Calculate and update score: (orders * 10) + (spent / 10)
    const user = db.prepare('SELECT total_orders, total_spent FROM users WHERE id = ?').get(req.user.id);
    const newScore = (user.total_orders * 10) + (user.total_spent / 10);
    db.prepare('UPDATE users SET score = ? WHERE id = ?').run(newScore, req.user.id);
  }

  const orders = getOrdersFormatted();
  notifyClients('orderSaved', { orders, savedBy: req.user.username });
  res.json(orders);
});

app.delete('/api/orders/:identifier', authMiddleware, (req, res) => {
  const identifier = req.params.identifier;

  // identifier sayıysa userId, değilse username olarak kullan
  let targetUserId;
  if (/^\d+$/.test(identifier)) {
    targetUserId = parseInt(identifier);
  } else {
    // Express zaten URL decode yapar, tekrar decode etmeye gerek yok
    const targetUser = db.prepare('SELECT id FROM users WHERE username = ?').get(identifier);
    if (!targetUser) {
      return res.status(404).json({ error: 'Kullanıcı bulunamadı' });
    }
    targetUserId = targetUser.id;
  }

  // Admin herkesin siparişini silebilir, kullanıcılar sadece kendisininkini
  if (req.user.role !== 'admin' && Number(req.user.id) !== Number(targetUserId)) {
    return res.status(403).json({ error: 'Bu siparişi silme yetkiniz yok' });
  }

  // Silinecek siparişi al (istatistiklerden çıkarmak için)
  const orderToDelete = db.prepare('SELECT total_price FROM orders WHERE user_id = ?').get(targetUserId);

  if (orderToDelete) {
    // Siparişi sil
    db.prepare('DELETE FROM orders WHERE user_id = ?').run(targetUserId);

    // Kullanıcı istatistiklerini güncelle (sipariş sayısı ve harcama azalır)
    db.prepare('UPDATE users SET total_orders = total_orders - 1, total_spent = total_spent - ? WHERE id = ?')
      .run(orderToDelete.total_price || 0, targetUserId);

    // Score'u yeniden hesapla
    const user = db.prepare('SELECT total_orders, total_spent FROM users WHERE id = ?').get(targetUserId);
    if (user) {
      const newScore = (user.total_orders * 10) + (user.total_spent / 10);
      db.prepare('UPDATE users SET score = ? WHERE id = ?').run(newScore, targetUserId);
    }
  }

  const orders = getOrdersFormatted();
  notifyClients('orderDeleted', { orders });
  res.json(orders);
});

app.get('/api/leaderboard', authMiddleware, (req, res) => {
  const leaderboard = db.prepare(`
    SELECT username, total_orders, total_spent, score 
    FROM users 
    WHERE approved = 1 AND total_orders > 0 
    ORDER BY score DESC, total_orders DESC 
  `).all().map(u => ({
    username: u.username,
    totalOrders: u.total_orders,
    totalSpent: u.total_spent,
    score: u.score
  }));

  // console.log('🏆 Leaderboard sonucu:', leaderboard);
  res.json(leaderboard);
});

app.get('/api/games/leaderboard', authMiddleware, (req, res) => {
  res.json(buildGameLeaderboard(req.user.id));
});

app.post('/api/games/scores', authMiddleware, (req, res) => {
  const { gameId, boostId, rawScore } = req.body || {};
  if (!GAME_IDS.includes(gameId)) return res.status(400).json({ error: 'Geçersiz oyun' });
  if (!BOOST_IDS.includes(boostId)) return res.status(400).json({ error: 'Geçersiz güçlendirme' });
  if (!Number.isInteger(rawScore) || rawScore < 0) {
    return res.status(400).json({ error: 'Skor negatif olmayan tam sayı olmalı' });
  }
  if (rawScore > GAME_RAW_MAX[gameId][boostId]) {
    return res.status(400).json({ error: 'Skor oyun sınırını aşıyor' });
  }

  const leagueScore = Math.min(100, Math.round((rawScore / GAME_BASE_MAX[gameId]) * 100));
  const existing = db.prepare('SELECT * FROM game_scores WHERE user_id = ? AND game_id = ?').get(req.user.id, gameId);
  const isPersonalBest = !existing || leagueScore > existing.best_league_score;
  if (!existing) {
    db.prepare(`
      INSERT INTO game_scores
        (user_id, game_id, best_raw_score, best_league_score, boost_id, attempts)
      VALUES (?, ?, ?, ?, ?, 1)
    `).run(req.user.id, gameId, rawScore, leagueScore, boostId);
  } else if (isPersonalBest) {
    db.prepare(`
      UPDATE game_scores
      SET best_raw_score = ?, best_league_score = ?, boost_id = ?, attempts = attempts + 1,
          achieved_at = CURRENT_TIMESTAMP, last_played_at = CURRENT_TIMESTAMP
      WHERE user_id = ? AND game_id = ?
    `).run(rawScore, leagueScore, boostId, req.user.id, gameId);
  } else {
    db.prepare(`UPDATE game_scores SET attempts = attempts + 1, last_played_at = CURRENT_TIMESTAMP WHERE user_id = ? AND game_id = ?`)
      .run(req.user.id, gameId);
  }

  const saved = db.prepare('SELECT * FROM game_scores WHERE user_id = ? AND game_id = ?').get(req.user.id, gameId);
  const leaderboard = buildGameLeaderboard(req.user.id);
  if (isPersonalBest) notifyClients('gameScoreUpdated', { gameId });
  res.status(201).json({
    rawScore,
    leagueScore,
    isPersonalBest,
    personalBest: saved.best_league_score,
    overallRank: leaderboard.currentUser.overallRank,
    gameRank: leaderboard.currentUser.gameRanks[gameId],
    topFive: leaderboard.games[gameId].slice(0, 5)
  });
});

app.post('/api/admin/archive-orders', authMiddleware, adminMiddleware, (req, res) => {
  const orders = getOrdersFormatted();

  if (orders.length > 0) {
    const totalAmount = orders.reduce((sum, o) => sum + (o.totalPrice || 0), 0);
    const totalItems = orders.reduce((sum, o) => sum + o.choices.reduce((s, c) => s + c.quantity, 0), 0);

    // Arşivleme öncesi: tüm kullanıcıların istatistiklerinin güncel olduğundan emin ol
    // Her siparişi kontrol et ve eğer kullanıcı istatistiklerinde yoksa ekle
    for (const order of orders) {
      const userOrder = db.prepare('SELECT user_id, total_price FROM orders WHERE user_id = ?').get(order.userId);
      if (userOrder) {
        const user = db.prepare('SELECT total_orders, total_spent FROM users WHERE id = ?').get(order.userId);
        if (user) {
          // Score'u yeniden hesapla (güvenlik için)
          const newScore = (user.total_orders * 15) + (user.total_spent / 10);
          db.prepare('UPDATE users SET score = ? WHERE id = ?').run(newScore, order.userId);
        }
      }
    }

    db.prepare('INSERT INTO order_history (date, orders, total_amount, total_items) VALUES (?, ?, ?, ?)')
      .run(new Date().toISOString(), JSON.stringify(orders), totalAmount, totalItems);

    db.prepare('DELETE FROM orders').run();

    notifyClients('ordersArchived', { orders: [] });
    console.log(`📦 ${orders.length} sipariş arşivlendi, tüm kullanıcıların puanları güncellendi`);
    res.json({ message: 'Siparişler arşivlendi' });
  } else {
    res.json({ message: 'Arşivlenecek sipariş yok' });
  }
});

app.get('/api/admin/order-history', authMiddleware, adminMiddleware, (req, res) => {
  const history = db.prepare('SELECT * FROM order_history ORDER BY id DESC').all();
  res.json(history.map(h => ({
    id: h.id,
    date: h.date,
    orders: JSON.parse(h.orders),
    totalAmount: h.total_amount,
    totalItems: h.total_items
  })));
});

// ============ CHAT ROUTES ============

app.get('/api/chat', authMiddleware, (req, res) => {
  const limit = parseInt(req.query.limit) || 50;
  const messages = db.prepare(`
    SELECT id, user_id, username, message, created_at, is_edited
    FROM chat_messages 
    ORDER BY id DESC 
    LIMIT ?
  `).all(limit).reverse();

  res.json(messages.map(m => ({
    id: m.id,
    userId: m.user_id,
    username: m.username,
    message: m.message,
    createdAt: m.created_at,
    isEdited: m.is_edited
  })));
});

app.post('/api/chat', authMiddleware, (req, res) => {
  const { message } = req.body;
  if (!message || message.trim().length === 0) {
    return res.status(400).json({ error: 'Mesaj boş olamaz' });
  }
  if (message.length > 500) {
    return res.status(400).json({ error: 'Mesaj en fazla 500 karakter olabilir' });
  }

  const now = new Date().toISOString();
  const result = db.prepare(
    'INSERT INTO chat_messages (user_id, username, message, created_at) VALUES (?, ?, ?, ?)'
  ).run(req.user.id, req.user.username, message.trim(), now);

  const chatMessage = {
    id: result.lastInsertRowid,
    userId: req.user.id,
    username: req.user.username,
    message: message.trim(),
    createdAt: now
  };

  notifyClients('chatMessage', { chatMessage });
  res.json(chatMessage);
});

app.put('/api/chat/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  const { message } = req.body;

  // 1. Girdi kontrolü
  if (!message || message.trim().length === 0) {
    return res.status(400).json({ error: 'Mesaj boş olamaz' });
  }

  // 2. Mesajı veritabanından bul
  const chatMsg = db.prepare('SELECT * FROM chat_messages WHERE id = ?').get(id);
  if (!chatMsg) {
    return res.status(404).json({ error: 'Mesaj bulunamadı' });
  }

  // 3. Rol ve sahiplik değişkenlerini güvenli hale getir
  // req.user.role 'Admin' veya 'admin' gelse bile toLowerCase() ile eşitleriz.
  // ID'leri kesin olarak sayıya çevirip kıyaslarız (biri string biri int olabilir).
  const isAdmin = req.user.role && req.user.role.toLowerCase() === 'admin';
  const isOwner = Number(chatMsg.user_id) === Number(req.user.id);

  // 4. Yetki Mantığı
  if (!isAdmin) {
    // Admin değilse, mesajın sahibi olup olmadığına bak
    if (!isOwner) {
      return res.status(403).json({ error: 'Bu mesajı düzenleme yetkiniz yok' });
    }

    // Mesajın sahibiyse, 1 dakikalık süre sınırını kontrol et
    const createdAt = new Date(chatMsg.created_at);
    const now = new Date();
    const diffInMinutes = (now.getTime() - createdAt.getTime()) / (1000 * 60);

    if (diffInMinutes > 1) {
      return res.status(400).json({ error: 'Mesaj gönderildikten sonra en fazla 1 dakika içerisinde düzenlenebilir' });
    }
  }

  // 5. Güncelleme İşlemi (Buraya sadece Adminler veya süresi geçmemiş sahipler ulaşabilir)
  db.prepare('UPDATE chat_messages SET message = ?, is_edited = 1 WHERE id = ?').run(message.trim(), id);

  const updatedMessage = {
    id: chatMsg.id,
    userId: chatMsg.user_id,
    username: chatMsg.username,
    message: message.trim(),
    createdAt: chatMsg.created_at,
    isEdited: 1
  };

  // 6. WebSocket/SSE üzerinden istemcilere bildir
  notifyClients('chatMessageEdited', { chatMessage: updatedMessage });

  res.json(updatedMessage);
});

app.delete('/api/chat/:id', authMiddleware, (req, res) => {
  const { id } = req.params;
  const chatMsg = db.prepare('SELECT id FROM chat_messages WHERE id = ?').get(id);

  if (!chatMsg) {
    return res.status(404).json({ error: 'Mesaj bulunamadı' });
  }

  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Bu mesajı silme yetkiniz yok' });
  }

  db.prepare('DELETE FROM chat_messages WHERE id = ?').run(id);

  notifyClients('chatMessageDeleted', {
    chatMessageId: Number(id),
    deletedBy: req.user.username
  });

  res.json({ message: 'Mesaj silindi', chatMessageId: Number(id) });
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  // Gerçek IP adresini bulan kod parçası
  const networkInterfaces = os.networkInterfaces();
  let localIp = 'localhost';

  for (const interfaceName in networkInterfaces) {
    const interfaces = networkInterfaces[interfaceName];
    for (const iface of interfaces) {
      // IPv4 ve internal (localhost) olmayan ilk adresi al (Node.js 18 öncesi 'IPv4', sonrası 4 dönebilir)
      if ((iface.family === 'IPv4' || iface.family === 4) && !iface.internal) {
        localIp = iface.address;
        break; // IP'yi bulduk, döngüden çık
      }
    }
    if (localIp !== 'localhost') break;
  }

  console.log('');
  console.log('🍽️  ═══════════════════════════════════════════');
  console.log('   OFİS YEMEK SİPARİŞ SİSTEMİ');
  console.log('═══════════════════════════════════════════════');
  console.log(`💻 Sunucu: http://localhost:${PORT}`);
  console.log(`📡 Ağ: http://${localIp}:${PORT}`); // <-- ARTIK GERÇEK IP YAZACAK
  console.log(`📁 Veritabanı: ${DB_PATH}`);
  console.log('───────────────────────────────────────────────');
  console.log('👤 Admin Girişi:');
  console.log('   Kullanıcı: Atakan Titan');
  console.log('   Şifre: titan321');
  console.log('═══════════════════════════════════════════════');
  console.log('');
});
