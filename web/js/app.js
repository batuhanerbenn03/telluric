import {
  getCatalog,
  getConfig,
  getFocusCity,
  getHealth,
  getLatestEvent,
  getMethods,
  getSources,
  getSummary,
  getWorldMap,
  refreshSources
} from "./api.js";
import { getState, indexSources, resetExperimentState, setState, subscribe } from "./store.js";
import { startRouter } from "./router.js";
import { announce } from "./format.js";
import { createShell, updateShellStatus } from "./components/shell.js";
import { closeInspector, openInspector } from "./components/inspector.js";
import { maybeShowTutorialPrompt, startTutorial } from "./components/tutorial.js";
import { initCommandPalette } from "./components/command.js";
import { MANDATORY_LINEAGE } from "./i18n-tr.js";

import * as storyView from "./views/story3d.js";
import * as playgroundView from "./views/playground.js";
import * as observatoryView from "./views/observatory.js";
import * as strataView from "./views/strata.js";
import * as orbitView from "./views/orbit.js";
import * as apertureView from "./views/aperture.js";
import * as experimentsView from "./views/experiments.js";
import * as sourcesView from "./views/sources.js";
import * as methodsView from "./views/methods.js";

const VIEWS = {
  story: storyView,
  explore: playgroundView,
  observatory: observatoryView,
  strata: strataView,
  orbit: orbitView,
  aperture: apertureView,
  experiments: experimentsView,
  sources: sourcesView,
  methods: methodsView
};

let activeRoute = null;
let activeView = null;
let shell = null;

async function handleRefresh() {
  const st = getState();
  if (st.refreshStatus === "running") return;
  setState({ refreshStatus: "running", refreshMessage: "Kaynaklar yenileniyor…" });
  announce("Kaynak yenileme başlatıldı.");
  try {
    const res = await refreshSources();
    const message = res?.data?.message || "Kaynak yenileme tamamlandı.";
    setState({ refreshStatus: "idle", refreshMessage: message });
    announce(message);
    await loadCoreData();
    if (activeView && shell) {
      await activeView.mount(shell.main, getState());
    }
  } catch (err) {
    setState({ refreshStatus: "error", refreshMessage: err.message });
    announce(`Yenileme başarısız: ${err.message}`);
  }
}

function normalizeSourcesPayload(payload) {
  const data = payload?.data;
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.sources)) return data.sources;
  return [];
}

async function loadCoreData() {
  const prevSnapshot = getState().snapshotId;
  setState({ catalogStatus: "loading", sourcesStatus: "loading", worldMapStatus: "loading" });

  await Promise.allSettled([
    getHealth().then((res) => setState({ health: res?.data || null })),
    getConfig().then((res) => setState({ config: res?.data || null })),
    getSources()
      .then((res) => {
        const list = normalizeSourcesPayload(res);
        setState({
          sources: list,
          sourcesMap: indexSources(list),
          sourcesStatus: "ready"
        });
      })
      .catch(() => setState({ sourcesStatus: "error" })),
    getWorldMap()
      .then((res) => setState({ worldMap: res?.data || null, worldMapStatus: "ready" }))
      .catch(() => setState({ worldMap: null, worldMapStatus: "error" })),
    getFocusCity("35")
      .then((res) => setState({ focusCity: res?.data || null }))
      .catch(() => setState({ focusCity: null })),
    getLatestEvent()
      .then((res) => setState({ latestEvent: res?.data || null }))
      .catch(() => setState({ latestEvent: null })),
    getSummary()
      .then((res) => setState({ summary: res?.data || null }))
      .catch(() => setState({ summary: null })),
    getMethods()
      .then((res) => {
        const d = res?.data;
        setState({ methods: Array.isArray(d) ? d : (d?.methods || []) });
      })
      .catch(() => setState({ methods: [] })),
    getCatalog()
      .then((res) => {
        const nextSnapshot = res?.meta?.snapshot_id || null;
        if (prevSnapshot && nextSnapshot && prevSnapshot !== nextSnapshot) {
          resetExperimentState();
        }
        setState({
          snapshotId: nextSnapshot,
          catalog: res?.data || null,
          catalogStatus: "ready",
          catalogError: null
        });
      })
      .catch((err) => {
        setState({
          catalog: null,
          catalogStatus: "error",
          catalogError: err.message
        });
      })
  ]);
}

function handleInspectQuery(query) {
  if (query && query.inspect) {
    const ids = query.inspect.split(",").map((s) => s.trim()).filter(Boolean);
    const metricKey = query.metric || null;
    const lineage = metricKey ? MANDATORY_LINEAGE[metricKey] : null;
    openInspector({
      title: lineage?.label || "Kaynak ve Doğrulama",
      state: lineage?.data_sources?.length ? "derived" : "experimental",
      data_sources: lineage ? lineage.data_sources : ids,
      method_sources: lineage ? lineage.method_sources : [],
      source_ids: ids
    });
  } else if (getState().inspector.open && !query?.inspect) {
    closeInspector({ syncUrl: false });
  }
}

async function mountRoute({ route, query }) {
  const previousRoute = activeRoute;
  activeRoute = route;
  setState({ route, query });

  if (shell) {
    updateShellStatus(shell, getState());
  }

  if (route !== previousRoute) {
    if (activeView && typeof activeView.unmount === "function") {
      activeView.unmount();
    }
    activeView = VIEWS[route] || observatoryView;
    if (shell) {
      shell.main.replaceChildren();
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      await activeView.mount(shell.main, getState());
      shell.main.focus({ preventScroll: true });
    }
  }

  handleInspectQuery(query);
}

async function bootstrap() {
  const root = document.getElementById("app");
  if (!root) return;

  shell = createShell({
    onRefresh: handleRefresh,
    onOpenTutorial: () => startTutorial()
  });
  root.replaceChildren(shell.root);

  subscribe((nextState) => {
    if (shell) updateShellStatus(shell, nextState);
  });

  initCommandPalette();

  startRouter((parsed) => {
    mountRoute(parsed);
  });

  await loadCoreData();

  if (activeView && shell) {
    await activeView.mount(shell.main, getState());
  }

  maybeShowTutorialPrompt();

  // Real live USGS polling every 60s (SRC-02 latest event — zero synthetic feeds)
  window.setInterval(async () => {
    try {
      const res = await getLatestEvent();
      const nextLatest = res?.data || null;
      if (nextLatest) {
        setState({ latestEvent: nextLatest });
      }
    } catch {
      // Wait quietly for next interval
    }
  }, 60_000);
}

bootstrap();
