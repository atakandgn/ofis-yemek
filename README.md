<div align="center">
  <img width="1200" height="475" alt="Banner" src="public/ete-doner-plate.png" />
</div>

# Ofis Yemek Seçimi (ETE Foody Office)

Ofis yemek siparişlerini merkezi olarak yönetmek için geliştirilmiş, **React + Express + SQLite** tabanlı, **gerçek zamanlı (SSE)** güncelleme destekli bir uygulama.

Bu doküman, hem ürün özelliklerini hem de teknik referansı içerir. Özellikle API bölümü endpoint başına tam detay formatındadır.

## İçindekiler

1. [Proje Tanıtımı](#1-proje-tanitimi)
2. [Özellikler](#2-ozellikler)
3. [Teknoloji Yığını](#3-teknoloji-yigini)
4. [Mimari ve Çalışma Akışı](#4-mimari-ve-calisma-akisi)
5. [Kurulum ve Çalıştırma](#5-kurulum-ve-calistirma)
6. [Konfigürasyon Notları](#6-konfigurasyon-notlari)
7. [Varsayılan Admin Bilgisi](#7-varsayilan-admin-bilgisi)
8. [Proje Klasör Yapısı](#8-proje-klasor-yapisi)
9. [API Referansı (Tam Detay)](#9-api-referansi-tam-detay)
10. [SSE Event Contract](#10-sse-event-contract)
11. [Veritabanı Şeması](#11-veritabani-semasi)
12. [İş Kuralları ve Puanlama](#12-is-kurallari-ve-puanlama)
13. [Operasyon Rehberi](#13-operasyon-rehberi)
14. [Sorun Giderme](#14-sorun-giderme)
15. [Güvenlik ve Production Notları](#15-guvenlik-ve-production-notlari)
16. [Lisans / Notlar](#16-lisans--notlar)

---

## 1. Proje Tanıtımı

Bu sistem, ekip içinde yemek siparişi toplama sürecini dijitalleştirir.

- Kullanıcılar kayıt olur, admin onayından sonra giriş yapar.
- Her kullanıcı kendi siparişini oluşturur/günceller.
- Admin menü, restoran, saat aralığı ve sistem ayarlarını yönetir.
- Tüm istemciler sipariş/menü/ayar/chat değişikliklerini anlık olarak alır.

Uygulama verileri JSON dosyası yerine SQLite üzerinde kalıcı tutulur (`data/database.db`).

---

## 2. Özellikler

### 2.1 Kullanıcı Özellikleri

- Kayıt olma ve giriş yapma (JWT tabanlı oturum)
- Kendi profilini güncelleme (kullanıcı adı / şifre)
- Sipariş oluşturma, güncelleme, silme
- Sipariş özetini ve toplam tutarları görme
- Sipariş kapanışına kalan süreyi görme (ayın son iş gününe geri sayım + konfeti animasyonu)
- Liderlik tablosu görüntüleme
- Canlı ofis sohbeti
- Tema (light/dark) ve dinamik tema rengi değiştirme
- Float ödeme paneli:
  - IBAN kopyalama
  - QR görseli büyütme modalı

### 2.2 Admin Özellikleri

- Onay bekleyen kullanıcıları görme ve onaylama
- Kullanıcı düzenleme: kullanıcı adı değiştirme + aktif/pasif durumu (inline edit panel)
- Kullanıcı silme (admin kullanıcı hariç)
- Restoran yönetimi: ekleme, düzenleme, aktif/pasif, silme
- Menü öğesi ekleme / düzenleme / aktif-pasif / silme
- Menü öğesini bir restorana atama
- Sipariş ayarlarını yönetme:
  - Başlangıç-bitiş saati
  - Sipariş günü modu: `always` veya `lastWeekday` (ayın son iş günü)
  - Sistemi tamamen açma-kapama
- Gün sonu sipariş arşivleme
- Arşiv geçmişini görüntüleme

### 2.3 Gerçek Zamanlı Özellikler

SSE (`/api/events`) ile anlık event yayını:

- Yeni kullanıcı kaydı
- Menü güncellemesi
- Ayar güncellemesi
- Sipariş kaydetme/silme
- Sipariş arşivleme
- Sohbet mesajı ekleme/düzenleme/silme

---

## 3. Teknoloji Yığını

### Frontend

- React 19
- TypeScript
- Vite
- React Router DOM
- React Toastify
- Lucide React
- Canvas Confetti
- Tailwind CSS

### Backend

- Node.js + Express 5
- **TypeScript** — `tsx` ile doğrudan çalıştırılır, ayrı derleme adımı yoktur
- better-sqlite3
- JWT (`jsonwebtoken`)
- Password hashing (`bcryptjs`)

### Veri Katmanı

- SQLite (`data/database.db`)
- Sunucu açılışında son yedek 7 günden eskiyse otomatik backup alınır: `data/backup/database_YYYY-MM-DD.db`
- 45 günden eski yedekler silinir; en yeni yedek her zaman korunur (kurallar: `src/utils/backupRules.ts`)

---

## 4. Mimari ve Çalışma Akışı

```text
Browser (React)
  └─ REST API çağrıları (fetch) + SSE bağlantısı
       └─ Express API (src/server.ts)
            ├─ src/routes/         → HTTP yönlendirme
            ├─ src/middlewares/    → auth, requireRole, errorHandler, validate
            ├─ src/controllers/   → HTTP handler'lar (request/response)
            ├─ src/services/      → iş mantığı
            ├─ src/repositories/  → veritabanı sorgu katmanı
            ├─ src/realtime/      → SSE hub (publish/subscribe)
            ├─ src/utils/         → jwt, password, orderingRules
            └─ src/db/index.ts    → SQLite bağlantısı, migration, seed
```

**Kritik akışlar:**

- Sipariş kaydedildiğinde DB güncellenir → istatistik/score hesaplanır → `orderSaved` SSE event'i yayınlanır.
- Admin ayar değiştirince `settingsUpdated`, menü değiştirince `menuUpdated` event'i yayınlanır.
- Chat işlemlerinde ilgili chat event'leri anlık dağıtılır.

---

## 5. Kurulum ve Çalıştırma

### Gereksinimler

- Node.js (LTS önerilir, 18+)
- npm

### Kurulum

```bash
npm install
```

### Geliştirme Ortamında Çalıştırma

```bash
npm run dev
```

Bu komut aynı anda çalıştırır:

- Backend: `http://localhost:3001`
- Frontend: `http://localhost:3000`

### Tek Tek Çalıştırma

```bash
npm run server      # sadece backend (TypeScript, tsx ile)
npm run client      # sadece frontend (Vite)
```

### Production: pm2 ile canlı kullanım (önerilen)

Production'da `tsx`/Vite çalışmaz: arayüz `dist/`'e, sunucu düz JavaScript olarak `dist-server/`'a derlenir ve
`node` ile tek süreç olarak çalışır. API ve arayüz aynı porttan sunulur: `http://<sunucu-ip>:3001`.

İlk kurulum (sunucu bilgisayarda, proje klasöründe):

```bash
npm install -g pm2   # bir kez
npm ci               # bağımlılıklar (better-sqlite3 bu makineye göre derlenir)
npm run build        # dist/ (arayüz) + dist-server/ (sunucu)
npm run pm2:start    # ecosystem.config.cjs ile başlat
pm2 save             # süreç listesini kaydet
```

Bilgisayar açılınca otomatik başlasın:

- **Linux:** `pm2 startup` komutunun yazdırdığı satırı bir kez çalıştırın, sonra `pm2 save`.
- **Windows:** `npm install -g pm2-windows-startup` → `pm2-startup install` → `pm2 save`.

Güncelleme (`git pull` sonrası):

```bash
npm ci               # package.json değiştiyse
npm run deploy       # build + pm2 reload
```

Günlük kullanım:

| Komut | Ne yapar |
| --- | --- |
| `pm2 status` | Durum, bellek, yeniden başlama sayısı |
| `npm run pm2:logs` | Canlı log (dosyalar: `logs/out.log`, `logs/error.log`) |
| `npm run pm2:reload` | Yeniden başlat (veritabanı düzgün kapatılır) |
| `npm run pm2:stop` | Durdur |
| `npm run start:prod` | pm2 olmadan, aynı production sunucusunu elle çalıştır |

Notlar:

- **Tek örnek şart.** SQLite, SSE yayını ve Kafa Topu soketi süreç içi bellekte tutulur; `ecosystem.config.cjs`
  bilerek `fork` modunda tek örnek açar. `pm2 scale` / cluster kullanmayın.
- Sunucu çökerse pm2 3 sn sonra yeniden başlatır; 700 MB'ı aşarsa da yeniden başlatır.
- Port: `ecosystem.config.cjs` içindeki `PORT` (varsayılan 3001). Arayüz API adresini açıldığı sayfanın
  origin'inden (IP/host ve port) otomatik alır; port değiştirince frontend için ayrıca `.env.local` gerekmez.
- Veritabanını proje dışında tutmak için `ecosystem.config.cjs` içinde `FOODY_DATA_DIR` açın (önerilir:
  `git pull` repodaki `data/database.db` ile canlı veriyi ezemez). Mevcut `data/database.db`'yi oraya kopyalayın.

`npm run serve` aynı production sunucusunu pm2 olmadan (build + `start:prod`) tek komutla açar.

### Tek dosya: `foody-office.exe`

Sunucu bilgisayara Node.js kurmadan çalıştırmak için uygulama tek bir çalıştırılabilir dosyaya
paketlenebilir (Node'un yerleşik "Single Executable Application" özelliği):

```bash
npm run build:exe:win   # Windows x64 → release/win-x64/foody-office.exe (Linux'tan da üretilir)
npm run build:exe       # bu bilgisayarın sistemi için (ör. Linux → release/linux-x64/foody-office)
```

`release/<hedef>/` klasörünü olduğu gibi sunucu bilgisayara kopyalayın; dosyalar birlikte durmalı:

| Dosya | Ne |
| --- | --- |
| `foody-office.exe` | Node + sunucunun tamamı |
| `better_sqlite3.node` | SQLite'ın yerel bileşeni (exe'ye gömülemez) |
| `dist/` | derlenmiş arayüz |
| `data/` | veritabanı ve haftalık yedekler (projedeki `data/database.db` paketlemede buraya kopyalanır) |
| `ecosystem.config.cjs` | exe için pm2 ayarı (`interpreter: "none"`) |
| `OKUBENI.txt` | kurulum adımları |

Exe klasöründe `pm2 start ecosystem.config.cjs && pm2 save` ile pm2'ye verilir ya da çift tıklanıp/terminalden
doğrudan çalıştırılır. Exe'de arayüz her zaman sunulur (`--serve-client` gerekmez), proje kökü exe'nin klasörüdür.

Notlar:

- Windows için üretirken nodejs.org'dan bu makinedeki sürümle aynı `node.exe` (SHA256 doğrulanır) ve GitHub'dan
  better-sqlite3'ün hazır Windows bileşeni indirilir; `release/.cache/` altında saklanır. `postject` aracı `npx` ile gelir.
- Exe imzasızdır (gömme işlemi Node'un imzasını geçersiz kılar); Windows ilk açılışta SmartScreen uyarısı
  gösterebilir: "Ek bilgi" → "Yine de çalıştır".
- Güncelleme: `pm2 stop foody-office` → yeni `foody-office.exe`, `better_sqlite3.node` ve `dist/`'i üzerine kopyalayın
  (`data/`'ya dokunmayın) → `pm2 restart foody-office`.
- Veritabanı: her paketlemede projedeki `data/database.db`, `release/<hedef>/data/database.db`'ye kopyalanır (SQLite
  yedekleme API'siyle). Orada zaten bir veritabanı varsa önce `data/backup/build-oncesi_<tarih>.db` olarak saklanır;
  oradaki projedekinden yeniyse (canlıda yazılmış veri) ayrıca uyarı verilir. Exe çalışırken o veritabanı
  kullanımda olduğu için paketleme baştan durur. Canlı veritabanına dokunmadan yalnızca exe'yi güncellemek için:
  `npm run build:exe -- --keep-db`.
- Aynı bilgisayarda güncelleme: `pm2 stop foody-office` → `npm run build:exe` → `pm2 restart foody-office`.
  `release/<hedef>/` silinmez; exe, `better_sqlite3.node`, `dist/`, `OKUBENI.txt` ve veritabanı yenilenir,
  `logs/` ve düzenlediğiniz `ecosystem.config.cjs` korunur.

### Build

```bash
npm run build          # arayüz + sunucu
npm run build:client   # yalnızca arayüz (dist/)
npm run build:server   # yalnızca sunucu (dist-server/)
```

---

## 6. Konfigürasyon Notları

### API Base URL

Frontend API adresi `constants.ts` içinde `window.location.origin` üzerinden oluşturulur (`http(s)://<sayfanın-host'u>:<açılan-port>/api`). Böylece istemci sunucuya hangi IP/host ve porttan ulaştıysa API de onu kullanır; `.env.local` veya ayrıca `VITE_API_URL` ayarı gerekmez.

### Backend Konfigürasyonu

Tüm sabitler `src/config/env.ts` içinde tanımlıdır ve ortam değişkenleriyle override edilebilir:

```ts
export const PORT = parseInt(process.env.PORT ?? "3001", 10);
export const JWT_SECRET =
  process.env.JWT_SECRET ?? "ofis-yemek-secret-key-2026";

export const DATA_DIR = path.join(ROOT_DIR, "data");
export const DB_PATH = path.join(DATA_DIR, "database.db");
export const BACKUP_DIR = path.join(DATA_DIR, "backup");
```

### Backend TypeScript Konfigürasyonu

Backend, kök dizindeki `tsconfig.server.json` ile ayrı bir TypeScript konfigürasyonu kullanır. `tsx` sayesinde derleme adımı olmadan doğrudan çalıştırılır.

### Veri Dizini

- Ana DB: `data/database.db`
- Backup dizini: `data/backup/` — haftalık yedek, 45 gün saklanır

### Noel Teması

`constants.ts` içindeki `CHRISTMAS_THEME_ENABLED` değeri Noel temasını açar/kapatır. `false` yapıldığında Noel seçeneği renk seçicide görünmez ve uygulama eski haliyle açılır. Kullanıcının seçimi tarayıcıda `themePreset` anahtarında saklanır; kayıt yoksa Noel seçili gelir, kullanıcı başka bir renk seçince bu seçim korunur.

---

## 7. Varsayılan Admin Bilgisi

Sunucu ilk açılışta admin kullanıcı yoksa otomatik oluşturur.

| Alan          | Değer      |
| ------------- | ---------- |
| Kullanıcı adı | `Atakan`   |
| Şifre         | `titan321` |
| Rol           | `admin`    |

> **Uyarı:** Bu bilgi yalnızca geliştirme kolaylığı içindir. Production ortamında mutlaka değiştirilmelidir.

---

## 8. Proje Klasör Yapısı

```text
.
├── App.tsx
├── index.tsx / index.html / index.css
├── constants.ts
├── types.ts
├── vite.config.ts
├── tsconfig.json             ← Frontend TypeScript konfigürasyonu
├── tsconfig.server.json      ← Backend TypeScript konfigürasyonu
│
├── src/                      ← TypeScript backend kaynak kodu
│   ├── server.ts             ← Giriş noktası (port dinleme)
│   ├── app.ts                ← Express uygulama kurulumu, route bağlantıları
│   ├── config/
│   │   └── env.ts            ← PORT, JWT_SECRET, yol sabitleri
│   ├── db/
│   │   └── index.ts          ← SQLite bağlantısı, createTables, runMigrations, seedData
│   ├── middlewares/
│   │   ├── auth.ts           ← JWT doğrulama
│   │   ├── requireRole.ts    ← Rol tabanlı yetki kontrolü
│   │   ├── errorHandler.ts   ← Global hata yakalayıcı
│   │   └── validate.ts       ← İstek doğrulama yardımcısı
│   ├── repositories/         ← Veritabanı sorgu katmanı (ham SQL)
│   │   ├── user.repo.ts
│   │   ├── menu.repo.ts
│   │   ├── order.repo.ts
│   │   ├── settings.repo.ts
│   │   ├── chat.repo.ts
│   │   ├── history.repo.ts
│   │   └── restaurant.repo.ts
│   ├── services/             ← İş mantığı katmanı
│   │   ├── admin.service.ts
│   │   ├── auth.service.ts
│   │   ├── chat.service.ts
│   │   ├── order.service.ts
│   │   ├── settings.service.ts
│   │   └── restaurant.service.ts
│   ├── controllers/          ← HTTP handler'lar (req/res)
│   │   ├── admin.controller.ts
│   │   ├── auth.controller.ts
│   │   ├── chat.controller.ts
│   │   ├── events.controller.ts
│   │   ├── menu.controller.ts
│   │   ├── orders.controller.ts
│   │   ├── settings.controller.ts
│   │   └── restaurant.controller.ts
│   ├── routes/               ← Express router tanımları
│   │   ├── admin.routes.ts
│   │   ├── auth.routes.ts
│   │   ├── chat.routes.ts
│   │   ├── events.routes.ts
│   │   ├── menu.routes.ts
│   │   ├── orders.routes.ts
│   │   ├── settings.routes.ts
│   │   └── restaurant.routes.ts
│   ├── realtime/
│   │   └── sseHub.ts         ← SSE publish/subscribe merkezi
│   └── utils/
│       ├── jwt.ts            ← Token oluşturma ve doğrulama
│       ├── password.ts       ← bcrypt hash/compare
│       └── orderingRules.ts  ← Sipariş izni hesaplama
│
├── services/
│   └── orderService.ts       ← Frontend sipariş servisi
├── context/
│   ├── AuthContext.tsx
│   └── ThemeColorContext.tsx
├── pages/
│   ├── LoginPage.tsx
│   ├── RegisterPage.tsx
│   ├── OrderPage.tsx
│   ├── AdminPage.tsx
│   └── UserSettingsPage.tsx
├── components/
│   ├── OrderForm.tsx
│   ├── OrderList.tsx
│   ├── Summary.tsx
│   ├── CountdownTimer.tsx
│   ├── Leaderboard.tsx
│   ├── LiveChat.tsx
│   ├── FloatPayment.tsx
│   ├── ColorPicker.tsx
│   ├── TimeRangePicker.tsx
│   ├── PopConfirm.tsx
│   └── ui/FormElements.tsx
├── data/
│   ├── database.db
│   └── backup/
└── public/
    └── qr-code.jpeg
```

---

## 9. API Referansı (Tam Detay)

### 9.0 Genel Kurallar

- Base URL: `http://localhost:3001/api`
- Auth gerektiren endpoint'lerde header:

```http
Authorization: Bearer <TOKEN>
```

- Örnek token değişkeni:

```bash
export TOKEN="JWT_TOKEN_BURAYA"
```

- Ortak auth hataları:
  - `401 { "error": "Token gerekli" }`
  - `401 { "error": "Geçersiz token" }`
  - `403 { "error": "Admin yetkisi gerekli" }`

---

### 9.1 Auth Endpoints

#### `POST /api/auth/register`

- Auth: Yok / Rol: Public

```json
// Body
{ "username": "Ali Veli", "password": "1234" }

// Başarı 200
{ "message": "Kayıt başarılı! Admin onayı bekleniyor." }
```

Hatalar: `400` (eksik alan), `409` (kullanıcı adı çakışması), `500`

```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"Ali Veli","password":"1234"}'
```

---

#### `POST /api/auth/login`

- Auth: Yok / Rol: Public

```json
// Body
{ "username": "Ali Veli", "password": "1234" }

// Başarı 200
{
  "token": "JWT_TOKEN",
  "user": { "id": 2, "username": "Ali Veli", "role": "user", "approved": 1 }
}
```

Hatalar: `401` (kullanıcı bulunamadı / şifre hatalı), `403` (hesap onaysız)

```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"Ali Veli","password":"1234"}'
```

---

#### `GET /api/auth/me`

- Auth: Bearer Token

```json
// Başarı 200
{
  "id": 2,
  "username": "Ali Veli",
  "role": "user",
  "approved": 1,
  "score": 42.5
}
```

```bash
curl http://localhost:3001/api/auth/me \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `PUT /api/auth/profile`

- Auth: Bearer Token

```json
// Body — currentPassword zorunlu; newUsername ve newPassword opsiyonel
{
  "currentPassword": "1234",
  "newUsername": "Ali Veli 2",
  "newPassword": "5678"
}

// Başarı 200
{
  "message": "Profil güncellendi",
  "user": { "id": 2, "username": "Ali Veli 2", "role": "user" }
}
```

Hatalar: `400` (currentPassword eksik), `401` (şifre yanlış), `409` (kullanıcı adı çakışması)

```bash
curl -X PUT http://localhost:3001/api/auth/profile \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"currentPassword":"1234","newUsername":"Ali Veli 2","newPassword":"5678"}'
```

---

### 9.2 Admin — Kullanıcı Yönetimi

#### `GET /api/admin/pending-users`

- Auth: Bearer Token (Admin)
- Başarı (200): Onay bekleyen kullanıcı listesi

```bash
curl http://localhost:3001/api/admin/pending-users \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `GET /api/admin/users`

- Auth: Bearer Token (Admin)
- Başarı (200): Tüm kullanıcılar (id, username, role, approved, total_orders, total_spent, score)

```bash
curl http://localhost:3001/api/admin/users \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `POST /api/admin/approve-user/:id`

- Auth: Bearer Token (Admin)
- Başarı (200): `{ "message": "Kullanıcı onaylandı" }`
- Hatalar: `404`

```bash
curl -X POST http://localhost:3001/api/admin/approve-user/7 \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `PUT /api/admin/user/:id`

- Auth: Bearer Token (Admin)
- Alanlar opsiyonel; yalnızca gönderilenleri günceller

```json
// Body (opsiyonel alanlar)
{ "username": "Yeni Kullanıcı Adı", "approved": false }

// Başarı 200
{ "message": "Kullanıcı güncellendi" }
```

Hatalar: `404` (kullanıcı bulunamadı), `409` (kullanıcı adı başkası tarafından kullanılıyor)

```bash
curl -X PUT http://localhost:3001/api/admin/user/7 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"username":"Yeni Ad","approved":true}'
```

---

#### `DELETE /api/admin/user/:id`

- Auth: Bearer Token (Admin)
- Başarı (200): `{ "message": "Kullanıcı silindi" }`
- Hatalar: `400` (admin silinemez), `404`

```bash
curl -X DELETE http://localhost:3001/api/admin/user/7 \
  -H "Authorization: Bearer $TOKEN"
```

---

### 9.3 Menu Endpoints

#### `GET /api/menu`

- Auth: Yok
- Başarı (200): Aktif menü öğeleri (id, name, price, restaurant_id)

```bash
curl http://localhost:3001/api/menu
```

---

#### `GET /api/admin/menu`

- Auth: Bearer Token (Admin)
- Başarı (200): Tüm menü öğeleri — aktif ve pasif dahil, restaurant_id ile birlikte

```bash
curl http://localhost:3001/api/admin/menu \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `POST /api/admin/menu`

- Auth: Bearer Token (Admin)

```json
// Body
{ "name": "Soda", "price": 25 }

// Başarı 200
{ "id": 8, "name": "Soda", "price": 25, "active": true, "restaurant_id": null }
```

Hatalar: `400` (isim/fiyat eksik)

```bash
curl -X POST http://localhost:3001/api/admin/menu \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Soda","price":25}'
```

---

#### `PUT /api/admin/menu/:id`

- Auth: Bearer Token (Admin)

```json
// Body (alanlar opsiyonel)
{ "name": "Soda Light", "price": 30, "active": true }
```

Hatalar: `404`

```bash
curl -X PUT http://localhost:3001/api/admin/menu/8 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Soda Light","price":30,"active":true}'
```

---

#### `PUT /api/admin/menu/:id/assign-restaurant`

- Auth: Bearer Token (Admin)

```json
// Body
{ "restaurantId": 2 }
// restaurantId null gönderilirse restoran ataması kaldırılır

// Başarı 200
{ "message": "Restoran atandı" }
```

Hatalar: `404` (menü öğesi veya restoran bulunamadı)

```bash
curl -X PUT http://localhost:3001/api/admin/menu/8/assign-restaurant \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"restaurantId":2}'
```

---

#### `DELETE /api/admin/menu/:id`

- Auth: Bearer Token (Admin)
- Başarı (200): `{ "message": "Menü öğesi silindi" }`

```bash
curl -X DELETE http://localhost:3001/api/admin/menu/8 \
  -H "Authorization: Bearer $TOKEN"
```

---

### 9.4 Restaurant Endpoints

Tüm restoran endpoint'leri admin yetkisi gerektirir.

Route prefix: `/api/restaurants`

#### `GET /api/restaurants`

- Başarı (200): Tüm restoranlar (id, name, is_active, created_at)

```bash
curl http://localhost:3001/api/restaurants \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `POST /api/restaurants`

```json
// Body
{ "name": "Dönerci Ahmet" }
```

```bash
curl -X POST http://localhost:3001/api/restaurants \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Dönerci Ahmet"}'
```

---

#### `PUT /api/restaurants/:id`

```json
// Body
{ "name": "Dönerci Ahmet 2" }
```

```bash
curl -X PUT http://localhost:3001/api/restaurants/2 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Dönerci Ahmet 2"}'
```

---

#### `POST /api/restaurants/:id/activate`

- Başarı (200): `{ "message": "Restoran aktif edildi" }`
- Not: Bu işlem diğer tüm restoranları otomatik olarak pasife çeker.

```bash
curl -X POST http://localhost:3001/api/restaurants/2/activate \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `DELETE /api/restaurants/:id`

- Başarı (200): `{ "message": "Restoran silindi" }`
- Hatalar: `400` (aktif restoran silinemez)

```bash
curl -X DELETE http://localhost:3001/api/restaurants/2 \
  -H "Authorization: Bearer $TOKEN"
```

---

### 9.5 Settings Endpoints

#### `GET /api/ordering-status`

- Auth: Yok

```json
// Sipariş kapalı
{ "allowed": false, "reason": "Sipariş saati 10:55'da sona erdi" }

// lastWeekday modu, uygun olmayan gün
{
  "allowed": false,
  "reason": "Bugün sipariş günü değil",
  "nextOrderDate": "2026-03-31T00:00:00.000Z"
}
```

```bash
curl http://localhost:3001/api/ordering-status
```

---

#### `GET /api/settings`

- Auth: Yok

```json
{
  "orderStartTime": "09:00",
  "orderEndTime": "10:55",
  "isOrderingEnabled": true,
  "orderDayMode": "lastWeekday"
}
```

```bash
curl http://localhost:3001/api/settings
```

---

#### `PUT /api/admin/settings`

- Auth: Bearer Token (Admin)

```json
// Body (alanlar opsiyonel)
{
  "orderStartTime": "09:00",
  "orderEndTime": "11:30",
  "isOrderingEnabled": true,
  "orderDayMode": "lastWeekday"
}
```

`orderDayMode` değerleri: `"always"` veya `"lastWeekday"`

```bash
curl -X PUT http://localhost:3001/api/admin/settings \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"orderStartTime":"09:00","orderEndTime":"11:30","isOrderingEnabled":true,"orderDayMode":"lastWeekday"}'
```

---

### 9.6 SSE Endpoint

#### `GET /api/events`

- Auth: Bearer Token (header veya query param)

```bash
# query param ile:
curl -N "http://localhost:3001/api/events?token=$TOKEN"

# header ile:
curl -N http://localhost:3001/api/events \
  -H "Authorization: Bearer $TOKEN"
```

İlk event (`init`):

```text
data: {"type":"init","orders":[...],"menu":[...],"settings":{...},"orderStatus":{...}}
```

---

### 9.7 Orders Endpoints

#### `GET /api/orders`

- Auth: Bearer Token

```bash
curl http://localhost:3001/api/orders \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `POST /api/orders`

- Auth: Bearer Token

```json
// Body
{
  "choices": [
    { "item": "Tavuk Döner", "quantity": 1 },
    { "item": "Ayran", "quantity": 2 }
  ]
}
// Başarı 200 — güncel sipariş listesi (array)
```

İş Kuralları:

- Mevcut sipariş varsa güncellenir, yoksa yeni kayıt açılır.
- `total_orders`, `total_spent`, `score` güncellenir.
- Admin değilse saat/gün kısıtları uygulanır.

```bash
curl -X POST http://localhost:3001/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"choices":[{"item":"Tavuk Döner","quantity":1},{"item":"Ayran","quantity":2}]}'
```

---

#### `DELETE /api/orders/:identifier`

- Auth: Bearer Token
- `identifier`: sayıysa `userId`, değilse `username` olarak çözümlenir.

İş Kuralları:

- Kullanıcı yalnızca kendi siparişini silebilir.
- Admin tüm siparişleri silebilir.
- Silme işlemi `total_orders`, `total_spent`, `score` değerlerini geri alır.

```bash
# username ile:
curl -X DELETE "http://localhost:3001/api/orders/Ali%20Veli" \
  -H "Authorization: Bearer $TOKEN"

# userId ile:
curl -X DELETE http://localhost:3001/api/orders/2 \
  -H "Authorization: Bearer $TOKEN"
```

---

### 9.8 Leaderboard Endpoint

#### `GET /api/leaderboard`

- Auth: Bearer Token
- Sadece `approved = 1` ve `total_orders > 0` kullanıcılar döner. Limit: 10.

```bash
curl http://localhost:3001/api/leaderboard \
  -H "Authorization: Bearer $TOKEN"
```

---

### 9.9 Archive / History Endpoints

#### `POST /api/admin/archive-orders`

- Auth: Bearer Token (Admin)
- Başarı (200): `{ "message": "Siparişler arşivlendi" }` veya `{ "message": "Arşivlenecek sipariş yok" }`
- Not: Arşivleme sonrası aktif `orders` tablosu temizlenir; `order_history`'ye toplu kayıt atılır.

```bash
curl -X POST http://localhost:3001/api/admin/archive-orders \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `GET /api/admin/order-history`

- Auth: Bearer Token (Admin)
- Başarı (200): Arşiv kayıtları (id, date, orders JSON, total_amount, total_items)

```bash
curl http://localhost:3001/api/admin/order-history \
  -H "Authorization: Bearer $TOKEN"
```

---

### 9.10 Chat Endpoints

#### `GET /api/chat?limit=50`

- Auth: Bearer Token
- Query: `limit` (opsiyonel, default 50)

```bash
curl "http://localhost:3001/api/chat?limit=50" \
  -H "Authorization: Bearer $TOKEN"
```

---

#### `POST /api/chat`

- Auth: Bearer Token
- Body: `{ "message": "Merhaba ekip" }`
- Hatalar: `400` (500 karakterden uzun)

```bash
curl -X POST http://localhost:3001/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"Merhaba ekip"}'
```

---

#### `PUT /api/chat/:id`

- Auth: Bearer Token
- Body: `{ "message": "Güncellenmiş mesaj" }`

İş Kuralları:

- Normal kullanıcı: kendi mesajını gönderimden sonra 1 dakika içinde düzenleyebilir.
- Admin: zaman sınırı yoktur.

```bash
curl -X PUT http://localhost:3001/api/chat/11 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"Güncellenmiş mesaj"}'
```

---

#### `DELETE /api/chat/:id`

- Auth: Bearer Token (Admin)
- Başarı (200): `{ "message": "Mesaj silindi", "chatMessageId": 11 }`

```bash
curl -X DELETE http://localhost:3001/api/chat/11 \
  -H "Authorization: Bearer $TOKEN"
```

---

## 10. SSE Event Contract

`GET /api/events` stream'inden gelen event tipleri:

| Event Type           | Tetikleyici                 | Payload Özeti                             |
| -------------------- | --------------------------- | ----------------------------------------- |
| `init`               | SSE bağlantısı açılınca     | `{ orders, menu, settings, orderStatus }` |
| `newUserRegistered`  | Yeni kullanıcı kaydı        | `{ username }`                            |
| `menuUpdated`        | Admin menü ekle/düzenle/sil | `{ menu: [...] }`                         |
| `settingsUpdated`    | Admin ayar güncelleme       | `{ settings, orderStatus }`               |
| `orderSaved`         | Sipariş create/update       | `{ orders: [...], savedBy }`              |
| `orderDeleted`       | Sipariş silme               | `{ orders: [...] }`                       |
| `ordersArchived`     | Sipariş arşivleme           | `{ orders: [] }`                          |
| `chatMessage`        | Yeni chat mesajı            | `{ chatMessage }`                         |
| `chatMessageEdited`  | Chat mesajı düzenleme       | `{ chatMessage }`                         |
| `chatMessageDeleted` | Chat mesajı silme           | `{ chatMessageId, deletedBy }`            |

SSE yönetim merkezi: `src/realtime/sseHub.ts` — `publish(type, data)` fonksiyonu tüm bağlı istemcilere event gönderir.

---

## 11. Veritabanı Şeması

### `users`

| Alan           | Tip         | Açıklama              |
| -------------- | ----------- | --------------------- |
| `id`           | INTEGER PK  | Kullanıcı ID          |
| `username`     | TEXT UNIQUE | Kullanıcı adı         |
| `password`     | TEXT        | Hashlenmiş şifre      |
| `role`         | TEXT        | `admin` / `user`      |
| `approved`     | INTEGER     | Onay durumu (0/1)     |
| `total_orders` | INTEGER     | Toplam sipariş sayısı |
| `total_spent`  | REAL        | Toplam harcama        |
| `score`        | REAL        | Liderlik puanı        |
| `created_at`   | TEXT        | Oluşturulma tarihi    |

### `menu`

| Alan            | Tip        | Açıklama                          |
| --------------- | ---------- | --------------------------------- |
| `id`            | INTEGER PK | Menü ID                           |
| `name`          | TEXT       | Ürün adı                          |
| `price`         | REAL       | Ürün fiyatı                       |
| `active`        | INTEGER    | Aktiflik (0/1)                    |
| `restaurant_id` | INTEGER FK | Bağlı restoran ID (NULL olabilir) |

### `restaurants`

| Alan         | Tip        | Açıklama           |
| ------------ | ---------- | ------------------ |
| `id`         | INTEGER PK | Restoran ID        |
| `name`       | TEXT       | Restoran adı       |
| `is_active`  | INTEGER    | Aktif mi? (0/1)    |
| `created_at` | TEXT       | Oluşturulma tarihi |

> Bir anda yalnızca bir restoran `is_active = 1` olabilir.

### `orders`

| Alan          | Tip        | Açıklama                                 |
| ------------- | ---------- | ---------------------------------------- |
| `id`          | INTEGER PK | Sipariş satırı ID                        |
| `user_id`     | INTEGER FK | Kullanıcı ID                             |
| `username`    | TEXT       | Kullanıcı adı (snapshot)                 |
| `choices`     | TEXT       | JSON string: `[{item, quantity, price}]` |
| `total_price` | REAL       | Sipariş toplamı                          |
| `created_at`  | TEXT       | Oluşturulma zamanı                       |
| `updated_at`  | TEXT       | Güncellenme zamanı                       |

### `order_history`

| Alan           | Tip        | Açıklama                        |
| -------------- | ---------- | ------------------------------- |
| `id`           | INTEGER PK | Arşiv ID                        |
| `date`         | TEXT       | Arşiv zamanı                    |
| `orders`       | TEXT       | Arşivlenmiş siparişlerin JSON'u |
| `total_amount` | REAL       | Arşiv toplam tutarı             |
| `total_items`  | INTEGER    | Toplam ürün adedi               |

### `settings`

| Alan                  | Tip            | Açıklama                    |
| --------------------- | -------------- | --------------------------- |
| `id`                  | INTEGER PK (1) | Tek satır ayar kaydı        |
| `order_start_time`    | TEXT           | Başlangıç saati             |
| `order_end_time`      | TEXT           | Bitiş saati                 |
| `is_ordering_enabled` | INTEGER        | Sipariş sistemi açık/kapalı |
| `order_day_mode`      | TEXT           | `always` / `lastWeekday`    |

### `chat_messages`

| Alan         | Tip        | Açıklama               |
| ------------ | ---------- | ---------------------- |
| `id`         | INTEGER PK | Mesaj ID               |
| `user_id`    | INTEGER FK | Mesaj sahibi           |
| `username`   | TEXT       | Kullanıcı adı          |
| `message`    | TEXT       | Mesaj metni            |
| `created_at` | TEXT       | Mesaj zamanı           |
| `is_edited`  | INTEGER    | Düzenleme flag'i (0/1) |

### Migration Notları

`src/db/index.ts` içindeki `runMigrations()` fonksiyonu mevcut DB'ye geriye dönük uyumlu değişiklikler uygular:

- `chat_messages.is_edited` — yoksa eklenir
- `users.score` — yoksa eklenir, mevcut kullanıcılarda yeniden hesaplanır
- `menu.restaurant_id` — yoksa eklenir; mevcut öğeler otomatik olarak "Varsayılan Restoran"a atanır

---

## 12. İş Kuralları ve Puanlama

### 12.1 Sipariş İzin Kuralı

`src/utils/orderingRules.ts` içindeki `isOrderingAllowed()`:

1. `isOrderingEnabled = false` → sipariş alınmaz.
2. `orderDayMode = lastWeekday` → sadece ayın son iş günü açıktır.
3. Saat aralığı dışı → sipariş alınmaz.
4. Admin → saat/gün kısıtına tabi değildir.

### 12.2 Sipariş Kaydetme Kuralı

- `choices` boşsa veya geçersizse `400`.
- Mevcut sipariş varsa güncellenir, yoksa yeni kayıt açılır.

### 12.3 Sipariş Silme Kuralı

- Kullanıcı yalnızca kendi siparişini silebilir.
- Admin tüm siparişleri silebilir.
- Silme işlemi `total_orders`, `total_spent`, `score` değerlerini geri alır.

### 12.4 Sohbet Kuralı

- Mesaj max 500 karakter.
- Normal kullanıcı: kendi mesajını 1 dakika içinde düzenleyebilir.
- Admin: düzenlemede zaman sınırı yok.
- Silme: yalnızca admin.

### 12.5 Kullanıcı Düzenleme Kuralı

- Admin herhangi bir kullanıcının adını (maks 25 boşluksuz karakter) ve onay durumunu değiştirebilir.
- Kullanıcı adı başka hesapla çakışırsa `409` döner.
- Admin hesabı silinemez.

### 12.6 Restoran Kuralı

- Bir anda tek bir restoran aktif olabilir; aktif edilince diğerleri pasife çekilir.
- Aktif restoran silinemez; önce başka bir restoranı aktif etmek gerekir.
- Menü öğeleri restorana atanabilir veya atamasız (`NULL`) bırakılabilir.

### 12.7 Puanlama Formülü

```text
score = (total_orders × 15) + (total_spent / 10)
```

Leaderboard sıralaması:

1. `score DESC`
2. `total_orders DESC`

---

## 13. Operasyon Rehberi

### 13.1 Gün Başlangıcı

1. `npm run dev` ile sistemi başlat.
2. Sunucu startup sırasında DB otomatik yedeklenir (haftada bir; 45 günden eskiler silinir).
3. Admin panelinden menü, restoran ve saat ayarlarını kontrol et.

### 13.2 Sipariş Günü Akışı

1. Admin paneli → Ayarlar → saat aralığı ve `orderDayMode` ayarla.
2. Kullanıcılar siparişlerini girer.
3. Gün sonunda Admin paneli → "Siparişleri Arşivle" ile arşivle.

### 13.3 Menü ve Restoran Güncelleme

1. Admin paneli → Menü & Restoranlar sekmesine git.
2. Önce restoranı oluştur ve aktif et.
3. Menü öğelerini ekle/düzenle, ilgili restorana ata.

---

## 14. Sorun Giderme

| Belirti                | Olası Neden       | Çözüm                                        |
| ---------------------- | ----------------- | -------------------------------------------- |
| Backend başlamıyor     | `tsx` yüklü değil | `npm install` çalıştır                       |
| `401 Token gerekli`    | Header eksik      | `Authorization: Bearer <TOKEN>` ekle         |
| Sipariş kaydedilemiyor | Saat/gün kısıtı   | Admin ile giriş yap veya ayarları güncelle   |
| DB bozuldu             | Hatalı işlem      | `data/backup/` altındaki son yedeği kullan   |
| SSE bağlantısı kopuyor | Network timeout   | Frontend otomatik yeniden bağlanır           |
| Restoran silinemiyor   | Aktif restoran    | Önce başka bir restoranı aktif et, sonra sil |
| Kullanıcı giremiyor    | Onay bekliyor     | Admin panelinden onaylı olarak işaretle      |

---

## 15. Güvenlik ve Production Notları

- **JWT_SECRET**: `process.env.JWT_SECRET` ortam değişkeniyle override edilmeli; varsayılan değer production'da kullanılmamalı.
- **Varsayılan admin şifresi** (`titan321`): production ortamında mutlaka değiştirilmeli.
- **CORS**: `src/app.ts` içinde yapılandırılır; production'da `origin` kısıtlanmalı.
- **HTTPS**: Production'da nginx veya Caddy gibi bir reverse proxy ile TLS sonlandırma önerilir.
- **DB Backup**: Haftalık alınır, 45 gün saklanır. Süreler `src/utils/backupRules.ts` içindeki `BACKUP_INTERVAL_DAYS` / `BACKUP_RETENTION_DAYS` ile değiştirilebilir.
- **Rate Limiting**: Henüz eklenmemiş; `express-rate-limit` paketi ile eklenebilir.

---

## 16. Lisans / Notlar

Bu proje, ETE ekibinin iç kullanımı için geliştirilmiştir. Harici dağıtım veya ticari kullanım için izin alınmalıdır.
