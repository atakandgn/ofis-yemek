# ETE Foody Office — Proje İncelemesi ve TODO Listesi

## Genel Değerlendirme

Proje artık basit bir sipariş uygulamasının oldukça ötesinde. Mevcut sistemde:

- Sipariş oluşturma, düzenleme, silme ve geçmiş
- Favori siparişler
- Restoran seçimi ve oylama
- Admin kullanıcı/restoran/menü yönetimi
- Ödeme durumu ve QR/IBAN paneli
- Canlı sohbet
- SSE ile gerçek zamanlı güncellemeler
- Sipariş ve Oyun Ligi
- Üç mini oyun ve buff sistemi
- Açık/koyu tema ve görsel efektler

bulunuyor.

Bundan sonraki en doğru yön, rastgele yeni ekranlar eklemekten önce sistemi production kullanımına hazırlamak; ardından bildirim, otomasyon, ödeme ve raporlama özelliklerine odaklanmaktır.

## İncelemede Belirlenen Önemli Teknik Durumlar

- Frontend TypeScript kontrolü başarılı.
- Production build mevcut Node `16.20.2` ile çalışmıyor. Projedeki Vite 6 daha güncel Node ortamı gerektiriyor ve `crypto.getRandomValues` hatası oluşuyor.
- Backend TypeScript kontrolünde `db` export'u ve declaration üretimi nedeniyle `TS4023` hatası var.
- Otomatik test, lint ve CI yapılandırması bulunmuyor.
- API adresi kaynak kodda sabit IP olarak tutuluyor.
- JWT için varsayılan secret, sabit admin hesabı ve şifre bulunuyor; sunucu başlangıcında şifre loglanıyor.
- CORS tüm kaynaklara açık; rate limit ve güvenlik başlıkları yok.
- JWT `localStorage` içinde, SSE tokenı URL query parametresinde taşınıyor.
- Migration sistemi sürüm tablosu yerine çalışma anında `ALTER TABLE` denemelerine dayanıyor.
- Tailwind CDN üzerinden yükleniyor; production CSS optimizasyonu yok.
- `OrderPage.tsx` 1261, `AdminPage.tsx` 1726 satır. Parçalama ihtiyacı var.
- Çok sayıda dağınık `fetch`, `any` ve `@ts-ignore` kullanımı bulunuyor.
- Aktif TypeScript sunucusuna ek olarak 1173 satırlık legacy `server.js` tutuluyor; iki backend zamanla farklılaşabilir.
- README yeni oyunlar, Oyun Ligi ve güncel API yapısının gerisinde kalmış.

## Eklenebilecek Özellikler

| Özellik | Sağlayacağı değer | Öncelik | Tahmini efor |
| --- | --- | ---: | ---: |
| PWA ve push bildirimleri | Sipariş açılışı/kapanışı, ödeme ve sonuç hatırlatmaları | Çok yüksek | Orta |
| Otomatik sipariş yaşam döngüsü | Açılma, kapanma, kilitlenme, arşivleme ve teslim durumları | Çok yüksek | Orta |
| Gelişmiş ödeme takibi | Borç, ödeme geçmişi, kısmi ödeme ve mutabakat | Yüksek | Orta/Yüksek |
| Admin analitik paneli | Harcama, popüler ürün, restoran ve ödeme raporları | Yüksek | Orta |
| Excel/CSV/PDF dışa aktarma | Restorana ve muhasebeye hazır sipariş çıktısı | Yüksek | Düşük/Orta |
| Menü seçenekleri | Porsiyon, ekstra malzeme, içecek ve özel istekler | Yüksek | Orta |
| Alerjen ve beslenme tercihleri | Vejetaryen, acı, alerjen ve tercih filtreleri | Yüksek | Orta |
| Yemek sonrası değerlendirme | Restoran, yemek ve teslimat puanlama | Orta/Yüksek | Orta |
| Bildirim tercihleri | Kullanıcı bazında ses, push ve hatırlatma seçenekleri | Orta | Orta |
| Gelişmiş sohbet | Mention, reaksiyon, okunmamış sayaç ve sessize alma | Orta | Orta |
| Oyun sezonları ve rozetler | Haftalık görev, seri, başarı rozeti ve sezon ligi | Orta | Orta/Yüksek |
| Admin işlem günlüğü | Kim, neyi, ne zaman değiştirdi takibi | Yüksek | Orta |
| Takvim ve tatil yönetimi | Resmî tatil, özel mesai ve tekrarlayan sipariş günleri | Yüksek | Orta |
| Çoklu ofis/departman | Her ekip için ayrı menü, admin ve sipariş dönemi | Uzun vadeli | Yüksek |
| Teams/Slack/webhook entegrasyonu | Sipariş ve oylama duyurularını dış sistemlere aktarma | Uzun vadeli | Orta |

## Önceliklendirilmiş TODO Listesi

### P0 — Production ve Güvenlik Temeli

- [ ] Node sürümünü en az güncel LTS seviyesine yükselt ve `engines` alanı ekle.
- [ ] Backend `TS4023` hatasını düzelt; frontend ve backend için ayrı `typecheck` scriptleri oluştur.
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
- [ ] Sürümlü migration tablosu oluştur.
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
- [ ] "Sipariş açıldı", "15 dakika kaldı", "sipariş kapandı" bildirimleri gönder.
- [ ] Ödeme yapmayan kullanıcılara isteğe bağlı hatırlatma gönder.
- [ ] Yeni kayıt geldiğinde admin bildirimi gönder.
- [ ] Sipariş durumlarını `collecting`, `locked`, `ordered`, `onTheWay`, `delivered` olarak modelle.
- [ ] Süre sonunda siparişleri otomatik kilitle.
- [ ] Admin için siparişi yeniden açma ve ek süre verme özelliği ekle.
- [ ] Otomatik arşivleme için zamanlanmış görev oluştur.
- [ ] Restoran seçimi sonucunu kullanıcı ekranında yayınla.

### P1 — Ödeme ve Raporlama

- [ ] Basit `is_paid` alanı yerine ödeme hareketleri tablosu oluştur.
- [ ] Ödeme tarihi, tutarı, yöntemi ve işlemi yapan admini kaydet.
- [ ] Kısmi ödeme ve kalan borç desteği ekle.
- [ ] Kullanıcının kendi ödeme geçmişini görebileceği ekran oluştur.
- [ ] Admin paneline toplam tahsilat, bekleyen ödeme ve borçlu kullanıcı özeti ekle.
- [ ] Güncel siparişi restoran formatında CSV/Excel olarak dışa aktar.
- [ ] Arşiv raporlarını tarih ve restoran bazında filtrele.
- [ ] Aylık harcama ve ürün popülerliği grafiklerini ekle.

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
- [ ] Oyun Ligi için haftalık/aylık sezonlar oluştur.
- [ ] Oyun başarı rozetleri ekle.
- [ ] Günlük görev ve oynama serisi ekle.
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
2. **Sipariş otomasyonu:** Durum akışı, otomatik kapanma/arşivleme, PWA ve push hatırlatmaları.
3. **Operasyon paneli:** Gelişmiş ödeme takibi, analitik dashboard ve Excel/CSV çıktısı.

En yüksek kullanıcı değeri sağlayacak ilk gerçek feature paketi, **PWA + sipariş hatırlatmaları + otomatik sipariş yaşam döngüsü** olacaktır.
