export const TR = {
  brand: {
    name: "TELLURIC",
    fullTitle: "TELLURIC — Küresel Sismik Zekâ Laboratuvarı",
    tagline: "Gezegeni gözlemle. Örüntüleri öğren. Bir sonraki gözlemi optimize et.",
    version: "v1.0.0",
    headerMeta: "Gözlem verisi · UTC"
  },
  nav: {
    story: { label: "3B Hikâye", code: "", hint: "Kaydırarak keşfet" },
    explore: { label: "Analiz Lab", code: "", hint: "Gutenberg-Richter, Omori" },
    observatory: { label: "Gözlemevi", code: "", hint: "Genel bakış" },
    strata: { label: "STRATA", code: "01", hint: "Kümeleri bul" },
    orbit: { label: "ORBIT", code: "02", hint: "Modeli sına" },
    aperture: { label: "APERTURE", code: "03", hint: "Sensör planla" },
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
    eyebrow: "KÜRESEL GÖZLEMEVİ · 488 GERÇEK DEPREM",
    title: "Sınırlı bütçeyle en çok depremi nerede yakalarız?",
    lead: "Deprem tahmini yapmaz. Gerçek USGS verisinden benzer depremleri gruplar (STRATA), geçmişin yenileri ne kadar açıkladığını ölçer (ORBIT) ve 8 sensörü en verimli noktalara koyar (APERTURE).",
    kpis: {
      count: "Gerçek deprem kaydı",
      maxMag: "En büyük şiddet",
      nearestIzmir: "İzmir’e en yakın",
      dataTime: "Son veri zamanı"
    },
    selectedEvent: "SEÇİLİ KAYIT",
    noEventSelected: "Detay görmek için haritadan herhangi bir noktaya tıkla.",
    latestEvent: "SON DEPREM",
    izmirFocus: "İZMİR REFERANS NOKTASI",
    timelineTitle: "GÜNLÜK DEPREM SAYISI",
    timelineHint: "Günlük UTC deprem sayısı. Sadece o günü görmek için bir çubuğa tıkla."
  },
  journey: [
    {
      code: "01",
      key: "strata",
      route: "#/strata",
      title: "STRATA",
      question: "Aynı aileden depremler hangileri?",
      summary: "Birbirine hem mesafe hem zaman olarak yakın depremleri renkli gruplara ayırır."
    },
    {
      code: "02",
      key: "orbit",
      route: "#/orbit",
      title: "ORBIT",
      question: "Geçmiş veri yenilerini açıklıyor mu?",
      summary: "Önceki günlerden harita çıkarır, hiç görmediği yeni depremlerde kaç kat isabetli olduğunu ölçer."
    },
    {
      code: "03",
      key: "aperture",
      route: "#/aperture",
      title: "APERTURE",
      question: "8 sensörü nereye koymalıyım?",
      summary: "Sensörleri aynı yere yığmak yerine en çok depremi yakalayacak noktalara dağıtır."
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
    eyebrow: "01 / STRATA · GRUPLAMA",
    title: "Birbirine yakın depremler nerede toplanıyor?",
    lead: "Aşağıdaki kaydırıcılarla 'ne kadar yakın?' kuralını değiştir, kümelerin haritada anında nasıl değiştiğini gör.",
    warning: "Bu gruplar sadece seçtiğin mesafe ve saat aralığına göre yapılan matematiksel kümelerdir; her grubun fiziksel artçı dizisi olduğu garanti edilmez.",
    settingsTitle: "GRUPLAMA AYARLARI",
    scenarios: [
      { id: "narrow", label: "Sıkı (yakın)", eps_km: 50, eps_hours: 24, min_samples: 4 },
      { id: "balanced", label: "Dengeli", eps_km: 100, eps_hours: 48, min_samples: 4 },
      { id: "wide", label: "Geniş (uzak)", eps_km: 200, eps_hours: 96, min_samples: 4 },
      { id: "custom", label: "Özel", eps_km: null, eps_hours: null, min_samples: null }
    ],
    labels: {
      epsKm: "Mesafe sınırı (km)",
      epsHours: "Zaman sınırı (saat)",
      minSamples: "En az kaç deprem?",
      minMag: "En küçük şiddet",
      showNoise: "Tekil (grupsuz) noktalar",
      showReps: "Merkez noktalar",
      displayMode: "Görünüm",
      modeClusters: "Gruplar",
      modeEvents: "Tek tek"
    },
    kpis: {
      clusters: "Bulunan grup",
      core: "Ana üye",
      border: "Kenar üye",
      noise: "Tekil kalan"
    },
    sizeChartTitle: "Grup büyüklükleri",
    tableTitle: "Grup ayrıntıları"
  },
  orbit: {
    eyebrow: "02 / ORBIT · MODEL TESTİ",
    title: "Geçmiş depremler, yenilerini kaç kat iyi yakalıyor?",
    lead: "Eski kayıtlardan bir olasılık haritası çıkarır, hiç görmediği yeni depremlerle dürüstçe test eder.",
    mapLabel: "Tahmini yoğunluk haritası",
    densityLegendLabel: "Rastgele tahmine göre yoğunluk (log)",
    controlsTitle: "TEST AYARLARI",
    weightsLabel: "Nasıl saysın?",
    weightEvent: "Her deprem eşit",
    weightGroup: "Her grup eşit",
    replayLabel: "Veri temizliği",
    replayOrigin: "Tüm kayıtlar",
    replayFiltered: "Sonradan düzeltilenleri çıkar",
    densityLayerLabel: "Haritada yoğunluk",
    testEventsLabel: "Yeni test depremleri",
    matrixTitle: "Ayar deneme tablosu (κ × α)",
    resultsTitle: "Test sonucu",
    revisionTitle: "VERİ YANLILIĞI UYARISI",
    revisionBody: "Eski dönemdeki bazı kayıtlar, test dönemi başladıktan sonra güncellenmiştir. İkinci seçeneğe tıklayıp farkı görebilirsin.",
    revisionUpdated: "Sonradan düzeltilen",
    revisionTotal: "Eski (eğitim) kayıt",
    explanation: "Sıfırın üstündeki her değer, modelin hiç görmediği yeni depremlerde rastgele tahminden daha isabetli olduğunu gösterir.",
    explanationCaveat: "Deprem tahmini değildir; geçmiş verinin açıklayıcılık testidir."
  },
  aperture: {
    eyebrow: "03 / APERTURE · SENSÖR PLANI",
    title: "Elimde 8 sensör olsa nereye koyarım?",
    lead: "Akıllı yerleşim tüm sensörleri tek noktaya yığmaz; en çok yeni depremi yakalayacak yerleri seçer.",
    warning: "Buradaki halkalar gerçek uydu yörüngesi değil; bütçeyi karşılaştırmak için çizilen planlama alanlarıdır.",
    controlsTitle: "SENSÖR BÜTÇESİ",
    radiusLabel: "Sensör menzili (km)",
    targetModeLabel: "Neyi hedeflesin?",
    targetEvent: "Tekil deprem",
    targetGroup: "Deprem grubu",
    strategyLabel: "Yerleşim yöntemi",
    strategyCoverage: "Akıllı kapsama",
    strategyDensity: "Basit yoğunluk",
    showWindows: "Sensör halkaları",
    showTrain: "Eski depremler",
    showTest: "Yeni (test) depremler",
    marginalTitle: "HER SENSÖRÜN KATKISI",
    comparisonTitle: "AKILLI vs. BASİT KARŞILAŞTIRMA",
    tableTitle: "SEÇİLEN SENSÖR NOKTALARI",
    inSampleDisclosure: "Basit yoğunluk yöntemi yalnızca eski veriyle kıyaslama amaçlı hesaplanır."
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
