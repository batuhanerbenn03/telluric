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

export async function postJSON(path, body, options = {}) {
  if (path === "/api/strata/run") return fetchStatic("./static-api/strata_default.json", options);
  if (path === "/api/orbit/run") {
    const mode = body && body.replay === "revision_filtered" ? "orbit_revision_filtered.json" : "orbit_origin.json";
    return fetchStatic(`./static-api/${mode}`, options);
  }
  if (path === "/api/aperture/run") return fetchStatic("./static-api/aperture_default.json", options);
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
