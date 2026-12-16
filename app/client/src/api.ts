import type {
  AnalyticsResponse,
  Incident,
  IncidentStatus,
  StaffUser,
  ViolationType,
  Zone,
} from "./types";

export const API_BASE = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_URL || "").replace(/\/+$/, "");

const TOKEN_STORAGE_KEY = "ktr_staff_token";

export function getStoredStaffToken(): string {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setStoredStaffToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function requestJson<T>(url: string, init?: RequestInit & { requireAuth?: boolean }): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers as Record<string, string> | undefined),
  };

  if (init?.requireAuth) {
    const token = getStoredStaffToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(apiUrl(url), {
    ...init,
    headers,
  });
  const body = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(body.error || `Permintaan gagal (${res.status})`);
  }
  return body;
}

export const api = {
  // Public endpoints (visitors & QR flow)
  getSessionToken: () => requestJson<{ token: string }>("/api/session-token"),
  getZones: () => requestJson<{ zones: Zone[] }>("/api/zones"),

  submitAnonymousReport: (
    payload: { kode_zona: string; jenis: ViolationType; catatan: string },
    token: string
  ) =>
    requestJson<{ incident: Incident }>("/api/incidents", {
      method: "POST",
      headers: { "x-ktr-token": token },
      body: JSON.stringify(payload),
    }),

  // Staff authentication
  login: (payload: { username: string; password: string }) =>
    requestJson<{ token: string; user: StaffUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getMe: () => requestJson<{ user: StaffUser }>("/api/auth/me", { requireAuth: true }),

  logout: () =>
    requestJson<{ ok: boolean }>("/api/auth/logout", {
      method: "POST",
      requireAuth: true,
    }),

  // Protected staff endpoints
  getIncidents: () => requestJson<{ incidents: Incident[] }>("/api/incidents", { requireAuth: true }),
  getActiveIncidents: () =>
    requestJson<{ incidents: Incident[] }>("/api/incidents/active", { requireAuth: true }),

  submitStaffReport: (payload: { kode_zona: string; jenis: ViolationType; catatan: string }) =>
    requestJson<{ incident: Incident }>("/api/incidents", {
      method: "POST",
      requireAuth: true,
      body: JSON.stringify({ ...payload, sumber: "STAF_POLI" }),
    }),

  updateIncidentStatus: (
    id: string,
    status: IncidentStatus | "ditangani" | "selesai",
    tindak_lanjut?: string,
    ditangani_oleh?: string
  ) =>
    requestJson<{ incident: Incident }>(`/api/incidents/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      requireAuth: true,
      body: JSON.stringify({ status, tindak_lanjut, ditangani_oleh }),
    }),

  getAnalytics: () => requestJson<AnalyticsResponse>("/api/analytics", { requireAuth: true }),
};
