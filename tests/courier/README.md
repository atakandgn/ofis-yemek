# Kurye Rotası doğrulaması

`npm run test:games` saf sürüş kurallarını ve 500 sabit tohumlu hareketli rotayı sınar.
Yaya/araç hareketi, göreli çarpışmalar, artan hız ve yoğunluk, güç toplama,
yeniden dondurma yükü kazanma ve çeviklik süresi de test edilir. 500 rotada
güç kullanmadan kaçış yolu izlenir; aynı rotalarda hareketsiz kalmanın kaybettirdiği kontrol edilir.
`npx tsc --noEmit` tip kontrolünü, `npm run build` üretim derlemesini çalıştırır.

Tarayıcı testi için ayrı terminallerde:

```sh
npm run client -- --host 127.0.0.1 --port 4173
google-chrome --headless=new --no-sandbox --disable-dev-shm-usage --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --remote-debugging-port=9333 --user-data-dir=/tmp/foody-courier-chrome-test about:blank
node tests/courier/browser.mjs
node tests/courier/browser.mjs --smoke
```

Chrome komutu yalnızca izole yerel test içindir; bu profilde başka siteler açmayın.
`COURIER_CDP_URL` ve `COURIER_TEST_URL` değişkenleriyle adresler değiştirilebilir.
Test yaklaşık iki dakika sürer; tam rota gerçek zamanlı oynanır. Düşük grafik
performansında daha uzun sürebilir. Ekran görüntüleri `/tmp/courier-*.png` altındadır.

Fixture `/tests/courier/` adresinde elle de oynanabilir. `?boost=focus`, `doner`
ve `ayran` desteklenir. Skor istekleri yakalanır ve
kasıtlı 503 yanıtı ile kayıt hatası/yeniden deneme sınanır. Gerçek API'ye veya
veritabanına skor yazılmaz. Bu HTML üretim giriş noktası değildir.
Varsayılan rota gerçek oyun gibi rastgeledir. Tekrarlanabilir bir rota için
`?boost=doner&seed=42` gibi bir tohum ekleyin. Yalnızca otomasyonun açıkça seçtiği
`&scripted=1` senaryosunda merkez şerit açıktır; üretim oyunu bu sabit rotayı
kullanmaz. Tam tarayıcı testi güçleri toplar/kullanır, hızın yükseldiğini
ve karşıdan gelen trafik uyarısını denetler.

`--smoke` azaltılmış hareket, ses düğmesi, görünürlük olayında duraklama,
elle devam etme ve çalışma sırasında grafik bağlantısının kaybını sınar.
Ses çıkışının duyumsal kalitesi gerçek cihazda ayrıca kontrol edilmelidir.

Oyun geometrileri kodla oluşturulur; model dosyası veya fizik motoru kurulumu
gerekmez. Three.js sahnesi dinamik import ile ayrı üretim paketine ayrılır.
React 19 / Fiber 9 eşleşmesi için [resmî kurulum belgesi](https://r3f.docs.pmnd.rs/getting-started/installation).
