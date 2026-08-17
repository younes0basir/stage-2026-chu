/**
 * AdminDashboard.jsx — Administration Système
 * PICU – CHU Hassan II, Fès
 * Redesigned to match Material 3 / Tailwind design system (ReceptionistDashboard parity)
 */

import { useState, useEffect, useCallback } from "react";
import {
  dashboardApi,
  usersApi,
  healthApi,
  staffApi,
  patientsApi,
  resourcesApi,
} from "../../services/api";
import ResourcesSection from "../../components/ResourcesSection";

// ─── Helpers ──────────────────────────────────────────────────────────────────
const icon = (name, cls = "text-[18px]") => (
  <span className={`material-symbols-outlined ${cls}`}>{name}</span>
);

// ─── Skeleton loader ──────────────────────────────────────────────────────────
function Skeleton({ className = "" }) {
  return <div className={`animate-pulse rounded-lg bg-surface-container ${className}`} />;
}

// ─── KPI card (matches ReceptionistDashboard Kpi) ─────────────────────────────
function Kpi({ label, value, iconName, iconClass = "", sub, pill, loading }) {
  return (
    <div className="bg-surface-container-lowest rounded-xl p-4 border border-outline-variant shadow-sm relative overflow-hidden group hover:shadow-md transition-shadow">
      <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-100 transition-opacity">
        <span className={`material-symbols-outlined text-[40px] ${iconClass}`}>{iconName}</span>
      </div>
      <h3 className="text-[12px] font-semibold text-on-surface-variant mb-1">{label}</h3>
      {loading ? (
        <>
          <Skeleton className="h-8 w-20 mb-2" />
          <Skeleton className="h-4 w-24" />
        </>
      ) : (
        <>
          <p className="text-[28px] font-bold text-primary leading-none">{value ?? "—"}</p>
          <div className={`mt-2 flex items-center gap-1 text-[10px] font-semibold w-max px-2 py-0.5 rounded-full ${pill || "bg-surface-container text-on-surface-variant"}`}>
            {sub}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Health status badge ──────────────────────────────────────────────────────
function HealthBadge({ ok, label }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low px-4 py-3 text-[13px]">
      <span className="relative flex h-3 w-3 shrink-0">
        <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${ok ? "bg-[#22c55e]" : "bg-error"}`} />
        <span className={`relative inline-flex h-3 w-3 rounded-full ${ok ? "bg-[#16a34a]" : "bg-error"}`} />
      </span>
      <span className="font-medium text-on-surface flex-1">{label}</span>
      <span className={`text-[11px] font-bold ${ok ? "text-[#166534]" : "text-error"}`}>{ok ? "OK" : "Problème"}</span>
    </div>
  );
}

// ─── Patient form modal ───────────────────────────────────────────────────────
function PatientFormModal({ open, patient, onClose, onSave, saving }) {
  const [form, setForm] = useState({ national_id: "", first_name: "", last_name: "", birth_date: "", gender: "M", phone: "", address: "" });
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setForm({
      national_id: patient?.national_id || "",
      first_name: patient?.first_name || "",
      last_name: patient?.last_name || "",
      birth_date: patient?.birth_date ? new Date(patient.birth_date).toISOString().slice(0, 10) : "",
      gender: patient?.gender || "M",
      phone: patient?.phone || "",
      address: patient?.address || "",
    });
    setError("");
  }, [open, patient]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.first_name.trim() || !form.last_name.trim()) { setError("Prénom et nom sont requis."); return; }
    await onSave({ national_id: form.national_id.trim() || null, first_name: form.first_name.trim(), last_name: form.last_name.trim(), birth_date: form.birth_date || null, gender: form.gender || null, phone: form.phone.trim() || null, address: form.address.trim() || null });
  }

  const inputCls = "w-full rounded-lg border border-outline-variant px-3 py-2.5 text-[13px] outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 bg-surface-container-lowest";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-2xl rounded-2xl border border-outline-variant bg-white p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-[17px] font-bold text-primary">{patient ? "Modifier le patient" : "Ajouter un patient"}</h3>
          <button onClick={onClose} className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container transition-colors">{icon("close","text-[20px]")}</button>
        </div>
        {error && <div className="mb-4 rounded-xl border border-error/30 bg-error-container p-3 text-[13px] text-error">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Prénom *</label><input required value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Nom *</label><input required value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="block text-[11px] font-semibold text-on-surface-variant mb-1">CIN</label><input value={form.national_id} onChange={(e) => setForm({ ...form, national_id: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Téléphone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} /></div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div><label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Date de naissance</label><input type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} className={inputCls} /></div>
            <div><label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Sexe</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className={inputCls}>
                <option value="M">Homme</option><option value="F">Femme</option>
              </select>
            </div>
          </div>
          <div><label className="block text-[11px] font-semibold text-on-surface-variant mb-1">Adresse</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} /></div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="rounded-xl border border-outline-variant px-4 py-2.5 text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container transition-colors">Annuler</button>
            <button type="submit" disabled={saving} className="rounded-xl bg-secondary px-4 py-2.5 text-[13px] font-bold text-white shadow-sm hover:opacity-90 disabled:opacity-50 transition-opacity">
              {saving ? "Enregistrement…" : patient ? "Mettre à jour" : "Créer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Patient history modal ────────────────────────────────────────────────────
function PatientHistoryModal({ open, onClose, patient, loading, history }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-3xl rounded-2xl border border-outline-variant bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-[17px] font-bold text-primary">Historique patient</h3>
            <p className="text-[13px] text-on-surface-variant mt-0.5">{patient?.first_name} {patient?.last_name}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-on-surface-variant hover:bg-surface-container transition-colors">{icon("close","text-[20px]")}</button>
        </div>
        {loading ? (
          <div className="space-y-2">{[1,2,3].map((i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
        ) : history.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-low p-4 text-[13px] text-on-surface-variant text-center">
            Aucune visite enregistrée pour ce patient.
          </div>
        ) : (
          <div className="max-h-[420px] overflow-auto rounded-xl border border-outline-variant">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-surface-container-low text-[11px] uppercase tracking-wider text-on-surface-variant">
                <tr>
                  {["Visite","Statut","Priorité","Zone","Arrivée"].map((h) => (
                    <th key={h} className="px-4 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {history.map((v) => (
                  <tr key={v.id} className="hover:bg-surface-container-low">
                    <td className="px-4 py-3 text-[13px] font-semibold text-primary">#{v.id}</td>
                    <td className="px-4 py-3 text-[12px] text-on-surface-variant">{v.status || "—"}</td>
                    <td className="px-4 py-3 text-[12px] text-on-surface-variant">{v.triage_priority || "—"}</td>
                    <td className="px-4 py-3 text-[12px] text-on-surface-variant">{v.zone_name || "—"}</td>
                    <td className="px-4 py-3 text-[12px] text-on-surface-variant">{v.arrival_time ? new Date(v.arrival_time).toLocaleString("fr-FR") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Confirm dialog ───────────────────────────────────────────────────────────
function ConfirmDialog({ open, title, message, onConfirm, onCancel, loading }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/25 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-2xl border border-outline-variant bg-white p-6 shadow-2xl">
        <h3 className="text-[17px] font-bold text-primary">{title}</h3>
        <p className="mt-2 text-[13px] text-on-surface-variant">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onCancel} className="rounded-xl border border-outline-variant px-4 py-2 text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container transition-colors">Annuler</button>
          <button onClick={onConfirm} disabled={loading} className="rounded-xl bg-error px-4 py-2 text-[13px] font-bold text-white hover:opacity-90 disabled:opacity-50 transition-opacity">
            {loading ? "Patientez…" : "Archiver"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main AdminDashboard ──────────────────────────────────────────────────────
export default function AdminDashboard() {
  const [health, setHealth] = useState(null);
  const [debug, setDebug] = useState(null);
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [resources, setResources] = useState([]);
  const [roomDoctors, setRoomDoctors] = useState([]);

  const [patients, setPatients] = useState([]);
  const [patientsLoading, setPatientsLoading] = useState(true);
  const [patientSearchInput, setPatientSearchInput] = useState("");
  const [patientSearch, setPatientSearch] = useState("");
  const [patientPage, setPatientPage] = useState(1);
  const [patientPagination, setPatientPagination] = useState({ total: 0, pages: 1, limit: 8, page: 1 });

  const [patientModalOpen, setPatientModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState(null);
  const [patientSaving, setPatientSaving] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyPatient, setHistoryPatient] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyRows, setHistoryRows] = useState([]);

  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiveLoading, setArchiveLoading] = useState(false);

  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2800);
  }, []);

  const fetchAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true); else setRefreshing(true);
    setError(null);
    try {
      const [h, d, st, u, sa, resList, resRooms] = await Promise.all([
        healthApi.check().catch(() => ({ status: "unhealthy" })),
        healthApi.debug().catch(() => null),
        dashboardApi.stats().catch(() => ({ data: {} })),
        usersApi.list({ limit: 1000 }).catch(() => ({ data: [] })),
        staffApi.availability().catch(() => ({ data: [] })),
        resourcesApi.list().catch(() => ({ data: [] })),
        resourcesApi.roomsWithDoctors().catch(() => ({ data: [] })),
      ]);
      setHealth(h); setDebug(d); setStats(st.data || {});
      setUsers(u.data || []); setStaff(sa.data || []);
      setResources(resList.data || []); setRoomDoctors(resRooms.data || []);
      setLastRefresh(new Date());
    } catch (e) { setError(e.message || "Erreur de chargement"); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  const fetchPatients = useCallback(async () => {
    setPatientsLoading(true);
    try {
      const res = await patientsApi.list(patientPage, patientPagination.limit, patientSearch);
      setPatients(res.data || []);
      setPatientPagination((prev) => ({ ...prev, total: res.pagination?.total || 0, pages: res.pagination?.pages || 1, page: res.pagination?.page || patientPage, limit: res.pagination?.limit || prev.limit }));
    } catch (e) { showToast(e.message || "Erreur de chargement des patients", "error"); }
    finally { setPatientsLoading(false); }
  }, [patientPage, patientPagination.limit, patientSearch, showToast]);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  useEffect(() => {
    const t = setTimeout(() => { setPatientPage(1); setPatientSearch(patientSearchInput.trim()); }, 350);
    return () => clearTimeout(t);
  }, [patientSearchInput]);
  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  const activeUsers = users.filter((u) => u.is_active);
  const staffOnline = staff.filter((s) => s.is_available);
  const staffByRole = staff.reduce((acc, s) => { const role = s.roles?.[0] || "Autre"; if (!acc[role]) acc[role] = []; acc[role].push(s); return acc; }, {});

  const handleSavePatient = async (payload) => {
    setPatientSaving(true);
    try {
      if (editingPatient) { await patientsApi.update(editingPatient.id, payload); showToast("Patient mis à jour"); }
      else { await patientsApi.create(payload); showToast("Patient ajouté"); }
      setPatientModalOpen(false); setEditingPatient(null);
      await fetchPatients(); await fetchAll(true);
    } catch (e) { showToast(e.message || "Erreur de sauvegarde", "error"); }
    finally { setPatientSaving(false); }
  };

  const handleOpenHistory = async (patient) => {
    setHistoryPatient(patient); setHistoryRows([]); setHistoryOpen(true); setHistoryLoading(true);
    try { const res = await patientsApi.history(patient.id); setHistoryRows(res.data || []); }
    catch (e) { showToast(e.message || "Erreur de chargement de l'historique", "error"); }
    finally { setHistoryLoading(false); }
  };

  const handleArchivePatient = async () => {
    if (!archiveTarget) return;
    setArchiveLoading(true);
    try { await patientsApi.remove(archiveTarget.id); showToast("Patient archivé"); setArchiveTarget(null); await fetchPatients(); await fetchAll(true); }
    catch (e) { showToast(e.message || "Erreur lors de l'archivage", "error"); }
    finally { setArchiveLoading(false); }
  };

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">

      {/* ── Toast notification ───────────────────────────────────────────── */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-xl border px-4 py-3 shadow-2xl text-[13px] font-semibold ${toast.type === "success" ? "bg-[#f0fdf4] border-[#86efac] text-[#166534]" : "bg-error-container border-error/30 text-error"}`}>
          {icon(toast.type === "success" ? "check_circle" : "error","text-[16px]")} {toast.msg}
        </div>
      )}

      {/* ── Modals ──────────────────────────────────────────────────────── */}
      <PatientFormModal open={patientModalOpen} patient={editingPatient} onClose={() => { setPatientModalOpen(false); setEditingPatient(null); }} onSave={handleSavePatient} saving={patientSaving} />
      <PatientHistoryModal open={historyOpen} onClose={() => { setHistoryOpen(false); setHistoryPatient(null); setHistoryRows([]); }} patient={historyPatient} loading={historyLoading} history={historyRows} />
      <ConfirmDialog open={!!archiveTarget} title="Archiver ce patient ?" message={archiveTarget ? `${archiveTarget.first_name} ${archiveTarget.last_name} sera retiré de la liste active.` : ""} onCancel={() => setArchiveTarget(null)} onConfirm={handleArchivePatient} loading={archiveLoading} />

      {/* ── Page header ─────────────────────────────────────────────────── */}
      <section className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-[32px] font-bold text-primary tracking-tight leading-none mb-1">Administration</h2>
          <p className="text-[14px] text-on-surface-variant">Pilotage et configuration du système PICU</p>
        </div>
        <button onClick={() => { fetchAll(true); fetchPatients(); }} disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-outline-variant bg-surface-container-lowest text-[13px] font-semibold text-on-surface hover:bg-surface-container-low disabled:opacity-50 transition-colors shadow-sm">
          <span className={`material-symbols-outlined text-[16px] ${refreshing ? "animate-spin" : ""}`}>refresh</span>
          {refreshing ? "Actualisation…" : "Actualiser"}
        </button>
      </section>

      {/* ── Error banner ────────────────────────────────────────────────── */}
      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-error/30 bg-error-container p-4 text-[13px] text-error">
          {icon("error","text-[20px] shrink-0 mt-0.5")}
          <div className="flex-1">
            <p className="font-bold">Erreur de chargement</p>
            <p className="mt-0.5 opacity-80">{error}</p>
          </div>
          <button onClick={() => fetchAll()} className="rounded-lg border border-error/30 bg-white px-3 py-1.5 text-[11px] font-bold hover:bg-error-container transition-colors">Réessayer</button>
        </div>
      )}

      {/* ── System KPI row ───────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi iconName="dns" iconClass="text-secondary" label="Serveur" loading={loading}
          value={health?.status === "healthy" ? "Connecté" : "Hors ligne"}
          sub={<>{icon("schedule","text-[12px]")} {debug?.server?.uptime ? `Uptime: ${Math.floor(debug.server.uptime / 60)}min` : "—"}</>}
          pill={health?.status === "healthy" ? "text-[#166534] font-semibold bg-[#dcfce7]" : "text-error font-semibold bg-error-container"} />
        <Kpi iconName="storage" iconClass="text-[#0ea5e9]" label="Base de données" loading={loading}
          value={health?.database === "connected" ? "Connectée" : "Déconnectée"}
          sub={<>{icon("speed","text-[12px]")} {debug?.database?.responseTime || "—"}</>}
          pill={health?.database === "connected" ? "text-[#166634] font-semibold bg-[#dcfce7]" : "text-error font-semibold bg-error-container"} />
        <Kpi iconName="wifi" iconClass="text-[#10b981]" label="Socket.IO" loading={loading}
          value={debug?.socketio?.connected_clients ?? "—"}
          sub={<>{icon("devices","text-[12px]")} clients connectés</>} />
        <Kpi iconName="schedule" iconClass="text-[#f59e0b]" label="Dernière actualisation" loading={loading}
          value={lastRefresh.toLocaleTimeString("fr-FR")}
          sub={<>{icon("sync","text-[12px]")} temps réel</>} />
      </section>

      {/* ── Counts KPI row ───────────────────────────────────────────────── */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi iconName="group" iconClass="text-secondary" label="Total utilisateurs" loading={loading}
          value={users.length} sub={<>{icon("person_check","text-[12px]")} {activeUsers.length} actifs</>} />
        <Kpi iconName="badge" iconClass="text-[#14b8a6]" label="Patients enregistrés" loading={patientsLoading}
          value={patientPagination.total} sub={<>{icon("visibility","text-[12px]")} {patients.length} affichés</>} />
        <Kpi iconName="stethoscope" iconClass="text-[#06b6d4]" label="Visites actives" loading={loading}
          value={stats?.active_visits ?? "—"} sub={<>{icon("schedule","text-[12px]")} En cours</>} />
        <Kpi iconName="bed" iconClass="text-[#f97316]" label="Ressources disponibles" loading={loading}
          value={stats?.available_resources ?? "—"} sub={<>{icon("meeting_room","text-[12px]")} Lits & salles</>} />
      </section>

      {/* ── System health + Staff panel ──────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

        {/* System health */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-outline-variant bg-surface-container-low">
            <h3 className="text-[15px] font-bold text-primary flex items-center gap-2">{icon("monitor_heart","text-[18px]")} Santé du système</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">Statut des services en temps réel</p>
          </div>
          <div className="p-4 space-y-2">
            <HealthBadge ok={health?.status === "healthy"} label="Serveur HTTP" />
            <HealthBadge ok={health?.database === "connected"} label="Base de données PostgreSQL" />
            <HealthBadge ok={debug?.socketio?.connected_clients >= 0} label="Socket.IO" />
            <HealthBadge ok={debug?.database?.pool?.totalCount > 0} label="Pool de connexions" />
          </div>
        </div>

        {/* Staff online */}
        <div className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-outline-variant bg-surface-container-low">
            <h3 className="text-[15px] font-bold text-primary flex items-center gap-2">
              {icon("groups","text-[18px]")} Personnel en ligne
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#166534]">{staffOnline.length}/{staff.length}</span>
            </h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">{staffOnline.length} disponibles sur {staff.length}</p>
          </div>
          <div className="p-4">
            {loading ? (
              <div className="space-y-2">{[1,2,3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
            ) : staff.length === 0 ? (
              <div className="text-center py-6 text-on-surface-variant">
                <span className="material-symbols-outlined text-[36px] opacity-40 block mb-2">person_off</span>
                <p className="text-[13px]">Aucun personnel enregistré</p>
              </div>
            ) : (
              <div className="space-y-4">
                {Object.entries(staffByRole).map(([role, members]) => (
                  <div key={role}>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant mb-2">{role}</div>
                    <div className="flex flex-wrap gap-2">
                      {members.map((m) => (
                        <span key={m.id} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${m.is_available ? "bg-[#f0fdf4] text-[#166534] ring-1 ring-[#86efac]" : "bg-surface-container text-on-surface-variant ring-1 ring-outline-variant"}`}>
                          <span className={`h-2 w-2 rounded-full ${m.is_available ? "bg-[#22c55e]" : "bg-outline"}`} />
                          {m.first_name} {m.last_name}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Resources section ────────────────────────────────────────────── */}
      <div>
        <ResourcesSection resources={resources} roomDoctors={roomDoctors} refetch={fetchAll} addToast={showToast} />
      </div>

      {/* ── Patient management ───────────────────────────────────────────── */}
      <section className="bg-surface-container-lowest rounded-xl border border-outline-variant shadow-sm overflow-hidden">
        <div className="px-4 py-3 border-b border-outline-variant bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-bold text-primary flex items-center gap-2">{icon("badge","text-[18px]")} Gestion des patients</h3>
            <p className="text-[11px] text-on-surface-variant mt-0.5">Consulter, ajouter, modifier et archiver les patients actifs</p>
          </div>
          <button onClick={() => { setEditingPatient(null); setPatientModalOpen(true); }}
            className="inline-flex items-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-[13px] font-bold text-white shadow-sm hover:opacity-90 transition-opacity shrink-0">
            {icon("person_add","text-[16px]")} Ajouter
          </button>
        </div>
        <div className="p-4 space-y-4">
          {/* Search */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="relative flex-1">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-[16px] text-on-surface-variant">search</span>
              <input value={patientSearchInput} onChange={(e) => setPatientSearchInput(e.target.value)}
                placeholder="Rechercher par nom, CIN ou téléphone..."
                className="w-full rounded-xl border border-outline-variant py-2.5 pl-9 pr-4 text-[13px] outline-none focus:border-secondary focus:ring-2 focus:ring-secondary/20 bg-surface-container-lowest" />
            </div>
            <span className="text-[12px] font-semibold text-on-surface-variant shrink-0">{patientPagination.total} patients</span>
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border border-outline-variant">
            <table className="w-full text-left">
              <thead className="bg-surface-container-low text-[11px] uppercase tracking-wider text-on-surface-variant">
                <tr>
                  {["Patient","CIN","Téléphone","Créé le","Actions"].map((h, i) => (
                    <th key={h} className={`px-4 py-3 ${i === 4 ? "text-right" : ""}`}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {patientsLoading ? (
                  <tr><td colSpan="5" className="px-4 py-8">
                    <div className="space-y-2">{[1,2,3].map((i) => <Skeleton key={i} className="h-8 w-full" />)}</div>
                  </td></tr>
                ) : patients.length === 0 ? (
                  <tr><td colSpan="5" className="px-4 py-10 text-center text-[13px] text-on-surface-variant">Aucun patient trouvé.</td></tr>
                ) : patients.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-container-low transition-colors">
                    <td className="px-4 py-3">
                      <div className="text-[13px] font-semibold text-primary">{p.first_name} {p.last_name}</div>
                      <div className="text-[11px] text-on-surface-variant">ID #{p.id}</div>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-on-surface-variant">{p.national_id || "—"}</td>
                    <td className="px-4 py-3 text-[13px] text-on-surface-variant">{p.phone || "—"}</td>
                    <td className="px-4 py-3 text-[13px] text-on-surface-variant">{p.created_at ? new Date(p.created_at).toLocaleDateString("fr-FR") : "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => handleOpenHistory(p)}
                          className="rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 py-1.5 text-[11px] font-semibold text-on-surface-variant hover:bg-surface-container transition-colors">
                          Historique
                        </button>
                        <button onClick={() => { setEditingPatient(p); setPatientModalOpen(true); }}
                          className="rounded-lg border border-secondary/30 bg-[#eef2ff] px-2.5 py-1.5 text-[11px] font-semibold text-secondary hover:bg-secondary/10 transition-colors">
                          Modifier
                        </button>
                        <button onClick={() => setArchiveTarget(p)}
                          className="rounded-lg border border-error/30 bg-error-container px-2.5 py-1.5 text-[11px] font-semibold text-error hover:bg-error/10 transition-colors">
                          Archiver
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {patientPagination.pages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-[12px] text-on-surface-variant">Page {patientPagination.page} sur {patientPagination.pages}</span>
              <div className="flex gap-2">
                <button disabled={patientPage <= 1} onClick={() => setPatientPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-[12px] font-semibold text-on-surface-variant hover:bg-surface-container disabled:opacity-40 transition-colors">
                  {icon("chevron_left","text-[14px]")} Précédent
                </button>
                <button disabled={patientPage >= patientPagination.pages} onClick={() => setPatientPage((p) => Math.min(patientPagination.pages, p + 1))}
                  className="rounded-lg border border-outline-variant bg-surface-container-lowest px-3 py-1.5 text-[12px] font-semibold text-on-surface-variant hover:bg-surface-container disabled:opacity-40 transition-colors">
                  Suivant {icon("chevron_right","text-[14px]")}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── Debug panel ─────────────────────────────────────────────────── */}
      {debug && (
        <details className="rounded-xl border border-outline-variant bg-surface-container-lowest">
          <summary className="cursor-pointer px-5 py-3 text-[13px] font-semibold text-on-surface-variant hover:bg-surface-container-low rounded-xl flex items-center gap-2">
            {icon("bug_report","text-[16px]")} Informations de débogage
          </summary>
          <div className="border-t border-outline-variant px-5 py-4">
            <pre className="overflow-auto text-[11px] text-on-surface-variant max-h-96 font-mono">{JSON.stringify(debug, null, 2)}</pre>
          </div>
        </details>
      )}
    </div>
  );
}
