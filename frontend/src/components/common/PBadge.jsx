const PRIORITY = {
  P1: { bg: "#fef2f2", border: "#fca5a5", text: "#b91c1c", dot: "#ef4444", label: "Critique" },
  P2: { bg: "#fff7ed", border: "#fdba74", text: "#c2410c", dot: "#f97316", label: "Urgent" },
  P3: { bg: "#fefce8", border: "#fde047", text: "#854d0e", dot: "#eab308", label: "Modéré" },
  P4: { bg: "#eff6ff", border: "#93c5fd", text: "#1d4ed8", dot: "#3b82f6", label: "Faible" },
  P5: { bg: "#f0fdf4", border: "#86efac", text: "#166534", dot: "#22c55e", label: "Non-urgent" },
};

function getPriorityCodeValue(priority) {
  if (!priority) return "P3";
  if (typeof priority === "string") return priority;
  if (priority?.code && typeof priority.code === "string") return priority.code;
  if (priority?.value && typeof priority.value === "string") return priority.value;
  return "P3";
}

export default function PBadge({ priority }) {
  const code = getPriorityCodeValue(priority);
  const c = PRIORITY[code] || PRIORITY.P5;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "3px 10px", borderRadius: 20, background: c.bg, border: `1px solid ${c.border}`, color: c.text, fontSize: 11, fontWeight: 600 }}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: c.dot, flexShrink: 0 }} />
      {code}
    </span>
  );
}

export { PRIORITY, getPriorityCodeValue };
