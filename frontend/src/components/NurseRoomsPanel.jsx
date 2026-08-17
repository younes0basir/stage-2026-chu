/**
 * NurseRoomsPanel.jsx
 * Nurse-focused rooms, beds and patient assignment panel.
 *
 * Features
 * ────────
 * • Quick stats: free beds / rooms / emergency spaces / patients to place
 * • Zone filter pills
 * • Room cards with occupancy bar + staff badges (always expanded)
 * • Per-bed inline assignment: pick a waiting patient → confirm
 * • Per-bed / per-room release with single click
 */

import { useState, useMemo } from "react";
import { resourcesApi } from "../services/api";

// ─── Constants ────────────────────────────────────────────────────────────────

const ZONE_ICONS = {
  "Pré urgence": "🏥",
  Déchocage: "💔",
  Pédiatrie: "👶",
  Médecine: "🩺",
  Chirurgie: "🔪",
  Observation: "👁️",
};

const PRIORITY_COLORS = {
  P1: "#dc2626",
  P2: "#ea580c",
  P3: "#d97706",
  P4: "#2563eb",
  P5: "#059669",
};

function normalizePriority(raw) {
  if (!raw) return "P5";
  if (typeof raw === "string" && /^P[1-5]$/.test(raw)) return raw;
  if (typeof raw === "object" && raw?.code) return raw.code;
  const n = parseInt(raw);
  if (!isNaN(n) && n >= 1 && n <= 5) return `P${n}`;
  return "P5";
}

const isBedResource = (r) =>
  /(bed|lit)/i.test((r.type || "") + " " + (r.name || ""));
const isRoomResource = (r) =>
  /(room|salle|box)/i.test((r.type || "") + " " + (r.name || ""));
const isEmergResource = (r) =>
  /(urgence|dechoc|déchoc|resus|réanimation|emergency)/i.test(
    `${r.zone_name || ""} ${r.name || ""} ${r.type || ""}`,
  );

// ─── Component ────────────────────────────────────────────────────────────────

