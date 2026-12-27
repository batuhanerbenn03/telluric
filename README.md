# TELLURIC

A reproducible GeoAI laboratory for global seismic clustering, spherical density estimation, and budget-constrained observation planning.

> TELLURIC is a local-first scientific computing application that transforms public earthquake observations into reproducible geospatial experiments. It implements deterministic spatiotemporal clustering, numerically stable spherical kernel density estimation, chronological model evaluation, and maximum-coverage optimization using Python, NumPy, and native browser technologies.

## Live Demo & QR

- **Canlı Web Uygulaması (GitHub Pages):** https://batuhanerbenn03.github.io/telluric/
- **GitHub Deposu:** https://github.com/batuhanerbenn03/telluric

<p align="left">
  <a href="https://batuhanerbenn03.github.io/telluric/">
    <img src="docs/assets/telluric-live-qr.png" alt="TELLURIC Live Demo QR Code" width="220" />
  </a>
</p>

## 01. Research Questions

Can we transform a continuously updated global earthquake catalog into reproducible spatial intelligence, measure how well learned spatial patterns generalize, and optimize a limited observation budget?

Three connected flagship modules answer this question:

- **01 · STRATA** — Spatiotemporal GeoAI: discover earthquake clusters on a spherical Earth.
- **02 · ORBIT** — Statistical machine learning: learn and evaluate a global probability density on the sphere.
- **03 · APERTURE** — Operations research and autonomous planning: optimize geographical observation targets under a fixed budget.

## 02. System Architecture

TELLURIC operates as a local-first pipeline with zero database, zero build system, and zero external frontend dependencies:

- **Backend**: Pure Python standard library (`http.server.ThreadingHTTPServer`) + NumPy, bound exclusively to `127.0.0.1:8780` (with `--port` override).
- **Provenance & Data**: Atomic immutable snapshots under `data/verified/{snapshot_id}/` with SHA-256 verification and strict manifests.
- **Experiments**: Immutable content-addressed JSON experiment records under `data/experiments/{sha256}.json` with JSON and CSV export.
- **Frontend**: Native HTML, CSS, ES modules, Canvas 2D, and inline SVG served from `web/`.

## 03. Live Data Sources

All production observations come from registered, HTTPS-only public sources defined in `config/sources.json`:

- **SRC-01**: USGS M4.5+ Past Month GeoJSON feed.
- **SRC-02**: USGS Latest catalog event (informational only; never mixed into statistical analysis).
- **SRC-03**: Türkiye city coordinates (MIT) for the İzmir reference point (`plate = "35"`).
- **SRC-04**: Natural Earth v5.1.2 1:110m countries GeoJSON (Public Domain).
- **SRC-05–SRC-28**: Licenses, USGS documentation, mathematical references, accessibility, and typography metadata.

## 04. Mathematical Foundations

- **Epicentral Distance**: Spherical haversine formula (`R = 6371.0 km`). Focus depth is excluded from surface distance.
- **Coordinate Conventions**: USGS GeoJSON uses `[lon, lat, depth_km]`; internal math uses radians; frontend maps use Plate Carrée projection exclusively for display.
- **Strict Serialization**: All API JSON responses reject `NaN`, `Infinity`, and `-Infinity`.

## 05. STRATA

Deterministic spherical two-neighborhood DBSCAN variant (`eps_km`, `eps_hours`, `min_samples`, `min_mag`). Events are sorted by `(time_ms, id)`, partitioned into `core`, `border`, and `noise`, and assigned cluster IDs `C0001`, `C0002`, ... with medoid representative events. Produces both equal-event and equal-group sample weights.

## 06. ORBIT

Directional probability density estimation using a mixture of von Mises-Fisher kernels on the unit sphere and a uniform baseline (`α / 4π`), evaluated stably in the log domain via LogSumExp. Produces a 360×180 relative log-density grid and evaluates held-out information gain (`IG = mean(log(p / u))`).

## 07. APERTURE

Budget-constrained maximum spherical coverage using integer-bitset greedy optimization under budget `K` and radius `R`. Compares greedy selection against a density baseline on the same candidate universe and runs exact enumeration when `comb(N, K) <= 200,000`.

## 08. Evaluation Protocol

Events in the 28-day study window are split chronologically into training, validation, final training, and held-out test windows. Hyperparameters `(κ, α)` are selected strictly on the validation set; held-out test events never influence fitting or clustering.

## 09. Revision Bias and Limitations

- **Revision Sensitivity**: Historical catalog records can be updated after the test cutoff. TELLURIC provides a `revision_filtered` replay mode excluding records updated on or after the test cutoff.
- **Non-Prediction Policy**: TELLURIC is strictly a retrospective research instrument. It does not predict earthquakes, damage, casualties, or building vulnerability.
- **Observation Windows**: APERTURE windows represent hypothetical planning circles, not satellite passes or sensor access schedules.

## 10. Reproducibility

Every successful engine run writes an immutable record to `data/experiments/{experiment_id}.json`. Experiment IDs are deterministic SHA-256 hashes of the canonical JSON payload `{engine, version, source_hashes, parameters}`.

## 11. Local Installation

```powershell
Set-Location -LiteralPath 'C:\Users\Batuhan\Desktop\KARİYER\telluric'
python server.py
```

Optional port override:

```powershell
python server.py --port 8790
```

## 12. Test Results

Run the automated test suite with:

```powershell
python -m pytest -q
```

Live-source verification tests:

```powershell
python -m pytest tests/test_live_sources.py -q
```

## 13. Data Attribution

See `ATTRIBUTION.md` and the in-app Source Provenance & Verification Inspector (`SRC-01` through `SRC-28`) for complete license texts, publisher credits, SHA-256 digests, and verification timestamps.
