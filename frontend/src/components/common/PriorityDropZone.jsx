import { PRIORITY } from "./PBadge";

export default function PriorityDropZone({ priority, onClick, isClickable, patientCount }) {
  const meta = PRIORITY[priority] || PRIORITY.P3;
  return (
    <div onClick={isClickable ? () => onClick(priority) : undefined} role="button" tabIndex={isClickable ? 0 : undefined}
      onKeyDown={isClickable ? (e) => { if (e.key === "Enter" || e.key === " ") onClick(priority); } : undefined}
      style={{ flex: 1, minWidth: 100, padding: "16px 12px", borderRadius: 12, border: `2px ${isClickable ? "solid" : "dashed"} ${isClickable ? meta.accent : meta.border}`, background: isClickable ? `${meta.bg}` : `linear-gradient(135deg, ${meta.bg} 0%, #ffffff 100%)`, display: "flex", flexDirection: "column", alignItems: "center", gap: 8, cursor: isClickable ? "pointer" : "default", transition: "all .2s ease", boxShadow: "0 1px 4px rgba(0,0,0,0.04)" }}>
      <div style={{ fontSize: 24, marginBottom: 4 }}>{meta.icon}</div>
      <div style={{ fontSize: 14, fontWeight: 800, color: meta.textColor }}>{priority}</div>
      <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 500 }}>{meta.label}</div>
      {patientCount > 0 && <div style={{ fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 999, background: meta.accent, color: "#fff" }}>{patientCount}</div>}
    </div>
  );
}
