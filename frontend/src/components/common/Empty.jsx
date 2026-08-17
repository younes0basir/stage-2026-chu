export default function Empty({ icon = "📭", msg = "Aucune donnée" }) {
  return (
    <div style={{ textAlign: "center", padding: "32px 0", color: "#9ca3af" }}>
      <div style={{ fontSize: 32, marginBottom: 8, opacity: 0.5 }}>{icon}</div>
      <div style={{ fontSize: 13 }}>{msg}</div>
    </div>
  );
}
