const bus = new EventTarget();

const initialExperimentState = () => ({
  strata: {
    config: { eps_km: 100, eps_hours: 48, min_samples: 4, min_mag: 4.5 },
    result: null,
    experimentId: null,
    meta: null,
    status: "idle",
    error: null
  },
  orbit: {
    config: {
      weights: "group",
      replay: "origin",
      cluster: { eps_km: 100, eps_hours: 48, min_samples: 4, min_mag: 4.5 },
      include_grid: true
    },
    result: null,
    experimentId: null,
    meta: null,
    status: "idle",
    error: null
  },
  aperture: {
    config: {
      weights: "group",
      replay: "origin",
      cluster: { eps_km: 100, eps_hours: 48, min_samples: 4, min_mag: 4.5 },
      budget: 8,
      radius_km: 250,
      target_mode: "group"
    },
    result: null,
    experimentId: null,
    meta: null,
    status: "idle",
    error: null
  }
});

let state = {
  route: "observatory",
  query: {},
  health: null,
  config: null,
  snapshotId: null,
  catalog: null,
  catalogStatus: "loading",
  catalogError: null,
  latestEvent: null,
  focusCity: null,
  worldMap: null,
  worldMapStatus: "loading",
  summary: null,
  sources: [],
  sourcesMap: {},
  sourcesStatus: "loading",
  methods: [],
  snapshots: [],
  experiments: [],
  refreshStatus: "idle",
  refreshMessage: null,
  selectedEventId: null,
  timelineRange: null,
  inspector: {
    open: false,
    provenance: null,
    tab: "data"
  },
  ...initialExperimentState()
};

function emit() {
  bus.dispatchEvent(new CustomEvent("change", { detail: state }));
}

export function getState() {
  return state;
}

export function setState(patch) {
  if (typeof patch === "function") {
    state = { ...state, ...patch(state) };
  } else {
    state = { ...state, ...patch };
  }
  emit();
  return state;
}

export function subscribe(listener) {
  const handler = (event) => listener(event.detail);
  bus.addEventListener("change", handler);
  return () => bus.removeEventListener("change", handler);
}

export function resetExperimentState() {
  state = {
    ...state,
    ...initialExperimentState()
  };
  emit();
  return state;
}

export function indexSources(list) {
  const map = {};
  if (Array.isArray(list)) {
    for (const item of list) {
      if (item && item.source_id) {
        map[item.source_id] = item;
      }
    }
  }
  return map;
}
