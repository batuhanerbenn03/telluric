export const TR = {
  brand: {
    name: "TELLURIC",
    fullTitle: "TELLURIC — Küresel Sismik Zekâ Laboratuvarı",
    tagline: "Gezegeni gözlemle. Örüntüleri öğren. Bir sonraki gözlemi optimize et.",
    version: "v1.0.0",
    headerMeta: "Gözlem verisi · UTC"
  },
  nav: {
    observatory: { label: "Gözlemevi", code: "", hint: "Genel bakış" },
    strata: { label: "STRATA", code: "01", hint: "Kümeleri bul" },
    orbit: { label: "ORBIT", code: "02", hint: "Modeli sına" },
    aperture: { label: "APERTURE", code: "03", hint: "Sensör planla" },
    showcase: { label: "Vitrin", code: "", hint: "Video & Jüri" },
    experiments: { label: "Deneyler", code: "", hint: "İndirilebilir arşiv" },
    sources: { label: "Kaynaklar", code: "", hint: "28 doğrulanmış kayıt" },
    methods: { label: "Yöntemler", code: "", hint: "Formüller ve sınırlar" }
  },
  actions: {
    refresh: "Verileri yenile",
    refreshing: "Yenileniyor…",
    startExperiment: "Deney başlat",
    analyze: "Analiz et",
    runModel: "Modeli çalıştır",
    runSensitivity: "Duyarlılık analizini çalıştır",
    optimize: "Optimize et",
    copy: "Kopyala",
    copied: "SHA-256 doğrulama özeti panoya kopyalandı.",
    copyFailed: "Panoya kopyalanamadı.",
    openPrimary: "Birincil kaynağı aç ↗",
    openUsgs: "USGS kaydını aç ↗",
    downloadExperiment: "Deney kaydını indir",
    downloadCsv: "CSV indir",
    resetFilter: "Filtreyi sıfırla",
    verify: "Bütünlüğü doğrula",
    close: "Kapat",
    tutorial: "Rehber",
    inspectSource: "Veri kaynağını ve hesaplama yöntemini incele",
    showTable: "Erişilebilir veri tablosunu göster"
  },
  states: {
    verified: { label: "Doğrulanmış kayıt", cls: "state-pill--verified", shape: "circle" },
    derived: { label: "Hesaplanan değer", cls: "state-pill--derived", shape: "diamond" },
    experimental: { label: "Deney parametresi", cls: "state-pill--experimental", shape: "square" },
    cached: { label: "Kayıtlı veri", cls: "state-pill--cached", shape: "circle" },
    expired: { label: "Güncelliğini yitirmiş veri", cls: "state-pill--expired", shape: "square" },
    failed: { label: "Veri alınamadı", cls: "state-pill--error", shape: "square" },
    unavailable: { label: "Veri alınamadı", cls: "state-pill--error", shape: "square" },
    pending: { label: "Doğrulama bekleniyor", cls: "state-pill--pending", shape: "circle" }
  },
  common: {
    loading: "Veriler yükleniyor…",
    calculating: "Hesaplanıyor…",
    empty: "Gösterilecek kayıt bulunamadı.",
    noSnapshot: "Henüz doğrulanmış yerel katalog anlık görüntüsü yok.",
    missingBasemap: "Harita altlığı eksik — yalnızca enlem/boylam ızgarası gösteriliyor.",
    missingValue: "—",
    on: "Açık",
    off: "Kapalı",
    localFile: "Yerel veri dosyası",
    referenceSummary: "Kaynak belge özeti",
    insufficientData: "Bilimsel değerlendirme için yeterli gözlem yok."
  },
  observatory: {
    eyebrow: "KÜRESEL GÖZLEMEVİ",
    title: "Gerçek deprem verisiyle açık bilim laboratuvarı.",
    lead: "Son bir ayın gerçek dünya depremlerini canlı incele: hangilerinin aynı aileden olduğunu bul, geçmiş verinin yenilerini ne kadar açıkladığını ölç ve sınırlı sensör bütçesini en verimli noktalara dağıt.",
    kpis: {
      count: "Kayıtlı deprem",
      maxMag: "En büyük büyüklük",
      nearestIzmir: "İzmir’e en yakın kayıt",
      dataTime: "Veri zamanı"
    },
    selectedEvent: "SEÇİLİ KAYIT",
    noEventSelected: "Ayrıntılarını görmek için haritadan bir kayıt seçin.",
    latestEvent: "SON KAYIT",
    izmirFocus: "İZMİR REFERANS NOKTASI",
    timelineTitle: "ZAMAN ÇİZELGESİ",
    timelineHint: "Günlük UTC deprem sayısı. Kayıtları filtrelemek için bir çubuğa veya aralığa tıklayın."
  },
  journey: [
    {
      code: "01",
      key: "strata",
      route: "#/strata",
      title: "STRATA",
      question: "Hangi depremler aynı aileden?",
      summary: "Birbirine yakın zamanda ve mesafede gerçekleşen depremleri gruplayarak sismik kümeleri görünür kılar."
    },
    {
      code: "02",
      key: "orbit",
      route: "#/orbit",
      title: "ORBIT",
      question: "Geçmiş veri yenilerini ne kadar açıklıyor?",
      summary: "Önceki günlerin haritasını oluşturur ve hiç görmediği sonraki depremler üzerinde ne kadar isabetli olduğunu dürüstçe ölçer."
    },
    {
      code: "03",
      key: "aperture",
      route: "#/aperture",
      title: "APERTURE",
      question: "Sınırlı sensörü nereye koymalıyız?",
      summary: "Az sayıda gözlem penceresiyle en geniş ve en anlamlı deprem bilgisini yakalayacak yerleşim planını çıkarır."
    }
  ],
  faq: [
    {
      question: "Bu bir deprem tahmini mi?",
      answer: "Hayır. TELLURIC bir sonraki depremin ne zaman veya nerede olacağını tahmin etmez. Yalnızca gerçekleşmiş gerçek kayıtlar üzerinde kümeleme, mekânsal yoğunluk ve sensör yerleşimi analizleri yapar."
    },
    {
      question: "Veriler gerçek mi?",
      answer: "Evet. Tüm depremler doğrudan USGS'in herkese açık kataloğundan alınır. Her metriğin yanındaki kaynak rozetine tıklayarak ham kaydı ve SHA-256 doğrulama özetini görebilirsin."
    },
    {
      question: "Çalıştırmak için Colab veya GPU gerekiyor mu?",
      answer: "Hayır. Tüm hesaplamalar doğrudan bilgisayarındaki hafif yerel sunucuda saniyeler içinde tamamlanır. Harici ekran kartı veya bulut hesabı gerekmez."
    },
    {
      question: "Çıktı olarak ne alıyorum?",
      answer: "Çalıştırdığın her deney parametreleri, veri özetleri ve sonuçlarıyla kaydedilir. Deneyler sayfasından bu kayıtları yeniden inceleyebilir, JSON veya CSV olarak indirebilirsin."
    }
  ],
  tutorial: {
    dialogLabel: "İnteraktif rehber",
    promptEyebrow: "KISA TUR",
    promptText: "İlk kez mi geldin? 1 dakikalık rehberle başla.",
    promptStart: "Rehberi başlat",
    promptDismiss: "Kapat",
    analogyLabel: "Basit benzetme",
    whatYouSeeLabel: "Bu ekranda ne görüyorsun?",
    prev: "Önceki",
    next: "İleri",
    finish: "Bitir",
    skip: "Atla",
    close: "Kapat",
    steps: [
      {
        label: "Gözlemevi",
        title: "Tüm dünya kayıtlarına tek bakış",
        analogy: "Burası bir rasathanenin giriş salonu gibi: önce son bir ayda neler olduğunu büyük resimde görüyoruz.",
        bullets: [
          "Dünya haritasında her nokta doğrulanmış gerçek bir depremi temsil eder.",
          "Üstteki özet şerit kayıt sayısını, en büyük depremi ve İzmir’e en yakın olayı gösterir.",
          "Zaman çizelgesindeki bir güne tıklayarak o günün depremlerine odaklanabilirsin."
        ]
      },
      {
        label: "01 / STRATA",
        title: "Birbirine yakın depremleri grupla",
        analogy: "Kalabalık bir sokakta yan yana duran ve aynı anda konuşan insanları ayrı sohbet gruplarına ayırmak gibi düşün.",
        bullets: [
          "Mesafe ve zaman kaydırıcılarıyla komşuluk ölçüsünü kendin değiştirirsin.",
          "Aynı renkteki noktalar seçtiğin kurallara göre aynı kümede yer alan depremlerdir.",
          "Küme dışı kalan noktalar tek başına gerçekleşen olaylardır; silinmez, görünür kalır."
        ]
      },
      {
        label: "02 / ORBIT",
        title: "Geçmiş haritayı gelecekle sına",
        analogy: "Önceki haftaların yağış haritasına bakıp sonraki haftanın yağmurunun gerçekten o bölgelere düşüp düşmediğini kontrol etmek gibi.",
        bullets: [
          "Model yalnızca geçmiş dönem verisiyle eğitilir, sonra hiç görmediği test kayıtlarıyla ölçülür.",
          "Pozitif bilgi kazancı, modelin rastgele tahminden daha iyi bir mekânsal yoğunluk öğrendiğini gösterir.",
          "Bu bir deprem tahmini değildir; yalnızca geçmiş verinin açıklayıcılık gücünü ölçer."
        ]
      },
      {
        label: "03 / APERTURE",
        title: "Sınırlı sensör bütçesini verimli dağıt",
        analogy: "Elinde yalnızca birkaç el feneri varsa, hepsini aynı köşeye tutmak yerine odanın en karanlık ve önemli yerlerine dağıtmak gibidir.",
        bullets: [
          "Seçtiğin bütçe kadar dairesel gözlem penceresi haritaya yerleştirilir.",
          "Kapsama stratejisi, aynı alanı üst üste taramadan en çok hedefe ulaşmaya çalışır.",
          "Pencereler gerçek uydu görevi değil, karşılaştırma için oluşturulmuş planlama alanlarıdır."
        ]
      },
      {
        label: "Kaynaklar",
        title: "Her sayının arkasını doğrula",
        analogy: "Bir laboratuvar defterindeki her ölçümün yanında hangi cihazla ve ne zaman alındığının yazılı olması gibi.",
        bullets: [
          "Kullanılan tüm veri ve yöntem kaynakları burada listelenir.",
          "Her kayıt SHA-256 doğrulama özeti ve HTTP durumuyla izlenebilir.",
          "Deneyler sayfasından yaptığın tüm analizleri arşivleyip indirebilirsin."
        ]
      }
    ]
  },
  strata: {
    eyebrow: "01 / STRATA",
    title: "Depremler nerede ve ne zaman kümeleniyor?",
    lead: "Mekânsal ve zamansal komşulukları değiştirerek katalogdaki örüntüleri keşfet.",
    warning: "Bu kümeler yalnızca seçtiğin mesafe ve zaman aralığına göre yapılan matematiksel gruplamalardır. Her kümenin fiziksel bir artçı deprem dizisi olduğu söylenemez.",
    settingsTitle: "DENEY AYARLARI",
    scenarios: [
      { id: "narrow", label: "Dar komşuluk", eps_km: 50, eps_hours: 24, min_samples: 4 },
      { id: "balanced", label: "Dengeli", eps_km: 100, eps_hours: 48, min_samples: 4 },
      { id: "wide", label: "Geniş komşuluk", eps_km: 200, eps_hours: 96, min_samples: 4 },
      { id: "custom", label: "Özel deney", eps_km: null, eps_hours: null, min_samples: null }
    ],
    labels: {
      epsKm: "Mekânsal komşuluk",
      epsHours: "Zamansal komşuluk",
      minSamples: "Minimum gözlem",
      minMag: "Minimum büyüklük",
      showNoise: "Küme dışı kayıtlar",
      showReps: "Temsilci kayıtlar",
      displayMode: "Gösterim",
      modeClusters: "Kümeler",
      modeEvents: "Kayıtlar"
    },
    kpis: {
      clusters: "Küme sayısı",
      core: "Çekirdek",
      border: "Sınır",
      noise: "Küme dışı"
    },
    sizeChartTitle: "Küme büyüklükleri",
    tableTitle: "Küme ayrıntıları"
  },
  orbit: {
    eyebrow: "02 / ORBIT",
    title: "Geçmiş kayıtlar yeni konumları ne kadar açıklıyor?",
    lead: "Küre üzerinde bir olasılık yoğunluğu öğren ve modeli ayrılmış kayıtlarla değerlendir.",
    mapLabel: "Göreli mekânsal yoğunluk",
    densityLegendLabel: "Tekdüze dağılıma göre log yoğunluk",
    controlsTitle: "MODEL",
    weightsLabel: "Ağırlıklandırma",
    weightEvent: "Her kayıt eşit",
    weightGroup: "Her küme eşit",
    replayLabel: "Katalog sürümü",
    replayOrigin: "Olay zamanına göre",
    replayFiltered: "Sonradan güncellenenleri hariç tut",
    densityLayerLabel: "Yoğunluk katmanı",
    testEventsLabel: "Test kayıtları",
    matrixTitle: "Doğrulama matrisi (κ × α)",
    resultsTitle: "Test sonuçları",
    revisionTitle: "KATALOG GÜNCELLEMELERİ",
    revisionBody: "Eğitim dönemine ait bazı kayıtlar test dönemi başladıktan sonra güncellenmiştir.",
    revisionUpdated: "Sonradan güncellenen kayıtlar",
    revisionTotal: "Eğitim kayıtları",
    explanation: "Bilgi kazancının sıfırdan büyük olması, modelin hiç görmediği test depremlerini rastgele (her yere eşit) bir haritadan daha iyi açıkladığını gösterir.",
    explanationCaveat: "Bu sonuç bir deprem tahmini değildir."
  },
  aperture: {
    eyebrow: "03 / APERTURE",
    title: "Sınırlı gözlem bütçesiyle ne kadar alanı kapsayabilirsin?",
    lead: "Gözlem pencerelerini seç, örtüşmeyi incele ve sonuçları geçmiş kayıtlar üzerinde karşılaştır.",
    warning: "Buradaki gözlem pencereleri yalnızca planlama ve karşılaştırma için çizilen örnek alanlardır. Gerçek uydu yörüngesi veya görev takvimi hesaplanmaz.",
    controlsTitle: "GÖZLEM BÜTÇESİ",
    radiusLabel: "Yarıçap",
    targetModeLabel: "Hedef temsili",
    targetEvent: "Olay",
    targetGroup: "Grup",
    strategyLabel: "Strateji",
    strategyCoverage: "Kapsama",
    strategyDensity: "Yoğunluk",
    showWindows: "Seçili pencereler",
    showTrain: "Geçmiş kayıtlar",
    showTest: "Test kayıtları",
    marginalTitle: "EK KAPSAMA",
    comparisonTitle: "STRATEJİ KARŞILAŞTIRMASI",
    tableTitle: "SEÇİLEN GÖZLEM PENCERELERİ",
    inSampleDisclosure: "Yoğunluk tabanlı kıyaslama yöntemi aynı eğitim kataloğu üzerinde hesaplanır (örneklem içi)."
  },
  experiments: {
    eyebrow: "DENEY ARŞİVİ",
    title: "Tekrarlanabilir deney kayıtları",
    lead: "Her başarılı bilimsel çalışma parametreleri, kaynak özetleri ve sonuçlarıyla değiştirilemez biçimde saklanır."
  },
  sources: {
    eyebrow: "KAYNAK KAYIT DEFTERİ",
    title: "Doğrulanabilir veri ve yöntem kaynakları",
    lead: "Tüm gözlemler, harita geometrileri ve matematiksel referanslar SHA-256 doğrulama özetleri ve HTTP durumlarıyla izlenir."
  },
  methods: {
    eyebrow: "BİLİMSEL YÖNTEMLER",
    title: "Matematiksel formülasyon ve sınırlar",
    lead: "TELLURIC tarafından kullanılan küresel geometri, kümeleme, yönlü yoğunluk ve kapsama optimizasyonu yöntemleri."
  },
  inspector: {
    title: "KAYNAK VE DOĞRULAMA",
    tabs: {
      data: "Veri",
      method: "Yöntem",
      verification: "Doğrulama"
    },
    methodHeading: "HESAPLAMA YÖNTEMİ",
    paramsHeading: "DENEY PARAMETRELERİ",
    noSourceRecord: "Bu kaynak için sunucudan doğrulama kaydı alınamadı."
  }
};

