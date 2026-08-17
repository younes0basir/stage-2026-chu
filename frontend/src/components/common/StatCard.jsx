export default function StatCard({ label, value, sub, icon, color = "#0ea5e9", trend }) {
  const trendUp = trend === "up";
  const trendDown = trend === "down";
  return (
    <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e5e9", padding: 20, boxShadow: "0 1px 2px rgba(16,24,40,0.04), 0 1px 3px rgba(16,24,40,0.06)", transition: "all 0.2s ease", position: "relative", overflow: "hidden", cursor: "pointer" }}>
      <div style={{ position: "absolute", top: -8, right: -8, width: 80, height: 80, borderRadius: "50%", background: `linear-gradient(135deg, ${color}22 0%, ${color}11 100%)` }} />
      <div style={{ position: "relative", zIndex: 1 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <div style={{ fontSize: 24, background: `${color}14`, width: 44, height: 44, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", color }}>
            <span className="material-symbols-outlined" style={{ fontSize: 22 }}>{icon}</span>
          </div>
          {trend && <div style={{ fontSize: 11, fontWeight: 600, padding: "4px 8px", borderRadius: 20, background: trendUp ? "#dcfce7" : trendDown ? "#fee2e2" : "#f3f4f6", color: trendUp ? "#166534" : trendDown ? "#991b1b" : "#6b7280", display: "flex", alignItems: "center", gap: 4 }}>
            {trendUp ? "↑" : trendDown ? "↓" : "→"}
          </div>}
        </div>
        <div style={{ fontSize: 30, fontWeight: 800, color: "#111827", lineHeight: 1, marginBottom: 4 }}>{value ?? "—"}</div>
        <div style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: "#6b7280" }}>{label}</div>
        {sub && <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 6, fontWeight: 500 }}>{sub}</div>}
      </div>
    </div>
  );
}
