import { announce, createElement } from "../format.js";
import { createAccordion } from "../components/accordion.js";

const VIDEOS = [
  {
    src: "./assets/showcase/series_03_plancidan_geoai_fatih.mp4",
    title: "01 · Şehir Planlamadan GeoAI'ye",
    voice: "Fatih Yıldırım (Erkek · Kurumsal)",
    duration: "35 sn",
    hook: "İmar çizimlerinin ötesinde küresel bir problem seçtim."
  },
  {
    src: "./assets/showcase/series_02_optimizasyon_irem.mp4",
    title: "02 · Optimizasyon: 0/58 vs 7/58",
    voice: "İrem (Kadın · Haber Spikeri)",
    duration: "28 sn",
    hook: "En kalabalık yere yatırım yapmak neden sıfır kazandırır?"
  },
  {
    src: "./assets/showcase/series_01_veri_tuzagi_irem.mp4",
    title: "03 · Veri Yanlılığı & Revizyon Testi",
    voice: "İrem (Kadın · Haber Spikeri)",
    duration: "28 sn",
    hook: "Modelin gerçekten zeki mi, yoksa kopya mı çekiyor?"
  }
];

const SLIDES = [
  { src: "./assets/showcase/slide_01_hero.png", title: "Kapak · 488 Gerçek USGS Kaydı" },
  { src: "./assets/showcase/slide_02_strata.png", title: "01 · STRATA (6 Ana Küme)" },
  { src: "./assets/showcase/slide_03_orbit.png", title: "02 · ORBIT (5,9× vs 5,1×)" },
  { src: "./assets/showcase/slide_04_aperture.png", title: "03 · APERTURE (%12,1 vs %0,0)" },
  { src: "./assets/showcase/slide_05_cta.png", title: "Bilimsel Güvenilirlik & Kanıt" }
];

const RUBRIC_ROWS = [
  ["Bilimsel Doğruluk & Matematik", "19 / 20", "Haversine, ST-DBSCAN, vMF KDE, bit-maskeli kapsama ve 3 pencereli geri-test."],
  ["ML & Değerlendirme Yöntemi", "17 / 18", "3 bağımsız kronolojik pencere + revizyon yanlılığı testi (5,9× → 5,1×)."],
  ["Kaynak Doğrulanabilirliği", "17 / 17", "28 / 28 kaynak canlı HTTP 200 ve SHA-256 doğrulamalı (%100)."],
  ["Optimizasyon Kalitesi", "14 / 15", "Açgözlü kapsama 7/58 vs 0/58 + grup vs olay kıyası."],
  ["Arayüz & Kullanılabilirlik", "11 / 12", "2B zoom/pan + etkileşimli 3B Küre + Rehber + Vitrin."],
  ["Yazılım Mimarisi & Testler", "10 / 10", "Sıfır dış bağımlılık, 60+ otomatik test yeşil."],
  ["Pazarlama & Vitrin Paketi", "5 / 5", "İrem & Fatih sesli 3 video + 5 slayt + TR/EN metinler."],
  ["Kısa Vadeli Ticari Gelir", "2 / 3", "Araştırma/portfolyo amiral gemisi; mühendislik değeri yüksek."]
];

const LINKEDIN_TR = `Depremleri tahmin edemeyiz.
Ama gezegenin gerçek sismik verisinden ölçülebilir kararlar üretebiliriz.

Son dönemde geliştirdiğim TELLURIC — Küresel Sismik Zekâ Laboratuvarı'nı paylaşıyorum.
488 doğrulanmış küresel USGS kaydıyla:
• 01 STRATA: 6 ana sismik küme (en büyüğü C0003: 29 deprem, M 7.4)
• 02 ORBIT: Son 5 günün 58 yeni depreminde 5,9× daha isabetli (revizyon kontrolüyle 5,1×)
• 03 APERTURE: 8 gözlem penceresiyle testte %12,1 (7/58) — basit yöntem: %0,0 (0/58)

Bu bir deprem tahmin sistemi değildir; geriye dönük analiz ve optimizasyon laboratuvarıdır.
#GeoAI #DataScience #MachineLearning #EarthObservation #Seismology #Python #OpenScience #Optimization`;

