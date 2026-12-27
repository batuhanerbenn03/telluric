# TELLURIC — LinkedIn Lansman Metni (Türkçe · Final)

Video (`telluric_linkedin_v3_final.mp4`) ile doğrudan paylaşmak için hazır.

---

Depremleri tahmin edemeyiz.
Ama gezegenin gerçek sismik verisinden ölçülebilir kararlar üretebiliriz.

Son dönemde geliştirdiğim **TELLURIC — Küresel Sismik Zekâ Laboratuvarı**’nı paylaşıyorum.

Amaç basit ama iddialı: uluslararası açık deprem kataloğunu (**USGS M4.5+**, bugün **488** doğrulanmış kayıt) **tekrarlanabilir, şeffaf ve kaynak-kanıtlı** bir analiz hattına dönüştürmek.

Sistem üç birbirine bağlı araştırma modülünden oluşuyor:

**01 · STRATA — Mekânsal-Zamansal Kümeleme (ST-DBSCAN)**
Birbirine yakın mesafe ve zamanda gerçekleşen depremleri deterministik olarak gruplar.
→ Bugünkü gerçek veride **6 ana sismik küme** (`432` ayrı grup). En büyüğü **`C0003`**: **29 deprem**, max **M 7.4**, süre **90,5 saat**.

**02 · ORBIT — Küresel Olasılık Yoğunluğu (von Mises–Fisher KDE)**
Modeli yalnızca geçmiş veride eğitir; **hiç görmediği son 5 günün 58 depremiyle** dürüstçe sınar.
→ Sonuç: rastgele tahmine göre **`5,9× daha isabetli`** (`+1,768 nats/olay`).
→ **Revizyon kontrolü:** Test başladıktan sonra güncellenen **89** kayıt dışlandığında skor **`5,1×`**’e (`+1,630 nats/olay`) iner — yani katalog güncellemelerinin yarattığı yanlılığı doğrudan ölçer.

**03 · APERTURE — Bütçe Kısıtlı Gözlem Planlaması (Maksimum Kapsama)**
Sınırlı **8 gözlem penceresiyle** nereyi izlemeliyiz?
→ Basit yoğunluk yöntemi testteki yeni depremlerin **`%0,0`’ını (`0/58`)** yakalarken, açgözlü kapsama optimizasyonu **`%12,1`’ini (`7/58`)** yakaladı *(eğitim: `84/354` vs `14/354`)*.

**Bilimsel standartlarımız:**
- Her metriğin, grafiğin ve harita katmanının arkasında tıklanabilir kaynak izi, lisans ve **SHA-256 doğrulama özeti** bulunur.
- Tüm matematiksel değişmezler ve veri bütünlüğü **58 otomatik testle** doğrulanmıştır.
- Açık sınır: TELLURIC bir **deprem tahmin sistemi değildir**; geriye dönük analiz ve optimizasyon laboratuvarıdır.

Şehir ve Bölge Planlama disiplininin mekânsal düşünme gücünü **GeoAI, olasılıksal modelleme ve yer gözlemi mühendisliğine** taşımaya devam ediyorum.

Görüş, öneri ve teknik eleştirilerinizi yorumlarda bekliyorum.

#GeoAI #DataScience #MachineLearning #EarthObservation #Seismology #SpatialAnalytics #Python #OpenScience #Optimization #Izmir
