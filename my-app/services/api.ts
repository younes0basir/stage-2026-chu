/**
 * PICU — API Client
 *
 * Backend URL configuration:
 *  • Physical device   → 'http://192.168.1.15:5000/api' (Current machine IP)
 *  • Android Emulator  → 'http://10.0.2.2:5000/api'
 *  • iOS Simulator     → 'http://localhost:5000/api'
 *  • Web               → 'http://localhost:5000/api'
 */
import { Platform } from 'react-native';
import Constants from 'expo-constants';

const getApiBaseUrl = () => {
  // Check for environment variable first (highest priority)
  const envApiUrl = Constants.expoConfig?.extra?.apiUrl || process.env.EXPO_PUBLIC_API_URL;
  if (envApiUrl) {
    return envApiUrl;
  }

  // Fall back to platform-specific defaults
  if (Platform.OS === 'android') {
    // For physical Android device, use machine IP
    return 'http://192.168.1.15:5000/api';
  } else if (Platform.OS === 'ios') {
    // For physical iOS device, use machine IP
    return 'http://192.168.1.15:5000/api';
  } else if (Platform.OS === 'web') {
    // Web uses localhost
    return 'http://localhost:5000/api';
  } else {
    // Default fallback
    return 'http://192.168.1.15:5000/api';
  }
};

export const API_BASE = getApiBaseUrl();

// ─── Shared types ─────────────────────────────────────────────────────────────

export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  is_active?: boolean;
  is_available?: boolean;
  current_zone_id?: number;
  roles: string[];
  created_at?: string;
}

/** Returned by GET /api/patients/public/tracking/:cin */
export interface TrackingData {
  first_name: string;
  last_name: string;
  status: string;
  arrival_time: string;
  queue_position: number | null;
  estimated_minutes: number | null;
  called_at: string | null;
  priority: string | null;
  zone_name: string | null;
}

/** Returned by GET /api/dashboard/stats */
export interface DashboardStats {
  total_patients_today: number;
  active_visits: number;
  patients_in_queue: number;
  average_wait_time: number;
  available_doctors: number;
  available_nurses: number;
  available_resources: number;
}

// ─── Internal helper ──────────────────────────────────────────────────────────

interface ApiOkResponse<T> {
  success: true;
  data: T;
  message: string;
  timestamp: string;
}

interface ApiErrorResponse {
  success: false;
  error: string;
  message?: string;
  code: string;
  timestamp: string;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const json: ApiOkResponse<T> | ApiErrorResponse = await response.json();

  if (!json.success) {
    const err = json as ApiErrorResponse;
    throw new Error(err.error || err.message || `HTTP ${response.status}`);
  }

