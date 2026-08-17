export default function TriageSourceBadge({ source, confidence }) {
  const src = (source || "none").toLowerCase();
  const isNurse = src === "nurse";
  const isAi = src === "ai";
  const label = isNurse ? "Infirmier" : isAi ? "IA" : "Non trié";
  const icon = isNurse ? "🩺" : isAi ? "🤖" : "⏳";
  const bg = isNurse ? "#eff6ff" : isAi ? "#f5f3ff" : "#f9fafb";
  const border = isNurse ? "#bfdbfe" : isAi ? "#ddd6fe" : "#e5e7eb";
  const color = isNurse ? "#1d4ed8" : isAi ? "#6d28d9" : "#6b7280";
  return (
    <span title={isAi && typeof confidence === "number" ? `Confiance IA: ${Math.round(confidence * 100)}%` : undefined}
      style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 20, background: bg, border: `1px solid ${border}`, color, fontSize: 10, fontWeight: 700 }}>
      <span>{icon}</span>
      <span>{label}</span>
      {isAi && typeof confidence === "number" && <span style={{ opacity: 0.9 }}>· {Math.round(confidence * 100)}%</span>}
    </span>
  );
}
