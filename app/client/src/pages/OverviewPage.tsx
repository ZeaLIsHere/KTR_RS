import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Building2, QrCode, ShieldAlert, ShieldCheck } from "lucide-react";
import { api } from "../api";
import { HospitalScene3D, type MappingDiagnostic } from "../components/HospitalScene3D";
import type { Zone } from "../types";

export function OverviewPage() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [error, setError] = useState("");
  const [diagnostic, setDiagnostic] = useState<MappingDiagnostic | null>(null);

  useEffect(() => {
    api
      .getZones()
      .then((z) => {
        setZones(z.zones);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Gagal memuat daftar zona KTR rumah sakit.");
      });
  }, []);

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
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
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

      {error && (
        <div className="alert-box alert-danger" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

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
          {diagnostic && zones.length > 0 && (
            <span className="mono" style={{ fontSize: 12, color: "var(--ink-muted)" }}>
              {diagnostic.matchedCount}/{zones.length} zona terpetakan
            </span>
          )}
        </div>
        <HospitalScene3D zones={zones} onMappingDiagnostic={handleDiagnostic} />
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
                <th>Klasifikasi</th>
                <th>Metode deteksi</th>
                <th>Aksi cepat</th>
              </tr>
            </thead>
            <tbody>
              {zones.map((z) => (
                <tr key={z.kode}>
                  <td className="mono">{z.kode}</td>
                  <td className="mono" style={{ color: "var(--ink-secondary)" }}>
                    zone_{z.zone_id}
                  </td>
                  <td style={{ fontWeight: 500 }}>{z.nama}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{z.lantai}</td>
                  <td style={{ color: z.prioritas ? "var(--accent)" : "var(--ink-secondary)", fontWeight: z.prioritas ? 500 : 400 }}>
                    {z.kategori}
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
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
