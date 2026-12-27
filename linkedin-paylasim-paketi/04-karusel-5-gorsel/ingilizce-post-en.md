# TELLURIC — LinkedIn Launch Post (English · Final)

Ready to paste directly with `telluric_linkedin_v3_final.mp4`.

---

We cannot predict earthquakes.
But we can turn real global seismic observations into measurable, reproducible decisions.

I am sharing **TELLURIC — Global Seismic Intelligence Laboratory**, an open-science GeoAI platform built on live, verified **USGS M4.5+** catalog data (`488` real events in today's snapshot).

It connects three quantitative research modules end-to-end:

**01 · STRATA — Deterministic Spatiotemporal Clustering**
Partitions seismic sequences in spherical distance and time (ST-DBSCAN) so concentrated clusters do not distort downstream modeling.
→ Live snapshot: **6 primary clusters** (`432` distinct groups). Largest cluster **`C0003`**: **29 events**, max **M 7.4**, spanning **90.5 hours**.

**02 · ORBIT — Spherical Density Estimation & Chronological Testing**
Fits a log-domain **von Mises–Fisher KDE** on historical observations and evaluates strictly out-of-sample on the final 5 days.
→ Live snapshot: **`5.9×` more informative** than a uniform global baseline (`+1.768 nats/event` across `58` held-out events).
→ **Revision-bias audit:** Removing `89` records revised *after* cutoff adjusts performance to **`5.1×`** (`+1.630 nats/event`), quantifying look-ahead catalog bias directly.

**03 · APERTURE — Budget-Constrained Maximum Coverage**
Selects **8 non-overlapping observation windows** (`r = 250 km`) via arbitrary-precision integer bitsets and a greedy submodular optimizer.
→ Live snapshot: **`12.1%` held-out coverage (`7/58`)** vs **`0.0%` (`0/58`)** for a naive density baseline (training: `84/354` vs `14/354`).

**Engineering & scientific discipline:**
- Every metric, map layer, and equation links to its primary source, license, UTC timestamp, and **SHA-256 verification digest**.
- **58 automated tests** covering mathematical invariants, split disjointness, and source integrity.
- **Explicit boundary:** TELLURIC is strictly retrospective — it does **not** predict earthquakes.

As a final-year Urban & Regional Planning student in İzmir, Türkiye, I am bridging spatial systems thinking into **GeoAI, probabilistic ML, and Earth observation engineering**.

Feedback on methodology, evaluation rigor, and roadmap is always welcome.

#GeoAI #EarthObservation #MachineLearning #ScientificComputing #OpenScience #SpatialDataScience #Seismology #Optimization #Python
