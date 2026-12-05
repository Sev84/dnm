# PİKAS R01 — ESP32, Wokwi ve Firebase bağlantısı

Bu paket PİKAS web arayüzüne iki kanallı özet veri taşıyan eğitim prototipidir. Mevcut GitHub sitesini değiştirmez; web tarafındaki yeni laboratuvar sayfasına bağlanabilecek veri sözleşmesini sağlar. Pilot öğrencileri için laboratuvar eğitimi ve tasarım karşılaştırması hedeflenir. İşitme koruyucu sertifikası veya uçuşta kullanılabilir ekipman değildir.

## Şu anda gerçekten hazırlananlar

- ESP32 firmware kaynağı, iki potansiyometre ve OLED içeren Wokwi devresi.
- Aynı firmware içinde iki INMP441 mikrofonun stereo I2S verisini işleyen fiziksel mod.
- Kimliği doğrulanmış cihazdan TLS üzerinden Firebase Realtime Database'e özet veri aktarımı.
- Ayrı görüntüleyici erişimi, kapalı varsayılan kurallar, JSON şeması ve testler.

Bulut projesi ve hesap bilgileri bu pakete eklenmedi. Firebase'e canlı bağlantı, fiziksel mikrofon deneyi ve Wokwi tarayıcı çalıştırması yapılmış sayılmaz. Kesin test durumu `TEST_SONUCLARI.md` içindedir.

## 1. Önce Wokwi'de yerel akış

1. https://wokwi.com/projects/new/esp32 adresinde yeni ESP32 Arduino projesi açın.
2. `wokwi/` içindeki `sketch.ino`, `diagram.json`, `libraries.txt`, `measurement.h`, `tls_ca.h`, `secrets.example.h` dosyalarını aynı proje köküne ekleyin.
3. Çalıştırın; soldaki iki potansiyometreyi ayrı ayrı çevirin. Seri monitör ve OLED değerleri değişmelidir. Firebase alanları boşken Wi-Fi gerekmez.
4. `PIKAS_PHYSICAL` tanımlı değilse simülasyon modu seçilir. Wokwi potları ADC 0–4095 sonucuna dönüştürülür ve 0–1 sentetik ölçek gösterilir.

**Bu devrede ses yoktur.** Potansiyometre değeri ses basıncı, dB, gerçek RMS, frekans, malzeme yalıtımı veya test sonucu değildir. Şemada ortak alan adları `rms_inside` / `rms_outside` olsa da `source=simulation`, `sample_count=0`, `paired_window=false` etiketleri bunun sentetik değer olduğunu belirtir. Simülasyon örneklerini fiziksel sonuç tablolarına katmayın.

Wokwi herkese açık projesine cihaz parolası yüklemeyin. Bulut denemesi için özel yerel proje/VS Code düzeni veya fiziksel kart kullanın. Wokwi ESP32 sanal ağı HTTPS çıkışını destekler; dışarıdaki Firebase sunucusuna bağlantı için kartın özel yerel ağ IP adresinin dışarı açılması gerekmez.

## 2. Tekrarlanabilir yerel derleme

PlatformIO Core kurulu bir bilgisayarda paket kökünde:

```sh
python -m platformio run -e simulation
python -m platformio run -e physical
python -m platformio run -e physical -t upload
python -m platformio device monitor -b 115200
```

`platformio.ini` ESP32 platformunu ve Arduino kütüphanelerini sürüme sabitler. Fiziksel mod legacy `driver/i2s.h` kullanır. Wokwi'nin seçtiği farklı Arduino çekirdeği otomatik olarak bu kilitle aynı sayılmaz.

VS Code Wokwi kullanılırsa `wokwi.toml.example` dosyasını `wokwi.toml` olarak kopyalayın ve simülasyon firmware'ini önce derleyin. Wokwi VS Code erişim/lisans koşulları hesabınıza bağlıdır; paketin teslimi hesabınızda çalıştırıldığı anlamına gelmez.

## 3. Fiziksel düzeneğe geçiş

