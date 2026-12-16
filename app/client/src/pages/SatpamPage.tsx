import { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  Building2,
  CheckCircle2,
  Clock,
  Crosshair,
  Layers,
  RotateCcw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api } from "../api";
import { FloorplanFallback2D } from "../components/FloorplanFallback2D";
import {
  HospitalScene3D,
  type CameraFocusRequest,
  type FloorFilter,
} from "../components/HospitalScene3D";
import { SourceLabel, StatusBadge, TypeBadge } from "../components/StatusBadge";
import { ZoneDetailPanel } from "../components/ZoneDetailPanel";
import { useIncidents } from "../context/IncidentsContext";
import type { Incident } from "../types";
import { isAudioLockedByBrowser, playAlertChime, unlockAlertAudio } from "../utils/alertAudio";

function formatTimer(seconds: number): string {
  const abs = Math.max(0, Math.floor(seconds));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SatpamPage() {
  const {
    zones,
    escalatedIncidents,
    escalatedZoneSummaries,
    sseConnected,
    lastEscalatedIncident,
    escalatedSeq,
    applyIncidentUpdate,
  } = useIncidents();

  const [historyIncidents, setHistoryIncidents] = useState<Incident[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [soundMuted, setSoundMuted] = useState(false);
  const [audioNeedsGesture, setAudioNeedsGesture] = useState(() => isAudioLockedByBrowser());
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<FloorFilter>("all");
  const [autoFocusEnabled, setAutoFocusEnabled] = useState(true);
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest | null>(null);
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadHistory = useCallback(() => {
    api
      .getIncidents()
      .then((res) => {
        setHistoryIncidents(
          res.incidents.filter((i) => i.status === "CLOSED" && Boolean(i.escalated_at))
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadHistory();
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [loadHistory]);

  // Unlock browser Web Audio politely on first user interaction
  useEffect(() => {
    const unlockOnGesture = () => {
      unlockAlertAudio().then((ok) => {
        if (ok) setAudioNeedsGesture(false);
      });
    };
    window.addEventListener("pointerdown", unlockOnGesture, { once: true });
    window.addEventListener("keydown", unlockOnGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlockOnGesture);
      window.removeEventListener("keydown", unlockOnGesture);
    };
  }, []);

  const triggerFocus = useCallback((zoneId: string | null) => {
    setFocusRequest((prev) => ({ zoneId, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  const handleSelectZone = useCallback(
    (zoneId: string) => {
      const zoneObj = zones.find((z) => z.zone_id === zoneId);
      if (zoneObj && selectedFloor !== "all" && selectedFloor !== zoneObj.lantai_num) {
        setSelectedFloor(zoneObj.lantai_num === 2 ? 2 : 1);
      }
      setSelectedZoneId(zoneId);
      triggerFocus(zoneId);
    },
    [zones, selectedFloor, triggerFocus]
  );

  // React to new escalation request from Tim KTR or Admin
  useEffect(() => {
    if (!lastEscalatedIncident || escalatedSeq === 0) return;

    const chimeResult = playAlertChime(soundMuted);
    if (chimeResult.needsGesture) {
      setAudioNeedsGesture(true);
    }

    if (autoFocusEnabled && lastEscalatedIncident.zone_id) {
      const zoneObj = zones.find((z) => z.zone_id === lastEscalatedIncident.zone_id);
      if (zoneObj && selectedFloor !== "all" && selectedFloor !== zoneObj.lantai_num) {
        setSelectedFloor(zoneObj.lantai_num === 2 ? 2 : 1);
      }
      setSelectedZoneId(lastEscalatedIncident.zone_id);
      triggerFocus(lastEscalatedIncident.zone_id);
    }
  }, [
    escalatedSeq,
    lastEscalatedIncident,
    autoFocusEnabled,
    soundMuted,
    zones,
    selectedFloor,
    triggerFocus,
  ]);

  async function handleToggleSound() {
    if (soundMuted) {
      const unlocked = await unlockAlertAudio();
      setAudioNeedsGesture(!unlocked);
      setSoundMuted(false);
    } else {
      setSoundMuted(true);
    }
  }

  async function handleEnableAudioGesture() {
    const unlocked = await unlockAlertAudio();
    setAudioNeedsGesture(!unlocked);
    if (unlocked && !soundMuted) {
      playAlertChime(false);
    }
  }

  async function handleCompleteTask(id: string) {
    setBusyId(id);
    setError("");
    try {
      const res = await api.updateIncidentStatus(
        id,
        "CLOSED",
        "Satpam telah menindaklanjuti di lokasi dan menertibkan area."
      );
      applyIncidentUpdate(res.incident);
      loadHistory();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menyelesaikan tugas Satpam.");
    } finally {
      setBusyId(null);
    }
  }

  const selectedZone = selectedZoneId
    ? zones.find((z) => z.zone_id === selectedZoneId) ?? null
    : null;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Tugas &amp; Lokasi Satpam</h1>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              fontSize: 13,
              color: sseConnected ? "var(--ink-secondary)" : "var(--warn-text)",
            }}
          >
            <span
              className="live-dot"
              style={{ color: sseConnected ? "var(--ok-text)" : "var(--warn-text)" }}
              aria-hidden="true"
            />
            {sseConnected ? "Terhubung" : "Menghubungkan..."}
          </span>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleToggleSound}
            aria-pressed={!soundMuted}
          >
            {soundMuted ? (
              <VolumeX size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
            {soundMuted ? "Suara senyap" : "Suara aktif"}
          </button>

          {audioNeedsGesture && !soundMuted && (
            <button
              type="button"
              className="btn btn-warn"
              style={{ minHeight: 34, padding: "4px 10px", fontSize: 12.5 }}
              onClick={handleEnableAudioGesture}
            >
              Aktifkan audio browser
            </button>
          )}
        </div>
      </div>

      {escalatedIncidents.length > 0 && (
        <div className="alert-box alert-danger" role="alert" style={{ marginBottom: 16 }}>
          <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Permintaan Eskalasi Masuk ({escalatedIncidents.length}):</strong> Tim KTR / Admin
            meminta bantuan Regu Satpam menuju lokasi yang disorot merah pada Denah 3D di bawah.
          </div>
        </div>
      )}

      {error && (
        <div className="alert-box alert-danger" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="dashboard-3d-grid" style={{ marginBottom: 20 }}>
        <div className="card">
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginBottom: 14,
              flexWrap: "wrap",
            }}
          >
            <h2 className="card-title" style={{ margin: 0 }}>
              <Building2 size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
              Denah 3D Lokasi Permintaan Satpam
            </h2>

            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div className="floor-segmented" role="group" aria-label="Pilih lantai gedung">
                <Layers size={14} strokeWidth={1.6} color="var(--ink-muted)" aria-hidden="true" />
                {(
                  [
                    { key: "all", label: "Semua lantai" },
                    { key: 1, label: "Lantai 1" },
                    { key: 2, label: "Lantai 2" },
                  ] as const
                ).map((item) => (
                  <button
                    key={String(item.key)}
                    type="button"
                    className={`floor-seg-btn${selectedFloor === item.key ? " is-active" : ""}`}
                    onClick={() => setSelectedFloor(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                className={`btn ${autoFocusEnabled ? "btn-primary" : "btn-secondary"}`}
                style={{ minHeight: 32, padding: "4px 10px", fontSize: 12.5 }}
                onClick={() => setAutoFocusEnabled((v) => !v)}
                aria-pressed={autoFocusEnabled}
              >
                <Crosshair size={14} strokeWidth={1.6} aria-hidden="true" />
                {autoFocusEnabled ? "Auto-fokus: Aktif" : "Auto-fokus: Nonaktif"}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 32, padding: "4px 10px", fontSize: 12.5 }}
                onClick={() => {
                  setSelectedZoneId(null);
                  triggerFocus(null);
                }}
              >
                <RotateCcw size={14} strokeWidth={1.6} aria-hidden="true" />
                Reset kamera
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 32, padding: "4px 10px", fontSize: 12.5 }}
                onClick={() => setViewMode((m) => (m === "3d" ? "2d" : "3d"))}
              >
                {viewMode === "3d" ? "Tampilan 2D" : "Tampilan 3D"}
              </button>
            </div>
          </div>

          {viewMode === "3d" ? (
            <HospitalScene3D
              zones={zones}
              zoneSummaries={escalatedZoneSummaries}
              selectedFloor={selectedFloor}
              selectedZoneId={selectedZoneId}
              focusRequest={focusRequest}
              onSelectZone={handleSelectZone}
            />
          ) : (
            <FloorplanFallback2D
              zones={zones}
              zoneSummaries={escalatedZoneSummaries}
              selectedFloor={selectedFloor}
              selectedZoneId={selectedZoneId}
              onSelectZone={handleSelectZone}
            />
          )}

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginTop: 12,
              fontSize: 12.5,
              color: "var(--ink-secondary)",
              flexWrap: "wrap",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <ShieldAlert size={14} color="var(--danger-text)" aria-hidden="true" />
              Diminta menuju lokasi (merah berkedip)
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={14} color="var(--ok-text)" aria-hidden="true" />
              Tidak ada permintaan Satpam
            </span>
          </div>
        </div>

        <div className="dashboard-side-stack">
          {selectedZone && (
            <ZoneDetailPanel
              zone={selectedZone}
              summary={escalatedZoneSummaries.get(selectedZone.zone_id)}
              onClose={() => setSelectedZoneId(null)}
              satpamMode
              onUpdated={loadHistory}
            />
          )}

          <div className="card">
            <h2 className="card-title">
              <BellRing size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
              Permintaan Satpam ({escalatedIncidents.length})
            </h2>

            {escalatedIncidents.length === 0 ? (
              <div className="alert-box alert-ok">
                <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>
                  Belum ada permintaan eskalasi dari Tim KTR atau Admin. Tugas akan muncul otomatis
                  saat diminta ke lokasi.
                </span>
              </div>
            ) : (
              <div className="form-stack">
                {escalatedIncidents.map((inc) => {
                  const elapsed = Math.max(
                    0,
                    Math.floor((nowMs - Date.parse(inc.escalated_at || inc.created_at)) / 1000)
                  );
                  const remaining = 300 - elapsed;
                  const overdue = remaining <= 0;
                  const urgent = remaining <= 60;

                  return (
                    <div
                      key={inc.id}
                      style={{
                        border: `1px solid ${overdue ? "var(--danger-border)" : "var(--border-strong)"}`,
                        backgroundColor: overdue ? "var(--danger-bg)" : "var(--bg-surface)",
                        borderRadius: "var(--radius-md)",
                        padding: "14px",
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          flexWrap: "wrap",
                        }}
                      >
                        <StatusBadge status={inc.status} />
                        <div
                          className="tabular"
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            fontSize: 12.5,
                            fontWeight: 500,
                            color: overdue
                              ? "var(--danger-text)"
                              : urgent
                                ? "var(--warn-text)"
                                : "var(--accent)",
                          }}
                        >
                          <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
                          {overdue
                            ? `Terlewati +${formatTimer(Math.abs(remaining))}`
                            : `SLA ${formatTimer(remaining)}`}
                        </div>
                      </div>

                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14.5 }}>
                          {inc.nama_zona} ({inc.lantai})
                        </div>
                        <div style={{ fontSize: 12.5, color: "var(--ink-secondary)", marginTop: 2 }}>
                          <TypeBadge jenis={inc.jenis} /> · <span className="mono">{inc.id}</span>
                        </div>
                        {inc.catatan && (
                          <div style={{ fontSize: 13, color: "var(--ink-primary)", marginTop: 6 }}>
                            Ciri/lokasi: {inc.catatan}
                          </div>
                        )}
                        {inc.tindak_lanjut && (
                          <div style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 4 }}>
                            Instruksi: {inc.tindak_lanjut}
                          </div>
                        )}
                      </div>

                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ minHeight: 34, padding: "4px 10px", fontSize: 12.5 }}
                          onClick={() => handleSelectZone(inc.zone_id)}
                        >
                          Lihat di 3D
                        </button>
                        <button
                          type="button"
                          className="btn btn-primary"
                          style={{ minHeight: 34, padding: "4px 12px", fontSize: 12.5 }}
                          disabled={busyId === inc.id}
                          onClick={() => handleCompleteTask(inc.id)}
                        >
                          <CheckCircle2 size={14} strokeWidth={1.6} aria-hidden="true" />
                          Selesai &amp; Tutup
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Riwayat Tugas Satpam Selesai ({historyIncidents.length})</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID Insiden</th>
                <th>Zona</th>
                <th>Jenis</th>
                <th>Sumber</th>
                <th>Durasi SLA</th>
                <th>Tindak Lanjut SOP</th>
              </tr>
            </thead>
            <tbody>
              {historyIncidents.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ color: "var(--ink-muted)", textAlign: "center" }}>
                    Belum ada riwayat eskalasi Satpam yang selesai.
                  </td>
                </tr>
              ) : (
                historyIncidents.slice(0, 10).map((inc) => (
                  <tr key={inc.id}>
                    <td className="mono">{inc.id}</td>
                    <td>{inc.nama_zona}</td>
                    <td>
                      <TypeBadge jenis={inc.jenis} />
                    </td>
                    <td>{SourceLabel({ sumber: inc.sumber })}</td>
                    <td
                      className="tabular"
                      style={{
                        color:
                          (inc.durasi_sla_detik ?? 0) <= 300
                            ? "var(--ok-text)"
                            : "var(--danger-text)",
                        fontWeight: 500,
                      }}
                    >
                      {inc.durasi_sla_detik ?? 0} detik
                    </td>
                    <td>{inc.tindak_lanjut || "Selesai ditangani"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
