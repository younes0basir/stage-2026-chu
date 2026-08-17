import { useState, useEffect, useCallback } from "react";
import { consultationsApi, visitsApi, zonesApi } from "../../services/api";
import { Btn, Card, SectionHead, StatCard, Empty, Spinner } from "../../components/common";

const inputStyle = {
  width: "100%",
  padding: "10px 14px",
  borderRadius: 8,
  border: "1px solid #d1d5db",
  outline: "none",
  fontSize: 13,
  background: "#fff",
  fontFamily: "inherit",
  boxSizing: "border-box",
  marginTop: 4,
};

export default function DoctorConsultationsView({ addToast, refetch, users }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [items, setItems] = useState([]);
  const [zones, setZones] = useState([]);
  const [filter, setFilter] = useState("all");
  const [nurseFilter, setNurseFilter] = useState("all");
  const [endBusyId, setEndBusyId] = useState(null);
  const [reassignBusyId, setReassignBusyId] = useState(null);
  const [drafts, setDrafts] = useState({});

  const loadConsultations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [activeRes, endedRes] = await Promise.all([
        consultationsApi.mine("active"),
        consultationsApi.mine("ended"),
      ]);

      const merged = [
        ...(activeRes.data || []).map((c) => ({ ...c, _state: "active" })),
        ...(endedRes.data || []).map((c) => ({ ...c, _state: "ended" })),
      ].sort((a, b) => {
        const aTs = new Date(a.started_at || 0).getTime();
        const bTs = new Date(b.started_at || 0).getTime();
        return bTs - aTs;
      });

      setItems(merged);
    } catch (e) {
      setError(e.message || "Erreur de chargement des consultations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConsultations();
  }, [loadConsultations]);

  useEffect(() => {
    zonesApi
      .list()
      .then((res) => setZones(res.data || []))
      .catch(() => setZones([]));
  }, []);

  const activeCount = items.filter((c) => c._state === "active").length;
  const endedCount = items.filter((c) => c._state === "ended").length;

  const filtered = items.filter((c) => {
    if (filter === "active") return c._state === "active";
    if (filter === "ended") return c._state === "ended";
    if (nurseFilter !== "all" && c.nurse_id != nurseFilter) return false;
    return true;
  });

  async function reassignConsultation(c) {
    const d = drafts[c.id] || {};
    if (!d.reassign_zone_id) {
      addToast("Veuillez sélectionner la spécialité cible", "error");
      return;
    }
    if (!d.reassign_reason?.trim()) {
      addToast("Le motif de réaffectation est obligatoire", "error");
      return;
    }

    setReassignBusyId(c.id);
    try {
      await visitsApi.transfer(c.visit_id, {
        target_zone_id: Number(d.reassign_zone_id),
        reason: d.reassign_reason.trim(),
      });
      const zoneName =
        zones.find((z) => z.id === Number(d.reassign_zone_id))?.name ||
        "nouvelle zone";
      addToast(
        `${c.patient_first_name} ${c.patient_last_name} réaffecté(e) vers ${zoneName}`,
      );
      await loadConsultations();
      await refetch?.();
    } catch (e) {
      addToast(e.message || "Erreur de réaffectation", "error");
    } finally {
      setReassignBusyId(null);
    }
  }

  async function endConsultation(c) {
    const d = drafts[c.id] || {};
    setEndBusyId(c.id);
    try {
      if (d.outcome === "transferred") {
        if (!d.reassign_zone_id) {
          addToast("Sélectionnez la zone de transfert", "error");
          return;
        }
        if (!d.reassign_reason?.trim()) {
          addToast("Le motif de transfert est obligatoire", "error");
          return;
        }
        await visitsApi.transfer(c.visit_id, {
          target_zone_id: Number(d.reassign_zone_id),
          reason: d.reassign_reason.trim(),
        });
      } else {
        await consultationsApi.end(c.id, {
          diagnosis: d.diagnosis || null,
          notes: d.notes || null,
          outcome: d.outcome || "discharged",
          severity: d.severity || "moderate",
          follow_up_required: d.follow_up_required || false,
          follow_up_date: d.follow_up_date || null,
          follow_up_notes: d.follow_up_notes || null,
        });
      }
      addToast(`Consultation #${c.id} clôturée`);
      await loadConsultations();
      await refetch?.();
    } catch (e) {
      addToast(e.message || "Erreur de clôture", "error");
    } finally {
      setEndBusyId(null);
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <Card>
        <SectionHead badge={`${items.length} consultations`}>
          🩺 Consultations médecin
        </SectionHead>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
            gap: 10,
            marginBottom: 12,
          }}
        >
          <StatCard
            label="Actives"
            value={activeCount}
            icon="🟢"
            color="#10b981"
          />
          <StatCard
            label="Terminées"
            value={endedCount}
            icon="✅"
            color="#6366f1"
          />
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Btn
            size="sm"
            variant={filter === "all" ? "primary" : "ghost"}
            onClick={() => setFilter("all")}
          >
            Toutes
          </Btn>
          <Btn
            size="sm"
            variant={filter === "active" ? "primary" : "ghost"}
            onClick={() => setFilter("active")}
          >
            Actives
          </Btn>
          <Btn
            size="sm"
            variant={filter === "ended" ? "primary" : "ghost"}
            onClick={() => setFilter("ended")}
          >
            Terminées
          </Btn>
        </div>
      </Card>

      <Card>
        {loading ? (
          <Spinner />
        ) : error ? (
          <Empty icon="⚠️" msg={error} />
        ) : filtered.length === 0 ? (
          <Empty icon="📭" msg="Aucune consultation pour ce filtre" />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map((c) => {
              const draft = drafts[c.id] || {};
              const active = c._state === "active";
              const showReassignFields =
                active || draft.outcome === "transferred";

              return (
                <div
                  key={c.id}
                  style={{
                    border: "1px solid #e5e7eb",
                    borderRadius: 10,
                    padding: 12,
                    background: active ? "#f0fdf4" : "#fafafa",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: 10,
                      alignItems: "center",
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: "#111827",
                        }}
                      >
                        {c.patient_first_name} {c.patient_last_name}
                        {c.visit_code ? ` · #${c.visit_code}` : ""}
                      </div>
                      <div style={{ fontSize: 11, color: "#6b7280" }}>
                        {c.zone_name || "Zone non définie"}
                        {c.resource_name ? ` · ${c.resource_name}` : ""}
                        {c.started_at
                          ? ` · début ${new Date(c.started_at).toLocaleString("fr-FR")}`
                          : ""}
                        {c.ended_at
                          ? ` · fin ${new Date(c.ended_at).toLocaleString("fr-FR")}`
                          : ""}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: 10,
                        fontWeight: 700,
                        padding: "3px 8px",
                        borderRadius: 999,
                        border: "1px solid",
                        borderColor: active ? "#86efac" : "#d1d5db",
                        background: active ? "#dcfce7" : "#f3f4f6",
                        color: active ? "#166534" : "#4b5563",
                      }}
                    >
                      {active ? "En cours" : "Terminée"}
                    </span>
                  </div>

                  {active && (
                    <div
                      style={{
                        marginTop: 10,
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Diagnostic (optionnel)"
                        value={draft.diagnosis || ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [c.id]: {
                              ...prev[c.id],
                              diagnosis: e.target.value,
                            },
                          }))
                        }
                        style={{ ...inputStyle, marginTop: 0 }}
                      />
                      <textarea
                        placeholder="Notes de consultation (optionnel)"
                        value={draft.notes || ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [c.id]: { ...prev[c.id], notes: e.target.value },
                          }))
                        }
                        rows={2}
                        style={{
                          ...inputStyle,
                          marginTop: 0,
                          resize: "vertical",
                        }}
                      />
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <div style={{ flex: 1, minWidth: 120 }}>
                          <label style={{ fontSize: 11, fontWeight: 600, color: "#374151" }}>Issue:</label>
                          <select
                            value={draft.outcome || "discharged"}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [c.id]: { ...prev[c.id], outcome: e.target.value },
                              }))
                            }
                            style={inputStyle}
                          >
                            <option value="ongoing">En cours</option>
                            <option value="discharged">Sortie</option>
                            <option value="admitted">Hospitalisation</option>
                            <option value="transferred">Transfert</option>
                            <option value="referred">Réorientation</option>
                            <option value="deceased">Décès</option>
                          </select>
                        </div>
                        <div style={{ flex: 1, minWidth: 120 }}>
                          <label style={{ fontSize: 11, fontWeight: 600, color: "#374151" }}>Gravité:</label>
                          <select
                            value={draft.severity || "moderate"}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [c.id]: { ...prev[c.id], severity: e.target.value },
                              }))
                            }
                            style={inputStyle}
                          >
                            <option value="mild">Légère</option>
                            <option value="moderate">Modérée</option>
                            <option value="severe">Sévère</option>
                            <option value="critical">Critique</option>
                          </select>
                        </div>
                      </div>

                      {showReassignFields && (
                        <div
                          style={{
                            padding: 10,
                            borderRadius: 8,
                            border: "1px solid #fde68a",
                            background: "#fffbeb",
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                        >
                          <div style={{ fontSize: 12, fontWeight: 700, color: "#92400e" }}>
                            Réaffectation spécialité
                          </div>
                          <select
                            value={draft.reassign_zone_id || ""}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [c.id]: {
                                  ...prev[c.id],
                                  reassign_zone_id: e.target.value,
                                },
                              }))
                            }
                            style={inputStyle}
                          >
                            <option value="">— Choisir une zone —</option>
                            {zones
                              .filter((z) => z.id !== c.zone_id)
                              .map((z) => (
                                <option key={z.id} value={z.id}>
                                  {z.name}
                                </option>
                              ))}
                          </select>
                          <textarea
                            placeholder="Motif de réaffectation (obligatoire)"
                            value={draft.reassign_reason || ""}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [c.id]: {
                                  ...prev[c.id],
                                  reassign_reason: e.target.value,
                                },
                              }))
                            }
                            rows={2}
                            style={{ ...inputStyle, marginTop: 0, resize: "vertical" }}
                          />
                        </div>
                      )}

                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <input
                          type="checkbox"
                          id={`followup-${c.id}`}
                          checked={draft.follow_up_required || false}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [c.id]: { ...prev[c.id], follow_up_required: e.target.checked },
                            }))
                          }
                          style={{ width: 16, height: 16 }}
                        />
                        <label htmlFor={`followup-${c.id}`} style={{ fontSize: 12, color: "#374151" }}>
                          Suivi requis
                        </label>
                        {draft.follow_up_required && (
                          <input
                            type="date"
                            value={draft.follow_up_date || ""}
                            onChange={(e) =>
                              setDrafts((prev) => ({
                                ...prev,
                                [c.id]: { ...prev[c.id], follow_up_date: e.target.value },
                              }))
                            }
                            style={{ ...inputStyle, marginTop: 0, width: 140 }}
                          />
                        )}
                      </div>
                      {draft.follow_up_required && (
                        <input
                          type="text"
                          placeholder="Notes de suivi (optionnel)"
                          value={draft.follow_up_notes || ""}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [c.id]: { ...prev[c.id], follow_up_notes: e.target.value },
                            }))
                          }
                          style={inputStyle}
                        />
                      )}
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "flex-end",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <Btn
                          variant="warning"
                          size="sm"
                          onClick={() => reassignConsultation(c)}
                          loading={reassignBusyId === c.id}
                        >
                          Réaffecter spécialité
                        </Btn>
                        <Btn
                          variant="danger"
                          size="sm"
                          onClick={() => endConsultation(c)}
                          loading={endBusyId === c.id}
                        >
                          ✅ Clôturer la consultation
                        </Btn>
                      </div>
                    </div>
                  )}

                  {!active && (
                    <>
                      {c.diagnosis && (
                        <div
                          style={{ marginTop: 8, fontSize: 11, color: "#374151" }}
                        >
                          <strong>Diagnostic:</strong> {c.diagnosis}
                        </div>
                      )}
                      {c.outcome && (
                        <div style={{ marginTop: 4, fontSize: 11, color: "#374151" }}>
                          <strong>Issue:</strong> {c.outcome}
                        </div>
                      )}
                      {c.severity && (
                        <div style={{ marginTop: 4, fontSize: 11, color: "#374151" }}>
                          <strong>Gravité:</strong> {c.severity}
                        </div>
                      )}
                      {c.nurse_first_name && (
                        <div style={{ marginTop: 4, fontSize: 11, color: "#6b7280" }}>
                          <strong>Infirmière:</strong> {c.nurse_first_name} {c.nurse_last_name}
                        </div>
                      )}
                      {c.follow_up_required && (
                        <div style={{ marginTop: 4, fontSize: 11, color: "#059669" }}>
                          <strong>📅 Suivi requis:</strong> {c.follow_up_date || "Date non définie"}
                          {c.follow_up_notes && ` - ${c.follow_up_notes}`}
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
