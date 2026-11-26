# ETE Foody Office — Proje İncelemesi ve TODO Listesi

## Genel Değerlendirme

Proje artık basit bir sipariş uygulamasının oldukça ötesinde. Mevcut sistemde:

- Sipariş oluşturma, düzenleme, silme ve geçmiş
- Favori siparişler
- Restoran seçimi ve oylama
- Admin kullanıcı/restoran/menü yönetimi
- Ödeme durumu ve QR/IBAN paneli
- Canlı sohbet
- SSE ile gerçek zamanlı güncellemeler ve uygulama içi bildirim merkezi
- Yapılandırılabilir otomatik ödeme, sipariş, oylama ve oyun hatırlatmaları
- Sipariş Ligi ile aylık Oyun Ligi sezonları, günlük skor/seri takibi ve rozetler
- Üç mini oyun ve buff sistemi
- Admin operasyon özeti, dönemsel analitik raporlar ve CSV/PDF çıktısı
- Açık/koyu tema ve görsel efektler

bulunuyor.

Bundan sonraki en doğru yön, rastgele yeni ekranlar eklemekten önce sistemi production kullanımına hazırlamak; ardından sipariş yaşam döngüsü, push bildirimleri ve gelişmiş ödeme takibine odaklanmaktır.

## İncelemede Belirlenen Önemli Teknik Durumlar

- Frontend ve backend TypeScript kontrolleri başarılı; bunları ayrı npm scriptleri olarak sunan bir yapı henüz yok.
- Vite 6 için güncel Node LTS ortamı gerekiyor; `package.json` içinde bunu belirten bir `engines` alanı bulunmuyor.
- Bildirim otomasyonu, oyun sezonu ve admin raporları için temel testler var; test framework'ü, lint ve CI yapılandırması bulunmuyor.
- API adresi kaynak kodda sabit IP olarak tutuluyor.
- JWT için varsayılan secret, sabit admin hesabı ve şifre bulunuyor; sunucu başlangıcında şifre loglanıyor.
- CORS tüm kaynaklara açık; rate limit ve güvenlik başlıkları yok.
- JWT `localStorage` içinde, SSE tokenı URL query parametresinde taşınıyor.
- `app_migrations` tablosu kullanılmaya başlanmış olsa da şema güncellemelerinin önemli bölümü hâlâ çalışma anındaki `ALTER TABLE` denemelerine dayanıyor.
- Tailwind CDN üzerinden yükleniyor; production CSS optimizasyonu yok.
- `OrderPage.tsx` 1344, `AdminPage.tsx` 2328 satır. Parçalama ihtiyacı var.
- Çok sayıda dağınık `fetch`, `any` ve `@ts-ignore` kullanımı bulunuyor.
- Aktif TypeScript sunucusuna ek olarak 1173 satırlık legacy `server.js` tutuluyor; iki backend zamanla farklılaşabilir.
- README bildirim merkezi, otomasyonlar, güncel Oyun Ligi ve admin raporları/API'lerinin gerisinde kalmış.

## Eklenebilecek Özellikler

| Özellik | Sağlayacağı değer | Öncelik | Tahmini efor |
| --- | --- | ---: | ---: |
| PWA ve push bildirimleri | Sipariş açılışı/kapanışı, ödeme ve sonuç hatırlatmaları | Çok yüksek | Orta |
| Otomatik sipariş yaşam döngüsü | Açılma, kapanma, kilitlenme, arşivleme ve teslim durumları | Çok yüksek | Orta |
| Gelişmiş ödeme takibi | Borç, ödeme geçmişi, kısmi ödeme ve mutabakat | Yüksek | Orta/Yüksek |
| Excel dışa aktarma | Mevcut CSV/PDF çıktısına ek olarak muhasebeye uygun çalışma kitabı | Yüksek | Düşük/Orta |
| Menü seçenekleri | Porsiyon, ekstra malzeme, içecek ve özel istekler | Yüksek | Orta |
| Alerjen ve beslenme tercihleri | Vejetaryen, acı, alerjen ve tercih filtreleri | Yüksek | Orta |
| Yemek sonrası değerlendirme | Restoran, yemek ve teslimat puanlama | Orta/Yüksek | Orta |
| Bildirim tercihleri | Kullanıcı bazında ses, push ve hatırlatma seçenekleri | Orta | Orta |
| Gelişmiş sohbet | Mention, reaksiyon, okunmamış sayaç ve sessize alma | Orta | Orta |
| Haftalık oyun görevleri | Mevcut aylık sezon, seri ve rozet sistemine kısa dönemli hedefler | Orta | Orta |
| Admin işlem günlüğü | Kim, neyi, ne zaman değiştirdi takibi | Yüksek | Orta |
| Takvim ve tatil yönetimi | Resmî tatil, özel mesai ve tekrarlayan sipariş günleri | Yüksek | Orta |
| Çoklu ofis/departman | Her ekip için ayrı menü, admin ve sipariş dönemi | Uzun vadeli | Yüksek |
| Teams/Slack/webhook entegrasyonu | Sipariş ve oylama duyurularını dış sistemlere aktarma | Uzun vadeli | Orta |

