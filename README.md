<!-- <div align="center">
  <img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div> -->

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
- Admin menü, saat aralığı ve sistem ayarlarını yönetir.
- Tüm istemciler sipariş/menü/ayar/chat değişikliklerini anlık olarak alır.

Uygulama verileri JSON dosyası yerine SQLite üzerinde kalıcı tutulur (`data/database.db`).

---

## 2. Özellikler

### 2.1 Kullanıcı Özellikleri

- Kayıt olma ve giriş yapma (JWT tabanlı oturum)
- Kendi profilini güncelleme (kullanıcı adı / şifre)
- Sipariş oluşturma, güncelleme, silme
- Sipariş özetini ve toplam tutarları görme
- Sipariş kapanışına kalan süreyi görme
- Liderlik tablosu görüntüleme
- Canlı ofis sohbeti
- Tema (light/dark) ve dinamik tema rengi değiştirme
- Float ödeme paneli:
  - IBAN kopyalama
  - QR görseli büyütme modalı

### 2.2 Admin Özellikleri

- Onay bekleyen kullanıcıları görme ve onaylama
- Kullanıcı silme (admin kullanıcı hariç)
- Menü öğesi ekleme/düzenleme/aktif-pasif/silme
- Sipariş ayarlarını yönetme:
  - Başlangıç-bitiş saati
  - Sipariş günü modu (`always` / `lastWeekday`)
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
- better-sqlite3
- JWT (`jsonwebtoken`)
- Password hashing (`bcryptjs`)

### Veri Katmanı

- SQLite (`data/database.db`)
- Sunucu açılışında otomatik backup (`data/backup/database_YYYY-MM-DD_HH-mm-ss.db`)

---

## 4. Mimari ve Çalışma Akışı

```text
Browser (React)
  ├─ REST API çağrıları (fetch)
  ├─ SSE bağlantısı (/api/events)
  └─ LocalStorage (token, tema, renk tonu)
          │
          ▼
Express API (server.js)
  ├─ Auth & Role kontrolü
  ├─ İş kuralları (sipariş saati/günü)
  ├─ SSE event yayını
  └─ SQLite CRUD
          │
          ▼
SQLite (data/database.db)
```

Kritik akışlar:

- Sipariş kaydedildiğinde DB güncellenir, istatistik/score hesaplanır, sonra `orderSaved` event’i yayınlanır.
- Admin ayar değiştirince `settingsUpdated`, menü değiştirince `menuUpdated` event’i yayınlanır.
- Chat işlemlerinde ilgili chat event’leri anlık dağıtılır.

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

Bu komut aynı anda:

- Backend: `http://localhost:3001`
- Frontend: `http://localhost:3000`

çalıştırır.

### Tek Tek Çalıştırma

```bash
npm run server   # sadece backend
npm run client   # sadece frontend
```

### Build

```bash
npm run build
npm run preview
```

---

## 6. Konfigürasyon Notları

### API Base URL

Frontend API adresi `constants.ts` dosyasında sabit:

```ts
export const API_BASE_URL = "http://127.0.0.1:3001/api";
```

Aynı makinede local geliştirme için genelde şu değere çekilir:

```ts
http://localhost:3001/api
```

### Backend Sabitleri

`server.js` içinde:

- `PORT = 3001`
- `JWT_SECRET = 'ofis-yemek-secret-key-2026'` (hardcoded)

### Veri Dizini

- Ana DB: `data/database.db`
- Backup dizini: `data/backup/`

---

## 7. Varsayılan Admin Bilgisi

Sunucu ilk açılışta admin kullanıcı yoksa otomatik oluşturur.

- Kullanıcı adı: `Atakan`
- Şifre: `titan321`
- Rol: `admin`

Not: Bu bilgi geliştirme kolaylığı içindir; production ortamında mutlaka değiştirilmelidir.

---

## 8. Proje Klasör Yapısı

```text
.
├── App.tsx
├── server.js
├── constants.ts
├── types.ts
├── services/
│   └── orderService.ts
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
├── public/
│   └── qr-code.jpeg
└── README.md
```

