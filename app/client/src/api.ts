import type {
  AnalyticsResponse,
  Incident,
  IncidentStatus,
  ViolationType,
  Zone,
} from "./types";

export const API_BASE = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_URL || "").replace(/\/+$/, "");

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(apiUrl(url), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(body.error || `Permintaan gagal (${res.status})`);
  }
  return body;
}

export const api = {
  getSessionToken: () => requestJson<{ token: string }>("/api/session-token"),
  getZones: () => requestJson<{ zones: Zone[] }>("/api/zones"),
  getIncidents: () => requestJson<{ incidents: Incident[] }>("/api/incidents"),
  getActiveIncidents: () => requestJson<{ incidents: Incident[] }>("/api/incidents/active"),

  submitAnonymousReport: (
    payload: { kode_zona: string; jenis: ViolationType; catatan: string },
    token: string
  ) =>
    requestJson<{ incident: Incident }>("/api/incidents", {
      method: "POST",
      headers: { "x-ktr-token": token },
      body: JSON.stringify(payload),
    }),

  submitStaffReport: (payload: { kode_zona: string; jenis: ViolationType; catatan: string }) =>
    requestJson<{ incident: Incident }>("/api/incidents", {
      method: "POST",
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
      body: JSON.stringify({ status, tindak_lanjut, ditangani_oleh }),
    }),

  getAnalytics: () => requestJson<AnalyticsResponse>("/api/analytics"),
};
