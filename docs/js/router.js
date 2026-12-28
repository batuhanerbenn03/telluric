const VALID_ROUTES = new Set([
  "story",
  "explore",
  "observatory",
  "strata",
  "orbit",
  "aperture",
  "experiments",
  "sources",
  "methods"
]);

export function parseRoute(hash) {
  const raw = (hash || "").replace(/^#/, "");
  const [pathPart, queryPart] = raw.split("?");
  const cleaned = (pathPart || "/observatory").replace(/^\/+|\/+$/g, "").toLowerCase();
  const route = VALID_ROUTES.has(cleaned) ? cleaned : "observatory";
  const query = {};
  if (queryPart) {
    const params = new URLSearchParams(queryPart);
    for (const [k, v] of params.entries()) {
      query[k] = v;
    }
  }
  return { route, query };
}

export function buildHash(route, query = {}) {
  const safeRoute = VALID_ROUTES.has(route) ? route : "observatory";
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query || {})) {
    if (v !== null && v !== undefined && v !== "") {
      params.set(k, String(v));
    }
  }
  const qs = params.toString();
  return `#/${safeRoute}${qs ? `?${qs}` : ""}`;
}

export function navigate(route, query = {}) {
  const target = buildHash(route, query);
  if (window.location.hash !== target) {
    window.location.hash = target;
  } else {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
}

export function startRouter(onRouteChange) {
  const handle = () => {
    const parsed = parseRoute(window.location.hash);
    onRouteChange(parsed);
  };
  window.addEventListener("hashchange", handle);
  if (!window.location.hash) {
    window.location.replace("#/observatory");
  }
  handle();
  return () => window.removeEventListener("hashchange", handle);
}
