import { useState } from "react";
import { resourcesApi } from "../services/api";

const ZONE_COLORS = {
  "Pré urgence": { border: "#cbd5e1", bg: "#f8fafc", text: "#475569" },
  Déchocage: { border: "#fecaca", bg: "#fef2f2", text: "#991b1b" },
  Pédiatrie: { border: "#fde047", bg: "#fefce8", text: "#854d0e" },
  Médecine: { border: "#bfdbfe", bg: "#eff6ff", text: "#1e40af" },
  Chirurgie: { border: "#e9d5ff", bg: "#faf5ff", text: "#6b21a8" },
  Observation: { border: "#fed7aa", bg: "#fff7ed", text: "#9a3412" },
};

export default function ResourcesSection({ resources = [], roomDoctors = [], refetch, addToast }) {
  const [releaseBusy, setReleaseBusy] = useState(null);
  const [expandedRooms, setExpandedRooms] = useState({});

  const toggleRoom = (id) => {
    setExpandedRooms((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleRelease = async (id, name) => {
    if (releaseBusy) return;
    setReleaseBusy(id);
    try {
      await resourcesApi.release(id);
      if (addToast) addToast(`Ressource "${name}" libérée avec succès`);
      if (refetch) await refetch();
    } catch (e) {
      if (addToast) addToast(e.message || "Erreur lors de la libération", "error");
    } finally {
      setReleaseBusy(null);
    }
  };

  // Grouping logic
  const isBed = (r) => /(bed|lit)/i.test((r.type || "") + " " + (r.name || ""));
  const isRoom = (r) => /(room|salle|box)/i.test((r.type || "") + " " + (r.name || ""));
  const isEmergencySpace = (r) =>
    /(urgence|dechoc|déchoc|resus|réanimation|emergency)/i.test(
      `${r.zone_name || ""} ${r.name || ""} ${r.type || ""}`
    );

  const beds = resources.filter(isBed);
  const rooms = resources.filter(isRoom);
  const emergencySpaces = resources.filter(isEmergencySpace);

  const availableBeds = beds.filter((r) => r.status === "available").length;
  const availableRooms = rooms.filter((r) => r.status === "available").length;
  const availableEmergencySpaces = emergencySpaces.filter((r) => r.status === "available").length;

  return (
    <div
      style={{
        background: "linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)",
        borderRadius: 20,
        border: "1px solid #e2e8f0",
        boxShadow: "0 10px 30px rgba(0, 0, 0, 0.03)",
        overflow: "hidden",
        fontFamily: "inherit",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "20px 24px",
          borderBottom: "1px solid #edf2f7",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "#e0f2fe",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#0284c7",
              fontSize: 20,
              boxShadow: "0 4px 12px rgba(14, 165, 233, 0.15)",
            }}
          >
            🛏️
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.02em" }}>
              Salles d'urgence, espaces & lits
            </h3>
            <p style={{ margin: "2px 0 0", fontSize: 11, color: "#64748b", fontWeight: 500 }}>
              Suivi et affectation des capacités d'accueil en temps réel
            </p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <span
            style={{
              fontSize: 11,
              fontWeight: 750,
              padding: "4px 12px",
              borderRadius: 20,
              background: "#ecfdf5",
              color: "#059669",
              border: "1px solid #a7f3d0",
            }}
          >
            🟢 {availableBeds} Lits Libres
          </span>
        </div>
      </div>

      {/* Quick Stats Bar */}
      <div
        style={{
          padding: "16px 24px",
          background: "#ffffff",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 16,
          borderBottom: "1px solid #edf2f7",
        }}
      >
        {[
          { label: "Lits disponibles", val: `${availableBeds}/${beds.length}`, color: "#0ea5e9", bg: "#f0f9ff", icon: "🛏️" },
          { label: "Salles disponibles", val: `${availableRooms}/${rooms.length}`, color: "#6366f1", bg: "#eef2ff", icon: "🚪" },
          { label: "Espaces urgence", val: `${availableEmergencySpaces}/${emergencySpaces.length}`, color: "#ef4444", bg: "#fef2f2", icon: "🚨" },
        ].map((stat, i) => (
          <div
            key={i}
            style={{
              padding: "12px 16px",
              borderRadius: 14,
              border: `1px solid ${stat.color}20`,
              background: stat.bg,
              display: "flex",
              alignItems: "center",
              gap: 12,
            }}
          >
            <span style={{ fontSize: 24 }}>{stat.icon}</span>
            <div>
              <div style={{ fontSize: 10, color: "#64748b", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                {stat.label}
              </div>
              <div style={{ fontSize: 16, fontWeight: 800, color: "#1e293b", marginTop: 2 }}>
                {stat.val}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Grid of rooms */}
      {roomDoctors.length === 0 ? (
        <div style={{ padding: "40px 24px", textAlign: "center", color: "#64748b" }}>
          <span style={{ fontSize: 40, display: "block", marginBottom: 8 }}>🏥</span>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>Aucune ressource configurée pour le moment.</p>
        </div>
      ) : (
        <div
          style={{
            padding: 24,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
            gap: 16,
          }}
        >
          {roomDoctors.map((room) => {
            const roomBeds = room.beds || [];
            const hasBeds = roomBeds.length > 0;
            const occupiedBeds = roomBeds.filter((b) => b.status !== "available").length;
            const isAvailable = room.status === "available";
            const expanded = expandedRooms[room.id] ?? false;

            // Occupancy percentage calculation
            const capacity = roomBeds.length || room.capacity || 1;
            const occupancyPct = roomBeds.length > 0
              ? Math.round((occupiedBeds / roomBeds.length) * 100)
              : isAvailable ? 0 : 100;

            const progressColor = occupancyPct >= 100 ? "#ef4444" : occupancyPct >= 60 ? "#f59e0b" : "#10b981";
            const zColor = ZONE_COLORS[room.zone_name] || { border: "#e2e8f0", bg: "#f8fafc", text: "#64748b" };

            return (
              <div
                key={`room-${room.id}`}
                style={{
                  borderRadius: 16,
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  boxShadow: "0 4px 6px -1px rgba(0,0,0,0.02), 0 2px 4px -1px rgba(0,0,0,0.01)",
                  transition: "all 0.25s cubic-bezier(0.4, 0, 0.2, 1)",
                  position: "relative",
                  overflow: "hidden",
                }}
                className="hover-card-effect"
              >
                {/* Left accent strip */}
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    bottom: 0,
                    width: 4,
                    background: isAvailable ? "#10b981" : "#ef4444",
                  }}
                />

                <div style={{ padding: 16 }}>
                  {/* Header Row */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 14, fontWeight: 800, color: "#0f172a", letterSpacing: "-0.01em" }}>
                          {room.name}
                        </span>
                        <span
                          style={{
                            fontSize: 9,
                            fontWeight: 700,
                            padding: "2px 6px",
                            borderRadius: 6,
                            border: `1px solid ${zColor.border}`,
                            background: zColor.bg,
                            color: zColor.text,
                          }}
                        >
                          {room.zone_name || "Général"}
                        </span>
                      </div>
                      <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600, marginTop: 4 }}>
                        TYPE: {String(room.type || "room").toUpperCase()}
                      </div>
                    </div>

                    {/* Status Pill */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 10,
                        fontWeight: 750,
                        padding: "3px 8px",
                        borderRadius: 20,
                        background: isAvailable ? "#ecfdf5" : "#fef2f2",
                        color: isAvailable ? "#10b981" : "#ef4444",
                        border: `1px solid ${isAvailable ? "#a7f3d0" : "#fca5a5"}`,
                      }}
                    >
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: isAvailable ? "#10b981" : "#ef4444",
                        }}
                      />
                      {isAvailable ? "Libre" : "Occupé"}
                      {!isAvailable && (
                        <button
                          onClick={() => handleRelease(room.id, room.name)}
                          disabled={releaseBusy === room.id}
                          style={{
                            border: "none",
                            background: "none",
                            padding: 0,
                            marginLeft: 4,
                            cursor: "pointer",
                            fontSize: 11,
                            color: "#ef4444",
                            display: "inline-flex",
                            alignItems: "center",
                            fontWeight: 700,
                          }}
                          title="Libérer la salle"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Occupancy Progress Bar */}
                  <div style={{ marginTop: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                      <span style={{ fontSize: 10, color: "#64748b", fontWeight: 700 }}>Occupancy Rate</span>
                      <span style={{ fontSize: 11, color: progressColor, fontWeight: 800 }}>
                        {occupancyPct}% ({occupiedBeds}/{capacity} lits)
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 99, background: "#f1f5f9", overflow: "hidden" }}>
                      <div
                        style={{
                          height: "100%",
                          width: `${occupancyPct}%`,
                          background: progressColor,
                          borderRadius: 99,
                          transition: "width 0.4s ease",
                        }}
                      />
                    </div>
                  </div>

                  {/* Staff List */}
                  <div
                    style={{
                      marginTop: 12,
                      paddingTop: 12,
                      borderTop: "1px solid #f1f5f9",
                      display: "flex",
                      flexWrap: "wrap",
                      gap: 6,
                    }}
                  >
                    {/* Main doctor / Ref. */}
                    {room.main_doctor?.map((doc) => (
                      <span
                        key={doc.id}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontSize: 10,
                          fontWeight: 700,
                          padding: "3px 8px",
                          borderRadius: 20,
                          background: "#e6f4ea",
                          color: "#137333",
                          border: "1px solid #ceead6",
                        }}
                        title={`Médecin Référent: Dr ${doc.first_name} ${doc.last_name}`}
                      >
                        🩺 Dr. {doc.last_name} (Réf.)
                      </span>
                    ))}
                    {/* Regular Doctors */}
                    {room.doctors?.map((doc) => (
                      <span
                        key={doc.id}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontSize: 10,
                          fontWeight: 600,
                          padding: "3px 8px",
                          borderRadius: 20,
                          background: "#e8f0fe",
                          color: "#1a73e8",
                          border: "1px solid #d2e3fc",
                        }}
                        title={`Médecin: Dr ${doc.first_name} ${doc.last_name}`}
                      >
                        👨‍⚕️ Dr. {doc.last_name}
                      </span>
                    ))}
                    {/* Nurses */}
                    {room.nurses?.map((nurse) => (
                      <span
                        key={nurse.id}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontSize: 10,
                          fontWeight: 600,
                          padding: "3px 8px",
                          borderRadius: 20,
                          background: "#f3e8ff",
                          color: "#7c3aed",
                          border: "1px solid #e9d5ff",
                        }}
                        title={`Infirmier(e): ${nurse.first_name} ${nurse.last_name}`}
                      >
                        🩹 {nurse.last_name}
                      </span>
                    ))}
                    {(!room.main_doctor?.length && !room.doctors?.length && !room.nurses?.length) && (
                      <span style={{ fontSize: 10, color: "#94a3b8", fontStyle: "italic" }}>
                        Aucun personnel affecté
                      </span>
                    )}
                  </div>

                  {/* Beds Section Toggle */}
                  {hasBeds && (
                    <div style={{ marginTop: 12 }}>
                      <button
                        onClick={() => toggleRoom(room.id)}
                        style={{
                          width: "100%",
                          padding: "6px 12px",
                          borderRadius: 8,
                          background: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          fontSize: 11,
                          fontWeight: 700,
                          color: "#475569",
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          outline: "none",
                        }}
                      >
                        <span>🛏️ Détail des lits ({roomBeds.length})</span>
                        <span>{expanded ? "▲" : "▼"}</span>
                      </button>

                      {/* Beds Grid */}
                      {expanded && (
                        <div
                          style={{
                            marginTop: 8,
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))",
                            gap: 8,
                          }}
                        >
                          {roomBeds.map((bed) => {
                            const isBedAvail = bed.status === "available";
                            return (
                              <div
                                key={bed.id}
                                style={{
                                  padding: "6px 10px",
                                  borderRadius: 10,
                                  border: `1px solid ${isBedAvail ? "#e2e8f0" : "#fee2e2"}`,
                                  background: isBedAvail ? "#ffffff" : "#fef2f2",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "space-between",
                                  boxShadow: "0 1px 2px rgba(0,0,0,0.01)",
                                }}
                              >
                                <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                                  <span style={{ fontSize: 13 }}>🛏️</span>
                                  <span style={{ fontSize: 11, fontWeight: 700, color: "#334155", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    {bed.name}
                                  </span>
                                </div>
                                <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                                  <span
                                    style={{
                                      width: 6,
                                      height: 6,
                                      borderRadius: "50%",
                                      background: isBedAvail ? "#10b981" : "#ef4444",
                                    }}
                                  />
                                  {!isBedAvail && (
                                    <button
                                      onClick={() => handleRelease(bed.id, bed.name)}
                                      disabled={releaseBusy === bed.id}
                                      style={{
                                        border: "none",
                                        background: "none",
                                        padding: "2px",
                                        cursor: "pointer",
                                        fontSize: 10,
                                        color: "#ef4444",
                                        fontWeight: 700,
                                      }}
                                      title="Libérer le lit"
                                    >
                                      ✕
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Embedded CSS for transitions & micro-interactions */}
      <style>{`
        .hover-card-effect:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 20px -5px rgba(0, 0, 0, 0.08), 0 4px 6px -2px rgba(0, 0, 0, 0.03) !important;
          border-color: #cbd5e1 !important;
        }
      `}</style>
    </div>
  );
}
