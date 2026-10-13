# Sipariş ve yemek değerlendirme kontrolleri

- `npm run test:orders`: sipariş anlık görüntüsü kuralları.
- `npm run test:orders:integration`: her çalıştırmada `/tmp/foody-orders-test-*` altında yeni veritabanı açar; gerçek `data/` dizinine bağlanmaz. Kayıtlı fiyatlar, ödeme onayının tutar değişiminde kaldırılması, not değişiminde korunması, kupon/arşiv/sipariş transaction rollback'i, değerlendirme yetkisi, doğrulama ve tek kayıt güncellemesini sınar.
- `npx tsc --noEmit` ve `npx tsc --noEmit -p tsconfig.server.json`: tip kontrolleri.
- `npm run build`: ayrı admin/oyun paketleri ve yerel Tailwind CSS derlemesi.

Tarayıcı kontrolü için Vite `127.0.0.1:4173` üzerinde, izole Chrome ise uzaktan hata ayıklama portu `9333` ile açıkken `node tests/meals/browser.mjs` çalıştırılır. Fixture `/tests/meals/` tüm API isteklerini taklit eder; gerçek skor, sipariş veya değerlendirme yazmaz. Test yıldız/yorum gönderme, düzenleme, hata sonrası tekrar deneme ve mobil koyu temayı kontrol eder. Ekran görüntüleri `/tmp/meals-*.png` altındadır.

## Uygulama davranışı

Değerlendirmeler tamamlanmış/arşivlenmiş sipariş dönemine bağlıdır. `GET /api/orders/reviews/me` kullanıcının son 50 dönemini, kendi değerlendirmesini ve öğünün ortalamasını döndürür. `PUT /api/orders/history/:historyId/review` 1–5 arası tam sayı `rating` ve isteğe bağlı en fazla 1000 karakter `comment` kabul eder. Kullanıcı kimliği oturumdan alınır; dönemde siparişi olmayan kullanıcı değerlendiremez. Dönem/kullanıcı başına tek kayıt güncellenir.

Sunucu başlangıcında `meal_reviews` tablosu eksikse oluşturulur. Mevcut siparişler korunur. `FOODY_DATA_DIR` yalnızca alternatif veri dizini gerektiğinde verilir; ayarlanmazsa normal `data/` kullanılır.

Ödenmiş siparişin net tutarı kuruş bazında değiştiğinde ödeme onayı kaldırılır. Bu bir ödeme hareketleri/muhasebe defteri değildir; fark tutarının yeniden kontrol edilmesini sağlar.
