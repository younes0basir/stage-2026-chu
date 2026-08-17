import StaffChip from "./StaffChip";
import SidebarIcon from "../../components/layout/SidebarIcon";

export default function ChiefStaffView({ data, refetch }) {
  const staff = data.staff || [];
  const activeCount = staff.filter((s) => s.is_available).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <SidebarIcon name="groups" size={28} color="currentColor" />
          <h2 className="text-[20px] font-bold text-primary tracking-tight">Personnel Hospitalier</h2>
        </div>
        <button
          onClick={refetch}
          className="px-3 py-1.5 bg-surface-container-lowest border border-outline-variant text-on-surface font-semibold text-[12px] rounded-lg shadow-sm hover:bg-surface-container-low flex items-center gap-1.5 transition-colors"
        >
          <SidebarIcon name="refresh" size={14} color="currentColor" />
          Actualiser
        </button>
      </div>

      {/* Main card */}
      <div className="bg-surface-container-lowest rounded-xl p-6 border border-outline-variant shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-surface-container pb-4 flex-wrap gap-2">
          <div>
            <h3 className="text-[14px] font-bold text-primary">Membres du personnel en service</h3>
            <p className="text-[12px] text-on-surface-variant">Statut de disponibilité actuel par rôle.</p>
          </div>
          <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#166534]">
            {activeCount} / {staff.length} actifs
          </span>
        </div>

        {staff.length === 0 ? (
          <div className="text-center py-10 text-on-surface-variant">
            <SidebarIcon name="person_off" size={48} color="currentColor" style={{ opacity: 0.4, margin: "0 auto 8px" }} />
            <p className="text-[14px]">Aucun personnel disponible</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            {staff.map((m) => (
              <StaffChip key={m.id} m={m} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
