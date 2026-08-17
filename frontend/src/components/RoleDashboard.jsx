/**
 * RoleDashboard.jsx  — Light theme edition with navigation tabs
 * PICU — Plateforme Intelligente de Coordination des Urgences, CHU Hassan II, Fès
 *
 * Role-based dynamic dashboard with real-time Socket.IO updates.
 * Roles: Receptionist | Nurse | Doctor | Chief | Admin
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { io } from "socket.io-client";
import { useAuth } from "../contexts/AuthContext";
import {
  dashboardApi,
  queueApi,
  staffApi,
  triageApi,
  visitsApi,
  patientsApi,
  resourcesApi,
  consultationsApi,
} from "../services/api";
import {
  ZONES,
  ZONE_NAMES,
  ZONE_BY_NAME,
  ZONE_BY_ID,
  PRIORITIES,
  VISIT_STATUS,
  VISIT_STATUS_LABELS,
  getZoneOptions,
  getPriorityOptions,
  getStatusOptions,
  formatWaitTime,
} from "../utils/dataNormalization";
import EnhancedQueueView from "./EnhancedQueueView";
import NurseDashboard from "../pages/nurse/NurseDashboard";
import ReceptionistDashboard from "../pages/reception/ReceptionistDashboard";
import DoctorDashboard from "../pages/doctor/DoctorDashboard";
import DoctorPatientsView from "../pages/doctor/DoctorPatientsView";
import DoctorConsultationsView from "../pages/doctor/DoctorConsultationsView";
import ChiefDashboard from "../pages/chief/ChiefDashboard";
import ChiefStatsView from "../pages/chief/ChiefStatsView";
import ChiefStaffView from "../pages/chief/ChiefStaffView";
import ChiefZonesView from "../pages/chief/ChiefZonesView";
import ChiefRoomsView from "../pages/chief/ChiefRoomsView";

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────
const WS_URL = import.meta.env.VITE_WS_URL || "http://localhost:5000";

const STATUS_OPTIONS = [
  { value: "registered", label: "Enregistré" },
  { value: "triaged", label: "Trié" },
  { value: "in_treatment", label: "En traitement" },
  { value: "in_consultation", label: "En consultation" },
  { value: "transferred", label: "Transféré" },
  { value: "discharged", label: "Sorti" },
];

const PRIORITY = {
  P1: {
    bg: "#fef2f2",
    border: "#fca5a5",
    text: "#b91c1c",
    dot: "#ef4444",
    label: "Critique",
  },
  P2: {
    bg: "#fff7ed",
    border: "#fdba74",
    text: "#c2410c",
    dot: "#f97316",
    label: "Urgent",
  },
  P3: {
    bg: "#fefce8",
    border: "#fde047",
    text: "#854d0e",
    dot: "#eab308",
    label: "Modéré",
  },
  P4: {
    bg: "#eff6ff",
    border: "#93c5fd",
    text: "#1d4ed8",
    dot: "#3b82f6",
    label: "Faible",
  },
  P5: {
    bg: "#f0fdf4",
    border: "#86efac",
    text: "#166534",
    dot: "#22c55e",
    label: "Non-urgent",
  },
};

const ROLES = {
  Receptionist: {
    color: "#6366f1",
    light: "#eef2ff",
    label: "Accueil",
    icon: "🏥",
    navIcon: ["🏠", "👤", "📋"],
  },
  Nurse: {
    color: "#0ea5e9",
    light: "#f0f9ff",
    label: "Infirmier(e)",
    icon: "🩺",
    navIcon: ["🏠", "📋", "🩺"],
  },
  Doctor: {
    color: "#10b981",
    light: "#f0fdf4",
    label: "Médecin",
    icon: "👨‍⚕️",
    navIcon: ["🏠", "🧑‍⚕️", "📁"],
  },
  Chief: {
    color: "#f59e0b",
    light: "#fffbeb",
    label: "Chef",
    icon: "⭐",
    navIcon: ["🏠", "📊", "👥", "🏥"],
  },
  Admin: {
    color: "#ef4444",
    light: "#fef2f2",
    label: "Admin",
    icon: "🔧",
    navIcon: ["🏠", "👥", "⚙️"],
  },
};

const NAV_LABELS = {
  Receptionist: ["Tableau de bord", "Nouveau patient", "File d'attente"],
  Nurse: ["Tableau de bord", "File d'attente", "Triage"],
  Doctor: ["Tableau de bord", "Mes patients", "Consultations"],
  Chief: ["Tableau de bord", "Statistiques", "Personnel", "Zones"],
  Admin: ["Tableau de bord", "Utilisateurs", "Système"],
};

// ─────────────────────────────────────────────────────────────
// Role Helper
// ─────────────────────────────────────────────────────────────
function getNormalizedRole(user) {
  if (!user) return "Admin";
  let rawRole = "";

  if (typeof user.role === "string") {
    rawRole = user.role;
  } else if (Array.isArray(user.roles)) {
    rawRole = user.roles[0];
  } else if (typeof user.roles === "string") {
    if (user.roles.startsWith("[") && user.roles.endsWith("]")) {
      try {
        const parsed = JSON.parse(user.roles);
        if (Array.isArray(parsed)) {
          rawRole = parsed[0];
        }
      } catch (e) {
        rawRole = user.roles;
      }
    } else {
      rawRole = user.roles.split(",")[0];
    }
  }

  if (!rawRole) return "Admin";

  const lower = String(rawRole).toLowerCase().trim();
  if (
    lower.includes("receptionist") ||
    lower.includes("accueil") ||
    lower.includes("recep")
  )
    return "Receptionist";
  if (lower.includes("nurse") || lower.includes("infirmier")) return "Nurse";
  if (
    lower.includes("doctor") ||
    lower.includes("medecin") ||
    lower.includes("médecin")
  )
    return "Doctor";
  if (lower.includes("chief") || lower.includes("chef")) return "Chief";
  if (lower.includes("admin")) return "Admin";

  return "Admin";
}

// ─────────────────────────────────────────────────────────────
// Toast hook
// ─────────────────────────────────────────────────────────────
function useToast() {
  const [toasts, setToasts] = useState([]);
  const add = useCallback((message, type = "success") => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(
      () => setToasts((prev) => prev.filter((t) => t.id !== id)),
      4000,
    );
  }, []);
  return { toasts, add };
}

// ─────────────────────────────────────────────────────────────
// useDashboardData
// ─────────────────────────────────────────────────────────────
function useDashboardData(user) {
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);
  const role = getNormalizedRole(user);

  const fetchData = useCallback(async () => {
    if (!role) return;
    try {
      let out = {};
      if (role === "Receptionist" || role === "Nurse") {
        const [q, s, r] = await Promise.all([
          queueApi.list(),
          dashboardApi.stats(),
          resourcesApi.list(),
        ]);
        out.queue = q.data || [];
        out.stats = s.data || {};
        out.resources = r.data || [];

        try {
          const rd = await resourcesApi.roomsWithDoctors();
          out.roomDoctors = rd.data || [];
        } catch (_) {
          out.roomDoctors = [];
        }
      }
      if (role === "Doctor") {
        const [v, s, r] = await Promise.all([
          visitsApi.active(),
          dashboardApi.stats(),
          resourcesApi.list(),
        ]);
        out.visits = v.data || [];
        out.stats = s.data || {};
        out.resources = r.data || [];

        try {
          const [rd, docs] = await Promise.all([
            resourcesApi.roomsWithDoctors(),
            resourcesApi.doctors(),
          ]);
          out.roomDoctors = rd.data || [];
          out.doctors = docs.data || [];
        } catch (_) {
          out.roomDoctors = [];
          out.doctors = [];
        }
      }
      if (role === "Chief" || role === "Admin") {
        const [l, st, sat] = await Promise.all([
          dashboardApi.live(),
          staffApi.availability(),
          dashboardApi.saturation(),
        ]);
        out.live = l.data || {};
        out.staff = st.data || [];
        out.saturation = sat.data || {};
      }
      setData(out);
      setError(null);
    } catch (e) {
      setError(e.message || "Erreur de chargement");
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, 30_000);
    return () => clearInterval(iv);
  }, [fetchData]);

  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem("picu_token");
    const socket = io(WS_URL, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 5,
      autoConnect: false,
    });
    socketRef.current = socket;

    socket.on("queue:updated", () => {
      if (role === "Receptionist" || role === "Nurse") fetchData();
    });
    socket.on("visit:status_changed", () => {
      if (role === "Doctor" || role === "Nurse" || role === "Receptionist")
        fetchData();
    });
    socket.on("dashboard:snapshot", () => {
      fetchData();
    });
    socket.on("patient:updated", () => {
      fetchData();
    });
    socket.on("patient:archived", () => {
      fetchData();
    });
    socket.on("patient:restored", () => {
      fetchData();
    });
    socket.on("visit:timeline_updated", () => {
      if (role === "Doctor") fetchData();
    });
    socket.on("connect_error", (e) => console.warn("[WS]", e.message));

    // Avoid noisy StrictMode mount/unmount websocket errors in dev
    const connectTimer = setTimeout(() => {
      socket.connect();
    }, 0);

    return () => {
      clearTimeout(connectTimer);
      socket.off();
      socket.disconnect();
    };
  }, [user, role, fetchData]);

  return { data, loading, error, refetch: fetchData };
}

// ─────────────────────────────────────────────────────────────
// Shared UI atoms
// ─────────────────────────────────────────────────────────────

function Toast({ toasts }) {
  return (
    <div
      style={{
        position: "fixed",
        top: 16,
        right: 16,
        zIndex: 9999,
        display: "flex",
        flexDirection: "column",
        gap: 8,
        pointerEvents: "none",
      }}
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          style={{
            padding: "10px 16px",
            borderRadius: 10,
            fontSize: 13,
            fontWeight: 500,
            boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
            border: `1px solid ${t.type === "success" ? "#bbf7d0" : "#fecaca"}`,
            background: t.type === "success" ? "#f0fdf4" : "#fef2f2",
            color: t.type === "success" ? "#166534" : "#b91c1c",
            pointerEvents: "auto",
          }}
        >
          {t.type === "success" ? "✅ " : "❌ "}
          {t.message}
        </div>
      ))}
    </div>
  );
}

function Card({ children, style = {}, pad = 20, hover = false }) {
  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 16,
        border: "1px solid #e5e7eb",
        padding: pad,
        boxShadow: "0 2px 8px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.02)",
        transition: "all 0.2s ease",
        cursor: hover ? "pointer" : "default",
        ...style,
        ...(hover ? {
          "&:hover": {
            boxShadow: "0 8px 16px rgba(0,0,0,0.08), 0 2px 4px rgba(0,0,0,0.04)",
            transform: "translateY(-2px)"
          }
        } : {})
      }}
    >
      {children}
    </div>
  );
}

function SectionHead({ children, badge, action }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        marginBottom: 16,
      }}
    >
      <span
        style={{ fontSize: 14, fontWeight: 600, color: "#111827", flex: 1 }}
      >
        {children}
      </span>
      {badge && (
        <span
          style={{
            fontSize: 11,
            fontWeight: 600,
            padding: "2px 8px",
            borderRadius: 20,
            background: "#f3f4f6",
            color: "#6b7280",
            border: "1px solid #e5e7eb",
          }}
        >
          {badge}
        </span>
      )}
      {action}
    </div>
  );
}

function StatCard({ label, value, sub, icon, color = "#6366f1", trend }) {
  const trendUp = trend === "up";
  const trendDown = trend === "down";
  
  return (
    <Card 
      style={{ 
        position: "relative", 
        overflow: "hidden",
        background: "linear-gradient(135deg, #ffffff 0%, #fafbfc 100%)",
        border: "1px solid #e8eaed"
      }}
      hover={true}
    >
      <div
        style={{
          position: "absolute",
          top: -8,
          right: -8,
          width: 80,
          height: 80,
          borderRadius: "50%",
          background: `linear-gradient(135deg, ${color}22 0%, ${color}11 100%)`,
        }}
      />
      <div style={{ position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <div style={{ 
            fontSize: 28, 
            background: `${color}15`,
            width: 48,
            height: 48,
            borderRadius: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
          }}>
            {icon}
          </div>
          {trend && (
            <div style={{
              fontSize: 11,
              fontWeight: 600,
              padding: "4px 8px",
              borderRadius: 20,
              background: trendUp ? "#dcfce7" : trendDown ? "#fee2e2" : "#f3f4f6",
              color: trendUp ? "#166534" : trendDown ? "#991b1b" : "#6b7280",
              display: "flex",
              alignItems: "center",
              gap: 4
            }}>
              {trendUp ? "↑" : trendDown ? "↓" : "→"}
              {Math.abs(trendUp ? 12 : trendDown ? 8 : 0)}%
            </div>
          )}
        </div>
        <div
          style={{
            fontSize: 32,
            fontWeight: 800,
            color: "#111827",
            lineHeight: 1,
            marginBottom: 4,
          }}
        >
          {value ?? "—"}
        </div>
        <div
          style={{
            fontSize: 12,
            fontWeight: 600,
            textTransform: "uppercase",
            letterSpacing: "0.08em",
            color: "#6b7280",
          }}
        >
          {label}
        </div>
        {sub && (
          <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 6, fontWeight: 500 }}>
            {sub}
          </div>
        )}
      </div>
    </Card>
  );
}

function getPriorityCodeValue(priority) {
  if (!priority) return "P3";
  if (typeof priority === "string") return priority;
  if (priority?.code && typeof priority.code === "string") return priority.code;
  if (priority?.value && typeof priority.value === "string")
    return priority.value;
  return "P3";
}

function PBadge({ priority }) {
  const code = getPriorityCodeValue(priority);
  const c = PRIORITY[code] || PRIORITY.P5;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 10px",
        borderRadius: 20,
        background: c.bg,
        border: `1px solid ${c.border}`,
        color: c.text,
        fontSize: 11,
        fontWeight: 600,
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: c.dot,
          flexShrink: 0,
        }}
      />
      {code}
    </span>
  );
}

function TriageSourceBadge({ source, confidence }) {
  const src = (source || "none").toLowerCase();
  const isNurse = src === "nurse";
  const isAi = src === "ai";

  const label = isNurse ? "Infirmier" : isAi ? "IA" : "Non trié";
  const icon = isNurse ? "🩺" : isAi ? "🤖" : "⏳";
  const bg = isNurse ? "#eff6ff" : isAi ? "#f5f3ff" : "#f9fafb";
  const border = isNurse ? "#bfdbfe" : isAi ? "#ddd6fe" : "#e5e7eb";
  const color = isNurse ? "#1d4ed8" : isAi ? "#6d28d9" : "#6b7280";

  return (
    <span
      title={
        isAi && typeof confidence === "number"
          ? `Confiance IA: ${Math.round(confidence * 100)}%`
          : undefined
      }
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 5,
        padding: "3px 8px",
        borderRadius: 20,
        background: bg,
        border: `1px solid ${border}`,
        color,
        fontSize: 10,
        fontWeight: 700,
      }}
    >
      <span>{icon}</span>
      <span>{label}</span>
      {isAi && typeof confidence === "number" && (
        <span style={{ opacity: 0.9 }}>· {Math.round(confidence * 100)}%</span>
      )}
    </span>
  );
}

function Btn({
  children,
  onClick,
  variant = "primary",
  size = "sm",
  disabled = false,
  loading: ld = false,
  color,
}) {
  const bg = {
    primary: color || "#6366f1",
    success: "#10b981",
    warning: "#f59e0b",
    danger: "#ef4444",
    ghost: "transparent",
  }[variant];

  const textC = variant === "ghost" ? "#374151" : "#fff";
  const border = variant === "ghost" ? "1px solid #d1d5db" : "none";
  const pad =
    size === "sm" ? "5px 12px" : size === "md" ? "8px 18px" : "10px 22px";

  return (
    <button
      onClick={onClick}
      disabled={disabled || ld}
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: pad,
        borderRadius: 8,
        border,
        background: bg,
        color: textC,
        fontSize: size === "sm" ? 12 : 13,
        fontWeight: 600,
        cursor: disabled || ld ? "not-allowed" : "pointer",
        opacity: disabled || ld ? 0.6 : 1,
        transition: "all .15s",
        boxShadow: variant !== "ghost" ? `0 2px 8px ${bg}44` : "none",
      }}
    >
      {ld && (
        <span
          style={{
            width: 12,
            height: 12,
            border: "2px solid currentColor",
            borderTopColor: "transparent",
            borderRadius: "50%",
            animation: "spin .7s linear infinite",
          }}
        />
      )}
      {children}
    </button>
  );
}

function Toggle({ isOn, onToggle, userId }) {
  const [busy, setBusy] = useState(false);
  async function handle() {
    setBusy(true);
    try {
      await onToggle(userId, !isOn);
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      onClick={handle}
      disabled={busy}
      title={
        isOn
          ? "Cliquer pour devenir indisponible"
          : "Cliquer pour devenir disponible"
      }
      style={{
        width: 42,
        height: 24,
        borderRadius: 12,
        border: "none",
        cursor: "pointer",
        background: isOn ? "#10b981" : "#d1d5db",
        position: "relative",
        transition: "background .25s",
        opacity: busy ? 0.6 : 1,
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 3,
          left: isOn ? 21 : 3,
          width: 18,
          height: 18,
          borderRadius: "50%",
          background: "#fff",
          boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
          transition: "left .25s",
        }}
      />
    </button>
  );
}

function Empty({ icon = "📭", msg = "Aucune donnée" }) {
  return (
    <div style={{ textAlign: "center", padding: "32px 0", color: "#9ca3af" }}>
      <div style={{ fontSize: 32, marginBottom: 8, opacity: 0.5 }}>{icon}</div>
      <div style={{ fontSize: 13 }}>{msg}</div>
    </div>
  );
}

// Global rotation animation keyframe helper
const keyframeStyle = `
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
`;

function Spinner() {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "60px 0",
        gap: 12,
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          border: "3px solid #e5e7eb",
          borderTopColor: "#6366f1",
          borderRadius: "50%",
          animation: "spin .8s linear infinite",
        }}
      />
      <span style={{ fontSize: 13, color: "#9ca3af" }}>Chargement…</span>
    </div>
  );
}

function QueueRow({ item, actions, onStatusChange }) {
  const priorityCode = getPriorityCodeValue(item?.triage_priority);
  const priorityConfig = PRIORITY[priorityCode] || PRIORITY.P3;
  
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        padding: "14px 18px",
        borderRadius: 12,
        border: `1px solid ${priorityConfig.border}40`,
        background: `linear-gradient(135deg, ${priorityConfig.bg} 0%, #ffffff 100%)`,
        transition: "all .2s ease",
        cursor: "pointer",
        "&:hover": {
          boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
          transform: "translateX(4px)"
        }
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: priorityConfig.bg,
            border: `2px solid ${priorityConfig.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 13,
            fontWeight: 800,
            color: priorityConfig.text,
            flexShrink: 0,
            boxShadow: `0 2px 8px ${priorityConfig.dot}30`
          }}
        >
          {item.queue_position || "—"}
        </div>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 700,
              color: "#111827",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              marginBottom: 4,
            }}
          >
            {item.first_name} {item.last_name}
          </div>
          <div
            style={{
              fontSize: 12,
              color: "#6b7280",
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <span style={{ fontWeight: 500 }}>
              {item.chief_complaint || "Motif non renseigné"}
            </span>
            <span style={{ color: "#d1d5db" }}>·</span>
            <span style={{ fontWeight: 600, color: priorityConfig.text }}>
              {item.estimated_minutes ?? "?"} min
            </span>
            {onStatusChange && (
              <select
                value={item.visit_status || "registered"}
                onChange={(e) => onStatusChange(item, e.target.value)}
                style={{
                  fontSize: 11,
                  padding: "4px 8px",
                  borderRadius: 6,
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  marginLeft: 4,
                  fontWeight: 500,
                  cursor: "pointer"
                }}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>
      <div
        style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}
      >
        {item.triage_priority && <PBadge priority={item.triage_priority} />}
        <TriageSourceBadge
          source={item.triage_source}
          confidence={item.ai_confidence}
        />
        {actions}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Override Modal
// ─────────────────────────────────────────────────────────────
function OverrideModal({ visitId, onClose, onSubmit }) {
  const [priority, setPriority] = useState("P3");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  async function handle() {
    setBusy(true);
    try {
      await onSubmit({ visitId, priority, notes });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9998,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        onClick={onClose}
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,0.25)",
          backdropFilter: "blur(2px)",
        }}
      />
      <div
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 420,
          background: "#fff",
          borderRadius: 16,
          padding: 24,
          boxShadow: "0 20px 60px rgba(0,0,0,0.15)",
          border: "1px solid #e5e7eb",
        }}
      >
        <div
          style={{
            fontSize: 16,
            fontWeight: 700,
            color: "#111827",
            marginBottom: 4,
          }}
        >
          Override Triage IA
        </div>
        <div style={{ fontSize: 13, color: "#9ca3af", marginBottom: 20 }}>
          Définir une nouvelle priorité manuellement
        </div>

        <div style={{ marginBottom: 16 }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: "#6b7280",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              marginBottom: 8,
            }}
          >
            Nouvelle priorité
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {Object.keys(PRIORITY).map((p) => {
              const c = PRIORITY[p];
              return (
                <button
                  key={p}
                  onClick={() => setPriority(p)}
                  style={{
                    padding: "6px 14px",
                    borderRadius: 8,
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    background: priority === p ? c.bg : "#f9fafb",
                    border: `2px solid ${priority === p ? c.border : "#e5e7eb"}`,
                    color: priority === p ? c.text : "#6b7280",
                    transition: "all .15s",
                  }}
                >
                  {p} - {c.label}
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ marginBottom: 20 }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: "#6b7280",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              marginBottom: 8,
            }}
          >
            Notes cliniques
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="Justification du changement de priorité…"
            style={{
              width: "100%",
              padding: "8px 12px",
              borderRadius: 8,
              fontSize: 13,
              border: "1px solid #d1d5db",
              resize: "none",
              outline: "none",
              fontFamily: "inherit",
              color: "#111827",
              background: "#f9fafb",
              boxSizing: "border-box",
            }}
          />
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <Btn variant="ghost" size="md" onClick={onClose}>
            Annuler
          </Btn>
          <Btn variant="warning" size="md" onClick={handle} loading={busy}>
            Confirmer
          </Btn>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// Sidebar
// ─────────────────────────────────────────────────────────────
function Sidebar({ user, role, meta, onLogout, activeTab, setActiveTab }) {
  const icons = meta?.navIcon || ["🏠"];
  const labels = NAV_LABELS[role] || NAV_LABELS.Admin;

  return (
    <aside
      style={{
        width: 240,
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        position: "sticky",
        top: 0,
        background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
        borderRight: "1px solid #e8eaed",
      }}
    >
      {/* Logo */}
      <div style={{ padding: "24px 20px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              background: `linear-gradient(135deg, ${meta?.color} 0%, ${meta?.color}dd 100%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
              flexShrink: 0,
              boxShadow: `0 4px 12px ${meta?.color}40`,
            }}
          >
            🚑
          </div>
          <div>
            <div
              style={{
                fontSize: 16,
                fontWeight: 800,
                color: "#111827",
                lineHeight: 1.1,
                letterSpacing: "-0.02em",
              }}
            >
              PICU
            </div>
            <div style={{ fontSize: 11, color: "#9ca3af", fontWeight: 500 }}>CHU Hassan II</div>
          </div>
        </div>
      </div>

      {/* Role pill */}
      <div style={{ padding: "0 16px 16px" }}>
        <div
          style={{
            padding: "12px 16px",
            borderRadius: 12,
            background: `linear-gradient(135deg, ${meta?.light} 0%, #ffffff 100%)`,
            border: `1px solid ${meta?.color}30`,
            display: "flex",
            alignItems: "center",
            gap: 12,
            boxShadow: `0 2px 8px ${meta?.color}15`,
          }}
        >
          <div style={{ 
            fontSize: 20,
            background: `${meta?.color}20`,
            width: 36,
            height: 36,
            borderRadius:"10",
            display: "flex",
            alignItems: "center",
            justifyContent: "center"
          }}>
            {meta?.icon}
          </div>
          <div>
            <div style={{ fontSize: 10, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Connecté en tant que
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, color: meta?.color }}>
              {meta?.label}
            </div>
          </div>
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "0 12px" }}>
        {labels.map((label, i) => (
          <button
            key={i}
            onClick={() => setActiveTab(i)}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              gap: 12,
              padding: "12px 14px",
              borderRadius: 10,
              border: "none",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: activeTab === i ? 600 : 500,
              textAlign: "left",
              background: activeTab === i ? `linear-gradient(135deg, ${meta?.light} 0%, #ffffff 100%)` : "transparent",
              color: activeTab === i ? meta?.color : "#6b7280",
              transition: "all .2s ease",
              borderLeft: activeTab === i ? `3px solid ${meta?.color}` : "3px solid transparent",
              marginBottom: 4,
            }}
          >
            <span style={{ fontSize: 18, width: 24, textAlign: "center" }}>
              {icons[i] || "•"}
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {/* User */}
      <div style={{ padding: 16, borderTop: "1px solid #f3f4f6", background: "#fafbfc" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              flexShrink: 0,
              background: `linear-gradient(135deg, ${meta?.color} 0%, ${meta?.color}cc 100%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 14,
              fontWeight: 700,
              color: "#fff",
              boxShadow: `0 2px 8px ${meta?.color}30`,
            }}
          >
            {(user?.first_name?.[0] || "U").toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: "#111827",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {user?.first_name} {user?.last_name}
            </div>
            <div
              style={{
                fontSize: 11,
                color: "#9ca3af",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {user?.email}
            </div>
          </div>
        </div>
        <button
          onClick={onLogout}
          style={{
            width: "100%",
            padding: "10px 0",
            borderRadius: 8,
            border: "1px solid #e5e7eb",
            background: "#fff",
            color: "#6b7280",
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            transition: "all .2s ease",
            "&:hover": {
              background: "#fef2f2",
              color: "#dc2626",
              borderColor: "#fecaca"
            }
          }}
        >
          🚪 Se déconnecter
        </button>
      </div>
    </aside>
  );
}

// ─────────────────────────────────────────────────────────────
// Receptionist
// ─────────────────────────────────────────────────────────────
// ReceptionistDashboard is now imported from ../pages/reception/ReceptionistDashboard

// (ReceptionistDashboard body fully extracted - removed all stale code)

// NurseDashboard is now in ./NurseDashboard.jsx — imported above

const inputStyle = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  outline: "none",
  fontSize: 13,
  background: "#fff",
  fontFamily: "inherit",
  boxSizing: "border-box",
  marginTop: 4,
};

function RegisterPatientForm({ addToast, onComplete }) {
  const [formData, setFormData] = useState({
    national_id: "",
    first_name: "",
    last_name: "",
    birth_date: "",
    gender: "M",
    phone: "",
    address: "",
  });

  const [visitData, setVisitData] = useState({
    arrival_mode: "Self",
    chief_complaint: "",
  });

  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [patient, setPatient] = useState(null);
  const [aiResult, setAiResult] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const debounceRef = useRef(null);

  // Priority colours
  const PCOLORS = {
    P1: "#ef4444",
    P2: "#f97316",
    P3: "#eab308",
    P4: "#22c55e",
    P5: "#6b7280",
  };

  function handleComplaintChange(val) {
    setVisitData((v) => ({ ...v, chief_complaint: val }));
    setAiResult(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (val.trim().length < 5) return;
    debounceRef.current = setTimeout(async () => {
      setAiLoading(true);
      try {
        const res = await triageApi.analyze(val.trim());
        setAiResult(res.data);
      } catch (e) {
        // fail silently — AI is advisory only
      } finally {
        setAiLoading(false);
      }
    }, 900);
  }

  async function handleRegister(e) {
    e.preventDefault();
    if (!formData.first_name || !formData.last_name) {
      addToast("Le nom et prénom sont obligatoires", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await patientsApi.create(formData);
      addToast("Patient enregistré avec succès");
      setPatient(res.data);
      setStep(2);
    } catch (err) {
      addToast(err.message || "Erreur lors de l'enregistrement", "error");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateVisit(e) {
    e.preventDefault();
    if (!visitData.chief_complaint) {
      addToast("Le motif de consultation est obligatoire", "error");
      return;
    }
    setLoading(true);
    try {
      const visitRes = await visitsApi.create({
        patient_id: patient.id,
        arrival_mode: visitData.arrival_mode,
        chief_complaint: visitData.chief_complaint,
        symptoms: [],
      });
      addToast("Visite d'urgence créée avec succès");
      onComplete?.(visitRes?.data || null);
    } catch (err) {
      addToast(
        err.message || "Erreur lors de la création de la visite",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }

  if (step === 1) {
    return (
      <Card style={{ maxWidth: 600, margin: "20px auto" }}>
        <SectionHead>👤 Enregistrement d&apos;un nouveau patient</SectionHead>
        <form
          onSubmit={handleRegister}
          style={{ display: "flex", flexDirection: "column", gap: 14 }}
        >
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}
          >
            <div>
              <label
                style={{ fontSize: 12, fontWeight: 600, color: "#4b5563" }}
              >
                Nom *
              </label>
              <input
                required
                type="text"
                value={formData.last_name}
                onChange={(e) =>
                  setFormData({ ...formData, last_name: e.target.value })
                }
                style={inputStyle}
              />
            </div>
            <div>
              <label
                style={{ fontSize: 12, fontWeight: 600, color: "#4b5563" }}
              >
                Prénom *
              </label>
              <input
                required
                type="text"
                value={formData.first_name}
                onChange={(e) =>
                  setFormData({ ...formData, first_name: e.target.value })
                }
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}
          >
            <div>
              <label
                style={{ fontSize: 12, fontWeight: 600, color: "#4b5563" }}
              >
                Numéro de CIN / ID National
              </label>
              <input
                type="text"
                value={formData.national_id}
                onChange={(e) =>
                  setFormData({ ...formData, national_id: e.target.value })
                }
                style={inputStyle}
              />
            </div>
            <div>
              <label
                style={{ fontSize: 12, fontWeight: 600, color: "#4b5563" }}
              >
                Date de naissance
              </label>
              <input
                type="date"
                value={formData.birth_date}
                onChange={(e) =>
                  setFormData({ ...formData, birth_date: e.target.value })
                }
                style={inputStyle}
              />
            </div>
          </div>

          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}
          >
            <div>
              <label
                style={{ fontSize: 12, fontWeight: 600, color: "#4b5563" }}
              >
                Genre
              </label>
              <select
                value={formData.gender}
                onChange={(e) =>
                  setFormData({ ...formData, gender: e.target.value })
                }
                style={inputStyle}
              >
                <option value="M">Masculin</option>
                <option value="F">Féminin</option>
              </select>
            </div>
            <div>
              <label
                style={{ fontSize: 12, fontWeight: 600, color: "#4b5563" }}
              >
                Téléphone
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) =>
                  setFormData({ ...formData, phone: e.target.value })
                }
                style={inputStyle}
              />
            </div>
          </div>

          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "#4b5563" }}>
              Adresse
            </label>
            <textarea
              value={formData.address}
              onChange={(e) =>
                setFormData({ ...formData, address: e.target.value })
              }
              style={{ ...inputStyle, height: 60, resize: "none" }}
            />
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginTop: 10,
            }}
          >
            <Btn variant="primary" size="md" loading={loading}>
              Suivant (Détails de visite) →
            </Btn>
          </div>
        </form>
      </Card>
    );
  }

  return (
    <Card style={{ maxWidth: 640, margin: "20px auto" }}>
      <SectionHead>Admission de la visite d&apos;urgence</SectionHead>
      <div
        style={{
          background: "#f3f4f6",
          padding: 12,
          borderRadius: 8,
          fontSize: 13,
          marginBottom: 16,
        }}
      >
        <strong>Patient enregistré :</strong> {patient?.first_name}{" "}
        {patient?.last_name}
      </div>
      <form
        onSubmit={handleCreateVisit}
        style={{ display: "flex", flexDirection: "column", gap: 14 }}
      >
        <div>
          <label style={{ fontSize: 12, fontWeight: 600, color: "#4b5563" }}>
            Mode d&apos;arrivée
          </label>
          <select
            value={visitData.arrival_mode}
            onChange={(e) =>
              setVisitData({ ...visitData, arrival_mode: e.target.value })
            }
            style={inputStyle}
          >
            <option value="Self">Par ses propres moyens</option>
            <option value="Ambulance">Ambulance</option>
            <option value="SAMU">SAMU</option>
            <option value="SMUR">SMUR</option>
          </select>
        </div>

        <div>
          <label
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: "#4b5563",
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            Motif de consultation *
            {aiLoading && (
              <span
                style={{
                  fontSize: 10,
                  color: "#6366f1",
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <div
                  style={{
                    width: 10,
                    height: 10,
                    border: "2px solid #c7d2fe",
                    borderTopColor: "#6366f1",
                    borderRadius: "50%",
                    animation: "spin .7s linear infinite",
                  }}
                />
                Analyse IA…
              </span>
            )}
          </label>
          <textarea
            required
            value={visitData.chief_complaint}
            onChange={(e) => handleComplaintChange(e.target.value)}
            placeholder="Décrivez le motif principal d'admission... L'IA va analyser et suggérer une priorité."
            style={{
              ...inputStyle,
              height: 90,
              resize: "vertical",
              borderColor: aiResult
                ? PCOLORS[aiResult.priority] || "#d1d5db"
                : "#d1d5db",
              transition: "border-color .3s",
            }}
          />
        </div>

        {/* AI Result Panel */}
        {aiResult && (
          <div
            style={{
              borderRadius: 10,
              border: `2px solid ${PCOLORS[aiResult.priority] || "#e5e7eb"}`,
              background: `${PCOLORS[aiResult.priority]}12`,
              padding: "14px 16px",
              animation: "fadeIn .3s ease",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  padding: "4px 12px",
                  borderRadius: 20,
                  fontWeight: 700,
                  fontSize: 13,
                  background: PCOLORS[aiResult.priority],
                  color: "#fff",
                }}
              >
                🤖 {aiResult.priority}
              </div>
              <div style={{ fontSize: 12, color: "#374151", fontWeight: 600 }}>
                Zone suggérée : <strong>{aiResult.zone_name || "—"}</strong>
              </div>
              <div
                style={{ marginLeft: "auto", fontSize: 11, color: "#6b7280" }}
              >
                Confiance :{" "}
                {aiResult.confidence
                  ? `${Math.round(aiResult.confidence * 100)}%`
                  : "—"}
              </div>
            </div>
            <p
              style={{
                fontSize: 12,
                color: "#374151",
                margin: "0 0 8px",
                lineHeight: 1.5,
              }}
            >
              {aiResult.justification}
            </p>
            {aiResult.recommendations?.length > 0 && (
              <ul
                style={{
                  margin: 0,
                  paddingLeft: 18,
                  fontSize: 11,
                  color: "#4b5563",
                }}
              >
                {aiResult.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 10,
          }}
        >
          <Btn variant="ghost" size="md" onClick={() => setStep(1)}>
            ← Retour
          </Btn>
          <Btn variant="success" size="md" loading={loading}>
            Enregistrer &amp; Mettre en file d&apos;attente
          </Btn>
        </div>
      </form>
    </Card>
  );
}

function QueueView({ data, refetch, addToast, role }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [filterZone, setFilterZone] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [sortBy, setSortBy] = useState("priority_wait");
  const [busy, setBusy] = useState(null);
  const [nowTick, setNowTick] = useState(Date.now());
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const lastCriticalCountRef = useRef(0);
  const hasHydratedAlertRef = useRef(false);

  const queue = data.queue || [];
  const resources = data.resources || [];

  const normalizeResourceType = (t) => String(t || "").toLowerCase();
  const isBed = (r) =>
    /(bed|lit)/i.test(
      normalizeResourceType(r.type) + " " + String(r.name || ""),
    );
  const isRoom = (r) =>
    /(room|salle|box)/i.test(
      normalizeResourceType(r.type) + " " + String(r.name || ""),
    );
  const isEmergencySpace = (r) =>
    /(urgence|dechoc|déchoc|resus|réanimation|emergency)/i.test(
      `${r.zone_name || ""} ${r.name || ""} ${r.type || ""}`,
    );

  const beds = resources.filter(isBed);
  const rooms = resources.filter(isRoom);
  const emergencySpaces = resources.filter(isEmergencySpace);

  const availableBeds = beds.filter((r) => r.status === "available").length;
  const availableRooms = rooms.filter((r) => r.status === "available").length;
  const availableEmergencySpaces = emergencySpaces.filter(
    (r) => r.status === "available",
  ).length;

  const getPriorityCode = (item) => {
    if (typeof item?.triage_priority === "string") return item.triage_priority;
    if (item?.triage_priority?.code) return item.triage_priority.code;
    if (typeof item?.queue_priority === "string") return item.queue_priority;
    return "P3";
  };

  const getWaitMinutes = (item) => {
    // Prefer real elapsed waiting time since arrival
    if (item?.arrival_time) {
      return Math.max(
        0,
        Math.floor((nowTick - new Date(item.arrival_time).getTime()) / 60000),
      );
    }
    if (typeof item?.estimated_minutes === "number")
      return item.estimated_minutes;
    return 0;
  };

  const getEtaMinutes = (item) => {
    if (typeof item?.estimated_minutes === "number")
      return item.estimated_minutes;
    return null;
  };

  const getSlaTarget = (priorityCode) => {
    if (priorityCode === "P1") return 0;
    if (priorityCode === "P2") return 15;
    if (priorityCode === "P3") return 60;
    if (priorityCode === "P4") return 120;
    return 240;
  };

  const priorityRank = (priorityCode) => {
    if (priorityCode === "P1") return 1;
    if (priorityCode === "P2") return 2;
    if (priorityCode === "P3") return 3;
    if (priorityCode === "P4") return 4;
    return 5;
  };

  const enriched = queue.map((item) => {
    const priorityCode = getPriorityCode(item);
    const waitMinutes = getWaitMinutes(item);
    const etaMinutes = getEtaMinutes(item);
    const slaTarget = getSlaTarget(priorityCode);
    const isSlaBreach = waitMinutes > slaTarget;

    return {
      ...item,
      priorityCode,
      waitMinutes,
      etaMinutes,
      slaTarget,
      isSlaBreach,
    };
  });

  const filtered = enriched
    .filter((item) => {
      const name = `${item.first_name} ${item.last_name}`.toLowerCase();
      const query = searchTerm.toLowerCase();
      const matchesSearch =
        name.includes(query) ||
        (item.chief_complaint &&
          item.chief_complaint.toLowerCase().includes(query)) ||
        (item.unique_code &&
          String(item.unique_code).toLowerCase().includes(query));
      const matchesZone = filterZone ? item.zone_name === filterZone : true;
      const matchesPriority = filterPriority
        ? item.priorityCode === filterPriority
        : true;
      return matchesSearch && matchesZone && matchesPriority;
    })
    .sort((a, b) => {
      if (sortBy === "wait_desc") return b.waitMinutes - a.waitMinutes;
      if (sortBy === "queue_pos") {
        const pa = a.queue_position ?? Number.MAX_SAFE_INTEGER;
        const pb = b.queue_position ?? Number.MAX_SAFE_INTEGER;
        return pa - pb;
      }

      const pr = priorityRank(a.priorityCode) - priorityRank(b.priorityCode);
      if (pr !== 0) return pr;
      return b.waitMinutes - a.waitMinutes;
    });

  const critical = filtered.filter(
    (i) => i.priorityCode === "P1" || i.priorityCode === "P2",
  );
  const urgent = filtered.filter((i) => i.priorityCode === "P3");
  const routine = filtered.filter(
    (i) => i.priorityCode === "P4" || i.priorityCode === "P5",
  );
  const slaBreaches = filtered.filter((i) => i.isSlaBreach);
  const aiTriagedCount = filtered.filter(
    (i) => i.triage_source === "ai",
  ).length;
  const nurseTriagedCount = filtered.filter(
    (i) => i.triage_source === "nurse",
  ).length;

  // Live clock tick: refresh waiting times each minute without API call
  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  // Critical alert sound when new P1/P2 enters queue
  useEffect(() => {
    const prev = lastCriticalCountRef.current;

    if (!hasHydratedAlertRef.current) {
      hasHydratedAlertRef.current = true;
      lastCriticalCountRef.current = critical.length;
      return;
    }

    const hasNewCritical = critical.length > prev;

    if (alertsEnabled && role === "Receptionist" && hasNewCritical) {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const pattern = [0, 0.18, 0.36];

          pattern.forEach((startAt) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "sine";
            osc.frequency.setValueAtTime(880, ctx.currentTime + startAt);
            gain.gain.setValueAtTime(0.0001, ctx.currentTime + startAt);
            gain.gain.exponentialRampToValueAtTime(
              0.09,
              ctx.currentTime + startAt + 0.02,
            );
            gain.gain.exponentialRampToValueAtTime(
              0.0001,
              ctx.currentTime + startAt + 0.12,
            );
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + startAt);
            osc.stop(ctx.currentTime + startAt + 0.14);
          });

          setTimeout(() => {
            try {
              if (ctx.state !== "closed") ctx.close();
            } catch (_) {}
          }, 900);
        }
      } catch (_) {
        // Ignore audio errors (browser autoplay policy)
      }

      addToast("🚨 Nouveau patient critique en file", "error");
    }

    lastCriticalCountRef.current = critical.length;
  }, [critical.length, alertsEnabled, role, addToast]);

  async function callPatient(item) {
    setBusy(item.visit_id || item.id);
    try {
      const res = await queueApi.callSpecific(item.visit_id || item.id);
      const routing = res?.data?.routing;

      if (routing?.auto_routed) {
        addToast(
          `${item.first_name} ${item.last_name} redirigé(e) vers Dr ${routing.doctor_name} · ${routing.resource_name}`,
        );
      } else {
        addToast(
          `${item.first_name} ${item.last_name} appelé(e)${routing?.reason ? ` · ${routing.reason}` : ""}`,
        );
      }

      await refetch();
    } catch (e) {
      addToast(e.message || "Erreur", "error");
    } finally {
      setBusy(null);
    }
  }

  async function callNextCritical() {
    if (critical.length === 0) {
      addToast("Aucun patient critique à appeler", "error");
      return;
    }
    await callPatient(critical[0]);
  }

  async function handleStatusChange(item, newStatus) {
    try {
      const label = VISIT_STATUS_LABELS[newStatus] || newStatus;
      await visitsApi.updateStatus(item.visit_id || item.id, newStatus);
      addToast(`Statut mis à jour : ${label}`);
      await refetch();
    } catch (e) {
      addToast(e.message || "Erreur", "error");
    }
  }

  const zoneLoad = ZONE_NAMES.map((zoneName) => {
    const zone = ZONE_BY_NAME[zoneName];
    const current = filtered.filter((i) => i.zone_name === zoneName).length;
    const capacity = zone?.capacity || 1;
    const percent = Math.min(100, Math.round((current / capacity) * 100));
    const color =
      percent >= 90
        ? "#ef4444"
        : percent >= 70
          ? "#f97316"
          : percent >= 50
            ? "#eab308"
            : "#10b981";

    return { zoneName, current, capacity, percent, color };
  });

  const renderQueueLane = (title, subtitle, items, color, icon) => (
    <div
      style={{
        border: `1px solid ${color}44`,
        borderRadius: 12,
        background: "#fff",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "10px 12px",
          borderBottom: "1px solid #f3f4f6",
          background: `${color}10`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color }}>
            {icon} {title}
          </div>
          <div style={{ fontSize: 10, color: "#6b7280" }}>{subtitle}</div>
        </div>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            padding: "2px 8px",
            borderRadius: 999,
            background: "#fff",
            border: `1px solid ${color}55`,
            color,
          }}
        >
          {items.length}
        </span>
      </div>

      <div
        style={{
          padding: 10,
          display: "flex",
          flexDirection: "column",
          gap: 8,
          maxHeight: 380,
          overflow: "auto",
        }}
      >
        {items.length === 0 ? (
          <div
            style={{
              fontSize: 12,
              color: "#9ca3af",
              textAlign: "center",
              padding: "18px 0",
            }}
          >
            Aucun patient
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.id || item.visit_id}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                background: item.isSlaBreach ? "#fff1f2" : "#fafafa",
                padding: 10,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 10,
                  alignItems: "center",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{ fontSize: 13, fontWeight: 700, color: "#111827" }}
                  >
                    {item.first_name} {item.last_name}
                  </div>
                  <div style={{ fontSize: 11, color: "#6b7280", marginTop: 2 }}>
                    {item.chief_complaint || "Motif non renseigné"}
                  </div>
                  <div style={{ fontSize: 10, color: "#9ca3af", marginTop: 2 }}>
                    {item.zone_name || "Zone non définie"} · #
                    {item.queue_position ?? "—"} · {item.unique_code || "—"}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <PBadge priority={item.priorityCode} />
                  <TriageSourceBadge
                    source={item.triage_source}
                    confidence={item.ai_confidence}
                  />
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginTop: 10,
                  gap: 10,
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    color: item.isSlaBreach ? "#b91c1c" : "#6b7280",
                    fontWeight: 600,
                  }}
                >
                  ⏱️ Attente réelle: {formatWaitTime(item.waitMinutes)} · ETA:{" "}
                  {formatWaitTime(item.etaMinutes)} · SLA cible:{" "}
                  {formatWaitTime(item.slaTarget)}
                  {item.isSlaBreach ? " (DÉPASSÉ)" : ""}
                </div>
                {role === "Receptionist" && (
                  <Btn
                    variant={item.isSlaBreach ? "danger" : "primary"}
                    size="sm"
                    color={item.isSlaBreach ? "#ef4444" : "#6366f1"}
                    onClick={() => callPatient(item)}
                    loading={busy === (item.visit_id || item.id)}
                  >
                    📣 Appeler & orienter
                  </Btn>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <Card>
        <SectionHead badge={`${filtered.length} patients actifs`}>
          File d&apos;attente opérationnelle des urgences
        </SectionHead>
        <div
          style={{
            fontSize: 11,
            color: "#4b5563",
            background: "#f8fafc",
            border: "1px solid #e5e7eb",
            borderRadius: 8,
            padding: "8px 10px",
            marginBottom: 10,
          }}
        >
          ℹ️ Le triage infirmier est optionnel : les patients triés par IA
          entrent automatiquement en file. L&apos;infirmier peut corriger
          ensuite.
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <StatCard
            label="Patients en file"
            value={filtered.length}
            icon="📋"
            color="#6366f1"
          />
          <StatCard
            label="Critiques"
            value={critical.length}
            icon="🚨"
            color="#ef4444"
            sub="P1-P2"
          />
          <StatCard
            label="Urgents"
            value={urgent.length}
            icon="⚡"
            color="#f59e0b"
            sub="P3"
          />
          <StatCard
            label="SLA dépassé"
            value={slaBreaches.length}
            icon="⏰"
            color="#dc2626"
            sub="à traiter"
          />
          <StatCard
            label="Triage IA auto"
            value={aiTriagedCount}
            icon="🤖"
            color="#7c3aed"
            sub="infirmier optionnel"
          />
          <StatCard
            label="Validés infirmier"
            value={nurseTriagedCount}
            icon="🩺"
            color="#2563eb"
            sub="triage manuel"
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))",
            gap: 10,
            marginBottom: 14,
          }}
        >
          <StatCard
            label="Lits disponibles"
            value={`${availableBeds}/${beds.length}`}
            icon="🛏️"
            color="#06b6d4"
          />
          <StatCard
            label="Salles/Box disponibles"
            value={`${availableRooms}/${rooms.length}`}
            icon="🚪"
            color="#6366f1"
          />
          <StatCard
            label="Espaces urgence dispo"
            value={`${availableEmergencySpaces}/${emergencySpaces.length}`}
            icon="🚨"
            color="#ef4444"
          />
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            marginBottom: 12,
          }}
        >
          <input
            type="text"
            placeholder="Rechercher (nom, code, motif)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{ ...inputStyle, flex: 1, minWidth: 220, marginTop: 0 }}
          />
          <select
            value={filterZone}
            onChange={(e) => setFilterZone(e.target.value)}
            style={{ ...inputStyle, width: 180, marginTop: 0 }}
          >
            <option value="">Toutes zones</option>
            {ZONE_NAMES.map((zoneName) => (
              <option key={zoneName} value={zoneName}>
                {zoneName}
              </option>
            ))}
          </select>
          <select
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            style={{ ...inputStyle, width: 150, marginTop: 0 }}
          >
            <option value="">Toutes priorités</option>
            {["P1", "P2", "P3", "P4", "P5"].map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            style={{ ...inputStyle, width: 190, marginTop: 0 }}
          >
            <option value="priority_wait">Tri: priorité puis attente</option>
            <option value="wait_desc">Tri: attente décroissante</option>
            <option value="queue_pos">Tri: position de file</option>
          </select>
        </div>

        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            marginBottom: 10,
          }}
        >
          <Btn
            variant="danger"
            size="sm"
            onClick={callNextCritical}
            disabled={critical.length === 0}
          >
            🚨 Appeler prochain critique
          </Btn>
          <Btn variant="warning" size="sm" onClick={refetch}>
            🔄 Rafraîchir flux
          </Btn>
          <Btn
            variant={alertsEnabled ? "danger" : "ghost"}
            size="sm"
            onClick={() => setAlertsEnabled((v) => !v)}
          >
            {alertsEnabled ? "🔔 Alertes ON" : "🔕 Alertes OFF"}
          </Btn>
          <Btn
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearchTerm("");
              setFilterZone("");
              setFilterPriority("");
              setSortBy("priority_wait");
            }}
          >
            Réinitialiser filtres
          </Btn>
        </div>

        {critical.length > 0 && (
          <div
            style={{
              marginBottom: 12,
              borderRadius: 10,
              border: "2px solid #ef4444",
              background: "#fef2f2",
              padding: "10px 12px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              animation: "criticalPulse 1.2s ease-in-out infinite",
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: "#b91c1c" }}>
                🚨 Alerte priorité vitale
              </div>
              <div style={{ fontSize: 11, color: "#7f1d1d" }}>
                {critical.length} patient(s) P1/P2 en attente · mise à jour live
                ({new Date(nowTick).toLocaleTimeString("fr-FR")})
              </div>
            </div>
            <Btn variant="danger" size="sm" onClick={callNextCritical}>
              Appeler maintenant
            </Btn>
          </div>
        )}

        {filtered.length === 0 ? (
          <Empty icon="📭" msg="Aucun patient en attente avec ces filtres" />
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))",
              gap: 12,
            }}
          >
            {renderQueueLane(
              "Critiques",
              "P1-P2 · intervention immédiate",
              critical,
              "#ef4444",
              "🚨",
            )}
            {renderQueueLane(
              "Urgents",
              "P3 · délai court",
              urgent,
              "#f59e0b",
              "⚡",
            )}
            {renderQueueLane(
              "Routiniers",
              "P4-P5 · prise en charge différée",
              routine,
              "#10b981",
              "✅",
            )}
          </div>
        )}
      </Card>

      <Card>
        <SectionHead>Occupation des zones en temps réel</SectionHead>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
            gap: 10,
          }}
        >
          {zoneLoad.map((z) => (
            <div
              key={z.zoneName}
              style={{
                border: "1px solid #e5e7eb",
                borderRadius: 10,
                padding: 10,
                background: "#fff",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  marginBottom: 6,
                }}
              >
                <span
                  style={{ fontSize: 12, fontWeight: 700, color: "#374151" }}
                >
                  {z.zoneName}
                </span>
                <span style={{ fontSize: 11, fontWeight: 700, color: z.color }}>
                  {z.percent}%
                </span>
              </div>
              <div
                style={{
                  height: 8,
                  borderRadius: 999,
                  background: "#f3f4f6",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${z.percent}%`,
                    height: "100%",
                    background: z.color,
                  }}
                />
              </div>
              <div style={{ fontSize: 11, color: "#6b7280", marginTop: 6 }}>
                {z.current}/{z.capacity} patients
              </div>
            </div>
          ))}
        </div>
      </Card>

      {role === "Receptionist" && filtered.length > 0 && (
        <Card>
          <SectionHead badge="Supervision manuelle">
            Vue détaillée de la file
          </SectionHead>
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {filtered.slice(0, 20).map((item) => (
              <QueueRow
                key={`detail-${item.id || item.visit_id}`}
                item={{ ...item, triage_priority: item.priorityCode }}
                onStatusChange={handleStatusChange}
                actions={
                  <Btn
                    variant="primary"
                    size="sm"
                    color="#6366f1"
                    onClick={() => callPatient(item)}
                    loading={busy === (item.visit_id || item.id)}
                  >
                    📣 Appeler & orienter
                  </Btn>
                }
              />
            ))}
          </div>
        </Card>
      )}

      <style>{`
        @keyframes criticalPulse {
          0%, 100% {
            transform: scale(1);
            box-shadow: 0 0 0 rgba(239, 68, 68, 0.2);
          }
          50% {
            transform: scale(1.01);
            box-shadow: 0 0 0 6px rgba(239, 68, 68, 0.12);
          }
        }
      `}</style>
    </div>
  );
}

