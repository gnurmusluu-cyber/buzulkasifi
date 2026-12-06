# 🐧 Buzul Kâşifi: Veri Türleri Macerası

9. sınıf öğrencilerinin **Veri Türleri** konusunu eğlenerek tekrar etmesi için tasarlanmış, gerçek zamanlı çok oyunculu, 2.5D/SVG animasyonlu eğitsel web uygulaması. Üyelik gerektirmez; farklı ağlardan ve bilgisayarlardan aynı anda oynanabilir.

## 🚀 Hızlı Başlatma

Uygulama sıfır derleme (`zero-build`) mimarisiyle hazırlanmıştır:

- Doğrudan `index.html` dosyasına çift tıklayarak açabilir veya
- Yerel sunucu ile çalıştırabilirsiniz:
  ```bash
  python3 -m http.server 8000
  ```
  Ardından tarayıcıda `http://localhost:8000` adresini açın.

## ☁️ Gerçek Zamanlı Çok Oyunculu Kurulum (Firebase Realtime Database)

Farklı ağlardan ve bilgisayarlardan tüm sınıfın milisaniyeler içinde senkronize olması için ücretsiz bir Firebase Realtime Database bağlayabilirsiniz:

1. [Firebase Console](https://console.firebase.google.com/) üzerinde yeni bir proje oluşturun.
2. **Build → Realtime Database → Create Database** adımlarını izleyin (Test modunda başlatın).
3. Veritabanı URL'nizi kopyalayın (ör. `https://buzul-kasifi-default-rtdb.europe-west1.firebasedatabase.app`).
4. İki yöntemden biriyle bağlayın:
   - **Yöntem A (Öğretmen Panelinden — En Hızlı):** Uygulamada **Öğretmen Paneli** (`PIN: gg1234`) → alt kısımdaki **Bulut Bağlantısı** kutusuna URL'yi yapıştırın → **Buluta Bağlan** → **Öğrenci Linkini Kopyala** butonuna tıklayıp linki sınıfla paylaşın!
   - **Yöntem B (Kalıcı Dosya Ayarı):** `js/config.js` dosyasındaki `FIREBASE.databaseURL` alanına URL'nizi yazın ve klasörü GitHub Pages / Netlify / Vercel üzerine yükleyin.

### Önerilen Firebase Realtime Database Kuralları
```json
{
  "rules": {
    "rooms": {
      "$roomId": {
        ".read": true,
        ".write": true
      }
    }
  }
}
```

## 👩‍🏫 Öğretmen Kontrol Paneli (`PIN: gg1234`)

- Üst bardaki **Öğretmen Paneli** butonundan veya doğrudan `?teacher=1` adresiyle ayrı bir sekmeden açılabilir.
- **Projeksiyon Modu:** Tam ekran akıllı tahta / projeksiyon görünümü.
- **Canlı Buz Gölü Haritası:** Tüm sınıfın 12 buz adımı üzerindeki ilerlemesini, kalan canlarını ve skorlarını anlık izleyin.
- **Zorlanılan Veri Türü Analizi:** Sınıfın en çok hata yaptığı veri türünü otomatik gösterir.
- **Tek Tuşla Sıfırlama:** Şube verilerini tek tıkla temizler.
- **Demo Sınıf Ekle:** Ders öncesinde canlı projeksiyon görünümünü test etmek için simüle öğrenciler ekler.

## 🎮 Öne Çıkan Özellikler

- **Penguen Karakter Stüdyosu:** 5 tüy rengi, 5 şapka, 4 gözlük, 4 boyun aksesuarı + nefes alma, göz kırpma ve kanat çırpma animasyonları.
- **Sinematik Animasyonlar:** Doğru cevapta takla atarak zıplama, buz kristalleri ve kombo aurası; yanlış cevapta kırmızı çatlaklar, buzun parçalanması, suya düşüş ve etrafta hızla dönen **3 köpek balığı yüzgeci**!
- **36 Soruluk Zengin Havuz (6 Veri Türü):** Her öğrenciye dengeli 12 rastgele soru ve yanlış adımda 1 cümlelik pedagojik *"Neden Yanlıştı?"* ipucu kartı.
- **Oyunlaştırma:** 3 can hakkı, x2/x3 kombo çarpanı, 2 özel güç (**Buz Radarı 50:50** ve **Buzul Kalkanı**), 4 otomatik rozet (**Kusursuz Kâşif**, **Şimşek Penguen**, **Kombo Ustası**, **Köpek Balığı Terbiyecisi**).
- **Web Audio API:** Harici dosya gerektirmeyen dinamik kutup müziği ve tüm oyun ses efektleri.
