import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Clock,
  Crosshair,
  QrCode,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { ActiveIncidentsList } from "../components/ActiveIncidentsList";
import {
  HospitalScene3D,
  type CameraFocusRequest,
  type MappingDiagnostic,
} from "../components/HospitalScene3D";
import { ZoneDetailPanel } from "../components/ZoneDetailPanel";
import { useIncidents } from "../context/IncidentsContext";
import type { Incident } from "../types";

export function OverviewPage() {
  const { zones, zoneSummaries, sseConnected, activeIncidents, lastNewIncident, newIncidentSeq } =
    useIncidents();
  const [diagnostic, setDiagnostic] = useState<MappingDiagnostic | null>(null);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [autoFocusEnabled, setAutoFocusEnabled] = useState(true);
  const [focusRequest, setFocusRequest] = useState<CameraFocusRequest | null>(null);

  const handleDiagnostic = useCallback((diag: MappingDiagnostic) => {
    setDiagnostic(diag);
  }, []);

  const triggerFocus = useCallback((zoneId: string | null) => {
    setFocusRequest((prev) => ({ zoneId, seq: (prev?.seq ?? 0) + 1 }));
  }, []);

  useEffect(() => {
    if (!autoFocusEnabled || !lastNewIncident?.zone_id || newIncidentSeq === 0) return;
    setSelectedZoneId(lastNewIncident.zone_id);
    triggerFocus(lastNewIncident.zone_id);
  }, [newIncidentSeq, lastNewIncident, autoFocusEnabled, triggerFocus]);

  const handleSelectZone = useCallback(
    (zoneId: string) => {
      setSelectedZoneId(zoneId);
      triggerFocus(zoneId);
    },
    [triggerFocus]
  );

  const handleSelectIncident = useCallback(
    (inc: Incident) => {
      const targetZoneId = inc.zone_id || inc.kode_zona.toLowerCase().replace(/_/g, "-");
      setSelectedZoneId(targetZoneId);
      triggerFocus(targetZoneId);
    },
    [triggerFocus]
  );

  const selectedZone = selectedZoneId
    ? zones.find((z) => z.zone_id === selectedZoneId) ?? null
    : null;

  const hasMappingMismatch =
    diagnostic !== null &&
    (diagnostic.missingInModel.length > 0 || diagnostic.unregisteredMeshes.length > 0);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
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
          <Link to="/lapor?zona=POLI_ANAK_L1" className="btn btn-primary">
            <QrCode size={16} strokeWidth={1.5} aria-hidden="true" />
            Buka kanal laporan QR
          </Link>
          <Link to="/satpam" className="btn btn-secondary">
            <ShieldAlert size={16} strokeWidth={1.5} aria-hidden="true" />
            Buka piket keamanan
          </Link>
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
            </div>
          </div>

          <HospitalScene3D
            zones={zones}
            zoneSummaries={zoneSummaries}
            selectedZoneId={selectedZoneId}
            focusRequest={focusRequest}
            onSelectZone={handleSelectZone}
            onMappingDiagnostic={handleDiagnostic}
          />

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
                    <td>
                      {z.sensor_aktif
                        ? "QR anonim + sensor PM2.5/VOC non-kamera"
                        : "QR anonim + patroli staf"}
                    </td>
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
                        <Link
                          to={`/lapor?zona=${encodeURIComponent(z.kode)}`}
                          className="btn btn-secondary"
                          style={{ minHeight: 32, padding: "4px 10px", fontSize: 12.5, whiteSpace: "nowrap" }}
                        >
                          Form QR
                        </Link>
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
