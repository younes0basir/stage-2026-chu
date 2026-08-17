import { Card } from "../common";
import Toggle from "../common/Toggle";

export default function AvailabilityCard({ user, onToggle }) {
  const isOn = user?.is_available ?? true;
  return (
    <Card>
      <div style={{ display: "flex", alignItems: "center", justifySpaceBetween: "space-between" }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em", color: "#9ca3af", marginBottom: 4 }}>
            Mon statut
          </div>
          <div style={{ fontSize: 13, fontWeight: 700, color: isOn ? "#059669" : "#9ca3af" }}>
            {isOn ? "🟢 Disponible" : "🔴 Indisponible"}
          </div>
        </div>
        <Toggle isOn={isOn} onToggle={onToggle} userId={user?.id} />
      </div>
    </Card>
  );
}
