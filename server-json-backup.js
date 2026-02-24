import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;
const JWT_SECRET = 'ofis-yemek-secret-key-2026';

// Data paths
const DATA_DIR = path.join(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const MENU_FILE = path.join(DATA_DIR, 'menu.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
const ORDER_HISTORY_FILE = path.join(DATA_DIR, 'order-history.json');

// SSE clients
let clients = [];

// Middleware
app.use(cors());
app.use(express.json());

// Initialize data directory and files
function initializeData() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    console.log('📁 data/ klasörü oluşturuldu.');
  }

  // Default admin user
  const defaultUsers = [
    {
      id: 1,
      username: 'Admin',
      password: bcrypt.hashSync('Admin', 10),
      role: 'admin',
      approved: true,
      createdAt: new Date().toISOString(),
      stats: { totalOrders: 0, totalSpent: 0 }
    }
  ];

  // Default menu with prices
  const defaultMenu = [
    { id: 1, name: 'Tavuk Döner', price: 130, active: true },
    { id: 2, name: 'Et Döner', price: 250, active: true },
    { id: 3, name: 'Ayran', price: 40, active: true },
    { id: 4, name: 'Kola', price: 60, active: true },
  ];

  // Default settings
  const defaultSettings = {
    orderStartTime: '09:00',
    orderEndTime: '10:55',
    isOrderingEnabled: true,
    orderDayMode: 'lastWeekday' // 'lastWeekday' or 'always'
  };

  if (!fs.existsSync(USERS_FILE)) {
    fs.writeFileSync(USERS_FILE, JSON.stringify(defaultUsers, null, 2));
    console.log('👤 Varsayılan admin oluşturuldu (Admin/Admin)');
  }

  if (!fs.existsSync(MENU_FILE)) {
    fs.writeFileSync(MENU_FILE, JSON.stringify(defaultMenu, null, 2));
    console.log('🍽️ Varsayılan menü oluşturuldu');
  }

  if (!fs.existsSync(SETTINGS_FILE)) {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(defaultSettings, null, 2));
    console.log('⚙️ Varsayılan ayarlar oluşturuldu');
  }

  if (!fs.existsSync(ORDERS_FILE)) {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify([], null, 2));
  }

  if (!fs.existsSync(ORDER_HISTORY_FILE)) {
    fs.writeFileSync(ORDER_HISTORY_FILE, JSON.stringify([], null, 2));
  }
}

initializeData();

// Helper functions
function readJSON(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return [];
  }
}

