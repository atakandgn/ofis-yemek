# Noel (Yılbaşı) Teması — Tasarım Notu

*30 Kasım 2026 · dal: `christmas` · boyut: orta, kısa not yeterli*

## Amaç

Ofiste yılbaşı havası yaratmak. Tema süresizdir; istenildiği an kod içinden açılıp kapatılabilir.

## Senin kararların

- "Tema Rengi" seçicisine **Noel** seçeneği eklenir ve açılışta otomatik seçili gelir.
- Noel seçiliyken mevcut efektler kapalıdır: animasyonlu imleç, gökkuşağı modu, sipariş sayfasındaki nokta ızgarası, giriş/kayıt arka planları.
- Noel'e özgü efektler: hafif kar yağışı ve ışık dizisi.
- Renkler, butonlar, kartlar, arka planlar: her şey Noel temasında.
- Başka bir renk seçilince eski görünüm ve efektler geri gelir.
- Süre sınırı yok; aç/kapat koddan yapılır.

## Hedef, hedef olmayan, kaçınılacak

- **Hedef:** giriş, kayıt, sipariş, ayarlar ve yönetim ekranlarında tutarlı ve okunaklı bir Noel görünümü; açık ve koyu modda.
- **Hedef değil:** oyunların kendi tuval çizimleri (Kafa Topu sahası, Kurye sahnesi…), arka uç, tarihe bağlı otomatik açılış/kapanış, kar ve ışık için ayrı kullanıcı anahtarı, yeni yazı tipi.
- **Kaçınılacak:** Noel kapalıyken ya da başka renk seçiliyken bugünkü görünümde en küçük değişiklik; okunmayan kontrast; kar ve ışığın tıklamayı engellemesi; eski ofis bilgisayarlarında takılma.

## Yaklaşımlar

| | Yaklaşım | Bedeli | Karar |
|---|---|---|---|
| A | Tailwind paletini CSS değişkenlerine bağla; Noel bir değişken bloğu olsun | `tailwind.config.js` bir kere değişir; Tailwind her varyantı kendisi ürettiği için renk adına sayfalara dokunmak gerekmez | **Seçildi** |
| B | Mevcut "ton" sistemini Noel için genişlet | Sınıfları tek tek `!important` ile ezer; hover/koyu mod/odak/opaklık varyantlarının yalnızca bir kısmını yazıyor (bugün bile `dark:focus:ring-indigo-900`, `group-hover:bg-violet-600`, `/40` `/60` opaklıklar ton değişince indigo kalıyor); slate/zinc/emerald/amber/rose için yüzlerce satır gerekir | Reddedildi |
| C | Sayfalarda `Noel mi? … : …` koşulları | ~4.400 renk sınıfı kullanımı; her yeni ekranda unutulur | Reddedildi |

Seçimi söylediğin sonuçlara göre ben yaptım (yöntem senin kararın değildi).

## Tasarım

### Aç/kapat ve otomatik seçim

- `constants.ts` içinde `CHRISTMAS_THEME_ENABLED = true`. `false` olunca Noel seçeneği seçicide görünmez, Noel koduna hiç girilmez ve uygulama bugünkü haliyle açılır (kayıtlı Noel tercihi yok sayılır).
- Tarayıcıda yeni `themePreset` kaydı kullanılır. Kayıt yoksa Noel seçili gelir; daha önce renk seçmiş kullanıcılar da bir kere Noel'i görür. Kullanıcı başka renk seçince `custom` kaydedilir ve Noel bir daha zorlanmaz. Son seçilen ton saklı kalır ve Noel'den çıkınca geri gelir.
- İlk boyamadan önce `<html data-theme="christmas">` uygulanır; renk parlaması olmaz.

### Renk sistemi

- Projede kullanılan tüm Tailwind renk aileleri `rgb(var(--c-<aile>-<ton>) / <alpha-value>)` olarak tanımlanır. Varsayılan değerler `tailwindcss/colors`'tan üretilir, yani Noel kapalıyken renkler birebir aynıdır.
- Noel değerleri `[data-theme="christmas"]` altında tek blokta durur. Tek tük sabit renkler (14 adet `bg-[#…]` vb.) için `xmas:` varyantı eklenir ve bileşen içinde ayarlanır.
- Mevcut ton sistemi (`!important` ile ezen CSS) Noel'de boşaltılır; başka renkte bugünkü gibi çalışır.

