import ResourcesSection from "../../components/ResourcesSection";
import SidebarIcon from "../../components/layout/SidebarIcon";

export default function ChiefRoomsView({ data, refetch, addToast }) {
  const resources = data.resources || [];
  const roomDoctors = data.roomDoctors || [];

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <SidebarIcon name="bed" size={28} color="currentColor" />
        <h2 className="text-[20px] font-bold text-primary tracking-tight">Salles d&apos;urgence, espaces & lits</h2>
      </div>

      <ResourcesSection
        resources={resources}
        roomDoctors={roomDoctors}
        refetch={refetch}
        addToast={addToast}
      />
    </div>
  );
}