`physical/BAGLANTI_VE_DENEME.md` içindeki pin tablosunu kullanın. İki INMP441 mikrofon ortak BCLK/WS/SD hattında, biri sol biri sağ kanalda çalışır. 16 kHz örnekleme, 32 bit taşıyıcı içinde sol hizalı 24 bit ses, kanal başına 2048 örnek, yaklaşık 128 ms ortak pencere kullanılır. Eski DMA verisi her yakalama öncesi atılır. Bulut işlemi sırasında kesintisiz ses kaydı yapılmaz; yaklaşık iki saniyelik aralık en iyi durum hedefidir, ağ gecikmesi uzatabilir.

Yazılım DC bileşenini çıkarıp normalize AC RMS hesaplar. Ses örneği veya konuşma kaydı göndermez. `source=physical_uncalibrated` ve `calibrated=false` kalır. Kanal sırasını tezgâhta doğrulayın. R01'de kalibrasyonlu dB SPL modu uygulanmamıştır.

## 4. Firebase'i gerçek projenize bağlama

1. Firebase Console'da bir proje ve Realtime Database oluşturun. Authentication → Email/Password yöntemini etkinleştirin. API anahtarı ile gerçek RTDB HTTPS adresini proje ayarlarından alın.
2. Cihaza özel ayrı bir kullanıcı hesabı oluşturun. Öğrencinin kişisel hesabını firmware'e koymayın. UID'sini kaydedin.
3. `firebase/database.rules.json` kurallarını RTDB Rules ekranında yayımlayın. Sonra yalnız yönetici Console erişimiyle `/registry/CIHAZ_UID/enabled=true` kaydı oluşturun. Böylece kayıtlı olmayan hesaplar kendi UID'lerine bile veri yazamaz.
4. `wokwi/secrets.example.h` dosyasını özel çalışma kopyanızda `wokwi/secrets.h` adıyla kopyalayın. Wi-Fi, API anahtarı, database URL, cihaz email/parolası ve beklenen UID'yi doldurun. URL sonuna `/` koymayın. `.gitignore` bu dosyayı dışlar; yine de Drive/GitHub'a yüklemeyin.
5. Web görüntüleyicisi için ayrı bir kullanıcı oluşturun. Console'dan `/readers/CIHAZ_UID/GORUNTULEYICI_UID=true` kaydını ekleyin. Cihaz parolasını web uygulamasında kullanmayın. Firebase web config API anahtarı yetki vermez; gerçek erişim Auth ve rules ile belirlenir. Admin SDK servis hesabı hiçbir istemciye konmaz.
6. Web uygulamasına proje yapılandırmasını girin, görüntüleyici hesabıyla oturum açın ve cihaz UID'sini seçin. İzlenecek yol `/devices/CIHAZ_UID/latest`tir.
7. Kartın saatini NTP ile ayarlamasına izin verin. TLS doğrulaması için doğru saat gerekir. Firmware kamuya açık GTS kök sertifikalarıyla sertifika zincirini doğrular; doğrulama başarısızsa `setInsecure()` eklemeyin, güvenilir CA paketini güncelleyin.

Kimlik jetonu yaklaşık 55 dakikada yeniden alınır. Başarısız aktarım seri monitörde hata koduyla belirtilir; gizli jeton veya parola yazdırılmaz. Kırmızı LED yalnız son paketin sunucu tarafından kabul edildiğini gösterir. Çevrimdışı paketleri sonradan geri yükleme kuyruğu yoktur; seri monitörde görünen her paket bulutta var sayılmaz.

## 5. Veri yolları ve anlamı

| Alan/yol | Anlam |
|---|---|
| `/devices/{uid}/latest` | Son kabul edilmiş özet; web paneli burayı izler. |
| `/devices/{uid}/sessions/{sessionId}/samples/{seq8}` | Açılış oturumunda salt eklenen paketler; önceki kayıt üstüne yazılmaz. |
| `timestamp_ms` | Bulutta sunucu kabul zamanı; ses örneklemesinin kesin duvar saati değildir. Yerel JSON'da saat yoksa 0. |
| `capture_uptime_ms` | Kartın yakalama döngüsü başındaki çalışma süresi; taşma yaklaşık 49,7 günde olabilir. |
| `sample_count` / `sample_rate_hz` | Fiziksel modda 2048 / 16000; sentetik modda 0 / 0. |
| `paired_window` | Fiziksel stereo pencere ortak; sentetik pot örnekleri eşzamanlı akustik pencere değildir. |
| `clipped_*` | Dijital tam ölçeğin %98'ine ulaşan örnek görülmesi; gürültü tabanı veya mikrofon arızası testi değildir. |

