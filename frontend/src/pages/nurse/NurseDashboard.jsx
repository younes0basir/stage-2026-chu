/**
 * NurseDashboard.jsx — Smart Nurse Workspace
 * PICU – CHU Hassan II, Fès
 * Redesigned to match Material 3 / Tailwind design system (ReceptionistDashboard parity)
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { queueApi, triageApi, staffApi, resourcesApi, visitsApi, patientsApi } from "../../services/api";
import NurseRoomsPanel from "../../components/NurseRoomsPanel";
import { ConfirmDialog } from "../../components/common";

// ─── Priority metadata ────────────────────────────────────────────────────────
const PRIORITY_META = {
  P1: { label: "Critique",   icon: "emergency",      sla: 0,   textColor: "#b91c1c", bg: "#fef2f2", border: "#fca5a5", dot: "#ef4444", accent: "#ef4444", rank: 1 },
  P2: { label: "Urgent",     icon: "priority_high",  sla: 15,  textColor: "#c2410c", bg: "#fff7ed", border: "#fdba74", dot: "#f97316", accent: "#f97316", rank: 2 },
  P3: { label: "Modéré",     icon: "warning",        sla: 60,  textColor: "#854d0e", bg: "#fefce8", border: "#fde047", dot: "#eab308", accent: "#eab308", rank: 3 },
  P4: { label: "Faible",     icon: "info",           sla: 120, textColor: "#1d4ed8", bg: "#eff6ff", border: "#93c5fd", dot: "#3b82f6", accent: "#3b82f6", rank: 4 },
  P5: { label: "Non-urgent", icon: "check_circle",   sla: 240, textColor: "#166534", bg: "#f0fdf4", border: "#86efac", dot: "#22c55e", accent: "#22c55e", rank: 5 },
};

const ALL_PRIORITIES = ["P1", "P2", "P3", "P4", "P5"];

// ─── Helpers ──────────────────────────────────────────────────────────────────
function normalizePriority(raw) {
  if (!raw) return "P3";
  if (typeof raw === "string") return raw.toUpperCase().trim();
  if (raw?.code) return raw.code.toUpperCase();
  return "P3";
}

function formatMin(minutes) {
  const n = Number(minutes);
  if (!n || Number.isNaN(n) || n < 0) return "—";
  if (n < 60) return `${Math.round(n)} min`;
  const h = Math.floor(n / 60), m = Math.round(n % 60);
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

function getWaitMin(patient, nowMs) {
  if (patient?.arrival_time) return Math.max(0, Math.floor((nowMs - new Date(patient.arrival_time).getTime()) / 60000));
  if (typeof patient?.estimated_minutes === "number") return Math.max(0, patient.estimated_minutes);
  return 0;
}

function getSlaRemaining(patient, nowMs) {
  const code = normalizePriority(patient?.triage_priority);
  const meta = PRIORITY_META[code] || PRIORITY_META.P3;
  if (meta.sla === 0) return -Infinity;
  return meta.sla - getWaitMin(patient, nowMs);
}

// ─── Shared icon helper ───────────────────────────────────────────────────────
const icon = (name, cls = "text-[18px]") => (
  <span className={`material-symbols-outlined ${cls}`}>{name}</span>
);

// ─── KPI card (matches ReceptionistDashboard Kpi) ────────────────────────────
function Kpi({ label, value, iconName, iconClass = "", sub, pill }) {
  return (
    <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
      <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-100 transition-opacity">
        <span className={`material-symbols-outlined text-[40px] ${iconClass}`}>{iconName}</span>
      </div>
      <h3 className="text-[12px] font-semibold text-on-surface-variant mb-1">{label}</h3>
      <p className="text-[28px] font-bold text-primary leading-none">{value ?? "—"}</p>
      <div className={`mt-2 flex items-center gap-1 text-[10px] font-semibold w-max px-2 py-0.5 rounded-full ${pill || "bg-surface-container text-on-surface-variant"}`}>
        {sub}
      </div>
    </div>
  );
}

// ─── Priority badge (pill) ───────────────────────────────────────────────────
function PBadge({ code }) {
  const m = PRIORITY_META[code] || PRIORITY_META.P3;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border"
      style={{ background: m.bg, color: m.textColor, borderColor: m.border }}>
      <span className="material-symbols-outlined text-[12px]">{m.icon}</span>
      {code} — {m.label}
    </span>
  );
}

// ─── Triage source badge ─────────────────────────────────────────────────────
function TriageBadge({ source, confidence }) {
  const src = (source || "none").toLowerCase();
  if (src === "nurse") return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe]">
      {icon("stethoscope","text-[11px]")} Infirmier
    </span>
  );
  if (src === "ai") {
    const conf = confidence != null ? Math.round(Number(confidence) * 100) : null;
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f5f3ff] text-[#6d28d9] border border-[#ddd6fe]">
        {icon("smart_toy","text-[11px]")} IA{conf != null ? ` ${conf}%` : ""}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container text-on-surface-variant border border-outline-variant">
      {icon("hourglass_empty","text-[11px]")} Non trié
    </span>
  );
}

// ─── SLA chip ────────────────────────────────────────────────────────────────
function SlaChip({ remaining }) {
  if (remaining === -Infinity || remaining <= 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-error-container text-error border border-error/30 animate-pulse">
        {icon("alarm_off","text-[11px]")} SLA dépassé{remaining > -Infinity ? ` (+${formatMin(-remaining)})` : ""}
      </span>
    );
  }
  const soon = remaining < 15;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${soon ? "bg-[#fff7ed] text-[#c2410c] border-[#fdba74]" : "bg-[#f0fdf4] text-[#166534] border-[#86efac]"}`}>
      {icon("timer","text-[11px]")} SLA: {formatMin(remaining)} restant
    </span>
  );
}

// ─── Inline triage override panel ───────────────────────────────────────────
function TriagePanel({ patient, onSave, onCancel, busy }) {
  const [priority, setPriority] = useState(normalizePriority(patient?.triage_priority));
  const [notes, setNotes] = useState("");

  return (
    <div className="mt-3 p-3 rounded-xl bg-surface-container-low border border-[#c7d2fe] flex flex-col gap-3">
      <div className="text-[12px] font-bold text-[#3730a3] flex items-center gap-1">
        {icon("edit","text-[14px]")} Modifier le triage — {patient.first_name} {patient.last_name}
      </div>
      <div className="flex gap-2 flex-wrap">
        {ALL_PRIORITIES.map((p) => {
          const m = PRIORITY_META[p];
          const active = priority === p;
          return (
            <button key={p} onClick={() => setPriority(p)}
              className="px-3 py-1 rounded-full text-[12px] font-semibold transition-all"
              style={{ background: active ? m.accent : "#f3f4f6", color: active ? "#fff" : "#374151", border: active ? `2px solid ${m.accent}` : "2px solid transparent" }}>
              {p}
            </button>
          );
        })}
      </div>
      <textarea placeholder="Observations cliniques (optionnel)..." value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
        className="w-full px-3 py-2 rounded-lg border border-outline-variant text-[12px] outline-none resize-y bg-surface-container-lowest" />
      <div className="flex gap-2 justify-end">
        <button onClick={onCancel} className="px-3 py-1.5 rounded-lg text-[12px] font-semibold bg-surface-container text-on-surface-variant hover:bg-surface-variant transition-colors">
          Annuler
        </button>
        <button onClick={() => onSave({ visitId: patient.visit_id || patient.id, priority, notes, zoneId: patient.zone_id ?? "" })}
          disabled={busy} className="px-4 py-1.5 rounded-lg text-[12px] font-bold bg-secondary text-on-secondary disabled:opacity-50 transition-opacity">
          {busy ? "Enregistrement…" : "Valider triage"}
        </button>
      </div>
    </div>
  );
}

// ─── Patient queue card ───────────────────────────────────────────────────────
function QueuePatientCard({
  patient, position, isRecommended, isSelected, onMoveUp, onMoveDown,
  canMoveUp, canMoveDown, onOpenTriage, onValidate, isTriageOpen,
  onSaveTriage, onCancelTriage, triageBusy, validateBusy, nowMs,
  onClick, availableResources, assignChoice, onAssignChange, onAssignResource,
  assignBusy, onDischarge, dischargeBusy,
}) {
  const vid = patient.visit_id ?? patient.id;
  const code = normalizePriority(patient.triage_priority);
  const meta = PRIORITY_META[code] || PRIORITY_META.P3;
  const waitMin = getWaitMin(patient, nowMs);
  const slaRemaining = getSlaRemaining(patient, nowMs);
  const breached = slaRemaining <= 0;

  return (
    <div onClick={() => onClick?.(vid)}
      className={`rounded-xl border-2 p-3 cursor-pointer transition-all ${isSelected ? "border-secondary outline outline-2 outline-secondary/30" : breached ? "border-[#fca5a5] bg-[#fff5f5]" : isRecommended ? "border-[#a5b4fc] bg-[#f0f4ff]" : "border-outline-variant bg-surface-container-lowest"}`}>

      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          {/* Rank + move controls */}
          <div className="flex flex-col items-center gap-1 shrink-0">
            <div className="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black text-white"
              style={{ background: meta.accent }}>{position}</div>
            <button onClick={(e) => { e.stopPropagation(); onMoveUp(); }} disabled={!canMoveUp}
              className="w-5 h-4 rounded text-[9px] font-bold disabled:opacity-30 bg-surface-container-high text-secondary hover:bg-surface-variant transition-colors">▲</button>
            <button onClick={(e) => { e.stopPropagation(); onMoveDown(); }} disabled={!canMoveDown}
              className="w-5 h-4 rounded text-[9px] font-bold disabled:opacity-30 bg-surface-container-high text-secondary hover:bg-surface-variant transition-colors">▼</button>
          </div>
          {/* Avatar */}
          <div className="w-10 h-10 rounded-full flex items-center justify-center text-[14px] font-bold text-white shrink-0"
            style={{ background: meta.accent }}>
            {(patient.first_name?.[0] || "?").toUpperCase()}{(patient.last_name?.[0] || "").toUpperCase()}
          </div>
          {/* Name */}
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[14px] font-bold text-primary">{patient.first_name} {patient.last_name}</span>
              {patient.unique_code && <span className="text-[10px] text-on-surface-variant">#{patient.unique_code}</span>}
              {isRecommended && <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e0e7ff] text-[#3730a3] border border-[#c7d2fe]">{icon("star","text-[10px]")} Recommandé</span>}
            </div>
            <p className="text-[12px] text-on-surface-variant mt-0.5 truncate">{patient.chief_complaint || "Motif non renseigné"}</p>
          </div>
        </div>
        {/* Badges */}
        <div className="flex flex-col items-end gap-1.5 pointer-events-none">
          <PBadge code={code} />
          <TriageBadge source={patient.triage_source} confidence={patient.ai_confidence} />
        </div>
      </div>

      {/* Info row */}
      <div className="flex flex-wrap gap-1.5 mt-2 items-center">
        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold ${breached ? "bg-error-container text-error" : "bg-surface-container text-on-surface-variant"}`}>
          {icon(breached ? "warning" : "timer","text-[11px]")} {waitMin} min{breached ? " · SLA" : ""}
        </span>
        <SlaChip remaining={slaRemaining} />
        {patient.zone_name && <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container text-on-surface-variant text-[11px] font-semibold border border-outline-variant">{icon("location_on","text-[11px]")} {patient.zone_name}</span>}
      </div>

      {/* Action row */}
      <div className="flex flex-wrap gap-1.5 mt-2 items-center" onClick={(e) => e.stopPropagation()}>
        <button onClick={onValidate} disabled={validateBusy}
          className="px-3 py-1 rounded-lg text-[11px] font-bold bg-[#dcfce7] text-[#166534] border border-[#86efac] hover:bg-[#bbf7d0] disabled:opacity-50 transition-colors">
          {validateBusy ? "…" : <>{icon("check","text-[11px]")} Valider</>}
        </button>
        <button onClick={onOpenTriage}
          className={`px-3 py-1 rounded-lg text-[11px] font-bold border transition-colors ${isTriageOpen ? "bg-[#e0e7ff] text-[#3730a3] border-[#a5b4fc]" : "bg-surface-container text-on-surface-variant border-outline-variant hover:bg-surface-variant"}`}>
          {icon("edit","text-[11px]")} {isTriageOpen ? "Fermer" : "Override"}
        </button>
        <select value={assignChoice[vid] || ""} onChange={(e) => onAssignChange(vid, e.target.value)}
          className="text-[10px] px-2 py-1 rounded-lg border border-outline-variant bg-surface-container-lowest max-w-[120px] cursor-pointer outline-none">
          <option value="">Lit/salle...</option>
          {(availableResources || []).filter((r) => !patient.zone_name || !r.zone_name || r.zone_name === patient.zone_name).slice(0, 12).map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
        <button onClick={() => onAssignResource(vid, `${patient.first_name} ${patient.last_name}`)} disabled={assignBusy}
          className="px-2 py-1 rounded-lg text-[11px] font-bold bg-[#f0fdf4] text-[#166534] border border-[#86efac] disabled:opacity-50 hover:bg-[#dcfce7] transition-colors">
          {icon("bed","text-[11px]")}
        </button>
      </div>

      {/* Discharge row */}
      <div className="flex gap-2 mt-2 pt-2 border-t border-outline-variant/40 flex-wrap" onClick={(e) => e.stopPropagation()}>
        <span className="text-[11px] font-semibold text-on-surface-variant self-center">Terminer :</span>
        <button onClick={() => onDischarge?.(vid, "discharged")} disabled={dischargeBusy}
          className="px-3 py-1 rounded-lg text-[12px] font-semibold bg-[#dcfce7] text-[#166534] border border-[#86efac] disabled:opacity-50 hover:bg-[#bbf7d0] transition-colors">
          {dischargeBusy ? "…" : <>{icon("home","text-[11px]")} Sortie autorisée</>}
        </button>
        <button onClick={() => onDischarge?.(vid, "left_without_seen")} disabled={dischargeBusy}
          className="px-3 py-1 rounded-lg text-[12px] font-semibold bg-[#fef3c7] text-[#92400e] border border-[#fcd34d] disabled:opacity-50 hover:bg-[#fde68a] transition-colors">
          {dischargeBusy ? "…" : <>{icon("directions_walk","text-[11px]")} Parti sans consultation</>}
        </button>
      </div>

      {/* Inline triage panel */}
      {isTriageOpen && (
        <TriagePanel patient={patient} onSave={onSaveTriage} onCancel={onCancelTriage} busy={triageBusy} />
      )}
    </div>
  );
}

// ─── Main NurseDashboard ─────────────────────────────────────────────────────
export default function NurseDashboard({ user, data, refetch, addToast }) {
  const [nowMs, setNowMs] = useState(Date.now());
  const [filterZone, setFilterZone] = useState("all");
  const [filterPriority, setFilterPriority] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [openTriageId, setOpenTriageId] = useState(null);
  const [triageBusy, setTriageBusy] = useState(null);
  const [validateBusy, setValidateBusy] = useState(null);
  const [moveBusy, setMoveBusy] = useState(null);
  const [activeTab, setActiveTab] = useState(0);
  const [localOrder, setLocalOrder] = useState(null);
  const [selectedPatientId, setSelectedPatientId] = useState(null);
  const [assignChoice, setAssignChoice] = useState({});
  const [assignBusy, setAssignBusy] = useState(null);
  const [dischargeBusy, setDischargeBusy] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [registerStep, setRegisterStep] = useState(1);
  const [registerForm, setRegisterForm] = useState({ national_id: "", first_name: "", last_name: "", birth_date: "", gender: "", phone: "", address: "" });
  const [visitForm, setVisitForm] = useState({ arrival_mode: "Self", chief_complaint: "" });
  const [registerBusy, setRegisterBusy] = useState(false);
  const [createdPatient, setCreatedPatient] = useState(null);

  const rawQueue = data.queue || [];

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => { setLocalOrder(null); }, [rawQueue.length]);

  const enriched = useMemo(() =>
    rawQueue.map((p) => {
      const code = normalizePriority(p.triage_priority);
      const meta = PRIORITY_META[code] || PRIORITY_META.P3;
      const waitMin = getWaitMin(p, nowMs);
      const slaRem = getSlaRemaining(p, nowMs);
      return { ...p, _code: code, _meta: meta, _waitMin: waitMin, _slaRem: slaRem, _breached: slaRem <= 0 };
    }), [rawQueue, nowMs]);

  const smartSorted = useMemo(() =>
    [...enriched].sort((a, b) => {
      if (a._breached !== b._breached) return a._breached ? -1 : 1;
      if (a._meta.rank !== b._meta.rank) return a._meta.rank - b._meta.rank;
      return b._waitMin - a._waitMin;
    }), [enriched]);

  const orderedQueue = useMemo(() => {
    if (!localOrder) return smartSorted;
    const map = Object.fromEntries(enriched.map((p) => [p.visit_id ?? p.id, p]));
    return localOrder.map((id) => map[id]).filter(Boolean).concat(enriched.filter((p) => !localOrder.includes(p.visit_id ?? p.id)));
  }, [localOrder, enriched, smartSorted]);

  const allZones = useMemo(() => Array.from(new Set(enriched.map((p) => p.zone_name).filter(Boolean))), [enriched]);

  const filtered = useMemo(() =>
    orderedQueue.filter((p) => {
      const matchZone = filterZone === "all" || p.zone_name === filterZone;
      const matchPriority = filterPriority === "all" || p._code === filterPriority;
      const q = searchTerm.trim().toLowerCase();
      const matchSearch = !q || `${p.first_name} ${p.last_name}`.toLowerCase().includes(q) || String(p.unique_code || "").toLowerCase().includes(q) || String(p.chief_complaint || "").toLowerCase().includes(q);
      return matchZone && matchPriority && matchSearch;
    }), [orderedQueue, filterZone, filterPriority, searchTerm]);

  const criticalCount = useMemo(() => enriched.filter((p) => p._code === "P1" || p._code === "P2").length, [enriched]);
  const slaBreached = useMemo(() => enriched.filter((p) => p._breached).length, [enriched]);
  const avgWait = useMemo(() => enriched.length === 0 ? 0 : Math.round(enriched.reduce((s, p) => s + p._waitMin, 0) / enriched.length), [enriched]);
  const untriaged = useMemo(() => enriched.filter((p) => p.triage_source === "none" || !p.triage_source).length, [enriched]);
  const recommended = useMemo(() => filtered[0] ?? null, [filtered]);
  const priorityCounts = useMemo(() => ALL_PRIORITIES.reduce((acc, p) => { acc[p] = enriched.filter((pt) => normalizePriority(pt.triage_priority) === p).length; return acc; }, {}), [enriched]);
  const availableResources = useMemo(() => (data.resources || []).filter((r) => r.status === "available"), [data.resources]);
  const isAvailable = user?.is_available ?? true;

  const handleSelectPatient = useCallback((pid) => setSelectedPatientId((p) => p === pid ? null : pid), []);

  const handlePriorityClick = useCallback(async (priority) => {
    const pid = selectedPatientId;
    if (!pid) return;
    const patient = filtered.find((p) => (p.visit_id ?? p.id) === pid);
    if (!patient || normalizePriority(patient.triage_priority) === priority) { setSelectedPatientId(null); return; }
    const visitId = patient.visit_id ?? patient.id;
    setTriageBusy(visitId);
    try {
      await triageApi.submitNurse({ visit_id: visitId, priority, zone_id: patient.zone_id || null, notes: `Priorité changée`, ai_accepted: false });
      addToast(`Priorité mise à jour → ${priority}`);
      setSelectedPatientId(null);
      await refetch();
    } catch (e) { addToast(e.message || "Erreur", "error"); }
    finally { setTriageBusy(null); }
  }, [selectedPatientId, filtered, refetch, addToast]);

  const handleMove = useCallback(async (idx, direction) => {
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= filtered.length) return;
    const patient = filtered[idx];
    const visitId = patient.visit_id ?? patient.id;
    const newPos = (patient.queue_position ?? idx + 1) + (direction === "up" ? -1 : 1);
    setMoveBusy(visitId);
    try {
      const ids = filtered.map((p) => p.visit_id ?? p.id);
      const moved = ids.splice(idx, 1)[0]; ids.splice(targetIdx, 0, moved);
      setLocalOrder(ids);
      await queueApi.updatePosition(visitId, Math.max(1, newPos));
      await refetch();
    } catch (e) { addToast(e.message || "Erreur", "error"); setLocalOrder(null); }
    finally { setMoveBusy(null); }
  }, [filtered, refetch, addToast]);

  const handleValidate = useCallback(async (patient) => {
    const vid = patient.visit_id ?? patient.id;
    setValidateBusy(vid);
    try {
      await triageApi.submitNurse({ visit_id: vid, priority: patient._code, zone_id: patient.zone_id || null, notes: "Triage validé par infirmier", ai_accepted: true });
      addToast(`Triage validé — ${patient.first_name} ${patient.last_name}`);
      await refetch();
    } catch (e) { addToast(e.message || "Erreur", "error"); }
    finally { setValidateBusy(null); }
  }, [refetch, addToast]);

  const handleSaveTriage = useCallback(async ({ visitId, priority, notes, zoneId }) => {
    setTriageBusy(visitId);
    try {
      await triageApi.submitNurse({ visit_id: visitId, priority, zone_id: zoneId || null, notes: notes || "Override infirmier", ai_accepted: false });
      addToast(`Triage mis à jour → ${priority}`);
      setOpenTriageId(null);
      await refetch();
    } catch (e) { addToast(e.message || "Erreur", "error"); }
    finally { setTriageBusy(null); }
  }, [refetch, addToast]);

  const handleAvailability = useCallback(async (val) => {
    try {
      await staffApi.updateAvailability(user.id, val);
      addToast(val ? "Vous êtes disponible" : "Vous êtes indisponible");
      await refetch();
    } catch (e) { addToast(e.message || "Erreur", "error"); }
  }, [user, refetch, addToast]);

  async function assignResourceToVisit(visitId, patientName) {
    const selected = assignChoice[visitId];
    if (!selected) { addToast("Choisissez d'abord un lit/salle", "error"); return; }
    setAssignBusy(visitId);
    try {
      await resourcesApi.assign(visitId, parseInt(selected));
      addToast(`Ressource affectée à ${patientName}`);
      setAssignChoice((p) => ({ ...p, [visitId]: "" }));
      await refetch();
    } catch (e) { addToast(e.message || "Erreur", "error"); }
    finally { setAssignBusy(null); }
  }

  const handleDischarge = useCallback((visitId, mode) => {
    const isDischarge = mode === "discharged";
    setConfirmDialog({
      title: isDischarge ? "Confirmer la sortie" : "Patient parti sans consultation",
      message: isDischarge ? "Enregistrer la sortie définitive de ce patient ? Cette action est irréversible." : "Marquer ce patient comme parti avant d'être vu ?",
      confirmLabel: isDischarge ? "Confirmer la sortie" : "Confirmer",
      variant: isDischarge ? "danger" : "warning",
      onConfirm: async () => {
        setDischargeBusy(visitId);
        try {
          if (isDischarge) { await visitsApi.departure(visitId); addToast("Sortie enregistrée"); }
          else { await visitsApi.updateStatus(visitId, "left_without_seen"); addToast("Patient marqué parti sans consultation"); }
          await refetch();
        } catch (e) { addToast(e.message || "Erreur", "error"); }
        finally { setDischargeBusy(null); }
      },
    });
  }, [addToast, refetch]);

  const handleCreatePatient = useCallback(async () => {
    if (!registerForm.first_name || !registerForm.last_name) { addToast("Prénom et nom requis", "error"); return; }
    setRegisterBusy(true);
    try {
      const res = await patientsApi.create({ ...registerForm, national_id: registerForm.national_id.trim() || null, phone: registerForm.phone.trim() || null, address: registerForm.address.trim() || null, birth_date: registerForm.birth_date || null });
      setCreatedPatient(res.data); setRegisterStep(2); addToast("Dossier patient créé");
    } catch (e) { addToast(e.message || "Erreur", "error"); }
    finally { setRegisterBusy(false); }
  }, [registerForm, addToast]);

  const handleCreateVisit = useCallback(async () => {
    if (!visitForm.chief_complaint.trim()) { addToast("Motif requis", "error"); return; }
    setRegisterBusy(true);
    try {
      await visitsApi.create({ patient_id: createdPatient.id, arrival_mode: visitForm.arrival_mode, chief_complaint: visitForm.chief_complaint.trim(), symptoms: [] });
      addToast("Visite créée et patient ajouté à la file");
      setShowRegisterModal(false); setRegisterStep(1);
      setRegisterForm({ national_id: "", first_name: "", last_name: "", birth_date: "", gender: "", phone: "", address: "" });
      setVisitForm({ arrival_mode: "Self", chief_complaint: "" }); setCreatedPatient(null);
      await refetch();
    } catch (e) { addToast(e.message || "Erreur", "error"); }
    finally { setRegisterBusy(false); }
  }, [createdPatient, visitForm, refetch, addToast]);

  const handleCloseModal = useCallback(() => {
    setShowRegisterModal(false); setRegisterStep(1);
    setRegisterForm({ national_id: "", first_name: "", last_name: "", birth_date: "", gender: "", phone: "", address: "" });
    setVisitForm({ arrival_mode: "Self", chief_complaint: "" }); setCreatedPatient(null);
  }, []);

  // ─── RENDER ────────────────────────────────────────────────────────────────
  return (
    <div className="max-w-[1440px] mx-auto space-y-4">

      {/* ── Page header ─────────────────────────────────────────────────── */}
      <section className="flex flex-col lg:flex-row gap-4 justify-between items-start lg:items-end">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <h2 className="text-[32px] font-bold text-primary tracking-tight leading-none">Espace Infirmier</h2>
          </div>
          <p className="text-[14px] text-on-surface-variant">
            {user?.first_name} {user?.last_name} · File d'attente et triage — CHU Hassan II
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setShowRegisterModal(true)}
            className="px-3 py-1.5 bg-secondary text-on-secondary font-semibold text-[12px] rounded-lg shadow-sm hover:opacity-90 transition-opacity flex items-center gap-1">
            {icon("person_add","text-[14px]")} Nouveau patient
          </button>
          <button onClick={() => handleAvailability(!isAvailable)}
            className={`px-3 py-1.5 font-semibold text-[12px] rounded-lg border-2 flex items-center gap-2 transition-colors ${isAvailable ? "bg-[#f0fdf4] text-[#065f46] border-[#10b981]" : "bg-error-container text-error border-error"}`}>
            <span className={`w-2.5 h-2.5 rounded-full ${isAvailable ? "bg-[#10b981]" : "bg-error"}`} />
            {isAvailable ? "Disponible" : "Indisponible"}
          </button>
          <button onClick={refetch}
            className="px-3 py-1.5 bg-surface-container-lowest border border-outline-variant font-semibold text-[12px] rounded-lg shadow-sm hover:bg-surface-container-low flex items-center gap-1">
            {icon("refresh","text-[14px]")} Actualiser
          </button>
        </div>
      </section>

      {/* ── Critical alert ──────────────────────────────────────────────── */}
      {criticalCount > 0 && (
        <div className="bg-error-container border-2 border-error text-error rounded-xl p-3 flex items-center gap-3 shadow-sm pulse-border">
          <span className="material-symbols-outlined animate-bounce text-[24px]">emergency</span>
          <div>
            <div className="font-bold text-[13px]">{criticalCount} patient{criticalCount > 1 ? "s" : ""} critique{criticalCount > 1 ? "s" : ""} en attente</div>
            <div className="text-[11px]">Intervention immédiate requise — vérifiez les priorités P1/P2</div>
          </div>
        </div>
      )}

      {/* ── KPI cards ──────────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="En file d'attente" value={enriched.length} iconName="groups" iconClass="text-secondary"
          sub={<><span className="material-symbols-outlined text-[12px]">hourglass_empty</span>{untriaged} non triés</>} />
        <Kpi label="Critiques (P1-P2)" value={criticalCount} iconName="emergency" iconClass="text-error"
          pill="text-error font-semibold bg-error-container"
          sub={<><span className="material-symbols-outlined text-[12px]">priority_high</span>Action immédiate</>} />
        <Kpi label="SLA dépassé" value={slaBreached} iconName="alarm_off" iconClass="text-error"
          pill={slaBreached > 0 ? "text-error font-semibold bg-error-container" : "text-[#166534] font-semibold bg-[#dcfce7]"}
          sub={<><span className="material-symbols-outlined text-[12px]">trending_up</span>{slaBreached > 0 ? "Réponse immédiate" : "Tous dans les délais"}</>} />
        <Kpi label="Attente moyenne" value={formatMin(avgWait)} iconName="timer" iconClass="text-[#f59e0b]"
          pill={avgWait > 30 ? "text-[#b45309] font-semibold bg-[#fef3c7]" : "text-[#166534] font-semibold bg-[#dcfce7]"}
          sub={<><span className="material-symbols-outlined text-[12px]">schedule</span>{avgWait > 30 ? "Au-dessus cible" : "Normal"}</>} />
      </section>

      {/* ── Priority selector zones ─────────────────────────────────────── */}
      <section className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm p-4">
        <h3 className="text-[13px] font-bold text-on-surface-variant uppercase tracking-wider mb-3 flex items-center gap-2">
          {icon("target","text-[16px]")} Cliquer un patient puis une priorité pour modifier
        </h3>
        <div className="flex gap-3 flex-wrap">
          {ALL_PRIORITIES.map((p) => {
            const m = PRIORITY_META[p];
            const active = selectedPatientId !== null;
            return (
              <button key={p} onClick={() => handlePriorityClick(p)}
                className={`flex-1 min-w-[90px] py-3 px-2 rounded-xl border-2 flex flex-col items-center gap-1 transition-all ${active ? "cursor-pointer hover:scale-105" : "cursor-default opacity-70"}`}
                style={{ borderColor: active ? m.accent : m.border, background: m.bg }}>
                <span className="material-symbols-outlined text-[22px]" style={{ color: m.textColor }}>{m.icon}</span>
                <span className="text-[13px] font-black" style={{ color: m.textColor }}>{p}</span>
                <span className="text-[10px]" style={{ color: m.textColor }}>{m.label}</span>
                {priorityCounts[p] > 0 && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full text-white" style={{ background: m.accent }}>{priorityCounts[p]}</span>
                )}
              </button>
            );
          })}
        </div>
        {selectedPatientId && (
          <div className="mt-3 flex items-center gap-2 p-2 rounded-lg bg-[#eef2ff] border border-secondary/30 text-[12px] font-semibold text-secondary">
            {icon("person","text-[14px]")} Patient sélectionné — cliquez sur une priorité pour modifier
            <button onClick={() => setSelectedPatientId(null)} className="ml-auto px-2 py-0.5 rounded bg-secondary/10 hover:bg-secondary/20 transition-colors text-[11px]">✕ Annuler</button>
          </div>
        )}
      </section>

      {/* ── Tab bar ─────────────────────────────────────────────────────── */}
      <div className="flex gap-1 border-b-2 border-outline-variant flex-wrap">
        {[
          { label: "File d'attente", iconName: "queue", count: enriched.length },
          { label: "Statistiques", iconName: "insights" },
          { label: "Salles & Lits", iconName: "meeting_room" },
        ].map((tab, i) => (
          <button key={i} onClick={() => setActiveTab(i)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-[13px] font-semibold border-b-[3px] -mb-0.5 transition-all ${activeTab === i ? "border-secondary text-secondary" : "border-transparent text-on-surface-variant hover:text-on-surface"}`}>
            {icon(tab.iconName, "text-[16px]")}
            {tab.label}
            {tab.count != null && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${activeTab === i ? "bg-secondary text-white" : "bg-surface-container text-on-surface-variant"}`}>{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* ═══════════════════════════════════════ TAB 0 — FILE D'ATTENTE ══ */}
      {activeTab === 0 && (
        <div className="space-y-4">
          {/* Recommended patient banner */}
          {recommended && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-gradient-to-r from-[#eff6ff] to-[#f0fdf4] border border-[#bfdbfe] flex-wrap">
              <div className="flex-1 min-w-0">
                <div className="text-[12px] font-bold text-[#1e40af] mb-1 flex items-center gap-1">{icon("star","text-[13px]")} Patient recommandé à traiter en priorité</div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-bold text-primary">{recommended.first_name} {recommended.last_name}</span>
                  <PBadge code={recommended._code} />
                  <span className="text-[12px] text-on-surface-variant">Attente: {formatMin(recommended._waitMin)}{recommended._breached && " · SLA DÉPASSÉ"}</span>
                </div>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-surface-container-low border border-outline-variant">
            <input type="text" placeholder="Rechercher patient, code ou motif…" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-outline-variant text-[12px] outline-none bg-surface-container-lowest focus:border-secondary" />
            <select value={filterZone} onChange={(e) => setFilterZone(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-outline-variant text-[12px] bg-surface-container-lowest outline-none">
              <option value="all">Toutes zones</option>
              {allZones.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
            <div className="flex gap-1.5 flex-wrap">
              <button onClick={() => setFilterPriority("all")} className={`px-3 py-1 rounded-full text-[11px] font-semibold ${filterPriority === "all" ? "bg-secondary text-white" : "bg-surface-container text-on-surface-variant hover:bg-surface-variant"}`}>Tout</button>
              {ALL_PRIORITIES.map((p) => {
                const m = PRIORITY_META[p]; const active = filterPriority === p;
                return <button key={p} onClick={() => setFilterPriority(active ? "all" : p)} className="px-3 py-1 rounded-full text-[11px] font-semibold transition-all" style={{ background: active ? m.accent : "#f3f4f6", color: active ? "#fff" : "#374151" }}>{p} ({priorityCounts[p]})</button>;
              })}
            </div>
            {localOrder && <button onClick={() => setLocalOrder(null)} className="px-3 py-1 rounded-full text-[11px] font-semibold bg-[#fef3c7] text-[#92400e] border border-[#fde047]">{icon("refresh","text-[11px]")} Réinitialiser ordre</button>}
          </div>

          {/* Queue list */}
          {filtered.length === 0 ? (
            <div className="text-center py-12 rounded-xl border-2 border-dashed border-outline-variant bg-surface-container-low text-on-surface-variant">
              <span className="material-symbols-outlined text-[48px] opacity-40 block mb-2">{rawQueue.length === 0 ? "inbox" : "search_off"}</span>
              <p className="text-[14px] font-semibold">{rawQueue.length === 0 ? "La file d'attente est vide" : "Aucun patient ne correspond"}</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {filtered.map((patient, idx) => {
                const vid = patient.visit_id ?? patient.id;
                return (
                  <QueuePatientCard key={vid} patient={patient} position={idx + 1}
                    isRecommended={recommended && (recommended.visit_id ?? recommended.id) === vid}
                    isSelected={selectedPatientId === vid} onClick={handleSelectPatient}
                    onMoveUp={() => handleMove(idx, "up")} onMoveDown={() => handleMove(idx, "down")}
                    canMoveUp={idx > 0} canMoveDown={idx < filtered.length - 1}
                    onOpenTriage={() => setOpenTriageId(vid)} onValidate={() => handleValidate(patient)}
                    isTriageOpen={openTriageId === vid} onSaveTriage={handleSaveTriage} onCancelTriage={() => setOpenTriageId(null)}
                    triageBusy={triageBusy === vid} validateBusy={validateBusy === vid} nowMs={nowMs}
                    availableResources={availableResources} assignChoice={assignChoice}
                    onAssignChange={(id, val) => setAssignChoice((p) => ({ ...p, [id]: val }))}
                    onAssignResource={assignResourceToVisit} assignBusy={assignBusy === vid}
                    onDischarge={handleDischarge} dischargeBusy={dischargeBusy === vid} />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════ TAB 1 — STATISTIQUES ════ */}
      {activeTab === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {ALL_PRIORITIES.map((p) => {
              const m = PRIORITY_META[p];
              const count = enriched.filter((e) => e._code === p).length;
              const breachCount = enriched.filter((e) => e._code === p && e._breached).length;
              return (
                <div key={p} className="rounded-xl p-4 border" style={{ background: m.bg, borderColor: m.border }}>
                  <span className="material-symbols-outlined text-[24px] mb-2 block" style={{ color: m.textColor }}>{m.icon}</span>
                  <div className="text-[13px] font-bold" style={{ color: m.textColor }}>{p} — {m.label}</div>
                  <div className="text-[28px] font-black leading-none mt-1" style={{ color: m.textColor }}>{count}</div>
                  <div className="text-[10px] text-on-surface-variant mt-2">SLA cible: {formatMin(m.sla)} · Dépassé: {breachCount}</div>
                </div>
              );
            })}
          </div>

          {allZones.length > 0 && (
            <div className="bg-surface-container-lowest rounded-xl border border-outline-variant p-4 shadow-sm">
              <h3 className="text-[14px] font-bold text-primary mb-4 flex items-center gap-2">{icon("pie_chart","text-[18px]")} Répartition par zone</h3>
              <div className="flex flex-col gap-3">
                {allZones.map((zone) => {
                  const count = enriched.filter((p) => p.zone_name === zone).length;
                  const pct = enriched.length > 0 ? Math.round((count / enriched.length) * 100) : 0;
                  return (
                    <div key={zone}>
                      <div className="flex justify-between text-[12px] mb-1">
                        <span className="font-semibold text-on-surface-variant">{zone}</span>
                        <span className="font-bold text-primary">{count} ({pct}%)</span>
                      </div>
                      <div className="h-2 rounded-full bg-surface-container overflow-hidden">
                        <div className="h-full rounded-full bg-secondary transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════ TAB 2 — SALLES & LITS ══ */}
      {activeTab === 2 && (
        <NurseRoomsPanel resources={data.resources || []} roomDoctors={data.roomDoctors || []} queue={rawQueue} refetch={refetch} addToast={addToast} />
      )}

      {/* ═══════════════════════════════════════ PATIENT REGISTRATION MODAL */}
      {showRegisterModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4" onClick={handleCloseModal}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
            {/* Steps */}
            <div className="flex items-center gap-2 mb-5">
              {[1, 2].map((s, i) => (<>
                <div key={s} className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold ${registerStep >= s ? "bg-secondary text-white" : "bg-surface-container text-on-surface-variant"}`}>{s}</div>
                {i === 0 && <div className={`flex-1 h-0.5 ${registerStep >= 2 ? "bg-secondary" : "bg-outline-variant"}`} />}
              </>))}
            </div>
            <h3 className="text-[18px] font-bold text-primary mb-4">
              {registerStep === 1 ? "Étape 1 : Dossier patient" : "Étape 2 : Motif de visite"}
            </h3>
            {registerStep === 1 && (
              <div className="space-y-3">
                {[["national_id","CIN (optionnel)","text"],["first_name","Prénom *","text"],["last_name","Nom *","text"],["birth_date","Date de naissance","date"],["phone","Téléphone","text"]].map(([field, label, type]) => (
                  <div key={field}>
                    <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">{label}</label>
                    <input type={type} value={registerForm[field]} onChange={(e) => setRegisterForm((p) => ({ ...p, [field]: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-outline-variant text-[13px] outline-none focus:border-secondary bg-surface-container-lowest" />
                  </div>
                ))}
                <div>
                  <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">Sexe</label>
                  <select value={registerForm.gender} onChange={(e) => setRegisterForm((p) => ({ ...p, gender: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant text-[13px] outline-none bg-surface-container-lowest">
                    <option value="">Sélectionner</option><option value="M">Masculin</option><option value="F">Féminin</option>
                  </select>
                </div>
                <div className="flex gap-2 justify-end pt-2">
                  <button onClick={handleCloseModal} className="px-4 py-2 rounded-lg border border-outline-variant text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container">Annuler</button>
                  <button onClick={handleCreatePatient} disabled={registerBusy} className="px-4 py-2 rounded-lg bg-secondary text-white text-[13px] font-bold disabled:opacity-50">{registerBusy ? "Création..." : "Suivant →"}</button>
                </div>
              </div>
            )}
            {registerStep === 2 && (
              <div className="space-y-3">
                <div className="p-3 rounded-lg bg-[#f0fdf4] border border-[#86efac] text-[12px] font-semibold text-[#166534]">
                  {icon("check_circle","text-[14px]")} Patient créé : {createdPatient?.first_name} {createdPatient?.last_name}
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">Mode d'arrivée</label>
                  <select value={visitForm.arrival_mode} onChange={(e) => setVisitForm((p) => ({ ...p, arrival_mode: e.target.value }))}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant text-[13px] outline-none bg-surface-container-lowest">
                    <option value="Self">Venue autonome</option><option value="Ambulance">Ambulance</option>
                    <option value="Referred">Référé médecin</option><option value="Family">Accompagné famille</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">Motif de consultation *</label>
                  <textarea value={visitForm.chief_complaint} onChange={(e) => setVisitForm((p) => ({ ...p, chief_complaint: e.target.value }))} rows={3}
                    className="w-full px-3 py-2 rounded-lg border border-outline-variant text-[13px] outline-none resize-y bg-surface-container-lowest" placeholder="Décrivez le motif..." />
                </div>
                <div className="flex gap-2 justify-end pt-2">
                  <button onClick={() => setRegisterStep(1)} disabled={registerBusy} className="px-4 py-2 rounded-lg border border-outline-variant text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container">← Retour</button>
                  <button onClick={handleCreateVisit} disabled={registerBusy} className="px-4 py-2 rounded-lg bg-[#10b981] text-white text-[13px] font-bold disabled:opacity-50">{registerBusy ? "Création..." : "Terminer"}</button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog config={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
}