---

## 9. API Referansı (Tam Detay)

### 9.0 Genel Kurallar

- Base URL: `http://localhost:3001/api`
- Auth gerektiren endpoint’lerde header:

```http
Authorization: Bearer <TOKEN>
```

- Örnek token değişkeni:

```bash
export TOKEN="JWT_TOKEN_BURAYA"
```

- Bearer endpoint’lerinde ortak auth hataları:
  - `401 { "error": "Token gerekli" }`
  - `401 { "error": "Geçersiz token" }`

### 9.1 Auth Endpoints

#### `POST /api/auth/register`

- Auth: Yok
- Rol: Public
- Path Params: Yok
- Query Params: Yok
- Request Body:

```json
{
  "username": "Ali Veli",
  "password": "1234"
}
```

- Başarı (200):

```json
{
  "message": "Kayıt başarılı! Admin onayı bekleniyor."
}
```

- Hatalar:
  - `400`: `Kullanıcı adı ve şifre gerekli`
  - `400`: `Şifre en az 4 karakter olmalı`
  - `400`: `Bu kullanıcı adı zaten kullanılıyor`
  - `500`: `Kayıt sırasında hata oluştu`

- cURL:

```bash
curl -X POST http://localhost:3001/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"username":"Ali Veli","password":"1234"}'
```

#### `POST /api/auth/login`

- Auth: Yok
- Rol: Public
- Path Params: Yok
- Query Params: Yok
- Request Body:

```json
{
  "username": "Ali Veli",
  "password": "1234"
}
```

- Başarı (200):

```json
{
  "token": "JWT_TOKEN",
  "user": {
    "id": 2,
    "username": "Ali Veli",
    "role": "user",
    "stats": {
      "totalOrders": 0,
      "totalSpent": 0
    }
  }
}
```

- Hatalar:
  - `401`: `Kullanıcı bulunamadı`
  - `401`: `Şifre hatalı`
  - `403`: `Hesabınız henüz onaylanmadı. Admin onayı bekleniyor.`
  - `500`: `Giriş sırasında hata oluştu`

- cURL:

```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"Ali Veli","password":"1234"}'
```

#### `GET /api/auth/me`

