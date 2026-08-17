const ROLES = {
  Receptionist: { color: "#6366f1", light: "#eef2ff", label: "Accueil", icon: "🏥", navIcon: ["🏠", "👤", "📋"] },
  Nurse: { color: "#0ea5e9", light: "#f0f9ff", label: "Infirmier(e)", icon: "🩺", navIcon: ["🏠", "📋", "🩺"] },
  Doctor: { color: "#10b981", light: "#f0fdf4", label: "Médecin", icon: "👨‍⚕️", navIcon: ["🏠", "🧑‍⚕️", "📁"] },
  Chief: { color: "#f59e0b", light: "#fffbeb", label: "Chef", icon: "⭐", navIcon: ["🏠", "📊", "👥", "🏥"] },
  Admin: { color: "#ef4444", light: "#fef2f2", label: "Admin", icon: "🔧", navIcon: ["🏠", "👥", "⚙️"] },
};

const NAV_LABELS = {
  Receptionist: ["Tableau de bord", "Nouveau patient", "File d'attente"],
  Nurse: ["Tableau de bord", "File d'attente", "Triage"],
  Doctor: ["Tableau de bord", "Mes patients", "Consultations"],
  Chief: ["Tableau de bord", "Statistiques", "Personnel", "Zones"],
  Admin: ["Tableau de bord", "Utilisateurs", "Système"],
};

export { ROLES, NAV_LABELS };

export default function Sidebar({ user, role, meta, onLogout, activeTab, setActiveTab }) {
  const icons = meta?.navIcon || ["🏠"];
  const labels = NAV_LABELS[role] || NAV_LABELS.Admin;
  return (
    <aside style={{ width: 240, flexShrink: 0, display: "flex", flexDirection: "column", height: "100vh", position: "sticky", top: 0, background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)", borderRight: "1px solid #e8eaed" }}>
      <div style={{ padding: "24px 20px 16px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ width: 42, height: 42, borderRadius: 12, background: `linear-gradient(135deg, ${meta?.color} 0%, ${meta?.color}dd 100%)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0, boxShadow: `0 4px 12px ${meta?.color}40` }}>🚑</div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: "#111827", lineHeight: 1.1, letterSpacing: "-0.02em" }}>PICU</div>
            <div style={{ fontSize: 11, color: "#9ca3af", fontWeight: 500 }}>CHU Hassan II</div>
          </div>
        </div>
      </div>
      <div style={{ padding: "0 16px 16px" }}>
        <div style={{ padding: "12px 16px", borderRadius: 12, background: `linear-gradient(135deg, ${meta?.light} 0%, #ffffff 100%)`, border: `1px solid ${meta?.color}30`, display: "flex", alignItems: "center", gap: 12, boxShadow: `0 2px 8px ${meta?.color}15` }}>
          <div style={{ fontSize: 20, background: `${meta?.color}20`, width: 36, height: 36, borderRadius: "10", display: "flex", alignItems: "center", justifyContent: "center" }}>{meta?.icon}</div>
          <div>
            <div style={{ fontSize: 10, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>Connecté en tant que</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: meta?.color }}>{meta?.label}</div>
          </div>
        </div>
      </div>
      <nav style={{ flex: 1, padding: "0 12px" }}>
        {labels.map((label, i) => (
          <button key={i} onClick={() => setActiveTab(i)}
            style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 10, border: "none", cursor: "pointer", fontSize: 13, fontWeight: activeTab === i ? 600 : 500, textAlign: "left", background: activeTab === i ? `linear-gradient(135deg, ${meta?.light} 0%, #ffffff 100%)` : "transparent", color: activeTab === i ? meta?.color : "#6b7280", transition: "all .2s ease", borderLeft: activeTab === i ? `3px solid ${meta?.color}` : "3px solid transparent", marginBottom: 4 }}>
            <span style={{ fontSize: 18, width: 24, textAlign: "center" }}>{icons[i] || "•"}</span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
      <div style={{ padding: 16, borderTop: "1px solid #f3f4f6", background: "#fafbfc" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: "50%", flexShrink: 0, background: `linear-gradient(135deg, ${meta?.color} 0%, ${meta?.color}cc 100%)`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14, fontWeight: 700, color: "#fff", boxShadow: `0 2px 8px ${meta?.color}30` }}>
            {(user?.first_name?.[0] || "U").toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#111827", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.first_name} {user?.last_name}</div>
            <div style={{ fontSize: 11, color: "#9ca3af", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{user?.email}</div>
          </div>
        </div>
        <button onClick={onLogout} style={{ width: "100%", padding: "10px 0", borderRadius: 8, border: "1px solid #e5e7eb", background: "#fff", color: "#6b7280", fontSize: 12, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>🚪 Se déconnecter</button>
      </div>
    </aside>
  );
}
