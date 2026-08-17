export default function PillBadge({ children, bg, color, border }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 600, background: bg, color, border: `1px solid ${border}`, whiteSpace: "nowrap" }}>
      {children}
    </span>
  );
}
