/**
 * Data Normalization Layer
 * Standardizes data structures between frontend and backend
 */

// ─────────────────────────────────────────────────────────────
// Zone Constants (from database schema)
// ─────────────────────────────────────────────────────────────
export const ZONES = {
  PRE_URGENCE: { id: 1, name: "Pré urgence", capacity: 10, color: "#6366f1" },
  DECHOCAGE: { id: 2, name: "Déchocage", capacity: 2, color: "#ef4444" },
  PEDIATRIE: { id: 3, name: "Pédiatrie", capacity: 5, color: "#10b981" },
  MEDECINE: { id: 4, name: "Médecine", capacity: 15, color: "#0ea5e9" },
  CHIRURGIE: { id: 5, name: "Chirurgie", capacity: 8, color: "#f59e0b" },
  OBSERVATION: { id: 6, name: "Observation", capacity: 6, color: "#8b5cf6" },
};

export const ZONE_NAMES = Object.values(ZONES).map((z) => z.name);
export const ZONE_BY_NAME = Object.values(ZONES).reduce(
  (acc, z) => ({ ...acc, [z.name]: z }),
  {},
);
export const ZONE_BY_ID = Object.values(ZONES).reduce(
  (acc, z) => ({ ...acc, [z.id]: z }),
  {},
);

// ─────────────────────────────────────────────────────────────
// Priority Constants
// ─────────────────────────────────────────────────────────────
export const PRIORITIES = {
  P1: {
    code: "P1",
    label: "Critique",
    level: 1,
    color: "#ef4444",
    bg: "#fef2f2",
    border: "#fca5a5",
  },
  P2: {
    code: "P2",
    label: "Urgent",
    level: 2,
    color: "#f97316",
    bg: "#fff7ed",
    border: "#fdba74",
  },
  P3: {
    code: "P3",
    label: "Modéré",
    level: 3,
    color: "#eab308",
    bg: "#fefce8",
    border: "#fde047",
  },
  P4: {
    code: "P4",
    label: "Faible",
    level: 4,
    color: "#3b82f6",
    bg: "#eff6ff",
    border: "#93c5fd",
  },
  P5: {
    code: "P5",
    label: "Non-urgent",
    level: 5,
    color: "#22c55e",
    bg: "#f0fdf4",
    border: "#86efac",
  },
};

export const PRIORITY_ORDER = ["P1", "P2", "P3", "P4", "P5"];

// ─────────────────────────────────────────────────────────────
// Visit Status Constants (matching database schema)
// ─────────────────────────────────────────────────────────────
export const VISIT_STATUS = {
  WAITING: "waiting",
  TRIAGED: "triaged",
  IN_TREATMENT: "in_treatment",
  IN_CONSULTATION: "in_consultation",
  TRANSFERRED: "transferred",
  DISCHARGED: "discharged",
  LEFT_WITHOUT_SEEN: "left_without_seen",
  DECEASED: "deceased",
  REGISTERED: "registered",
};

export const VISIT_STATUS_LABELS = {
  [VISIT_STATUS.WAITING]: "En attente",
  [VISIT_STATUS.REGISTERED]: "Enregistré",
  [VISIT_STATUS.TRIAGED]: "Trié",
  [VISIT_STATUS.IN_TREATMENT]: "En traitement",
  [VISIT_STATUS.IN_CONSULTATION]: "En consultation",
  [VISIT_STATUS.TRANSFERRED]: "Transféré",
  [VISIT_STATUS.DISCHARGED]: "Sorti",
  [VISIT_STATUS.LEFT_WITHOUT_SEEN]: "Parti sans être vu",
  [VISIT_STATUS.DECEASED]: "Décédé",
};

// Legacy status mapping for backward compatibility
export const LEGACY_STATUS_MAP = {
  waiting: VISIT_STATUS.WAITING,
  registered: VISIT_STATUS.WAITING,
  triaged: VISIT_STATUS.TRIAGED,
  in_treatment: VISIT_STATUS.IN_TREATMENT,
  in_consultation: VISIT_STATUS.IN_TREATMENT,
  in_progress: VISIT_STATUS.IN_TREATMENT,
  transferred: VISIT_STATUS.TRANSFERRED,
  discharged: VISIT_STATUS.DISCHARGED,
  left_without_seen: VISIT_STATUS.LEFT_WITHOUT_SEEN,
};

