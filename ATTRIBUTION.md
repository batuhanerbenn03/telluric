# TELLURIC — Data Sources, Licensing, and Attribution

TELLURIC uses exclusively public, verifiable data sources and scientific references registered in [`config/sources.json`](config/sources.json). No fabricated observations, synthetic catalogs, or unverified mirrors are included in production data.

## Production Data Sources

### SRC-01 & SRC-02 — U.S. Geological Survey (USGS) Earthquake Catalog
- **SRC-01 (M4.5+ Past Month GeoJSON):** `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson`
- **SRC-02 (Latest Catalog Event FDSNWS Query):** `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=1`
- **Publisher:** U.S. Geological Survey (USGS)
- **Rights / Policy:** USGS-authored data are generally in the U.S. public domain, with exceptions for third-party contributed content. Contributor network identifiers (`properties.net`) and event URLs (`properties.url`) are preserved for every event. See [`SRC-07`](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits).
- **Use in TELLURIC:** Retrospective scientific research catalog for STRATA, ORBIT, APERTURE, and Observatory (SRC-01); informational latest-event display (SRC-02). Never combined for statistical analysis.

### SRC-03 — Türkiye Cities Dataset (İzmir Reference Point)
- **URL:** `https://raw.githubusercontent.com/enisbt/turkey-cities/master/cities_en.json`
- **License URL (SRC-05):** `https://raw.githubusercontent.com/enisbt/turkey-cities/master/LICENSE`
- **Publisher:** Enis B. Tuysuz
- **License:** MIT License
- **Notice:** Copyright (c) Enis B. Tuysuz. Redistributed/used in accordance with the MIT License (`SRC-05`).
- **Use in TELLURIC:** Provides the verified İzmir reference point (`plate: "35"`). No synthetic İzmir earthquake catalog is introduced.

### SRC-04 — Natural Earth 1:110m Admin 0 Countries (v5.1.2)
- **URL:** `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_admin_0_countries.geojson`
- **Terms URL (SRC-06):** `https://www.naturalearthdata.com/about/terms-of-use/`
- **Publisher:** Natural Earth
- **License:** Public Domain
- **Notice:** Made with Natural Earth. Free vector and raster map data @ naturalearthdata.com.
- **Use in TELLURIC:** Generalized cartographic context at 1:110 million scale only. Not used for legal, jurisdictional, or high-precision territorial claims.

## Typography Declarations (OFL)

No external font files are bundled or fetched at runtime; CSS specifies system fallbacks alongside these Open Font License (OFL) families whose official metadata records are verified in `config/sources.json`:

- **SRC-26 — Space Grotesk:** `https://raw.githubusercontent.com/google/fonts/main/ofl/spacegrotesk/METADATA.pb` (OFL)
- **SRC-27 — Manrope:** `https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/METADATA.pb` (OFL)
- **SRC-28 — IBM Plex Mono:** `https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexmono/METADATA.pb` (OFL)

## Scientific, Documentation, and Standards References (Citation Only)

Full copies of third-party documentation pages and scholarly PDFs are **not** redistributed or mirrored. TELLURIC stores only verification metadata, SHA-256 digests of retrieved bytes, and assertion results inside `data/evidence/`.

| ID | Reference | Publisher | Use |
|---|---|---|---|
| SRC-07 | [Copyrights and Credits](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits) | USGS | Data rights and third-party exceptions |
| SRC-08 | [GeoJSON Summary Format](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) | USGS | Event schema |
| SRC-09 | [ComCat Event Terms](https://earthquake.usgs.gov/data/comcat/data-eventterms.php) | USGS | Millisecond timestamps and depth conventions |
| SRC-10 | [FDSN Event Web Service](https://earthquake.usgs.gov/fdsnws/event/1/) | USGS | Origin-time ordering |
| SRC-11 | [Haversine Distance](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.pairwise.haversine_distances.html) | scikit-learn | Spherical distance and Earth radius (`6371.0 km`) |
| SRC-12 | [DBSCAN](https://scikit-learn.org/stable/modules/generated/sklearn.cluster.DBSCAN.html) | scikit-learn | Core-point self-inclusion |
| SRC-13 | [ST-DBSCAN Manual](https://cran.r-project.org/web/packages/stdbscan/refman/stdbscan.html) | CRAN / stdbscan authors | Joint spatial-temporal neighborhood (GPL-3.0-or-later docs) |
| SRC-14 | [von Mises–Fisher](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.vonmises_fisher.html) | SciPy | Directional probability density on S² |
| SRC-15 | [Spherical vMF Note](https://www.stat.pitt.edu/sungkyu/software/randvonMisesFisher3.pdf) | University of Pittsburgh / Sungkyu Jung | 3D vMF normalization (citation only) |
| SRC-16 | [Density Estimation](https://scikit-learn.org/stable/modules/density.html) | scikit-learn | Kernel density summation |
| SRC-17 | [Weighted KDE](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.gaussian_kde.html) | SciPy | Sample-weighted density estimation |
| SRC-18 | [LogSumExp](https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.logsumexp.html) | SciPy | Numerically stable log-domain summation |
| SRC-19 | [Model Evaluation](https://scikit-learn.org/stable/modules/cross_validation.html) | scikit-learn | Validation and held-out test separation |
| SRC-20 | [CSEP Evaluation Theory](https://docs.cseptesting.org/getting_started/theory.html) | CSEP / pyCSEP | Log-likelihood ratio / information gain per event |
| SRC-21 | [Covering Problems Notes](https://courses.physics.illinois.edu/cs583/sp2018/Notes/covering.pdf) | University of Illinois / Chandra Chekuri | Greedy maximum coverage and approximation bound (citation only) |
| SRC-22 | [Plate Carrée Projection](https://proj.org/en/stable/operations/projections/eqc.html) | PROJ | Equidistant cylindrical display projection |
| SRC-23 | [Earthquake Prediction FAQ](https://www.usgs.gov/faqs/can-you-predict-earthquakes) | USGS | Scientific limits of earthquake prediction |
| SRC-24 | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | W3C | Accessibility contrast minimum criteria |
| SRC-25 | [Python `hashlib`](https://docs.python.org/3.14/library/hashlib.html) | Python Software Foundation | SHA-256 verification digest |

## Scientific Disclaimer

TELLURIC is a retrospective scientific research instrument. It does not predict earthquakes, provide early warnings, infer structural damage, or compute operational satellite passes.
