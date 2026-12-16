import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Crosshair,
  Layers,
  QrCode,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ActiveIncidentsList } from "../components/ActiveIncidentsList";
import { FloorplanFallback2D } from "../components/FloorplanFallback2D";
import {
  HospitalScene3D,
  type CameraFocusRequest,
  type FloorFilter,
  type MappingDiagnostic,
} from "../components/HospitalScene3D";
import { ZoneDetailPanel } from "../components/ZoneDetailPanel";
import { useAuth } from "../context/AuthContext";
import { useIncidents } from "../context/IncidentsContext";
import type { Incident } from "../types";
import { isAudioLockedByBrowser, playAlertChime, unlockAlertAudio } from "../utils/alertAudio";

export function OverviewPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === "ADMIN";
  const { zones, zoneSummaries, sseConnected, activeIncidents, lastNewIncident, newIncidentSeq } =
    useIncidents();
  const [diagnostic, setDiagnostic] = useState<MappingDiagnostic | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [selectedFloor, setSelectedFloor] = useState<FloorFilter>("all");
  const [autoFocusEnabled, setAutoFocusEnabled] = useState(true);
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest | null>(null);
  const [soundMuted, setSoundMuted] = useState(false);
  const [audioNeedsGesture, setAudioNeedsGesture] = useState(() => isAudioLockedByBrowser());
  const [viewMode, setViewMode] = useState<"3d" | "2d">("3d");

  const handleDiagnostic = useCallback((diag: MappingDiagnostic) => {
    setDiagnostic(diag);
  }, []);

  const triggerFocus = useCallback((zoneId: string | null) => {
    setFocusRequest((prev) => ({ zoneId, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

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

  // React to newly arrived real-time incident (auto-focus + floor sync + sound alert)
  useEffect(() => {
    if (!lastNewIncident || newIncidentSeq === 0) return;

    const chimeResult = playAlertChime(soundMuted);
    if (chimeResult.needsGesture) {
      setAudioNeedsGesture(true);
    }

    if (autoFocusEnabled && lastNewIncident.zone_id) {
      const zoneObj = zones.find((z) => z.zone_id === lastNewIncident.zone_id);
      if (zoneObj && selectedFloor !== "all" && selectedFloor !== zoneObj.lantai_num) {
        setSelectedFloor(zoneObj.lantai_num === 2 ? 2 : 1);
      }
      setSelectedZoneId(lastNewIncident.zone_id);
      triggerFocus(lastNewIncident.zone_id);
    }
  }, [newIncidentSeq, lastNewIncident, autoFocusEnabled, soundMuted, zones, selectedFloor, triggerFocus]);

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

  const handleSelectIncident = useCallback(
    (inc: Incident) => {
      const targetZoneId = inc.zone_id || inc.kode_zona.toLowerCase().replace(/_/g, "-");
      handleSelectZone(targetZoneId);
    },
    [handleSelectZone]
  );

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

  const selectedZone = selectedZoneId
    ? zones.find((z) => z.zone_id === selectedZoneId) ?? null
    : null;

  const hasMappingMismatch =
    diagnostic !== null &&
    (diagnostic.missingInModel.length > 0 || diagnostic.unregisteredMeshes.length > 0);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Peta 3D &amp; Triase Laporan KTR</h1>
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
            {sseConnected ? "Real-time aktif" : "Menghubungkan..."}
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

          {isAdmin && (
            <>
              <Link to="/lapor?zona=POLI_ANAK_L1" className="btn btn-primary">
                <QrCode size={16} strokeWidth={1.5} aria-hidden="true" />
                Simulasi QR
              </Link>
              <Link to="/satpam" className="btn btn-secondary">
                <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" />
                Tugas Satpam
              </Link>
            </>
          )}
        </div>
      </div>

      {hasMappingMismatch && diagnostic && (
        <div className="alert-box alert-warn" role="alert" style={{ marginBottom: 16 }}>
          <AlertTriangle size={16} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>
              Peringatan pemetaan zona 3D (GLB &harr; Database)
            </div>
            {diagnostic.missingInModel.length > 0 && (
              <div>Lokasi DB tanpa mesh GLB: {diagnostic.missingInModel.join(", ")}</div>
            )}
            {diagnostic.unregisteredMeshes.length > 0 && (
              <div>Mesh GLB belum terdaftar di DB: {diagnostic.unregisteredMeshes.join(", ")}</div>
            )}
          </div>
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
              Denah 3D Kawasan Tanpa Rokok Rumah Sakit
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
              zoneSummaries={zoneSummaries}
              selectedFloor={selectedFloor}
              selectedZoneId={selectedZoneId}
              focusRequest={focusRequest}
              onSelectZone={handleSelectZone}
              onMappingDiagnostic={handleDiagnostic}
            />
          ) : (
            <FloorplanFallback2D
              zones={zones}
              zoneSummaries={zoneSummaries}
              selectedFloor={selectedFloor}
              selectedZoneId={selectedZoneId}
              onSelectZone={handleSelectZone}
            />
          )}

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              marginTop: 12,
              fontSize: 12.5,
              color: "var(--ink-secondary)",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <CheckCircle2 size={14} color="var(--ok-text)" aria-hidden="true" />
                Normal
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <AlertTriangle size={14} color="var(--danger-text)" aria-hidden="true" />
                Baru (merah berkedip)
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Clock size={14} color="var(--warn-text)" aria-hidden="true" />
                Ditangani (kuning)
              </span>
            </div>
            {diagnostic && zones.length > 0 && (
              <span className="mono" style={{ color: "var(--ink-muted)" }}>
                {diagnostic.matchedCount}/{zones.length} zona terpetakan
              </span>
            )}
          </div>
        </div>

        <div className="dashboard-side-stack">
          {selectedZone && (
            <ZoneDetailPanel
              zone={selectedZone}
              summary={zoneSummaries.get(selectedZone.zone_id)}
              onClose={() => setSelectedZoneId(null)}
            />
          )}
          <ActiveIncidentsList
            incidents={activeIncidents}
            selectedZoneId={selectedZoneId}
            onSelectIncident={handleSelectIncident}
          />
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">
          <ShieldCheck size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
          Daftar zona pengawasan KTR rumah sakit
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Kode zona</th>
                <th>ID mesh 3D</th>
                <th>Lokasi layanan</th>
                <th>Lantai</th>
                <th>Status zona</th>
                <th>Metode deteksi</th>
                <th>Aksi cepat</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => {
                const summary = zoneSummaries.get(z.zone_id);
                const status = summary?.criticalStatus ?? "selesai";
                const count = summary?.activeCount ?? 0;

                return (
                  <tr key={z.kode}>
                    <td className="mono">{z.kode}</td>
                    <td className="mono" style={{ color: "var(--ink-secondary)" }}>
                      zone_{z.zone_id}
                    </td>
                    <td style={{ fontWeight: 500 }}>{z.nama}</td>
                    <td style={{ whiteSpace: "nowrap" }}>{z.lantai}</td>
                    <td style={{ whiteSpace: "nowrap", fontWeight: 500 }}>
                      {status === "baru" ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--danger-text)" }}>
                          <AlertTriangle size={14} aria-hidden="true" />
                          Baru ({count})
                        </span>
                      ) : status === "ditangani" ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--warn-text)" }}>
                          <Clock size={14} aria-hidden="true" />
                          Ditangani ({count})
                        </span>
                      ) : (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--ok-text)" }}>
                          <CheckCircle2 size={14} aria-hidden="true" />
                          Normal
                        </span>
                      )}
                    </td>
                    <td>QR anonim + laporan staf</td>
                    <td>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          style={{ minHeight: 32, padding: "4px 10px", fontSize: 12.5, whiteSpace: "nowrap" }}
                          onClick={() => handleSelectZone(z.zone_id)}
                        >
                          Fokus 3D
                        </button>
                        {isAdmin && (
                          <Link
                            to={`/lapor?zona=${encodeURIComponent(z.kode)}`}
                            className="btn btn-secondary"
                            style={{ minHeight: 32, padding: "4px 10px", fontSize: 12.5, whiteSpace: "nowrap" }}
                          >
                            Form QR
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