// ─────────────────────────────────────────────────────────────
// Normalization Functions
// ─────────────────────────────────────────────────────────────

/**
 * Normalize zone data from backend to frontend format
 */
export function normalizeZone(zoneData) {
  if (!zoneData) return null;

  // If already normalized, return as-is
  if (zoneData.color) return zoneData;

  const zoneInfo =
    ZONE_BY_ID[zoneData.zone_id] || ZONE_BY_NAME[zoneData.zone_name];

  return {
    id: zoneData.zone_id,
    name: zoneData.zone_name,
    capacity: zoneData.capacity,
    current_patients: zoneData.current_patients || 0,
    saturation_rate: zoneData.saturation_rate || 0,
    color: zoneInfo?.color || "#6b7280",
    ...zoneInfo,
  };
}

/**
 * Normalize priority from backend to frontend format
 */
export function normalizePriority(priority) {
  if (!priority) return PRIORITIES.P3;

  const code = priority.toUpperCase().replace("PRIORITY_", "");
  return PRIORITIES[code] || PRIORITIES.P3;
}

/**
 * Normalize visit status from backend to frontend format
 */
export function normalizeVisitStatus(status) {
  if (!status) return VISIT_STATUS.REGISTERED;

  // Map legacy status if needed
  const normalized =
    LEGACY_STATUS_MAP[status.toLowerCase()] || status.toLowerCase();

  // Ensure it's a valid status
  return Object.values(VISIT_STATUS).includes(normalized)
    ? normalized
    : VISIT_STATUS.REGISTERED;
}

/**
 * Normalize queue item from backend to frontend format
 */
export function normalizeQueueItem(item) {
  if (!item) return null;

  return {
    id: item.queue_id || item.id,
    visit_id: item.visit_id,
    unique_code: item.unique_code,
    patient_id: item.patient_id,
    first_name: item.first_name,
    last_name: item.last_name,
    chief_complaint: item.chief_complaint,
    arrival_time: item.arrival_time,

    // Zone information
    zone_id: item.zone_id,
    zone_name: item.zone_name,
    zone: normalizeZone(item),

    // Priority information
    triage_priority: normalizePriority(
      item.triage_priority || item.queue_priority,
    ),
    priority_level: PRIORITIES[item.triage_priority]?.level || 3,

    // Queue information
    queue_position: item.queue_position,
    estimated_minutes: item.estimated_minutes,
    called_at: item.called_at,

    // Triage provenance
    triage_source: item.triage_source || (item.ai_confidence ? "ai" : "none"),
    ai_confidence: item.ai_confidence,

    // Status information
    visit_status: normalizeVisitStatus(item.visit_status || item.status),
    status: normalizeVisitStatus(item.visit_status || item.status),

    // Metadata
    created_at: item.created_at,
  };
}

/**
 * Normalize visit data from backend to frontend format
 */
export function normalizeVisit(visit) {
  if (!visit) return null;

  return {
    id: visit.id,
    unique_code: visit.unique_code,
    patient_id: visit.patient_id,
    first_name: visit.first_name,
    last_name: visit.last_name,

    // Visit details
    arrival_time: visit.arrival_time,
    departure_time: visit.departure_time,
    arrival_mode: visit.arrival_mode,
    chief_complaint: visit.chief_complaint,

    // Zone information
    zone_id: visit.zone_id,
    zone_name: visit.zone_name,
    zone: normalizeZone(visit),

    // Priority information
    triage_priority: normalizePriority(visit.triage_priority),
    triage_source: visit.triage_source || "none",

    // Status information
    status: normalizeVisitStatus(visit.status),
    visit_status: normalizeVisitStatus(visit.status),

    // Metadata
    registered_by: visit.registered_by,
    created_at: visit.created_at,
  };
}