function writeJSON(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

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

// Get last weekday of month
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

// Check if ordering is allowed
function isOrderingAllowed() {
  const settings = readJSON(SETTINGS_FILE);
  if (!settings.isOrderingEnabled) {
    return { allowed: false, reason: 'Sipariş sistemi kapalı' };
  }

  const now = new Date();
  const today = now.toISOString().split('T')[0];
  
  // Check if ordering mode is 'always' (skip day check)
  if (settings.orderDayMode !== 'always') {
    const lastWeekday = getLastWeekdayOfMonth(now.getFullYear(), now.getMonth());
    const lastWeekdayStr = lastWeekday.toISOString().split('T')[0];
    
    if (today !== lastWeekdayStr) {
      return { 
        allowed: false, 
        reason: 'Siparişler sadece ayın son iş günü açıktır',
        nextOrderDate: getNextOrderDate().toISOString()
      };
    }
  }

  // Check time
  const [startH, startM] = settings.orderStartTime.split(':').map(Number);
  const [endH, endM] = settings.orderEndTime.split(':').map(Number);
  
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  if (currentMinutes < startMinutes) {
    return { allowed: false, reason: `Sipariş saati ${settings.orderStartTime}'da başlayacak` };
  }
  if (currentMinutes > endMinutes) {
    return { allowed: false, reason: `Sipariş saati ${settings.orderEndTime}'da sona erdi` };
  }

  return { allowed: true };
}

// Notify clients
function notifyClients(type, data) {
  const message = JSON.stringify({ type, ...data });
  clients.forEach(client => {
    client.res.write(`data: ${message}\n\n`);
  });
  if (clients.length > 0) {
    console.log(`📢 ${clients.length} istemciye '${type}' bildirimi gönderildi`);
  }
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

    const users = readJSON(USERS_FILE);
    
    if (users.find(u => u.username.toLowerCase() === username.toLowerCase())) {
      return res.status(400).json({ error: 'Bu kullanıcı adı zaten kullanılıyor' });
    }

    const newUser = {
      id: Date.now(),
      username,
      password: bcrypt.hashSync(password, 10),
      role: 'user',
      approved: false,
      createdAt: new Date().toISOString(),
      stats: { totalOrders: 0, totalSpent: 0 }
    };

    users.push(newUser);
    writeJSON(USERS_FILE, users);

    // Notify admins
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
    const users = readJSON(USERS_FILE);
    
    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());
    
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
        stats: user.stats || { totalOrders: 0, totalSpent: 0 }
      } 
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Giriş sırasında hata oluştu' });
  }
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.id === req.user.id);
  if (!user) {
    return res.status(404).json({ error: 'Kullanıcı bulunamadı' });
  }
  res.json({ 
    id: user.id, 
    username: user.username, 
    role: user.role,
    stats: user.stats || { totalOrders: 0, totalSpent: 0 }
  });
});

// ============ ADMIN ROUTES ============

app.get('/api/admin/pending-users', authMiddleware, adminMiddleware, (req, res) => {
  const users = readJSON(USERS_FILE);
  const pending = users.filter(u => !u.approved && u.role !== 'admin');
  res.json(pending.map(u => ({ id: u.id, username: u.username, createdAt: u.createdAt })));
});

app.get('/api/admin/users', authMiddleware, adminMiddleware, (req, res) => {
  const users = readJSON(USERS_FILE);
  res.json(users.map(u => ({ 
    id: u.id, 
    username: u.username, 
    role: u.role, 
    approved: u.approved,
    createdAt: u.createdAt,
    stats: u.stats || { totalOrders: 0, totalSpent: 0 }
  })));
});

app.post('/api/admin/approve-user/:id', authMiddleware, adminMiddleware, (req, res) => {
  const users = readJSON(USERS_FILE);
  const userIndex = users.findIndex(u => u.id === parseInt(req.params.id));
  
  if (userIndex === -1) {
    return res.status(404).json({ error: 'Kullanıcı bulunamadı' });
  }

  users[userIndex].approved = true;
  writeJSON(USERS_FILE, users);
  
  res.json({ message: 'Kullanıcı onaylandı', user: users[userIndex] });
});

app.delete('/api/admin/user/:id', authMiddleware, adminMiddleware, (req, res) => {
  let users = readJSON(USERS_FILE);
  const userId = parseInt(req.params.id);
  
  const user = users.find(u => u.id === userId);
  if (user?.role === 'admin') {
    return res.status(400).json({ error: 'Admin kullanıcı silinemez' });
  }

  users = users.filter(u => u.id !== userId);
  writeJSON(USERS_FILE, users);
  
  res.json({ message: 'Kullanıcı silindi' });
});

// ============ MENU ROUTES ============

app.get('/api/menu', (req, res) => {
  const menu = readJSON(MENU_FILE);
  res.json(menu.filter(m => m.active));
});

app.get('/api/admin/menu', authMiddleware, adminMiddleware, (req, res) => {
  const menu = readJSON(MENU_FILE);
  res.json(menu);
});