export default function NurseRoomsPanel({
  resources = [],
  roomDoctors = [],
  queue = [],
  refetch,
  addToast,
}) {
  // Local state
  const [bedAssignTarget, setBedAssignTarget] = useState(null); // bed.id currently open for assignment
  const [bedAssignChoice, setBedAssignChoice] = useState({}); // { [bedId]: visitId }
  const [zoneFilter, setZoneFilter] = useState("all");
  const [releaseBusy, setReleaseBusy] = useState(null);
  const [assignBusy, setAssignBusy] = useState(null);

  // ── Resource type buckets ──────────────────────────────────────────────────
  const bedResources = useMemo(() => resources.filter(isBedResource), [resources]);
  const roomResources = useMemo(() => resources.filter(isRoomResource), [resources]);
  const emergResources = useMemo(() => resources.filter(isEmergResource), [resources]);

  const freeBeds = bedResources.filter((r) => r.status === "available").length;
  const freeRooms = roomResources.filter((r) => r.status === "available").length;
  const freeEmerg = emergResources.filter((r) => r.status === "available").length;

  // ── Waiting patients (not yet placed or discharged) ────────────────────────
  const waitingPatients = useMemo(
    () =>
      queue.filter(
        (p) =>
          !["in_treatment", "discharged", "transferred", "left_without_seen"].includes(
            p.visit_status,
          ),
      ),
    [queue],
  );

  // ── Zone filter ────────────────────────────────────────────────────────────
  const zoneNames = useMemo(() => {
    const set = new Set(roomDoctors.map((r) => r.zone_name).filter(Boolean));
    return ["all", ...set];
  }, [roomDoctors]);

  const filteredRooms = useMemo(
    () =>
      zoneFilter === "all"
        ? roomDoctors
        : roomDoctors.filter((r) => r.zone_name === zoneFilter),
    [roomDoctors, zoneFilter],
  );

  // ── Actions ───────────────────────────────────────────────────────────────
  async function handleRelease(id, name) {
    setReleaseBusy(id);
    try {
      await resourcesApi.release(id);
      addToast(`🔓 ${name} libéré(e)`);
      await refetch();
    } catch (e) {
      addToast(e.message || "Erreur de libération", "error");
    } finally {
      setReleaseBusy(null);
    }
  }

  async function handleAssign(bedId, bedName) {
    const visitId = bedAssignChoice[bedId];
    if (!visitId) {
      addToast("Sélectionnez d'abord un patient", "error");
      return;
    }
    setAssignBusy(bedId);
    try {
      await resourcesApi.assign(parseInt(visitId), bedId);
      const p = waitingPatients.find(
        (x) => String(x.visit_id ?? x.id) === String(visitId),
      );
      addToast(
        `✅ ${p?.first_name || "Patient"} ${p?.last_name || ""} → ${bedName}`,
      );
      setBedAssignTarget(null);
      setBedAssignChoice((prev) => ({ ...prev, [bedId]: "" }));
      await refetch();
    } catch (e) {
      addToast(e.message || "Erreur d'affectation", "error");
    } finally {
      setAssignBusy(null);
    }
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* ── Quick stats ───────────────────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
          gap: 12,
        }}
      >
        {[
          { icon: "🛏️", label: "Lits libres",    val: freeBeds,               total: bedResources.length,  color: "#0ea5e9", bg: "#f0f9ff" },
          { icon: "🚪", label: "Salles libres",   val: freeRooms,              total: roomResources.length, color: "#6366f1", bg: "#eef2ff" },
          { icon: "🚨", label: "Espaces urgence", val: freeEmerg,              total: emergResources.length,color: "#ef4444", bg: "#fef2f2" },
          { icon: "⏳", label: "À placer",         val: waitingPatients.length, total: queue.length,         color: "#f59e0b", bg: "#fffbeb" },
        ].map((s, i) => (
          <div
            key={i}
            style={{
              padding: "12px 14px",
              borderRadius: 12,
              background: s.bg,
              border: `1px solid ${s.color}30`,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <span style={{ fontSize: 22 }}>{s.icon}</span>
            <div>
              <div
                style={{
                  fontSize: 10,
                  color: "#64748b",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.04em",
                }}
              >
                {s.label}
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 800,
                  color: s.color,
                  lineHeight: 1.1,
                }}
              >
                {s.val}
                <span style={{ fontSize: 11, color: "#94a3b8", fontWeight: 400 }}>
                  /{s.total}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Zone filter pills ─────────────────────────────────────────────── */}
      {zoneNames.length > 1 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {zoneNames.map((z) => (
            <button
              key={z}
              onClick={() => setZoneFilter(z)}
              style={{
                padding: "5px 14px",
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 600,
                background: zoneFilter === z ? "#0ea5e9" : "#f1f5f9",
                color: zoneFilter === z ? "#fff" : "#475569",
                border: `1px solid ${zoneFilter === z ? "#0284c7" : "#e2e8f0"}`,
                cursor: "pointer",
                transition: "all .15s",
              }}
            >
              {z === "all"
                ? "🏥 Toutes les zones"
                : `${ZONE_ICONS[z] || "📍"} ${z}`}
            </button>
          ))}
        </div>
      )}

      {/* ── Empty state ───────────────────────────────────────────────────── */}
      {filteredRooms.length === 0 && (
        <div
          style={{
            textAlign: "center",
            padding: "48px 24px",
            background: "#f8fafc",
            borderRadius: 16,
            border: "1px dashed #e2e8f0",
          }}
        >
          <div style={{ fontSize: 40, marginBottom: 8 }}>🏥</div>
          <div style={{ fontSize: 14, fontWeight: 600, color: "#64748b" }}>
            Aucune salle configurée
          </div>
          <div style={{ fontSize: 12, color: "#94a3b8", marginTop: 4 }}>
            Contactez l'administrateur pour configurer les ressources
          </div>
        </div>
      )}

      {/* ── Room cards grid ───────────────────────────────────────────────── */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
          gap: 16,
        }}
      >
        {filteredRooms.map((room) => {
          const roomBeds = room.beds || [];
          const occupiedCount = roomBeds.filter((b) => b.status !== "available").length;
          const freeCount = roomBeds.length - occupiedCount;
          const totalBeds = roomBeds.length;
          const pct =
            totalBeds > 0
              ? Math.round((occupiedCount / totalBeds) * 100)
              : room.status !== "available"
              ? 100
              : 0;
          const barColor =
            pct >= 90 ? "#ef4444" : pct >= 60 ? "#f59e0b" : "#10b981";
          const isRoomFree = room.status === "available";

          const staff = [
            ...(room.main_doctor || []).map((d) => ({
              ...d, icon: "🩺", role: "Réf.", color: "#059669", bg: "#dcfce7",
            })),
            ...(room.doctors || []).map((d) => ({
              ...d, icon: "👨‍⚕️", role: "Méd.", color: "#1d4ed8", bg: "#dbeafe",
            })),
            ...(room.nurses || []).map((n) => ({
              ...n, icon: "🩹", role: "Inf.", color: "#6d28d9", bg: "#ede9fe",
            })),
          ];

          return (
            <div
              key={room.id}
              style={{
                borderRadius: 16,
                border: `2px solid ${isRoomFree ? "#a7f3d0" : "#fca5a5"}`,
                background: "#fff",
                boxShadow: "0 2px 10px rgba(0,0,0,0.04)",
                overflow: "hidden",
                transition: "box-shadow .2s",
              }}
            >
              {/* ── Room header ─────────────────────────────────────────── */}
              <div
                style={{
                  padding: "14px 16px",
                  background: isRoomFree ? "#f0fdf4" : "#fff5f5",
                  borderBottom: "1px solid #f1f5f9",
                }}
              >
                {/* Title + status */}
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 8,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ minWidth: 0, flex: "1 1 180px" }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: "#0f172a" }}>
                      {room.name}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 5,
                        flexWrap: "wrap",
                        marginTop: 3,
                      }}
                    >
                      {room.zone_name && (
                        <span
                          style={{
                            fontSize: 10,
                            padding: "1px 6px",
                            background: "#f1f5f9",
                            borderRadius: 4,
                            fontWeight: 600,
                            color: "#475569",
                          }}
                        >
                          {ZONE_ICONS[room.zone_name] || "📍"} {room.zone_name}
                        </span>
                      )}
                      <span style={{ fontSize: 10, color: "#94a3b8", fontWeight: 500 }}>
                        {(room.type || "room").toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* Status pill */}
                  <div
                    style={{
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "3px 10px",
                      borderRadius: 999,
                      background: isRoomFree ? "#dcfce7" : "#fee2e2",
                      color: isRoomFree ? "#059669" : "#dc2626",
                      fontSize: 11,
                      fontWeight: 700,
                      border: `1px solid ${isRoomFree ? "#86efac" : "#fca5a5"}`,
                    }}
                  >
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        background: isRoomFree ? "#10b981" : "#ef4444",
                        boxShadow: isRoomFree ? "0 0 0 2px #10b98133" : "none",
                      }}
                    />
                    {isRoomFree ? "Libre" : "Occupée"}
                  </div>
                </div>

                {/* Staff badges */}
                <div style={{ marginTop: 8 }}>
                  {staff.length > 0 ? (
                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                      {staff.map((s) => (
                        <span
                          key={s.id}
                          title={`${s.role} : ${s.first_name} ${s.last_name}`}
                          style={{
                            fontSize: 10,
                            fontWeight: 600,
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: s.bg,
                            color: s.color,
                            border: `1px solid ${s.color}30`,
                          }}
                        >
                          {s.icon} {s.last_name}{" "}
                          <span style={{ opacity: 0.65 }}>({s.role})</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span style={{ fontSize: 10, color: "#94a3b8", fontStyle: "italic" }}>
                      Aucun personnel affecté
                    </span>
                  )}
                </div>

                {/* Occupancy progress bar */}
                {totalBeds > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        marginBottom: 3,
                        flexWrap: "wrap",
                        gap: 4,
                      }}
                    >
                      <span style={{ fontSize: 10, color: "#64748b", fontWeight: 600 }}>
                        Occupation lits
                      </span>
                      <span style={{ fontSize: 10, fontWeight: 700, color: barColor }}>
                        {pct}% · {freeCount} libre{freeCount !== 1 ? "s" : ""}/{totalBeds}
                      </span>
                    </div>
                    <div
                      style={{
                        height: 5,
                        borderRadius: 999,
                        background: "#e2e8f0",
                        overflow: "hidden",
                      }}
                    >
                      <div
                        style={{
                          height: "100%",
                          width: `${Math.min(100, pct)}%`,
                          background: barColor,
                          borderRadius: 999,
                          transition: "width .4s ease",
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* ── Beds list ───────────────────────────────────────────── */}
              <div
                style={{
                  padding: "10px 12px 12px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 6,
                }}
              >
                {roomBeds.length === 0 ? (
                  /* No beds configured */
                  <div
                    style={{
                      textAlign: "center",
                      padding: "12px 8px",
                      color: "#94a3b8",
                      fontSize: 11,
                    }}
                  >
                    Aucun lit configuré dans cette salle
                    {!isRoomFree && (
                      <button
                        onClick={() => handleRelease(room.id, room.name)}
                        disabled={releaseBusy === room.id}
                        style={{
                          display: "block",
                          margin: "6px auto 0",
                          padding: "3px 12px",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 600,
                          background: "#fef2f2",
                          color: "#dc2626",
                          border: "1px solid #fca5a5",
                          cursor: "pointer",
                          opacity: releaseBusy === room.id ? 0.5 : 1,
                        }}
                      >
                        {releaseBusy === room.id ? "…" : "🔓 Libérer la salle"}
                      </button>
                    )}
                  </div>
                ) : (
                  roomBeds.map((bed) => {
                    const free = bed.status === "available";
                    const isOpen = bedAssignTarget === bed.id;
                    const chosen = bedAssignChoice[bed.id] || "";

                    return (
                      <div
                        key={bed.id}
                        style={{
                          borderRadius: 10,
                          border: `1px solid ${free ? "#e2e8f0" : "#fecdd3"}`,
                          background: free ? "#fafafa" : "#fff5f5",
                          overflow: "hidden",
                        }}
                      >
                        {/* Bed header row */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "7px 10px",
                            flexWrap: "wrap",
                            gap: 6,
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 7, flex: "1 1 160px", minWidth: 0 }}>
                            <span style={{ fontSize: 14 }}>🛏️</span>
                            <span style={{ fontSize: 12, fontWeight: 700, color: "#1e293b" }}>
                              {bed.name}
                            </span>
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: "1px 7px",
                                borderRadius: 999,
                                background: free ? "#dcfce7" : "#fee2e2",
                                color: free ? "#059669" : "#dc2626",
                              }}
                            >
                              {free ? "Libre" : "Occupé"}
                            </span>
                          </div>

                          {/* Action button */}
                          {free ? (
                            <button
                              onClick={() => {
                                setBedAssignTarget(isOpen ? null : bed.id);
                                if (!isOpen)
                                  setBedAssignChoice((prev) => ({
                                    ...prev,
                                    [bed.id]: "",
                                  }));
                              }}
                              style={{
                                padding: "3px 10px",
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 700,
                                background: isOpen ? "#f1f5f9" : "#0ea5e9",
                                color: isOpen ? "#475569" : "#fff",
                                border: `1px solid ${isOpen ? "#e2e8f0" : "#0284c7"}`,
                                cursor: "pointer",
                                transition: "all .15s",
                              }}
                            >
                              {isOpen ? "✕ Fermer" : "➕ Affecter"}
                            </button>
                          ) : (
                            <button
                              onClick={() => handleRelease(bed.id, bed.name)}
                              disabled={releaseBusy === bed.id}
                              style={{
                                padding: "3px 10px",
                                borderRadius: 6,
                                fontSize: 11,
                                fontWeight: 600,
                                background: "#fef2f2",
                                color: "#dc2626",
                                border: "1px solid #fca5a5",
                                cursor: releaseBusy === bed.id ? "not-allowed" : "pointer",
                                opacity: releaseBusy === bed.id ? 0.5 : 1,
                              }}
                            >
                              {releaseBusy === bed.id ? "…" : "🔓 Libérer"}
                            </button>
                          )}
                        </div>

                        {/* ── Assignment panel (inline) ─────────────────── */}
                        {isOpen && (
                          <div
                            style={{
                              padding: "8px 10px 10px",
                              background: "#f0f9ff",
                              borderTop: "1px solid #bae6fd",
                            }}
                          >
                            <div
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                color: "#0369a1",
                                marginBottom: 6,
                                textTransform: "uppercase",
                                letterSpacing: "0.04em",
                              }}
                            >
                              Affecter un patient en attente
                            </div>

                            {waitingPatients.length === 0 ? (
                              <div style={{ fontSize: 11, color: "#64748b", fontStyle: "italic" }}>
                                💡 Aucun patient en attente dans la file
                              </div>
                            ) : (
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                <select
                                  value={chosen}
                                  onChange={(e) =>
                                    setBedAssignChoice((prev) => ({
                                      ...prev,
                                      [bed.id]: e.target.value,
                                    }))
                                  }
                                  style={{
                                    flex: 1,
                                    padding: "5px 8px",
                                    borderRadius: 6,
                                    border: "1px solid #bae6fd",
                                    fontSize: 11,
                                    background: "#fff",
                                    outline: "none",
                                  }}
                                >
                                  <option value="">— Choisir un patient —</option>
                                  {waitingPatients.map((p) => {
                                    const code = normalizePriority(p.triage_priority);
                                    const col = PRIORITY_COLORS[code] || "#6b7280";
                                    return (
                                      <option
                                        key={p.visit_id ?? p.id}
                                        value={String(p.visit_id ?? p.id)}
                                      >
                                        [{code}] {p.first_name} {p.last_name}
                                        {p.zone_name ? ` · ${p.zone_name}` : ""}
                                      </option>
                                    );
                                  })}
                                </select>

                                <button
                                  disabled={!chosen || assignBusy === bed.id}
                                  onClick={() => handleAssign(bed.id, bed.name)}
                                  style={{
                                    padding: "5px 14px",
                                    borderRadius: 6,
                                    fontSize: 11,
                                    fontWeight: 700,
                                    background:
                                      chosen && assignBusy !== bed.id ? "#0ea5e9" : "#e2e8f0",
                                    color:
                                      chosen && assignBusy !== bed.id ? "#fff" : "#94a3b8",
                                    border: "none",
                                    cursor:
                                      chosen && assignBusy !== bed.id
                                        ? "pointer"
                                        : "not-allowed",
                                    transition: "background .15s",
                                  }}
                                >
                                  {assignBusy === bed.id ? "…" : "✔ Confirmer"}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
