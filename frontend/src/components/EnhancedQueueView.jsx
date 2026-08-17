/**
 * EnhancedQueueView.jsx - Modern, accessible queue and zone capacity visualization
 * PICU - Plateforme Intelligente de Coordination des Urgences
 *
 * Features:
 * - Animated zone capacity cards with progress rings
 * - Priority-based queue grouping with visual indicators
 * - Real-time wait time visualization
 * - Accessible design with proper ARIA labels
 * - Smooth animations and transitions
 */

import { useState, useMemo } from "react";

const PRIORITY_STYLES = {
  P1: {
    bg: "bg-red-50",
    border: "border-red-200",
    text: "text-red-700",
    accent: "bg-red-500",
    ring: "stroke-red-500",
    label: "Critique",
    icon: "🚨",
  },
  P2: {
    bg: "bg-orange-50",
    border: "border-orange-200",
    text: "text-orange-700",
    accent: "bg-orange-500",
    ring: "stroke-orange-500",
    label: "Urgent",
    icon: "⚡",
  },
  P3: {
    bg: "bg-yellow-50",
    border: "border-yellow-200",
    text: "text-yellow-700",
    accent: "bg-yellow-500",
    ring: "stroke-yellow-500",
    label: "Modéré",
    icon: "⚠️",
  },
  P4: {
    bg: "bg-blue-50",
    border: "border-blue-200",
    text: "text-blue-700",
    accent: "bg-blue-500",
    ring: "stroke-blue-500",
    label: "Faible",
    icon: "📋",
  },
  P5: {
    bg: "bg-green-50",
    border: "border-green-200",
    text: "text-green-700",
    accent: "bg-green-500",
    ring: "stroke-green-500",
    label: "Non-urgent",
    icon: "✅",
  },
};

const ZONE_ICONS = {
  "Pré urgence": "🏥",
  Déchocage: "🚑",
  Pédiatrie: "👶",
  Médecine: "💊",
  Chirurgie: "🔪",
  Observation: "👁️",
};

const SLA_TARGETS = {
  P1: 0,
  P2: 15,
  P3: 60,
  P4: 120,
  P5: 240,
};