  return (json as ApiOkResponse<T>).data;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const authApi = {
  login: (email: string, password: string) =>
    request<{ user: User; token: string; refresh_token: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
    ),

  me: (token: string) => request<User>('/auth/me', {}, token),

  logout: (token: string) =>
    request<null>('/auth/logout', { method: 'POST' }, token),
};

// ─── Patient tracking (public — no auth) ──────────────────────────────────────

export const trackingApi = {
  /** Search the most recent active visit for a given CIN (national ID). */
  getByCin: async (cin: string): Promise<TrackingData> => {
    const res = await fetch(
      `${API_BASE}/patients/public/tracking/${encodeURIComponent(cin.trim())}`,
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(
        json.message || json.error || 'Erreur de connexion au serveur',
      );
    }
    return json.data as TrackingData;
  },
};

// ─── Active visits (staff) ──────────────────────────────────────────────────

export interface ActiveVisit {
  id: number;
  patient_id: number;
  first_name: string;
  last_name: string;
  national_id: string;
  status: string;
  arrival_time: string;
  chief_complaint: string | null;
  zone_name: string | null;
  triage_priority: string | null;
  queue_position: number | null;
  estimated_minutes: number | null;
}

export const visitsApi = {
  /** GET /api/visits/active — liste des visites non terminées */
  getActive: (token: string) =>
    request<ActiveVisit[]>('/visits/active', {}, token),

  /** POST /api/visits/:id/departure — sortie autorisée (discharge) */
  discharge: (id: number, token: string) =>
    request<ActiveVisit>(`/visits/${id}/departure`, { method: 'POST' }, token),

  /** PUT /api/visits/:id/status — mise à jour statut libre (ex: left_without_seen) */
  updateStatus: (id: number, status: string, token: string) =>
    request<ActiveVisit>(
      `/visits/${id}/status`,
      { method: 'PUT', body: JSON.stringify({ status }) },
      token,
    ),
};

// ─── Consultations (doctor) ─────────────────────────────────────────────────

export interface Consultation {
  id: number;
  visit_id: number;
  doctor_id: number;
  resource_assignment_id: number | null;
  started_at: string;
  ended_at: string | null;
  diagnosis: string | null;
  notes: string | null;
  // joined fields
  visit_code: string;
  visit_status: string;
  zone_id: number | null;
  zone_name: string | null;
  patient_id: number;
  patient_first_name: string;
  patient_last_name: string;
  patient_national_id: string;
  resource_id: number | null;
  resource_name: string | null;
  resource_type: string | null;
}

export const consultationsApi = {
  /** GET /api/consultations/mine?status=active */
  mine: (token: string, status?: 'active' | 'ended') =>
    request<Consultation[]>(
      `/consultations/mine${status ? `?status=${status}` : ''}`,
      {},
      token,
    ),

  /** POST /api/consultations/:id/end */
  end: (id: number, diagnosis: string, notes: string, token: string) =>
    request<Consultation>(
      `/consultations/${id}/end`,
      { method: 'POST', body: JSON.stringify({ diagnosis, notes }) },
      token,
    ),
};

// ─── Dashboard ────────────────────────────────────────────────────────────────

export const dashboardApi = {
  getStats: (token: string) =>
    request<DashboardStats>('/dashboard/stats', {}, token),
};

// ─── Queue ─────────────────────────────────────────────────────────────────────

export interface QueueItem {
  visit_id: number;
  unique_code: string;
  chief_complaint: string;
  visit_status: string;
  arrival_time: string;
  zone_id: number | null;
  first_name: string;
  last_name: string;
  zone_name: string | null;
  triage_priority: string | null;
  triage_source: string;
  queue_id: number;
  queue_priority: string | null;
  queue_position: number | null;
  estimated_minutes: number | null;
  called_at: string | null;
  resource_assignment_id: number | null;
  resource_name: string | null;
  resource_type: string | null;
}

export interface QueuePosition {
  position: number;
  estimated_wait_minutes: number;
  priority: string;
  zone: string;
}

export const queueApi = {
  getQueue: (token: string, zone?: string, status?: 'waiting' | 'called' | 'assigned') => {
    const params = new URLSearchParams();
    if (zone) params.append('zone', zone);
    if (status) params.append('status', status);
    const queryString = params.toString();
    return request<QueueItem[]>(
      `/queue${queryString ? `?${queryString}` : ''}`,
      {},
      token
    );
  },

  getCalledPatients: (token: string, zone?: string) => {
    const params = new URLSearchParams();
    if (zone) params.append('zone', zone);
    const queryString = params.toString();
    return request<QueueItem[]>(
      `/queue/called-patients${queryString ? `?${queryString}` : ''}`,
      {},
      token
    );
  },

  assignToBed: (token: string, visitId: number, resourceId: number) =>
    request<{ visit_id: number; resource_id: number; resource_name: string; zone_name: string; assignment_id: number }>(
      '/queue/assign-to-bed',
      { method: 'POST', body: JSON.stringify({ visit_id: visitId, resource_id: resourceId }) },
      token
    ),

  getPosition: (token: string, visitId: string) =>
    request<QueuePosition>(`/queue/position/${visitId}`, {}, token),

  callNext: (token: string, zoneId: number, resourceId?: number) =>
    request<{ visit: any; routing: any }>(
      '/queue/call',
      { method: 'POST', body: JSON.stringify({ zone_id: zoneId, resource_id: resourceId }) },
      token
    ),

  updatePosition: (token: string, visitId: string, newPosition: number) =>
    request<QueueItem>(
      `/queue/${visitId}/position`,
      { method: 'PUT', body: JSON.stringify({ new_position: newPosition }) },
      token
    ),

  removeFromQueue: (token: string, visitId: string) =>
    request<null>(`/queue/${visitId}`, { method: 'DELETE' }, token),
};
