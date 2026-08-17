import { useState } from "react";
import SidebarIcon, { parseIconColor } from "../../components/layout/SidebarIcon";
import { queueApi, patientsApi, resourcesApi } from "../../services/api";
import { ZONE_NAMES, ZONE_BY_NAME } from "../../utils/dataNormalization";
import { Btn, Empty, ConfirmDialog } from "../../components/common";
import { getPriorityCodeValue } from "../../components/common/PBadge";

// Couleurs des badges priorité dans les cartes patient (aligné mockup)
const PRIORITY_CARD = {
  P1: { bg: "#dc2626", text: "#ffffff" },
  P2: { bg: "#ea580c", text: "#ffffff" },
  P3: { bg: "#fef3c7", text: "#b45309", border: "1px solid rgba(245,158,11,0.3)" },
  P4: { bg: "#eff6ff", text: "#1d4ed8", border: "1px solid rgba(59,130,246,0.3)" },
  P5: { bg: "#f0fdf4", text: "#15803d", border: "1px solid rgba(22,163,74,0.3)" },
};

const LANE_BORDER = {
  critical: "#ef4444",
  urgent: "#f59e0b",
  routine: "#16a34a",
};

function Kpi({ label, value, icon, iconClass, sub, pill }) {
  return (
    <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
      <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-100 transition-opacity">
        <SidebarIcon name={icon} size={40} color={parseIconColor(iconClass)} />
      </div>
      <h3 className="font-body-sm text-[12px] font-semibold text-on-surface-variant mb-1">{label}</h3>
      <p className="text-[28px] font-bold text-primary leading-none">{value ?? "—"}</p>
      <div className={`mt-2 flex items-center gap-1 text-[10px] font-semibold w-max px-2 py-0.5 rounded-full ${pill || "bg-surface-container text-on-surface-variant"}`}>
        {sub}
      </div>
    </div>
  );
}

function Donut({ percent, color, value, textColor }) {
  const pct = Math.max(0, Math.min(100, Math.round((percent || 0) * 100)));
  return (
    <div
      className="relative w-12 h-12 rounded-full flex items-center justify-center bg-surface-container shadow-inner shrink-0"
      style={{ background: `conic-gradient(${color} ${pct}%, #eceef0 0)` }}
    >
      <div className="w-8 h-8 bg-surface-container-lowest rounded-full flex items-center justify-center shadow-sm">
        <span className="font-bold text-[10px]" style={{ color: textColor || color }}>{value}</span>
      </div>
    </div>
  );
}

