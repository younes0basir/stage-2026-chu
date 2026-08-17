import { useState, useEffect, useCallback } from "react";
import {
  zonesApi,
  symptomsApi,
  auditApi,
  rolesApi,
  usersApi,
  patientsApi,
} from "../../services/api";

function Skeleton({ className = "" }) {
  return (
    <div className={`animate-pulse rounded-lg bg-gray-200 ${className}`} />
  );
}

function Tab({ label, count, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex items-center gap-2 px-5 py-3 text-sm font-semibold transition-all ${
        active ? "text-indigo-600" : "text-gray-500 hover:text-gray-700"
      }`}
    >
      {label}
      {count !== undefined && (
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
            active
              ? "bg-indigo-100 text-indigo-600"
              : "bg-gray-100 text-gray-500"
          }`}
        >
          {count}
        </span>
      )}
      {active && (
        <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500 rounded-full" />
      )}
    </button>
  );
}

function ZonesTab() {
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  };

  const fetchZones = useCallback(async () => {
    setLoading(true);
    try {
      const res = await zonesApi.list();
      setZones(res.data || []);
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchZones();
  }, [fetchZones]);

  function startEdit(zone) {
    setEditingId(zone.id);
    setEditForm({
      name: zone.name,
      capacity: zone.capacity,
      description: zone.description || "",
    });
  }

  async function saveEdit(id) {
    try {
      await zonesApi.update(id, editForm);
      showToast("Zone mise à jour");
      setEditingId(null);
      fetchZones();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-xl border px-4 py-3 shadow-2xl animate-slideUp ${
            toast.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="text-sm font-medium">
            {toast.type === "success" ? "✅ " : "❌ "}
            {toast.msg}
          </span>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : zones.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-sm text-gray-400">
          <span className="mb-3 text-4xl">🏥</span>
          <p>Aucune zone trouvée</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {zones.map((zone) => {
            const satRate =
              zone.capacity > 0
                ? Math.min(
                    ((zone.current_patients || 0) / zone.capacity) * 100,
                    100,
                  )
                : 0;
            const satColor =
              satRate >= 90
                ? "#ef4444"
                : satRate >= 70
                  ? "#f97316"
                  : satRate >= 50
                    ? "#eab308"
                    : "#10b981";

            return editingId === zone.id ? (
              <div
                key={zone.id}
                className="rounded-xl border-2 border-indigo-200 bg-indigo-50/50 p-5 transition-all"
              >
                <div className="space-y-3">
                  <input
                    value={editForm.name}
                    onChange={(e) =>
                      setEditForm({ ...editForm, name: e.target.value })
                    }
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
                  />
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-500">
                      Capacité
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={editForm.capacity}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          capacity: parseInt(e.target.value) || 1,
                        })
                      }
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-gray-500">
                      Description
                    </label>
                    <textarea
                      value={editForm.description}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          description: e.target.value,
                        })
                      }
                      className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100 resize-none"
                      rows={2}
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => saveEdit(zone.id)}
                      className="rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600 transition-all"
                    >
                      Sauvegarder
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-all"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div
                key={zone.id}
                className="group rounded-xl border border-gray-200 bg-white p-5 transition-all hover:shadow-md hover:-translate-y-0.5"
              >
                <div className="mb-3 flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-gray-900">
                      {zone.name}
                    </h4>
                    {zone.description && (
                      <p className="mt-0.5 text-xs text-gray-400">
                        {zone.description}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => startEdit(zone)}
                    className="rounded-lg p-1.5 text-gray-300 opacity-0 transition-all hover:bg-gray-100 hover:text-gray-600 group-hover:opacity-100"
                  >
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                      />
                    </svg>
                  </button>
                </div>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="text-gray-500">
                    Capacité:{" "}
                    <strong className="text-gray-700">{zone.capacity}</strong>
                  </span>
                  <span className="font-semibold" style={{ color: satColor }}>
                    {satRate.toFixed(0)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${satRate}%`, background: satColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SymptomsTab() {
  const [symptoms, setSymptoms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  };

  const fetchSymptoms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await symptomsApi.list(categoryFilter);
      setSymptoms(res.data || []);
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    fetchSymptoms();
  }, [fetchSymptoms]);

  const categories = [
    ...new Set(symptoms.map((s) => s.category).filter(Boolean)),
  ];

  const filtered = symptoms.filter(
    (s) => !search || s.name?.toLowerCase().includes(search.toLowerCase()),
  );

  const grouped = {};
  filtered.forEach((s) => {
    const cat = s.category || "Autres";
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push(s);
  });

  async function addSymptom(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    try {
      await symptomsApi.create({
        name: newName.trim(),
        category: newCategory.trim() || null,
      });
      showToast("Symptôme ajouté");
      setNewName("");
      fetchSymptoms();
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setAdding(false);
    }
  }

  async function removeSymptom(id) {
    try {
      await symptomsApi.remove(id);
      showToast("Symptôme supprimé");
      fetchSymptoms();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-xl border px-4 py-3 shadow-2xl animate-slideUp ${
            toast.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="text-sm font-medium">
            {toast.type === "success" ? "✅ " : "❌ "}
            {toast.msg}
          </span>
        </div>
      )}

      <form
        onSubmit={addSymptom}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-gray-200 bg-gray-50/50 p-4"
      >
        <div className="flex-1 min-w-[200px]">
          <label className="mb-1 block text-xs font-semibold text-gray-500">
            Nom du symptôme
          </label>
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="ex: Douleur thoracique"
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
          />
        </div>
        <div className="w-44">
          <label className="mb-1 block text-xs font-semibold text-gray-500">
            Catégorie
          </label>
          <input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder="ex: Cardiologie"
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
          />
        </div>
        <button
          type="submit"
          disabled={adding || !newName.trim()}
          className="rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white transition-all hover:bg-indigo-600 disabled:opacity-50"
        >
          {adding ? "Ajout…" : "+ Ajouter"}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <svg
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un symptôme…"
            className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
        >
          <option value="">Toutes catégories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-sm text-gray-400">
          <span className="mb-3 text-4xl">🩺</span>
          <p>Aucun symptôme trouvé</p>
          <p className="mt-1 text-xs">
            Ajoutez un symptôme avec le formulaire ci-dessus
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([category, items]) => (
            <div key={category}>
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">
                {category} ({items.length})
              </h4>
              <div className="flex flex-wrap gap-2">
                {items.map((s) => (
                  <div
                    key={s.id}
                    className="group inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm transition-all hover:border-gray-300 hover:shadow-sm"
                  >
                    <span className="text-gray-700">{s.name}</span>
                    <button
                      onClick={() => removeSymptom(s.id)}
                      className="rounded-full p-0.5 text-gray-300 opacity-0 transition-all hover:bg-red-50 hover:text-red-500 group-hover:opacity-100"
                    >
                      <svg
                        className="h-3.5 w-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function AuditLogsTab() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [filters, setFilters] = useState({
    start_date: "",
    end_date: "",
    action: "",
  });
  const [users, setUsers] = useState([]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await auditApi.list({ page, limit: 25, ...filters });
      setLogs(res.data || []);
      if (res.pagination) {
        setTotalPages(res.pagination.pages);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, [page, filters]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    usersApi
      .list({ limit: 1000 })
      .then((r) => setUsers(r.data || []))
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-gray-50/50 p-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-500">
            Du
          </label>
          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => {
              setFilters({ ...filters, start_date: e.target.value });
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-500">
            Au
          </label>
          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => {
              setFilters({ ...filters, end_date: e.target.value });
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-500">
            Action
          </label>
          <select
            value={filters.action}
            onChange={(e) => {
              setFilters({ ...filters, action: e.target.value });
              setPage(1);
            }}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
          >
            <option value="">Toutes</option>
            {[
              "INSERT",
              "UPDATE",
              "DELETE",
              "arrival",
              "nurse_triage",
              "ai_triage",
              "status_change",
              "consultation_start",
              "consultation_end",
              "discharge",
              "transfer",
            ].map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={() => {
            setFilters({ start_date: "", end_date: "", action: "" });
            setPage(1);
          }}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition-all"
        >
          Réinitialiser
        </button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="min-w-full divide-y divide-gray-100 text-sm">
          <thead>
            <tr className="bg-gray-50/80">
              {["Date", "Utilisateur", "Action", "Table", "Enregistrement"].map(
                (h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-gray-500"
                  >
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-50">
            {loading ? (
              <tr>
                <td colSpan={5} className="p-8">
                  <Skeleton className="h-4 w-full" />
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-16 text-center text-sm text-gray-400"
                >
                  Aucun log trouvé
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr
                  key={log.id}
                  className="transition-colors hover:bg-gray-50/50"
                >
                  <td className="whitespace-nowrap px-4 py-3 text-gray-500">
                    {new Date(log.created_at).toLocaleString("fr-FR")}
                  </td>
                  <td className="px-4 py-3 font-medium text-gray-700">
                    {log.user_name || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                      {log.event_type || log.action}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                    {log.table_name || "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-500 font-mono text-xs">
                    {log.record_id || "—"}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition-all"
          >
            ← Précédent
          </button>
          <span className="text-xs text-gray-500">
            Page {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition-all"
          >
            Suivant →
          </button>
        </div>
      )}
    </div>
  );
}

function PatientsTab() {
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2500);
  };

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await patientsApi.list(page, 20, search, showInactive);
      setPatients(res.data || []);
      if (res.pagination) {
        setTotalPages(res.pagination.pages);
      }
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [page, search, showInactive]);

  useEffect(() => {
    fetchPatients();
  }, [fetchPatients]);

  async function archivePatient(p) {
    try {
      await patientsApi.remove(p.id);
      showToast("Patient archivé");
      fetchPatients();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  async function restorePatient(p) {
    try {
      await patientsApi.restore(p.id);
      showToast("Patient restauré");
      fetchPatients();
    } catch (e) {
      showToast(e.message, "error");
    }
  }

  async function viewHistory(p) {
    setSelectedPatient(p);
    setHistoryRows([]);
    setHistoryLoading(true);
    try {
      const res = await patientsApi.history(p.id);
      setHistoryRows(res.data || []);
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setHistoryLoading(false);
    }
  }

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("fr-FR");
  };

  return (
    <div className="space-y-4">
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-xl border px-4 py-3 shadow-2xl animate-slideUp ${
            toast.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <span className="text-sm font-medium">
            {toast.type === "success" ? "✅ " : "❌ "}
            {toast.msg}
          </span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-gray-50/50 p-4">
        <div className="relative flex-1 min-w-[200px]">
          <svg
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher par nom, CIN ou téléphone…"
            className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none transition-all focus:border-indigo-400 focus:ring-3 focus:ring-indigo-100"
          />
        </div>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={showInactive}
            onChange={(e) => {
              setShowInactive(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-gray-300 text-indigo-500 focus:ring-indigo-400"
          />
          <span className="text-sm text-gray-600">Inclure inactifs</span>
        </label>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-4">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-48" />
                <Skeleton className="h-3 w-32" />
              </div>
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
          ))}
        </div>
      ) : patients.length === 0 ? (
        <div className="flex flex-col items-center py-16 text-sm text-gray-400">
          <span className="mb-3 text-4xl">👤</span>
          <p>Aucun patient trouvé</p>
          <p className="mt-1 text-xs">
            Essayez de modifier vos critères de recherche
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-100 text-sm">
            <thead>
              <tr className="bg-gray-50/80">
                {[
                  "Patient",
                  "CIN",
                  "Âge",
                  "Téléphone",
                  "Adresse",
                  "Statut",
                  "Actions",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-gray-500"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {patients.map((p) => (
                <tr
                  key={p.id}
                  className="transition-colors hover:bg-gray-50/50"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold">
                        {(p.first_name?.[0] || "?").toUpperCase()}
                        {(p.last_name?.[0] || "").toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">
                          {p.first_name} {p.last_name}
                        </p>
                        <p className="text-xs text-gray-400">
                          Né(e) le {formatDate(p.birth_date)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-600 font-mono text-sm">
                    {p.national_id || "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {p.birth_date
                      ? `${Math.floor((Date.now() - new Date(p.birth_date).getTime()) / (365.25 * 24 * 60 * 60 * 1000))} ans`
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-gray-600">{p.phone || "—"}</td>
                  <td className="px-4 py-3 text-gray-500 text-xs max-w-xs truncate">
                    {p.address || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                        p.is_active !== false && p.is_deleted !== true
                          ? "bg-green-50 text-green-700 ring-1 ring-green-200"
                          : "bg-gray-100 text-gray-500 ring-1 ring-gray-200"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${p.is_active !== false && p.is_deleted !== true ? "bg-green-500" : "bg-gray-400"}`}
                      />
                      {p.is_active !== false && p.is_deleted !== true
                        ? "Actif"
                        : "Archivé"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {p.is_active !== false && p.is_deleted !== true ? (
                        <button
                          onClick={() => archivePatient(p)}
                          className="rounded-lg border border-red-200 px-2.5 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 transition-all"
                        >
                          Archiver
                        </button>
                      ) : (
                        <button
                          onClick={() => restorePatient(p)}
                          className="rounded-lg border border-green-200 px-2.5 py-1 text-[11px] font-semibold text-green-600 hover:bg-green-50 transition-all"
                        >
                          Restaurer
                        </button>
                      )}

                      <button
                        onClick={() => viewHistory(p)}
                        className="rounded-lg border border-gray-200 px-2.5 py-1 text-[11px] font-semibold text-gray-600 hover:bg-gray-50 transition-all"
                      >
                        Historique
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition-all"
          >
            ← Précédent
          </button>
          <span className="text-xs text-gray-500">
            Page {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-30 transition-all"
          >
            Suivant →
          </button>
        </div>
      )}

      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/20 backdrop-blur-sm"
            onClick={() => setSelectedPatient(null)}
          />
          <div className="relative w-full max-w-3xl rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl animate-slideUp max-h-[80vh] overflow-auto">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-gray-900">
                Détails du patient
              </h3>
              <button
                onClick={() => setSelectedPatient(null)}
                className="rounded-lg p-1 text-gray-400 hover:bg-gray-100"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-gray-500">
                  Prénom
                </label>
                <p className="mt-1 text-gray-900">
                  {selectedPatient.first_name}
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500">
                  Nom
                </label>
                <p className="mt-1 text-gray-900">
                  {selectedPatient.last_name}
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500">
                  CIN / ID National
                </label>
                <p className="mt-1 font-mono text-gray-900">
                  {selectedPatient.national_id || "—"}
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500">
                  Date de naissance
                </label>
                <p className="mt-1 text-gray-900">
                  {formatDate(selectedPatient.birth_date)}
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500">
                  Genre
                </label>
                <p className="mt-1 text-gray-900">
                  {selectedPatient.gender === "M"
                    ? "Masculin"
                    : selectedPatient.gender === "F"
                      ? "Féminin"
                      : "—"}
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500">
                  Téléphone
                </label>
                <p className="mt-1 text-gray-900">
                  {selectedPatient.phone || "—"}
                </p>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold text-gray-500">
                  Adresse
                </label>
                <p className="mt-1 text-gray-900">
                  {selectedPatient.address || "—"}
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500">
                  Statut
                </label>
                <p className="mt-1 text-gray-900">
                  {selectedPatient.is_active !== false &&
                  selectedPatient.is_deleted !== true ? (
                    <span className="font-medium text-green-600">Actif</span>
                  ) : (
                    <span className="font-medium text-gray-500">Archivé</span>
                  )}
                </p>
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500">
                  Créé le
                </label>
                <p className="mt-1 text-gray-900">
                  {formatDate(selectedPatient.created_at)}
                </p>
              </div>
            </div>

            <div className="mt-6 border-t border-gray-100 pt-4">
              <h4 className="mb-2 text-sm font-semibold text-gray-800">
                Historique des visites
              </h4>
              {historyLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-8 w-full" />
                  <Skeleton className="h-8 w-full" />
                </div>
              ) : historyRows.length === 0 ? (
                <p className="text-xs text-gray-500">
                  Aucune visite enregistrée.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-gray-100">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-gray-50 text-gray-500">
                      <tr>
                        <th className="px-3 py-2">Visite</th>
                        <th className="px-3 py-2">Statut</th>
                        <th className="px-3 py-2">Priorité</th>
                        <th className="px-3 py-2">Zone</th>
                        <th className="px-3 py-2">Arrivée</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {historyRows.map((v) => (
                        <tr key={v.id}>
                          <td className="px-3 py-2 font-medium text-gray-700">
                            #{v.id}
                          </td>
                          <td className="px-3 py-2 text-gray-600">
                            {v.status || "—"}
                          </td>
                          <td className="px-3 py-2 text-gray-600">
                            {v.triage_priority || "—"}
                          </td>
                          <td className="px-3 py-2 text-gray-600">
                            {v.zone_name || "—"}
                          </td>
                          <td className="px-3 py-2 text-gray-600">
                            {v.arrival_time
                              ? new Date(v.arrival_time).toLocaleString("fr-FR")
                              : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SystemConfigPage() {
  const [activeTab, setActiveTab] = useState(0);
  const tabs = [
    { label: "Zones", component: ZonesTab },
    { label: "Symptômes", component: SymptomsTab },
    { label: "Patients", component: PatientsTab },
    { label: "Audit Logs", component: AuditLogsTab },
  ];

  const TabComponent = tabs[activeTab].component;

  return (
    <div className="space-y-5 animate-fadeIn">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">⚙️ Configuration</h1>
        <p className="mt-1 text-sm text-gray-500">
          Gestion des zones, symptômes et logs d'audit
        </p>
      </div>

      <div className="flex border-b border-gray-200">
        {tabs.map((tab, i) => (
          <Tab
            key={tab.label}
            label={tab.label}
            active={activeTab === i}
            onClick={() => setActiveTab(i)}
          />
        ))}
      </div>

      <TabComponent />
    </div>
  );
}
