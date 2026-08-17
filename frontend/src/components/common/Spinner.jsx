export default function Spinner({ msg = "Chargement…" }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: "60px 0", gap: 12 }}>
      <div style={{ width: 36, height: 36, border: "3px solid #e2e5e9", borderTopColor: "#0058be", borderRadius: "50%", animation: "spin .8s linear infinite" }} />
      <span style={{ fontSize: 13, color: "#9ca3af" }}>{msg}</span>
    </div>
  );
}