function PatientCard({ item, busy, onCall, onAssign, assignChoice, setAssignChoice, assignBusy, availableResources }) {
  const code = getPriorityCodeValue(item?.triage_priority);
  const pc = PRIORITY_CARD[code] || PRIORITY_CARD.P3;
  const waitMin =
    item?.arrival_time
      ? Math.max(0, Math.floor((Date.now() - new Date(item.arrival_time).getTime()) / 60000))
      : typeof item?.estimated_minutes === "number"
        ? item.estimated_minutes
        : 0;
  const slaTarget = { P1: 0, P2: 15, P3: 60, P4: 120, P5: 240 }[code] ?? 240;
  const isSlaBreach = waitMin > slaTarget;

  return (
    <div
      className={`bg-white rounded-lg p-2 shadow-sm border border-outline-variant relative overflow-hidden group ${isSlaBreach && code !== "P1" ? "pulse-border" : ""}`}
    >
      <div className="absolute left-0 top-0 bottom-0 w-1" style={{ background: { P1: "#dc2626", P2: "#ea580c", P3: "#f59e0b", P4: "#3b82f6", P5: "#16a34a" }[code] || "#3b82f6" }} />
      <div className="flex justify-between items-start mb-1 pl-2">
        <div className="min-w-0">
          <h4 className="text-[14px] font-bold text-primary leading-tight truncate">
            #{item.unique_code || item.visit_id || "—"}
          </h4>
          <p className="text-[12px] text-on-surface-variant truncate w-36">
            {item.chief_complaint || "Motif non renseigné"}
          </p>
        </div>
        <span
          className="font-black rounded text-[10px] tracking-wider px-1.5 py-0.5 shrink-0"
          style={{ background: pc.bg, color: pc.text, ...(pc.border ? { border: pc.border } : {}) }}
        >
          {code}
        </span>
      </div>

      <div className="pl-2 flex gap-1 mb-2">
        <SidebarIcon name="fact_check" size={14} color={item.triage_priority ? "#16a34a" : "#d1d5db"} />
        <SidebarIcon name="monitor_heart" size={14} color="#d1d5db" />
        <SidebarIcon name="science" size={14} color="#d1d5db" />
      </div>

      <div className="flex justify-between items-end mt-1 pl-2 gap-2">
        <div
          className="flex items-center gap-1 text-[11px] font-bold px-1.5 py-0.5 rounded"
          style={{
            color: isSlaBreach ? "#b91c1c" : "#45464d",
            background: isSlaBreach ? "#fef2f2" : "#eceef0",
          }}
        >
          <SidebarIcon name={isSlaBreach ? "warning" : "timer"} size={12} color="currentColor" />
          {waitMin} min{isSlaBreach && code !== "P1" ? " · SLA" : ""}
        </div>
        <div className="flex items-center gap-1">
          {onAssign && (
            <>
              <select
                value={assignChoice?.[item.visit_id] || ""}
                onChange={(e) => setAssignChoice?.((prev) => ({ ...prev, [item.visit_id]: e.target.value }))}
                onClick={(e) => e.stopPropagation()}
                style={{ fontSize: 9, padding: "3px 4px", borderRadius: 5, border: "1px solid #d1d5db", background: "#fff", maxWidth: 90, cursor: "pointer" }}
                title="Affecter à une ressource"
              >
                <option value="">Lit/salle...</option>
                {availableResources
                  .filter((r) => !item.zone_name || !r.zone_name || r.zone_name === item.zone_name)
                  .slice(0, 12)
                  .map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
              </select>
              <button
                onClick={() => onAssign(item)}
                disabled={assignBusy === item.visit_id}
                title="Affecter"
                className="rounded p-1 hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-50"
              >
                <SidebarIcon name="bed" size={16} color="currentColor" />
              </button>
            </>
          )}
          <button
            onClick={() => onCall(item)}
            disabled={busy === (item.visit_id || item.id)}
            className={`px-3 py-1 rounded font-bold text-[11px] shadow-sm active:shadow-none transition-colors disabled:opacity-60 ${code === "P1"
                ? "bg-error text-white hover:bg-error/90"
                : "bg-surface-container-highest text-primary hover:bg-surface-variant"
              }`}
          >
            {busy === (item.visit_id || item.id) ? "…" : "Appeler"}
          </button>
        </div>
      </div>
    </div>
  );
}

function QueueLane({ title, items, color, busy, onCall, onAssign, assignChoice, setAssignChoice, assignBusy, availableResources }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between border-b-2 pb-1" style={{ borderColor: `${color}55` }}>
        <span className="text-[11px] font-bold" style={{ color }}>{title}</span>
        <span className="w-5 h-5 rounded-full text-white flex items-center justify-center text-[10px] font-bold" style={{ background: color }}>
          {items.length}
        </span>
      </div>
      {items.length === 0 ? (
        <div className="text-[11px] text-on-surface-variant bg-surface-container-low rounded-lg p-3 text-center">
          Aucun patient
        </div>
      ) : (
        items.map((item) => (
          <PatientCard
            key={item.visit_id || item.id}
            item={item}
            busy={busy}
            onCall={onCall}
            onAssign={onAssign}
            assignChoice={assignChoice}
            setAssignChoice={setAssignChoice}
            assignBusy={assignBusy}
            availableResources={availableResources}
          />
        ))
      )}
    </div>
  );
}

