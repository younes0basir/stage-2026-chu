export default function Card({ children, style = {}, pad = 20 }) {
  return (
    <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #e2e5e9", padding: pad, boxShadow: "0 1px 2px rgba(16,24,40,0.04), 0 1px 3px rgba(16,24,40,0.06)", transition: "all 0.2s ease", ...style }}>
      {children}
    </div>
  );
}
