export class ApiError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR", details = {} } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function fetchStatic(relPath, options = {}) {
  const { signal } = options;
  let res;
  try {
    res = await fetch(relPath, { headers: { Accept: "application/json" }, signal });
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    throw new ApiError("Statik veri dosyasına ulaşılamadı.", { code: "NETWORK_ERROR" });
  }
  if (!res.ok) {
    throw new ApiError(`Veri okunamadı (HTTP ${res.status}).`, { status: res.status, code: `HTTP_${res.status}` });
  }
  return res.json();
}

export async function getJSON(path, options = {}) {
  return fetchStatic(path, options);
}

function nearestVal(val, list) {
  let best = list[0];
  let bestDiff = Math.abs(val - best);
  for (const item of list) {
    const d = Math.abs(val - item);
    if (d < bestDiff) { bestDiff = d; best = item; }
  }
  return best;
}

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371.0;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

async function runClientStrata(body, options) {
  const epsKm = Number(body?.eps_km ?? 100);
  const epsHours = Number(body?.eps_hours ?? 48);
  const minSamples = Number(body?.min_samples ?? 4);
  const minMag = Number(body?.min_mag ?? 4.5);

  if (Math.abs(minMag - 4.5) < 0.01) {
    if (epsKm === 50 && epsHours === 24 && minSamples === 4) return fetchStatic("./static-api/strata_narrow.json", options);
    if (epsKm === 100 && epsHours === 48 && minSamples === 4) return fetchStatic("./static-api/strata_balanced.json", options);
    if (epsKm === 200 && epsHours === 96 && minSamples === 4) return fetchStatic("./static-api/strata_wide.json", options);
  }

  // Real client-side spherical DBSCAN for any custom slider setting
  const baseRes = await fetchStatic("./static-api/catalog.json", options);
  const rawEvents = (baseRes?.data?.events || []).filter((e) => (e.mag ?? -99) >= minMag);
  const events = [...rawEvents].sort((a, b) => (a.time_ms - b.time_ms) || String(a.id).localeCompare(String(b.id)));
  const n = events.length;
  const epsMs = epsHours * 3600 * 1000;

  const neighbors = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) {
    neighbors[i].push(i);
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(events[j].time_ms - events[i].time_ms) > epsMs) break;
      if (haversineKm(events[i].lat, events[i].lon, events[j].lat, events[j].lon) <= epsKm) {
        neighbors[i].push(j);
        neighbors[j].push(i);
      }
    }
  }

  const labels = new Int32Array(n).fill(-1); // -1 noise
  const isCore = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (neighbors[i].length >= minSamples) isCore[i] = 1;
  }

  let cid = 0;
  for (let i = 0; i < n; i++) {
    if (!isCore[i] || labels[i] !== -1) continue;
    cid += 1;
    const queue = [i];
    labels[i] = cid;
    for (let q = 0; q < queue.length; q++) {
      const cur = queue[q];
      if (!isCore[cur]) continue;
      for (const nb of neighbors[cur]) {
        if (labels[nb] === -1) {
          labels[nb] = cid;
          if (isCore[nb]) queue.push(nb);
        }
      }
    }
  }

  let coreCount = 0, borderCount = 0, noiseCount = 0;
  const groups = new Map();
  const members = events.map((ev, i) => {
    const c = labels[i];
    let role = "noise";
    if (c !== -1) {
      role = isCore[i] ? "core" : "border";
      if (role === "core") coreCount++; else borderCount++;
      if (!groups.has(c)) groups.set(c, []);
      groups.get(c).push(ev);
    } else {
      noiseCount++;
    }
    return {
      event_id: ev.id,
      cluster_id: c === -1 ? null : `C${String(c).padStart(4, "0")}`,
      role,
      weight: c === -1 ? 1.0 : 1.0 / (groups.get(c)?.length || 1)
    };
  });

  const clusters = Array.from(groups.entries()).map(([k, evs]) => {
    const id = `C${String(k).padStart(4, "0")}`;
    let maxMag = -Infinity, minT = Infinity, maxT = -Infinity;
    let latSum = 0, lonSum = 0;
    for (const ev of evs) {
      if ((ev.mag ?? -99) > maxMag) maxMag = ev.mag;
      if (ev.time_ms < minT) minT = ev.time_ms;
      if (ev.time_ms > maxT) maxT = ev.time_ms;
      latSum += ev.lat;
      lonSum += ev.lon;
    }
    const rep = evs.reduce((best, ev) => ((ev.mag ?? -99) > (best.mag ?? -99) ? ev : best), evs[0]);
    return {
      cluster_id: id,
      count: evs.length,
      core_count: evs.filter((ev) => members[events.indexOf(ev)]?.role === "core").length,
      border_count: evs.filter((ev) => members[events.indexOf(ev)]?.role === "border").length,
      max_mag: maxMag,
      duration_hours: Math.max(0, (maxT - minT) / 3600000),
      centroid_lat: latSum / evs.length,
      centroid_lon: lonSum / evs.length,
      representative_event_id: rep.id
    };
  });

  return {
    ok: true,
    experiment_id: `client-${Math.round(epsKm)}-${Math.round(epsHours)}-${minSamples}`,
    data: {
      event_count: n,
      cluster_count: clusters.length,
      group_count: clusters.length + noiseCount,
      core_count: coreCount,
      border_count: borderCount,
      noise_count: noiseCount,
      clusters,
      members
    }
  };
}

