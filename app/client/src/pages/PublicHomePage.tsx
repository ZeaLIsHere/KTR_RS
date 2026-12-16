import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, LockKeyhole, QrCode, ShieldCheck } from "lucide-react";
import { api } from "../api";
import type { Zone } from "../types";

export function PublicHomePage() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [selectedZona, setSelectedZona] = useState("POLI_ANAK_L1");

  useEffect(() => {
    api
      .getZones()
      .then((res) => {
        setZones(res.zones);
        if (res.zones.length > 0 && !res.zones.some((z) => z.kode === selectedZona)) {
          setSelectedZona(res.zones[0].kode);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "var(--bg-canvas)" }}>
      <header
        style={{
          backgroundColor: "var(--bg-surface)",
          borderBottom: "1px solid var(--border)",
          padding: "14px 24px",
        }}
      >
        <div
          style={{
            maxWidth: 960,
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="brand-mark" aria-hidden="true">
              <ShieldCheck size={18} strokeWidth={1.75} />
            </div>
            <div>
              <div className="brand-title">KTR Rumah Sakit</div>
              <div className="brand-sub">Kawasan Tanpa Rokok &amp; Vape 100%</div>
            </div>
          </div>

          <Link to="/petugas/login" className="btn btn-secondary">
            <LockKeyhole size={16} strokeWidth={1.5} aria-hidden="true" />
            Portal Petugas
          </Link>
        </div>
      </header>

      <main style={{ maxWidth: 960, margin: "0 auto", padding: "32px 24px 48px" }}>
        <div className="grid-2" style={{ alignItems: "start", marginBottom: 20 }}>
          <section className="card">
            <h1 style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 600, lineHeight: 1.3 }}>
              Lindungi Ibu Hamil, Bayi, dan Anak dari Asap Rokok &amp; Vape
            </h1>
            <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--ink-secondary)" }}>
              Berdasarkan UU No. 17 Tahun 2023 dan PP No. 28 Tahun 2024, seluruh area rumah sakit
              adalah kawasan bebas rokok konvensional maupun elektrik tanpa ruang khusus merokok.
            </p>
            <div className="alert-box alert-ok" style={{ marginBottom: 16 }}>
              <ShieldCheck size={16} strokeWidth={1.6} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div>
                <strong>Anonim (Zero-PII):</strong> Pelaporan tidak membutuhkan akun dan tidak
                mencatat nama, NIK, nomor HP, alamat IP, maupun foto wajah.
              </div>
            </div>

            <div className="form-stack">
              <div className="field">
                <label htmlFor="public-zona-select">Pilih Zona Kejadian</label>
                <select
                  id="public-zona-select"
                  className="select"
                  value={selectedZona}
                  onChange={(e) => setSelectedZona(e.target.value)}
                >
                  {zones.length === 0 ? (
                    <option value={selectedZona}>{selectedZona}</option>
                  ) : (
                    zones.map((z) => (
                      <option key={z.kode} value={z.kode}>
                        {z.nama} ({z.lantai})
                      </option>
                    ))
                  )}
                </select>
              </div>

              <Link
                to={`/lapor?zona=${encodeURIComponent(selectedZona)}`}
                className="btn btn-primary btn-lg"
                style={{ textDecoration: "none", justifyContent: "center" }}
              >
                <QrCode size={18} strokeWidth={1.6} aria-hidden="true" />
                Lapor Pelanggaran Secara Anonim
                <ArrowRight size={16} strokeWidth={1.6} aria-hidden="true" />
              </Link>
            </div>
          </section>

          <section className="card">
            <h2 className="card-title">Cara Kerja Pelaporan Publik</h2>
            <ol
              style={{
                margin: 0,
                paddingLeft: 20,
                display: "flex",
                flexDirection: "column",
                gap: 12,
                fontSize: 13.5,
                color: "var(--ink-secondary)",
              }}
            >
              <li>
                <strong style={{ color: "var(--ink-primary)" }}>Pindai QR Zona atau Pilih Lokasi:</strong>{" "}
                Buka formulir cepat sesuai ruangan tanpa perlu masuk akun terlebih dahulu.
              </li>
              <li>
                <strong style={{ color: "var(--ink-primary)" }}>Pilih Jenis Pelanggaran:</strong>{" "}
                Tentukan apakah pelanggaran berupa rokok konvensional atau vape beserta catatan titik
                lokasi opsional.
              </li>
              <li>
                <strong style={{ color: "var(--ink-primary)" }}>Penanganan Regu Keamanan (&le; 5 Menit):</strong>{" "}
                Laporan langsung masuk ke ruang kontrol petugas untuk teguran persuasif tanpa
                konfrontasi antar-pengunjung.
              </li>
            </ol>

            {zones.length > 0 && (
              <div style={{ marginTop: 18, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
                <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--ink-primary)", marginBottom: 8 }}>
                  Akses Cepat Zona Terdaftar
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {zones.map((z) => (
                    <Link
                      key={z.kode}
                      to={`/lapor?zona=${encodeURIComponent(z.kode)}`}
                      className="btn btn-secondary"
                      style={{ minHeight: 32, padding: "4px 10px", fontSize: 12.5, textDecoration: "none" }}
                    >
                      {z.nama}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
