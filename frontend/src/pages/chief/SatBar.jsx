/**
 * SatBar.jsx — Zone saturation progress bar (Material 3 / Tailwind)
 */
export default function SatBar({ zone }) {
  const pct = Math.min(zone.saturation_rate ?? 0, 100);
  const color = pct >= 90 ? "#ef4444" : pct >= 70 ? "#f97316" : pct >= 50 ? "#eab308" : "#10b981";
  const textColor = pct >= 90 ? "text-error" : pct >= 70 ? "text-[#f97316]" : pct >= 50 ? "text-[#eab308]" : "text-[#10b981]";

  return (
    <div className="mb-3 last:mb-0">
      <div className="flex justify-between text-[12px] mb-1.5">
        <span className="font-semibold text-on-surface-variant">{zone.zone_name}</span>
        <span className="text-on-surface-variant">
          {zone.current_patients}/{zone.capacity} ·{" "}
          <span className={`font-bold ${textColor}`}>{pct}%</span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-surface-container overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}
