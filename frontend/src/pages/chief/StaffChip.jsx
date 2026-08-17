/**
 * StaffChip.jsx — Staff availability pill (Material 3 / Tailwind)
 */
export default function StaffChip({ m }) {
  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12px] font-medium border transition-colors ${m.is_available ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#166534]" : "bg-surface-container border-outline-variant text-on-surface-variant"}`}>
      <span className={`w-2 h-2 rounded-full shrink-0 ${m.is_available ? "bg-[#22c55e]" : "bg-outline"}`} />
      {m.first_name} {m.last_name}
      {m.roles?.length > 0 && (
        <span className="text-on-surface-variant font-normal opacity-70">({m.roles[0]})</span>
      )}
    </div>
  );
}