function TriageStatsView({ data }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Card>
        <SectionHead>Statistiques de Triage & AI Coordination</SectionHead>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))",
            gap: 16,
            marginTop: 10,
          }}
        >
          <div
            style={{
              background: "#f9fafb",
              padding: 16,
              borderRadius: 10,
              border: "1px solid #e5e7eb",
            }}
          >
            <div style={{ fontSize: 12, color: "#9ca3af", fontWeight: 600 }}>
              Taux d&apos;acceptation IA
            </div>
            <div
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: "#10b981",
                marginTop: 4,
              }}
            >
              92.4 %
            </div>
          </div>
          <div
            style={{
              background: "#f9fafb",
              padding: 16,
              borderRadius: 10,
              border: "1px solid #e5e7eb",
            }}
          >
            <div style={{ fontSize: 12, color: "#9ca3af", fontWeight: 600 }}>
              Précision de Triage Clinique
            </div>
            <div
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: "#0284c7",
                marginTop: 4,
              }}
            >
              98.1 %
            </div>
          </div>
          <div
            style={{
              background: "#f9fafb",
              padding: 16,
              borderRadius: 10,
              border: "1px solid #e5e7eb",
            }}
          >
            <div style={{ fontSize: 12, color: "#9ca3af", fontWeight: 600 }}>
              Temps moyen de Triage
            </div>
            <div
              style={{
                fontSize: 24,
                fontWeight: 700,
                color: "#f59e0b",
                marginTop: 4,
              }}
            >
              4.2 min
            </div>
          </div>
        </div>
      </Card>
      <Card>
        <SectionHead>💡 Recommandation de Triage Intelligent</SectionHead>
        <p style={{ fontSize: 13, color: "#6b7280", lineHeight: 1.5 }}>
          Le système de triage intelligent de la plateforme PICU utilise les
          symptômes enregistrés pour catégoriser les patients de P1 à P5 de
          manière automatisée. Les infirmiers coordonnateurs valident ou
          modifient ces décisions en temps réel.
        </p>
      </Card>
    </div>
  );
}


