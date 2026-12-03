export type ViolationType = "ROKOK" | "VAPE";
export type IncidentStatus = "OPEN" | "ACK" | "ESCALATED" | "CLOSED";
export type Status3D = "baru" | "ditangani" | "selesai";
export type IncidentSource = "QR_ANONIM" | "STAF_POLI" | "SENSOR_UDARA";

export interface Zone {
  kode: string;
  zone_id: string;
  nama: string;
  lantai: string;
  lantai_num: number;
  kategori: string;
  prioritas: number;
  sensor_aktif: number;
}

export interface Incident {
  id: string;
  laporan_id: string;
  kode_zona: string;
  zone_id: string;
  mesh_name: string | null;
  nama_zona: string;
  lantai: string;
  lantai_num: number;
  kategori: string;
  sumber: IncidentSource;
  jenis: ViolationType;
  catatan: string;
  status: IncidentStatus;
  status_3d: Status3D;
  created_at: string;
  ack_at: string | null;
  escalated_at: string | null;
  closed_at: string | null;
  ditangani_oleh: string;
  ditangani_pada: string | null;
  selesai_pada: string | null;
  foto_url: string | null;
  durasi_sla_detik: number | null;
  tindak_lanjut: string;
}

export interface SimrsReminder {
  id: string;
  kode_antrean: string;
  poli: string;
  kanal: string;
  pesan_ktr: number;
  created_at: string;
}

export interface PatrolLog {
  id: string;
  kode_zona: string;
  nama_zona: string;
  shift: string;
  temuan_puntung: number;
  bau_asap: number;
  catatan: string;
  created_at: string;
}

export interface PkrsReferral {
  id: string;
  poli: string;
  paparan_rumah: number;
  rujukan_konseling: number;
  created_at: string;
}

export interface PrivacyAuditLog {
  id: string;
  event_type: string;
  kode_zona: string;
  detail: string;
  created_at: string;
}

export interface ZoneStat {
  kode: string;
  nama: string;
  prioritas: number;
  total_insiden: number;
  total_vape: number;
  total_rokok: number;
  aktif: number;
}

export interface AnalyticsResponse {
  summary: {
    totalInsiden: number;
    insidenAktif: number;
    slaCompliancePct: number;
    avgSlaSeconds: number;
    slaTargetSeconds: number;
    totalPatroli: number;
    totalPuntung: number;
    totalSkriningPkrs: number;
    totalRujukanPkrs: number;
    totalPengingatSimrs: number;
  };
  byZone: ZoneStat[];
  hourlyCounts: Array<{ hour: number; count: number }>;
  recentIncidents: Incident[];
  auditLogs: PrivacyAuditLog[];
}
