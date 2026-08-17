export default function Toast({ toasts }) {
  return (
    <div style={{ position: "fixed", top: 16, right: 16, zIndex: 9999, display: "flex", flexDirection: "column", gap: 8, pointerEvents: "none" }}>
      {toasts.map((t) => (
        <div key={t.id} style={{ padding: "10px 16px", borderRadius: 10, fontSize: 13, fontWeight: 500, boxShadow: "0 4px 20px rgba(0,0,0,0.12)", border: `1px solid ${t.type === "success" ? "#bbf7d0" : "#fecaca"}`, background: t.type === "success" ? "#f0fdf4" : "#fef2f2", color: t.type === "success" ? "#166534" : "#b91c1c", pointerEvents: "auto" }}>
          {t.type === "success" ? "✅ " : "❌ "}
          {t.message}
        </div>
      ))}
    </div>
  );
}