## Önceliklendirilmiş TODO Listesi

### P0 — Production ve Güvenlik Temeli

- [ ] Node sürümünü en az güncel LTS seviyesine yükselt ve `engines` alanı ekle.
- [ ] Frontend ve backend için ayrı `typecheck` scriptleri oluştur.
- [ ] `VITE_API_BASE_URL`, `JWT_SECRET`, CORS origin ve veri yolu ayarlarını `.env` üzerinden yönet.
- [ ] `.env.example` oluştur ve production ortamında varsayılan JWT secret ile başlamayı engelle.
- [ ] Sabit admin şifresini kaldır; ilk kurulum ekranı veya environment tabanlı admin oluşturma akışı ekle.
- [ ] Sunucu başlangıcında admin şifresinin yazdırılmasını kaldır.
- [ ] Helmet, CORS allowlist, login rate limit ve genel API rate limit ekle.
- [ ] Şifre politikasını en az 8 karakter ve temel güç kontrolü olacak şekilde güncelle.
- [ ] JWT saklama stratejisini gözden geçir; mümkünse `httpOnly`, `secure`, `sameSite` cookie kullan.
- [ ] SSE URL'sinde token taşınmasını kaldıracak bağlantı stratejisi belirle.
- [ ] Tüm API girdileri için şema doğrulama ekle.
- [ ] Legacy `server.js` kullanımını kaldır veya tek backend kaynağına indir.
- [ ] SQLite `foreign_keys` kontrolünü etkinleştir ve silme davranışlarını test et.
- [ ] Kalan çalışma zamanı şema değişikliklerini `app_migrations` tabanlı, sıralı migration adımlarına taşı.
- [ ] Audit log tablosu ve admin işlem günlüğü ekle.

### P0 — Test ve Kalite

- [ ] Vitest ve React Testing Library kur.
- [ ] Supertest ile auth, sipariş, admin ve skor API testleri yaz.
- [ ] Playwright ile giriş → sipariş → ödeme → oyun akışını test et.
- [ ] Sipariş saatleri ve son iş günü hesapları için zaman kontrollü birim testleri yaz.
- [ ] Oyun skor normalizasyonu, buff etkisi ve kişisel rekor testlerini ekle.
- [ ] ESLint ve format kontrolü ekle.
- [ ] GitHub Actions veya kullanılan CI ortamında typecheck, test ve build pipeline'ı oluştur.
- [ ] Erişilebilirlik için axe tabanlı otomatik kontroller ekle.

### P1 — Bildirim ve Sipariş Otomasyonu

- [ ] Uygulamayı installable PWA haline getir.
- [ ] Service worker ve push subscription altyapısı oluştur.
- [ ] Kullanıcı bildirim tercihleri tablosu ekle.
- [ ] Yeni kayıt geldiğinde admin bildirimi gönder.
- [ ] Sipariş durumlarını `collecting`, `locked`, `ordered`, `onTheWay`, `delivered` olarak modelle.
- [ ] Süre sonunda siparişleri otomatik kilitle.
- [ ] Admin için siparişi yeniden açma ve ek süre verme özelliği ekle.
- [ ] Otomatik arşivleme için zamanlanmış görev oluştur.

### P1 — Ödeme ve Raporlama

