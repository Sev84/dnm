# PİKAS ortak kullanım sayacı · Firebase

İki arayüz aynı HTTPS işlevine bağlandığında ziyaret ve deney toplamlarını paylaşır. Bu paket sunucu kodu ve testlerini içerir. Üretim projesi, oturum anahtarı ve yetki bilgileri pakete dahil değildir.

## Hesap ve proje

1. Yetkili Google hesabıyla Firebase Konsolu’nda hedef projenin **proje kimliğini** kontrol edin. Aynı projede Firestore’un Native moddaki `(default)` veritabanı hazır olmalıdır. İşlevin varsayılan bölgesi `europe-west1` olarak seçilmiştir. Veritabanının konumu farklıysa yayımdan önce `functions/index.js` içindeki bölgeyi buna göre seçin.
2. Cloud Functions'ın üretime yayımlanması Blaze planına bağlıdır. Hedef proje bu planda değilse hesap sahibinin maliyet kararını bekleyin. Pakette ödeme hesabı bağlama veya plan değiştirme işlemi yoktur.
3. İşlev, Firebase Admin SDK ve çalışma zamanı hizmet hesabıyla Firestore’a erişir. Hedef projede hizmet hesabının Firestore belge okuma/yazma ve işlevi yayımlayan hesabın ilgili dağıtım yetkileri bulunmalıdır. Google Cloud veya kuruluş ilkesi herkese açık çağrıları engelliyorsa hesap yöneticisiyle bu koşulu çözün.
4. Koleksiyonlar yalnızca işlevden erişilecek biçimde korunmalıdır. Var olan Firestore kurallarında herkese açık geniş okuma/yazma izinlerinin `pikasUsageV1` ve `pikasUsageSessionsV1` ile eşleşmediğini proje yöneticisi kontrol etmelidir. Firestore’un birden çok eşleşmeden herhangi bir izne izin veren davranışı nedeniyle geniş izinleri ayrıca sınırlandırmak gerekir. Mevcut kurallar bu paketle yüklenmez. Kullanıcının tarayıcısına Firebase SDK, servis hesabı, API anahtarı veya kişisel veri eklenmesi gerekmez.

[Firebase başlangıç ve dağıtım koşulları](https://firebase.google.com/docs/functions/get-started) · [Çalışma zamanı sürümleri](https://firebase.google.com/docs/functions/manage-functions) · [Firestore erişim kuralları ve sunucu yetkileri](https://firebase.google.com/docs/firestore/security/rules-conditions)

## Çalıştırma

Node.js 22 ile paket kökünde terminal açın. Aşağıdaki iki yerel komut dağıtım yapmaz.

```sh
npm --prefix functions ci
npm --prefix functions test
```

Yayım yetkisi verildikten sonra resmî Firebase CLI ile aşağıdaki komutlar kullanılır. `ONAYLI_PROJE_KIMLIGI` yerine Firebase Konsolu’nda doğrulanan gerçek kimliği yazın. İşlev başına komut seçimi mevcut diğer uygulama ve Firestore kurallarını korur.

```sh
firebase login
firebase projects:list
firebase deploy --project ONAYLI_PROJE_KIMLIGI --only functions:pikasUsage
```

CLI çıktısındaki **Function URL** adresinin sonuna `/api/usage` eklenir. GET ile doğrulanabilen bu tam adres, iki arayüzde de kullanım sayacı için aynı hedef olarak tanımlanır. GitHub Pages tarayıcı kaynağı `https://sev84.github.io`, Sites tarayıcı kaynağı `https://pikas-ses-laboratuvari.sevgibayram84.chatgpt.site` olarak izinlidir. Sunucunun kendi HTTPS kaynağı da kabul edilir. İki kaynağı farklı veri tabanlarına bağlamak ortak toplam üretmez. D1’de mevcut kayıtlar varsa Firebase kullanıma alınmadan önce geçiş ve tekilleştirme kararını ayrıca verin.

[HTTP işlevi çağırma](https://firebase.google.com/docs/functions/http-events) · [Firestore işlemleri](https://firebase.google.com/docs/firestore/manage-data/transactions)

## Ölçüm ve doğrulama

GET yalnızca `visits` ve `experiments` tamsayılarını döndürür. Başlangıçta her ikisi sıfırdır. POST gövdesi `{"sessionId":"<uuid-v4>","event":"visit"}` veya `"experiment"` alır. UTF-8 JSON üst sınırı 512 bayttır. Ziyaret kaydı ulaşmadan deney geldiğinde ikisi birlikte kayda girer. Aynı sekme için ikinci bir isteğin toplamları değiştirmesi işlemsel olarak engellenir.

Özet belge `pikasUsageV1/totals` içinde, oturum izleri ise `pikasUsageSessionsV1` altında tutulur. Oturum belge kimliği UUIDv4'ün SHA-256 özetidir. Oturum belgesinde yalnızca deney açılıp açılmadığı bulunur. Sunucu kodu IP, tarayıcı tanımı, e-posta veya ad kaydetmez. Barındırma platformunun kendi altyapı günlükleri uygulama koleksiyonlarından ayrıdır. Her kayıt sunucuya ulaşan bir tarayıcı oturumunu temsil eder. CORS izni tarayıcılar için geçerlidir, benzersiz kişi doğrulaması sağlamaz.

Başarılı yanıtlar önbelleğe alınmaz. İşlev en az sıfır, en çok üç açık örnek ve 15 saniye zaman aşımıyla yapılandırılmıştır. Üretim maliyeti istek, çalışma zamanı ve Firestore kullanımıyla ilişkilidir.

Testler işlem sınırını taklit eden yerel bir bellek deposuyla çalıştırılmıştır. Boş sayaç, iki siteden erişim, tekrar/ters sıra, yeniden oluşturulan işleyiciden okuma, eksik yazımı geri alma ve hatalı istekler kontrol edilmiştir. Gerçek Firestore doğrulaması için hesap yetkisi sonrasında resmî emülatör veya seçilmiş proje kullanılır.
