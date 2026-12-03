import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarCheck,
  ClipboardCheck,
  QrCode,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { api } from "../api";
import type { AnalyticsResponse, Zone } from "../types";

export function OverviewPage() {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [zones, setZones] = useState<Zone[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([api.getAnalytics(), api.getZones()])
      .then(([a, z]) => {
        setAnalytics(a);
        setZones(z.zones);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Gagal memuat ringkasan operasional.");
      });
  }, []);

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Ringkasan Sistem</h1>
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

      <div className="grid-4" style={{ marginBottom: 20 }}>
        <div className="metric-tile">
          <div className="metric-label">Kepatuhan SLA (&le; 5 menit)</div>
          <div className="metric-value">{analytics ? `${analytics.summary.slaCompliancePct}%` : "—"}</div>
          <div className="metric-sub">
            Rata-rata respons {analytics ? `${analytics.summary.avgSlaSeconds} detik` : "—"}
          </div>
        </div>
        <div className="metric-tile">
          <div className="metric-label">Insiden aktif saat ini</div>
          <div className="metric-value">{analytics ? analytics.summary.insidenAktif : "—"}</div>
          <div className="metric-sub">
            Total tercatat {analytics ? analytics.summary.totalInsiden : "—"} kejadian
          </div>
        </div>
        <div className="metric-tile">
          <div className="metric-label">Pengingat antrean SIMRS</div>
          <div className="metric-value">{analytics ? analytics.summary.totalPengingatSimrs : "—"}</div>
          <div className="metric-sub">100% tiket memuat pesan KTR</div>
        </div>
        <div className="metric-tile">
          <div className="metric-label">Rujukan konseling PKRS</div>
          <div className="metric-value">{analytics ? analytics.summary.totalRujukanPkrs : "—"}</div>
          <div className="metric-sub">
            Dari {analytics ? analytics.summary.totalSkriningPkrs : "—"} skrining keluarga
          </div>
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: 20 }}>
        <div className="card">
          <h2 className="card-title">
            <CalendarCheck size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Pengingat pra-kunjungan SIMRS
          </h2>
          <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Menyisipkan pemberitahuan KTR 100% bebas rokok dan vape pada tiket pendaftaran daring dan
            jadwal kontrol Poli KIA maupun Poli Anak.
          </p>
          <Link to="/antrean" className="btn btn-secondary">
            Kelola antrean
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>

        <div className="card">
          <h2 className="card-title">
            <QrCode size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Pelaporan QR Code anonim
          </h2>
          <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Pengunjung memindai QR Code lokasi tanpa login dan tanpa foto wajah. Laporan melewati
            Privacy Gate menuju piket satpam secara instan.
          </p>
          <Link to="/qr-poster" className="btn btn-secondary">
            Cetak poster QR
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
        </div>

        <div className="card">
          <h2 className="card-title">
            <ClipboardCheck size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Patroli, eskalasi &amp; PKRS
          </h2>
          <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Pencatatan patroli petugas kebersihan, alur eskalasi 4 tahap satpam, rujukan berhenti merokok,
            dan peta zona rawan bulanan.
          </p>
          <Link to="/patroli" className="btn btn-secondary">
            Input patroli &amp; PKRS
            <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" />
          </Link>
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