- [ ] Basit `is_paid` alanı yerine ödeme hareketleri tablosu oluştur.
- [ ] Ödeme tarihi, tutarı, yöntemi ve işlemi yapan admini kaydet.
- [ ] Kısmi ödeme ve kalan borç desteği ekle.
- [ ] Kullanıcının kendi ödeme geçmişini görebileceği ekran oluştur.
- [ ] Admin paneline tahsil edilen toplam tutarı ve borçlu kullanıcı detayını ekle.
- [ ] Güncel siparişi restoran formatında CSV/Excel olarak dışa aktar.
- [ ] Arşiv raporlarına restoran filtresi ekle.

### P2 — Menü ve Kullanıcı Deneyimi

- [ ] Menü ürünlerine kategori ekle.
- [ ] Porsiyon, ekstra malzeme ve içecek gibi seçenek grupları oluştur.
- [ ] Stokta yok/tükendi durumu ekle.
- [ ] Restoran bazında teslimat ücreti, minimum sepet ve tahmini süre tut.
- [ ] Alerjen ve beslenme etiketleri ekle.
- [ ] Kullanıcının beslenme tercihlerini profilinde sakla.
- [ ] Menü araması ve kategori filtreleri ekle.
- [ ] Önceki siparişlerden kişiselleştirilmiş hızlı öneriler göster.
- [ ] Sipariş sonrası restoran, yemek ve teslimat değerlendirme ekranı oluştur.
- [ ] Değerlendirme sonuçlarını sonraki restoran oylamasında göster.

### P2 — Sohbet ve Oyunlaştırma

- [ ] Sohbete kullanıcı mention özelliği ekle.
- [ ] Emoji reaksiyonları ekle.
- [ ] Okunmamış mesaj sayacı ve "son okunan mesaj" takibi ekle.
- [ ] Sohbeti sessize alma seçeneği ekle.
- [ ] Mesaj geçmişine sayfalama ve arama ekle.
- [ ] Oyun Ligi için haftalık sezon veya görevler oluştur.
- [ ] Günlük oyun görevleri ekle.
- [ ] Admin tarafından oluşturulabilen özel oyun etkinlikleri ekle.
- [ ] Rekabet önem kazanırsa istemci skoruna ek olarak sunucu taraflı oyun oturumu ve skor imzası kullan.

### P3 — Mimari ve Performans

- [ ] Ortak, tip güvenli bir API client oluştur; dağınık `fetch` kullanımlarını merkezileştir.
- [ ] SSE eventleri için ortak discriminated union tipi oluştur.
- [ ] `OrderPage` bileşenini sipariş, oylama, navigasyon ve gerçek zamanlı veri hook'larına böl.
- [ ] `AdminPage` bileşenini kullanıcı, restoran, menü, ayarlar ve arşiv modüllerine ayır.
- [ ] `any` ve `@ts-ignore` kullanımlarını kaldır.
- [ ] Route bazlı code splitting ve lazy loading ekle.
- [ ] Oyunları ve WebGL arka planlarını gerektiğinde yükle.
- [ ] Tailwind CDN kullanımını kaldırıp build-time Tailwind kur.
- [ ] Error Boundary ve çevrimdışı/hata ekranları ekle.
- [ ] SSE yeniden bağlanma durumunu kullanıcıya göster.
- [ ] Health/readiness endpoint ve yapılandırılmış log sistemi ekle.
- [ ] Backup indirme, doğrulama ve geri yükleme ekranı oluştur.
- [ ] README, API sözleşmesi ve SSE event listesini güncelle.
- [ ] OpenAPI/Swagger dokümantasyonu üret.

## Önerilen Geliştirme Sırası

1. **Sağlamlaştırma:** Node yükseltme, build/typecheck düzeltme, environment ayarları, güvenlik ve test altyapısı.
2. **Sipariş otomasyonu:** Durum akışı, otomatik kapanma/arşivleme, PWA ve push teslimatı.
3. **Operasyon paneli:** Gelişmiş ödeme takibi, Excel çıktısı ve restoran bazlı rapor filtreleri.

En yüksek kullanıcı değeri sağlayacak ilk gerçek feature paketi, **PWA + push teslimatı + otomatik sipariş yaşam döngüsü** olacaktır.
