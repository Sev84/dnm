# PİKAS Uçuş Akustiği Laboratuvarı — R01

Bağımsız eğitim prototipi. Kaynak PİKAS Ses Laboratuvarı `06965318c7a92ea05dfe6b3ec228de5edcd739c5` sürümünden ayrı bir dizine kopyalandı. Özgün siteye veya onun sayacına değişiklik yapılmadı. Mevcut video, altyazı, sesli adım rehberi, faz deneyi, mikrofon analizörü ve PWA korunmuştur. Yeni kırmızı / kömür / gri temalar ile normalize RMS telemetri ekranı eklendi.

## Canlı uygulama

**[PİKAS Uçuş Akustiği Laboratuvarı'nı aç](https://sev84.github.io/dnm/pikas-ucus-laboratuvari/)**

Bu GitHub klasörü kaynak kodunu gösterir. Deneyi kullanmak için yukarıdaki GitHub Pages bağlantısını açın.

## Çalıştırma

Depo kökünde `python -m http.server 8765`, sonra `http://localhost:8765/pikas-ucus-laboratuvari/`. Mikrofon ve kurulabilir uygulama localhost veya HTTPS ister. Tarayıcı otomatik sesli oynatmayı sınırlayabilir; mevcut video sessiz başlar, kullanıcı Sesi aç ile etkinleştirir.

`Temsili deneyi başlat` internet veya Firebase gerektirmez. Üretilen sayılar yalnız veri akışı demosudur. Wokwi de akustik malzeme hesabı yapmaz. İki kanaldaki normalize RMS ve oran birimleri boyutsuzdur; dB SPL, yalıtım etkinliği, işitme güvenliği veya gerçek deney tekrarı olarak yorumlanamaz. Bu sürüm kalibre edilmiş kayıt kabul etmez.

## Firebase bağlantısı (yapılandırma gerekiyor)

1. Kendi Firebase projenizde Email/Password Authentication ve Realtime Database açın. IoT teslimindeki deny-by-default rules dosyasını kullanın.
2. Cihaz ve izleyici için ayrı Auth hesapları oluşturun. Yönetici Console'da önce `registry/{deviceUid}/enabled: true` ile cihazı kaydetsin, sonra `readers/{deviceUid}/{viewerUid}: true` izleyici yetkisini eklesin. Veritabanını herkese açık yapmayın.
3. Web'de bağlantı bölümüne Web API Key (proje tanımlayıcı; yönetici anahtarı değildir), veritabanı URL, cihaz UID ve izleyici hesabını girin. Parola, ID token ve refresh token diske veya localStorage'a yazılmaz. Sekme yalnız bellekte ID token tutar; 55 dakika sonra yeniden giriş gerekir. İletişim HTTPS ile Firebase'in Auth ve Database servislerine gider.
4. Cihaz `/devices/{deviceUid}/latest` yoluna R01 şemasında kayıt gönderir; web yalnız bu yolu 3 saniyede bir okur. Yetkisiz, bozuk, cihazı uyuşmayan, gelecekteki veya 15 saniyeden eski örnekler canlı veri olarak işlenmez. Bağlantı hatasında yeniden giriş gerekir.
5. Burada hiçbir gerçek Firebase projesi, cihaz hesabı, okuyucu yetkisi veya fiziksel ölçüm doğrulanmış değildir. Yerel/mock test, gerçek bulut veya ESP32 doğrulamasının yerine geçmez.

Şema `assets/telemetry-core.js` ile doğrulanır: `schemaVersion:1`, `source: simulation|physical_uncalibrated`, `calibrated:false`, `calibration_id:""`, cihaz/oturum kimlikleri, zaman, sıra, 0..1 iç/dış RMS, sample_count/sample_rate_hz, paired_window ve clipping alanları. Simulation örnekleme alanları 0/0/false; fiziksel sürüm 2048/16000/true. Zaman Firebase server timestamp olmalıdır.

Kaynak türü, cihaz veya cihaz oturumu değişince grafik ve CSV tamponu sıfırlanır; temsili ve fiziksel seriler birleştirilmez. CSV yalnız son 1000 alınmış kayıt için dışa aktarılır; kaynak türü ve kalibrasyon durumu her satırda bulunur. Ses dalgası veya ses kaydı buluta yüklenmez. Mikrofon özelliği önceki sürüm gibi tarayıcı içinde analiz yapar.

## Sayaç, çevrimdışı kullanım ve ayrım

Katılım sayaçları bu yeni uygulamanın yalnız mevcut tarayıcısındaki oturumları sayar; toplam kişi sayısı değildir. Merkezi sayaç henüz bağlı değildir. Eski uygulamanın merkezi sayacına hiçbir istek gönderilmez. Temanın ve sayacın depolama anahtarları farklıdır. Service worker kapsamı bu alt dizindir; Firebase ve hesap verilerini önbelleğe almaz. PWA uygulama kabuğu, yerel video ve anlatım dosyaları önbelleğe alınır. Tarayıcı alanı yoksa çevrimdışı indirme başarısız olabilir.

## Kaynaklar

- https://firebase.google.com/docs/reference/rest/auth#section-sign-in-email-password
- https://firebase.google.com/docs/database/rest/auth
- https://firebase.google.com/docs/database/security/rules-conditions
- Özgün video ve ses: `rehber/ses-kaynagi.txt`.

Tema herhangi bir resmî kurum logosu veya onayı iddia etmez. Uçuş donanımı ya da sertifikalı işitme koruyucusu değildir. Model ve fiziksel düzenek ayrı araştırma prototipleridir.
