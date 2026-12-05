# PİKAS R01 fiziksel devre ve doğrulama föyü

## Parçalar

| Parça | Adet | İşlev / seçim koşulu |
|---|---:|---|
| ESP32 DevKit (klasik ESP32) | 1 | Wi-Fi, ortak stereo I2S ve USB seri haberleşme |
| INMP441 3,3 V I2S mikrofon modülü | 2 | Aynı model; biri dış, biri test hacmi içinde |
| 128×64 SSD1306 I2C OLED | 1 | 3,3 V ile uyumlu modül |
| 100 nF seramik kondansatör | 2 | Her mikrofonun VDD–GND hattına yakın; modüldeki mevcut decoupling kontrol edilir |
| 100 kΩ direnç | 1 | Ortak SD hattından GND'ye |
| 330 Ω direnç + kırmızı LED | 1+1 | Son bulut kabul göstergesi |
| USB kablo, breadboard, kısa jumper kablolar | 1 takım | İlk tezgâh denemesi; I2S hatlarını kısa tutun |
| 10 kΩ potansiyometre | 2 | Yalnız sentetik/ADC eğitim modu; mikrofon yerine ölçüm değildir |

## GPIO bağlantıları

| Sinyal | ESP32 GPIO | Dış mikrofon | İç mikrofon / diğer |
|---|---:|---|---|
| BCLK / SCK | 26 | SCK | SCK |
| WS / LRCLK | 25 | WS | WS |
| SD / DIN | 33 | SD | SD; ortak hatta 100 kΩ GND pulldown |
| L/R seçimi | — | GND → sol kanal | 3V3 → sağ kanal |
| Besleme | 3V3 | VDD | VDD; 5 V bağlamayın |
| Ortak toprak | GND | GND | GND |
| OLED SDA | 21 | — | SDA |
| OLED SCL | 22 | — | SCL |
| Durum LED | 13 | — | 330 Ω → anot; katot GND |
| Sentetik dış / iç | 34 / 35 | — | Pot SIG; pot uçları 3V3 ve GND |

Her iki INMP441'in SD çıkışını birleştirme yalnız L/R zıt seçildiği ve mikrofonların seçilmeyen kanalda üç durumlu çıktıya geçtiği bu I2S düzeni içindir. Modül üzerindeki gerçek pin baskılarını doğrulayın. KY-038 analog eşik modülü bu ölçüm zincirinin yerine geçmez.

## CAD ile mekanik uyum

Mevcut PİKAS kulak kabında 6 mm genel mikrofon yuvası ve 20×28 mm kart bağlantı aralığı tasarım varsayımıdır. Bunlar satın alınacak INMP441 modülü veya ESP32 DevKit'in ölçülmüş uyumu değildir. ESP32'yi ilk aşamada kulaklığın dışında tezgâh taşıyıcısına koyun; modül en/boy/yükseklik, ses portu, kablo payı ve vida aralığı kumpasla ölçüldükten sonra CAD revizyonu yapılmalıdır. Mikrofonun ses portunu yapıştırıcı veya yalıtım katmanıyla tıkamayın. İç mikrofon ölçüm konumu deney boyunca sabit kalmalıdır.

## İşaretlenebilir doğrulama listesi

| Durum | Kontrol | Kanıt / öğrenci adı / tarih |
|---|---|---|
| ☐ | 3,3 V ve GND kısa devre kontrolü, USB besleme doğrulandı | |
| ☐ | Dış mikrofon hafifçe uyarıldığında yalnız dış kanal önce yükseliyor | |
| ☐ | İç mikrofon hafifçe uyarıldığında yalnız iç kanal önce yükseliyor | |
| ☐ | İki kanal aynı test alanında; eşleşme ve kanal değişimi kontrolü kaydedildi | |
| ☐ | 2048 örnek/pencere ve 16 kHz yapılandırması fiziksel kartta çalıştı | |
| ☐ | Sessiz arka plan ve sabit kaynak koşulu ayrı kaydedildi | |
| ☐ | Kırpılan veya eksik okumalar deney değerlendirmesinden çıkarıldı | |
| ☐ | Firebase ID ile yalnız yetkili görüntüleyici okuyabiliyor | |
| ☐ | Wi-Fi kapalıyken buluta kayıt yapılmadığı açıkça gösteriliyor | |
| ☐ | Seri JSON ile bulut kayıtlarının sıra numaraları karşılaştırıldı | |
| ☐ | Malzeme ve kontrol koşulları aynı geometri ve aynı kaynakla kaydedildi | |
| ☐ | Gerçek öğrenci katkısı, ham kayıt yolu, dosya adı ve tarih yazıldı | |

Sabit/sıfır kanal yakalanırsa firmware yeni paket göndermez ve okuma hatası gösterir. Bu basit kontrol tam bir sensör öz testinin yerine geçmez.

Kutular başlangıçta bilerek boştur. Şablonun varlığı bu kontrollerin yapıldığını göstermez. Bu aşamada hiçbir dB SPL veya koruma başarısı değeri atanmaz.
