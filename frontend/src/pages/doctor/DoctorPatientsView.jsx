import { useState, useEffect } from "react";
import { visitsApi, zonesApi } from "../../services/api";
import { VISIT_STATUS_LABELS } from "../../utils/dataNormalization";
import { Btn, Card, SectionHead, Empty, PBadge, ConfirmDialog } from "../../components/common";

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

export default function DoctorPatientsView({ data, user, refetch, addToast }) {
  const [departId, setDepartId] = useState(null);
  const [reassignBusyId, setReassignBusyId] = useState(null);
  const [zones, setZones] = useState([]);
  const [reassignTarget, setReassignTarget] = useState(null);
  const visits = data.visits || [];

  useEffect(() => {
    zonesApi
      .list()
      .then((res) => setZones(res.data || []))
      .catch(() => setZones([]));
  }, []);

  async function discharge(v) {
    setDepartId(v.id);
    try {
      await visitsApi.departure(v.id);
      addToast(`Sortie de ${v.first_name} ${v.last_name} enregistrée`);
      await refetch();
    } catch (e) {
      addToast(e.message || "Erreur", "error");
    } finally {
      setDepartId(null);
    }
  }

  async function confirmReassign() {
    if (!reassignTarget) return;
    const { visit, targetZoneId, reason } = reassignTarget;
    if (!targetZoneId) {
      addToast("Veuillez sélectionner une spécialité", "error");
      return;
    }
    if (!reason.trim()) {
      addToast("Le motif de réaffectation est obligatoire", "error");
      return;
    }

    setReassignBusyId(visit.id);
    try {
      await visitsApi.transfer(visit.id, {
        target_zone_id: Number(targetZoneId),
        reason: reason.trim(),
      });
      const zoneName =
        zones.find((z) => z.id === Number(targetZoneId))?.name || "nouvelle zone";
      addToast(
        `${visit.first_name} ${visit.last_name} réaffecté(e) vers ${zoneName}`,
      );
      setReassignTarget(null);
      await refetch();
    } catch (e) {
      addToast(e.message || "Erreur de réaffectation", "error");
    } finally {
      setReassignBusyId(null);
    }
  }

  return (
    <>
      <Card>
        <SectionHead badge={`${visits.length} patients affectés`}>
          Mes patients d&apos;urgence actifs
        </SectionHead>
        {visits.length === 0 ? (
          <Empty
            icon="✅"
            msg="Aucun patient actif dans votre liste pour le moment"
          />
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {visits.map((v) => (
              <div
                key={v.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "10px 14px",
                  borderRadius: 10,
                  border: "1px solid #f3f4f6",
                  background: "#fafafa",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    minWidth: 0,
                  }}
                >
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: "50%",
                      background: "#10b981",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: 12,
                      fontWeight: 700,
                      color: "#fff",
                      flexShrink: 0,
                    }}
                  >
                    {(v.first_name?.[0] || "?").toUpperCase()}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{ fontSize: 13, fontWeight: 600, color: "#111827" }}
                    >
                      {v.first_name} {v.last_name}
                    </div>
                    <div style={{ fontSize: 11, color: "#9ca3af" }}>
                      {v.chief_complaint || "Motif non renseigné"}
                      {v.zone_name ? ` · ${v.zone_name}` : ""}
                    </div>
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    flexShrink: 0,
                    flexWrap: "wrap",
                    justifyContent: "flex-end",
                  }}
                >
                  {v.triage_priority && <PBadge priority={v.triage_priority} />}
                  <span
                    style={{
                      fontSize: 10,
                      fontWeight: 600,
                      padding: "2px 8px",
                      borderRadius: 20,
                      background:
                        v.status === "in_consultation" ? "#eff6ff" : "#f9fafb",
                      color:
                        v.status === "in_consultation" ? "#1d4ed8" : "#9ca3af",
                      border: `1px solid ${v.status === "in_consultation" ? "#bfdbfe" : "#e5e7eb"}`,
                    }}
                  >
                    {VISIT_STATUS_LABELS[v.status] || v.status || "Enregistré"}
                  </span>
                  <Btn
                    variant="warning"
                    size="sm"
                    onClick={() =>
                      setReassignTarget({
                        visit: v,
                        targetZoneId: "",
                        reason: "",
                      })
                    }
                    loading={reassignBusyId === v.id}
                  >
                    Réaffecter
                  </Btn>
                  <Btn
                    variant="danger"
                    size="sm"
                    onClick={() => discharge(v)}
                    loading={departId === v.id}
                  >
                    Sortie
                  </Btn>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <ConfirmDialog
        config={
          reassignTarget
            ? {
                title: "Réaffecter vers une autre spécialité",
                message: (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <p style={{ margin: 0, fontSize: 13, color: "#374151" }}>
                      Patient :{" "}
                      <strong>
                        {reassignTarget.visit.first_name}{" "}
                        {reassignTarget.visit.last_name}
                      </strong>
                      {reassignTarget.visit.zone_name
                        ? ` (actuellement : ${reassignTarget.visit.zone_name})`
                        : ""}
                    </p>
                    <div>
                      <label
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: "#374151",
                        }}
                      >
                        Nouvelle spécialité / zone
                      </label>
                      <select
                        value={reassignTarget.targetZoneId}
                        onChange={(e) =>
                          setReassignTarget((prev) => ({
                            ...prev,
                            targetZoneId: e.target.value,
                          }))
                        }
                        style={inputStyle}
                      >
                        <option value="">— Choisir une zone —</option>
                        {zones
                          .filter((z) => z.id !== reassignTarget.visit.zone_id)
                          .map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.name}
                            </option>
                          ))}
                      </select>
                    </div>
                    <div>
                      <label
                        style={{
                          fontSize: 11,
                          fontWeight: 600,
                          color: "#374151",
                        }}
                      >
                        Motif de réaffectation (obligatoire)
                      </label>
                      <textarea
                        value={reassignTarget.reason}
                        onChange={(e) =>
                          setReassignTarget((prev) => ({
                            ...prev,
                            reason: e.target.value,
                          }))
                        }
                        rows={3}
                        placeholder="Ex. erreur d'affectation IA — orientation chirurgicale requise"
                        style={{ ...inputStyle, resize: "vertical" }}
                      />
                    </div>
                  </div>
                ),
                confirmLabel: "Confirmer la réaffectation",
                variant: "warning",
                onConfirm: confirmReassign,
              }
            : null
        }
        onClose={() => setReassignTarget(null)}
      />
    </>
  );
}
