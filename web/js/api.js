export class ApiError extends Error {
  constructor(message, { status = 0, code = "NETWORK_ERROR", details = {} } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const { signal, method = "GET", body = undefined, headers = {} } = options;
  const init = {
    method,
    headers: { Accept: "application/json", ...headers },
    signal
  };
  if (body !== undefined) {
    init.headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  let res;
  try {
    res = await fetch(path, init);
  } catch (err) {
    if (err && err.name === "AbortError") throw err;
    throw new ApiError("Yerel sunucuya bağlanılamadı.", { code: "NETWORK_ERROR" });
  }

  let payload = null;
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
  }

  if (!res.ok || (payload && payload.ok === false)) {
    const errObj = payload && payload.error ? payload.error : {};
    throw new ApiError(
      errObj.message || `İstek başarısız oldu (HTTP ${res.status}).`,
      {
        status: res.status,
        code: errObj.code || `HTTP_${res.status}`,
        details: errObj.details || {}
      }
    );
  }

  return payload;
}

export async function getJSON(path, options = {}) {
  return request(path, { ...options, method: "GET" });
}

export async function postJSON(path, body, options = {}) {
  return request(path, { ...options, method: "POST", body });
}

export async function getCatalog(snapshotId = null, options = {}) {
  const qs = snapshotId ? `?snapshot_id=${encodeURIComponent(snapshotId)}` : "";
  return getJSON(`/api/catalog${qs}`, options);
}

export async function getSources(options = {}) {
  return getJSON("/api/sources", options);
}

export async function getSource(sourceId, options = {}) {
  return getJSON(`/api/sources/${encodeURIComponent(sourceId)}`, options);
}

export async function getHealth(options = {}) {
  return getJSON("/api/health", options);
}

export async function getConfig(options = {}) {
  return getJSON("/api/config", options);
}

export async function getSummary(options = {}) {
  return getJSON("/api/summary", options);
}

export async function getLatestEvent(options = {}) {
  return getJSON("/api/catalog/latest", options);
}

export async function getFocusCity(plate = "35", options = {}) {
  return getJSON(`/api/catalog/focus?plate=${encodeURIComponent(plate)}`, options);
}

export async function getWorldMap(options = {}) {
  return getJSON("/api/map/world", options);
}

export async function getMethods(options = {}) {
  return getJSON("/api/methods", options);
}

export async function getSnapshots(options = {}) {
  return getJSON("/api/snapshots", options);
}

export async function getExperiments(options = {}) {
  return getJSON("/api/experiments", options);
}

export async function getExperiment(experimentId, options = {}) {
  return getJSON(`/api/experiments/${encodeURIComponent(experimentId)}`, options);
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

export function experimentExportUrl(experimentId) {
  return `/api/experiments/${encodeURIComponent(experimentId)}/export`;
}

export function experimentCsvUrl(experimentId) {
  return `/api/experiments/${encodeURIComponent(experimentId)}/events.csv`;
}