export async function postJSON(path, body, options = {}) {
  if (path === "/api/strata/run") return runClientStrata(body || {}, options);
  if (path === "/api/orbit/run") {
    const w = body && body.weights === "event" ? "event" : "group";
    const r = body && body.replay === "revision_filtered" ? "revision_filtered" : "origin";
    return fetchStatic(`./static-api/orbit_${w}_${r}.json`, options);
  }
  if (path === "/api/aperture/run") {
    const target = body && body.target_mode === "event" ? "event" : "group";
    const budget = nearestVal(Number(body?.budget ?? 8), [4, 8, 12]);
    const radius = nearestVal(Number(body?.radius_km ?? 250), [150, 250, 400]);
    return fetchStatic(`./static-api/aperture_${target}_k${budget}_r${radius}.json`, options);
  }
  if (path === "/api/pipeline/run") return fetchStatic("./static-api/pipeline_run.json", options);
  if (path === "/api/refresh" || path === "/api/verify") return fetchStatic("./static-api/sources.json", options);
  return fetchStatic("./static-api/summary.json", options);
}

export async function getCatalog(_snapshotId = null, options = {}) {
  return fetchStatic("./static-api/catalog.json", options);
}

export async function getSources(options = {}) {
  return fetchStatic("./static-api/sources.json", options);
}

export async function getSource(sourceId, options = {}) {
  const data = await getSources(options);
  const items = (data && data.data && data.data.sources) || [];
  const match = items.find((s) => s.source_id === sourceId || s.id === sourceId) || null;
  return { ok: Boolean(match), data: match || {} };
}

export async function getHealth(options = {}) {
  return fetchStatic("./static-api/health.json", options);
}

export async function getConfig(options = {}) {
  return fetchStatic("./static-api/config.json", options);
}

export async function getSummary(options = {}) {
  return fetchStatic("./static-api/summary.json", options);
}

export async function getLatestEvent(options = {}) {
  return fetchStatic("./static-api/catalog_latest.json", options);
}

export async function getFocusCity(_plate = "35", options = {}) {
  return fetchStatic("./static-api/catalog_focus_35.json", options);
}

export async function getWorldMap(options = {}) {
  return fetchStatic("./static-api/map_world.json", options);
}

export async function getMethods(options = {}) {
  return fetchStatic("./static-api/methods.json", options);
}

export async function getSnapshots(options = {}) {
  return fetchStatic("./static-api/snapshots.json", options);
}

export async function getExperiments(options = {}) {
  return fetchStatic("./static-api/experiments.json", options);
}

export async function getExperiment(_experimentId, options = {}) {
  return fetchStatic("./static-api/experiments.json", options);
}

export async function runStrata(config, signal) {
  return postJSON("/api/strata/run", config, { signal });
}

export async function runOrbit(config, signal) {
  return postJSON("/api/orbit/run", config, { signal });
}

export async function runAperture(config, signal) {
  return postJSON("/api/aperture/run", config, { signal });
}

export async function refreshSources(options = {}) {
  return postJSON("/api/refresh", {}, options);
}

export async function verifySources(options = {}) {
  return postJSON("/api/verify", {}, options);
}

export function experimentExportUrl(_experimentId) {
  return "./static-api/experiments.json";
}

export function experimentCsvUrl(_experimentId) {
  return "./static-api/catalog.json";
}
