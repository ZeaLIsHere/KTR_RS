import type {
  AnalyticsResponse,
  Incident,
  IncidentStatus,
  PatrolLog,
  PkrsReferral,
  SimrsReminder,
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

  triggerSensorThreshold: (payload: { kode_zona: string; pm25: number; voc: number }) =>
    requestJson<{ incident: Incident }>("/api/incidents/sensor", {
      method: "POST",
      body: JSON.stringify(payload),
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

  getReminders: () => requestJson<{ reminders: SimrsReminder[] }>("/api/simrs/reminders"),
  registerQueue: (payload: { poli: string; kanal: string }) =>
    requestJson<{ reminder: SimrsReminder; pesan_terkirim: string }>("/api/simrs/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getPatrolLogs: () => requestJson<{ logs: PatrolLog[] }>("/api/patrol"),
  createPatrolLog: (payload: {
    kode_zona: string;
    shift: string;
    temuan_puntung: number;
    bau_asap: boolean;
    catatan: string;
  }) =>
    requestJson<{ log: PatrolLog }>("/api/patrol", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getPkrsReferrals: () => requestJson<{ referrals: PkrsReferral[] }>("/api/pkrs"),
  createPkrsReferral: (payload: {
    poli: string;
    paparan_rumah: boolean;
    rujukan_konseling: boolean;
  }) =>
    requestJson<{ referral: PkrsReferral }>("/api/pkrs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getAnalytics: () => requestJson<AnalyticsResponse>("/api/analytics"),
};