export const MANDATORY_LINEAGE = {
  earthquake_count: { label: "Kayıtlı deprem", data_sources: ["SRC-01"], method_sources: ["SRC-08", "SRC-09"] },
  max_magnitude: { label: "En büyük büyüklük", data_sources: ["SRC-01"], method_sources: ["SRC-09"] },
  izmir_distance: { label: "İzmir uzaklığı", data_sources: ["SRC-01", "SRC-03"], method_sources: ["SRC-11"] },
  country_basemap: { label: "Ülke sınırları altlığı", data_sources: ["SRC-04"], method_sources: ["SRC-22"] },
  cluster_membership: { label: "Küme üyeliği", data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-12", "SRC-13"] },
  cluster_weights: { label: "Küme ağırlıkları", data_sources: ["SRC-01"], method_sources: ["SRC-12", "SRC-13", "SRC-17"] },
  density_map: { label: "Göreli mekânsal yoğunluk", data_sources: ["SRC-01"], method_sources: ["SRC-14", "SRC-15", "SRC-16", "SRC-17", "SRC-18"] },
  validation_heatmap: { label: "Doğrulama matrisi", data_sources: ["SRC-01"], method_sources: ["SRC-14", "SRC-18", "SRC-19"] },
  test_ig: { label: "Test bilgi kazancı", data_sources: ["SRC-01"], method_sources: ["SRC-14", "SRC-18", "SRC-19", "SRC-20"] },
  revision_count: { label: "Katalog güncellemeleri", data_sources: ["SRC-01"], method_sources: ["SRC-09", "SRC-19"] },
  observation_window: { label: "Gözlem penceresi", data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-21"] },
  coverage: { label: "Kapsama oranı", data_sources: ["SRC-01"], method_sources: ["SRC-11", "SRC-21"] },
  approximation_guarantee: { label: "Teorik yaklaşım garantisi", data_sources: [], method_sources: ["SRC-21"] },
  scientific_limitation: { label: "Bilimsel sınırlar", data_sources: [], method_sources: ["SRC-23"] }
};
