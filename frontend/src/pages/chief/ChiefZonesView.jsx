import SatBar from "./SatBar";
import SidebarIcon from "../../components/layout/SidebarIcon";

export default function ChiefZonesView({ data }) {
  const saturation = data.saturation || {};
  const zones = saturation.zones || [];
  const overall = saturation.overall_saturation ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <SidebarIcon name="local_hospital" size={28} color="currentColor" />
        <h2 className="text-[20px] font-bold text-primary tracking-tight">Saturation des Zones d&apos;Urgence</h2>
      </div>

      {/* Main card */}
      <div className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-surface-container pb-4 flex-wrap gap-2">
          <div>
            <h3 className="text-[14px] font-bold text-primary">Statut global</h3>
            <p className="text-[12px] text-on-surface-variant">Taux d&apos;occupation des lits et box en temps réel.</p>
          </div>
          <span className={`text-[11px] font-bold px-3 py-1 rounded-full ${overall >= 80 ? "bg-error-container text-error" : "bg-[#dcfce7] text-[#166534]"}`}>
            {overall}% global
          </span>
        </div>

        {zones.length === 0 ? (
          <div className="text-center py-10 text-on-surface-variant">
            <SidebarIcon name="meeting_room" size={48} color="currentColor" style={{ opacity: 0.4, margin: "0 auto 8px" }} />
            <p className="text-[14px]">Aucune zone configurée</p>
          </div>
        ) : (
          <div className="space-y-4">
            {zones.map((z) => (
              <SatBar key={z.zone_id} zone={z} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
