/**
 * DashboardLayout.jsx — App shell with role-aware sidebar (Material light)
 * PICU – CHU Hassan II, Fès
 *
 * Design calqué sur le mockup "Vue Opérationnelle" : sidebar Material 3,
 * topbar avec recherche globale, badge rôle et actions.
 */

import { useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import SidebarIcon from "./SidebarIcon";

// ─── Role configurations ──────────────────────────────────────────────────────

const ROLE_CONFIG = {
  Receptionist: {
    color: "#0058be",
    light: "#eef2ff",
    label: "Receptionist",
    title: "Accueil des Urgences",
    nav: [
      { path: "/dashboard", label: "Tableau de bord", icon: "dashboard", exact: true },
      { path: "/dashboard/queue", label: "File d'attente", icon: "queue" },
    ],
  },
  Nurse: {
    color: "#0ea5e9",
    light: "#f0f9ff",
    label: "Infirmier(e)",
    title: "Espace Infirmier",
    nav: [
      { path: "/dashboard", label: "Tableau de bord", icon: "dashboard", exact: true },
      { path: "/dashboard/nurse/queue", label: "File d'attente", icon: "queue" },
      { path: "/dashboard/nurse/triage", label: "Triage", icon: "monitor_heart" },
    ],
  },
  Doctor: {
    color: "#10b981",
    light: "#f0fdf4",
    label: "Médecin",
    title: "Espace Médecin",
    nav: [
      { path: "/dashboard", label: "Tableau de bord", icon: "dashboard", exact: true },
      { path: "/dashboard/doctor/patients", label: "Mes patients", icon: "groups" },
      { path: "/dashboard/consultations", label: "Consultations", icon: "medical_services" },
    ],
  },
  Chief: {
    color: "#f59e0b",
    light: "#fffbeb",
    label: "Chef",
    title: "Supervision Opérationnelle",
    nav: [
      { path: "/dashboard", label: "Tableau de bord", icon: "dashboard", exact: true },
      { path: "/dashboard/stats", label: "Statistiques", icon: "monitoring" },
      { path: "/dashboard/staff", label: "Personnel", icon: "group" },
      { path: "/dashboard/resources", label: "Ressources", icon: "bed" },
    ],
  },
  Admin: {
    color: "#ef4444",
    light: "#fef2f2",
    label: "Administration",
    title: "Configuration Système",
    nav: [
      { path: "/dashboard/admin", label: "Administration", icon: "admin_panel_settings" },
      { path: "/dashboard/admin/users", label: "Utilisateurs", icon: "group" },
      { path: "/dashboard/admin/system", label: "Configuration", icon: "settings" },
    ],
  },
};

// ─── Role normaliser (shared with RoleDashboard) ─────────────────────────────

function getNormalizedRole(user) {
  if (!user) return "Admin";
  let raw = "";
  if (typeof user.role === "string") raw = user.role;
  else if (Array.isArray(user.roles)) raw = user.roles[0];
  else if (typeof user.roles === "string") {
    try {
      raw = JSON.parse(user.roles)[0];
    } catch {
      raw = user.roles.split(",")[0];
    }
  }
  const l = String(raw).toLowerCase().trim();
  if (l.includes("receptionist") || l.includes("accueil") || l.includes("recep"))
    return "Receptionist";
  if (l.includes("nurse") || l.includes("infirmier")) return "Nurse";
  if (l.includes("doctor") || l.includes("medecin") || l.includes("médecin"))
    return "Doctor";
  if (l.includes("chief") || l.includes("chef")) return "Chief";
  if (l.includes("admin")) return "Admin";
  return "Admin";
}

// ─── Tiny avatar initial circle ──────────────────────────────────────────────

function Avatar({ name, color, size = 32 }) {
  const initials = (name || "?")
    .trim()
    .split(" ")
    .map((w) => w[0]?.toUpperCase() || "")
    .slice(0, 2)
    .join("");
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: color,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: "#fff",
        fontWeight: 700,
        fontSize: size * 0.36,
        flexShrink: 0,
      }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

// ─── Main layout ─────────────────────────────────────────────────────────────

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const roleKey = getNormalizedRole(user);
  const cfg = ROLE_CONFIG[roleKey] || ROLE_CONFIG.Admin;

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  const fullName = `${user?.first_name || ""} ${user?.last_name || ""}`.trim();

  // ── Sidebar content (shared between desktop & mobile drawer) ──────────────

  const SidebarContent = () => (
    <div style={{ display: "flex", flexDirection: "column", height: "100%", background: "#f2f4f6" }}>
      {/* Brand */}
      <div style={{ padding: "24px 20px 16px", display: "flex", alignItems: "center", gap: 10 }}>
        <SidebarIcon name="local_hospital" size={26} color="#ef4444" />
        <div>
          <div style={{ fontSize: 17, fontWeight: 900, color: "#131b2e", lineHeight: 1.1, letterSpacing: "-0.02em" }}>
            PICU
          </div>
          <div style={{ fontSize: 10, fontWeight: 600, color: "#45464d", letterSpacing: "0.04em" }}>
            CHU Hassan II
          </div>
        </div>
      </div>

      {/* Nouveau patient (Réception) */}
      {roleKey === "Receptionist" && (
        <div style={{ padding: "0 20px 12px" }}>
          <button
            onClick={() => navigate("/dashboard/patients/new")}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              padding: "8px 12px",
              borderRadius: 8,
              border: "none",
              background: "#0058be",
              color: "#fff",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.05em",
              cursor: "pointer",
              boxShadow: "0 1px 2px rgba(0,88,190,0.35)",
              transition: "background .15s",
            }}
            onMouseEnter={(e) => (e.currentTarget.style.background = "#004394")}
            onMouseLeave={(e) => (e.currentTarget.style.background = "#0058be")}
          >
            <SidebarIcon name="person_add" size={14} color="#fff" />
            Nouveau patient
          </button>
        </div>
      )}

      {/* Nav */}
      <nav style={{ flex: 1, overflowY: "auto", padding: "0 8px", display: "flex", flexDirection: "column", gap: 2 }} aria-label="Navigation principale">
        {cfg.nav.map((item) => {
          const isActive = item.exact
            ? location.pathname === item.path
            : location.pathname.startsWith(item.path);
          return (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              onClick={() => setMobileOpen(false)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "9px 12px",
                borderRadius: 8,
                fontSize: 11,
                fontWeight: isActive ? 700 : 500,
                color: isActive ? cfg.color : "#45464d",
                background: isActive ? cfg.light : "transparent",
                borderRight: `4px solid ${isActive ? cfg.color : "transparent"}`,
                textDecoration: "none",
                transition: "all .15s",
              }}
            >
              <SidebarIcon name={item.icon} size={18} color={isActive ? cfg.color : "#45464d"} />
              <span style={{ letterSpacing: "normal", textTransform: "none" }}>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: "12px 8px", borderTop: "1px solid #d8dadd", marginTop: 8 }}>
        <a
          href="/suivi"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "9px 12px", borderRadius: 8, fontSize: 11, fontWeight: 500,
            color: "#45464d", textDecoration: "none",
          }}
        >
          <SidebarIcon name="contact_support" size={18} color="#45464d" />
          Support IT
          <span style={{ marginLeft: "auto", fontSize: 10, color: "#9aa0a6" }}>↗</span>
        </a>
        <button
          onClick={handleLogout}
          aria-label="Se déconnecter"
          style={{
            display: "flex", alignItems: "center", gap: 10,
            padding: "9px 12px", borderRadius: 8, width: "100%", textAlign: "left",
            border: "none", background: "transparent", fontSize: 11, fontWeight: 500,
            color: "#45464d", cursor: "pointer",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.background = "#fee2e2"; e.currentTarget.style.color = "#b91c1c"; }}
          onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.color = "#45464d"; }}
        >
          <SidebarIcon name="logout" size={18} color="#45464d" />
          Déconnexion
        </button>

        {/* User card */}
        <div style={{ marginTop: 8, padding: "10px 12px", borderRadius: 8, background: "#eceef0", display: "flex", alignItems: "center", gap: 10 }}>
          <Avatar name={fullName} color={cfg.color} size={30} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: "#191c1e", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {fullName || "Utilisateur"}
            </div>
            <div style={{ fontSize: 10, color: "#6b7280", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {user?.email || ""}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  // ── Layout shell ───────────────────────────────────────────────────────────

  return (
    <div style={{ display: "flex", height: "100vh", background: "#f7f9fb", fontFamily: "inherit", overflow: "hidden" }}>
      {/* Desktop sidebar */}
      <aside
        style={{
          width: 220, flexShrink: 0, background: "#f2f4f6",
          borderRight: "1px solid #c6c6cd", overflowY: "auto",
          display: "none",
        }}
        className="picu-sidebar-desktop"
      >
        <SidebarContent />
      </aside>

      {/* Mobile overlay backdrop */}
      {mobileOpen && (
        <div onClick={() => setMobileOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.35)", zIndex: 40 }} />
      )}

      {/* Mobile drawer */}
      <div style={{ position: "fixed", top: 0, left: 0, bottom: 0, width: 240, background: "#f2f4f6", zIndex: 50, overflowY: "auto", boxShadow: "4px 0 24px rgba(0,0,0,.12)", transform: mobileOpen ? "translateX(0)" : "translateX(-100%)", transition: "transform .25s ease" }}>
        <SidebarContent />
      </div>

      {/* Main content */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, overflow: "hidden" }}>
        {/* Top bar */}
        <header
          style={{
            flexShrink: 0, display: "flex", alignItems: "center",
            padding: "0 20px", height: 56, background: "#fff",
            borderBottom: "1px solid #e0e3e5", gap: 12,
            boxShadow: "0 1px 2px rgba(16,24,40,0.04)",
          }}
        >
          {/* Left: menu + search */}
          <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
            <button
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Menu"
              className="md:hidden"
              style={{
                width: 36, height: 36, borderRadius: 999, border: "none",
                background: "transparent", display: "flex", alignItems: "center",
                justifyContent: "center", cursor: "pointer",
              }}
            >
              <SidebarIcon name="menu" size={22} color="#45464d" />
            </button>
            <div style={{ position: "relative", display: "none" }} className="picu-search-desktop">
              <SidebarIcon name="search" size={18} color="#6b7280" style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
              <input
                type="text"
                placeholder="Rechercher un patient (ID, Nom)..."
                style={{
                  width: 240, padding: "6px 12px 6px 36px", borderRadius: 8,
                  background: "#f2f4f6", border: "1px solid #e0e3e5", fontSize: 12,
                  outline: "none", color: "#191c1e",
                }}
              />
            </div>
          </div>

          {/* Center: page title */}
          <div style={{ flex: 1, textAlign: "center", minWidth: 0 }} className="picu-topbar-title">
            <span style={{ fontSize: 16, fontWeight: 700, color: "#131b2e", whiteSpace: "nowrap" }}>
              {cfg.title}
            </span>
          </div>

          {/* Right: role badge + actions + avatar */}
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0, justifyContent: "flex-end" }}>
            <div className="picu-role-badge" style={{ display: "flex", alignItems: "center", gap: 6, padding: "3px 10px", background: "#f2f4f6", borderRadius: 999, whiteSpace: "nowrap", flexShrink: 0 }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: cfg.color, flexShrink: 0 }} />
              <span style={{ fontSize: 11, color: "#45464d", whiteSpace: "nowrap" }}>{cfg.label}</span>
            </div>
            <button aria-label="Notifications" style={{ position: "relative", width: 32, height: 32, borderRadius: 999, border: "none", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <SidebarIcon name="notifications" size={20} color="#45464d" />
              <span style={{ position: "absolute", top: 4, right: 4, width: 8, height: 8, borderRadius: "50%", background: "#ef4444" }} />
            </button>
            <button aria-label="Paramètres" style={{ width: 32, height: 32, borderRadius: 999, border: "none", background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <SidebarIcon name="settings" size={20} color="#45464d" />
            </button>
            <Avatar name={fullName} color={cfg.color} size={30} />
          </div>
        </header>

        {/* Page content */}
        <main style={{ flex: 1, overflowY: "auto", padding: "24px", background: "#f7f9fb" }}>
          <div style={{ maxWidth: 1280, margin: "0 auto" }}>
            <Outlet />
          </div>
        </main>
      </div>

      {/* Inline responsive helpers */}
      <style>{`
        @media (min-width: 768px) {
          .picu-sidebar-desktop { display: block !important; }
          .picu-search-desktop { display: block !important; }
        }
        @media (max-width: 767px) {
          .picu-topbar-title { display: none; }
        }
        @media (max-width: 1023px) {
          .picu-role-badge { display: none; }
        }
      `}</style>
    </div>
  );
}