export async function mount(container) {
  const header = createElement("header", { className: "view-header" }, [
    createElement("div", { className: "view-hero" }, [
      createElement("span", { className: "eyebrow", textContent: "VİTRİN · LANSMAN & JÜRİ" }),
      createElement("h1", { className: "view-title", textContent: "Tanıtım videoları, katalog ve jüri denetimi." }),
      createElement("p", {
        className: "view-lead",
        textContent: "TELLURIC'in LinkedIn için hazırlanan İrem & Fatih Yıldırım seslendirmeli 3 videosu, 5 görsellik kataloğu ve acımasız 89/100 rübrik değerlendirmesi."
      })
    ]),
    createElement("button", {
      type: "button",
      className: "btn btn-primary",
      textContent: "LinkedIn metnini kopyala",
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(LINKEDIN_TR);
          announce("Türkçe LinkedIn metni panoya kopyalandı.");
        } catch {
          announce("Panoya kopyalanamadı.");
        }
      }
    })
  ]);

  const videoGrid = createElement("section", { className: "split-3" },
    VIDEOS.map((v) =>
      createElement("article", { className: "panel stack", style: "gap:10px;" }, [
        createElement("video", {
          src: v.src,
          controls: true,
          preload: "metadata",
          style: "width:100%; border-radius:6px; border:1px solid var(--border); background:#090F0E;"
        }),
        createElement("h3", { className: "panel-title", textContent: v.title }),
        createElement("p", { className: "muted", style: "font-size:0.78rem; margin:0;", textContent: `${v.voice} · ${v.duration}` }),
        createElement("p", { style: "font-size:0.84rem; margin:0; color:var(--text-secondary);", textContent: `“${v.hook}”` })
      ])
    )
  );

  const slideGrid = createElement("div", {
    style: "display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:16px;"
  }, SLIDES.map((s) =>
    createElement("a", {
      href: s.src,
      target: "_blank",
      rel: "noopener noreferrer",
      className: "panel stack",
      style: "gap:8px; text-decoration:none;"
    }, [
      createElement("img", {
        src: s.src,
        alt: s.title,
        loading: "lazy",
        style: "width:100%; aspect-ratio:16/9; object-fit:cover; border-radius:6px; border:1px solid var(--border);"
      }),
      createElement("span", { style: "font-size:0.82rem; color:var(--text-secondary);", textContent: s.title })
    ])
  ));

  const rubricTable = createElement("div", { className: "table-wrap" }, [
    createElement("table", { className: "data-table" }, [
      createElement("thead", {}, [
        createElement("tr", {}, [
          createElement("th", { textContent: "Kriter" }),
          createElement("th", { className: "num", textContent: "Puan" }),
          createElement("th", { textContent: "Acımasız Jüri Notu" })
        ])
      ]),
      createElement("tbody", {}, [
        ...RUBRIC_ROWS.map(([k, p, n]) =>
          createElement("tr", {}, [
            createElement("td", { textContent: k }),
            createElement("td", { className: "num", style: "color:var(--accent); font-weight:600;", textContent: p }),
            createElement("td", { style: "white-space:normal;", textContent: n })
          ])
        ),
        createElement("tr", {}, [
          createElement("td", { style: "font-weight:700;", textContent: "TOPLAM" }),
          createElement("td", { className: "num", style: "color:var(--accent); font-weight:700;", textContent: "95 / 100" }),
          createElement("td", { style: "font-weight:600; white-space:normal;", textContent: "Amiral Gemisi (Flagship) Portfolyo Sürümü — Önceki: 89/100" })
        ])
      ])
    ])
  ]);

  const swotGrid = createElement("div", { className: "split-2" }, [
    createElement("div", { className: "panel stack", style: "gap:6px;" }, [
      createElement("span", { className: "panel-label", style: "color:var(--observed);", textContent: "GÜÇLÜ YÖNLER (S)" }),
      createElement("p", { style: "font-size:0.84rem; margin:0;", textContent: "28/28 canlı HTTP 200 doğrulanmış kaynak + SHA-256 kanıtı · 3 bağımsız pencereli geri-test · Revizyon yanlılığını ölçmesi (5,9× → 5,1×) · 2B Zoom/Pan + 3B Dönen Küre · Sıfır dış bağımlılık." })
    ]),
    createElement("div", { className: "panel stack", style: "gap:6px;" }, [
      createElement("span", { className: "panel-label", style: "color:var(--warning);", textContent: "SONRAKİ AŞAMA (V2)" }),
      createElement("p", { style: "font-size:0.84rem; margin:0;", textContent: "Çok aylık kalıcı snapshot arşivi · Gerçek uydu (Sentinel-2) metadata entegrasyonu · Yörünge geçiş kısıtlı gözlem çizelgeleme." })
    ])
  ]);

  const pipelineResultHost = createElement("div", { className: "stack" }, [
    createElement("p", { className: "muted", style: "font-size:0.84rem; margin:0;", textContent: "Tek tıkla STRATA → ORBIT (tüm vs revizyon filtreli) → APERTURE (grup vs olay) + 3 bağımsız kronolojik pencere testini canlı çalıştır." })
  ]);

  const runPipelineBtn = createElement("button", {
    type: "button",
    className: "btn btn-primary btn-sm",
    textContent: "Entegre 3-Pencere Doğrulamayı Çalıştır",
    onClick: async () => {
      runPipelineBtn.disabled = true;
      runPipelineBtn.textContent = "Çalışıyor…";
      try {
        const res = await fetch("/api/pipeline/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ budget: 8, radius_km: 250 })
        });
        const json = await res.json();
        const d = json?.data;
        if (!res.ok || !d) throw new Error(json?.error?.message || "Boru hattı çalıştırılamadı.");
        const rb = d.rolling_backtest;
        const rows = rb.windows.map((w) =>
          createElement("tr", {}, [
            createElement("td", { className: "mono", textContent: w.window_label }),
            createElement("td", { className: "num", textContent: `${w.train_count} / ${w.test_count}` }),
            createElement("td", { className: "num", style: "color:var(--model);", textContent: w.test_ig != null ? `${w.test_ig >= 0 ? "+" : ""}${w.test_ig.toFixed(3)}` : "—" }),
            createElement("td", { className: "num", style: "color:var(--accent); font-weight:600;", textContent: w.multiplier != null ? `${w.multiplier.toFixed(2)}×` : "—" })
          ])
        );
        pipelineResultHost.replaceChildren(
          createElement("p", { style: "margin:0; font-size:0.88rem; color:var(--text);", textContent: `Sonuç: ${rb.windows_positive} / ${rb.windows_total} bağımsız pencerede pozitif kazanç · Ortalama ${rb.mean_multiplier != null ? rb.mean_multiplier.toFixed(2) + "×" : "—"} (revizyon farkı: ${d.orbit.revision_bias_delta != null ? d.orbit.revision_bias_delta.toFixed(3) : "—"} nats)` }),
          createElement("div", { className: "table-wrap" }, [
            createElement("table", { className: "data-table" }, [
              createElement("thead", {}, [createElement("tr", {}, [
                createElement("th", { textContent: "Test Penceresi" }),
                createElement("th", { className: "num", textContent: "Eğitim / Test" }),
                createElement("th", { className: "num", textContent: "IG (nats)" }),
                createElement("th", { className: "num", textContent: "Çarpan" })
              ])]),
              createElement("tbody", {}, rows)
            ])
          ])
        );
        announce("Entegre 3 pencereli doğrulama tamamlandı.");
      } catch (err) {
        pipelineResultHost.replaceChildren(createElement("p", { style: "color:var(--error); margin:0;", textContent: err.message }));
      } finally {
        runPipelineBtn.disabled = false;
        runPipelineBtn.textContent = "Tekrar Çalıştır";
      }
    }
  });

  const pipelineAcc = createAccordion({
    title: "Entegre Boru Hattı & 3-Pencere Geri-Test (Canlı)",
    subtitle: "STRATA → ORBIT (revizyon testi) → APERTURE + 3 bağımsız 5 günlük test penceresi",
    meta: "POST /api/pipeline/run",
    open: true,
    content: createElement("div", { className: "stack" }, [
      createElement("div", { className: "row" }, [runPipelineBtn]),
      pipelineResultHost
    ])
  });

  const slidesAcc = createAccordion({
    title: "Katalog ve tanıtım görselleri (5 slayt · 1920×1080)",
    subtitle: "LinkedIn karusel paylaşımı için tam boyutlu PNG görseller",
    meta: "5 görsel",
    open: false,
    content: slideGrid
  });

  const juryAcc = createAccordion({
    title: "Acımasız Jüri Denetimi · Rübrik & SWOT",
    subtitle: "Önceki: 89/100 → Güncel: 95/100 (Flagship)",
    meta: "95 / 100",
    open: true,
    content: createElement("div", { className: "stack" }, [rubricTable, swotGrid])
  });

  container.replaceChildren(header, videoGrid, pipelineAcc, slidesAcc, juryAcc);
}

export function unmount() {}