// ─────────────────────────────────────────────────────────────
// Root Component
// ─────────────────────────────────────────────────────────────
export default function RoleDashboard({ initialTab = 0 }) {
  const { user } = useAuth();
  const { toasts, add } = useToast();
  const role = getNormalizedRole(user);

  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const { data, loading, error, refetch } = useDashboardData(user);

  function body() {
    if (loading) return <Spinner />;
    if (error)
      return (
        <div style={{ textAlign: "center", padding: 60 }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
          <div style={{ fontSize: 13, color: "#ef4444", marginBottom: 16 }}>
            {error}
          </div>
          <Btn variant="ghost" size="md" onClick={refetch}>
            Réessayer
          </Btn>
        </div>
      );

    switch (role) {
      case "Receptionist":
        if (activeTab === 1)
          return (
            <RegisterPatientForm
              addToast={add}
              onComplete={(visit) => {
                refetch();
                setActiveTab(2);
                add(
                  `Patient ajouté${visit?.unique_code ? ` (#${visit.unique_code})` : ""}. Passez à l'appel en file d'attente.`,
                );
              }}
            />
          );
        if (activeTab === 2)
          return (
            <QueueView
              data={data}
              refetch={refetch}
              addToast={add}
              role="Receptionist"
            />
          );
        return (
          <ReceptionistDashboard
            user={user}
            data={data}
            refetch={refetch}
            addToast={add}
            setActiveTab={setActiveTab}
          />
        );

      case "Nurse":
        if (activeTab === 1)
          return (
            <QueueView
              data={data}
              refetch={refetch}
              addToast={add}
              role="Nurse"
            />
          );
        if (activeTab === 2) return <TriageStatsView data={data} />;
        return (
          <NurseDashboard
            user={user}
            data={data}
            refetch={refetch}
            addToast={add}
          />
        );

      case "Doctor":
        if (activeTab === 1)
          return (
            <DoctorPatientsView
              data={data}
              user={user}
              refetch={refetch}
              addToast={add}
            />
          );
        if (activeTab === 2)
          return (
            <DoctorConsultationsView
              addToast={add}
              refetch={refetch}
              users={data.staff}
            />
          );
        return (
          <DoctorDashboard
            user={user}
            data={data}
            refetch={refetch}
            addToast={add}
          />
        );

      case "Chief":
      case "Admin":
        if (activeTab === 1) return <ChiefStatsView data={data} />;
        if (activeTab === 2)
          return <ChiefStaffView data={data} refetch={refetch} />;
        if (activeTab === 3) return <ChiefZonesView data={data} />;
        if (activeTab === 4)
          return <ChiefRoomsView data={data} refetch={refetch} addToast={add} />;
        return (
          <ChiefDashboard
            data={data}
            refetch={refetch}
            addToast={add}
            isAdmin={role === "Admin"}
            user={user}
          />
        );

      default:
        return (
          <div
            style={{
              textAlign: "center",
              padding: 60,
              color: "#9ca3af",
              fontSize: 13,
            }}
          >
            Rôle non reconnu : <code style={{ color: "#374151" }}>{role}</code>
          </div>
        );
    }
  }

  return (
    <div id="picu-app-content" className="w-full">
      <style>{`
        ${keyframeStyle}
      `}</style>

      {/* Content wrapper */}
      <div className="w-full">{body()}</div>

      <Toast toasts={toasts} />
    </div>
  );
}
