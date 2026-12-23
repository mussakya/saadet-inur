# SÂÂDET-İ'NUR

SÂÂDET-İ'NUR, telefon ekranları için tasarlanmış ve ana ekrana eklenebilen bir ibadet takip uygulamasıdır.

## Özellikler

- Diyanet hesaplama yöntemini kullanan günlük namaz vakitleri ve vakte kalan süre
- Şehir seçimi veya konum izniyle vakitleri getirme
- Günlük namaz işaretleme; kaza namazı ve kaza orucu sayaçları
- Recep, Şaban ve Ramazan için oruç günlüğü
- Kur’an sureleri, Arapça metin, Abdülbasit Abdussamed Murattal telaffuzuna yakın Türkçe okunuş ve sesli tilavet
- Takip verilerini bu cihazın tarayıcısında saklama

## Çalıştırma

Statik dosyaları HTTPS destekli bir web sunucusunda yayınlayın. Yerel geliştirme için:

```sh
python3 -m http.server 8000
```

Ardından `http://localhost:8000` adresini açın. Tarayıcı menüsünden uygulamayı ana ekrana ekleyebilirsiniz. Konum izni yalnızca konumla vakit bulma seçeneğinde istenir.

## Veri kaynakları ve notlar

- Namaz vakitleri AlAdhan API üzerinden, Diyanet yöntemi (`method=13`) seçilerek alınır. Resmî yerel takvimle karşılaştırın.
- Kur’an’ın Arapça metni ve Türkçe okunuşu Bakara’dan Nâs’a kadar uygulamanın yerel `quran-readings.json` verisiyle sunulur. Dosya 114 sure ve 6236 ayeti kapsar; yazılı okunuş tecvid eğitiminin veya hocadan öğrenmenin yerine geçmez.
- Arapça mushaf ve Türkçe okunuş aynı ekranda, ayrı ve belirgin panellerde sunulur. Türkçe bölüm 30 cüz olarak gruplanır; Arapça görünümde harekeler ve mushaf durak işaretleri korunur. Arka plan deseni tüm sayfalarda düşük kontrastta tutularak metinlerin okunabilirliği korunur.
- Türkçe okunuş verisi Açık Kuran verisiyle hazırlanmış Kitab projesinin Latin okunuş dosyalarından derlenmiştir; `quran-readings.json` bu uygulamada çevrim dışı kullanılmak üzere yerelleştirilmiştir.
- Tilavet kayıtları Abdülbasit Abdussamed'in Murattal okuması olarak `cdn.islamic.network/quran/audio-surah/128/ar.abdulbasitmurattal/` üzerinden yüklenir.
- Vakitler ve surelerin tamamı için internet bağlantısı gerekir. Namaz/oruç takip verileri yalnızca kullanılan tarayıcıda saklanır.