### Görünüm (benim kararım)

| Rol | Renk | Nerede |
|---|---|---|
| Kızılcık `#c0213a` | eylem, vurgu, odak | ana düğmeler (gradyan kızılcık → şarap `#7d1730`) |
| Çam yeşili `#1f5c45` | yapı, yüzeyler | gri rampalar yeşile çekilir; başarı yeşil kalır |
| Pirinç altını `#e3a82b` | ışıklar, kupa, rozetler | amber/yellow/orange ailesi |
| Kar `#f6f9f6` | açık mod zemini | |
| Gece çamı `#0d1a15` | koyu mod zemini | |

- cyan/sky/blue/teal yeşil ve buz tonlarına, fuchsia böğürtlen kırmızısına gider.
- Hata renkleri (rose/red) ana kırmızıdan ayırt edilsin diye daha pembe ve açık tutulur; hata her zaman ikon ve metinle birlikte gelir.
- Tek gösterişli öğe ışık dizisidir; geri kalan her şey sakin kalır. Parlak `#ff0000`/`#00ff00` ikilisi ve emoji yağmuru yok.
- Toast ilerleme çubuğu, kaydırma çubuğu, yükleme ekranı ve konfeti renkleri palete çekilir. Yazı tipi aynı kalır (Plus Jakarta Sans).
- Logonun köşesine küçük Noel baba şapkası: ekran görüntüsünde düzgün durursa eklenir, durmazsa çıkarılır.

### Efektler

- `Snowfall`: canvas, ekranı kaplar, tıklamayı engellemez, yaklaşık 70 küçük tanecik, sekme gizliyken durur. Açık modda beyaz zeminde kaybolmasın diye taneciklere hafif buz mavisi kenar verilir.
- `LightString`: sayfanın en üstünde ince tel ve 12–16 ampul (kırmızı, altın, yeşil, beyaz). Her ampul farklı gecikmeyle yumuşakça yanıp söner; yükseklik 28 px'i geçmez.
- `prefers-reduced-motion` açıksa kar çizilmez, ışıklar sabit yanar.
- İkisi `App.tsx`'te tek yerden bağlanır; yönetim paneli dahil her sayfada çalışır.
- Kapananlar: `SplashCursor`, OrderPage `DotGrid`, giriş/kayıt/profil tamamlama arka planları (yerine sakin gece çamı degradesi gelir). İmleç ve gökkuşağı düğmeleri görünür ama pasif kalır, ipucu nedenini söyler; kayıtlı tercihleri silinmez.

### Dokunulacak yerler

`constants.ts`, `tailwind.config.js`, `index.tsx`, `index.css`, `context/ThemeColorContext.tsx`, `components/ColorPicker.tsx`, `App.tsx`, `pages/OrderPage.tsx`, `pages/LoginPage.tsx`, `pages/RegisterPage.tsx`, `components/ProfileCompletionModal.tsx`, konfeti kullanan `CountdownTimer`/`BossBattleModal`/`HungerBossGame`, README'ye üç satırlık aç/kapat notu. Yeni: `components/christmas/` altında `Snowfall`, `LightString`, `ChristmasBackdrop` ve Noel palet dosyası.

## Doğrulama

- `tsc --noEmit` ve `vite build` temiz.
- Noel kapalıyken tüm renk değişkenlerinin Tailwind varsayılanlarıyla birebir aynı olduğu betikle doğrulanır.
- Playwright ile (API istekleri taklit edilerek) giriş, kayıt, sipariş ve ayarlar sayfaları açık/koyu modda görüntülenir.
- Metin/arka plan kontrastı AA (4.5:1) için betikle denetlenir; reduced-motion denetlenir.

## Bana bırakılanlar

Rampaların ince ayarı, ampul sayısı ve yerleşimi, şapkanın yeri.
