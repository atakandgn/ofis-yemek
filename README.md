<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Ofis Yemek Seçimi Uygulaması

Bu uygulama, ofis çalışanlarının yemek siparişlerini toplamak için kullanılır. Veriler her kişinin kendi bilgisayarında `orders.json` dosyasında saklanır.

## Nasıl Çalışır?

- **Backend Server**: Express.js ile basit bir API sunucusu
- **Frontend**: React + Vite ile modern web arayüzü
- **Veri Depolama**: JSON dosyası (orders.json) - her kişinin kendi bilgisayarında

## Kurulum ve Çalıştırma

**Gereksinimler:** Node.js (v14 veya üzeri)

1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```

2. Uygulamayı başlatın:
   ```bash
   npm run dev
   ```
   veya
   ```bash
   npm start
   ```

Bu komut hem backend sunucusunu (port 3001) hem de frontend'i (port 3000) aynı anda başlatır.

3. Tarayıcınızda açın:
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:3001/api/orders

## Veri Yönetimi

- Tüm siparişler `orders.json` dosyasında saklanır
- Bu dosya ilk çalıştırmada otomatik olarak oluşturulur
- Her kişi kendi bilgisayarında kendi verilerini tutar
- Dosyayı silmek veya yedeklemek isterseniz proje klasöründe bulabilirsiniz

## Özellikler

✅ Sipariş oluşturma ve güncelleme
✅ Sipariş silme
✅ Özet görünümü (kişi ve ürün bazında)
✅ Dark/Light tema desteği
✅ Sipariş kaydetme animasyonu (confetti 🎉)
✅ Lokal dosya sistemi desteği

## Build (Derleme)

Production için derlemek isterseniz:
```bash
npm run build
```
