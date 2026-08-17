export default function SectionHead({ children, badge, action }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 16 }}>
      <span style={{ fontSize: 16, fontWeight: 700, color: "#131b2e", flex: 1, letterSpacing: "-0.01em" }}>{children}</span>
      {badge && <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 999, background: "#f2f4f6", color: "#45464d", border: "1px solid #e0e3e5" }}>{badge}</span>}
      {action}
    </div>
  );
}