export default function ReceptionistDashboard({ data, refetch, addToast, setActiveTab }) {
  const [busy, setBusy] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterZone, setFilterZone] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [emergencyMode, setEmergencyMode] = useState(false);
  const [phoneSearch, setPhoneSearch] = useState("");
  const [showQuickCall, setShowQuickCall] = useState(false);
  const [assignChoice, setAssignChoice] = useState({});
  const [assignBusy, setAssignBusy] = useState(null);
  const [releaseBusy, setReleaseBusy] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);

  const queue = data.queue || [];
  const resources = data.resources || [];

  const getPriorityCode = (item) => getPriorityCodeValue(item?.triage_priority);

  const normalizeResourceType = (t) => String(t || "").toLowerCase();
  const isRoom = (r) => /(room|salle|box)/i.test(normalizeResourceType(r.type) + " " + String(r.name || ""));
  const isEmergencySpace = (r) =>
    /(urgence|dechoc|déchoc|resus|réanimation|emergency)/i.test(
      `${r.zone_name || ""} ${r.name || ""} ${r.type || ""}`,
    );

  const rooms = resources.filter(isRoom);
  const emergencySpaces = resources.filter(isEmergencySpace);

  const occupiedRooms = rooms.filter((r) => r.status !== "available").length;
  const occupiedEmergency = emergencySpaces.filter((r) => r.status !== "available").length;

  // Filters
  const filteredQueue = queue.filter((item) => {
    const name = `${item.first_name} ${item.last_name}`.toLowerCase();
    const query = searchTerm.toLowerCase();
    const matchesSearch =
      name.includes(query) ||
      (item.chief_complaint && item.chief_complaint.toLowerCase().includes(query)) ||
      (item.unique_code && item.unique_code.toLowerCase().includes(query));
    const matchesZone = filterZone ? item.zone_name === filterZone : true;
    const matchesPriority = filterPriority ? getPriorityCode(item) === filterPriority : true;
    return matchesSearch && matchesZone && matchesPriority;
  });

  const criticalPatients = filteredQueue.filter((i) => { const p = getPriorityCode(i); return p === "P1" || p === "P2"; });
  const urgentPatients = filteredQueue.filter((i) => getPriorityCode(i) === "P3");
  const routinePatients = filteredQueue.filter((i) => { const p = getPriorityCode(i); return p === "P4" || p === "P5"; });

  const getWaitMinutes = (item) =>
    item?.arrival_time
      ? Math.max(0, Math.floor((Date.now() - new Date(item.arrival_time).getTime()) / 60000))
      : typeof item?.estimated_minutes === "number"
        ? item.estimated_minutes
        : 0;
  const slaBreachCount = filteredQueue.filter((item) => {
    const p = getPriorityCode(item);
    const target = { P1: 0, P2: 15, P3: 60, P4: 120, P5: 240 }[p] ?? 240;
    return getWaitMinutes(item) > target;
  }).length;

  const avgWait = filteredQueue.length
    ? Math.round(filteredQueue.reduce((acc, i) => acc + getWaitMinutes(i), 0) / filteredQueue.length)
    : 0;

  const availableResources = resources.filter((r) => r.status === "available");

  async function callPatient(item) {
    setBusy(item.visit_id || item.id);
    try {
      const res = await queueApi.callSpecific(item.visit_id || item.id);
      const routing = res?.data?.routing;
      if (routing?.auto_routed) {
        addToast(`${item.first_name} ${item.last_name} orienté(e) vers Dr ${routing.doctor_name} · ${routing.resource_name}`);
      } else {
        addToast(`${item.first_name} ${item.last_name} appelé(e)${routing?.reason ? ` · ${routing.reason}` : ""}`);
      }
      await refetch();
    } catch (e) {
      addToast(e.message || "Erreur", "error");
    } finally {
      setBusy(null);
    }
  }

  async function assignResourceToVisit(item) {
    const visitId = item.visit_id || item.id;
    const selected = assignChoice[visitId];
    if (!selected) {
      addToast("Choisissez d'abord un lit/salle", "error");
      return;
    }
    setAssignBusy(visitId);
    try {
      await resourcesApi.assign(visitId, parseInt(selected));
      addToast(`Ressource affectée à ${item.first_name} ${item.last_name}`);
      setAssignChoice((prev) => ({ ...prev, [visitId]: "" }));
      await refetch();
    } catch (e) {
      addToast(e.message || "Erreur d'affectation", "error");
    } finally {
      setAssignBusy(null);
    }
  }

  async function releaseResource(resourceId) {
    setConfirmDialog({
      title: "Libérer la ressource",
      message: "Confirmer la libération de cette ressource ? Elle redevendra disponible pour d'autres patients.",
      confirmLabel: "Libérer",
      variant: "warning",
      onConfirm: async () => {
        setReleaseBusy(resourceId);
        try {
          await resourcesApi.release(resourceId);
          addToast("Ressource libérée");
          await refetch();
        } catch (e) {
          addToast(e.message || "Erreur de libération", "error");
        } finally {
          setReleaseBusy(null);
        }
      },
    });
  }

  const handlePhoneSearch = async () => {
    if (!phoneSearch.trim()) return;
    try {
      const result = await patientsApi.search(phoneSearch);
      if (result.data && result.data.length > 0) {
        addToast(`${result.data.length} patient(s) trouvé(s) pour ${phoneSearch}`);
      } else {
        addToast("Aucun patient trouvé pour ce numéro", "error");
      }
    } catch {
      addToast("Erreur lors de la recherche", "error");
    }
  };

  const handleEmergencyRegistration = () => {
    setEmergencyMode(true);
    setActiveTab(1);
    addToast("Mode urgence activé - Enregistrement prioritaire");
  };

  const renderLane = (title, items, color, showAssign) => (
    <QueueLane
      title={title}
      items={items}
      color={color}
      busy={busy}
      onCall={callPatient}
      onAssign={showAssign ? assignResourceToVisit : null}
      assignChoice={assignChoice}
      setAssignChoice={setAssignChoice}
      assignBusy={assignBusy}
      availableResources={availableResources}
    />
  );

  return (
    <div className="max-w-[1440px] mx-auto space-y-4">
      {/* ── Welcome & Summary ─────────────────────────────────────────────── */}
      <section className="flex flex-col lg:flex-row gap-6 justify-between items-start lg:items-end mb-6">
        <div>
          <div className="flex items-center gap-4 mb-1">
            <h2 className="text-[36px] font-bold text-primary tracking-tight leading-none">Vue Opérationnelle</h2>
            <div className="flex flex-col gap-1 items-start bg-surface-container-low px-2 py-1 rounded border border-outline-variant">
              <span className="text-[10px] text-on-surface-variant font-semibold uppercase tracking-wider">Flux global (4h)</span>
              <svg className="w-24 h-6 text-secondary" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 100 30" xmlns="http://www.w3.org/2000/svg">
                <path d="M0 25 Q 10 15, 20 20 T 40 10 T 60 15 T 80 5 T 100 15" strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <p className="text-[14px] text-on-surface-variant">État actuel de la file d'attente et occupation des zones.</p>
        </div>
        <div className="flex gap-2">
          <button
            className="px-2 py-1 bg-surface-container-lowest border border-outline-variant text-on-surface font-semibold text-[12px] rounded shadow-sm hover:bg-surface-container-low transition-colors flex items-center gap-1"
            onClick={() => {
              setSearchTerm("");
              setFilterZone("");
              setFilterPriority("");
            }}
          >
            <SidebarIcon name="filter_list" size={14} color="currentColor" />
            Filtrer
          </button>
          <button
            className="px-2 py-1 bg-primary text-on-primary font-semibold text-[12px] rounded shadow-sm hover:opacity-90 transition-opacity flex items-center gap-1"
            onClick={refetch}
          >
            <SidebarIcon name="refresh" size={14} color="currentColor" />
            Actualiser
          </button>
        </div>
      </section>

      {/* ── Emergency mode banner ─────────────────────────────────────────── */}
      {emergencyMode && (
        <div className="bg-error-container border-2 border-error text-error rounded-lg p-2 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <SidebarIcon name="warning" size={24} color="#ef4444" />
            <div>
              <div className="font-bold text-[13px]">MODE URGENCE ACTIVÉ</div>
              <div className="text-[11px]">Priorité absolue aux nouveaux patients</div>
            </div>
          </div>
          <Btn variant="danger" size="sm" onClick={() => setEmergencyMode(false)}>Désactiver</Btn>
        </div>
      )}

      {/* ── KPI cards ─────────────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi
          label="Patients en file"
          value={filteredQueue.length}
          icon="groups"
          iconClass="text-secondary"
          sub={
            <>
              <SidebarIcon name="schedule" size={12} color="currentColor" />
              Moy. {avgWait} min
            </>
          }
        />
        <Kpi
          label="Critiques (P1-P2)"
          value={criticalPatients.length}
          icon="emergency"
          iconClass="text-error"
          pill="text-error font-semibold bg-error-container"
          sub={
            <>
              <SidebarIcon name="priority_high" size={12} color="currentColor" />
              Action immédiate
            </>
          }
        />
        <Kpi
          label="Urgents (P3)"
          value={urgentPatients.length}
          icon="warning"
          iconClass="text-[#f59e0b]"
          pill="text-[#b45309] font-semibold bg-[#fef3c7]"
          sub={
            <>
              <SidebarIcon name="timer" size={12} color="currentColor" />
              &lt; 30 min cible
            </>
          }
        />
        <Kpi
          label="SLA Dépassé"
          value={slaBreachCount}
          icon="alarm_off"
          iconClass="text-error"
          pill="text-error font-semibold bg-error-container"
          sub={
            <>
              <SidebarIcon name="trending_up" size={12} color="currentColor" />
              à traiter en priorité
            </>
          }
        />
      </section>

      {/* ── Queue lanes + Resource panel ──────────────────────────────────── */}
      <section className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Operational queue */}
        <div className="lg:col-span-3 bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm flex flex-col overflow-hidden">
          <div className="p-2 border-b border-surface-container px-4 flex justify-between items-center bg-surface-container-low">
            <h3 className="text-[18px] font-bold text-primary">File d'attente Active</h3>
            <div className="flex gap-1">
              <span className="px-2 py-0.5 rounded bg-error-container text-error font-bold text-[10px] border border-error/20 tracking-wide">Critique ({criticalPatients.length})</span>
              <span className="px-2 py-0.5 rounded bg-[#fef3c7] text-[#b45309] font-bold text-[10px] border border-[#f59e0b]/20 tracking-wide">Urgent ({urgentPatients.length})</span>
              <span className="px-2 py-0.5 rounded bg-[#dcfce7] text-[#16a34a] font-bold text-[10px] border border-[#16a34a]/20 tracking-wide">Routinier ({routinePatients.length})</span>
            </div>
          </div>

          <div className="p-4 flex-1 overflow-x-auto bg-surface/50">
            {/* Critical banner */}
            {criticalPatients.length > 0 && (
              <div className="mb-4 bg-error-container border-2 border-error text-error rounded-lg p-2 flex items-center justify-between shadow-sm pulse-border">
                <div className="flex items-center gap-2">
                  <SidebarIcon name="warning" size={24} color="#ef4444" />
                  <div>
                    <h4 className="font-bold text-[14px]">ACTION IMMÉDIATE REQUISE</h4>
                    <p className="text-[12px]">
                      {criticalPatients.length} patient(s) P1/P2 en attente
                      {slaBreachCount > 0 ? ` · ${slaBreachCount} dépassent le SLA` : ""}.
                    </p>
                  </div>
                </div>
                <Btn
                  variant="danger"
                  size="sm"
                  onClick={() => callPatient(criticalPatients[0])}
                  loading={busy === (criticalPatients[0]?.visit_id || criticalPatients[0]?.id)}
                >
                  APPELER LE PROCHAIN
                </Btn>
              </div>
            )}

            {/* Filters */}
            <div className="flex flex-wrap gap-2 mb-4">
              <input
                type="text"
                placeholder="Rechercher (nom, code, motif)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ flex: "1 1 200px", padding: "6px 10px", borderRadius: 8, border: "1px solid #d1d5db", fontSize: 12, outline: "none", background: "#fff" }}
              />
              <select value={filterZone} onChange={(e) => setFilterZone(e.target.value)} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #d1d5db", fontSize: 12, background: "#fff", outline: "none" }}>
                <option value="">Toutes zones</option>
                {ZONE_NAMES.map((z) => (
                  <option key={z} value={z}>{z}</option>
                ))}
              </select>
              <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)} style={{ padding: "6px 10px", borderRadius: 8, border: "1px solid #d1d5db", fontSize: 12, background: "#fff", outline: "none" }}>
                <option value="">Toutes priorités</option>
                {["P1", "P2", "P3", "P4", "P5"].map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </div>

            {filteredQueue.length === 0 ? (
              <Empty icon="📭" msg={queue.length === 0 ? "File d'attente vide" : "Aucun patient ne correspond aux critères"} />
            ) : (
              <div className="min-w-[700px] grid grid-cols-3 gap-2">
                {renderLane("Critiques (P1-P2)", criticalPatients, LANE_BORDER.critical, true)}
                {renderLane("Urgents (P3)", urgentPatients, LANE_BORDER.urgent, true)}
                {renderLane("Routiniers (P4-P5)", routinePatients, LANE_BORDER.routine, true)}
              </div>
            )}
          </div>
        </div>

        {/* Resource monitoring */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm flex flex-col">
          <div className="p-2 border-b border-surface-container px-4 bg-surface-container-low">
            <h3 className="text-[16px] font-bold text-primary">Occupation zones</h3>
          </div>
          <div className="p-4 flex flex-col gap-4 flex-1">
            <div className="flex items-center justify-between border-b border-outline-variant/50 pb-2">
              <div>
                <p className="text-[13px] font-bold text-primary">Lits Réa (Déchoq.)</p>
                <p className="text-[10px] text-on-surface-variant mt-1">
                  {emergencySpaces.length - occupiedEmergency === 0 && emergencySpaces.length > 0 ? "0 disponibles (Plein)" : `${emergencySpaces.length - occupiedEmergency} disponibles`}
                </p>
              </div>
              <Donut
                percent={emergencySpaces.length ? occupiedEmergency / emergencySpaces.length : 0}
                color="#ef4444"
                value={emergencySpaces.length ? `${occupiedEmergency}/${emergencySpaces.length}` : "0/0"}
                textColor="#ef4444"
              />
            </div>

            <div className="flex items-center justify-between border-b border-outline-variant/50 pb-2">
              <div>
                <p className="text-[13px] font-bold text-primary">Box Consultation</p>
                <p className="text-[10px] text-on-surface-variant mt-1">{rooms.length - occupiedRooms} disponibles</p>
              </div>
              <Donut
                percent={rooms.length ? occupiedRooms / rooms.length : 0}
                color="#f59e0b"
                value={rooms.length ? `${occupiedRooms}/${rooms.length}` : "0/0"}
                textColor="#f59e0b"
              />
            </div>

            <div className="flex items-center justify-between pb-2">
              <div>
                <p className="text-[13px] font-bold text-primary">Salle d'attente</p>
                <p className="text-[10px] text-on-surface-variant mt-1">
                  {filteredQueue.length === 0 ? "Vide" : filteredQueue.length >= 20 ? "Saturée" : filteredQueue.length >= 10 ? "Modérée" : "Normale"}
                </p>
              </div>
              <Donut
                percent={Math.min(1, filteredQueue.length / 32)}
                color="#0058be"
                value={filteredQueue.length}
                textColor="#0058be"
              />
            </div>

            {/* Zone load bars */}
            <div className="flex flex-col gap-2">
              {ZONE_NAMES.slice(0, 4).map((zoneName) => {
                const zone = ZONE_BY_NAME[zoneName];
                const current = filteredQueue.filter((i) => i.zone_name === zoneName).length;
                const capacity = zone?.capacity || 1;
                const percent = Math.min(100, Math.round((current / capacity) * 100));
                const color = percent >= 90 ? "#ef4444" : percent >= 70 ? "#f97316" : percent >= 50 ? "#eab308" : "#10b981";
                return (
                  <div key={zoneName}>
                    <div className="flex justify-between text-[10px] mb-0.5">
                      <span className="font-semibold text-on-surface-variant">{zoneName}</span>
                      <span className="font-bold" style={{ color }}>{percent}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${percent}%`, background: color }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-auto pt-2">
              <button
                className="w-full py-1.5 bg-surface-container hover:bg-surface-variant text-primary font-bold text-[11px] rounded transition-colors flex items-center justify-center gap-1 shadow-sm border border-outline-variant"
                onClick={() => setActiveTab(2)}
              >
                <SidebarIcon name="visibility" size={14} color="currentColor" />
                Détails complets
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ── Quick actions ─────────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        <div className="lg:col-span-3 bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-4">
          <h3 className="text-[16px] font-bold text-primary mb-3 flex items-center gap-2">
            <SidebarIcon name="bolt" size={18} color="currentColor" />
            Actions Rapides
          </h3>
          <div className="flex flex-wrap gap-2">
            <Btn variant="danger" size="md" color="#ef4444" onClick={handleEmergencyRegistration}>
              <SidebarIcon name="emergency" size={16} color="currentColor" /> Urgence
            </Btn>
            <Btn variant="primary" size="md" color="#131b2e" onClick={() => setActiveTab(1)}>
              <SidebarIcon name="person_add" size={16} color="currentColor" /> Nouveau patient
            </Btn>
            <Btn variant="success" size="md" color="#10b981" onClick={() => setActiveTab(2)}>
              <SidebarIcon name="queue" size={16} color="currentColor" /> File complète
            </Btn>
            <Btn variant="warning" size="md" color="#f59e0b" onClick={refetch}>
              <SidebarIcon name="refresh" size={16} color="currentColor" /> Actualiser
            </Btn>
            <Btn variant="ghost" size="md" onClick={() => setShowQuickCall(!showQuickCall)}>
              <SidebarIcon name="call" size={16} color="currentColor" /> Appel patient
            </Btn>
          </div>

          {showQuickCall && (
            <div className="mt-4 p-3 bg-[#f0fdf4] rounded-lg border border-[#bbf7d0]">
              <div className="text-[12px] font-semibold text-[#166534] mb-2 flex items-center gap-1">
                <SidebarIcon name="call" size={14} color="currentColor" />
                Recherche patient par téléphone (cas d'appel entrant)
              </div>
              <div className="flex gap-2">
                <input
                  type="tel"
                  placeholder="Numéro de téléphone..."
                  value={phoneSearch}
                  onChange={(e) => setPhoneSearch(e.target.value)}
                  style={{ flex: 1, padding: "8px 12px", borderRadius: 6, border: "1px solid #d1d5db", fontSize: 13, outline: "none" }}
                />
                <Btn variant="success" size="sm" onClick={handlePhoneSearch}>
                  <SidebarIcon name="search" size={14} color="currentColor" /> Rechercher
                </Btn>
              </div>
            </div>
          )}
        </div>

        {/* Release quick list */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-4">
          <h3 className="text-[16px] font-bold text-primary mb-3 flex items-center gap-2">
            <SidebarIcon name="meeting_room" size={18} color="currentColor" />
            Libérer une ressource
          </h3>
          {resources.filter((r) => r.status === "occupied").length === 0 ? (
            <p className="text-[11px] text-on-surface-variant">Aucune ressource occupée.</p>
          ) : (
            <div className="flex flex-col gap-1.5 max-h-56 overflow-auto">
              {resources
                .filter((r) => r.status === "occupied")
                .slice(0, 12)
                .map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-2 rounded-lg border border-outline-variant bg-surface-container-low px-2 py-1">
                    <div className="min-w-0">
                      <div className="text-[11px] font-semibold text-primary truncate">{r.name}</div>
                      <div className="text-[10px] text-on-surface-variant truncate">{r.zone_name || "—"} · {r.type || "—"}</div>
                    </div>
                    <button
                      onClick={() => releaseResource(r.id)}
                      disabled={releaseBusy === r.id}
                      className="text-[11px] font-bold px-2 py-1 rounded bg-error-container text-error hover:bg-error/10 transition-colors disabled:opacity-60"
                    >
                      {releaseBusy === r.id ? "…" : "Libérer"}
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog config={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
}