- Auth: Bearer Token
- Rol: Authenticated
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
{
  "id": 2,
  "username": "Ali Veli",
  "role": "user",
  "stats": {
    "totalOrders": 3,
    "totalSpent": 520
  }
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `404`: `Kullanıcı bulunamadı`

- cURL:

```bash
curl http://localhost:3001/api/auth/me \
  -H "Authorization: Bearer $TOKEN"
```

#### `PUT /api/auth/profile`

- Auth: Bearer Token
- Rol: Authenticated
- Path Params: Yok
- Query Params: Yok
- Request Body:

```json
{
  "currentPassword": "1234",
  "newUsername": "Ali Veli 2",
  "newPassword": "5678"
}
```

`newUsername` ve `newPassword` opsiyoneldir; `currentPassword` zorunludur.

- Başarı (200):

```json
{
  "message": "Profil güncellendi",
  "token": "YENI_JWT_TOKEN",
  "user": {
    "id": 2,
    "username": "Ali Veli 2",
    "role": "user",
    "stats": {
      "totalOrders": 3,
      "totalSpent": 520
    }
  }
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `401`: `Mevcut şifre hatalı`
  - `404`: `Kullanıcı bulunamadı`
  - `400`: `Kullanıcı adı en az 2 karakter olmalı`
  - `400`: `Bu kullanıcı adı zaten kullanılıyor`
  - `400`: `Yeni şifre en az 4 karakter olmalı`
  - `500`: `Profil güncellenirken hata oluştu`

- cURL:

```bash
curl -X PUT http://localhost:3001/api/auth/profile \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"currentPassword":"1234","newUsername":"Ali Veli 2","newPassword":"5678"}'
```

### 9.2 Admin Endpoints

#### `GET /api/admin/pending-users`

- Auth: Bearer Token
- Rol: Admin
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
[
  {
    "id": 7,
    "username": "Yeni Kullanıcı",
    "createdAt": "2026-02-24T20:10:00.000Z"
  }
]
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`

- cURL:

```bash
curl http://localhost:3001/api/admin/pending-users \
  -H "Authorization: Bearer $TOKEN"
```

#### `GET /api/admin/users`

- Auth: Bearer Token
- Rol: Admin
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
[
  {
    "id": 1,
    "username": "Atakan",
    "role": "admin",
    "approved": true,
    "createdAt": "2026-02-24 19:58:43",
    "stats": {
      "totalOrders": 0,
      "totalSpent": 0
    }
  }
]
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`

- cURL:

```bash
curl http://localhost:3001/api/admin/users \
  -H "Authorization: Bearer $TOKEN"
```

#### `POST /api/admin/approve-user/:id`

- Auth: Bearer Token
- Rol: Admin
- Path Params:
  - `id` (number)
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
{
  "message": "Kullanıcı onaylandı"
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`
  - `404`: `Kullanıcı bulunamadı`

- cURL:

```bash
curl -X POST http://localhost:3001/api/admin/approve-user/7 \
  -H "Authorization: Bearer $TOKEN"
```

#### `DELETE /api/admin/user/:id`

- Auth: Bearer Token
- Rol: Admin
- Path Params:
  - `id` (number)
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
{
  "message": "Kullanıcı silindi"
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`
  - `400`: `Admin kullanıcı silinemez`

- cURL:

```bash
curl -X DELETE http://localhost:3001/api/admin/user/7 \
  -H "Authorization: Bearer $TOKEN"
```

### 9.3 Menu Endpoints

#### `GET /api/menu`

- Auth: Yok
- Rol: Public
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
[
  {
    "id": 1,
    "name": "Tavuk Döner",
    "price": 130,
    "active": true
  }
]
```

- Hatalar: (özel doğrulama hatası yok)
- cURL:

```bash
curl http://localhost:3001/api/menu
```

#### `GET /api/admin/menu`

- Auth: Bearer Token
- Rol: Admin
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
[
  {
    "id": 1,
    "name": "Tavuk Döner",
    "price": 130,
    "active": true
  },
  {
    "id": 5,
    "name": "Özel Ürün",
    "price": 99,
    "active": false
  }
]
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`

- cURL:

```bash
curl http://localhost:3001/api/admin/menu \
  -H "Authorization: Bearer $TOKEN"
```

#### `POST /api/admin/menu`

- Auth: Bearer Token
- Rol: Admin
- Path Params: Yok
- Query Params: Yok
- Request Body:

```json
{
  "name": "Soda",
  "price": 25
}
```

- Başarı (200):

```json
{
  "id": 8,
  "name": "Soda",
  "price": 25,
  "active": true
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`
  - `400`: `İsim ve fiyat gerekli`

- cURL:

```bash
curl -X POST http://localhost:3001/api/admin/menu \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Soda","price":25}'
```

#### `PUT /api/admin/menu/:id`

- Auth: Bearer Token
- Rol: Admin
- Path Params:
  - `id` (number)
- Query Params: Yok
- Request Body (alanlar opsiyonel):

```json
{
  "name": "Soda Light",
  "price": 30,
  "active": true
}
```

- Başarı (200):

```json
{
  "id": 8,
  "name": "Soda Light",
  "price": 30,
  "active": true
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`
  - `404`: `Menü öğesi bulunamadı`

- cURL:

```bash
curl -X PUT http://localhost:3001/api/admin/menu/8 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Soda Light","price":30,"active":true}'
```

#### `DELETE /api/admin/menu/:id`

- Auth: Bearer Token
- Rol: Admin
- Path Params:
  - `id` (number)
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
{
  "message": "Menü öğesi silindi"
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`

- cURL:

```bash
curl -X DELETE http://localhost:3001/api/admin/menu/8 \
  -H "Authorization: Bearer $TOKEN"
```

### 9.4 Settings Endpoints

#### `GET /api/ordering-status`

- Auth: Yok
- Rol: Public
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
{
  "allowed": false,
  "reason": "Sipariş saati 10:55'da sona erdi"
}
```

veya (lastWeekday modunda uygun olmayan gün):

```json
{
  "allowed": false,
  "reason": "Siparişler sadece ayın son iş günü açıktır",
  "nextOrderDate": "2026-03-31T00:00:00.000Z"
}
```

- Hatalar: (özel doğrulama hatası yok)
- cURL:

```bash
curl http://localhost:3001/api/ordering-status
```

#### `GET /api/settings`

- Auth: Yok
- Rol: Public
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
{
  "orderStartTime": "09:00",
  "orderEndTime": "10:55",
  "isOrderingEnabled": true,
  "orderDayMode": "always",
  "nextOrderDate": "2026-02-27T00:00:00.000Z",
  "orderStatus": {
    "allowed": true
  }
}
```

- Hatalar: (özel doğrulama hatası yok)
- cURL:

```bash
curl http://localhost:3001/api/settings
```

#### `PUT /api/admin/settings`

- Auth: Bearer Token
- Rol: Admin
- Path Params: Yok
- Query Params: Yok
- Request Body (alanlar opsiyonel):

```json
{
  "orderStartTime": "09:00",
  "orderEndTime": "11:30",
  "isOrderingEnabled": true,
  "orderDayMode": "lastWeekday"
}
```

- Başarı (200):

```json
{
  "orderStartTime": "09:00",
  "orderEndTime": "11:30",
  "isOrderingEnabled": true,
  "orderDayMode": "lastWeekday"
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`

- cURL:

```bash
curl -X PUT http://localhost:3001/api/admin/settings \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"orderStartTime":"09:00","orderEndTime":"11:30","isOrderingEnabled":true,"orderDayMode":"lastWeekday"}'
```

### 9.5 SSE Endpoint

#### `GET /api/events`

- Auth: Bearer Token (header veya query ile)
- Rol: Authenticated
- Path Params: Yok
- Query Params:
  - `token` (optional, header kullanılmıyorsa gerekli)
- Request Body: Yok
- Başarı (200): `text/event-stream` akışı başlar.

İlk event örneği (`init`):

```text
data: {"type":"init","orders":[...],"menu":[...],"settings":{"orderStartTime":"09:00","orderEndTime":"10:55","isOrderingEnabled":true,"orderDayMode":"always","nextOrderDate":"..."},"orderStatus":{"allowed":true}}
```

- Hatalar:
  - `401`: `Token gerekli`
  - `401`: `Geçersiz token`

- cURL (query token):

```bash
curl -N "http://localhost:3001/api/events?token=$TOKEN"
```

- cURL (header):

```bash
curl -N http://localhost:3001/api/events \
  -H "Authorization: Bearer $TOKEN"
```

### 9.6 Orders Endpoints

#### `GET /api/orders`

- Auth: Bearer Token
- Rol: Authenticated
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
[
  {
    "userId": 2,
    "name": "Ali Veli",
    "choices": [{ "item": "Tavuk Döner", "quantity": 1, "price": 130 }],
    "totalPrice": 130,
    "createdAt": "2026-02-24T20:20:00.000Z",
    "updatedAt": "2026-02-24T20:20:00.000Z"
  }
]
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`

- cURL:

```bash
curl http://localhost:3001/api/orders \
  -H "Authorization: Bearer $TOKEN"
```

#### `POST /api/orders`

- Auth: Bearer Token
- Rol: Authenticated
- Path Params: Yok
- Query Params: Yok
- Request Body:

```json
{
  "choices": [
    { "item": "Tavuk Döner", "quantity": 1 },
    { "item": "Ayran", "quantity": 2 }
  ]
}
```

- Başarı (200): Güncel sipariş listesini döner (array of orders).

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `400`: `Sipariş sistemi kapalı` veya saat/gün kısıtı mesajları
  - `400`: `En az bir ürün seçmelisiniz`
  - `400`: `Geçerli bir ürün seçmelisiniz`

- Önemli İş Kuralları:
  - Admin değilse sipariş zamanı ve sipariş günü kısıtları uygulanır.
  - Aynı kullanıcı için mevcut sipariş varsa `update`, yoksa `create` yapılır.
  - Kullanıcı `total_orders`, `total_spent` ve `score` değerleri güncellenir.

- cURL:

```bash
curl -X POST http://localhost:3001/api/orders \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"choices":[{"item":"Tavuk Döner","quantity":1},{"item":"Ayran","quantity":2}]}'
```

#### `DELETE /api/orders/:identifier`

- Auth: Bearer Token
- Rol: Authenticated (yetki kontrolü var)
- Path Params:
  - `identifier`: `userId` veya `username`
- Query Params: Yok
- Request Body: Yok
- Başarı (200): Güncel sipariş listesini döner.

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Bu siparişi silme yetkiniz yok`
  - `404`: `Kullanıcı bulunamadı` (username ile silmede)

- Önemli İş Kuralları:
  - `identifier` sayıysa `userId`, değilse `username` olarak çözülür.
  - Kullanıcı kendi siparişini silebilir; admin herkesinkini silebilir.
  - Sipariş silinince kullanıcı istatistikleri ve score geri düşürülür.

- cURL (username ile):

```bash
curl -X DELETE "http://localhost:3001/api/orders/Ali%20Veli" \
  -H "Authorization: Bearer $TOKEN"
```

- cURL (userId ile):

```bash
curl -X DELETE http://localhost:3001/api/orders/2 \
  -H "Authorization: Bearer $TOKEN"
```

### 9.7 Leaderboard Endpoint

#### `GET /api/leaderboard`

- Auth: Bearer Token
- Rol: Authenticated
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
[
  {
    "username": "Ali Veli",
    "totalOrders": 10,
    "totalSpent": 1800,
    "score": 280
  }
]
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`

- Not:
  - Sadece `approved = 1` ve `total_orders > 0` kullanıcılar döner.
  - Limit: 10

- cURL:

```bash
curl http://localhost:3001/api/leaderboard \
  -H "Authorization: Bearer $TOKEN"
```

### 9.8 Archive / History Endpoints

#### `POST /api/admin/archive-orders`

- Auth: Bearer Token
- Rol: Admin
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
{ "message": "Siparişler arşivlendi" }
```

veya:

```json
{ "message": "Arşivlenecek sipariş yok" }
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`

- Not:
  - Arşivleme sonrası aktif `orders` tablosu temizlenir.
  - `order_history` tablosuna toplu kayıt atılır.

- cURL:

```bash
curl -X POST http://localhost:3001/api/admin/archive-orders \
  -H "Authorization: Bearer $TOKEN"
```

#### `GET /api/admin/order-history`

- Auth: Bearer Token
- Rol: Admin
- Path Params: Yok
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
[
  {
    "id": 3,
    "date": "2026-02-24T21:30:00.000Z",
    "orders": [
      {
        "userId": 2,
        "name": "Ali Veli",
        "choices": [{ "item": "Tavuk Döner", "quantity": 1, "price": 130 }],
        "totalPrice": 130,
        "createdAt": "2026-02-24T20:20:00.000Z",
        "updatedAt": "2026-02-24T20:20:00.000Z"
      }
    ],
    "totalAmount": 130,
    "totalItems": 1
  }
]
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Admin yetkisi gerekli`

- cURL:

```bash
curl http://localhost:3001/api/admin/order-history \
  -H "Authorization: Bearer $TOKEN"
```

### 9.9 Chat Endpoints

#### `GET /api/chat?limit=50`

- Auth: Bearer Token
- Rol: Authenticated
- Path Params: Yok
- Query Params:
  - `limit` (optional, default 50)
- Request Body: Yok
- Başarı (200):

```json
[
  {
    "id": 10,
    "userId": 2,
    "username": "Ali Veli",
    "message": "Merhaba",
    "createdAt": "2026-02-24T21:00:00.000Z",
    "isEdited": 0
  }
]
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`

- cURL:

```bash
curl "http://localhost:3001/api/chat?limit=50" \
  -H "Authorization: Bearer $TOKEN"
```

#### `POST /api/chat`

- Auth: Bearer Token
- Rol: Authenticated
- Path Params: Yok
- Query Params: Yok
- Request Body:

```json
{
  "message": "Merhaba ekip"
}
```

- Başarı (200):

```json
{
  "id": 11,
  "userId": 2,
  "username": "Ali Veli",
  "message": "Merhaba ekip",
  "createdAt": "2026-02-24T21:05:00.000Z"
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `400`: `Mesaj boş olamaz`
  - `400`: `Mesaj en fazla 500 karakter olabilir`

- cURL:

```bash
curl -X POST http://localhost:3001/api/chat \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"Merhaba ekip"}'
```

#### `PUT /api/chat/:id`

- Auth: Bearer Token
- Rol: Authenticated (sahiplik/rol kuralı var)
- Path Params:
  - `id` (message id)
- Query Params: Yok
- Request Body:

```json
{
  "message": "Güncellenmiş mesaj"
}
```

- Başarı (200):

```json
{
  "id": 11,
  "userId": 2,
  "username": "Ali Veli",
  "message": "Güncellenmiş mesaj",
  "createdAt": "2026-02-24T21:05:00.000Z",
  "isEdited": 1
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `400`: `Mesaj boş olamaz`
  - `404`: `Mesaj bulunamadı`
  - `403`: `Bu mesajı düzenleme yetkiniz yok`
  - `400`: `Mesaj gönderildikten sonra en fazla 1 dakika içerisinde düzenlenebilir`

- Önemli İş Kuralı:
  - Normal kullanıcı sadece kendi mesajını ve ilk 1 dakika içinde düzenleyebilir.
  - Admin zaman sınırından bağımsız düzenleyebilir.

- cURL:

```bash
curl -X PUT http://localhost:3001/api/chat/11 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"message":"Güncellenmiş mesaj"}'
```

#### `DELETE /api/chat/:id`

- Auth: Bearer Token
- Rol: Admin
- Path Params:
  - `id` (message id)
- Query Params: Yok
- Request Body: Yok
- Başarı (200):

```json
{
  "message": "Mesaj silindi",
  "chatMessageId": 11
}
```

- Hatalar:
  - `401`: `Token gerekli` / `Geçersiz token`
  - `403`: `Bu mesajı silme yetkiniz yok`
  - `404`: `Mesaj bulunamadı`

- Önemli İş Kuralı:
  - Mesaj silme sadece admin yetkisindedir.

- cURL:

```bash
curl -X DELETE http://localhost:3001/api/chat/11 \
  -H "Authorization: Bearer $TOKEN"
```

---

## 10. SSE Event Contract

`GET /api/events` stream’inden gelen event tipleri:

| Event Type           | Tetikleyici                       | Payload Örneği                                                                     |
| -------------------- | --------------------------------- | ---------------------------------------------------------------------------------- |
| `init`               | SSE bağlantısı açılınca ilk paket | `{ "type":"init", "orders":[], "menu":[], "settings":{...}, "orderStatus":{...} }` |
| `newUserRegistered`  | Yeni kullanıcı kaydı              | `{ "type":"newUserRegistered", "username":"Ali Veli" }`                            |
| `menuUpdated`        | Admin menü ekle/düzenle/sil       | `{ "type":"menuUpdated", "menu":[...] }`                                           |
| `settingsUpdated`    | Admin ayar güncelleme             | `{ "type":"settingsUpdated", "settings":{...}, "orderStatus":{...} }`              |
| `orderSaved`         | Sipariş create/update             | `{ "type":"orderSaved", "orders":[...], "savedBy":"Ali Veli" }`                    |
| `orderDeleted`       | Sipariş silme                     | `{ "type":"orderDeleted", "orders":[...] }`                                        |
| `ordersArchived`     | Sipariş arşivleme                 | `{ "type":"ordersArchived", "orders":[] }`                                         |
| `chatMessage`        | Yeni chat mesajı                  | `{ "type":"chatMessage", "chatMessage":{...} }`                                    |
| `chatMessageEdited`  | Chat mesajı düzenleme             | `{ "type":"chatMessageEdited", "chatMessage":{...} }`                              |
| `chatMessageDeleted` | Chat mesajı silme                 | `{ "type":"chatMessageDeleted", "chatMessageId":11, "deletedBy":"Atakan" }`        |

### 10.1 server.js Üzerindeki Yayın Noktaları

Not: Gerçek zamanlı katman `socket.io` değil, **SSE (Server-Sent Events)** kullanır.

- SSE bağlantı yönetimi:
  - `GET /api/events` içinde `text/event-stream` açılır.
  - Bağlanan client `clients` listesine eklenir.
  - İlk bağlantıda `init` event’i yazılır.
  - `req.on('close')` ile bağlantı kapanınca client listeden çıkarılır.
- Ortak yayın fonksiyonu:
  - `notifyClients(type, data)` fonksiyonu tüm bağlı client’lara `data: ...` formatında event yazar.
- Event tetiklediğin endpoint noktaları:
  - `POST /api/auth/register` -> `newUserRegistered`
  - `POST /api/admin/menu` -> `menuUpdated`
  - `PUT /api/admin/menu/:id` -> `menuUpdated`
  - `DELETE /api/admin/menu/:id` -> `menuUpdated`
  - `PUT /api/admin/settings` -> `settingsUpdated`
  - `POST /api/orders` -> `orderSaved`
  - `DELETE /api/orders/:identifier` -> `orderDeleted`
  - `POST /api/admin/archive-orders` -> `ordersArchived`
  - `POST /api/chat` -> `chatMessage`
  - `PUT /api/chat/:id` -> `chatMessageEdited`
  - `DELETE /api/chat/:id` -> `chatMessageDeleted`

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

| Alan     | Tip        | Açıklama       |
| -------- | ---------- | -------------- |
| `id`     | INTEGER PK | Menü ID        |
| `name`   | TEXT       | Ürün adı       |
| `price`  | REAL       | Ürün fiyatı    |
| `active` | INTEGER    | Aktiflik (0/1) |

### `orders`

| Alan          | Tip        | Açıklama                                |
| ------------- | ---------- | --------------------------------------- |
| `id`          | INTEGER PK | Sipariş satırı ID                       |
| `user_id`     | INTEGER    | Kullanıcı ID                            |
| `username`    | TEXT       | Kullanıcı adı snapshot                  |
| `choices`     | TEXT       | JSON string (`[{item,quantity,price}]`) |
| `total_price` | REAL       | Sipariş toplamı                         |
| `created_at`  | TEXT       | Oluşturulma zamanı                      |
| `updated_at`  | TEXT       | Güncellenme zamanı                      |

### `order_history`

| Alan           | Tip        | Açıklama                        |
| -------------- | ---------- | ------------------------------- |
| `id`           | INTEGER PK | Arşiv ID                        |
| `date`         | TEXT       | Arşiv zamanı                    |
| `orders`       | TEXT       | Arşivlenmiş siparişlerin JSON’u |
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

| Alan         | Tip        | Açıklama         |
| ------------ | ---------- | ---------------- |
| `id`         | INTEGER PK | Mesaj ID         |
| `user_id`    | INTEGER    | Mesaj sahibi     |
| `username`   | TEXT       | Kullanıcı adı    |
| `message`    | TEXT       | Mesaj metni      |
| `created_at` | TEXT       | Mesaj zamanı     |
| `is_edited`  | INTEGER    | Düzenleme flag’i |

Seed ve migration notları:

- Sunucu açılışında eksik tablolar oluşturulur.
- `is_edited` ve `score` alanları için migration kontrolü vardır.
- Varsayılan menü otomatik seed edilir.
- Varsayılan ayarlar otomatik seed edilir.

---

## 12. İş Kuralları ve Puanlama

### 12.1 Sipariş İzin Kuralı

`isOrderingAllowed()` fonksiyonuna göre:

1. Sistem kapalıysa sipariş alınmaz.
2. `orderDayMode = lastWeekday` ise sadece ayın son iş günü açıktır.
3. Saat aralığı dışındaysa sipariş alınmaz.
4. Admin kullanıcılar sipariş kaydında saat/gün kısıtına tabi değildir.

### 12.2 Sipariş Kaydetme Kuralı

- `choices` boşsa veya geçersizse 400.
- Kullanıcının mevcut siparişi varsa güncellenir, yoksa yeni kayıt açılır.

### 12.3 Sipariş Silme Kuralı

- Kullanıcı kendi siparişini silebilir.
- Admin tüm kullanıcıların siparişini silebilir.

### 12.4 Sohbet Kuralı

- Mesaj uzunluğu max 500 karakter.
- Normal kullanıcı: kendi mesajını 1 dakika içinde düzenleyebilir.
- Admin: düzenlemede zaman sınırı yok.
- Silme: sadece admin.

### 12.5 Puanlama Formülü

```text
score = (total_orders * 10) + (total_spent / 10)
```

Leaderboard sıralaması:

1. `score DESC`
2. `total_orders DESC`

---

## 13. Operasyon Rehberi

### 13.1 Gün Başlangıcı

1. `npm run dev` ile sistemi başlat.
2. Sunucu startup sırasında mevcut DB’yi otomatik backup alır.
3. Admin panelinden:
   - onay bekleyen kullanıcıları kontrol et
   - menü ve saatleri doğrula

### 13.2 Gün İçi

- Menü veya ayar değişikliği admin panelinden yapılabilir.
- SSE sayesinde tüm istemciler otomatik güncellenir.

### 13.3 Gün Sonu

1. Admin panelde `Siparişleri Arşivle ve Temizle` aksiyonunu kullan.
2. Aktif sipariş listesi temizlenir.
3. Kayıtlar `order_history` tablosuna taşınır.

### 13.4 Backup Mantığı

- Her backend restart’ında mevcut `database.db` dosyası `data/backup` altına timestamp ile kopyalanır.

---

## 14. Sorun Giderme

### API’ye bağlanamıyorum

- `constants.ts` içindeki `API_BASE_URL` değerini kontrol et.
- Local kullanımda `http://localhost:3001/api` tercih et.

### 401 hatası alıyorum

- Token yok/expired olabilir.
- Çıkış yapıp tekrar giriş yap.
- Gerekirse tarayıcı `localStorage` içindeki token’ı temizle.

### 403 "Admin yetkisi gerekli"

- İlgili endpoint sadece admin’e açıktır.

### Sipariş veremiyorum

- `ordering-status` kontrol et.
- Sistem kapalı olabilir.
- Saat aralığı dışında olabilir.
- `lastWeekday` modunda gün uygun olmayabilir.

### Chat düzenleme başarısız

- Kullanıcı mesaj sahibi değilse veya 1 dakikayı geçtiyse düzenleme reddedilir.

### SSE çalışmıyor

- `/api/events` için geçerli token gönderildiğinden emin ol.
- Network/proxy katmanının stream bağlantısını kesmediğini doğrula.

### QR görseli görünmüyor

- `public/qr-code.jpeg` dosyasının varlığını ve adını doğrula.

---

## 15. Güvenlik ve Production Notları

Mevcut kod geliştirme odaklıdır. Production için aşağıdaki iyileştirmeler önerilir:

1. `JWT_SECRET` hardcoded; ortam değişkenine taşınmalı.
2. Varsayılan admin şifresi anında değiştirilmeli.
3. CORS daha kısıtlı origin listesiyle yapılandırılmalı.
4. `/api/events` tarafında `Access-Control-Allow-Origin: *` yerine whitelist tercih edilmeli.
5. Rate limit ve brute-force koruması eklenmeli.
6. Reverse proxy + HTTPS zorunlu hale getirilmeli.
7. Merkezi loglama ve audit log eklenmeli.

---

## 16. Lisans / Notlar

- Bu repoda ayrı bir `LICENSE` dosyası bulunmuyor.
- Doküman, mevcut kod davranışına göre hazırlanmıştır.
- Kod ve README arasında fark tespit edilirse kaynak doğruluk için `server.js` ve ilgili frontend dosyaları referans alınmalıdır.
