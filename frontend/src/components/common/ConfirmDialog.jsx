/**
 * ConfirmDialog — reusable confirmation modal for destructive actions.
 *
 * Usage:
 *   const [confirm, setConfirm] = useState(null);
 *   // trigger:
 *   setConfirm({ title: "Confirmer la sortie", message: "...", onConfirm: () => doThing() });
 *   // render:
 *   <ConfirmDialog config={confirm} onClose={() => setConfirm(null)} />
 *
 * Props:
 *   config  — null (hidden) | { title, message, confirmLabel, variant, onConfirm }
 *   onClose — called on cancel or after confirm resolves
 */
export default function ConfirmDialog({ config, onClose }) {
  if (!config) return null;

  const {
    title = "Confirmer l'action",
    message = "Cette action est irréversible. Continuer ?",
    confirmLabel = "Confirmer",
    variant = "danger", // "danger" | "warning" | "primary"
    onConfirm,
  } = config;

  const colors = {
    danger:  { bg: "#ef4444", hover: "#dc2626", icon: "⚠️", ring: "#fca5a5" },
    warning: { bg: "#f59e0b", hover: "#d97706", icon: "⚠️", ring: "#fcd34d" },
    primary: { bg: "#6366f1", hover: "#4f46e5", icon: "ℹ️", ring: "#a5b4fc" },
  };
  const c = colors[variant] || colors.danger;

  async function handleConfirm() {
    await onConfirm?.();
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: "absolute",
          inset: 0,
          background: "rgba(0,0,0,0.35)",
          backdropFilter: "blur(2px)",
        }}
      />

      {/* Panel */}
      <div
        style={{
          position: "relative",
          width: "100%",
          maxWidth: 400,
          background: "#fff",
          borderRadius: 16,
          padding: 28,
          boxShadow: "0 24px 64px rgba(0,0,0,0.18)",
          border: `1px solid ${c.ring}`,
        }}
      >
        {/* Icon + title */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              background: `${c.bg}18`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 22,
              flexShrink: 0,
            }}
          >
            {c.icon}
          </div>
          <div
            id="confirm-dialog-title"
            style={{ fontSize: 16, fontWeight: 700, color: "#111827" }}
          >
            {title}
          </div>
        </div>

        {/* Message */}
        <p style={{ fontSize: 13, color: "#6b7280", lineHeight: 1.6, margin: "0 0 24px" }}>
          {message}
        </p>

        {/* Actions */}
        <div style={{ display: "flex", gap: 10, justifyContent: "flex-end" }}>
          <button
            onClick={onClose}
            style={{
              padding: "9px 20px",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 600,
              background: "#f3f4f6",
              color: "#374151",
              border: "1px solid #e5e7eb",
              cursor: "pointer",
            }}
          >
            Annuler
          </button>
          <button
            onClick={handleConfirm}
            style={{
              padding: "9px 20px",
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              background: c.bg,
              color: "#fff",
              border: "none",
              cursor: "pointer",
            }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