app.post('/api/admin/menu', authMiddleware, adminMiddleware, (req, res) => {
  const { name, price } = req.body;
  if (!name || price === undefined) {
    return res.status(400).json({ error: 'İsim ve fiyat gerekli' });
  }

  const menu = readJSON(MENU_FILE);
  const newItem = {
    id: Date.now(),
    name,
    price: parseFloat(price),
    active: true
  };
  
  menu.push(newItem);
  writeJSON(MENU_FILE, menu);
  
  notifyClients('menuUpdated', { menu: menu.filter(m => m.active) });
  res.json(newItem);
});

app.put('/api/admin/menu/:id', authMiddleware, adminMiddleware, (req, res) => {
  const { name, price, active } = req.body;
  const menu = readJSON(MENU_FILE);
  const index = menu.findIndex(m => m.id === parseInt(req.params.id));
  
  if (index === -1) {
    return res.status(404).json({ error: 'Menü öğesi bulunamadı' });
  }

  if (name) menu[index].name = name;
  if (price !== undefined) menu[index].price = parseFloat(price);
  if (active !== undefined) menu[index].active = active;
  
  writeJSON(MENU_FILE, menu);
  notifyClients('menuUpdated', { menu: menu.filter(m => m.active) });
  res.json(menu[index]);
});

app.delete('/api/admin/menu/:id', authMiddleware, adminMiddleware, (req, res) => {
  let menu = readJSON(MENU_FILE);
  menu = menu.filter(m => m.id !== parseInt(req.params.id));
  writeJSON(MENU_FILE, menu);
  
  notifyClients('menuUpdated', { menu: menu.filter(m => m.active) });
  res.json({ message: 'Menü öğesi silindi' });
});

// ============ SETTINGS ROUTES ============

app.get('/api/ordering-status', (req, res) => {
  const orderStatus = isOrderingAllowed();
  res.json(orderStatus);
});

app.get('/api/settings', (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  const nextOrderDate = getNextOrderDate();
  const orderStatus = isOrderingAllowed();
  
  res.json({ 
    ...settings, 
    nextOrderDate: nextOrderDate.toISOString(),
    orderStatus
  });
});

app.put('/api/admin/settings', authMiddleware, adminMiddleware, (req, res) => {
  const settings = readJSON(SETTINGS_FILE);
  const { orderStartTime, orderEndTime, isOrderingEnabled, orderDayMode } = req.body;
  
  if (orderStartTime) settings.orderStartTime = orderStartTime;
  if (orderEndTime) settings.orderEndTime = orderEndTime;
  if (isOrderingEnabled !== undefined) settings.isOrderingEnabled = isOrderingEnabled;
  if (orderDayMode) settings.orderDayMode = orderDayMode;
  
  writeJSON(SETTINGS_FILE, settings);
  notifyClients('settingsUpdated', { settings, orderStatus: isOrderingAllowed() });
  res.json(settings);
});

// ============ ORDER ROUTES ============

app.get('/api/events', (req, res) => {
  // Token'i header veya query string'den al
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
  console.log(`🔗 Kullanıcı bağlandı: ${user.username} (ID: ${clientId}). Toplam: ${clients.length}`);

  const orders = readJSON(ORDERS_FILE);
  const menu = readJSON(MENU_FILE).filter(m => m.active);
  const settings = readJSON(SETTINGS_FILE);
  const nextOrderDate = getNextOrderDate();
  
  res.write(`data: ${JSON.stringify({ 
    type: 'init', 
    orders, 
    menu,
    settings: { ...settings, nextOrderDate: nextOrderDate.toISOString() },
    orderStatus: isOrderingAllowed()
  })}\n\n`);

  req.on('close', () => {
    clients = clients.filter(client => client.id !== clientId);
    console.log(`❌ Kullanıcı ayrıldı (ID: ${clientId}). Kalan: ${clients.length}`);
  });
});

