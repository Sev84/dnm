# PİKAS Ses Laboratuvarı

Akif İnan AİHL için Türkçe bir ses laboratuvarı. Web sürümünü açın veya telefon tarayıcınızdan ana ekrana ekleyin.

[Laboratuvarı aç](https://sev84.github.io/dnm/pikas-ses-laboratuvari/)

## Deneyler

- **Faz deneyi** bölümünde iki eş genlikli sinüsün faz farkını değiştirin. Grafiği, RMS oranını ve karşılaştırma tablosunu inceleyin. Örnek dizileri CSV olarak indirebilirsiniz.
- **Canlı ses** bölümünde cihazınızın mikrofonuna izin verin veya mikrofonsuz örneklerden birini seçin. Dalga biçimi ve frekans spektrumu cihaz üzerinde hesaplanır. İki tepe bir sesin harmonikleri de olabilir.
- **Faz deneyi rehberi** Türkçe anlatım ve altyazı içerir. Sağ alttaki **Nasıl kullanılır?** düğmesi ile etkileşimli rehbere ulaşabilirsiniz.
- Üst menüden füme zemin için turuncu, sarı veya mavi vurguyu seçebilirsiniz. Tema tercihi tarayıcıda saklanır.

## Katılım

Envanter sekme oturumlarını sayar. Fazı bizzat değiştirmek veya izin verilen canlı mikrofonda kararlı bir ton bulmak, o oturumu bir kez deney yapan oturum olarak kaydeder. İsim, e-posta ve ses kaydı istenmez. GitHub Pages HTML, video ve uygulama dosyalarını sunar. Toplamlar ayrı bir HTTPS sayacından gelir. Sayaca sekmeye özel rastgele bir kod ve etkinlik türü gönderilir. Bu yöntem öğrenci kimliğini veya benzersiz kişi sayısını belirlemez.

Deneme ve kalite kontrolü için adrese `?usage=off` eklemek sayacı salt okunur açar. İnternet bağlantısı olmadığında deney arayüzüne ve önceden önbelleğe alınmış kaynaklara erişilebilir. Canlı mikrofon için cihaz izni gerekir.

## Kaynak kodu

Uygulama giriş dosyası `index.html` dizinindedir. Varlık yolları göreli olduğu için uygulama GitHub Pages proje alt dizininde çalışır. Çevrimdışı listeyi güncellemek için değişikliklerden sonra `python3 kaynak/pwa/generate_sw.py .` çalıştırın.

`kaynak/sayac/` çalışan ortak sayacın kodunu, `kaynak/firebase/` isteğe bağlı HTTPS işlevi ve Firestore uygulamasını içerir. Firebase kurulumu için bu klasördeki `KURULUM.md` dosyasını izleyin.

Video seslendirmesinin model ve lisans bilgileri [seslendirme kaynağında](rehber/ses-kaynagi.txt) yer alır.