/**
 * Normalize staff data from backend to frontend format
 */
export function normalizeStaff(staff) {
  if (!staff) return null;

  return {
    id: staff.id,
    first_name: staff.first_name,
    last_name: staff.last_name,
    email: staff.email,
    phone: staff.phone,

    // Availability
    is_available: staff.is_available,
    current_zone_id: staff.current_zone_id,
    current_zone_name: staff.current_zone_name,

    // Roles
    roles: Array.isArray(staff.roles) ? staff.roles : [],
    primary_role:
      Array.isArray(staff.roles) && staff.roles.length > 0
        ? staff.roles[0]
        : null,

    // Shift information
    shift_status: staff.shift_status,
    shift_started: staff.shift_started,

    // Metadata
    is_active: staff.is_active !== false,
  };
}

/**
 * Normalize dashboard statistics from backend to frontend format
 */
export function normalizeDashboardStats(stats) {
  if (!stats) return {};

  return {
    total_patients_today: stats.total_patients_today ?? stats.today_patients ?? 0,
    active_visits: stats.active_visits || 0,
    patients_in_queue: stats.patients_in_queue || 0,
    average_wait_time: stats.average_wait_time || 0,
    available_doctors: stats.available_doctors || 0,
    available_nurses: stats.available_nurses || 0,
    available_resources: stats.available_resources || 0,
  };
}

/**
 * Normalize saturation data from backend to frontend format
 */
export function normalizeSaturationData(saturation) {
  if (!saturation) return { zones: [], overall_saturation: 0 };

  return {
    zones: (saturation.zones || []).map(normalizeZone),
    overall_saturation: saturation.overall_saturation || 0,
  };
}

/**
 * Sort queue items by priority (P1 first) then by arrival time
 */
export function sortQueueByPriority(queueItems) {
  if (!Array.isArray(queueItems)) return [];

  return [...queueItems].sort((a, b) => {
    // First sort by priority level (P1 = 1, P5 = 5)
    const priorityA =
      a.priority_level || PRIORITIES[a.triage_priority]?.level || 3;
    const priorityB =
      b.priority_level || PRIORITIES[b.triage_priority]?.level || 3;

    if (priorityA !== priorityB) {
      return priorityA - priorityB;
    }

    // Then sort by queue position if available
    if (a.queue_position && b.queue_position) {
      return a.queue_position - b.queue_position;
    }

    // Finally sort by arrival time
    return new Date(a.arrival_time) - new Date(b.arrival_time);
  });
}

/**
 * Calculate queue position for a patient based on priority
 */
export function calculateQueuePosition(patientId, queueItems) {
  const sortedQueue = sortQueueByPriority(queueItems);
  const position = sortedQueue.findIndex(
    (item) => item.visit_id === patientId || item.id === patientId,
  );

  return position >= 0 ? position + 1 : null;
}

/**
 * Format wait time in human-readable format
 */
export function formatWaitTime(minutes) {
  if (minutes === null || minutes === undefined) return "—";

  const normalizedMinutes = Number(minutes);
  if (Number.isNaN(normalizedMinutes) || normalizedMinutes < 0) return "—";

  if (normalizedMinutes < 60) {
    return `${Math.round(normalizedMinutes)} min`;
  }

  const hours = Math.floor(normalizedMinutes / 60);
  const mins = Math.round(normalizedMinutes % 60);

  if (mins === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${mins}min`;
}

/**
 * Get zone options for select dropdowns
 */
export function getZoneOptions() {
  return Object.values(ZONES).map((zone) => ({
    value: zone.id,
    label: zone.name,
    color: zone.color,
  }));
}

/**
 * Get priority options for select dropdowns
 */
export function getPriorityOptions() {
  return Object.values(PRIORITIES).map((priority) => ({
    value: priority.code,
    label: priority.label,
    color: priority.color,
  }));
}

/**
 * Get status options for select dropdowns
 */
export function getStatusOptions() {
  return Object.entries(VISIT_STATUS_LABELS).map(([value, label]) => ({
    value,
    label,
  }));
}
