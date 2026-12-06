# PİKAS R18 · Wokwi ESP32

- [Web laboratuvarı](https://sev84.github.io/dnm/pikas-r18-wokwi/)
- [Etiketli Wokwi projesi](https://wokwi.com/projects/482667624894111745)

Dördüncü sekmeden canlı devreyi açın. Bu klasörde R18 paketindeki sketch.ino, diagram.json ve libraries.txt bulunur. Web arayüzü sesli rehberi ve diğer üç laboratuvar sekmesini Drive’daki web kaynağından alır. Simülasyon çıktıları temsilidir. Firebase cihaz telemetrisi, yetkili izleyici hesabıyla mevcut IoT laboratuvarından okunur.

## Giriş rehberi ve kask modeli

Girişte fare imleciyle anlatımlı kullanım videosu, dokunarak döndürülebilen kask ve R17'nin patlatılmış montaj paftası açılır. Görüntüleyici, R17 paftasında adı geçen arşivdeki 4.696 üçgenli R16 STL'yi kullanır. Pafta, konsept montaj görünümünü gösterir.

Görüntüleyiciyi yeniden derlemek için Three.js 0.181.2 ve esbuild 0.25.12 ile `esbuild kask-goruntuleyici.js --bundle --format=esm --target=es2020 --minify --outfile=kask-goruntuleyici.bundle.js` çalıştırılır.
