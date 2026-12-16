import { useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useIncidents } from "../context/IncidentsContext";
import { SourceLabel, StatusBadge, TypeBadge } from "./StatusBadge";
import type { IncidentStatus, Zone } from "../types";
import type { ZoneAlertSummary } from "../utils/zoneStatus";

interface ZoneDetailPanelProps {
  zone: Zone;
  summary: ZoneAlertSummary | undefined;
  onClose: () => void;
}

export function ZoneDetailPanel({ zone, summary, onClose }: ZoneDetailPanelProps) {
  const { user } = useAuth();
  const { unit, applyIncidentUpdate } = useIncidents();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const canUpdateStatus = user?.role === "KEAMANAN" || user?.role === "TIM_KTR";

  const incidents = summary?.incidents ?? [];
  const criticalStatus = summary?.criticalStatus ?? "selesai";

  async function handleAction(
    incidentId: string,
    nextStatus: IncidentStatus | "ditangani" | "selesai",
    defaultNote: string
  ) {
    setBusyId(incidentId);
    setError("");
    try {
      const customNote = noteById[incidentId]?.trim();
      const res = await api.updateIncidentStatus(
        incidentId,
        nextStatus,
        customNote || defaultNote,
        unit
      );
      applyIncidentUpdate(res.incident);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui status laporan.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card zone-detail-card" aria-label={`Detail zona ${zone.nama}`}>
      <div className="zone-detail-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <MapPin size={16} strokeWidth={1.6} color="var(--accent)" aria-hidden="true" />
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 600 }}>{zone.nama}</h3>
          </div>
          <div className="mono" style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 4 }}>
            {zone.lantai} · zone_{zone.zone_id} ({zone.kode})
          </div>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          style={{ minHeight: 32, padding: "4px 8px" }}
          onClick={onClose}
          aria-label="Tutup panel detail zona"
        >
          <X size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 8, margin: "12px 0", flexWrap: "wrap" }}>
        {criticalStatus === "baru" ? (
          <span className="status-pill status-pill-danger">
            <AlertTriangle size={14} strokeWidth={1.8} aria-hidden="true" />
            Alert Baru ({incidents.length} aktif)
          </span>
        ) : criticalStatus === "ditangani" ? (
          <span className="status-pill status-pill-warn">
            <Clock size={14} strokeWidth={1.8} aria-hidden="true" />
            Sedang Ditangani ({incidents.length} aktif)
          </span>
        ) : (
          <span className="status-pill status-pill-ok">
            <ShieldCheck size={14} strokeWidth={1.8} aria-hidden="true" />
            Normal / Bebas Asap
          </span>
        )}
      </div>

      {error && (
        <div className="alert-box alert-danger" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      {incidents.length === 0 ? (
        <div style={{ fontSize: 13.5, color: "var(--ink-secondary)" }}>
          <p style={{ margin: "0 0 12px" }}>
            Tidak ada pelanggaran KTR aktif di zona ini. Seluruh laporan sebelumnya telah diselesaikan.
          </p>
          <Link
            to={`/lapor?zona=${encodeURIComponent(zone.kode)}`}
            className="btn btn-secondary"
            style={{ minHeight: 34, fontSize: 13 }}
          >
            Buka form laporan QR zona ini
            <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="form-stack" style={{ gap: 12 }}>
          {incidents.map((inc) => (
            <article
              key={inc.id}
              style={{
                border: "1px solid var(--border-strong)",
                borderRadius: "var(--radius-md)",
                padding: 12,
                backgroundColor: inc.status_3d === "baru" ? "var(--danger-bg)" : "var(--warn-bg)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
                <span className="mono" style={{ fontSize: 12, fontWeight: 600 }}>
                  {inc.id}
                </span>
                <StatusBadge status={inc.status} />
              </div>

              <div style={{ fontSize: 12.5, color: "var(--ink-secondary)", display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
                <TypeBadge jenis={inc.jenis} />
                <span>·</span>
                <span>{SourceLabel({ sumber: inc.sumber })}</span>
                <span>·</span>
                <span>{new Date(inc.created_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</span>
              </div>

              {inc.catatan && (
                <p style={{ margin: "0 0 8px", fontSize: 13, color: "var(--ink-primary)" }}>
                  {inc.catatan}
                </p>
              )}

              {inc.foto_url && (
                <img
                  src={inc.foto_url}
                  alt={`Bukti lokasi ${zone.nama}`}
                  style={{ width: "100%", maxHeight: 140, objectFit: "cover", borderRadius: 6, marginBottom: 8 }}
                />
              )}

              {inc.ditangani_oleh && (
                <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginBottom: 8 }}>
                  Ditangani oleh: <strong>{inc.ditangani_oleh}</strong>
                  {inc.tindak_lanjut ? ` — ${inc.tindak_lanjut}` : ""}
                </div>
              )}

              {canUpdateStatus ? (
                <>
                  <div className="field" style={{ marginBottom: 8 }}>
                    <label htmlFor={`note-${inc.id}`} style={{ fontSize: 12 }}>
                      Catatan tindakan (opsional)
                    </label>
                    <input
                      id={`note-${inc.id}`}
                      type="text"
                      className="input"
                      style={{ minHeight: 34, padding: "4px 10px", fontSize: 12.5, backgroundColor: "var(--bg-surface)" }}
                      maxLength={180}
                      value={noteById[inc.id] ?? ""}
                      onChange={(e) => setNoteById((prev) => ({ ...prev, [inc.id]: e.target.value }))}
                      placeholder="Contoh: Petugas telah menegur secara persuasif."
                    />
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {(inc.status === "OPEN" || inc.status_3d === "baru") && (
                      <button
                        type="button"
                        className="btn btn-warn"
                        style={{ minHeight: 34, padding: "4px 12px", fontSize: 12.5 }}
                        disabled={busyId === inc.id}
                        onClick={() =>
                          handleAction(inc.id, "ditangani", "Petugas keamanan menuju lokasi untuk penanganan.")
                        }
                      >
                        <Clock size={14} strokeWidth={1.6} aria-hidden="true" />
                        Tandai Ditangani
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ minHeight: 34, padding: "4px 12px", fontSize: 12.5 }}
                      disabled={busyId === inc.id}
                      onClick={() =>
                        handleAction(inc.id, "selesai", "Pelanggar telah diarahkan keluar kawasan rumah sakit.")
                      }
                    >
                      <CheckCircle2 size={14} strokeWidth={1.6} aria-hidden="true" />
                      Selesai
                    </button>
                  </div>
                </>
              ) : (
                <div style={{ fontSize: 12, color: "var(--ink-muted)" }}>
                  Tindak lanjut status SLA dikelola oleh Regu Keamanan atau Tim KTR.
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
