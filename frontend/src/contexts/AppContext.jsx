import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  consultationsApi,
  dashboardApi,
  queueApi,
  resourcesApi,
  visitsApi,
} from "../services/api";
import { useAuth } from "./AuthContext";

const AppContext = createContext(null);

const UI_PREFS_KEY = "picu_ui_prefs_v1";
const FILTER_PREFS_KEY = "picu_filter_prefs_v1";

function safeParse(json, fallback) {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function getStoredPrefs(key, fallback) {
  const raw = localStorage.getItem(key);
  if (!raw) return fallback;
  return safeParse(raw, fallback);
}

function normalizeRole(user) {
  if (!user) return null;
  const raw = String(user.role || user.roles?.[0] || "").toLowerCase();

  if (raw.includes("reception") || raw.includes("accueil"))
    return "Receptionist";
  if (raw.includes("nurse") || raw.includes("infirm")) return "Nurse";
  if (
    raw.includes("doctor") ||
    raw.includes("médecin") ||
    raw.includes("medecin")
  )
    return "Doctor";
  if (raw.includes("chief") || raw.includes("chef")) return "Chief";
  if (raw.includes("admin")) return "Admin";
  return "Admin";
}

/**
 * AppProvider
 * =============================================================================
 * Whole-app context responsible for cross-page state orchestration.
 *
 * Scopes included:
 * 1) Global UI shell state (density, sidebar, role tab memory)
 * 2) Shared operational filters (queue + triage related)
 * 3) Data cache slices used by dashboards/pages
 * 4) Lightweight event UI primitives (toasts + modal payload)
 * 5) App health markers (online/offline, loading, last refresh)
 *
 * Important design rules:
 * - Auth and token lifecycle stay in AuthContext.
 * - AppContext consumes AuthContext and remains role-aware for data fetch.
 * - All writes happen through explicit action methods.
 */
export function AppProvider({ children }) {
  const { user } = useAuth();
  const role = useMemo(() => normalizeRole(user), [user]);

  // ---------------------------------------------------------------------------
  // 1) UI preferences / shell
  // ---------------------------------------------------------------------------
  const [ui, setUi] = useState(() =>
    getStoredPrefs(UI_PREFS_KEY, {
      sidebarCollapsed: false,
      density: "comfortable", // comfortable | compact
      lastDashboardTabByRole: {},
      accents: "default",
    }),
  );

  // ---------------------------------------------------------------------------
  // 2) Shared filters (used across reception/queue/doctor operations)
  // ---------------------------------------------------------------------------
  const [filters, setFilters] = useState(() =>
    getStoredPrefs(FILTER_PREFS_KEY, {
      zone: "",
      priority: "",
      search: "",
      queueLane: "all", // all | critical | urgent | routine
      triageSource: "all", // all | ai | nurse
    }),
  );

  // ---------------------------------------------------------------------------
  // 3) Data cache slices
  // ---------------------------------------------------------------------------
  const [data, setData] = useState({
    stats: {},
    queue: [],
    resources: [],
    visits: [],
    consultations: [],
    roomDoctors: [],
    staff: [],
    saturation: {},
    live: {},
    lastRefreshAt: null,
  });

  // ---------------------------------------------------------------------------
  // 4) UX helpers (global toasts + modal bus)
  // ---------------------------------------------------------------------------
  const [toasts, setToasts] = useState([]);
  const [modal, setModal] = useState({ open: false, key: null, payload: null });

  // ---------------------------------------------------------------------------
  // 5) App health and runtime markers
  // ---------------------------------------------------------------------------
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const lastRoleRef = useRef(null);

  // Persist preferences
  useEffect(() => {
    localStorage.setItem(UI_PREFS_KEY, JSON.stringify(ui));
  }, [ui]);

  useEffect(() => {
    localStorage.setItem(FILTER_PREFS_KEY, JSON.stringify(filters));
  }, [filters]);

  // Online/offline tracking
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // -----------------------------
  // UI actions
  // -----------------------------
  const patchUi = useCallback((patch) => {
    setUi((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleSidebar = useCallback(() => {
    setUi((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }));
  }, []);

  const setDensity = useCallback((density) => {
    setUi((prev) => ({
      ...prev,
      density: density === "compact" ? "compact" : "comfortable",
    }));
  }, []);

  const setLastDashboardTab = useCallback((roleKey, tabIndex) => {
    if (!roleKey) return;
    setUi((prev) => ({
      ...prev,
      lastDashboardTabByRole: {
        ...prev.lastDashboardTabByRole,
        [roleKey]: tabIndex,
      },
    }));
  }, []);

  const getLastDashboardTab = useCallback(
    (roleKey) => {
      if (!roleKey) return 0;
      return ui.lastDashboardTabByRole[roleKey] ?? 0;
    },
    [ui.lastDashboardTabByRole],
  );

  // -----------------------------
  // Filter actions
  // -----------------------------
  const setQueueFilters = useCallback((patch) => {
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetQueueFilters = useCallback(() => {
    setFilters((prev) => ({
      ...prev,
      zone: "",
      priority: "",
      search: "",
      queueLane: "all",
      triageSource: "all",
    }));
  }, []);

  // -----------------------------
  // Toast / modal actions
  // -----------------------------
  const pushToast = useCallback(
    (message, type = "success", durationMs = 3500) => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, type }]);

      if (durationMs > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, durationMs);
      }

      return id;
    },
    [],
  );

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const clearToasts = useCallback(() => setToasts([]), []);

  const openModal = useCallback((key, payload = null) => {
    setModal({ open: true, key, payload });
  }, []);

  const closeModal = useCallback(() => {
    setModal({ open: false, key: null, payload: null });
  }, []);

  // -----------------------------
  // Data load action (role aware)
  // -----------------------------
  const refreshAppData = useCallback(async () => {
    if (!user || !role) return;

    setLoading(true);
    setError(null);

    try {
      let next = {
        stats: {},
        queue: [],
        resources: [],
        visits: [],
        consultations: [],
        roomDoctors: [],
        staff: [],
        saturation: {},
        live: {},
        lastRefreshAt: new Date().toISOString(),
      };

      if (role === "Receptionist" || role === "Nurse") {
        const [statsRes, queueRes, resourcesRes] = await Promise.all([
          dashboardApi.stats(),
          queueApi.list(),
          resourcesApi.list(),
        ]);

        next.stats = statsRes.data || {};
        next.queue = queueRes.data || [];
        next.resources = resourcesRes.data || [];

        try {
          const rd = await resourcesApi.roomsWithDoctors();
          next.roomDoctors = rd.data || [];
        } catch {
          next.roomDoctors = [];
        }
      }

      if (role === "Doctor") {
        const [statsRes, visitsRes, resourcesRes, mineConsultRes] =
          await Promise.all([
            dashboardApi.stats(),
            visitsApi.active(),
            resourcesApi.list(),
            consultationsApi.mine(),
          ]);

        next.stats = statsRes.data || {};
        next.visits = visitsRes.data || [];
        next.resources = resourcesRes.data || [];
        next.consultations = mineConsultRes.data || [];

        try {
          const rd = await resourcesApi.roomsWithDoctors();
          next.roomDoctors = rd.data || [];
        } catch {
          next.roomDoctors = [];
        }
      }

      if (role === "Chief" || role === "Admin") {
        const liveRes = await dashboardApi.live();
        next.live = liveRes.data || {};
        next.stats = liveRes.data?.visits || {};
        next.saturation = liveRes.data?.saturation || {};
        next.staff = liveRes.data?.staff || [];
      }

      setData(next);
      lastRoleRef.current = role;
    } catch (e) {
      setError(e.message || "Erreur de chargement global");
      pushToast(e.message || "Erreur de chargement global", "error");
    } finally {
      setLoading(false);
    }
  }, [role, user, pushToast]);

  // Derived selectors for dashboard summaries
  const selectors = useMemo(() => {
    const queue = data.queue || [];
    return {
      queueCount: queue.length,
      criticalQueueCount: queue.filter((q) =>
        ["P1", "P2"].includes(q?.triage_priority?.code || q?.triage_priority),
      ).length,
      aiTriagedCount: queue.filter((q) => q.triage_source === "ai").length,
      nurseTriagedCount: queue.filter((q) => q.triage_source === "nurse")
        .length,
      availableResources: (data.resources || []).filter(
        (r) => r.status === "available",
      ).length,
    };
  }, [data]);

  const value = useMemo(
    () => ({
      // identity
      role,
      lastRole: lastRoleRef.current,

      // state buckets
      ui,
      filters,
      data,
      toasts,
      modal,

      // app health
      loading,
      error,
      isOnline,

      // derived selectors
      selectors,

      // UI actions
      setUi,
      patchUi,
      toggleSidebar,
      setDensity,
      setLastDashboardTab,
      getLastDashboardTab,

      // filter actions
      setQueueFilters,
      resetQueueFilters,

      // toast/modal actions
      pushToast,
      dismissToast,
      clearToasts,
      openModal,
      closeModal,

      // data actions
      setData,
      refreshAppData,
    }),
    [
      role,
      ui,
      filters,
      data,
      toasts,
      modal,
      loading,
      error,
      isOnline,
      selectors,
      patchUi,
      toggleSidebar,
      setDensity,
      setLastDashboardTab,
      getLastDashboardTab,
      setQueueFilters,
      resetQueueFilters,
      pushToast,
      dismissToast,
      clearToasts,
      openModal,
      closeModal,
      refreshAppData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useAppContext must be used inside AppProvider");
  }
  return ctx;
}
