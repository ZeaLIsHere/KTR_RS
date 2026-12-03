import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Building2, QrCode, ShieldAlert, ShieldCheck } from "lucide-react";
import { HospitalScene3D, type MappingDiagnostic } from "../components/HospitalScene3D";
import { useIncidents } from "../context/IncidentsContext";

export function OverviewPage() {
  const { zones, zoneSummaries, sseConnected, activeIncidents } = useIncidents();
  const [diagnostic, setDiagnostic] = useState<MappingDiagnostic | null>(null);

  const handleDiagnostic = useCallback((diag: MappingDiagnostic) => {
    setDiagnostic(diag);
  }, []);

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

      <div className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, marginBottom: 14, flexWrap: "wrap" }}>
          <h2 className="card-title" style={{ margin: 0 }}>
            <Building2 size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Denah 3D Kawasan Tanpa Rokok Rumah Sakit
          </h2>
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", fontSize: 12.5 }}>
            <span style={{ color: activeIncidents.length > 0 ? "var(--danger-text)" : "var(--ok-text)", fontWeight: 500 }}>
              {activeIncidents.length} laporan aktif
            </span>
            {diagnostic && zones.length > 0 && (
              <span className="mono" style={{ color: "var(--ink-muted)" }}>
                {diagnostic.matchedCount}/{zones.length} zona terpetakan
              </span>
            )}
          </div>
        </div>
        <HospitalScene3D
          zones={zones}
          zoneSummaries={zoneSummaries}
          onMappingDiagnostic={handleDiagnostic}
        />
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
                        <span style={{ color: "var(--danger-text)" }}>Baru ({count})</span>
                      ) : status === "ditangani" ? (
                        <span style={{ color: "var(--warn-text)" }}>Ditangani ({count})</span>
                      ) : (
                        <span style={{ color: "var(--ok-text)" }}>Normal</span>
                      )}
                    </td>
                    <td>
                      {z.sensor_aktif
                        ? "QR anonim + sensor PM2.5/VOC non-kamera"
                        : "QR anonim + patroli staf"}
                    </td>
                    <td>
                      <Link
                        to={`/lapor?zona=${encodeURIComponent(z.kode)}`}
                        className="btn btn-secondary"
                        style={{ minHeight: 32, padding: "4px 12px", fontSize: 12.5, whiteSpace: "nowrap" }}
                      >
                        Form lapor zona
                      </Link>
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