function formatMinutes(minutes) {
  if (minutes === null || minutes === undefined) return "—";
  const normalized = Number(minutes);
  if (Number.isNaN(normalized) || normalized < 0) return "—";
  if (normalized < 60) return `${Math.round(normalized)} min`;

  const h = Math.floor(normalized / 60);
  const m = Math.round(normalized % 60);
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

function getWaitMinutes(patient) {
  if (patient?.arrival_time) {
    return Math.max(
      0,
      Math.floor(
        (Date.now() - new Date(patient.arrival_time).getTime()) / 60000,
      ),
    );
  }
  if (typeof patient?.estimated_minutes === "number") {
    return Math.max(0, patient.estimated_minutes);
  }
  return 0;
}

function getEtaMinutes(patient) {
  if (typeof patient?.estimated_minutes === "number") {
    return Math.max(0, patient.estimated_minutes);
  }
  return null;
}

// Circular progress component for zone capacity
function ZoneCapacityRing({ percentage, color, size = 80 }) {
  const radius = (size - 8) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        className="transform -rotate-90"
        aria-hidden="true"
      >
        {/* Background circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth="4"
          fill="none"
          className="text-gray-200"
        />
        {/* Progress circle */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="currentColor"
          strokeWidth="4"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={color}
          style={{
            transition: "stroke-dashoffset 0.5s ease-out",
          }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-sm font-bold text-gray-700">
          {Math.round(percentage)}%
        </span>
      </div>
    </div>
  );
}

// Enhanced zone capacity card
function ZoneCapacityCard({
  zoneName,
  patientsInZone,
  capacity,
  onClick,
  isActive,
}) {
  const percentage = Math.min(100, (patientsInZone / capacity) * 100);
  const zoneIcon = ZONE_ICONS[zoneName] || "🏥";

  let statusColor = "text-green-600";
  let statusBg = "bg-green-100";
  let ringColor = "stroke-green-500";
  let statusText = "Disponible";

  if (percentage >= 90) {
    statusColor = "text-red-600";
    statusBg = "bg-red-100";
    ringColor = "stroke-red-500";
    statusText = "Saturé";
  } else if (percentage >= 70) {
    statusColor = "text-orange-600";
    statusBg = "bg-orange-100";
    ringColor = "stroke-orange-500";
    statusText = "Rempli";
  } else if (percentage >= 50) {
    statusColor = "text-yellow-600";
    statusBg = "bg-yellow-100";
    ringColor = "stroke-yellow-500";
    statusText = "Modéré";
  }

  return (
    <button
      onClick={onClick}
      className={`
        relative p-4 rounded-2xl border-2 transition-all duration-300
        hover:shadow-lg hover:-translate-y-1
        ${
          isActive
            ? "border-sky-500 bg-sky-50 shadow-md"
            : "border-gray-200 bg-white hover:border-sky-300"
        }
      `}
      aria-label={`Zone ${zoneName}: ${patientsInZone} patients sur ${capacity} places, ${statusText}`}
      aria-pressed={isActive}
    >
      <div className="flex items-start justify-between mb-3 flex-wrap gap-1">
        <div className="flex items-center gap-2">
          <span className="text-2xl" aria-hidden="true">
            {zoneIcon}
          </span>
          <span className="font-semibold text-gray-800 text-sm">
            {zoneName}
          </span>
        </div>
        <span
          className={`px-2 py-1 rounded-full text-xs font-semibold ${statusBg} ${statusColor}`}
        >
          {statusText}
        </span>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <div className="text-2xl font-bold text-gray-900">
            {patientsInZone}
            <span className="text-lg text-gray-400 font-normal">
              /{capacity}
            </span>
          </div>
          <div className="text-xs text-gray-500 mt-1">patients</div>
        </div>
        <ZoneCapacityRing percentage={percentage} color={ringColor} size={64} />
      </div>

      {/* Animated pulse when critical */}
      {percentage >= 90 && (
        <div className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full animate-ping" />
      )}
    </button>
  );
}

const getPriorityCode = (patient) => {
  const value = patient?.triage_priority;
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && typeof value.code === "string") {
    return value.code;
  }
  if (typeof patient?.queue_priority === "string")
    return patient.queue_priority;
  return "P5";
};

// Enhanced patient queue card
function PatientQueueCard({
  patient,
  onCall,
  isBusy,
  position,
  isRecommended,
}) {
  const priorityCode = getPriorityCode(patient);
  const priorityStyle = PRIORITY_STYLES[priorityCode] || PRIORITY_STYLES.P5;
  const waitTime = getWaitMinutes(patient);
  const etaTime = getEtaMinutes(patient);
  const slaTarget = SLA_TARGETS[priorityCode] ?? 240;
  const isSlaBreach = waitTime > slaTarget;

  return (
    <div
      className={`
        p-4 rounded-xl border-2 transition-all duration-300
        ${priorityStyle.bg} ${priorityStyle.border}
        ${isRecommended ? "ring-2 ring-sky-300" : ""}
        ${isSlaBreach ? "shadow-[0_0_0_1px_rgba(239,68,68,0.25)]" : ""}
        hover:shadow-md hover:-translate-y-0.5
      `}
      role="article"
      aria-label={`Patient ${patient.first_name} ${patient.last_name}, priorité ${priorityStyle.label}, position ${position}`}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold ${priorityStyle.accent}`}
          >
            {patient.first_name?.[0]}
            {patient.last_name?.[0]}
          </div>
          <div>
            <div className="font-semibold text-gray-900">
              {patient.first_name} {patient.last_name}
            </div>
            <div className="text-xs text-gray-600">
              {patient.chief_complaint || "Non spécifié"}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span
            className={`px-2 py-1 rounded-lg text-xs font-bold ${priorityStyle.bg} ${priorityStyle.text} border ${priorityStyle.border}`}
          >
            {priorityStyle.icon} {priorityCode}
          </span>
          <span className="text-[11px] font-semibold text-gray-600 bg-white/80 px-2 py-1 rounded border border-gray-200">
            #{position}
          </span>
          {isRecommended && (
            <span className="text-xs font-semibold text-sky-700 bg-sky-100 px-2 py-1 rounded">
              ⭐ Recommandé
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-gray-200/50">
        <span
          className={`px-2 py-1 rounded-md text-xs font-semibold ${isSlaBreach ? "bg-red-100 text-red-700 border border-red-200" : "bg-gray-100 text-gray-700 border border-gray-200"}`}
        >
          ⏱️ Attente réelle: {formatMinutes(waitTime)}
        </span>
        <span className="px-2 py-1 rounded-md text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
          🧭 ETA: {formatMinutes(etaTime)}
        </span>
        <span className="px-2 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
          🎯 SLA cible: {formatMinutes(slaTarget)}
        </span>
        <span className="px-2 py-1 rounded-md text-xs font-semibold bg-gray-100 text-gray-700 border border-gray-200">
          📍 {patient.zone_name || "Non assigné"}
        </span>
        {patient.unique_code && (
          <span className="px-2 py-1 rounded-md text-xs font-semibold bg-white text-gray-600 border border-gray-200">
            🆔 {patient.unique_code}
          </span>
        )}

        <div className="ml-auto">
          <button
            onClick={() => onCall(patient)}
            disabled={isBusy}
            aria-disabled={isBusy}
            className={`
            px-4 py-2 rounded-lg text-sm font-semibold transition-all
            ${
              isBusy
                ? "bg-gray-300 text-gray-500 cursor-not-allowed"
                : "bg-sky-500 text-white hover:bg-sky-600 hover:shadow-md hover:-translate-y-0.5"
            }
            min-h-[44px] min-w-[44px]
          `}
          >
            {isBusy ? (
              <span className="flex items-center gap-2">
                <svg
                  className="w-4 h-4 animate-spin"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                  />
                </svg>
                Appel...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <span aria-hidden="true">📞</span>
                Appeler
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// Main enhanced queue view component
export default function EnhancedQueueView({
  queue,
  zones,
  onCallPatient,
  busyId,
  onCreatePatient,
}) {
  const [selectedZone, setSelectedZone] = useState(null);
  const [filterPriority, setFilterPriority] = useState("all");

  // Group queue by priority
  const groupedQueue = useMemo(() => {
    const groups = {
      P1: [],
      P2: [],
      P3: [],
      P4: [],
      P5: [],
    };

    queue.forEach((patient) => {
      const priority = getPriorityCode(patient);
      if (groups[priority]) {
        groups[priority].push(patient);
      }
    });

    return groups;
  }, [queue]);

  // Filter by zone and priority
  const filteredQueue = useMemo(() => {
    return queue.filter((patient) => {
      const matchesZone = !selectedZone || patient.zone_name === selectedZone;
      const matchesPriority =
        filterPriority === "all" || getPriorityCode(patient) === filterPriority;
      return matchesZone && matchesPriority;
    });
  }, [queue, selectedZone, filterPriority]);

  const totalPatients = queue.length;
  const criticalCount = groupedQueue.P1.length + groupedQueue.P2.length;

  const enrichedFiltered = useMemo(() => {
    return filteredQueue.map((patient) => {
      const priorityCode = getPriorityCode(patient);
      const waitMinutes = getWaitMinutes(patient);
      const etaMinutes = getEtaMinutes(patient);
      const slaTarget = SLA_TARGETS[priorityCode] ?? 240;
      return {
        ...patient,
        priorityCode,
        waitMinutes,
        etaMinutes,
        slaTarget,
        isSlaBreach: waitMinutes > slaTarget,
      };
    });
  }, [filteredQueue]);

  const recommendedPatient = useMemo(() => {
    if (enrichedFiltered.length === 0) return null;
    return [...enrichedFiltered].sort((a, b) => {
      const pa = Number((a.priorityCode || "P5").replace("P", ""));
      const pb = Number((b.priorityCode || "P5").replace("P", ""));
      if (pa !== pb) return pa - pb;
      return b.waitMinutes - a.waitMinutes;
    })[0];
  }, [enrichedFiltered]);

  const avgWaitMinutes = useMemo(() => {
    if (enrichedFiltered.length === 0) return 0;
    const total = enrichedFiltered.reduce((sum, p) => sum + p.waitMinutes, 0);
    return Math.round(total / enrichedFiltered.length);
  }, [enrichedFiltered]);

  const maxWaitMinutes = useMemo(() => {
    if (enrichedFiltered.length === 0) return 0;
    return Math.max(...enrichedFiltered.map((p) => p.waitMinutes));
  }, [enrichedFiltered]);

  const slaBreachesCount = useMemo(() => {
    return enrichedFiltered.filter((p) => p.isSlaBreach).length;
  }, [enrichedFiltered]);

  return (
    <div className="space-y-6">
      {/* Zone Capacity Section */}
      <section aria-labelledby="zones-heading">
        <div className="flex items-center justify-between mb-4">
          <h2
            id="zones-heading"
            className="text-xl font-bold text-gray-900 flex items-center gap-2"
          >
            <span aria-hidden="true">🏥</span>
            Capacité des Zones
            <span className="text-sm font-normal text-gray-500">
              (Temps Réel)
            </span>
          </h2>
          <button
            onClick={() => setSelectedZone(null)}
            className="text-sm text-sky-600 hover:text-sky-700 font-medium underline"
            aria-label="Réinitialiser le filtre de zone"
          >
            Réinitialiser
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
          {zones.map((zone) => (
            <ZoneCapacityCard
              key={zone.name}
              zoneName={zone.name}
              patientsInZone={
                queue.filter((p) => p.zone_name === zone.name).length
              }
              capacity={zone.capacity}
              onClick={() => setSelectedZone(zone.name)}
              isActive={selectedZone === zone.name}
            />
          ))}
        </div>
      </section>

      {/* Queue Section */}
      <section aria-labelledby="queue-heading">
        <div className="flex items-center justify-between mb-4">
          <h2
            id="queue-heading"
            className="text-xl font-bold text-gray-900 flex items-center gap-2"
          >
            <span aria-hidden="true">📋</span>
            File d'attente
            <span className="text-sm font-normal text-gray-500">
              - Organisée par Priorité
            </span>
          </h2>
          <span className="text-sm text-gray-600">
            {filteredQueue.length} patient
            {filteredQueue.length !== 1 ? "s" : ""}
          </span>
        </div>

        {/* Smart Operations Cockpit */}
        <div className="mb-4 rounded-2xl border border-sky-200 bg-gradient-to-r from-sky-50 to-indigo-50 p-4">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="px-2 py-1 rounded-md text-xs font-semibold bg-white border border-sky-200 text-sky-700">
              🚨 Critiques: {criticalCount}
            </span>
            <span className="px-2 py-1 rounded-md text-xs font-semibold bg-white border border-indigo-200 text-indigo-700">
              ⏱️ Attente moyenne: {formatMinutes(avgWaitMinutes)}
            </span>
            <span className="px-2 py-1 rounded-md text-xs font-semibold bg-white border border-amber-200 text-amber-700">
              🕒 Attente max: {formatMinutes(maxWaitMinutes)}
            </span>
            <span
              className={`px-2 py-1 rounded-md text-xs font-semibold bg-white border ${slaBreachesCount > 0 ? "border-red-300 text-red-700" : "border-emerald-300 text-emerald-700"}`}
            >
              🎯 SLA dépassé: {slaBreachesCount}
            </span>
          </div>

          {recommendedPatient ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white/80 border border-white px-3 py-2">
              <div className="text-sm text-gray-700">
                <span className="font-semibold text-sky-800">
                  Patient recommandé :
                </span>{" "}
                <span className="font-semibold">
                  {recommendedPatient.first_name} {recommendedPatient.last_name}
                </span>{" "}
                · {recommendedPatient.priorityCode} · attente{" "}
                {formatMinutes(recommendedPatient.waitMinutes)}
              </div>
              <button
                onClick={() => onCallPatient(recommendedPatient)}
                disabled={
                  busyId ===
                  (recommendedPatient.visit_id || recommendedPatient.id)
                }
                className="px-3 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700 disabled:bg-gray-300 disabled:text-gray-500"
              >
                📣 Appeler recommandé
              </button>
            </div>
          ) : null}
        </div>

        {/* Priority Filter Tabs */}
        <div className="flex gap-2 mb-4 overflow-x-auto pb-2" role="tablist">
          {[
            { key: "all", label: "Toutes", count: totalPatients },
            { key: "P1", label: "P1 Critique", count: groupedQueue.P1.length },
            { key: "P2", label: "P2 Urgent", count: groupedQueue.P2.length },
            { key: "P3", label: "P3 Modéré", count: groupedQueue.P3.length },
            { key: "P4", label: "P4 Faible", count: groupedQueue.P4.length },
            {
              key: "P5",
              label: "P5 Non-urgent",
              count: groupedQueue.P5.length,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setFilterPriority(tab.key)}
              role="tab"
              aria-selected={filterPriority === tab.key}
              aria-controls="queue-panel"
              className={`
                px-4 py-2 rounded-lg text-sm font-semibold transition-all whitespace-nowrap
                ${
                  filterPriority === tab.key
                    ? "bg-sky-500 text-white shadow-md"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }
              `}
            >
              {tab.label}
              <span className="ml-1 text-xs opacity-75">({tab.count})</span>
            </button>
          ))}
        </div>

        {/* Active Filters Display */}
        {(selectedZone || filterPriority !== "all") && (
          <div className="flex items-center gap-2 mb-4 p-3 bg-sky-50 rounded-lg border border-sky-200">
            <span className="text-sm text-sky-700">Filtres actifs:</span>
            {selectedZone && (
              <span className="px-2 py-1 bg-sky-100 text-sky-800 rounded text-xs font-medium">
                Zone: {selectedZone}
              </span>
            )}
            {filterPriority !== "all" && (
              <span className="px-2 py-1 bg-sky-100 text-sky-800 rounded text-xs font-medium">
                Priorité: {filterPriority}
              </span>
            )}
            <button
              onClick={() => {
                setSelectedZone(null);
                setFilterPriority("all");
              }}
              className="text-xs text-sky-600 hover:text-sky-800 underline"
            >
              Effacer tout
            </button>
          </div>
        )}

        {/* Queue List */}
        <div id="queue-panel" role="tabpanel" className="space-y-3">
          {filteredQueue.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-2xl border-2 border-dashed border-gray-200">
              <span className="text-4xl mb-3 block" aria-hidden="true">
                {queue.length === 0 ? "📭" : "🔍"}
              </span>
              <p className="text-gray-600 font-medium">
                {queue.length === 0
                  ? "File d'attente vide"
                  : "Aucun patient ne correspond aux critères"}
              </p>
              {queue.length === 0 && onCreatePatient && (
                <button
                  onClick={onCreatePatient}
                  className="mt-4 px-4 py-2 rounded-lg text-sm font-semibold bg-sky-600 text-white hover:bg-sky-700"
                >
                  ➕ Enregistrer un patient
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredQueue.map((patient, index) => (
                <PatientQueueCard
                  key={patient.id || patient.visit_id}
                  patient={patient}
                  onCall={onCallPatient}
                  isBusy={busyId === (patient.visit_id || patient.id)}
                  position={index + 1}
                  isRecommended={
                    !!recommendedPatient &&
                    (recommendedPatient.visit_id || recommendedPatient.id) ===
                      (patient.visit_id || patient.id)
                  }
                />
              ))}
            </div>
          )}
        </div>

        {/* Critical Alert */}
        {criticalCount > 0 && (
          <div className="mt-4 p-4 bg-red-50 border-2 border-red-200 rounded-xl animate-pulse">
            <div className="flex items-center gap-3">
              <span className="text-2xl" aria-hidden="true">
                🚨
              </span>
              <div>
                <div className="font-semibold text-red-800">
                  Attention: {criticalCount} patient
                  {criticalCount > 1 ? "s" : ""} critique
                  {criticalCount > 1 ? "s" : ""}
                </div>
                <div className="text-sm text-red-600">
                  Priorité d'intervention recommandée
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
