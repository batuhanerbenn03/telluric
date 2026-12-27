# TELLURIC — Global Seismic Intelligence Laboratory

**Principal architecture and implementation specification · v1.0**

> **Observe the planet. Learn its patterns. Optimize the next observation.**
>
> *Gezegeni gözlemle. Örüntüleri öğren. Bir sonraki gözlemi optimize et.*

My recommendation is to build **TELLURIC**, an independent GeoAI research laboratory combining planetary-scale geospatial analytics, statistical machine learning, and constrained observation planning.

The portfolio's central research question is:

**Can we transform a continuously updated global earthquake catalog into reproducible spatial intelligence, measure how well learned spatial patterns generalize, and optimize a limited observation budget?**

This gives you three technically distinct flagship projects connected through one defensible scientific pipeline.

| Flagship | Technical discipline | Core achievement |
|---|---|---|
| **01 · STRATA** | Spatiotemporal GeoAI | Discover earthquake clusters on a spherical Earth |
| **02 · ORBIT** | Statistical machine learning | Learn and evaluate a global probability density on the sphere |
| **03 · APERTURE** | Operations research and autonomous planning | Optimize geographical observation targets under a fixed budget |

The strongest feature of this specification is that I have already tested its central numerical design against a real USGS catalog.

## Verification and delivery status

I performed live web research, inspected the selected data formats, and reconstructed all 484 records of one USGS monthly response in memory. I ran the proposed mathematical pipeline against those records.

| Verification activity | Result |
|---|---|
| USGS monthly catalog inspection | 484 records parsed |
| Unique event identifiers | 484 |
| İzmir reference coordinate | Verified |
| Natural Earth geographical geometry | Verified |
| Scientific method documentation | Verified |
| Numerical reference experiment | Completed |
| Independent density calculation cross-check | Completed |
| Local workspace inspection | Blocked by execution policy |
| Local HTTP status and disk checksum verification | Pending implementation |
| Folder creation and application implementation | Outside this design deliverable |

The environment prevented local PowerShell execution and filesystem writes. Consequently, this is an implementation-ready specification delivered inline. I cannot certify that port `8780` is currently available, create the proposed directory, or report locally measured HTTP headers and SHA-256 values.

I have deliberately separated evidence obtained during this research from checks that the implemented application must perform.

---

# 1. Module identity and differentiation

## 1.1 Identity

| Property | Specification |
|---|---|
| Product name | **TELLURIC** |
| Full title | TELLURIC — Global Seismic Intelligence Laboratory |
| Turkish title | TELLURIC — Küresel Sismik Zekâ Laboratuvarı |
| Folder | `telluric` |
| Root | `C:\Users\Batuhan\Desktop\KARİYER\telluric\` |
| Browser address | `http://127.0.0.1:8780` |
| Startup | `python server.py` |
| Python | 3.14.7 |
| Runtime dependency | NumPy 2.5.5 |
| Frontend | Native HTML, CSS, ES modules, SVG, Canvas |
| Application language | Turkish |
| Technical documentation | English |
| Database | None |
| Authentication | None |
| Paid API dependency | None |
| Build system | None |
| Version | `1.0.0` |

The installation target is exclusively the proposed `telluric` folder.

```powershell
Set-Location -LiteralPath 'C:\Users\Batuhan\Desktop\KARİYER\telluric'
python server.py
```

After entering the directory, the second line is the only startup command.

The executable must bind exclusively to loopback. If the port is occupied, terminate with a clear message and support an explicit `--port` override.

## 1.2 Portfolio thesis

Your planning degree provides a foundation in spatial relationships, geographical interpretation, scale, and resource allocation.

TELLURIC develops that foundation into five demonstrable engineering capabilities.

1. **Geospatial computing** through spherical distance calculations and global geometries.
2. **Unsupervised machine learning** through density-based spatiotemporal clustering.
3. **Probabilistic modeling** through directional statistics and spherical density estimation.
4. **Algorithmic decision-making** through maximum-coverage optimization.
5. **Scientific software engineering** through reproducibility, data lineage, validation, and transparent evaluation.

The intended portfolio positioning is:

> **GeoAI researcher and spatial systems engineer building reproducible planetary observation and decision-support systems.**

This is a credible bridge into geospatial machine learning, Earth observation software, scientific computing, remote sensing operations, and autonomous observation planning.

It would remain necessary to demonstrate additional competencies for specialized deep-learning, satellite flight dynamics, or robotics roles. TELLURIC establishes a mathematically substantial foundation for those directions.

## 1.3 Differentiation matrix

Based on the supplied descriptions of the existing projects:

| Dimension | Existing projects | TELLURIC |
|---|---|---|
| Geographic scale | Parcel, neighborhood, city | Planetary |
| Domain | Urban development and planning | Computational seismology |
| Central object | Parcel, building, apartment | Timestamped geophysical event |
| Geometry | Local planar geometry | Spherical geometry |
| Scientific question | Planning feasibility and distribution | Spatial concentration and observation efficiency |
| Optimization | Allocation and land-related decisions | Maximum geographical coverage |
| Machine learning | Outside the supplied existing scope | Spherical probabilistic density estimation |
| Data | Planning-specific inputs | Live USGS earthquake catalog |
| Design | Ozalit architectural presentation | Dark scientific instrumentation |
| Primary colors | Blue paper and purple ink | Carbon green, phosphor lime, amber |
| Typography | Archivo | Space Grotesk, Manrope, IBM Plex Mono |
| Visual motif | Architectural models | Geophysical instrumentation and orbital observation |
| Main interaction | Planning scenarios | Research experiments and temporal evaluation |
| Principal output | Planning calculations | Reproducible scientific experiment |

### Explicit exclusions

TELLURIC must contain:

- No zoning calculations.
- No parcel operations.
- No Turkish urban transformation regulations.
- No construction entitlement mathematics.
- No building-shadow calculations.
- No apartment allocation.
- No pedestrian accessibility analysis.
- No earthwork calculations.
- No architectural cardboard models.
- No imported components, stylesheets, or runtime dependencies from sibling projects.

The user-provided project descriptions support this differentiation. A filesystem-level duplication audit remains a required QA step.

---

# 2. Portfolio architecture — Three flagship projects

## 2.1 System architecture

```text
                     LIVE PUBLIC SOURCES
              ┌───────────┬───────────────┐
              │ USGS      │ Natural Earth │
              │ GeoJSON   │ Türkiye data  │
              └─────┬─────┴───────┬───────┘
                    │             │
                    ▼             ▼
             VERIFIED SOURCE PIPELINE
             HTTP · Schema · SHA-256
                         │
                         ▼
                IMMUTABLE SNAPSHOT
                         │
             ┌───────────┴───────────┐
             ▼                       │
     01 / STRATA                     │
     Spatial-temporal clusters       │
             │                       │
             ├───────────────────────┤
             ▼                       ▼
     02 / ORBIT                 RAW EVENTS
     Spherical probability       Historical
     density and evaluation      geography
             │                       │
             └───────────┬───────────┘
                         ▼
                   03 / APERTURE
                 Budgeted coverage
                   optimization
                         │
                         ▼
                EXPERIMENT REPORT
              Parameters · Evidence
              Scores · Limitations
```

Every project must work independently from a verified source snapshot. The integrated experiment passes derived outputs between projects.

---

## 2.2 Shared scientific conventions

### Coordinate convention

Incoming USGS GeoJSON:

```text
[longitude_degrees, latitude_degrees, depth_km]
```

Internal spherical mathematics:

```text
latitude_radians
longitude_radians
```

Frontend geographical coordinates:

```text
longitude_degrees
latitude_degrees
```