app.get('/api/orders', authMiddleware, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  res.json(orders);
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

  const orders = readJSON(ORDERS_FILE);
  const menu = readJSON(MENU_FILE);
  const users = readJSON(USERS_FILE);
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

  const existingIndex = orders.findIndex(o => o.userId === req.user.id);

  if (existingIndex !== -1) {
    orders[existingIndex] = {
      ...orders[existingIndex],
      choices: validChoices,
      totalPrice,
      updatedAt: now
    };
  } else {
    orders.push({
      userId: req.user.id,
      name: req.user.username,
      choices: validChoices,
      totalPrice,
      createdAt: now,
      updatedAt: now
    });

    // Update user stats only for new orders
    const userIndex = users.findIndex(u => u.id === req.user.id);
    if (userIndex !== -1) {
      if (!users[userIndex].stats) {
        users[userIndex].stats = { totalOrders: 0, totalSpent: 0 };
      }
      users[userIndex].stats.totalOrders++;
      users[userIndex].stats.totalSpent += totalPrice;
      writeJSON(USERS_FILE, users);
    }
  }

  orders.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  writeJSON(ORDERS_FILE, orders);
  
  notifyClients('orderSaved', { orders, savedBy: req.user.username });
  res.json(orders);
});

app.delete('/api/orders/:userId', authMiddleware, (req, res) => {
  const targetUserId = parseInt(req.params.userId);
  
  if (req.user.role !== 'admin' && req.user.id !== targetUserId) {
    return res.status(403).json({ error: 'Bu siparişi silme yetkiniz yok' });
  }

  let orders = readJSON(ORDERS_FILE);
  orders = orders.filter(o => o.userId !== targetUserId);
  writeJSON(ORDERS_FILE, orders);
  
  notifyClients('orderDeleted', { orders });
  res.json(orders);
});

app.get('/api/leaderboard', authMiddleware, (req, res) => {
  const users = readJSON(USERS_FILE);
  const leaderboard = users
    .filter(u => u.approved && u.stats && u.stats.totalOrders > 0)
    .map(u => ({
      username: u.username,
      totalOrders: u.stats.totalOrders || 0,
      totalSpent: u.stats.totalSpent || 0
    }))
    .sort((a, b) => b.totalOrders - a.totalOrders)
    .slice(0, 10);
  
  res.json(leaderboard);
});

app.post('/api/admin/archive-orders', authMiddleware, adminMiddleware, (req, res) => {
  const orders = readJSON(ORDERS_FILE);
  const history = readJSON(ORDER_HISTORY_FILE);
  
  if (orders.length > 0) {
    const archiveEntry = {
      id: Date.now(),
      date: new Date().toISOString(),
      orders: orders,
      totalAmount: orders.reduce((sum, o) => sum + (o.totalPrice || 0), 0),
      totalItems: orders.reduce((sum, o) => sum + o.choices.reduce((s, c) => s + c.quantity, 0), 0)
    };
    
    history.push(archiveEntry);
    writeJSON(ORDER_HISTORY_FILE, history);
    writeJSON(ORDERS_FILE, []);
    
    notifyClients('ordersArchived', { orders: [] });
    res.json({ message: 'Siparişler arşivlendi', archive: archiveEntry });
  } else {
    res.json({ message: 'Arşivlenecek sipariş yok' });
  }
});

app.get('/api/admin/order-history', authMiddleware, adminMiddleware, (req, res) => {
  const history = readJSON(ORDER_HISTORY_FILE);
  res.json(history.reverse());
});

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('🍽️  ═══════════════════════════════════════════');
  console.log('   OFİS YEMEK SİPARİŞ SİSTEMİ');
  console.log('═══════════════════════════════════════════════');
  console.log(`✅ Sunucu: http://localhost:${PORT}`);
  console.log(`🌐 Ağ: http://[IP-ADRES]:${PORT}`);
  console.log(`📁 Veri klasörü: ${DATA_DIR}`);
  console.log('───────────────────────────────────────────────');
  console.log('👤 Admin Girişi:');
  console.log('   Kullanıcı: Admin');
  console.log('   Şifre: Admin');
  console.log('═══════════════════════════════════════════════');
  console.log('');
});
