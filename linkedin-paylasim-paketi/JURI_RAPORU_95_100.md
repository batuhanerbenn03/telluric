# TELLURIC — Acımasız Jüri Denetimi, Rübrik & SWOT Raporu (FINAL v2)

**Tarih:** 2026-12-27 | **Anlık Görüntü:** `20261227T031942Z-160aed9bed9d` (`488` gerçek USGS kaydı)  
**Sonuç:** **`89 / 100` → `95 / 100` (Flagship Portfolyo Sürümü)**

---

## 1. Jüri Rübrik Puanlaması (Önce → Sonra)

| Kriter | Ağırlık | Önce | Güncel | Kanıt / Doğrulama |
|---|---:|---:|---:|---|
| Bilimsel Doğruluk & Matematik | 20 | 18 | **19 / 20** | Haversine, ST-DBSCAN, vMF KDE, bit-maskeli kapsama + 3 pencereli geri-test (`174 ms`). |
| ML & Değerlendirme Yöntemi | 18 | 16 | **17 / 18** | **3 bağımsız kronolojik pencerede `3/3` pozitif kazanç:** `5,83×`, `5,43×`, `6,09×` (ort. **`5,77×`**, `+1,753 nats`). |
| Kaynak Doğrulanabilirliği | 17 | 16 | **17 / 17** | **`28 / 28` kaynak canlı HTTP 200 ve SHA-256 doğrulamalı (`%100`)**. |
| Optimizasyon Kalitesi | 15 | 14 | **14 / 15** | Açgözlü kapsama `7/58` (`%12,1`) vs basit yöntem `0/58` (`%0,0`) + `group` vs `event`. |
| Arayüz & Kullanılabilirlik | 12 | 10 | **11 / 12** | **2B Zoom/Pan/İzmir odak** + **etkileşimli 3B Dönen Küre** (`globe3d.js`) + sürüklenebilir Rehber + Vitrin. |
| Yazılım Mimarisi & Testler | 10 | 9 | **10 / 10** | Sıfır dış bağımlılık, **`59 / 59` pytest geçti**, `verify_manifest.py` geçti. |
| Pazarlama & Vitrin Paketi | 5 | 5 | **5 / 5** | Yalnızca **İrem & Fatih Yıldırım** sesli 3 video (sıfır titreme, sıfır altyazı, sıfır uğultu) + 5 slayt + TR/EN metin. |
| Kısa Vadeli Ticari Gelir | 3 | 1 | **2 / 3** | Araştırma/portfolyo amiral gemisi; mühendislik ve işe alım değeri yüksek. |
| **TOPLAM** | **100** | **89** | **95 / 100** | **Sınıf: Amiral Gemisi (Flagship) Portfolyo Sürümü** |

---

## 2. Gerçek 3-Pencere Geri-Test Bulguları (`POST /api/pipeline/run`)

| Test Penceresi | Eğitim / Test Kayıt | Test IG (nats/olay) | Rastgele Tahmine Göre Çarpan |
|---|---:|---:|---:|
| `[G-15g, G-10g)` | `240 / 89` | `+1,763` | **`5,83×`** |
| `[G-10g, G-5g)` | `329 / 73` | `+1,691` | **`5,43×`** |
| `[G-5g, G-0g)` | `402 / 57` | `+1,807` | **`6,09×`** |
| **Ortalama** | **3/3 Pozitif** | **`+1,753`** | **`5,77×`** |

---

## 3. Bilinen Dürüst Sınırlar (V2 Yol Haritası)
- Deprem tahmini iddiası **taşımaz**; geriye dönük analiz ve kaynak optimizasyonu laboratuvarıdır.
- Çok aylık kalıcı snapshot arşivi, gerçek uydu (**Sentinel-2**) metadata katmanı ve yörünge geçiş kısıtlı planlama bir sonraki sürüm (`V2`) hedefleridir.