USGS documents the GeoJSON coordinate order and event properties in its [GeoJSON Summary Format](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php). Its [ComCat Event Terms](https://earthquake.usgs.gov/data/comcat/data-eventterms.php) document the time convention and geographical fields.

All timestamps are UTC.

### Shared mathematical distance

Use the haversine formula.

Given latitudes \(\phi_1,\phi_2\) and longitudes \(\lambda_1,\lambda_2\), all in radians,

\[
\Delta\phi=\phi_2-\phi_1
\]

\[
\Delta\lambda=\lambda_2-\lambda_1
\]

\[
a=
\sin^2\left(\frac{\Delta\phi}{2}\right)
+
\cos\phi_1\cos\phi_2
\sin^2\left(\frac{\Delta\lambda}{2}\right)
\]

\[
d=2R\arcsin\left(\sqrt{\operatorname{clip}(a,0,1)}\right)
\]

Use:

\[
R=6371.0\ \text{km}
\]

The implementation is grounded in the [scikit-learn haversine documentation](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.pairwise.haversine_distances.html), including its Earth-radius conversion.

**Important scientific constraint:** This is an approximate spherical surface distance. The application must describe it as epicentral distance. It excludes focus depth from the calculation.

### Shared data policy

- Magnitudes retain their original `magType`.
- Never silently relabel every magnitude as moment magnitude.
- Preserve negative depth values if supplied by USGS.
- Preserve original source coordinates.
- Never interpolate missing earthquake records.
- Never populate empty regions using generated observations.
- Never infer earthquake damage, casualties, building vulnerability, or personal safety.

USGS explicitly discusses the limits of earthquake prediction in its [earthquake prediction FAQ](https://www.usgs.gov/faqs/can-you-predict-earthquakes).

This application must remain a retrospective scientific research instrument.

---

# FLAGSHIP 01 — STRATA

## Spatiotemporal Seismic Structure Discovery

**Turkish name:** Sismik Örüntü Keşfi

**Discipline:** GeoAI, unsupervised learning, spatial data science.

### Mission

Discover groups of seismic events that occur close together geographically and temporally, and quantify how clustering assumptions change the interpretation of a global catalog.

### The real-world problem

A global earthquake map may contain hundreds of observations, including strongly concentrated sequences.

Counting each observation independently can allow a localized concentration to dominate subsequent analysis. STRATA exposes that structure and produces a second representation in which each detected cluster can receive equal total influence.

### Inputs

| Input | Type | Default |
|---|---|---:|
| Verified event catalog | GeoJSON | USGS M4.5+ monthly |
| Spatial neighborhood | km | 100 |
| Temporal neighborhood | hours | 48 |
| Minimum samples | integer | 4 |
| Minimum magnitude | source magnitude | 4.5 |
| Time interval | UTC | Previous 28 days |
| Focus location | latitude, longitude | İzmir |

The clustering defaults are **TELLURIC experimental parameters**. They carry no universal seismological interpretation.

### Scientific method

Implement a two-condition density-based spatiotemporal clustering algorithm.

The method follows the spatial and temporal neighborhood definition described in the [CRAN ST-DBSCAN documentation](https://cran.r-project.org/web/packages/stdbscan/refman/stdbscan.html). The underlying publication is Birant and Kut, 2007, *Data & Knowledge Engineering*, DOI `10.1016/j.datak.2006.01.013`, as identified in that documentation.

The precise implementation is a spherical two-neighborhood DBSCAN variant. It makes no claim to reproduce every extension of the original paper.

For events \(i\) and \(j\):

\[
N(i)=
\left\{
j:
d(i,j)\leq\epsilon_s
\land
|t_i-t_j|\leq\epsilon_t
\right\}
\]

An event is a core point when:

\[
|N(i)|\geq m
\]

The neighborhood includes the event itself, consistent with the [DBSCAN specification](https://scikit-learn.org/stable/modules/generated/sklearn.cluster.DBSCAN.html).

### Deterministic algorithm

1. Filter the catalog by the selected UTC interval and magnitude.
2. Sort ascending by `(time_ms, id)`.
3. Construct spherical-distance and temporal-neighborhood masks.
4. Identify core points.
5. Visit each unassigned core point in sorted order.
6. Expand its cluster through a FIFO queue of neighboring cores.
7. Assign neighboring noncore points as border members.
8. Assign ambiguous border points to the first cluster reaching them.
9. Mark remaining observations as noise.

Cluster identifiers:

```text
C0001
C0002
C0003
...
```

Noise has `cluster_id = null`.

### Cluster reporting

For cluster \(C\):

\[
n_C=|C|
\]

\[
\operatorname{duration}_C =
\frac{\max_{i\in C}t_i-\min_{i\in C}t_i}{3600000}
\]

Representative event:

\[
i_C^*=
\underset{i\in C}{\arg\min}
\sum_{j\in C}d(i,j)
\]

This last quantity is the observed event minimizing total within-cluster distance, a medoid defined directly by its objective. Ties resolve by the sorted event order.

Do not assign a physical interpretation to that representative location.

### Cluster-balanced weighting

STRATA produces two selectable weighting policies.

#### Policy A — Equal event weight

\[
w_i=\frac{1}{N}
\]

#### Policy B — Equal cluster weight

Treat every noise event as its own singleton group.

Let \(G\) be the resulting number of groups and \(n_{g(i)}\) the number of observations in event \(i\)'s group.

\[
w_i=\frac{1}{G\,n_{g(i)}}
\]

Consequently:

\[
\sum_i w_i=1
\]

and every group has total weight \(1/G\).

This is a deliberately defined experimental weighting policy using the concept of sample-weighted density estimation documented by [SciPy](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.gaussian_kde.html).

It is a sensitivity analysis. It must never be described as validated earthquake declustering or proof of earthquake independence.

### Interactive scenarios

| Scenario | Spatial | Temporal | Minimum samples |
|---|---:|---:|---:|
| Dar komşuluk | 50 km | 24 h | 4 |
| Dengeli | 100 km | 48 h | 4 |
| Geniş komşuluk | 200 km | 96 h | 4 |
| Özel deney | User selection | User selection | User selection |

### Outputs

- Cluster membership GeoJSON.
- Core, border, and noise classification.
- Cluster representatives.
- Cluster-duration distribution.
- Cluster-size ranking.
- Spatial and temporal parameter sensitivity.
- Equal-event and equal-group weights.
- Great-circle distances to İzmir.
- Exportable experiment configuration.

### Scientific interface warning

> Kümeler, seçilen mesafe ve zaman parametrelerine göre hesaplanır. Fiziksel olarak doğrulanmış artçı deprem dizilerini temsil ettikleri varsayılamaz.

### Portfolio value

You can demonstrate algorithm design, distance matrices, graph traversal, geographical edge cases, reproducibility, and interpretation of unsupervised learning.

---

# FLAGSHIP 02 — ORBIT

## Spherical Machine Learning and Retrospective Evaluation

**Turkish name:** Küresel Olasılık Laboratuvarı

**Discipline:** Statistical ML, directional statistics, probabilistic GeoAI.

### Mission

Learn a continuous geographical probability density over Earth from historical earthquake locations and evaluate its performance on subsequently occurring catalog records.

### Why this is the technical centerpiece

Training a conventional planar density estimator directly on global latitude and longitude creates geographical discontinuities and substantial distortion near the poles.

ORBIT models directions on the unit sphere.

An event immediately east of the international date line remains close to one immediately west of it.

### Inputs

- STRATA-compatible chronological earthquake catalog.
- Training, validation, and evaluation windows.
- Equal-event or equal-group weights.
- Candidate concentration parameters.
- Uniform background mixture coefficients.

### Step 1 — Convert coordinates into unit vectors

\[
\mathbf{x}(\phi,\lambda)=
\begin{bmatrix}
\cos\phi\cos\lambda\\
\cos\phi\sin\lambda\\
\sin\phi
\end{bmatrix}
\]

For any valid geographical coordinate:

\[
\|\mathbf{x}\|_2=1
\]

The angular relationship between two observations is:

\[
\mathbf{x}_i^\top\mathbf{x}_j=\cos\theta_{ij}
\]

### Step 2 — von Mises–Fisher kernel

Use the normalized three-dimensional von Mises–Fisher distribution on \(S^2\).

\[
K_\kappa(\mathbf{x},\boldsymbol{\mu})
=
\frac{\kappa}{4\pi\sinh\kappa}
\exp(\kappa\boldsymbol{\mu}^{\top}\mathbf{x})
\]

The distribution is documented in [SciPy's von Mises–Fisher reference](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.vonmises_fisher.html). The three-dimensional formulation can also be checked against [Sungkyu Jung's University of Pittsburgh technical note](https://www.stat.pitt.edu/sungkyu/software/randvonMisesFisher3.pdf).

Intuitively, each training earthquake places a smooth density kernel on the globe.

- Small \(\kappa\) produces broad spatial influence.
- Large \(\kappa\) concentrates influence around observations.
- Zero concentration gives a uniform distribution.

### Step 3 — Weighted spherical kernel density estimation

\[
\hat f_\kappa(\mathbf{x})
=
\sum_{i=1}^{N}w_iK_\kappa(\mathbf{x},\mathbf{x}_i)
\]

The application adapts the kernel summation principle described in the [scikit-learn density estimation documentation](https://scikit-learn.org/stable/modules/density.html) to a spherical kernel.

### Step 4 — Uniform background mixture

Define uniform density:

\[
u(\mathbf{x})=\frac{1}{4\pi}
\]

Define the experimental model:

\[
p_{\kappa,\alpha}(\mathbf{x})=
(1-\alpha)\hat f_\kappa(\mathbf{x})+
\alpha u(\mathbf{x})
\]

The uniform component allows a configurable amount of density outside observed concentrations.

This mixture is an explicit TELLURIC model choice.

### Step 5 — Numerically stable evaluation

Directly calculating `sinh(16384)` is unacceptable.

Rearrange the kernel:

\[
K_\kappa=
\frac{\kappa}{2\pi(1-e^{-2\kappa})}
\exp\left[\kappa(\boldsymbol{\mu}^{\top}\mathbf{x}-1)\right]
\]

Define the density relative to uniform:

\[
q_\kappa=4\pi\hat f_\kappa
\]

For \(\kappa>0\):

\[
\log q_\kappa =
\log(2\kappa)
-\log\left(-\operatorname{expm1}(-2\kappa)\right)
+
\operatorname{LSE}_i
\left[
\log w_i+
\kappa(\boldsymbol{\mu}_i^\top\mathbf{x}-1)
\right]
\]

Use:

\[
\operatorname{LSE}(z)=
m+\log\sum_i e^{z_i-m}
\]

where \(m=\max_i z_i\).

Reference: [SciPy logsumexp](https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.logsumexp.html).

Implement using NumPy only.

Special cases:

```python
if kappa == 0:
    return zeros
```

For the mixture:

```python
np.logaddexp(
    np.log1p(-alpha) + log_q,
    np.log(alpha)
)
```

Handle `alpha == 0` with a separate branch.

Use `float64` throughout.

### Step 6 — Chronological evaluation

Let \(G\) be the USGS `metadata.generated` timestamp.

Let \(D=86,400,000\) milliseconds.

| Subset | Inclusive start | Exclusive end |
|---|---|---|
| Training A | \(G-28D\) | \(G-10D\) |
| Validation B | \(G-10D\) | \(G-5D\) |
| Test C | \(G-5D\) | \(G\) |
| Final training H | \(G-28D\) | \(G-5D\) |

The separation of training, validation, and test data follows the principles in the [scikit-learn evaluation documentation](https://scikit-learn.org/stable/modules/cross_validation.html).

The individual window lengths are TELLURIC experiment design choices.

### Hyperparameter search

```python
KAPPAS = (0, 4, 16, 64, 256, 1024, 4096, 16384)
ALPHAS = (0.0, 0.05, 0.20)
```

Evaluate the uniform model only once.

Total unique candidates:

\[
1+7\times3=22
\]

For each policy:

1. Cluster training A independently.
2. Compute its weights.
3. Score all candidates on B.
4. Select maximum mean validation log score.
5. Break numerical ties using smaller \(\kappa\), then smaller \(\alpha\).
6. Recluster final training H independently.
7. Recompute H weights.
8. Fit the selected model on H.
9. Evaluate once on C.

Never cluster the full catalog before constructing training weights.

### Primary evaluation metric

Mean log-density gain over uniform:

\[
IG =
\frac{1}{N_{\text{test}}}
\sum_{i=1}^{N_{\text{test}}}
\log
\frac{p(\mathbf{x}_i)}{1/(4\pi)}
\]

Unit:

```text
nats / event
```

The interpretation follows the information-gain-per-earthquake methodology described in the [Collaboratory for the Study of Earthquake Predictability evaluation documentation](https://docs.cseptesting.org/getting_started/theory.html).

TELLURIC uses a continuous, normalized spatial-density specialization with equal total probability mass. It omits event-rate forecasting.

| Score | Meaning |
|---|---|
| `> 0` | Higher mean log density than uniform |
| `= 0` | Equal mean log density to uniform |
| `< 0` | Lower mean log density than uniform |

Uniform is a weak baseline. The interface must explicitly acknowledge that outperforming it provides limited evidence of operational usefulness.

### Revision sensitivity

USGS observations can be revised after their origin times.

ORBIT must offer two experiment modes.

**Origin-time replay**

Use catalog records according to event origin time.

**Revision-filtered sensitivity**

Additionally exclude training records whose current `updated` timestamp falls on or after the corresponding training cutoff.

For validation selection:

```python
event.time_ms < validation_start
and event.updated_ms < validation_start
```

For final fitting:

```python
event.time_ms < test_start
and event.updated_ms < test_start
```

This second mode cannot recover earlier versions of events. Missing historic versions remain a limitation.

Neither mode constitutes a genuine historical as-of reconstruction.

### Insufficient-data behavior

These are engineering safeguards, not scientific thresholds.

```text
Training records       ≥ 50
Validation records     ≥ 10
Test records           ≥ 10
```

If any requirement fails, return:

```json
{
  "status": "insufficient_data",
  "message": "Bilimsel değerlendirme için yeterli gözlem yok."
}
```

### Outputs

- Selected model parameters.
- Validation score matrix.
- Held-out spatial log score.
- Uniform baseline.
- Event-level log-density contributions.
- Equal-event versus equal-group comparison.
- Revision counts.
- Spherical density raster.
- Training and evaluation sample counts.
- Downloadable experiment results.

### Map terminology

Use:

> **Göreli mekânsal yoğunluk**

Do not use:

- Earthquake danger.
- Probability of an earthquake tomorrow.
- Safe region.
- Future earthquake location.
- Earthquake early warning.

### Portfolio value

ORBIT gives you a real ML evaluation story covering manifold-aware modeling, numerical stability, sample weighting, hyperparameter selection, temporal leakage, baseline comparisons, and revision bias.

---

# FLAGSHIP 03 — APERTURE

## Budget-Constrained Planetary Observation Planning

**Turkish name:** Gözlem Alanı Optimizasyonu

**Discipline:** Combinatorial optimization, decision systems, observation planning.

### Mission

Select a limited number of circular geographical observation windows that cover as many historical target groups as possible.

The scenario represents a planning abstraction for allocating a hypothetical observation budget.

The laboratory does not claim to calculate real satellite passes, instrument footprints, spacecraft maneuverability, or sensor detection probabilities.

### The real-world engineering problem

An observation system may have limited capacity.

Selecting the highest-density locations individually can produce excessive overlap. APERTURE demonstrates the importance of marginal geographical coverage under a fixed budget.

### Inputs

| Input | Default |
|---|---:|
| Training catalog | ORBIT final training H |
| Candidate centers | Training event locations |
| Observation budget \(K\) | 8 |
| Window radius \(r\) | 250 km |
| Target representation | Event or STRATA group |
| Tie-break priority | ORBIT density |
| Evaluation set | ORBIT test C |

No target location may be invented.

All candidate centers must come directly from verified training events.

### Optimization formulation

Let \(J\) be the available candidate centers.

Let \(U\) be the target universe.

For candidate \(j\):

\[
S_j=
\left\{
g(i): d(i,j)\leq r
\right\}
\]

In event mode, every event is its own target.

In group mode, a group counts as covered if at least one of its recorded members is inside a selected window.

The optimization objective is:

\[
\max_{A\subseteq J}
F(A)=
\left|
\bigcup_{j\in A}S_j
\right|
\]

subject to:

\[
|A|\leq K
\]

This is the maximum-coverage problem.

The formulation, greedy algorithm, and approximation guarantee are covered in [Chandra Chekuri's University of Illinois covering-problems lecture notes](https://courses.physics.illinois.edu/cs583/sp2018/Notes/covering.pdf).

### Greedy selection

Beginning with \(A=\varnothing\), calculate:

\[
\Delta(j\mid A)=
\left|
S_j\setminus
\bigcup_{a\in A}S_a
\right|
\]

Select:

\[
j^*=\arg\max_{j\notin A}\Delta(j\mid A)
\]

Tie-breaking order:

1. Higher marginal gain.
2. Higher ORBIT density at candidate location.
3. Earlier event origin time.
4. Lexicographically smaller event ID.

Stop at the budget limit or when marginal gain reaches zero.

### Theoretical guarantee

For standard unweighted maximum coverage:

\[
F(A_{\text{greedy}})
\geq
\left[
1-\left(1-\frac1K\right)^K
\right]F(A^*)
\]

Therefore:

\[
F(A_{\text{greedy}})
\geq
(1-1/e)F(A^*)
\]

This guarantee applies to the defined training-set coverage objective.

It does not guarantee future-event coverage.

### Efficient implementation

Represent target sets as Python integer bitsets.

```python
covered = 0
gains = [
    (candidate_mask & ~covered).bit_count()
    for candidate_mask in masks
]
```

Update:

```python
covered |= selected_mask
```

No optimization solver or compiled extension is required.

### Comparison baseline

Select the \(K\) candidate locations having the highest fitted ORBIT density, without accounting for overlapping coverage.

Use the same training catalog, radius, budget, and candidate set.

Display:

- Coverage-aware solution.
- Highest-density baseline.
- Difference in training coverage.
- Difference in held-out coverage.
- Marginal contribution of each selected target.

The baseline density is calculated in-sample. The interface must disclose that detail.

### Evaluation

Training group coverage:

\[
C_{\text{train}}=
\frac{F(A)}{|U|}
\]

Held-out event coverage:

\[
C_{\text{test}}=
\frac{
\sum_{i\in C}
\mathbf{1}
\left[
\min_{j\in A}d(i,j)\leq r
\right]
}{
|C|
}
\]

For the comparison, always evaluate both approaches against individual test events.

### Exact small-instance benchmark

When:

```python
math.comb(candidate_count, min(K, candidate_count)) <= 200_000
```

enumerate the candidate combinations using `itertools.combinations`.

Compute the exact best value and report the greedy optimality ratio.

For larger problems, display only the proven approximation guarantee.

Do not label a greedy solution globally optimal unless enumeration establishes it.

### Interactive controls

| Control | Range | Default |
|---|---|---:|
| Observation budget | 1–30 | 8 |
| Window radius | 50–1000 km, step 25 | 250 |
| Weight representation | Event / Group | Group |
| Replay mode | Origin time / Revision filtered | Origin time |
| Strategy | Coverage / Density | Coverage |
| Selected windows | On / Off | On |
| Historical events | On / Off | On |
| Held-out events | On / Off | Off |

### Scientific interface warning

> Gözlem pencereleri varsayımsal planlama alanlarıdır. Gerçek uydu geçişi, sensör erişimi veya operasyonel görev planı hesaplanmamaktadır.

### Portfolio value

APERTURE demonstrates resource allocation, approximation algorithms, geometric coverage, algorithm benchmarking, held-out evaluation, and a foundation for future autonomous observation scheduling.

---

# 3. Master verifiable source registry

## 3.1 Live verification results

The following table distinguishes the data actually inspected from future application-side verification.

| Source | Evidence obtained during research |
|---|---|
| USGS monthly earthquake feed | Parsed the complete 484-feature response |
| USGS individual latest-event query | Inspected a complete one-feature response |
| Turkish cities dataset | Verified İzmir name, plate and coordinates |
| Natural Earth countries | Verified FeatureCollection, Polygon and MultiPolygon geometry |
| USGS documentation | Inspected schemas, ordering and timestamp conventions |
| Mathematical references | Inspected relevant methods and equations |
| Google Fonts | Verified official family metadata and OFL declarations |

The [USGS monthly feed](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson) returned a generated timestamp of `1798268560000` and metadata count of 484 in the observed snapshot.

The [USGS latest-event query](https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=1) returned a one-feature collection during inspection. Its metadata omitted `count`, which the parser must accommodate.

The [Türkiye cities dataset](https://raw.githubusercontent.com/enisbt/turkey-cities/master/cities_en.json) supplied İzmir as plate `35`, with coordinates `38.4237, 27.1428`. Its repository supplies the [MIT license](https://raw.githubusercontent.com/enisbt/turkey-cities/master/LICENSE).

The pinned [Natural Earth v5.1.2 GeoJSON](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_admin_0_countries.geojson) exposed both Polygon and MultiPolygon geometries. Natural Earth states its geographical data are [public domain](https://www.naturalearthdata.com/about/terms-of-use/).

These are the exclusive production geographical data sources.

## 3.2 Data source registry

The clickable titles below contain the exact retrieval URLs. The machine-readable registry in §3.5 repeats every URL explicitly.

| ID | Title / exact GET | Publisher | License | Format | Required HTTP and field checks | Used in | Exact claim |
|---|---|---|---|---|---|---|---|
| SRC-01 | [M4.5+ Past Month](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson) | USGS | USGS public-domain policy, preserve contributor attribution | GeoJSON | 200, FeatureCollection, metadata.status=200, count equals features length | All | Recorded earthquake locations, times, depths and magnitudes |
| SRC-02 | [Latest catalog event](https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=1) | USGS | Same as SRC-01 | GeoJSON | 200, FeatureCollection, features length=1, valid event ID | Observatory | Latest record returned by default origin-time ordering |
| SRC-03 | [Türkiye city coordinates](https://raw.githubusercontent.com/enisbt/turkey-cities/master/cities_en.json) | Enis B. Tuysuz | MIT | JSON | 200, array, exactly one plate=35, parse finite coordinates | Observatory, STRATA | Dataset's İzmir reference point |
| SRC-04 | [Natural Earth countries v5.1.2](https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_admin_0_countries.geojson) | Natural Earth | Public domain | GeoJSON | 200, FeatureCollection, valid Polygon/MultiPolygon coordinates | All maps | Generalized world geography at 1:110 million |
| SRC-05 | [Türkiye cities license](https://raw.githubusercontent.com/enisbt/turkey-cities/master/LICENSE) | Enis B. Tuysuz | MIT | Text | 200, contains MIT License and copyright holder | Attribution | Dataset reuse conditions |
| SRC-06 | [Natural Earth terms](https://www.naturalearthdata.com/about/terms-of-use/) | Natural Earth | Public-domain declaration | HTML | 200, contains public domain | Attribution | Natural Earth reuse conditions |
| SRC-07 | [USGS copyright policy](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits) | USGS | Public-domain guidance with exceptions | HTML | 200, contains Public Domain | Attribution | USGS-authored data rights and third-party exceptions |

USGS states its authored information is generally in the US public domain while identifying exceptions for third-party content. Preserve source-network metadata and attribution. See its [copyright guidance](https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits).

### Important distinction

The USGS global feed supplies the actual seismic observations.

İzmir serves as an independently verified geographical reference point. No artificial İzmir earthquake catalog is introduced.

During research, custom region-filtered USGS URLs were unavailable through the browsing environment. Consequently, the implementation must use the verified global feed and perform geographical filtering locally.

This also keeps all three engines synchronized to exactly the same catalog snapshot.

## 3.3 Scientific and engineering reference registry

References designated **citation only** are publicly readable scholarly or documentation resources. Do not assume permission to redistribute their full contents.

| ID | Exact reference | Publisher | License or use | Format | Verification assertion | Module | Supported claim |
|---|---|---|---|---|---|---|---|
| SRC-08 | [GeoJSON summary](https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php) | USGS | USGS policy | HTML | 200, FeatureCollection and coordinates | All | Feed schema |
| SRC-09 | [ComCat event terms](https://earthquake.usgs.gov/data/comcat/data-eventterms.php) | USGS | USGS policy | HTML | 200, milliseconds and depth | All | Event-time, update-time and depth conventions |
| SRC-10 | [FDSN API](https://earthquake.usgs.gov/fdsnws/event/1/) | USGS | USGS policy | HTML | 200, orderby and limit | Observatory | Query semantics and descending origin-time ordering |
| SRC-11 | [Haversine distance](https://scikit-learn.org/stable/modules/generated/sklearn.metrics.pairwise.haversine_distances.html) | scikit-learn | Documentation reference | HTML | 200, haversine and 6371000 | All engines | Spherical distance and radius conversion |
| SRC-12 | [DBSCAN](https://scikit-learn.org/stable/modules/generated/sklearn.cluster.DBSCAN.html) | scikit-learn | Documentation reference | HTML | 200, min_samples and itself | STRATA | Core-point definition |
| SRC-13 | [ST-DBSCAN manual](https://cran.r-project.org/web/packages/stdbscan/refman/stdbscan.html) | CRAN / stdbscan authors | GPL ≥3 package documentation | HTML | 200, eps_spatial and eps_temporal | STRATA | Joint spatial-temporal neighborhoods |
| SRC-14 | [von Mises–Fisher](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.vonmises_fisher.html) | SciPy | Documentation reference | HTML | 200, vonmises_fisher and kappa | ORBIT | Unit-sphere directional distribution |
| SRC-15 | [Spherical vMF note](https://www.stat.pitt.edu/sungkyu/software/randvonMisesFisher3.pdf) | University of Pittsburgh / Sungkyu Jung | Citation only | PDF | 200, PDF signature, Fisher and sinh in extracted text | ORBIT | Three-dimensional normalization |
| SRC-16 | [Density estimation](https://scikit-learn.org/stable/modules/density.html) | scikit-learn | Documentation reference | HTML | 200, Kernel Density | ORBIT | Kernel summation |
| SRC-17 | [Weighted KDE](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.gaussian_kde.html) | SciPy | Documentation reference | HTML | 200, weights | ORBIT | Sample-weighted density estimation |
| SRC-18 | [LogSumExp](https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.logsumexp.html) | SciPy | Documentation reference | HTML | 200, logsumexp | ORBIT | Stable log-domain summation |
| SRC-19 | [Model evaluation](https://scikit-learn.org/stable/modules/cross_validation.html) | scikit-learn | Documentation reference | HTML | 200, validation set | ORBIT | Separation of fitting and evaluation |
| SRC-20 | [CSEP evaluation theory](https://docs.cseptesting.org/getting_started/theory.html) | CSEP / pyCSEP | Documentation reference | HTML | 200, information gain | ORBIT | Log-likelihood ratio per event |
| SRC-21 | [Covering problems](https://courses.physics.illinois.edu/cs583/sp2018/Notes/covering.pdf) | University of Illinois / Chandra Chekuri | Citation only | PDF | 200, PDF signature, Maximum Coverage and Greedy | APERTURE | Greedy maximum coverage and guarantee |
| SRC-22 | [Plate Carrée](https://proj.org/en/stable/operations/projections/eqc.html) | PROJ | Documentation reference | HTML | 200, Equidistant Cylindrical | Maps | Cylindrical display projection |
| SRC-23 | [Earthquake prediction FAQ](https://www.usgs.gov/faqs/can-you-predict-earthquakes) | USGS | USGS policy | HTML | 200, predict earthquakes | All | Interpretation limitations |
| SRC-24 | [WCAG 2.2](https://www.w3.org/TR/WCAG22/) | W3C | W3C document terms | HTML | 200, Contrast (Minimum) | UI | Accessibility criteria |
| SRC-25 | [Python hashlib](https://docs.python.org/3.14/library/hashlib.html) | Python Software Foundation | PSF documentation terms | HTML | 200, sha256 | Provenance | SHA-256 implementation |
| SRC-26 | [Space Grotesk metadata](https://raw.githubusercontent.com/google/fonts/main/ofl/spacegrotesk/METADATA.pb) | Google Fonts | OFL | Text | 200, Space Grotesk and OFL | UI | Font family and declared license |
| SRC-27 | [Manrope metadata](https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/METADATA.pb) | Google Fonts | OFL | Text | 200, Manrope and OFL | UI | Font family and declared license |
| SRC-28 | [IBM Plex Mono metadata](https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexmono/METADATA.pb) | Google Fonts | OFL | Text | 200, IBM Plex Mono and OFL | UI | Font family and declared license |

The formula references above are deliberately limited to resources I could inspect.

The original ST-DBSCAN DOI is bibliographically verified through the CRAN documentation. The DOI resolver itself was inaccessible from the research environment, so the accessible manual remains the application's primary method URL.

## 3.4 Exact fields to parse

### SRC-01 and SRC-02

```text
type
metadata.generated
metadata.status
metadata.count              # Optional for SRC-02
metadata.title
metadata.api

features[].id
features[].type
features[].properties.mag
features[].properties.magType
features[].properties.place
features[].properties.time
features[].properties.updated
features[].properties.status
features[].properties.type
features[].properties.net
features[].properties.url
features[].geometry.type
features[].geometry.coordinates[0]
features[].geometry.coordinates[1]
features[].geometry.coordinates[2]
```

Validation requirements:

- `type == "FeatureCollection"`
- `metadata.status == 200`
- `geometry.type == "Point"`
- Three finite geographical/depth coordinates.
- Longitude within `[-180, 180]`.
- Latitude within `[-90, 90]`.
- Unique nonempty event identifiers.
- Integer origin and update timestamps.
- Magnitude finite or explicitly excluded with an exclusion reason.

Retain all complete raw records on disk.

Restrict scientific analysis to:

```python
properties["type"] == "earthquake"
and properties["mag"] is not None
and properties["mag"] >= min_mag
```

SRC-02 is informational. Never combine it with SRC-01 for statistical analysis.

### SRC-03

```text
[].plate
[].name
[].latitude
[].longitude
```

Expected inspected record:

```json
{
  "plate": "35",
  "name": "izmir",
  "latitude": "38.4237",
  "longitude": "27.1428"
}
```

The application must obtain these values from the downloaded dataset.

### SRC-04

```text
type
name
features[].type
features[].properties.ADMIN
features[].properties.ADM0_A3
features[].geometry.type
features[].geometry.coordinates
```

Use geometries only for cartographic context.

Do not use generalized national boundaries to make legal, jurisdictional, or high-precision territorial claims.

## 3.5 Machine-readable registry

Save the following normalized registry as `config/sources.json`.

The column array defines the meaning of each positional field. The loader must expand each row into a named dictionary before use.

```json
{
  "schema_version": "1.0",
  "require_https": true,
  "required_http_status": 200,
  "columns": [
    "source_id",
    "title",
    "publisher",
    "exact_url_or_api_query",
    "license",
    "response_format",
    "verification_method",
    "used_in_modules",
    "exact_scientific_or_factual_claim"
  ],
  "rows": [
    ["SRC-01","M4.5+ Past Month","USGS","https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson","USGS-PD-with-contributor-caveats","geojson","feed_month",["strata","orbit","aperture","observatory"],"Recorded seismic event catalog"],
    ["SRC-02","Latest event","USGS","https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&limit=1","USGS-PD-with-contributor-caveats","geojson","feed_one",["observatory"],"Latest origin-time ordered catalog record"],
    ["SRC-03","Turkiye cities","Enis B. Tuysuz","https://raw.githubusercontent.com/enisbt/turkey-cities/master/cities_en.json","MIT","json","city35",["observatory","strata"],"Izmir reference coordinates"],
    ["SRC-04","Natural Earth 110m v5.1.2","Natural Earth","https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_110m_admin_0_countries.geojson","Public Domain","geojson","world_polygons",["maps"],"Generalized world geography"],
    ["SRC-05","Turkiye cities license","Enis B. Tuysuz","https://raw.githubusercontent.com/enisbt/turkey-cities/master/LICENSE","MIT","text","contains:MIT License",["provenance"],"MIT reuse conditions"],
    ["SRC-06","Natural Earth terms","Natural Earth","https://www.naturalearthdata.com/about/terms-of-use/","Public domain declaration","html","contains:public domain",["provenance"],"Natural Earth data rights"],
    ["SRC-07","Copyrights and Credits","USGS","https://www.usgs.gov/information-policies-and-instructions/copyrights-and-credits","USGS policy","html","contains:Public Domain",["provenance"],"USGS rights and exceptions"],
    ["SRC-08","GeoJSON Summary","USGS","https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php","USGS policy","html","contains:FeatureCollection|coordinates",["all"],"USGS event schema"],
    ["SRC-09","ComCat Event Terms","USGS","https://earthquake.usgs.gov/data/comcat/data-eventterms.php","USGS policy","html","contains:milliseconds|depth",["all"],"Event time and depth conventions"],
    ["SRC-10","FDSN API","USGS","https://earthquake.usgs.gov/fdsnws/event/1/","USGS policy","html","contains:orderby|limit",["observatory"],"Origin time ordering"],
    ["SRC-11","Haversine","scikit-learn","https://scikit-learn.org/stable/modules/generated/sklearn.metrics.pairwise.haversine_distances.html","Documentation reference","html","contains:haversine|6371000",["strata","orbit","aperture"],"Spherical distance and radius"],
    ["SRC-12","DBSCAN","scikit-learn","https://scikit-learn.org/stable/modules/generated/sklearn.cluster.DBSCAN.html","Documentation reference","html","contains:min_samples|itself",["strata"],"Core neighborhoods include self"],
    ["SRC-13","ST-DBSCAN","CRAN","https://cran.r-project.org/web/packages/stdbscan/refman/stdbscan.html","GPL-3.0-or-later package documentation","html","contains:eps_spatial|eps_temporal",["strata"],"Joint spatial and temporal neighborhood"],
    ["SRC-14","von Mises-Fisher","SciPy","https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.vonmises_fisher.html","Documentation reference","html","contains:vonmises_fisher|kappa",["orbit"],"Directional probability density"],
    ["SRC-15","Spherical vMF","University of Pittsburgh","https://www.stat.pitt.edu/sungkyu/software/randvonMisesFisher3.pdf","Citation only","pdf","pdf:Fisher|sinh",["orbit"],"Three-dimensional normalization"],
    ["SRC-16","Density estimation","scikit-learn","https://scikit-learn.org/stable/modules/density.html","Documentation reference","html","contains:Kernel Density",["orbit"],"Kernel summation"],
    ["SRC-17","Weighted KDE","SciPy","https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.gaussian_kde.html","Documentation reference","html","contains:weights",["orbit"],"Sample-weighted kernels"],
    ["SRC-18","LogSumExp","SciPy","https://docs.scipy.org/doc/scipy/reference/generated/scipy.special.logsumexp.html","Documentation reference","html","contains:logsumexp",["orbit"],"Stable log domain summation"],
    ["SRC-19","Model evaluation","scikit-learn","https://scikit-learn.org/stable/modules/cross_validation.html","Documentation reference","html","contains:validation set",["orbit"],"Separate validation and test data"],
    ["SRC-20","CSEP evaluation theory","CSEP","https://docs.cseptesting.org/getting_started/theory.html","Documentation reference","html","contains:information gain",["orbit"],"Log likelihood ratio per event"],
    ["SRC-21","Covering problems","University of Illinois","https://courses.physics.illinois.edu/cs583/sp2018/Notes/covering.pdf","Citation only","pdf","pdf:Maximum Coverage|Greedy",["aperture"],"Greedy maximum coverage and approximation bound"],
    ["SRC-22","Plate Carree","PROJ","https://proj.org/en/stable/operations/projections/eqc.html","Documentation reference","html","contains:Equidistant Cylindrical",["maps"],"Display projection"],
    ["SRC-23","Earthquake prediction FAQ","USGS","https://www.usgs.gov/faqs/can-you-predict-earthquakes","USGS policy","html","contains:predict earthquakes",["all"],"Limits of earthquake prediction"],
    ["SRC-24","WCAG 2.2","W3C","https://www.w3.org/TR/WCAG22/","W3C document terms","html","contains:Contrast (Minimum)",["ui"],"Accessibility contrast"],
    ["SRC-25","hashlib","Python Software Foundation","https://docs.python.org/3.14/library/hashlib.html","PSF documentation terms","html","contains:sha256",["provenance"],"SHA-256 hashing"],
    ["SRC-26","Space Grotesk","Google Fonts","https://raw.githubusercontent.com/google/fonts/main/ofl/spacegrotesk/METADATA.pb","OFL font","text","contains:Space Grotesk|OFL",["ui"],"Display font metadata"],
    ["SRC-27","Manrope","Google Fonts","https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/METADATA.pb","OFL font","text","contains:Manrope|OFL",["ui"],"Body font metadata"],
    ["SRC-28","IBM Plex Mono","Google Fonts","https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexmono/METADATA.pb","OFL font","text","contains:IBM Plex Mono|OFL",["ui"],"Monospace font metadata"]
  ]
}
```

For `contains:` assertions:

- Decode text using its declared encoding, falling back to UTF-8.
- Strip HTML markup for reader-facing text.
- Collapse whitespace.
- Case-fold both operands.
- Require all pipe-separated terms.
- Check raw HTML as a secondary representation for code-oriented terms.

For `pdf:` assertions:

- Require `%PDF-` signature.
- Extract text with the already installed `pypdf`.
- Normalize whitespace and Unicode.
- Apply the same all-term assertion.

Reference verification should run independently from the production data refresh. A third-party documentation outage must not invalidate a previously verified earthquake catalog.

---

# 4. Complete UI/UX design system

## 4.1 Artistic direction

### Concept — The planetary observation room

TELLURIC should resemble a high-end scientific instrument used during a research session.

Its visual identity is built around:

- Near-black green surfaces.
- Fine mineral-green outlines.
- Luminous lime observations.
- Amber for experimental selections.
- Turquoise for mathematical overlays.
- Muted geographical silhouettes.
- Large, legible numerical typography.
- Precise scientific annotation.
- Restrained animation.

The central visual experience is a world map occupying the majority of the screen, surrounded by a small number of carefully organized analytical controls.

Avoid generic dashboard templates, excessive gradients, glass effects, oversized rounded cards, decorative 3D globes, and meaningless animated telemetry.

### Brand mark

Construct the logo using an original inline SVG.

```svg
<svg viewBox="0 0 40 40" fill="none"
     xmlns="http://www.w3.org/2000/svg">
  <circle cx="20" cy="20" r="15"
          stroke="currentColor" stroke-width="1.5"/>
  <ellipse cx="20" cy="20" rx="7" ry="15"
           transform="rotate(-28 20 20)"
           stroke="currentColor" stroke-width="1.2"/>
  <path d="M3 20H13L17 14L22 27L26 20H37"
        stroke="currentColor" stroke-width="1.7"
        stroke-linejoin="round"/>
  <circle cx="31" cy="10" r="2.5"
          fill="currentColor"/>
</svg>
```

Wordmark:

```text
T E L L U R I C
```

Uppercase, Space Grotesk 600, letter spacing `0.16em`.

## 4.2 Complete CSS token sheet

```css
:root {
  color-scheme: dark;

  /* Carbon surfaces */
  --bg: #090F0E;
  --surface-0: #0D1513;
  --surface-1: #111C19;
  --surface-2: #16221F;
  --surface-3: #1B2A26;
  --surface-hover: #20332D;
  --surface-selected: #253C30;
  --surface-overlay: rgb(5 10 9 / 76%);

  /* Borders */
  --border-soft: #253630;
  --border: #354A41;
  --border-strong: #71867C;
  --border-focus: #B4F797;

  /* Typography */
  --text: #F3F6EE;
  --text-secondary: #B6C3BC;
  --text-muted: #93A69D;
  --text-on-accent: #102414;

  /* Brand */
  --accent: #B4F797;
  --accent-hover: #C8FFB2;
  --accent-pressed: #97D97D;
  --accent-soft: rgb(180 247 151 / 12%);

  /* Scientific colors */
  --observed: #B4F797;
  --model: #76DBD4;
  --scenario: #FFB76C;
  --held-out: #F5E7B0;

  /* Status */
  --success: #B4F797;
  --warning: #FFB76C;
  --error: #FF9391;
  --info: #76DBD4;
  --inactive: #93A69D;

  /* Geography */
  --ocean: #0B1413;
  --land: #1B2E29;
  --country-line: #3B544A;
  --graticule: rgb(147 166 157 / 15%);
  --map-label: #B6C3BC;
  --map-selection: #FFB76C;

  /* Cluster categorical palette */
  --cluster-1: #A8F58B;
  --cluster-2: #70DCD5;
  --cluster-3: #FFD080;
  --cluster-4: #F6A4B9;
  --cluster-5: #A7C8FF;
  --cluster-6: #E2B5FF;
  --cluster-noise: #82978D;

  /* Relative density */
  --density-0: #112221;
  --density-1: #19403A;
  --density-2: #22635A;
  --density-3: #318B79;
  --density-4: #66BB8D;
  --density-5: #B4F797;
  --density-6: #F0F8B2;

  /* Type */
  --font-display:
    "Space Grotesk", "Segoe UI Variable Display",
    "Segoe UI", system-ui, sans-serif;

  --font-sans:
    "Manrope", "Segoe UI Variable Text",
    "Segoe UI", system-ui, sans-serif;

  --font-mono:
    "IBM Plex Mono", "Cascadia Mono",
    Consolas, monospace;

  --fs-2xs: 0.6875rem;
  --fs-xs: 0.75rem;
  --fs-sm: 0.8125rem;
  --fs-body: 0.9375rem;
  --fs-md: 1rem;
  --fs-lg: 1.25rem;
  --fs-xl: 1.5rem;
  --fs-2xl: 2rem;
  --fs-3xl: 2.75rem;
  --fs-hero: clamp(2.5rem, 5vw, 5.25rem);

  --lh-tight: 1.08;
  --lh-heading: 1.2;
  --lh-body: 1.6;

  --tracking-label: 0.09em;
  --tracking-display: -0.035em;
  --tracking-mono: -0.015em;

  /* Spacing */
  --s-1: 4px;
  --s-2: 8px;
  --s-3: 12px;
  --s-4: 16px;
  --s-5: 20px;
  --s-6: 24px;
  --s-8: 32px;
  --s-10: 40px;
  --s-12: 48px;
  --s-16: 64px;
  --s-20: 80px;

  /* Geometry */
  --radius-xs: 3px;
  --radius-sm: 6px;
  --radius-md: 10px;
  --radius-lg: 16px;
  --radius-pill: 999px;

  --header-height: 72px;
  --rail-width: 232px;
  --inspector-width: 472px;
  --control-width: 312px;
  --content-max: 1920px;

  /* Elevation */
  --shadow-card:
    0 1px 0 rgb(255 255 255 / 3%);

  --shadow-popover:
    0 12px 36px rgb(0 0 0 / 34%);

  --shadow-drawer:
    -24px 0 72px rgb(0 0 0 / 42%);

  /* Motion */
  --duration-fast: 120ms;
  --duration-normal: 200ms;
  --duration-panel: 280ms;

  --ease:
    cubic-bezier(0.2, 0.75, 0.25, 1);

  /* Accessibility */
  --focus-width: 2px;
  --focus-offset: 4px;
  --target-size: 44px;
}

* {
  box-sizing: border-box;
}

html {
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-sans);
  font-size: 16px;
}

body {
  margin: 0;
  line-height: var(--lh-body);
}

button,
input,
select {
  font: inherit;
}

button {
  cursor: pointer;
}

:focus-visible {
  outline: var(--focus-width) solid var(--border-focus);
  outline-offset: var(--focus-offset);
}

.metric-value,
.numeric,
time {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}
```

### Contrast checks

I calculated the following foreground ratios against `#1B2A26`, the brightest principal surface in this token sheet.

| Foreground | Contrast ratio |
|---|---:|
| Primary text | 13.68:1 |
| Secondary text | 8.20:1 |
| Muted text | 5.82:1 |
| Lime accent | 11.87:1 |
| Amber | 8.71:1 |
| Turquoise | 9.14:1 |
| Error | 7.00:1 |

These exceed the normal-text minimum contrast requirement established by [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

Additional composited states, overlays, map labels, and disabled controls still require browser testing.

## 4.3 Typography and frontend dependencies

Use the verified Google Fonts families:

- [Space Grotesk](https://raw.githubusercontent.com/google/fonts/main/ofl/spacegrotesk/METADATA.pb) for headlines.
- [Manrope](https://raw.githubusercontent.com/google/fonts/main/ofl/manrope/METADATA.pb) for interface text.
- [IBM Plex Mono](https://raw.githubusercontent.com/google/fonts/main/ofl/ibmplexmono/METADATA.pb) for numerical data.

The official metadata declares all three families under OFL.

Direct Google Fonts stylesheet requests were inaccessible during research. Therefore, v1 must use the specified font stacks with installed fonts and system fallbacks. No external font request is necessary for normal application operation.

Optional locally vendored font files require independent verification and inclusion of their corresponding licenses before enabling `@font-face`.

### Visualization dependencies

| Function | Implementation |
|---|---|
| World map | Native HTML Canvas 2D |
| Observation points | Canvas 2D |
| Density raster | Canvas `ImageData` |
| Charts | Native SVG |
| Geographic projection | Pure JavaScript |
| Tooltips | Accessible HTML |
| Icons | Original inline SVG |
| Formula rendering | Native MathML |
| Animation | CSS and `requestAnimationFrame` |
| Client state | ES modules and `EventTarget` |
| HTTP client | Browser `fetch()` |

No external visualization library is required.

## 4.4 Responsive layout

### Desktop — 1440 × 900 reference design

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ ◎ TELLURIC                 Gözlem verisi · UTC          Kaynaklar   ⚙   │
├────────────────┬─────────────────────────────────────────────────────────┤
│                │                                                         │
│  Gözlemevi     │   KÜRESEL GÖZLEM                                        │
│                │   Dünya hareket halinde.                                │
│  01 STRATA     │                                                         │
│  02 ORBIT      │   ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐    │
│  03 APERTURE   │   │ Olaylar  │ │ Kümeler  │ │ Yoğunluk │ │ Kapsama  │    │
│                │   └──────────┘ └──────────┘ └──────────┘ └──────────┘    │
│  ───────────   │                                                         │
│  Deneyler      │   ┌────────────────────────────────┬────────────────┐   │
│  Kaynaklar     │   │                                │                │   │
│  Yöntemler     │   │                                │  Son kayıtlar  │   │
│                │   │      WORLD OBSERVATION MAP     │                │   │
│                │   │                                │  İzmir odağı   │   │
│                │   │                                │                │   │
│                │   └────────────────────────────────┴────────────────┘   │
│                │                                                         │
│  v1.0.0        │   ─────────────── ZAMAN ÇİZELGESİ ──────────────────    │
└────────────────┴─────────────────────────────────────────────────────────┘
```

### Layout measurements

| Viewport | Navigation | Content | Controls |
|---|---|---|---|
| ≥1440 px | 232 px sidebar | 12-column grid, 24 px gaps | 312 px right panel |
| 1200–1439 px | 200 px sidebar | 12 columns, 20 px gaps | 280 px right panel |
| 900–1199 px | 72 px icon rail | 8 columns, 16 px gaps | Collapsible |
| 640–899 px | Top navigation | 6 columns | Below visualization |
| <640 px | Bottom navigation | Single column | Full-width accordions |

Desktop main padding is 32 px.

Mobile main padding is 16 px.

The principal map must occupy at least 52% of the desktop content area's visible surface.

## 4.5 Common components

### KPI card

```text
┌─────────────────────────────────┐
│ KAYITLI DEPREMLER      [SRC-01] │
│                                 │
│ 484                             │
│                                 │
│ USGS · Son bir ay               │
└─────────────────────────────────┘
```

The number above illustrates the inspected snapshot. Runtime content comes exclusively from the active manifest.

Component requirements:

- Height at least 132 px.
- Padding 20 px.
- Radius 10 px.
- Label 12 px uppercase.
- Numerical value 32 px monospace.
- Source badge always visible.
- Missing data displays `—`.
- Never render `0` as a replacement for missing data.

### Provenance badge

```text
[SRC-01]
[SRC-01 · SRC-11]
[SRC-01 +3]
```

Every badge is a native button.

Accessible label:

```text
Veri kaynağını ve hesaplama yöntemini incele
```

When more than two references exist, the badge displays the first source plus the number of additional references.

### Data-state categories

| State | Turkish text | Appearance |
|---|---|---|
| Verified observation | Doğrulanmış kayıt | Lime, circle |
| Derived statistic | Hesaplanan değer | Turquoise, diamond |
| Experimental parameter | Deney parametresi | Amber, square |
| Cached snapshot | Kayıtlı veri | Timestamp and calendar |
| Expired snapshot | Güncelliğini yitirmiş veri | Amber, clock |
| Unavailable | Veri alınamadı | Red, warning marker |
| Pending verification | Doğrulama bekleniyor | Muted, dotted outline |

Color always accompanies an icon or explicit label.

---

## 4.6 Observatory — Landing page

Route:

```text
/#/observatory
```

### Header copy

```text
KÜRESEL GÖZLEMEVİ

Dünya hareket halinde.

Gerçek deprem kayıtlarını keşfet, mekânsal
örüntüleri öğren ve gözlem alanlarını optimize et.
```

Actions:

```text
[ Verileri yenile ]    [ Deney başlat ]
```

### KPI strip

| Label | Value | Sources |
|---|---|---|
| Kayıtlı deprem | Raw qualifying event count | SRC-01, SRC-08 |
| En büyük büyüklük | Maximum source magnitude and its type | SRC-01, SRC-09 |
| İzmir’e en yakın kayıt | Minimum epicentral distance | SRC-01, SRC-03, SRC-11 |
| Veri zamanı | USGS generation UTC | SRC-01, SRC-09 |

### Main visualization

A centered world map displaying:

- Dark land geometry.
- Subtle latitude and longitude lines every 30°.
- Observed earthquake points.
- An amber İzmir reference marker.
- A selected-event detail panel.
- Optional timeline filtering.

#### Map projection

Use Plate Carrée for display, following the [PROJ equidistant cylindrical reference](https://proj.org/en/stable/operations/projections/eqc.html).

For drawable dimensions \(W,H\):

\[
x=W\frac{\lambda_{\deg}+180}{360}
\]

\[
y=H\frac{90-\phi_{\deg}}{180}
\]

Use a 2:1 geographical viewport.

This projection is exclusive to rendering. All scientific distances remain spherical.

#### Point appearance

```javascript
radiusPx = Math.max(
  2.5,
  Math.min(9, 2.5 + 1.5 * (magnitude - 4.5))
);
```

This is an interface encoding rule. It has no physical energy interpretation.

### Selected-event panel

```text
SEÇİLİ KAYIT                         [SRC-01]

{place}

Büyüklük                {mag} {magType}
Derinlik                {depth_km} km
Kaynak zamanı           {utc}
İzmir uzaklığı          {distance_km} km
Kayıt kimliği           {event_id}
İnceleme durumu         {status}

[ USGS kaydını aç ↗ ]
```

Only show `properties.url` after confirming it is HTTPS and points to the expected USGS host.

### Timeline

- One bar per UTC day.
- Last 28 complete study intervals aligned to snapshot generation.
- Hover and keyboard focus reveal interval and record count.
- Brush selection filters visible observations.
- Reset button restores the full interval.

---

## 4.7 STRATA view

Route:

```text
/#/strata
```

Hero:

```text
01 / STRATA

Depremler nerede ve ne zaman kümeleniyor?

Mekânsal ve zamansal komşulukları değiştirerek
katalogdaki örüntüleri keşfet.
```

Layout:

```text
┌─────────────────────────────────────────────┬───────────────────┐
│                                             │ DENEY AYARLARI    │
│                                             │                   │
│       CLUSTER MAP                           │ Mesafe            │
│                                             │ 100 km            │
│                                             │                   │
│                                             │ Zaman             │
│                                             │ 48 saat           │
│                                             │                   │
│                                             │ En az kayıt       │
│                                             │ 4                 │
│                                             │                   │
│                                             │ [ Analiz et ]     │
├─────────────────────────────────────────────┴───────────────────┤
│ KÜME SAYISI    ÇEKİRDEK     SINIR      KÜME DIŞI                │
├────────────────────────────────┬────────────────────────────────┤
│ Küme büyüklükleri              │ Küme ayrıntıları               │
└────────────────────────────────┴────────────────────────────────┘
```

Controls:

| Label | Input | Bounds |
|---|---|---|
| Mekânsal komşuluk | Range + numeric | 10–500 km, step 10 |
| Zamansal komşuluk | Range + numeric | 1–168 h, step 1 |
| Minimum gözlem | Integer | 2–20 |
| Minimum büyüklük | Range | 4.5–7.5, step 0.1 |
| Küme dışı kayıtlar | Toggle | On |
| Temsilci kayıtlar | Toggle | On |
| Gösterim | Segmented | Kümeler / Kayıtlar |

Cluster representation:

- Core points use filled circles.
- Border points use outlined circles.
- Noise uses small crosses.
- Representatives use double rings.

Cluster table:

```text
Küme | Kayıt | Çekirdek | Süre | En büyük M | Temsilci | Kaynak
```

Each row links to its constituent raw events through provenance.

---

## 4.8 ORBIT view

Route:

```text
/#/orbit
```

Hero:

```text
02 / ORBIT

Geçmiş kayıtlar yeni konumları ne kadar açıklıyor?

Küre üzerinde bir olasılık yoğunluğu öğren ve
modeli ayrılmış kayıtlarla değerlendir.
```

Primary visual:

```text
┌───────────────────────────────────────────────────────────────┐
│ EĞİTİM                 DOĞRULAMA               TEST            │
│ ██████████████████     █████                   █████          │
│ 18 gün                 5 gün                   5 gün          │
├─────────────────────────────────────────┬─────────────────────┤
│                                         │ MODEL               │
│    SPHERICAL RELATIVE DENSITY MAP       │ κ                   │
│                                         │ α                   │
│                                         │ Ağırlıklandırma     │
│                                         │                     │
│                                         │ [ Modeli çalıştır ] │
├─────────────────────────────────────────┴─────────────────────┤
│ Doğrulama matrisi        │ Test sonuçları                     │
│ κ × α                    │ Olay / Küme / Tekdüze              │
└───────────────────────────────────────────────────────────────┘
```

Controls:

```text
Ağırlıklandırma
(•) Her kayıt eşit
( ) Her küme eşit

Katalog sürümü
(•) Olay zamanına göre
( ) Sonradan güncellenenleri hariç tut

Yoğunluk katmanı
[ Açık ]

Test kayıtları
[ Kapalı ]
```

Density raster:

```text
Width:  360
Height: 180
```

Evaluate at cell centers:

```text
longitude = -179.5 + column
latitude  =   89.5 - row
```

Return the relative log-density gain.

Display colors using:

```javascript
t = Math.min(1, Math.max(0, (logRatio + 4) / 10));
```

Interpolate between the seven density tokens.

Legend ticks:

```text
−4     −2      0      +2      +4      +6
```

Label:

```text
Tekdüze dağılıma göre log yoğunluk
```

The display clipping range is a visual setting. It must never affect evaluation metrics.

### Revision panel

```text
KATALOG GÜNCELLEMELERİ

Eğitim dönemine ait bazı kayıtlar test dönemi
başladıktan sonra güncellenmiştir.

Sonradan güncellenen kayıtlar     {count}
Eğitim kayıtları                 {total}

[ Duyarlılık analizini çalıştır ]
```

### Result explanation

```text
Pozitif bilgi kazancı, modelin test konumlarına
tekdüze dağılımdan daha yüksek ortalama log
yoğunluk atadığını gösterir.

Bu sonuç bir deprem tahmini değildir.
```

---

## 4.9 APERTURE view

Route:

```text
/#/aperture
```

Hero:

```text
03 / APERTURE

Sınırlı gözlem bütçesiyle ne kadar alanı kapsayabilirsin?

Gözlem pencerelerini seç, örtüşmeyi incele ve
sonuçları geçmiş kayıtlar üzerinde karşılaştır.
```

Layout:

```text
┌─────────────────────────────────────────┬─────────────────────┐
│                                         │ GÖZLEM BÜTÇESİ      │
│                                         │                     │
│     SELECTED OBSERVATION WINDOWS        │ 08 / 30             │
│                                         │                     │
│                                         │ Yarıçap             │
│                                         │ 250 km              │
│                                         │                     │
│                                         │ [ Optimize et ]     │
├─────────────────────────────────────────┴─────────────────────┤
│ EK KAPSAMA            │ STRATEJİ KARŞILAŞTIRMASI              │
│                       │                                       │
│ 1 2 3 4 5 6 7 8       │ Kapsama / Yoğunluk                    │
├───────────────────────┴───────────────────────────────────────┤
│ SEÇİLEN GÖZLEM PENCERELERİ                                    │
└───────────────────────────────────────────────────────────────┘
```

Use separate map shapes:

- Lime outline for greedy selections.
- Dashed amber outline for density baseline.
- Pale-yellow diamonds for held-out events.
- Numeric labels corresponding to selection order.

Generate each observation boundary from a spherical destination calculation or classify the displayed raster by haversine distance to the selected center.

The second implementation is preferred for v1 because it reuses SRC-11 directly and avoids introducing another geographical formula.

Selection table:

```text
Sıra | Kayıt kimliği | Enlem | Boylam | Ek kapsama | Toplam | Kaynak
```

Report comparisons:

```text
Eğitim kapsamı
Test kapsamı
Ek kapsama
Kullanılan gözlem penceresi
Teorik yaklaşım garantisi
```

---

## 4.10 Source Provenance & Verification Inspector

This is a mandatory shared component.

Route state:

```text
/#/orbit?inspect=SRC-01,SRC-14,SRC-20&metric=test_ig
```

Desktop dimensions:

```text
Width: 472 px
Height: 100dvh
Position: fixed right
```

Mobile dimensions:

```text
Width: 100vw
Height: 100dvh
```

### Drawer design

```text
┌─────────────────────────────────────────────┐
│ KAYNAK VE DOĞRULAMA                     ×   │
│                                             │
│ Test bilgi kazancı                          │
│ Hesaplanan değer                            │
│                                             │
│ [ Veri ] [ Yöntem ] [ Doğrulama ]           │
│                                             │
│ SRC-01                                      │
│ USGS — M4.5+ Past Month                     │
│                                             │
│ Yayıncı        USGS                         │
│ Biçim          GeoJSON                      │
│ Lisans         USGS kullanım koşulları       │
│ HTTP           {measured_http_status}       │
│ Alınma zamanı  {retrieved_utc}              │
│ Kayıt sayısı   {record_count}               │
│                                             │
│ SHA-256                                     │
│ {full_64_character_checksum}                │
│ [ Kopyala ]                                 │
│                                             │
│ [ Birincil kaynağı aç ↗ ]                   │
│                                             │
│ HESAPLAMA YÖNTEMİ                           │
│                                             │
│ IG = mean(log(p / u))                       │
│                                             │
│ [SRC-14] [SRC-18] [SRC-20]                  │
│                                             │
│ DENEY PARAMETRELERİ                         │
│ κ                    {kappa}                │
│ α                    {alpha}                │
│ Test kayıtları       {test_count}           │
│                                             │
│ [ Deney kaydını indir ]                     │
└─────────────────────────────────────────────┘
```

### Mandatory lineage mappings

| UI element | Data sources | Method sources |
|---|---|---|
| Earthquake count | 01 | 08, 09 |
| Maximum magnitude | 01 | 09 |
| İzmir distance | 01, 03 | 11 |
| Country basemap | 04 | 22 |
| Cluster membership | 01 | 11, 12, 13 |
| Cluster weights | 01 | 12, 13, 17 |
| Density map | 01 | 14, 15, 16, 17, 18 |
| Validation heatmap | 01 | 14, 18, 19 |
| Test information gain | 01 | 14, 18, 19, 20 |
| Revision count | 01 | 09, 19 |
| Observation window | 01 | 11, 21 |
| Coverage | 01 | 11, 21 |
| Approximation guarantee | — | 21 |
| Scientific limitation | — | 23 |

No KPI, chart, formula, analytical map layer, or table row may be rendered without a resolvable provenance reference.

### Interaction requirements

- Opening records the previous focus target.
- Focus moves into the drawer.
- Tab navigation remains inside the drawer.
- Escape closes it.
- Closing restores previous focus.
- Underlying content becomes inert.
- URLs open using `noopener noreferrer`.
- Checksum copying announces success through `aria-live`.
- A failed or unverified HTTP request never displays a green `200 OK`.

---

# 5. Complete file tree and engineering contracts

## 5.1 File tree

```text
telluric/
│
├── server.py
├── README.md
├── ATTRIBUTION.md
├── .gitignore
│
├── config/
│   ├── sources.json
│   ├── methods.json
│   └── defaults.json
│
├── scripts/
│   ├── __init__.py
│   ├── fetch_verified_sources.py
│   └── verify_manifest.py
│
├── core/
│   ├── __init__.py
│   ├── models.py
│   ├── catalog.py
│   ├── geometry.py
│   ├── provenance.py
│   ├── experiments.py
│   ├── serialization.py
│   └── errors.py
│
├── engines/
│   ├── __init__.py
│   ├── strata.py
│   ├── orbit.py
│   └── aperture.py
│
├── api/
│   ├── __init__.py
│   ├── routes.py
│   ├── handlers.py
│   ├── validation.py
│   └── responses.py
│
├── schemas/
│   ├── provenance_manifest.schema.json
│   ├── event.schema.json
│   ├── experiment.schema.json
│   └── response.schema.json
│
├── data/
│   ├── .gitkeep
│   ├── provenance_manifest.json          [generated]
│   ├── verified/
│   │   └── {snapshot_id}/                [generated]
│   │       ├── SRC-01.geojson
│   │       ├── SRC-02.geojson
│   │       ├── SRC-03.json
│   │       ├── SRC-04.geojson
│   │       └── manifest.json
│   ├── evidence/
│   │   └── {source_id}/                  [generated]
│   │       └── {sha256}.json
│   ├── staging/                          [generated]
│   └── experiments/                      [generated]
│       └── {experiment_id}.json
│
├── web/
│   ├── index.html
│   ├── favicon.svg
│   │
│   ├── css/
│   │   ├── tokens.css
│   │   ├── base.css
│   │   ├── shell.css
│   │   ├── components.css
│   │   ├── maps.css
│   │   ├── views.css
│   │   └── responsive.css
│   │
│   ├── js/
│   │   ├── app.js
│   │   ├── api.js
│   │   ├── store.js
│   │   ├── router.js
│   │   ├── format.js
│   │   ├── i18n-tr.js
│   │   │
│   │   ├── components/
│   │   │   ├── shell.js
│   │   │   ├── metric.js
│   │   │   ├── controls.js
│   │   │   ├── source-badge.js
│   │   │   ├── inspector.js
│   │   │   ├── table.js
│   │   │   ├── tooltip.js
│   │   │   └── formula.js
│   │   │
│   │   ├── maps/
│   │   │   ├── projection.js
│   │   │   ├── base-map.js
│   │   │   ├── event-layer.js
│   │   │   ├── density-layer.js
│   │   │   ├── coverage-layer.js
│   │   │   └── interaction.js
│   │   │
│   │   ├── charts/
│   │   │   ├── timeline.js
│   │   │   ├── bars.js
│   │   │   ├── matrix.js
│   │   │   └── comparison.js
│   │   │
│   │   └── views/
│   │       ├── observatory.js
│   │       ├── strata.js
│   │       ├── orbit.js
│   │       ├── aperture.js
│   │       ├── experiments.js
│   │       ├── sources.js
│   │       └── methods.js
│   │
│   └── assets/
│       ├── logo.svg
│       └── icons.svg
│
└── tests/
    ├── conftest.py
    ├── test_catalog.py
    ├── test_geometry.py
    ├── test_provenance.py
    ├── test_strata.py
    ├── test_orbit.py
    ├── test_aperture.py
    ├── test_pipeline.py
    ├── test_api.py
    ├── test_live_sources.py
    ├── test_frontend_contracts.py
    ├── browser_qa.md
    └── reference_experiment.md
```

## 5.2 Runtime dependency policy

Required Python imports:

```python
import argparse
import collections
import dataclasses
import datetime
import hashlib
import html.parser
import http.server
import itertools
import json
import math
import os
import pathlib
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid

import numpy as np
```

Optional verification dependency:

```python
from pypdf import PdfReader
```

Testing:

```python
import pytest
```

Explicitly exclude:

```text
scikit-learn runtime
SciPy runtime
GeoPandas
Shapely
PyTorch
TensorFlow
FastAPI
GDAL installation
PostgreSQL
Docker
Redis
Webpack
Vite
npm runtime packages
```

Scientific references to SciPy and scikit-learn establish definitions. Their algorithms are implemented independently using NumPy.

## 5.3 Defaults

`config/defaults.json`

```json
{
  "version": "1.0.0",
  "server": {
    "host": "127.0.0.1",
    "port": 8780,
    "max_request_bytes": 65536
  },
  "data": {
    "catalog_source": "SRC-01",
    "latest_source": "SRC-02",
    "city_source": "SRC-03",
    "map_source": "SRC-04",
    "focus_plate": "35",
    "timeout_seconds": 20,
    "attempts": 3,
    "catalog_ttl_seconds": 900,
    "latest_ttl_seconds": 300,
    "static_ttl_seconds": 2592000,
    "reference_ttl_seconds": 2592000
  },
  "geometry": {
    "radius_km": 6371.0
  },
  "strata": {
    "eps_km": 100,
    "eps_hours": 48,
    "min_samples": 4,
    "min_mag": 4.5
  },
  "orbit": {
    "days": 28,
    "validation_days": 5,
    "test_days": 5,
    "kappas": [0, 4, 16, 64, 256, 1024, 4096, 16384],
    "alphas": [0, 0.05, 0.2],
    "weights": "group",
    "replay": "origin",
    "raster_width": 360,
    "raster_height": 180,
    "batch_size": 512
  },
  "aperture": {
    "budget": 8,
    "radius_km": 250,
    "target_mode": "group",
    "exact_combination_limit": 200000
  }
}
```

All refresh periods, limits, and defaults are application engineering choices.

## 5.4 Shared Python models

`core/models.py`

```python
from dataclasses import dataclass
from typing import Literal

WeightMode = Literal["event", "group"]
ReplayMode = Literal["origin", "revision_filtered"]


@dataclass(frozen=True, slots=True)
class Event:
    id: str
    time_ms: int
    updated_ms: int
    lon: float
    lat: float
    depth_km: float
    mag: float
    mag_type: str | None
    place: str | None
    status: str | None
    network: str | None
    url: str | None
    source_id: str = "SRC-01"


@dataclass(frozen=True, slots=True)
class Catalog:
    snapshot_id: str
    generated_ms: int
    events: tuple[Event, ...]
    raw_count: int
    excluded_count: int


@dataclass(frozen=True, slots=True)
class ClusterConfig:
    eps_km: float = 100.0
    eps_hours: float = 48.0
    min_samples: int = 4
    min_mag: float = 4.5


@dataclass(frozen=True, slots=True)
class OrbitConfig:
    weights: WeightMode = "group"
    replay: ReplayMode = "origin"
    cluster: ClusterConfig = ClusterConfig()


@dataclass(frozen=True, slots=True)
class ApertureConfig:
    budget: int = 8
    radius_km: float = 250.0
    target_mode: WeightMode = "group"
```

Additional result dataclasses must expose exactly the JSON fields specified in §5.9.

## 5.5 Source fetching contract

`scripts/fetch_verified_sources.py`

```python
from pathlib import Path
from typing import Any


def load_registry(
    path: Path
) -> dict[str, dict[str, Any]]:
    ...


def fetch_bytes(
    url: str,
    *,
    timeout_seconds: float = 20.0,
    max_bytes: int = 25_000_000,
    attempts: int = 3
) -> tuple[bytes, int, dict[str, str], str]:
    ...


def validate_payload(
    source: dict[str, Any],
    payload: bytes
) -> dict[str, Any]:
    ...


def sha256_bytes(
    payload: bytes
) -> str:
    ...


def verify_source(
    source: dict[str, Any],
    *,
    staging_dir: Path
) -> dict[str, Any]:
    ...


def verify_references(
    registry: dict[str, dict[str, Any]],
    *,
    evidence_dir: Path
) -> list[dict[str, Any]]:
    ...


def build_manifest(
    *,
    snapshot_id: str,
    records: list[dict[str, Any]],
    previous_snapshot_id: str | None
) -> dict[str, Any]:
    ...


def publish_snapshot(
    staging_dir: Path,
    data_dir: Path,
    manifest: dict[str, Any]
) -> Path:
    ...


def refresh_sources(
    *,
    root: Path,
    force: bool = False,
    verify_docs: bool = False
) -> dict[str, Any]:
    ...


def main() -> int:
    ...
```

### Fetching behavior

1. Read `config/sources.json`.
2. Accept only registered full HTTPS URLs.
3. Reject arbitrary user-supplied upstream URLs.
4. Use the standard-library TLS client.
5. Set a descriptive User-Agent.
6. Apply a 20-second timeout.
7. Retry transient failures three times with waits of 1 and 3 seconds.
8. Respect `Retry-After` for HTTP 429 when bounded by the configured refresh process.
9. Require a successful HTTP 200.
10. Read bounded bytes.
11. Compute SHA-256 on the precise downloaded bytes.
12. Validate schema and semantic assertions.
13. Write into a unique staging directory.
14. Re-read each staged file and recompute its checksum.
15. Publish the completed snapshot.
16. Atomically replace the active manifest using `os.replace`.

Never replace a valid active catalog with an invalid download.

### Criticality

| Source | Failure behavior |
|---|---|
| SRC-01 | Retain previous valid catalog or disable engines |
| SRC-02 | Disable latest-record widget |
| SRC-03 | Disable İzmir-specific metrics |
| SRC-04 | Display graticule-only map and explicit missing-basemap state |
| SRC-05–28 | Preserve per-reference verification results and display warnings |

A source that fails before any successful retrieval has no invented timestamp, checksum or record count.

### Documentation evidence

For scientific documents, store verification metadata, original-byte digest, and evidence of the assertions performed.

Do not publicly mirror copyrighted PDFs or entire third-party documentation pages.

The inspector must distinguish:

```text
Yerel veri dosyası
Kaynak belge özeti
```

For locally retained data, the checksum verifies the disk file.

For citation-only documents, the inspector displays their retrieved-byte digest and identifies the retained evidence record separately.

## 5.6 Geometry and catalog interfaces

`core/geometry.py`

```python
import numpy as np
from numpy.typing import NDArray

FloatArray = NDArray[np.float64]


def haversine_km(
    lat1: FloatArray,
    lon1: FloatArray,
    lat2: FloatArray,
    lon2: FloatArray
) -> FloatArray:
    ...


def pairwise_km(
    lat_deg: FloatArray,
    lon_deg: FloatArray
) -> FloatArray:
    ...


def cross_distance_km(
    a_lat: FloatArray,
    a_lon: FloatArray,
    b_lat: FloatArray,
    b_lon: FloatArray
) -> FloatArray:
    ...


def unit_vectors(
    lat_deg: FloatArray,
    lon_deg: FloatArray
) -> FloatArray:
    ...


def medoid_index(
    distance_matrix: FloatArray,
    member_indices: NDArray[np.int64]
) -> int:
    ...
```

`core/catalog.py`

```python
def parse_usgs_catalog(
    raw: dict,
    *,
    snapshot_id: str
) -> Catalog:
    ...


def load_catalog(
    data_dir: Path,
    snapshot_id: str | None = None
) -> Catalog:
    ...


def filter_events(
    catalog: Catalog,
    *,
    start_ms: int,
    end_ms: int,
    min_mag: float
) -> tuple[Event, ...]:
    ...


def load_focus_city(
    data_dir: Path,
    plate: str = "35"
) -> dict:
    ...


def nearest_event(
    events: tuple[Event, ...],
    *,
    lat: float,
    lon: float
) -> tuple[Event, float] | None:
    ...
```

## 5.7 Engine function signatures

### STRATA

`engines/strata.py`

```python
def build_neighborhoods(
    events: tuple[Event, ...],
    config: ClusterConfig
) -> tuple[np.ndarray, np.ndarray]:
    """
    Return:
        distances_km: float64[N,N]
        neighbors: bool[N,N]
    """
    ...


def expand_clusters(
    neighbors: np.ndarray,
    min_samples: int
) -> tuple[np.ndarray, np.ndarray]:
    """
    Return:
        labels: int32[N], noise=-1
        core_mask: bool[N]
    """
    ...


def group_identifiers(
    labels: np.ndarray
) -> np.ndarray:
    """
    Return a dense integer group ID per event.
    Each noise event receives a unique group.
    """
    ...


def sample_weights(
    labels: np.ndarray,
    mode: WeightMode
) -> np.ndarray:
    ...


def summarize_clusters(
    events: tuple[Event, ...],
    labels: np.ndarray,
    core_mask: np.ndarray,
    distances_km: np.ndarray
) -> list[dict]:
    ...


def run_strata(
    events: tuple[Event, ...],
    config: ClusterConfig
) -> dict:
    ...
```

### ORBIT

`engines/orbit.py`

```python
def chronological_split(
    catalog: Catalog,
    replay: ReplayMode
) -> dict[str, tuple[Event, ...]]:
    """
    Return train, validation, final_train, test.
    """
    ...


def logsumexp_rows(
    values: np.ndarray
) -> np.ndarray:
    ...


def vmf_log_relative_density(
    query_xyz: np.ndarray,
    train_xyz: np.ndarray,
    weights: np.ndarray,
    *,
    kappa: float,
    alpha: float,
    batch_size: int = 512
) -> np.ndarray:
    ...


def select_hyperparameters(
    train: tuple[Event, ...],
    validation: tuple[Event, ...],
    weights: np.ndarray
) -> dict:
    ...


def evaluate_model(
    train: tuple[Event, ...],
    test: tuple[Event, ...],
    weights: np.ndarray,
    *,
    kappa: float,
    alpha: float
) -> dict:
    ...


def density_grid(
    train: tuple[Event, ...],
    weights: np.ndarray,
    *,
    kappa: float,
    alpha: float,
    width: int = 360,
    height: int = 180
) -> dict:
    ...


def run_orbit(
    catalog: Catalog,
    config: OrbitConfig,
    *,
    include_grid: bool = True
) -> dict:
    ...
```

### APERTURE

`engines/aperture.py`

```python
def build_coverage_masks(
    distances_km: np.ndarray,
    group_ids: np.ndarray,
    radius_km: float
) -> tuple[list[int], int]:
    ...


def greedy_maximum_coverage(
    masks: list[int],
    priorities: np.ndarray,
    budget: int
) -> dict:
    ...


def density_baseline(
    masks: list[int],
    priorities: np.ndarray,
    budget: int
) -> dict:
    ...


def exact_small_instance(
    masks: list[int],
    budget: int,
    *,
    combination_limit: int = 200_000
) -> dict | None:
    ...


def evaluate_heldout_coverage(
    centers: tuple[Event, ...],
    test: tuple[Event, ...],
    radius_km: float
) -> dict:
    ...


def run_aperture(
    catalog: Catalog,
    orbit_config: OrbitConfig,
    config: ApertureConfig
) -> dict:
    ...
```

## 5.8 Exact provenance manifest schema

`schemas/provenance_manifest.schema.json`

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "TelluricProvenanceManifest",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "schema_version",
    "snapshot_id",
    "created_utc",
    "previous_snapshot_id",
    "sources"
  ],
  "properties": {
    "schema_version": {
      "const": "1.0"
    },
    "snapshot_id": {
      "type": "string",
      "pattern": "^[0-9]{8}T[0-9]{6}Z-[a-f0-9]{12}$"
    },
    "created_utc": {
      "type": "string",
      "format": "date-time",
      "pattern": "Z$"
    },
    "previous_snapshot_id": {
      "type": ["string", "null"]
    },
    "sources": {
      "type": "array",
      "minItems": 1,
      "items": {
        "$ref": "#/$defs/source"
      }
    }
  },
  "$defs": {
    "source": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "source_id",
        "title",
        "publisher",
        "exact_url_or_api_query",
        "license",
        "response_format",
        "verification_method",
        "used_in_modules",
        "exact_scientific_or_factual_claim",
        "status",
        "http_status",
        "retrieved_utc",
        "checked_utc",
        "sha256",
        "bytes",
        "record_count",
        "local_path",
        "evidence_path",
        "generated_ms",
        "assertions",
        "error"
      ],
      "properties": {
        "source_id": {
          "type": "string",
          "pattern": "^SRC-[0-9]{2}$"
        },
        "title": {
          "type": "string",
          "minLength": 1
        },
        "publisher": {
          "type": "string",
          "minLength": 1
        },
        "exact_url_or_api_query": {
          "type": "string",
          "pattern": "^https://"
        },
        "license": {
          "type": "string"
        },
        "response_format": {
          "enum": [
            "json",
            "geojson",
            "csv",
            "html",
            "pdf",
            "text"
          ]
        },
        "verification_method": {
          "type": "string"
        },
        "used_in_modules": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "minItems": 1
        },
        "exact_scientific_or_factual_claim": {
          "type": "string"
        },
        "status": {
          "enum": [
            "verified",
            "failed",
            "pending",
            "cached"
          ]
        },
        "http_status": {
          "type": ["integer", "null"],
          "minimum": 100,
          "maximum": 599
        },
        "retrieved_utc": {
          "type": ["string", "null"],
          "format": "date-time"
        },
        "checked_utc": {
          "type": "string",
          "format": "date-time"
        },
        "sha256": {
          "type": ["string", "null"],
          "pattern": "^[a-f0-9]{64}$"
        },
        "bytes": {
          "type": ["integer", "null"],
          "minimum": 0
        },
        "record_count": {
          "type": ["integer", "null"],
          "minimum": 0
        },
        "local_path": {
          "type": ["string", "null"],
          "pattern": "^verified/"
        },
        "evidence_path": {
          "type": ["string", "null"],
          "pattern": "^evidence/"
        },
        "generated_ms": {
          "type": ["integer", "null"]
        },
        "assertions": {
          "type": "array",
          "items": {
            "type": "object",
            "additionalProperties": false,
            "required": ["name", "passed"],
            "properties": {
              "name": {
                "type": "string"
              },
              "passed": {
                "type": "boolean"
              }
            }
          }
        },
        "error": {
          "type": ["string", "null"]
        }
      },
      "allOf": [
        {
          "if": {
            "properties": {
              "status": {
                "enum": ["verified", "cached"]
              }
            }
          },
          "then": {
            "properties": {
              "http_status": {
                "const": 200
              },
              "sha256": {
                "type": "string",
                "pattern": "^[a-f0-9]{64}$"
              },
              "retrieved_utc": {
                "type": "string",
                "format": "date-time"
              },
              "bytes": {
                "type": "integer",
                "minimum": 1
              },
              "assertions": {
                "minItems": 1,
                "items": {
                  "properties": {
                    "passed": {
                      "const": true
                    }
                  }
                }
              }
            }
          }
        }
      ]
    }
  }
}
```

Additional semantic validation in `core/provenance.py`:

- Every source ID appears exactly once.
- Every source exists in the registry.
- Every local path resolves inside the module's `data` folder.
- A verified data source has a local file and record count.
- A retained source file matches the recorded byte count and SHA-256.
- Reference-only records may have `record_count = null`.
- `cached` preserves its original successful retrieval timestamp.
- Failed refresh attempts must be recorded separately from the last verified snapshot.

## 5.9 HTTP API contract

### Server entry point

```python
from http.server import (
    BaseHTTPRequestHandler,
    ThreadingHTTPServer
)


class TelluricHandler(BaseHTTPRequestHandler):
    def do_GET(self) -> None:
        ...

    def do_POST(self) -> None:
        ...

    def do_HEAD(self) -> None:
        ...

    def send_json(
        self,
        status: int,
        payload: dict
    ) -> None:
        ...


def create_server(
    host: str = "127.0.0.1",
    port: int = 8780
) -> ThreadingHTTPServer:
    ...


def main() -> int:
    ...
```

Startup sequence:

1. Validate application directory.
2. Verify runtime imports.
3. Acquire refresh lock.
4. Load and verify the last snapshot if one exists.
5. Start local HTTP service.
6. Start one background refresh if needed.
7. Serve the application immediately with a truthful loading state.
8. Run reference checks separately.
9. Print the local URL.

### Route table

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/` | Application shell |
| GET | `/api/health` | Runtime health |
| GET | `/api/config` | Public defaults and parameter bounds |
| GET | `/api/catalog` | Normalized observations |
| GET | `/api/catalog/latest` | Latest informational event |
| GET | `/api/catalog/focus?plate=35` | Verified İzmir reference |
| GET | `/api/map/world` | Verified Natural Earth geometry |
| GET | `/api/summary` | Observatory KPIs |
| GET | `/api/sources` | Complete source registry and status |
| GET | `/api/sources/SRC-01` | Individual provenance |
| GET | `/api/methods` | Method definitions and references |
| GET | `/api/snapshots` | Available immutable snapshots |
| POST | `/api/refresh` | Refresh registered data |
| POST | `/api/verify` | Verify hashes and reference assertions |
| POST | `/api/strata/run` | Cluster analysis |
| POST | `/api/orbit/run` | Train and evaluate model |
| POST | `/api/aperture/run` | Observation optimization |
| GET | `/api/experiments` | Experiment index |
| GET | `/api/experiments/{id}` | Reproducible experiment |
| GET | `/api/experiments/{id}/export` | Download JSON result |
| GET | `/api/experiments/{id}/events.csv` | Download referenced event results |

### Common successful response

The following is a structural contract. Placeholders represent runtime-generated values.

```typescript
type ApiSuccess<T> = {
  ok: true;
  data: T;
  meta: {
    snapshot_id: string | null;
    experiment_id: string | null;
    generated_utc: string;
    duration_ms: number;
    source_ids: string[];
    warnings: string[];
  };
};
```

### Common error

```typescript
type ApiError = {
  ok: false;
  error: {
    code: string;
    message: string;
    details: Record<string, unknown>;
  };
};
```

### HTTP status behavior

| HTTP | Code |
|---:|---|
| 200 | `OK` |
| 202 | `REFRESH_STARTED` |
| 400 | `INVALID_JSON` |
| 404 | `NOT_FOUND` |
| 409 | `REFRESH_RUNNING` |
| 409 | `SNAPSHOT_MISMATCH` |
| 413 | `PAYLOAD_TOO_LARGE` |
| 422 | `INVALID_PARAMETER` |
| 422 | `INSUFFICIENT_DATA` |
| 503 | `SOURCE_UNAVAILABLE` |
| 503 | `CHECKSUM_MISMATCH` |
| 500 | `INTERNAL_ERROR` |

### Request contracts

STRATA:

```json
{
  "snapshot_id": null,
  "eps_km": 100,
  "eps_hours": 48,
  "min_samples": 4,
  "min_mag": 4.5
}
```

ORBIT:

```json
{
  "snapshot_id": null,
  "weights": "group",
  "replay": "origin",
  "cluster": {
    "eps_km": 100,
    "eps_hours": 48,
    "min_samples": 4,
    "min_mag": 4.5
  },
  "include_grid": true
}
```

APERTURE:

```json
{
  "snapshot_id": null,
  "orbit_experiment_id": null,
  "weights": "group",
  "replay": "origin",
  "cluster": {
    "eps_km": 100,
    "eps_hours": 48,
    "min_samples": 4,
    "min_mag": 4.5
  },
  "budget": 8,
  "radius_km": 250,
  "target_mode": "group"
}
```

`null` snapshot ID resolves once to the currently verified snapshot at request start.

An explicitly requested ORBIT experiment must match the supplied snapshot and model configuration.

### Result types

```typescript
type EventRecord = {
  id: string;
  time_ms: number;
  updated_ms: number;
  lon: number;
  lat: number;
  depth_km: number;
  mag: number;
  mag_type: string | null;
  place: string | null;
  status: string | null;
  network: string | null;
  url: string | null;
  source_id: "SRC-01";
};

type ProvenanceRef = {
  data_sources: string[];
  method_sources: string[];
  method_id: string | null;
  event_ids: string[];
  snapshot_id: string;
  experiment_id: string | null;
  parameters: Record<string, unknown>;
};

type CatalogResult = {
  generated_ms: number;
  raw_count: number;
  excluded_count: number;
  events: EventRecord[];
};

type ClusterMember = {
  event_id: string;
  cluster_id: string | null;
  group_id: number;
  role: "core" | "border" | "noise";
  event_weight: number;
  group_weight: number;
};

type ClusterSummary = {
  cluster_id: string;
  representative_event_id: string;
  count: number;
  core_count: number;
  border_count: number;
  duration_hours: number;
  max_mag: number;
  event_ids: string[];
};

type StrataResult = {
  event_count: number;
  cluster_count: number;
  core_count: number;
  border_count: number;
  noise_count: number;
  group_count: number;
  members: ClusterMember[];
  clusters: ClusterSummary[];
  provenance: Record<string, ProvenanceRef>;
};

type CandidateScore = {
  kappa: number;
  alpha: number;
  validation_ig: number;
};

type DensityGrid = {
  width: 360;
  height: 180;
  lon0: -179.5;
  lat0: 89.5;
  dx: 1;
  dy: -1;
  unit: "log_relative_density";
  values: number[];
};

type OrbitResult = {
  weights: "event" | "group";
  replay: "origin" | "revision_filtered";
  train_count: number;
  validation_count: number;
  final_train_count: number;
  test_count: number;
  revised_train_count: number;
  revised_final_train_count: number;
  selected: CandidateScore;
  candidates: CandidateScore[];
  test_ig: number;
  uniform_ig: 0;
  contributions: {
    event_id: string;
    log_relative_density: number;
  }[];
  grid: DensityGrid | null;
  provenance: Record<string, ProvenanceRef>;
};

type WindowSelection = {
  order: number;
  event_id: string;
  lat: number;
  lon: number;
  marginal_gain: number;
  cumulative_gain: number;
};

type CoverageStrategy = {
  selected: WindowSelection[];
  training_covered: number;
  training_total: number;
  training_fraction: number;
  test_covered: number;
  test_total: number;
  test_fraction: number;
  covered_test_ids: string[];
};

type ApertureResult = {
  budget: number;
  radius_km: number;
  target_mode: "event" | "group";
  greedy: CoverageStrategy;
  baseline: CoverageStrategy;
  approximation_lower_bound: number;
  exact_optimum: number | null;
  exact_ratio: number | null;
  provenance: Record<string, ProvenanceRef>;
};
```

No numerical response may contain `NaN`, `Infinity`, or `-Infinity`.

Use:

```python
json.dumps(
    payload,
    ensure_ascii=False,
    allow_nan=False
)
```

### Experiment persistence

Every successful scientific run writes:

```typescript
type ExperimentRecord = {
  schema_version: "1.0";
  experiment_id: string;
  snapshot_id: string;
  engine: "strata" | "orbit" | "aperture";
  engine_version: "1.0.0";
  created_utc: string;
  source_hashes: Record<string, string>;
  parameters: Record<string, unknown>;
  input_event_ids: string[];
  parent_experiment_ids: string[];
  result: StrataResult | OrbitResult | ApertureResult;
};
```

Experiment IDs:

```python
sha256(
    canonical_json({
        "engine": engine,
        "version": version,
        "source_hashes": source_hashes,
        "parameters": parameters
    })
).hexdigest()
```

Canonical serialization:

```python
json.dumps(
    value,
    sort_keys=True,
    separators=(",", ":"),
    ensure_ascii=False,
    allow_nan=False
).encode("utf-8")
```

The same inputs and configuration yield the same experiment ID.

## 5.10 Frontend JavaScript contracts

```javascript
// api.js
export async function getJSON(path, options = {}) {}
export async function postJSON(path, body, options = {}) {}
export async function getCatalog(snapshotId = null) {}
export async function getSources() {}
export async function runStrata(config, signal) {}
export async function runOrbit(config, signal) {}
export async function runAperture(config, signal) {}
export async function refreshSources() {}

// store.js
export function getState() {}
export function setState(patch) {}
export function subscribe(listener) {}
export function resetExperimentState() {}

// router.js
export function parseRoute(hash) {}
export function navigate(route, query = {}) {}
export function startRouter(onRouteChange) {}

// projection.js
export function project(lon, lat, viewport) {}
export function unproject(x, y, viewport) {}
export function normalizeLongitude(lon) {}
export function fitWorld(width, height) {}

// base-map.js
export function createMap(container, options) {}
export function drawCountries(ctx, geojson, viewport) {}
export function drawGraticule(ctx, viewport) {}
export function resizeCanvas(canvas, width, height, dpr) {}

// event-layer.js
export function drawEvents(ctx, events, options) {}
export function pickEvent(x, y, renderedPoints, radius) {}

// density-layer.js
export function drawDensity(ctx, grid, viewport, opacity) {}
export function densityColor(logRelativeDensity) {}

// coverage-layer.js
export function drawCoverage(ctx, centers, radiusKm, viewport) {}

// metric.js
export function createMetric({
  label, value, unit, description, provenance
}) {}

// source-badge.js
export function createSourceBadge(provenance) {}

// inspector.js
export function openInspector(provenance, trigger) {}
export function closeInspector() {}
export function renderSourceRecord(record) {}

// formula.js
export function renderFormula(methodId, provenance) {}

// views/*.js
export async function mount(container, state) {}
export function unmount() {}
```

Additional frontend rules:

- User-derived or upstream strings are inserted using `textContent`.
- A newer control request cancels previous requests with `AbortController`.
- Discard results referring to a superseded snapshot.
- Debounce slider calculation requests by 300 ms.
- Re-render map layers through `requestAnimationFrame`.
- Cap Canvas device-pixel ratio at 2.
- Provide sortable accessible table equivalents for analytical charts.

## 5.11 Local server integrity

- Serve files only from the resolved `web/` directory.
- Disable automatic directory listings.
- Never expose arbitrary local filesystem paths.
- Reject traversal attempts.
- Validate `Host` against the bound local address.
- Reject nonlocal browser origins on state-changing requests.
- Accept only `application/json` for API POST bodies.
- Reject unknown request keys.
- Validate all parameter ranges server-side.
- Restrict concurrent heavy calculations using a two-worker semaphore.
- Use one refresh mutex.
- Preserve immutable snapshots while calculations are running.

---

# 6. Parallel coding subagent work-package split

The implementation team receives this specification as its fixed architecture.

No coding agent has concept-selection, source-selection, scientific-method-selection, or visual-design authority.

## 6.1 Ownership matrix

| Agent | Exclusive file ownership | Deliverable |
|---|---|---|
| `data-provenance-engineer` | `config/sources.json`, `scripts/**`, `core/catalog.py`, `core/provenance.py`, `schemas/provenance_manifest.schema.json`, `schemas/event.schema.json`, `ATTRIBUTION.md`, `data/.gitkeep` | Verified ingestion, catalog normalization, immutable snapshots |
| `engine-coder-1` | `core/geometry.py`, `engines/strata.py` | Spherical geometry and deterministic clustering |
| `engine-coder-2` | `engines/orbit.py` | Stable spherical KDE, temporal validation and revision sensitivity |
| `engine-coder-3` | `engines/aperture.py` | Coverage masks, greedy optimization, baseline and exact small-instance solver |
| `backend-api-coder` | `server.py`, `api/**`, `core/models.py`, `core/experiments.py`, `core/serialization.py`, `core/errors.py`, `core/__init__.py`, `engines/__init__.py`, `config/defaults.json`, `config/methods.json`, `schemas/experiment.schema.json`, `schemas/response.schema.json`, `.gitignore`, `README.md` | Runtime contracts, HTTP layer and integration |
| `frontend-ui-coder` | `web/**` | All interface implementation, rendering, navigation, accessibility |
| `qa-verification-engineer` | `tests/**` | Independent verification and regression reporting |

Production runtime files in `data/` are generated by the source and experiment mechanisms. Agents must never hand-author scientific observations inside that directory.

## 6.2 Execution phases

```text
PHASE 0 — Contract freeze
    backend-api-coder
    └── Shared models, configuration, API schemas

PHASE 1 — Independent implementation
    ├── data-provenance-engineer
    ├── engine-coder-1
    ├── engine-coder-2
    ├── engine-coder-3
    ├── frontend-ui-coder
    ├── backend-api-coder
    └── qa-verification-engineer

PHASE 2 — Integration
    Verified catalog → STRATA
    STRATA → ORBIT
    ORBIT → APERTURE
    HTTP contracts → Frontend

PHASE 3 — Independent validation
    Mathematics
    Source truth
    API contracts
    Browser behavior
    Regression testing

PHASE 4 — Release
    Attribution
    Scientific limitations
    Reproducibility report
    One-command startup
```

## 6.3 Work-package completion criteria

### `data-provenance-engineer`

Must deliver:

- Registry with exactly 28 unique sources.
- Honest HTTP state.
- Raw-byte preservation.
- Schema checks.
- Original retrieval timestamps.
- Disk checksum verification.
- Atomic snapshot publishing.
- Failed-refresh recovery.
- İzmir lookup.
- MIT attribution.

Forbidden:

- Alternative upstream providers.
- Fabricated catalog fixtures in production.
- Hardcoded observed record counts.
- Hardcoded HTTP success states.

### `engine-coder-1`

Must deliver:

- Vectorized spherical distances.
- International date-line handling.
- Deterministic neighborhood expansion.
- Exact core/border/noise partition.
- Independent singleton noise groups.
- Equal-event and equal-group weights.
- Representative-event selection.

### `engine-coder-2`

Must deliver:

- Float64 directional calculations.
- Stable log-density implementation.
- Exactly 22 model candidates.
- Chronological splitting.
- Independent train/final clustering.
- Revision sensitivity.
- Held-out evaluation.
- Batched density raster.

### `engine-coder-3`

Must deliver:

- Integer-bitset coverage.
- Deterministic greedy selections.
- Identical candidate universe for baseline comparison.
- Exact small-instance benchmark.
- Independent evaluation on test events.
- No fabricated observation centers.

### `backend-api-coder`

Must deliver:

- One-command server.
- All specified routes.
- Shared models.
- Input validation.
- Immutable experiment records.
- Strict JSON.
- Local-only binding.
- Startup and error handling.

### `frontend-ui-coder`

Must deliver:

- Exact palette and type scale.
- All specified views.
- Responsive shell.
- Canvas and SVG visualizations.
- Keyboard accessibility.
- Provenance on every analytical element.
- Empty, loading, error, cached, and verified states.

### `qa-verification-engineer`

Must deliver:

- Independent mathematical reference tests.
- Source-integrity tests.
- Network failure tests.
- Browser QA.
- Regression documentation.
- A release report listing actual pass/fail outcomes.

The QA engineer may use clearly labeled miniature mathematical test fixtures under `tests/`. Such fixtures must never appear in production datasets, interface demonstrations, or portfolio results.

---

# 7. Quantitative acceptance criteria and source-truth test matrix

## 7.1 Actual numerical reference experiment

I evaluated the proposed pipeline in memory against the inspected [USGS M4.5+ monthly catalog](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_month.geojson).

This experiment is especially useful because it provides concrete numerical evidence that the proposed architecture works on real observations.

### Catalog snapshot

| Property | Observed value |
|---|---:|
| USGS generated UTC | 2026-12-26 07:02:40 |
| Generated milliseconds | 1798268560000 |
| Raw record count | 484 |
| Unique IDs | 484 |
| Events retained in 28-day study | 465 |
| Excluded for occurring before the study | 19 |
| Training A | 333 |
| Validation B | 73 |
| Final training H | 406 |
| Test C | 59 |

The remote feed changes continuously. These values are dated reference results and must never become hardcoded production requirements.

### Exact windows

| Window | UTC |
|---|---|
| Study start | 2026-11-28 07:02:40 |
| Validation start | 2026-12-16 07:02:40 |
| Test start | 2026-12-21 07:02:40 |
| Study end | 2026-12-26 07:02:40 |

### STRATA reference results

Parameters:

```text
Spatial neighborhood = 100 km
Temporal neighborhood = 48 hours
Minimum samples = 4
```

| Metric | Training A | Final training H |
|---|---:|---:|
| Events | 333 | 406 |
| Clusters | 5 | 5 |
| Core points | 47 | 52 |
| Border points | 1 | 1 |
| Noise points | 285 | 353 |
| Total groups | 290 | 358 |

The final-training invariant holds:

\[
52+1+353=406
\]

The nearest inspected catalog event to the dataset's İzmir reference was `us7000u79f`, at approximately **242.107 km** using the specified spherical-distance calculation.

### ORBIT reference results

| Metric | Equal events | Equal groups |
|---|---:|---:|
| Selected \(\kappa\) | 4096 | 4096 |
| Selected \(\alpha\) | 0.20 | 0.20 |
| Validation gain | 1.988045 | 1.968095 |
| Held-out gain | 1.498048 | 1.586187 |
| Test records | 59 | 59 |
| Positive event-level gains | 40 | 40 |

An independently evaluated unit-vector dot-product calculation reproduced the two held-out scores to within approximately \(5\times10^{-14}\).

The group-balanced model achieved a slightly higher held-out score on this particular split.

That observation alone cannot establish general superiority.

### APERTURE reference results

Parameters:

```text
Budget = 8
Radius = 250 km
```

| Metric | Event objective | Group objective |
|---|---:|---:|
| Training target count | 406 | 358 |
| Greedy targets covered | 124 | 85 |
| Density-baseline targets covered | 42 | 12 |
| Greedy test events covered | 5/59 | 6/59 |
| Density-baseline test events covered | 0/59 | 0/59 |

Greedy marginal gains:

```text
Event mode
42, 20, 12, 12, 11, 9, 9, 9

Group mode
14, 12, 12, 11, 11, 9, 8, 8
```

The selected group-mode centers were:

```text
us6000ufx6
us7000u76d
us6000ugxs
us6000ueyw
us7000u71l
us7000u5im
us6000ugz7
us7000u5mg
```

These are observed USGS event IDs from the inspected snapshot.

### Revision-bias finding

This is one of the most valuable findings of the research.

Of the 406 origin-time-eligible final-training records, **109 had been updated on or after the test cutoff**.

The historical catalog contains information that may have changed during the evaluation interval.

I therefore ran the revision-filtered sensitivity experiment.

| Metric | Equal events | Equal groups |
|---|---:|---:|
| Filtered training A | 171 | 171 |
| Filtered final training H | 297 | 297 |
| Selected \(\kappa\) | 4096 | 4096 |
| Selected \(\alpha\) | 0.20 | 0.20 |
| Validation gain | 1.924958 | 1.881151 |
| Held-out gain | 1.228317 | 1.287561 |
| Test events covered | 5 | 6 |

The score decreased in both weighting modes.

This is precisely why TELLURIC should include a visible revision-sensitivity panel. The portfolio can demonstrate that you investigated the limitations of your own experimental results.

**Reproducibility limitation:** The read-only environment prevented saving the original response bytes and disk manifest. These reference results describe the specific observed response. Exact later reproduction requires the same catalog snapshot, which the rolling endpoint may no longer supply.

---

## 7.2 Mathematical invariants

### Geometry

| Test | Expected outcome |
|---|---|
| Identical coordinates | Distance ≤ `1e-9 km` |
| Symmetry | Absolute difference ≤ `1e-9 km` |
| Antipodal points | Distance approximately `20015.086796 km` |
| Equator longitude difference 1° | Approximately `111.194927 km` |
| Longitude +179.9° versus −179.9° at equator | Approximately `22.238985 km` |
| Unit-vector norm | Error ≤ `1e-12` |
| Pairwise diagonal | All approximately zero |
| Finite input | Finite output |

Use tolerance `1e-5 km` for the quoted analytical-distance checks.

### STRATA

| Test | Acceptance |
|---|---|
| Every event classified | Exactly once |
| Core + border + noise | Equals total |
| Single isolated event, min_samples=2 | Noise |
| Four colocated events in the same window | One cluster when min_samples=4 |
| Temporal separation above threshold | No direct neighborhood |
| Spatial separation exactly at threshold | Included |
| Temporal separation exactly at threshold | Included |
| All noise | One singleton group per event |
| Group-weight sum | `abs(sum-1) < 1e-12` |
| Event-weight sum | `abs(sum-1) < 1e-12` |
| Repeated identical run | Identical labels and representatives |
| Permuted input, sorted internally | Identical memberships |

### ORBIT

| Test | Acceptance |
|---|---|
| \(\kappa=0\) | Log relative density exactly zero |
| One kernel at its center | Matches analytic expression within `1e-10` |
| Large \(\kappa=16384\) | No overflow |
| Weights | Finite and nonnegative |
| Uniform model gain | Exactly 0 |
| Candidate count | Exactly 22 |
| Held-out events included during fitting | Zero |
| Test record accessed by hyperparameter selection | Zero |
| Validation records influencing A weights | Zero |
| Final-training records after cutoff | Zero |
| Revision-filtered training records updated after cutoff | Zero |
| Grid dimensions | 360 × 180 |
| Raster output | 64,800 finite values |
| Repeated evaluation | Absolute score difference ≤ `1e-10` |

Additional normalization test:

Use a single moderate-concentration kernel and numerical spherical quadrature, weighting grid cells by latitude-dependent area.

Require integrated probability within `0.5%` of one at a sufficiently refined test resolution. Do not use the coarse UI raster to validate highly concentrated kernels.

### APERTURE

| Test | Acceptance |
|---|---|
| Selected targets | At most \(K\) |
| All centers from training set | 100% |
| Duplicate candidate IDs | Zero |
| Marginal gains | Nonnegative |
| Greedy marginal gains | Nonincreasing |
| Sum of gains | Equals covered universe size |
| Increasing budget | Coverage never decreases |
| Coverage fractions | Within `[0,1]` |
| Test records influence selection | Zero |
| Exact enumeration benchmark | Greedy never exceeds exact optimum |
| Greedy approximation bound | Satisfied on every enumerated instance |
| Empty target set | Explicit unavailable result |

---

## 7.3 Source-truth matrix

| Test ID | Test | Pass condition |
|---|---|---|
| PV-01 | Registry completeness | Exactly 28 unique IDs |
| PV-02 | HTTPS | All registered upstream URLs use HTTPS |
| PV-03 | Authentication | No upstream API key or login required |
| PV-04 | HTTP inspection | Actual status stored |
| PV-05 | Catalog schema | All required paths validated |
| PV-06 | Catalog raw count | Metadata count equals raw feature count |
| PV-07 | Latest-record schema | Accepts missing metadata.count |
| PV-08 | İzmir identity | Exactly one plate `35` |
| PV-09 | Geography | Valid polygonal geometry |
| PV-10 | Checksum | Recomputed SHA-256 equals manifest |
| PV-11 | Retained source size | Actual bytes equal recorded bytes |
| PV-12 | UTC acquisition | Actual retrieval time recorded |
| PV-13 | Snapshot isolation | Earlier experiments retain their source hashes |
| PV-14 | Invalid response | No publication |
| PV-15 | Corrupt local file | Analysis disabled for affected snapshot |
| PV-16 | Failed refresh | Last verified snapshot preserved |
| PV-17 | Missing initial network | Honest unavailable view |
| PV-18 | KPI lineage | Every KPI has references |
| PV-19 | Chart lineage | Every analytical chart has references |
| PV-20 | Table lineage | Every analytical row has references |
| PV-21 | Formula lineage | Every scientific formula has method references |
| PV-22 | Scenario disclosure | Every experimental parameter labeled |
| PV-23 | Production fixtures | Zero invented observations |
| PV-24 | Latest-event isolation | SRC-02 absent from model inputs |
| PV-25 | Attribution | Required dataset license notices included |

Release requirement:

```text
25 / 25 source-truth tests pass.
```

No source verification test may be marked passed solely because the registry contains a URL.

## 7.4 API smoke checks

Use the standard-library Python HTTP client in automated tests.

Manual Windows checks:

```powershell
Invoke-RestMethod `
  -Uri 'http://127.0.0.1:8780/api/health'
```

```powershell
Invoke-RestMethod `
  -Uri 'http://127.0.0.1:8780/api/summary'
```

```powershell
Invoke-RestMethod `
  -Uri 'http://127.0.0.1:8780/api/sources/SRC-01'
```

STRATA:

```powershell
$body = @{
    eps_km = 100
    eps_hours = 48
    min_samples = 4
    min_mag = 4.5
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri 'http://127.0.0.1:8780/api/strata/run' `
  -ContentType 'application/json' `
  -Body $body
```

ORBIT:

```powershell
$body = @{
    weights = 'group'
    replay = 'origin'
    include_grid = $true
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri 'http://127.0.0.1:8780/api/orbit/run' `
  -ContentType 'application/json' `
  -Body $body
```

APERTURE:

```powershell
$body = @{
    budget = 8
    radius_km = 250
    weights = 'group'
    target_mode = 'group'
    replay = 'origin'
} | ConvertTo-Json

Invoke-RestMethod `
  -Method Post `
  -Uri 'http://127.0.0.1:8780/api/aperture/run' `
  -ContentType 'application/json' `
  -Body $body
```

All missing optional parameters resolve from `config/defaults.json`.

Automated test command:

```powershell
python -m pytest -q
```

Live-source tests:

```powershell
python -m pytest tests/test_live_sources.py -q
```

## 7.5 Performance targets

These are release targets awaiting measurement on the actual Windows computer.

Reference workload:

```text
Catalog size       500 events
Raster             360 × 180
Coverage budget    8
```

| Operation | Target |
|---|---:|
| Cached application startup | ≤2 seconds |
| Health API | ≤50 ms |
| Cached summary API | ≤100 ms |
| STRATA calculation | ≤500 ms |
| ORBIT parameter selection | ≤2 seconds |
| ORBIT full density raster | ≤6 seconds |
| APERTURE optimization | ≤1.5 seconds |
| Source inspector opening | ≤150 ms |
| Map pan and zoom | ≥45 FPS median |
| Peak process memory | ≤600 MB |
| External frontend dependencies | 0 |
| Required npm installations | 0 |
| C++ build steps | 0 |

Measure scientific computation separately from source download and network latency.

Use median and 95th-percentile measurements across ten warm runs.

## 7.6 Live browser QA checklist

Test these viewport dimensions:

```text
1920 × 1080
1440 × 900
1366 × 768
1024 × 768
768 × 1024
390 × 844
360 × 800
```

### Visual QA

- [ ] No unauthorized legacy colors.
- [ ] No Archivo font.
- [ ] No architectural model aesthetic.
- [ ] World geography immediately recognizable.
- [ ] No horizontal page overflow.
- [ ] No clipping of numerical values.
- [ ] Turkish characters render correctly.
- [ ] Map legends remain readable.
- [ ] Primary map remains the visual focal point.
- [ ] Desktop and mobile layouts retain consistent hierarchy.

### Scientific interaction QA

- [ ] Magnitude filter changes qualifying event count.
- [ ] Cluster controls change actual membership.
- [ ] Event selection reveals original USGS ID.
- [ ] İzmir distance updates correctly.
- [ ] Weighting changes regenerate the fitted model.
- [ ] Revision filtering changes eligible training counts when applicable.
- [ ] Density legend distinguishes the uniform baseline.
- [ ] Held-out events never influence fitted results.
- [ ] Observation budget modifies selected windows.
- [ ] Baseline and greedy coverage remain independently visible.

### Provenance QA

- [ ] Every KPI opens the appropriate inspector.
- [ ] Every chart exposes its references.
- [ ] Every analytical table row reaches its underlying observations.
- [ ] Every formula reveals the supporting documentation.
- [ ] Retrieved UTC values match the manifest.
- [ ] SHA-256 values can be copied.
- [ ] External source URLs resolve to the registered origin.
- [ ] Cached records visibly retain their original timestamps.
- [ ] Missing data never produces invented numbers.

### Accessibility QA

- [ ] All controls keyboard-operable.
- [ ] Escape closes the inspector.
- [ ] Inspector focus is restored.
- [ ] Screen-reader labels identify units.
- [ ] Every map has an equivalent event table.
- [ ] Color is accompanied by shape, icon, or text.
- [ ] Reduced-motion preference works.
- [ ] 200% browser zoom remains usable.
- [ ] Text contrast meets WCAG AA.

### Reliability QA

- [ ] First startup with internet access succeeds.
- [ ] First startup without internet reports unavailable data.
- [ ] Cached startup without internet works.
- [ ] Failed downloads do not overwrite verified data.
- [ ] Corrupted files trigger explicit checksum errors.
- [ ] Invalid parameters produce controlled HTTP errors.
- [ ] Simultaneous refresh requests are serialized.
- [ ] Browser console contains no unhandled errors.

---

# 8. Portfolio presentation and final release rubric

This additional section defines how the three projects should be presented after implementation.

## 8.1 GitHub repository headline

```text
TELLURIC
A reproducible GeoAI laboratory for global seismic
clustering, spherical density estimation, and
budget-constrained observation planning.
```

### README opening

> TELLURIC is a local-first scientific computing application that transforms public earthquake observations into reproducible geospatial experiments. It implements deterministic spatiotemporal clustering, numerically stable spherical kernel density estimation, chronological model evaluation, and maximum-coverage optimization using Python, NumPy, and native browser technologies.

### Required README sections

```text
01. Research Questions
02. System Architecture
03. Live Data Sources
04. Mathematical Foundations
05. STRATA
06. ORBIT
07. APERTURE
08. Evaluation Protocol
09. Revision Bias and Limitations
10. Reproducibility
11. Local Installation
12. Test Results
13. Data Attribution
```

## 8.2 Portfolio assessment

| Evaluation category | Weight |
|---|---:|
| Scientific correctness | 20 |
| Machine learning methodology | 18 |
| Data provenance and reproducibility | 17 |
| Optimization quality | 15 |
| User experience and visualization | 12 |
| Software architecture | 10 |
| Performance and portability | 5 |
| Research communication | 3 |
| **Total** | **100** |

### Release classifications

| Score | Classification |
|---|---|
| 95–100 | Flagship portfolio release |
| 90–94 | Strong research-engineering portfolio |
| 80–89 | Substantial technical project |
| Below 80 | Further development required |

Independent release blockers:

- Fabricated observations.
- Incorrect mathematics.
- Test-data leakage.
- Broken provenance.
- Unsupported claims of earthquake prediction.
- Failed one-command startup.
- Unresolved critical API or browser failures.

These blockers override the numerical rubric.

## 8.3 Strategic development sequence

After the complete v1 release, the strongest subsequent development path would be:

| Stage | Capability | Career direction |
|---|---|---|
| V1 | Current specification | GeoAI and scientific software |
| V2 | Longitudinal archived snapshots and multiple evaluation windows | Applied ML research |
| V3 | Independently verified satellite imagery and real acquisition metadata | Earth observation |
| V4 | Observation scheduling with actual orbital constraints | Space systems and autonomous planning |
| V5 | Closed-loop observation policies evaluated against real mission constraints | Physical intelligence and control |

These are future research directions. They introduce no additional production sources or algorithms into the current specification.

---

# Final architectural decision

**Build TELLURIC as one coherent scientific laboratory with three independently demonstrable flagship projects.**

The most compelling portfolio story is the progression from observations to decisions:

```text
STRATA
Can I discover meaningful spatial-temporal structure?

              ↓

ORBIT
Can I learn a probability distribution and
evaluate it honestly on subsequent observations?

              ↓

APERTURE
Can I convert learned geographical structure into
an optimized decision under limited resources?
```

You would be able to explain the mathematics, inspect the underlying records, reproduce the calculations, discuss their limitations, and demonstrate the entire system through a single application.

The live reference experiment already produced an interesting research finding: treating concentrated earthquake groups differently changed held-out performance, and accounting for later catalog revisions reduced the measured scores.

That finding gives TELLURIC something especially valuable for a research-oriented portfolio — **a concrete scientific question, measurable results, and evidence that you examined where those results might be misleading.**