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
17. [Halı Saha — Online Takım Futbolu](#17-hali-saha--online-takim-futbolu)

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

Socket.IO ile çok oyunculu oyunlar (ayrıntı: [Halı Saha](#17-hali-saha--online-takim-futbolu)):

- **Kafa Topu**: 1v1 çevrimiçi kafa topu
- **Halı Saha**: yukarıdan bakışlı 1v1'den 5v5'e takım futbolu; Klasik ve ⚡ Özel Güçler modu, 7 saha
  teması, kostümler, maç içi ifadeler; lobi, davet ve davet linki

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

Bu komut aynı anda çalıştırır (`npm start` de aynı komuttur):

- Backend: `http://localhost:3001`
- Frontend: `http://localhost:3000` ← tarayıcıda bunu açın

Vite geliştirme sunucusu `/api` ve `/socket.io` isteklerini (WebSocket dahil) backend'e aktarır
(`vite.config.ts` → `server.proxy`). Böylece 3000 portundan açılan arayüzde API, SSE, Kafa Topu ve Halı Saha
çalışır. Backend'i başka portta açtıysanız aynı `PORT` değeriyle başlatın: `PORT=4000 npm run dev`.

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

- **Tek örnek şart.** SQLite, SSE yayını, Kafa Topu ve Halı Saha soketleri süreç içi bellekte tutulur; `ecosystem.config.cjs`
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

---

## 17. Halı Saha — Online Takım Futbolu

Haxball tarzı, yukarıdan bakışlı, tarayıcıda oynanan çok oyunculu futbol. Meydan okuma penceresinde
(**Arkadaşına meydan oku → Çevrimiçi kapışmalar**) Kafa Topu'nun yanında yer alır. Bir oyuncu lobi kurar,
arkadaşlarını davet eder ya da lobi kodunu / davet linkini paylaşır. Takımlarda **1–5 oyuncu** olabilir ve iki takım
arasındaki fark en fazla 1'dir: 1v1, 2v1, 2v2, 3v2, 3v3 … 5v4, 5v5 (2–10 oyuncu). Fazladan katılanlar izleyici olur
(lobi en fazla 14 kişi). İki mod vardır: **Klasik** ve **⚡ Özel Güçler**.

### 17.1 Nasıl oynanır

| Tuş | İş |
| --- | --- |
| `W A S D` / ok tuşları | Hareket |
| `Space` / `X` (basılı tut) | Şut: oyuncunun etrafında parlayan halka belirir, top temas ederse sert vurulur. Basılıyken oyuncu yavaşlar |
| `Enter` | Maç içi sohbet (yazarken karakter durur; `Enter` gönderir, `Esc` vazgeçer) |
| `Esc` | Menü: ses ayarları, kontroller, tam ekran, maçtan ayrıl; host için **duraklat** |
| `1` … `9`, `0` | İfade at (sağ alttaki çubuğa tıklamak da olur): oyuncunun üstünde ~1,7 sn görünür |
| Gamepad | Sol analog çubuk hareket, `A` / `X` / `RT` şut, `Start` menü |

- **Lobi:** Kırmızı – İzleyiciler – Mavi sütunları. Kendi isminize tıklayarak ya da kartınızı sürükleyerek takım
  değiştirirsiniz. Host (👑) oyuncuları sürükleyerek veya `⋮` menüsünden takımlara atar, lobiden atar; **mod**
  (Klasik / ⚡ Özel Güçler), süre (3/5/10 dk), gol limiti (3/5/10/∞), saha boyutunu (küçük/orta/büyük) ve
  **saha temasını** seçer (7+ oyuncuda büyük saha önerilir). **Maçı Başlat** yalnızca hostta görünür ve takımlar geçerliyken (her takımda
  1–5 kişi, fark en fazla 1) herkes **Hazırım** dediğinde açılır. Diziliş oyuncu sayısına göre otomatik kurulur.
- **Host ayrılırsa** hostluk, katılım sırasına göre sıradaki bağlı üyeye geçer; host 8 sn'den uzun kopuk kalırsa da devredilir.
- **Kopma:** Bağlantısı kopan oyuncu 60 sn içinde döndüğünde aynı takımda maça devam eder (istemci kendiliğinden
  yeniden bağlanır; sayfa yenilendiyse Halı Saha açılınca kaldığı lobiye/maça döner; sekme kapandıysa meydan
  okuma penceresinde **Halı Saha lobine geri dön** düğmesi çıkar).
  Maç sırasında bir takım tamamen boşalırsa maç hükmen biter.
- **Gol** yalnızca top çizgiyi tamamen geçince sayılır. Gol yiyen takım başlama vuruşunu yapar; rakip, top
  oynanana kadar orta yuvarlağa giremez. Süre berabere biterse **altın gol** (en fazla 2 dk) oynanır.
- Maç sonunda istatistikler (gol, asist, şut, topla oynama, maçın oyuncusu; Özel Güçler'de toplanan balon ⚡)
  gösterilir; herkes aynı lobiye döner.

#### ⚡ Özel Güçler modu

Maç sırasında sahada birkaç saniyede bir (aynı anda en fazla 2) **güç balonu** belirir. Her balon **rastgele bir
güç** taşır ve üstünde o gücün simgesi görünür (art arda aynı güç gelmez). Balon **15 sn** boyunca yerinde kalır;
çevresindeki halka kalan süreyi gösterir, son 4 saniyede yanıp söner, süre dolunca söner. Balona **ilk dokunan**
oyuncu o gücü belirli bir süre kazanır; gücü açıkken başka balon alınırsa eskisi biter, yenisi başlar. Ekranın
üstünde gücün adı, ne yaptığı ve kalan süre çubuğu görünür; gol olunca bütün güçler ve balonlar sıfırlanır.
Klasik modda balon çıkmaz.

| Balon | Güç | Süre | Etki |
| --- | --- | --- | --- |
| 🚀 | Turbo | 5 sn | %60 daha hızlı ivmelenir, arkasında alev izi |
| 🧲 | Top Mıknatısı | 6 sn | Yakındaki topu kendine çeker |
| 🦏 | Dev Gövde | 6 sn | Daha büyük ve neredeyse itilemez |
| 💣 | Füze Şut | 7 sn | Şutlar 1,8 kat sert ("FÜZE!") |
| ❄️ | Buz Dalgası | anında | Yakındaki rakipler 3 sn donar: yavaşlar ve şut atamaz |
| 👻 | Hayalet | 5 sn | Oyuncuların içinden geçer (topla çarpışır) |

Topun hızı her durumda sınırlıdır, bu yüzden güçlü şutlar da direk/file çarpışmalarını atlamaz.

#### Saha temaları

Host lobideki **Saha teması** önizlemelerinden birini seçer; maç o sahada oynanır ve herkes aynı sahayı görür
(yalnızca görünüş, fizik aynı):

| Tema | Görünüş |
| --- | --- |
| 🌱 Klasik Çim | Biçilmiş yeşil çim, gündüz maçı |
| 🌙 Gece Maçı | Koyu çim, projektör ışık havuzları, parlayan çizgiler, havada ışık zerreleri |
| ❄️ Karlı Saha | Kar kaplı zemin, turuncu çizgiler, kar yağışı |
| 🏖️ Plaj | Kum saha, ip çizgiler, ayak izleri ve deniz kabukları; tribün yerine dalgalı deniz |
| 🏚️ Mahalle Toprağı | Tozlu toprak, çakıllar, su birikintisi, lastik izi, uçuşan toz; mahalle reklam panoları |
| 🕹️ Neon Arena | Karanlık ızgara zemin, neon çizgiler, neon panolar |
| 🍂 Sonbahar | Sararmış çim, yere düşmüş ve uçuşan yapraklar |

Yeni tema eklemek için: `src/realtime/halisaha/config.ts` → `LOBBY.pitchThemes` ve `PITCH_THEMES`'e kimliğini,
`components/games/halisaha/match/themes.ts` → `PITCH_PALETTES`'e renk paletini ekleyin.

#### Kostümler (Dolap)

Ana menüdeki **Kostüm dolabı** düğmesi ya da lobideki **Dolap** ile seçilir. Üç bölüm birlikte giyilebilir:

- **🦸 Süper kahraman (15):** pelerin, göğüs amblemi, maske/kask ve başlık süsü. Pelerin sahada koşarken
  hareket yönünün tersine dalgalanır, dururken aşağı sarkar. Maske ve kask diskin tamamını örtmez; dışta takım
  rengi halka kalır. Kahramanlar: Kaptan Halı Saha 🛡️, Şimşek Kız ⚡, Gece Kartalı 🦅, Alev Adam 🔥, Buz Kraliçesi ❄️,
  Demir Yumruk 🤖, Atom Kedi 🐈‍⬛, Süper Dönerci 🥙, Yıldız Tozu 🌟, Mega Karınca 🐜, Kalp Hırsızı 💘,
  Uzay Kaptanı 🚀, Gölge 🥷, Rüzgâr Gülü 🌪️, Kızgın Boğa 🐂. Yeni kahraman için `cosmetics.ts` → `SUITS`'e
  renkleri, amblemi, maskeyi ve süsü veren bir satır eklemek yeterli.
- **Şapka (21):** taç, kep, kovboy, parti külahı, Noel Baba, Viking, afro, aşçı, melek halesi, sihirbaz, korsan
  şapkası, ponponlu bere, fes, inşaat kaskı, tavşan kulakları, kedi kulakları, unicorn boynuzu, çiçek tacı,
  pervaneli şapka, silindir, ninja bandı.
- **Yüz – ifadeler (12):** gülen, kahkaha, kızgın, şaşkın, göz kırpan, dil çıkaran, âşık, yıldız gözlü, uykulu,
  ağlayan, şeytani sırıtış, şaşı. "Sade" seçilirse diskte baş harfler görünür.
- **Yüz – aksesuarlar (12):** güneş gözlüğü, bıyık, palyaço burnu, korsan bandı, kahraman maskesi, inek gözlüğü,
  kalp gözlük, monokl, gür sakal, cerrah maskesi, vampir dişleri, 3D gözlük.

Seçim anında kaydedilir (`halisaha_profiles` tablosu, kullanıcı başına; `suit` kolonu eski kurulumlara
otomatik eklenir), lobide herkesin kartında ve sahada görünür. Maç sürerken yapılan değişiklik bir sonraki maçta geçerli olur. Kostümler yalnızca görünüştür.

#### Maç içi ifadeler

`1`…`0` tuşları (ya da sağ alttaki çubuk) oyuncunun üstünde kısa bir ifade balonu çıkarır: 😂 HAHAHA, 😜 Yakala beni!,
🤡 Palyaço!, 😴 Zzz… uyandır, 🐢 Kaplumbağa!, 🔥 Alev alev!, 😤 Sinir oldum, 🙈 Görmedim…, 😎 Çok kolay, 👋 Bay bay!
**Spam koruması** sunucuda uygulanır: iki ifade arasında en az 1,2 sn, 8 sn içinde en fazla 3 ifade; izleyiciler
ifade atamaz. Bekleme süresince çubuk soluklaşır ve dolan bir çizgi gösterir.

### 17.2 Yerelde çalıştırma (adım adım)

1. Bağımlılıkları kurun ve başlatın:

   ```bash
   npm install && npm start
   ```

2. Tarayıcıda `http://localhost:3000` açın, giriş yapın (kullanıcı admin tarafından onaylı ve ad-soyadı dolu olmalı).
3. **Arkadaşına meydan oku → Halı Saha** kartını seçin. İsterseniz davet edilecek kişileri işaretleyin
   (en fazla 13) ve **Lobi kur ve davet et**'e basın; ya da **Halı Saha'yı aç → Lobi Kur**.
4. Davet edilenlerin ekranında davet kartı otomatik açılır (**Kabul et / Reddet**, 2 dk geçerli). Lobideki
   **Davet et → Davet linkini kopyala** ile `https://<adres>/?halisaha=KOD` linkini de paylaşabilirsiniz; link
   giriş ekranından geçse bile lobiye götürür.

Production benzeri tek süreç (derlenmiş arayüzü backend sunar, tek port):

```bash
npm run build
npm run start:prod      # http://localhost:3001
```

### 17.3 Aynı ağda (LAN) oynama

1. Oyunu barındıracak bilgisayarda sunucuyu başlatın (`npm start` ya da `npm run build && npm run start:prod`).
   Sunucu açılışta ağ adresini yazar: `📡 Ağ: http://192.168.x.x:3001`.
2. Diğer oyuncular tarayıcıda bu adresi açar. Geliştirme modunda (`npm start`) aynı IP'nin **3000** portunu,
   production modunda **3001** portunu kullanın.
3. Bağlanılamıyorsa barındıran bilgisayarın güvenlik duvarında ilgili portun (3000/3001) gelen bağlantılara açık
   olduğundan emin olun. Bütün oyuncular aynı sunucuya bağlanır; fizik sunucuda hesaplanır, herkes aynı maçı görür.

### 17.4 Tek bilgisayarda çok oyunculu test

Oturum `localStorage`'da origin başına tutulur ve **bir kullanıcı = bir oyuncu**dur (aynı hesap ikinci sekmede
açılırsa eski sekme "Başka sekmede açıldı" ekranına düşer). Aynı bilgisayarda birden çok oyuncu denemek için her
oyuncuyu **farklı origin** veya ayrı tarayıcı profilinde, **farklı kullanıcıyla** açın:

- `http://localhost:3000`, `http://127.0.0.1:3000`, `http://<LAN-IP>:3000`
- Chrome'da `*.localhost` alt alan adları da ayrı origin'dir: `http://ali.localhost:3000`, `http://ece.localhost:3000`
- Ya da gizli pencere / ayrı tarayıcı profili

Önerilen senaryolar: lobi kurma; davetle ve davet linkiyle katılma; takım değiştirme (tıklama ve sürükleme);
hazır/başlat; 1v1, 2v1, 2v2 ve 3v3+ maç; Özel Güçler modunda balon toplama; Dolap'tan kostüm seçme; farklı saha
temalarıyla maç başlatma;
`1`…`0` ile ifade atma (hızlı art arda basınca reddedilir); sekmeyi kapatıp **Halı Saha lobine geri dön** ile dönme; host'un ayrılması
(hostluk devri); lobiden atma.

Otomatik testler (fizik/maç/lobi/güç/ifade birim testleri + gerçek Socket.IO sunucusuyla 1v1/2v1/2v2/5v5, davet,
link, takım, geri bağlanma, host devri, atma, mod, kostüm kaydı ve ifade spam koruması senaryoları):

```bash
npm run test:halisaha
```

### 17.5 İnternete açma: Render / Railway / Fly.io

Ortak kurallar:

- **Tek örnek (instance)** çalıştırın: lobiler, maçlar ve SQLite süreç içindedir; yatay ölçekleme yapmayın.
- **WebSocket** desteği gerekir: üç platform da varsayılan olarak destekler (Socket.IO `/socket.io` yolunu kullanır).
- **Kalıcı disk** bağlayın ve `FOODY_DATA_DIR`'i oraya yöneltin; yoksa her yeniden dağıtımda veritabanı sıfırlanır.
- `JWT_SECRET`'i mutlaka güçlü bir değerle verin. `PORT`'u platform verir; sunucu `0.0.0.0` üzerinde dinler.
- Build komutu: `npm ci --include=dev && npm run build` · Start komutu: `npm run start:prod`
  (`--include=dev`: derleme Vite/TypeScript/Tailwind gibi geliştirme bağımlılıklarına ihtiyaç duyar; platform
  `NODE_ENV=production` verse bile kurulsunlar.)

**Render**

1. *New → Web Service* → GitHub reposunu seçin. Runtime: Node.
2. Build Command: `npm ci --include=dev && npm run build` · Start Command: `npm run start:prod`
3. *Disks* → disk ekleyin, Mount Path: `/var/data` (kalıcı disk ücretli planlarda vardır).
4. *Environment*: `FOODY_DATA_DIR=/var/data`, `JWT_SECRET=<uzun-rastgele-değer>`, `NODE_VERSION=22`
5. Instance sayısını 1'de bırakın. Dağıtım bitince `https://<servis>.onrender.com` adresini paylaşın.

**Railway**

1. *New Project → Deploy from GitHub repo*.
2. *Settings → Build*: Build Command `npm ci --include=dev && npm run build`; *Deploy*: Start Command `npm run start:prod`, Replicas: 1.
3. Servise sağ tıklayıp *Attach Volume* → Mount Path `/data`.
4. *Variables*: `FOODY_DATA_DIR=/data`, `JWT_SECRET=<uzun-rastgele-değer>`
5. *Settings → Networking → Generate Domain* ile herkese açık adres alın.

**Fly.io**

1. `fly launch --no-deploy` (Node uygulamasını tanır ve bir Dockerfile üretir). Dockerfile'da build adımı
   `npm run build`, başlatma komutu `npm run start:prod` olmalı.
2. Kalıcı disk: `fly volumes create foody_data --size 1` ve `fly.toml`'a:

   ```toml
   [env]
     PORT = "8080"
     FOODY_DATA_DIR = "/data"

   [http_service]
     internal_port = 8080
     auto_stop_machines = "off"   # açık maçlar/lobiler bellekte; makine uyumasın
     min_machines_running = 1

   [[mounts]]
     source = "foody_data"
     destination = "/data"
   ```

3. `fly secrets set JWT_SECRET=<uzun-rastgele-değer>` → `fly deploy` → `fly scale count 1`.

### 17.6 Mimari

| Katman | Yer | Not |
| --- | --- | --- |
| Ayarlar (tek dosya) | `src/realtime/halisaha/config.ts` | Tick hızı, oyuncu/top fiziği, şut gücü, saha boyutları, süreler, lobi limitleri, güçler (`POWERS`, `POWERUPS`), saha temaları (`PITCH_THEMES`), ifade limitleri, görsel eşikler |
| Güç / kostüm / ifade kataloğu | `src/realtime/halisaha/cosmetics.ts` | Güçlerin adı-simgesi-rengi (`POWER_INFO`), süper kahramanlar (`SUITS`), şapka ve yüz listeleri, ifadeler (sunucu + istemci ortak) |
| Tema paletleri | `components/games/halisaha/match/themes.ts` | Her temanın çim/çizgi/tribün renkleri, süslemeleri ve havadaki parçacıkları |
| Fizik (sunucu + istemci ortak) | `src/realtime/halisaha/physics.ts` | Disk–disk / disk–duvar çarpışmaları, direkler, file, başlama vuruşu bariyeri, gol tespiti |
| Maç | `src/realtime/halisaha/match.ts` | Faz akışı (geri sayım, başlama, oyun, gol, duraklatma, altın gol, bitiş), girdi kuyruğu, istatistik |
| Lobi | `src/realtime/halisaha/lobby.ts` | Takımlar, hazır, host devri, kick/ban, ayarlar (mod dahil), sohbet, üye görünümü |
| Profil kaydı | `src/repositories/halisaha-profile.repo.ts` | `halisaha_profiles` tablosu: kullanıcı başına kahraman + şapka + yüz |
| Soket + davet | `src/realtime/halisaha/socket.ts`, `src/routes/halisaha.routes.ts` | `/halisaha` namespace'i, davetler, döngüler |
| İstemci ağ | `components/games/halisaha/net/` | Tahmin + uzlaştırma (kendi oyuncu), 100 ms enterpolasyon (diğerleri ve top) |
| Oyun sahnesi | `components/games/halisaha/match/` | Phaser 3 sahnesi, prosedürel dokular, HUD (GSAP), maç sonu ekranı |
| Ekranlar | `components/games/halisaha/screens/`, `HaliSahaApp.tsx` | Ana menü, lobi, Dolap, ekran geçişleri |
| Ses | `components/games/halisaha/audio/` | Web Audio ile üretilen sesler (dosya yok), Howler ile çalınır; müzik ve efekt sesi ayrı |

- **Yetkili sunucu:** Fizik sunucuda sabit **60 tick/sn** çalışır; durum **30 Hz** yayınlanır (`hs:s`, gecikirse
  atlanabilir), olaylar (gol, şut, düdük…) güvenilir kanaldan gider (`hs:ev`).
- **Güçler ve tahmin:** Güç etkileri (hız, boyut, kütle, şut çarpanı, donma) ortak `applyPlayerModifiers` ile
  hem sunucuda hem istemci tahmininde aynı uygulanır; durum satırı oyuncunun gücünü ve kalan süresini taşır.
- **İstemci tahmini:** Kendi oyuncunuz girdiyle anında hareket eder; sunucunun onayladığı girdi numarasına (ack)
  göre onaylanmamış girdiler yeniden oynatılır, küçük farklar 90 ms'de yumuşatılır.
- **Enterpolasyon:** Diğer oyuncular ve top 100 ms geriden, iki durum arasında çizilir; gol sonrası ışınlanmalar
  yumuşatılmaz.

### 17.7 Protokol özeti

REST (JWT gerekli):

| Uç | Açıklama |
| --- | --- |
| `GET /api/halisaha/state` | `{ invites, lobbyCode }`: bekleyen davetler ve kullanıcının hâlâ üyesi olduğu lobi |
| `POST /api/halisaha/invites/:id/decline` | Daveti reddet |

SSE: `halisahaInvite` (yeni davet / düşen davet) → meydan okuma penceresi davet kartını gösterir.

Socket.IO namespace `/halisaha` (`auth: { token }`):

| İstemci → sunucu | Sunucu → istemci |
| --- | --- |
| `hs:create`, `hs:join {code}`, `hs:leave` | `hs:welcome`, `hs:lobby`, `hs:chat` |
| `hs:team {userId?, team}`, `hs:ready {ready}` | `hs:matchStart`, `hs:s` (durum), `hs:ev` (olaylar) |
| `hs:settings {durationMin?, goalLimit?, fieldSize?, gameMode?, theme?}`, `hs:kick {userId}`, `hs:start` | `hs:matchEnd`, `hs:pings` |
| `hs:pause {paused}`, `hs:chat {text}`, `hs:invite {userIds}` | `hs:ping` → `hs:pong` |
| `hs:in [seq, mx, my, kick]` (girdi, 60 Hz) | `hs:kicked`, `hs:replaced` |
| `hs:profile {suit?, hat?, face?}` → `{ok, profile}` | |
| `hs:emote {e}` (0–9, spam korumalı) | `hs:ev` içinde `emote`, `bubble {power}`, `power`, `powerEnd` olayları; `hs:s` içinde balonlar `[id, x, y, güç, kalan tick]` |
