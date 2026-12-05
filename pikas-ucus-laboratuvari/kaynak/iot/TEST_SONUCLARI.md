# PİKAS IoT R01 doğrulama kaydı

Tarih: 5 Aralık 2026. Bu kayıt yazılım derleme/test sonuçlarını bildirir; akustik deney verisi değildir.

| Kontrol | Gerçek sonuç | Kanıt |
|---|---|---|
| ESP32 sentetik mod derleme ve link | GEÇTİ; RAM 22.184 B, flash 308.737 B | `tests/platformio-build.log` |
| ESP32 fiziksel stereo I2S mod derleme ve link | GEÇTİ; RAM 38.436 B, flash 320.485 B | `tests/platformio-build.log` |
| Fiziksel mod + Wi-Fi/TLS/Firebase kod yolları link | GEÇTİ; yalnız derleme için sahte yapılandırma ile RAM 63.772 B, flash 983.177 B | `tests/platformio-cloud-dummy-build.log` |
| RMS algoritması | GEÇTİ; bilinen stereo sinüs, DC çıkarma, kanal ayrımı, kırpılma ve boş tampon | `tests/test_measurement.cpp`, `tests/native-tests.log` |
| Telemetri JSON şeması | GEÇTİ; iki fixture kabul, dokuz geçersiz payload reddi | `tests/test_contract.py`, `tests/native-tests.log` |
| Wokwi JSON bağlantı referansları | GEÇTİ; parça kimlikleri ve bağlantı yönlendirme dizileri | `tests/test_contract.py` |
| Firebase güvenlik kuralları | GEÇTİ; gerçek yerel RTDB emülatöründe yetkilendirme/validasyon | `tests/test_rules.cjs`, `tests/firebase-emulator.log` |
| Devre PDF ve öğrenci Word/PDF | GEÇTİ; tek sayfa renderları görsel kontrol edildi | `physical/` belgeleri |
| Wokwi tarayıcıda çalıştırma | YAPILMADI | Proje dosyaları hazır; tarayıcı simülasyon sonucu üretilmedi |
| ESP32'ye yükleme / iki gerçek mikrofon | YAPILMADI | Kart ve mikrofonlar bu çalışma ortamına bağlı değil |
| Gerçek Firebase projesine bağlantı | YAPILMADI | Proje adresi ve kullanıcı kimlikleri sağlanmadı |
| Akustik kalibrasyon / malzeme yalıtımı | YAPILMADI | dB SPL ve koruma başarısı çıkarılamaz |
| CAD ile gerçek modül uyumu | DOĞRULANMADI | Kart/mikrofon ölçüleri henüz alınmadı; ESP32 ilk aşamada dış taşıyıcıda |

## Derleme kapsamı

PlatformIO Espressif32 6.10.0; Arduino ESP32 2.0.17; Xtensa GCC 8.4.0; ArduinoJson 6.21.5; Adafruit GFX 1.11.11; SSD1306 2.5.13; BusIO 1.17.4. Gerekli araçlar yedek aynadan indirilerek tamamlandı. Son kaynakla iki normal mod başarıyla derlendi. Boş bulut yapılandırmasının optimize edilmesi ihtimaline karşı üçüncü kez ayrı geçici kaynak kopyasında, `example.invalid` hedefli açıkça sahte değerlerle bulut kodunun da linklendiği doğrulandı. Bu geçici `secrets.h` teslim paketine veya GitHub'a konmadı. Bu üçüncü derleme de ağa bağlanıp çalıştırılmadı.

RAM yüzdeleri yalnız derleyicinin bildirdiği statik kullanımdır; TLS sırasında çalışma zamanı heap/stack tepe kullanımını doğrulamaz. Firmware'in kart üzerinde uzun süreli kararlılığı hâlâ denenmelidir.

## Firebase emülatörünün doğruladıkları

Kayıtlı cihazın atomik son-kayıt + oturum-paketi yazması, yetkili görüntüleyicinin okuması, sunucu timestamp'inin sayıya çözülmesi ve kalibresiz fiziksel payload kabulü başarılıdır. Anonim ve yabancı okuma; görüntüleyicinin yazması; kayıt dışı cihaz; ham ses alanı; sahte kalibrasyon; kaynak-örnek sayısı uyuşmazlığı; geçmiş kaydı değiştirme; silme; okuyucu yetkisi verme ve oturum yolu uyuşmazlığı reddedildi. Günlükteki `permission_denied` satırları bu kasıtlı olumsuz testlerdir. Test, `demo-pikas-r01` yerel emülatöründe çalıştı; kullanıcı Firebase projesini değiştirmedi.

## Örneklerin kanıt sınırı

`example-simulation.json` ve `example-physical-FIXTURE-NOT-MEASURED.json` şema test girdileridir. Fiziksel adlı fixture, gerçek mikrofon ölçümü değildir. Matematiksel sinüsler ve potansiyometre değerleri TÜBİTAK sonuç tablosuna deney verisi olarak aktarılamaz. İleri aşamada gerçek kanıtları, öğrenci katkılarını ve fiziksel test tarihlerini ayrı kayıtlarla ekleyin.
