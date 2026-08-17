import { useState } from "react";

export default function Toggle({ isOn, onToggle, userId }) {
  const [busy, setBusy] = useState(false);
  async function handle() {
    setBusy(true);
    try { await onToggle(userId, !isOn); }
    finally { setBusy(false); }
  }
  return (
    <button onClick={handle} disabled={busy}
      title={isOn ? "Cliquer pour devenir indisponible" : "Cliquer pour devenir disponible"}
      style={{ width: 42, height: 24, borderRadius: 12, border: "none", cursor: "pointer", background: isOn ? "#10b981" : "#d1d5db", position: "relative", transition: "background .25s", opacity: busy ? 0.6 : 1, flexShrink: 0 }}>
      <span style={{ position: "absolute", top: 3, left: isOn ? 21 : 3, width: 18, height: 18, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.2)", transition: "left .25s" }} />
    </button>
  );
}