Kurallar ham ses gibi ek alanları, yetkisiz okumayı/yazmayı, kalibrasyon iddiasını ve geçmiş kaydı değiştirmeyi reddeder. Yönetici konsolunun kuralları aşabilen erişimi öğretmen/yöneticiyle sınırlı tutulmalıdır. Firebase kotası ve faturalandırma proje sahibi tarafından takip edilir. Cihaz oturumları ziyaretçi sayısı veya gerçek deneyi tamamlayan kişi sayısı değildir.

## 6. Sonraki gerçek deney için kayıt planı

Kontrol koşulu ve malzemeli koşulda aynı kaynak, sabit konum/mesafe, ses seviyesi, frekans içeriği ve ortak ölçüm pencereleri kullanılmalıdır. Tek bir dış/iç RMS oranı, iki mikrofonun hassasiyet farkı ve geometri nedeniyle doğrudan malzeme yalıtımı değildir. Önce mikrofonları aynı konumda eşleştirme, kanal değiştirme, sızıntı ve arka plan kontrolü yapılmalıdır. dB SPL için her kanalın referans akustik kalibrasyonu, frekans tepkisi ve belirsizlik kaydı gerekir. Bu paket bunları üretmiş sayılmaz. İnsan üzerinde yüksek sesli test yapmayın; önce düşük seviyeli masaüstü düzenek ve gerekirse yapay kulak/kapalı test hacmi kullanın.

## Kaynaklar

- Wokwi ESP32: https://docs.wokwi.com/guides/esp32
- Wokwi Wi-Fi / HTTPS: https://docs.wokwi.com/guides/esp32-wifi
- Wokwi potansiyometre: https://docs.wokwi.com/parts/wokwi-potentiometer
- Wokwi OLED: https://docs.wokwi.com/parts/board-ssd1306
- Firebase REST kimlik doğrulama: https://firebase.google.com/docs/reference/rest/auth
- Firebase RTDB REST auth: https://firebase.google.com/docs/database/rest/auth
- Firebase güvenlik kuralları: https://firebase.google.com/docs/database/security/core-syntax
- Espressif I2S: https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/i2s.html
- TDK INMP441 veri sayfası: https://www.invensense.tdk.com/en-us/download-resource/ds-inmp441-00-inmp441-datasheet
- Kamuya açık CA güncelleme kaynağı: https://pki.goog/repository/

Hazırlama tarihi: 5 Aralık 2026. Web belgeleri tasarımın dayanağıdır; ürün sertifikasyonu veya tamamlanmış fiziksel test kanıtı değildir.

## Testleri yeniden çalıştırma

```sh
python -m pip install jsonschema
python tests/test_contract.py
g++ -std=c++17 -Wall -Wextra -Werror tests/test_measurement.cpp -o /tmp/pikas_measurement_test
/tmp/pikas_measurement_test
npm install --no-fund --no-audit firebase-tools@13.35.1 @firebase/rules-unit-testing@3.0.4 firebase@10.14.1
npx firebase emulators:exec --only database --project demo-pikas-r01 --config firebase/firebase.json 'node tests/test_rules.cjs'
```

Emülatör testi `demo-` proje kimliği kullanır; üretim veritabanına bağlanmaz. `permission_denied` satırları testin bilerek reddettirdiği örneklerden gelir. Test paketlerinin kurulumu `node_modules/` üretir; bunu Drive/GitHub teslimine eklemeyin. C++ testi fiziksel mikrofon yerine matematiksel sinüs fixture'ı kullanır ve yalnız algoritmayı doğrular.
