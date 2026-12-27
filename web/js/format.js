const MISSING = "—";

export function isFiniteNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

export function formatNumber(value, digits = 0) {
  if (!isFiniteNumber(value)) return MISSING;
  return value.toLocaleString("tr-TR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}

export function formatInteger(value) {
  if (!isFiniteNumber(value)) return MISSING;
  return Math.round(value).toLocaleString("tr-TR");
}

export function formatSigned(value, digits = 3) {
  if (!isFiniteNumber(value)) return MISSING;
  const prefix = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${prefix}${Math.abs(value).toLocaleString("tr-TR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })}`;
}

export function formatPercent(fraction, digits = 1) {
  if (!isFiniteNumber(fraction)) return MISSING;
  return `%${(fraction * 100).toLocaleString("tr-TR", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  })}`;
}

export function formatMagnitude(mag, magType = null) {
  if (!isFiniteNumber(mag)) return MISSING;
  const num = mag.toLocaleString("tr-TR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  });
  return magType ? `${num} ${magType}` : num;
}

export function formatDistanceKm(km, digits = 1) {
  if (!isFiniteNumber(km)) return MISSING;
  return `${formatNumber(km, digits)} km`;
}

export function formatCoord(value, posLabel, negLabel, digits = 3) {
  if (!isFiniteNumber(value)) return MISSING;
  const dir = value >= 0 ? posLabel : negLabel;
  return `${formatNumber(Math.abs(value), digits)}° ${dir}`;
}

export function formatUtc(input, short = false) {
  if (input === null || input === undefined || input === "") return MISSING;
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return MISSING;
  const pad = (n) => String(n).padStart(2, "0");
  const y = date.getUTCFullYear();
  const m = pad(date.getUTCMonth() + 1);
  const d = pad(date.getUTCDate());
  if (short) return `${y}-${m}-${d}`;
  const hh = pad(date.getUTCHours());
  const mm = pad(date.getUTCMinutes());
  const ss = pad(date.getUTCSeconds());
  return `${y}-${m}-${d} ${hh}:${mm}:${ss} UTC`;
}

export function formatBytes(bytes) {
  if (!isFiniteNumber(bytes)) return MISSING;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, 1)} KB`;
  return `${formatNumber(bytes / (1024 * 1024), 2)} MB`;
}

export function truncateHash(hash, head = 12, tail = 8) {
  if (typeof hash !== "string" || hash.length <= head + tail + 3) {
    return hash || MISSING;
  }
  return `${hash.slice(0, head)}…${hash.slice(-tail)}`;
}

export function haversineKm(lat1Deg, lon1Deg, lat2Deg, lon2Deg) {
  if (
    !isFiniteNumber(lat1Deg) || !isFiniteNumber(lon1Deg) ||
    !isFiniteNumber(lat2Deg) || !isFiniteNumber(lon2Deg)
  ) {
    return null;
  }
  const R = 6371.0;
  const toRad = Math.PI / 180;
  const p1 = lat1Deg * toRad;
  const p2 = lat2Deg * toRad;
  const dp = (lat2Deg - lat1Deg) * toRad;
  const dl = (lon2Deg - lon1Deg) * toRad;
  const sinP = Math.sin(dp / 2);
  const sinL = Math.sin(dl / 2);
  const a = Math.min(1, Math.max(0, sinP * sinP + Math.cos(p1) * Math.cos(p2) * sinL * sinL));
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function safeHttpsUrl(url, allowedHosts = null) {
  if (typeof url !== "string" || !url.trim()) return null;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    if (Array.isArray(allowedHosts) && allowedHosts.length > 0) {
      const host = parsed.hostname.toLowerCase();
      const ok = allowedHosts.some((h) => host === h || host.endsWith(`.${h}`));
      if (!ok) return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

export function safeUsgsUrl(url) {
  return safeHttpsUrl(url, ["earthquake.usgs.gov", "usgs.gov"]);
}

export function createSvgIcon(name, className = "icon") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", className);
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS("http://www.w3.org/2000/svg", "use");
  use.setAttribute("href", `./assets/icons.svg#icon-${name}`);
  svg.appendChild(use);
  return svg;
}

export function createElement(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "className") {
      el.className = value;
    } else if (key === "textContent") {
      el.textContent = value;
    } else if (key === "dataset" && typeof value === "object") {
      for (const [dk, dv] of Object.entries(value)) {
        if (dv !== null && dv !== undefined) el.dataset[dk] = String(dv);
      }
    } else if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) {
      el.setAttribute(key, "");
    } else {
      el.setAttribute(key, String(value));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) {
      el.appendChild(child);
    } else {
      el.appendChild(document.createTextNode(String(child)));
    }
  }
  return el;
}

export function announce(message) {
  const region = document.getElementById("live-region");
  if (!region) return;
  region.textContent = "";
  requestAnimationFrame(() => {
    region.textContent = String(message);
  });
}

export function renderStatePill(stateKey, overrideLabel = null) {
  const map = {
    verified: { label: "Doğrulanmış kayıt", cls: "state-pill--verified", shape: "circle" },
    derived: { label: "Hesaplanan değer", cls: "state-pill--derived", shape: "diamond" },
    experimental: { label: "Deney parametresi", cls: "state-pill--experimental", shape: "square" },
    cached: { label: "Kayıtlı veri", cls: "state-pill--cached", shape: "circle" },
    expired: { label: "Güncelliğini yitirmiş veri", cls: "state-pill--expired", shape: "square" },
    failed: { label: "Veri alınamadı", cls: "state-pill--error", shape: "square" },
    unavailable: { label: "Veri alınamadı", cls: "state-pill--error", shape: "square" },
    pending: { label: "Doğrulama bekleniyor", cls: "state-pill--pending", shape: "circle" }
  };
  const info = map[stateKey] || map.pending;
  return createElement("span", { className: `state-pill ${info.cls}` }, [
    createElement("span", { className: `state-shape state-shape--${info.shape}`, "aria-hidden": "true" }),
    overrideLabel || info.label
  ]);
}
