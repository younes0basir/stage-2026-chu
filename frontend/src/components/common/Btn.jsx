export default function Btn({
  children, onClick, variant = "primary", size = "sm",
  disabled = false, loading: ld = false, color,
}) {
  const bg = {
    primary: color || "#131b2e", success: "#10b981",
    warning: "#f59e0b", danger: "#ef4444", ghost: "transparent",
  }[variant];
  const textC = variant === "ghost" ? "#374151" : "#fff";
  const border = variant === "ghost" ? "1px solid #d1d5db" : "none";
  const pad = size === "sm" ? "5px 12px" : size === "md" ? "8px 18px" : "10px 22px";
  return (
    <button onClick={onClick} disabled={disabled || ld}
      style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: pad, borderRadius: 8, border, background: bg, color: textC, fontSize: size === "sm" ? 12 : 13, fontWeight: 600, cursor: disabled || ld ? "not-allowed" : "pointer", opacity: disabled || ld ? 0.6 : 1, transition: "all .15s", boxShadow: variant !== "ghost" ? `0 1px 2px ${bg}55` : "none" }}>
      {ld && <span style={{ width: 12, height: 12, border: "2px solid currentColor", borderTopColor: "transparent", borderRadius: "50%", animation: "spin .7s linear infinite" }} />}
      {children}
    </button>
  );
}
