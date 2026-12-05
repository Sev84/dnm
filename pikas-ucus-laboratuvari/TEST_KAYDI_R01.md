# PİKAS web R01 — doğrulama kaydı

Tarih: 5 Aralık 2026. Yayın: https://sev84.github.io/dnm/pikas-ucus-laboratuvari/

## Geçen kontroller

- Node.js testleri: 8/8 (4 çekirdek + 4 mock web akışı). Temsili ve kalibrasyonsuz fiziksel şema; sahte kalibrasyon ve yanlış cihaz reddi; sayısal sınırlar; Firebase URL güvenliği; CSV kaynak alanları.
- Mock Firebase yanıtlarıyla giriş, cihaz yolundan okuma, kalibrasyonsuz etiketleme, 401 izin reddi, eski kayıt reddi ve kaynak/oturum değişiminde seri ayrımı geçti. Bu testler gerçek buluta bağlanmaz.
- HTML içindeki 23 yerel asset adresi HTTP 200. Tekrarlanan HTML id yok.
- Canlı Chromium arayüzünde 180° karşı faz → RMS oranı 0,000.
- Örnek tek ton → görünür baskın frekans 440 Hz; durdurma başarılı. Fiziksel mikrofon testi yapılmadı.
- IoT yerel temsili deney → normalize RMS grafiği ve değerler güncellendi; 9 örnek alındı; durduruldu; CSV indirme olayı tamamlandı. Bu kayıtlar fiziksel deney değildir.
- Tema seçimi kırmızı / kömür arasında çalıştı. Ana ekran ve IoT ekranı masaüstü görünümünde görsel kontrol edildi.
- Mevcut video 0:37 / 1:14 noktasına oynadı. Yardım menüsü ve 7-adım rehber açıldı. Video ve 6 ses dosyası kaynaktan aynen korundu; yeniden seslendirme yapılmadı.
- Özgün `pikas-ses-laboratuvari` Git tree SHA önce/sonra: `f3e5bcaf563ce5e4e4d15fd3b70741de13c65352`. Kaynak dosyaların tamamı değişmeden kaldı. Ana kök index.html de değişmedi.
- Yeni varyantın sayacı özgün merkezi sayaca bağlı değildir. Yerel tarayıcı oturumunu sayar; sayfada açıkça belirtilir.

## Açık işler / doğrulanmayanlar

- Gerçek Firebase proje yapılandırması, cihaz hesabı, izleyici yetkisi ve ESP32 uçtan uca bağlantısı kurulmadı. Web bağlantı formu hazır; gerçek bulut başarısı iddia edilmez.
- Fiziksel mikrofon ölçümü, çift mikrofon kalibrasyonu, malzeme akustik simülasyonu ve insanlı güvenlik testi yapılmadı.
- Gerçek telefonda kurulum, mobil tarayıcı görünümü ve çevrimdışı yeniden açılış bu oturumda doğrulanmadı. Mevcut PWA altyapısı ve responsive kurallar korunmuştur.
- Yerel Playwright'ın Chromium paketi eksikti; indirme servisi HTTP403 verdi. Bu nedenle canlı uygulama cloud Chromium ile denendi. Tarayıcı konsolunda eklenti kaynaklı metadata hataları görüldü; bunlar site JavaScript dosyalarından gelmiyordu.

Çalıştırılabilir test: `node --test pikas-ucus-laboratuvari/kaynak/tests/*.test.cjs`.
