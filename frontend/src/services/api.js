// API service – handles all communication with the PICU backend
const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

// Import normalization functions
import {
  normalizeQueueItem,
  normalizeVisit,
  normalizeStaff,
  normalizeDashboardStats,
  normalizeSaturationData,
  LEGACY_STATUS_MAP,
} from "../utils/dataNormalization";

async function request(endpoint, options = {}) {
  const token = localStorage.getItem("picu_token");
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  const data = await res.json();

  if (!res.ok) {
    const err = new Error(data.error || "Request failed");
    err.code = data.code;
    err.status = res.status;
    throw err;
  }
  return data;
}

export const authApi = {
  login: (email, password) =>
    request("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),

  register: (payload) =>
    request("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  me: () => request("/auth/me"),

  logout: () => request("/auth/logout", { method: "POST" }),
};

// ─── Dashboard ────────────────────────────────────────────
export const dashboardApi = {
  /** GET /api/dashboard/live — Chief stats + zone saturation in one shot */
  live: async () => {
    const response = await request("/dashboard/live");
    return {
      ...response,
      data: {
        ...response.data,
        visits: normalizeDashboardStats(response.data?.visits || {}),
        saturation: normalizeSaturationData(response.data?.saturation || {}),
        staff: (response.data?.staff || []).map(normalizeStaff),
      },
    };
  },

  /** GET /api/dashboard/stats — overall KPIs */
  stats: async () => {
    const response = await request("/dashboard/stats");
    return {
      ...response,
      data: normalizeDashboardStats(response.data),
    };
  },

  /** GET /api/dashboard/saturation — zone fill rates */
  saturation: async () => {
    const response = await request("/dashboard/saturation");
    return {
      ...response,
      data: normalizeSaturationData(response.data),
    };
  },

  /** GET /api/dashboard/performance?period=today */
  performance: (period = "today") =>
    request(`/dashboard/performance?period=${period}`),
};

// ─── Queue ─────────────────────────────────────────────────
export const queueApi = {
  /** GET /api/queue */
  list: async (zone) => {
    const response = await request(
      `/queue${zone ? `?zone=${encodeURIComponent(zone)}` : ""}`,
    );
    return {
      ...response,
      data: (response.data || []).map(normalizeQueueItem),
    };
  },

  /** POST /api/queue/call */
  call: (zone_id, resource_id) =>
    request("/queue/call", {
      method: "POST",
      body: JSON.stringify({ zone_id, resource_id }),
    }),

  /** POST /api/queue/call-specific */
  callSpecific: (visit_id) =>
    request("/queue/call-specific", {
      method: "POST",
      body: JSON.stringify({ visit_id }),
    }),

  /** PUT /api/queue/:visitId/position */
  updatePosition: (visitId, newPosition) =>
    request(`/queue/${visitId}/position`, {
      method: "PUT",
      body: JSON.stringify({ new_position: newPosition }),
    }),

  /** DELETE /api/queue/:visitId */
  removeFromQueue: (visitId) =>
    request(`/queue/${visitId}`, { method: "DELETE" }),
};

// ─── Staff ─────────────────────────────────────────────────
export const staffApi = {
  /** GET /api/staff/availability */
  availability: async (role, zone) => {
    const params = new URLSearchParams();
    if (role) params.set("role", role);
    if (zone) params.set("zone", zone);
    const qs = params.toString();
    const response = await request(`/staff/availability${qs ? `?${qs}` : ""}`);
    return {
      ...response,
      data: (response.data || []).map(normalizeStaff),
    };
  },

  /** PUT /api/staff/:id/availability — body: { is_available: boolean } */
  updateAvailability: (id, isAvailable) =>
    request(`/staff/${id}/availability`, {
      method: "PUT",
      body: JSON.stringify({ is_available: isAvailable }),
    }),

  /** GET /api/staff */
  list: async (role) => {
    const response = await request(
      `/staff${role ? `?role=${encodeURIComponent(role)}` : ""}`,
    );
    return {
      ...response,
      data: (response.data || []).map(normalizeStaff),
    };
  },
};

// ─── Triage ────────────────────────────────────────────────
export const triageApi = {
  /** GET /api/triage/visit/:visitId */
  getByVisit: (visitId) => request(`/triage/visit/${visitId}`),

  /** POST /api/triage/nurse */
  submitNurse: (payload) =>
    request("/triage/nurse", { method: "POST", body: JSON.stringify(payload) }),

  /** POST /api/triage/analyze — real-time free-text AI analysis */
  analyze: (chief_complaint) =>
    request("/triage/analyze", {
      method: "POST",
      body: JSON.stringify({ chief_complaint }),
    }),
};

// ─── Visits ────────────────────────────────────────────────
export const visitsApi = {
  /** GET /api/visits/active */
  active: async (zone, priority) => {
    const params = new URLSearchParams();
    if (zone) params.set("zone", zone);
    if (priority) params.set("priority", priority);
    const qs = params.toString();
    const response = await request(`/visits/active${qs ? `?${qs}` : ""}`);
    return {
      ...response,
      data: (response.data || []).map(normalizeVisit),
    };
  },

  /** POST /api/visits/:id/departure */
  departure: (id) => request(`/visits/${id}/departure`, { method: "POST" }),

  /** POST /api/visits/:id/transfer — réaffectation vers une autre spécialité/zone */
  transfer: (id, { target_zone_id, reason }) =>
    request(`/visits/${id}/transfer`, {
      method: "POST",
      body: JSON.stringify({ target_zone_id, reason }),
    }),

  /** GET /api/visits/:id */
  getById: async (id) => {
    const response = await request(`/visits/${id}`);
    return {
      ...response,
      data: normalizeVisit(response.data),
    };
  },

  /** POST /api/visits */
  create: (payload) =>
    request("/visits", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** PUT /api/visits/:id/status */
  updateStatus: async (id, status) => {
    // Map UI status -> DB-allowed status (chk_visit_status)
    const statusMap = {
      registered: "waiting",
      triaged: "triaged",
      in_treatment: "in_treatment",
      in_consultation: "in_treatment",
      transferred: "transferred",
      discharged: "discharged",
      deceased: "left_without_seen",
      left_without_seen: "left_without_seen",
      waiting: "waiting",
    };

    const raw = String(status || "")
      .toLowerCase()
      .trim();
    const mappedStatus = statusMap[raw] || "waiting";

    return request(`/visits/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ status: mappedStatus }),
    });
  },
};

// ─── Consultations ─────────────────────────────────────────
export const consultationsApi = {
  /** GET /api/consultations/mine?status=active|ended */
  mine: (status) =>
    request(
      `/consultations/mine${status ? `?status=${encodeURIComponent(status)}` : ""}`,
    ),

  /** POST /api/consultations */
  start: (payload) =>
    request("/consultations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** POST /api/consultations/:id/end */
  end: (id, payload) =>
    request(`/consultations/${id}/end`, {
      method: "POST",
      body: JSON.stringify(payload || {}),
    }),

  /** GET /api/consultations/:id */
  getById: (id) => request(`/consultations/${id}`),
};

// ─── Patients ──────────────────────────────────────────────
export const patientsApi = {
  /** POST /api/patients */
  create: (payload) =>
    request("/patients", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** GET /api/patients/search */
  search: (query) =>
    request(`/patients/search?query=${encodeURIComponent(query)}`),

  /** GET /api/patients */
  list: (page = 1, limit = 20, search = "", includeInactive = false) => {
    const params = new URLSearchParams();
    params.set("page", page);
    params.set("limit", limit);
    if (search) params.set("search", search);
    if (includeInactive) params.set("include_inactive", "true");
    return request(`/patients?${params.toString()}`);
  },

  /** GET /api/patients/:id */
  getById: (id) => request(`/patients/${id}`),

  /** PUT /api/patients/:id */
  update: (id, payload) =>
    request(`/patients/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  /** GET /api/patients/:id/history */
  history: (id) => request(`/patients/${id}/history`),

  /** DELETE /api/patients/:id */
  remove: (id) => request(`/patients/${id}`, { method: "DELETE" }),

  /** POST /api/patients/:id/restore */
  restore: (id) => request(`/patients/${id}/restore`, { method: "POST" }),
};

// ─── Resources (Rooms/Beds/Spaces) ─────────────────────────────
export const resourcesApi = {
  /** POST /api/resources */
  create: (payload) =>
    request("/resources", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** GET /api/resources */
  list: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.type) qs.set("type", params.type);
    if (params.zone) qs.set("zone", params.zone);
    if (params.status) qs.set("status", params.status);
    const query = qs.toString();
    return request(`/resources${query ? `?${query}` : ""}`);
  },

  /** GET /api/resources/available */
  available: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.type) qs.set("type", params.type);
    if (params.zone_id) qs.set("zone_id", params.zone_id);
    const query = qs.toString();
    return request(`/resources/available${query ? `?${query}` : ""}`);
  },

  /** POST /api/resources/assign */
  assign: (visit_id, resource_id) =>
    request("/resources/assign", {
      method: "POST",
      body: JSON.stringify({ visit_id, resource_id }),
    }),

  /** POST /api/resources/:id/release */
  release: (id) => request(`/resources/${id}/release`, { method: "POST" }),

  /** GET /api/resources/floorplan */
  floorplan: () => request("/resources/floorplan"),

  /** GET /api/resources/rooms-with-doctors */
  roomsWithDoctors: () => request("/resources/rooms-with-doctors"),

  /** GET /api/resources/doctors */
  doctors: () => request("/resources/doctors"),

  /** POST /api/resources/rooms/:id/doctors */
  assignDoctorToRoom: (roomId, doctor_id, notes = "", role = "doctor") =>
    request(`/resources/rooms/${roomId}/doctors`, {
      method: "POST",
      body: JSON.stringify({ doctor_id, notes, role }),
    }),

  /** DELETE /api/resources/rooms/:id/doctors/:doctorId */
  unassignDoctorFromRoom: (roomId, doctorId) =>
    request(`/resources/rooms/${roomId}/doctors/${doctorId}`, {
      method: "DELETE",
    }),

  /** PUT /api/resources/:id */
  update: (id, payload) =>
    request(`/resources/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  /** DELETE /api/resources/:id */
  remove: (id) =>
    request(`/resources/${id}`, { method: "DELETE" }),
};

// ─── Users (Admin) ─────────────────────────────────────────────
export const usersApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.search) qs.set("search", params.search);
    if (params.role) qs.set("role", params.role);
    if (params.is_active !== undefined) qs.set("is_active", params.is_active);
    const query = qs.toString();
    return request(`/users${query ? `?${query}` : ""}`);
  },

  getById: (id) => request(`/users/${id}`),

  update: (id, payload) =>
    request(`/users/${id}`, { method: "PUT", body: JSON.stringify(payload) }),

  assignRole: (userId, roleId) =>
    request("/auth/admin/assign-role", {
      method: "POST",
      body: JSON.stringify({ user_id: userId, role_id: roleId }),
    }),
};

// ─── Zones (Admin) ────────────────────────────────────────────
export const zonesApi = {
  list: () => request("/zones"),

  update: (id, payload) =>
    request(`/zones/${id}`, { method: "PUT", body: JSON.stringify(payload) }),
};

// ─── Symptoms (Admin) ─────────────────────────────────────────
export const symptomsApi = {
  list: (category) => {
    const qs = category ? `?category=${encodeURIComponent(category)}` : "";
    return request(`/symptoms${qs}`);
  },

  create: (payload) =>
    request("/symptoms", { method: "POST", body: JSON.stringify(payload) }),

  update: (id, payload) =>
    request(`/symptoms/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  remove: (id) => request(`/symptoms/${id}`, { method: "DELETE" }),
};

// ─── Audit Logs (Admin) ───────────────────────────────────────
export const auditApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", params.page);
    if (params.limit) qs.set("limit", params.limit);
    if (params.start_date) qs.set("start_date", params.start_date);
    if (params.end_date) qs.set("end_date", params.end_date);
    if (params.user_id) qs.set("user_id", params.user_id);
    if (params.action) qs.set("action", params.action);
    const query = qs.toString();
    return request(`/audit-logs${query ? `?${query}` : ""}`);
  },
};

// ─── Roles ────────────────────────────────────────────────────
export const rolesApi = {
  list: () => request("/roles"),
};

// ─── Health / Debug ───────────────────────────────────────────
const HEALTH_BASE = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/api$/, "")
  : "http://localhost:5000";

export const healthApi = {
  check: () => fetch(`${HEALTH_BASE}/health`).then((r) => r.json()),
  debug: () => fetch(`${HEALTH_BASE}/debug`).then((r) => r.json()),
};

export default request;
