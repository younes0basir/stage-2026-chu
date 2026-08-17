/**
 * DoctorDashboard.jsx — Médecin Workspace
 * PICU – CHU Hassan II, Fès
 * Redesigned to match Material 3 / Tailwind design system (ReceptionistDashboard parity)
 */

import { useState, useEffect } from "react";
import SidebarIcon from "../../components/layout/SidebarIcon";
import { resourcesApi, staffApi, visitsApi } from "../../services/api";
import { ZONE_NAMES, VISIT_STATUS_LABELS, formatWaitTime } from "../../utils/dataNormalization";
import { Btn, Empty, ConfirmDialog } from "../../components/common";
import { getPriorityCodeValue } from "../../components/common/PBadge";
import AvailabilityCard from "../../components/dashboard/AvailabilityCard";
import ResourcesSection from "../../components/ResourcesSection";

// ─── Priority config ──────────────────────────────────────────────────────────
const PRIORITY_STYLE = {
  P1: { bg: "#fef2f2", text: "#b91c1c", border: "#fca5a5", dot: "#ef4444" },
  P2: { bg: "#fff7ed", text: "#c2410c", border: "#fdba74", dot: "#f97316" },
  P3: { bg: "#fefce8", text: "#854d0e", border: "#fde047", dot: "#eab308" },
  P4: { bg: "#eff6ff", text: "#1d4ed8", border: "#93c5fd", dot: "#3b82f6" },
  P5: { bg: "#f0fdf4", text: "#166534", border: "#86efac", dot: "#22c55e" },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function parseIconSize(cls) {
  const match = cls.match(/text-\[(\d+)px\]/);
  return match ? Number(match[1]) : 18;
}

function parseIconColor(iconClass) {
  const hex = iconClass.match(/text-\[(#[0-9a-fA-F]+)\]/);
  if (hex) return hex[1];
  if (iconClass.includes("text-error")) return "#ef4444";
  return "currentColor";
}

const icon = (name, cls = "text-[18px]") => (
  <SidebarIcon name={name} size={parseIconSize(cls)} color="currentColor" />
);

// ─── KPI card ─────────────────────────────────────────────────────────────────
function Kpi({ label, value, iconName, iconClass = "", sub, pill }) {
  return (
    <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
      <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-100 transition-opacity">
        <SidebarIcon name={iconName} size={40} color={parseIconColor(iconClass)} />
      </div>
      <h3 className="text-[12px] font-semibold text-on-surface-variant mb-1">{label}</h3>
      <p className="text-[28px] font-bold text-primary leading-none">{value ?? "—"}</p>
      <div className={`mt-2 flex items-center gap-1 text-[10px] font-semibold w-max px-2 py-0.5 rounded-full ${pill || "bg-surface-container text-on-surface-variant"}`}>
        {sub}
      </div>
    </div>
  );
}

// ─── Priority badge ───────────────────────────────────────────────────────────
function PBadge({ code }) {
  const s = PRIORITY_STYLE[code] || PRIORITY_STYLE.P3;
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border"
      style={{ background: s.bg, color: s.text, borderColor: s.border }}>
      <span className="w-2 h-2 rounded-full inline-block" style={{ background: s.dot }} />
      {code}
    </span>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }) {
  const isActive = status === "in_treatment" || status === "in_consultation";
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${isActive ? "bg-[#eff6ff] text-[#1d4ed8] border-[#bfdbfe]" : "bg-surface-container text-on-surface-variant border-outline-variant"}`}>
      {icon(isActive ? "stethoscope" : "person","text-[10px]")}
      {VISIT_STATUS_LABELS[status] || status || "Enregistré"}
    </span>
  );
}

// ─── Patient row card ─────────────────────────────────────────────────────────
function PatientRow({ v, assignChoice, setAssignChoice, availableResources, onAssign, assignBusy, onConsult, consultBusy, onDischarge, dischargeBusy }) {
  const s = PRIORITY_STYLE[v.priorityCode] || PRIORITY_STYLE.P3;
  const isCritical = v.priorityCode === "P1" || v.priorityCode === "P2";
  return (
    <div className={`relative flex items-center justify-between gap-3 p-3 rounded-xl border flex-wrap ${isCritical ? "border-[#fca5a5] bg-[#fff5f5]" : "border-outline-variant bg-surface-container-lowest"} hover:shadow-sm transition-shadow`}>
      {/* Priority left accent bar */}
      <div className="absolute left-0 top-0 bottom-0 w-1 rounded-l-xl" style={{ background: s.dot }} />
      <div className="flex items-center gap-3 min-w-0 flex-1 pl-2">
        <div className="w-9 h-9 rounded-full flex items-center justify-center text-[13px] font-bold text-white shrink-0" style={{ background: s.dot }}>
          {(v.first_name?.[0] || "?").toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[14px] font-bold text-primary">{v.first_name} {v.last_name}</span>
            {v.unique_code && <span className="text-[10px] text-on-surface-variant">#{v.unique_code}</span>}
          </div>
          <p className="text-[12px] text-on-surface-variant truncate">{v.chief_complaint || "Motif non renseigné"}{v.zone_name ? ` · ${v.zone_name}` : ""}</p>
          <div className="flex items-center gap-1 mt-0.5 text-[11px] text-on-surface-variant">
            {icon("timer","text-[11px]")} {formatWaitTime(v.waitMins)}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <PBadge code={v.priorityCode} />
        <StatusBadge status={v.status} />
        <select value={assignChoice[v.id] || ""} onChange={(e) => setAssignChoice((p) => ({ ...p, [v.id]: e.target.value }))}
          className="text-[10px] px-2 py-1 rounded-lg border border-outline-variant bg-surface-container-lowest max-w-[150px] outline-none">
          <option value="">Affecter lit/salle...</option>
          {availableResources.filter((r) => !v.zone_name || !r.zone_name || r.zone_name === v.zone_name).slice(0, 20).map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
        <button onClick={() => onAssign(v)} disabled={assignBusy === v.id}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-[#f0fdf4] text-[#166534] border border-[#86efac] disabled:opacity-50 hover:bg-[#dcfce7] transition-colors">
          {icon("bed","text-[11px]")} Affecter
        </button>
        <button onClick={() => onConsult(v)} disabled={consultBusy === v.id}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-[#eff6ff] text-[#1d4ed8] border border-[#bfdbfe] disabled:opacity-50 hover:bg-[#dbeafe] transition-colors">
          {icon("stethoscope","text-[11px]")} {consultBusy === v.id ? "…" : "Consulter"}
        </button>
        <button onClick={() => onDischarge(v)} disabled={dischargeBusy === v.id}
          className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold bg-error-container text-error border border-error/30 disabled:opacity-50 hover:bg-error/10 transition-colors">
          {icon("logout","text-[11px]")} {dischargeBusy === v.id ? "…" : "Sortie"}
        </button>
      </div>
    </div>
  );
}

// ─── Main DoctorDashboard ─────────────────────────────────────────────────────
export default function DoctorDashboard({ user, data, refetch, addToast }) {
  const [departId, setDepartId] = useState(null);
  const [consultId, setConsultId] = useState(null);
  const [confirmDialog, setConfirmDialog] = useState(null);
  const [search, setSearch] = useState("");
  const [filterZone, setFilterZone] = useState("");
  const [filterPriority, setFilterPriority] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [nowTick, setNowTick] = useState(Date.now());
  const [assignBusy, setAssignBusy] = useState(null);
  const [assignChoice, setAssignChoice] = useState({});

  const visits = data.visits || [];
  const stats = data.stats || {};
  const resources = data.resources || [];
  const roomDoctors = data.roomDoctors || [];
  const availableResources = resources.filter((r) => r.status === "available");

  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const enriched = visits.map((v) => ({
    ...v,
    priorityCode: getPriorityCodeValue(v.triage_priority),
    waitMins: v.arrival_time ? Math.max(0, Math.floor((nowTick - new Date(v.arrival_time).getTime()) / 60000)) : 0,
  }));

  const filtered = enriched
    .filter((v) => {
      const q = search.trim().toLowerCase();
      const name = `${v.first_name || ""} ${v.last_name || ""}`.toLowerCase();
      const matchSearch = !q || name.includes(q) || String(v.unique_code || "").toLowerCase().includes(q) || String(v.chief_complaint || "").toLowerCase().includes(q);
      return matchSearch && (!filterZone || v.zone_name === filterZone) && (!filterPriority || v.priorityCode === filterPriority) && (!filterStatus || (v.status || "registered") === filterStatus);
    })
    .sort((a, b) => {
      const rank = (p) => ({ P1: 1, P2: 2, P3: 3, P4: 4, P5: 5 }[p] ?? 5);
      const d = rank(a.priorityCode) - rank(b.priorityCode);
      return d !== 0 ? d : b.waitMins - a.waitMins;
    });

  const criticalCount = filtered.filter((v) => v.priorityCode === "P1" || v.priorityCode === "P2").length;
  const inConsultationCount = filtered.filter((v) => v.status === "in_treatment" || v.status === "in_consultation").length;

  async function toggleAvail(uid, val) {
    try { await staffApi.updateAvailability(uid, val); addToast(val ? "Vous êtes disponible" : "Vous êtes indisponible"); await refetch(); }
    catch (e) { addToast(e.message || "Erreur", "error"); }
  }

  async function startConsultation(v) {
    setConsultId(v.id);
    try { await visitsApi.updateStatus(v.id, "in_consultation"); addToast(`Consultation démarrée pour ${v.first_name} ${v.last_name}`); await refetch(); }
    catch (e) { addToast(e.message || "Erreur", "error"); }
    finally { setConsultId(null); }
  }

  function requestDischarge(v) {
    setConfirmDialog({
      title: "Confirmer la sortie",
      message: `Enregistrer la sortie de ${v.first_name} ${v.last_name} ? Cette action clôturera la visite et est irréversible.`,
      confirmLabel: "Confirmer la sortie", variant: "danger",
      onConfirm: async () => {
        setDepartId(v.id);
        try { await visitsApi.departure(v.id); addToast(`Sortie de ${v.first_name} ${v.last_name} enregistrée`); await refetch(); }
        catch (e) { addToast(e.message || "Erreur", "error"); }
        finally { setDepartId(null); }
      },
    });
  }

  async function assignResourceToVisit(v) {
    const selected = assignChoice[v.id];
    if (!selected) { addToast("Choisissez d'abord un lit/salle", "error"); return; }
    setAssignBusy(v.id);
    try { await resourcesApi.assign(v.id, parseInt(selected)); addToast(`Ressource affectée à ${v.first_name} ${v.last_name}`); setAssignChoice((p) => ({ ...p, [v.id]: "" })); await refetch(); }
    catch (e) { addToast(e.message || "Erreur", "error"); }
    finally { setAssignBusy(null); }
  }

  return (
    <div className="max-w-[1440px] mx-auto space-y-4">

      {/* ── Page header ─────────────────────────────────────────────────── */}
      <section className="flex flex-col lg:flex-row gap-4 justify-between items-start lg:items-end">
        <div>
          <h2 className="text-[32px] font-bold text-primary tracking-tight leading-none mb-1">Espace Médecin</h2>
          <p className="text-[14px] text-on-surface-variant">{user?.first_name} {user?.last_name} · Tableau patients — CHU Hassan II</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => { setSearch(""); setFilterZone(""); setFilterPriority(""); setFilterStatus(""); }}
            className="px-3 py-1.5 bg-surface-container-lowest border border-outline-variant text-on-surface font-semibold text-[12px] rounded-lg shadow-sm hover:bg-surface-container-low flex items-center gap-1">
            {icon("filter_list","text-[14px]")} Filtrer
          </button>
          <button onClick={refetch}
            className="px-3 py-1.5 bg-primary text-on-primary font-semibold text-[12px] rounded-lg shadow-sm hover:opacity-90 flex items-center gap-1">
            {icon("refresh","text-[14px]")} Actualiser
          </button>
        </div>
      </section>

      {/* ── Availability toggle ─────────────────────────────────────────── */}
      {user && <AvailabilityCard user={user} onToggle={toggleAvail} />}

      {/* ── Critical alert ──────────────────────────────────────────────── */}
      {criticalCount > 0 && (
        <div className="bg-error-container border-2 border-error text-error rounded-xl p-3 flex items-center gap-3 shadow-sm pulse-border">
          <div className="animate-bounce shrink-0">
            <SidebarIcon name="emergency" size={24} color="#ef4444" />
          </div>
          <div>
            <div className="font-bold text-[13px]">Alerte clinique — {criticalCount} patient{criticalCount > 1 ? "s" : ""} critique{criticalCount > 1 ? "s" : ""}</div>
            <div className="text-[11px]">Des patients P1/P2 nécessitent une prise en charge immédiate.</div>
          </div>
        </div>
      )}

      {/* ── KPI cards ──────────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        <Kpi label="Patients actifs" value={filtered.length} iconName="groups" iconClass="text-[#10b981]"
          sub={<>{icon("schedule","text-[12px]")} Total actif</>} />
        <Kpi label="Critiques (P1-P2)" value={criticalCount} iconName="emergency" iconClass="text-error"
          pill={criticalCount > 0 ? "text-error font-semibold bg-error-container" : "text-[#166534] font-semibold bg-[#dcfce7]"}
          sub={<>{icon("priority_high","text-[12px]")} {criticalCount > 0 ? "Action immédiate" : "Aucun critique"}</>} />
        <Kpi label="En consultation" value={inConsultationCount} iconName="stethoscope" iconClass="text-[#0ea5e9]"
          sub={<>{icon("medical_services","text-[12px]")} En cours</>} />
        <Kpi label="Médecins dispos" value={stats.available_doctors ?? "—"} iconName="person_check" iconClass="text-[#059669]"
          sub={<>{icon("schedule","text-[12px]")} {stats.average_wait_time ? `Moy. ${stats.average_wait_time} min` : "—"}</>} />
      </section>

      {/* ── Resources ───────────────────────────────────────────────────── */}
      <ResourcesSection resources={resources} roomDoctors={roomDoctors} refetch={refetch} addToast={addToast} />

      {/* ── Patient list ────────────────────────────────────────────────── */}
      <section className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-outline-variant bg-surface-container-low">
          <h3 className="text-[16px] font-bold text-primary flex items-center gap-2">
            {icon("groups","text-[20px]")} Tableau patients médecin
            <span className="px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-bold">{filtered.length}</span>
          </h3>
        </div>
        <div className="p-4 space-y-3">
          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            <input type="text" placeholder="Rechercher (nom, code, motif)..." value={search} onChange={(e) => setSearch(e.target.value)}
              className="flex-1 min-w-[180px] px-3 py-1.5 rounded-lg border border-outline-variant text-[12px] outline-none bg-white focus:border-secondary" />
            <select value={filterZone} onChange={(e) => setFilterZone(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-outline-variant text-[12px] bg-white outline-none">
              <option value="">Toutes zones</option>
              {ZONE_NAMES.map((z) => <option key={z} value={z}>{z}</option>)}
            </select>
            <select value={filterPriority} onChange={(e) => setFilterPriority(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-outline-variant text-[12px] bg-white outline-none">
              <option value="">Toutes priorités</option>
              {["P1","P2","P3","P4","P5"].map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-outline-variant text-[12px] bg-white outline-none">
              <option value="">Tous statuts</option>
              {Object.keys(VISIT_STATUS_LABELS).map((s) => <option key={s} value={s}>{VISIT_STATUS_LABELS[s]}</option>)}
            </select>
          </div>

          {/* Patient rows */}
          {filtered.length === 0 ? (
            <div className="text-center py-12 text-on-surface-variant">
              <SidebarIcon name="check_circle" size={48} color="currentColor" style={{ opacity: 0.4, margin: "0 auto 8px" }} />
              <p className="text-[14px] font-semibold">Aucun patient actif</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {filtered.map((v) => (
                <PatientRow key={v.id} v={v}
                  assignChoice={assignChoice} setAssignChoice={setAssignChoice}
                  availableResources={availableResources}
                  onAssign={assignResourceToVisit} assignBusy={assignBusy}
                  onConsult={startConsultation} consultBusy={consultId}
                  onDischarge={requestDischarge} dischargeBusy={departId} />
              ))}
            </div>
          )}
        </div>
      </section>

      <ConfirmDialog config={confirmDialog} onClose={() => setConfirmDialog(null)} />
    </div>
  );
}
