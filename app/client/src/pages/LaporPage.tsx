import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle2, LockKeyhole, MapPin, ShieldCheck } from "lucide-react";
import { api } from "../api";
import type { Incident, ViolationType, Zone } from "../types";

export function LaporPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const qrZonaParam = searchParams.get("zona")?.trim().toUpperCase() || "";

  const [zones, setZones] = useState<Zone[]>([]);
  const [zonesLoaded, setZonesLoaded] = useState(false);
  const [kodeZona, setKodeZona] = useState(qrZonaParam || "POLI_ANAK_L1");
  const [jenis, setJenis] = useState<ViolationType>("ROKOK");
  const [catatan, setCatatan] = useState("");
  const [token, setToken] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedIncident, setSubmittedIncident] = useState<Incident | null>(null);

  useEffect(() => {
    api
      .getZones()
      .then((res) => {
        setZones(res.zones);
        setZonesLoaded(true);
      })
      .catch(() => setZonesLoaded(true));
    api.getSessionToken().then((res) => setToken(res.token)).catch(() => {});
  }, []);

  useEffect(() => {
    if (qrZonaParam) {
      setKodeZona(qrZonaParam);
    }
  }, [qrZonaParam]);

  const matchedQrZone = qrZonaParam ? zones.find((z) => z.kode === qrZonaParam) ?? null : null;
  const isQrLocked = Boolean(matchedQrZone);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      const sessionToken = token || (await api.getSessionToken()).token;
      if (!token) setToken(sessionToken);

      const res = await api.submitAnonymousReport(
        { kode_zona: isQrLocked ? matchedQrZone!.kode : kodeZona, jenis, catatan: catatan.trim() },
        sessionToken
      );
      setSubmittedIncident(res.incident);
      setCatatan("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mengirim laporan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", backgroundColor: "var(--bg-canvas)" }}>
      <header
        style={{
          backgroundColor: "var(--bg-surface)",
          borderBottom: "1px solid var(--border)",
          padding: "12px 20px",
        }}
      >
        <div
          style={{
            maxWidth: 520,
            margin: "0 auto",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div className="brand-mark" aria-hidden="true">
              <ShieldCheck size={18} strokeWidth={1.75} />
            </div>
            <div>
              <div className="brand-title">KTR Rumah Sakit</div>
              <div className="brand-sub">Pelaporan Cepat QR Zona</div>
            </div>
          </div>

          <Link
            to="/"
            className="btn btn-secondary"
            style={{ minHeight: 34, padding: "4px 12px", fontSize: 12.5, textDecoration: "none" }}
          >
            <LockKeyhole size={14} strokeWidth={1.5} aria-hidden="true" />
            Portal Petugas
          </Link>
        </div>
      </header>

      <div className="qr-mobile-shell" style={{ minHeight: "calc(100vh - 64px)", paddingTop: 24 }}>
        <div className="qr-mobile-card">
          <h1 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 600 }}>
            Lapor Pelanggaran Rokok &amp; Vape
          </h1>
          <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Laporan Anda diteruskan ke Tim KTR tanpa mencatat identitas pelapor.
          </p>

          {submittedIncident ? (
            <div role="status" aria-live="polite" className="form-stack">
              <div className="alert-box alert-ok">
                <CheckCircle2 size={16} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>Laporan berhasil dikirim</div>
                  <div>
                    Kode insiden: <span className="mono">{submittedIncident.id}</span>
                  </div>
                  <div>Lokasi: {submittedIncident.nama_zona}</div>
                  <div>Laporan telah masuk ke dashboard Tim KTR untuk segera ditindaklanjuti.</div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={() => setSubmittedIncident(null)}
              >
                Kirim Laporan Lainnya
              </button>
            </div>
          ) : (
            <form className="form-stack" onSubmit={handleSubmit} aria-label="Formulir Pelaporan KTR Anonim">
              {isQrLocked && matchedQrZone ? (
                <div
                  style={{
                    border: "1px solid var(--border-strong)",
                    backgroundColor: "var(--bg-canvas)",
                    borderRadius: "var(--radius-md)",
                    padding: "12px 14px",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12,
                      fontWeight: 600,
                      color: "var(--accent)",
                      marginBottom: 4,
                    }}
                  >
                    <MapPin size={14} strokeWidth={1.7} aria-hidden="true" />
                    Lokasi Terdeteksi Otomatis dari QR
                  </div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: "var(--ink-primary)" }}>
                    {matchedQrZone.nama}
                  </div>
                  <div className="mono" style={{ fontSize: 12, color: "var(--ink-muted)", marginTop: 2 }}>
                    {matchedQrZone.lantai} · {matchedQrZone.kode}
                  </div>
                </div>
              ) : (
                <div className="field">
                  {zonesLoaded && !qrZonaParam && (
                    <div className="alert-box alert-warn" style={{ marginBottom: 8, fontSize: 12.5 }}>
                      <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                      <span>
                        Akses tanpa scan QR. Pilih lokasi kejadian secara manual atau pindai QR di ruangan.
                      </span>
                    </div>
                  )}
                  <label htmlFor="zona-select">Lokasi Zona Rumah Sakit</label>
                  <select
                    id="zona-select"
                    name="kode_zona"
                    className="select"
                    value={kodeZona}
                    onChange={(e) => {
                      const val = e.target.value;
                      setKodeZona(val);
                      setSearchParams({ zona: val });
                    }}
                    required
                  >
                    {zones.length === 0 ? (
                      <option value={kodeZona}>{kodeZona}</option>
                    ) : (
                      zones.map((z) => (
                        <option key={z.kode} value={z.kode}>
                          {z.nama} ({z.lantai})
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}

              <fieldset className="radio-fieldset">
                <legend>Jenis Pelanggaran Terlihat</legend>
                <label className="radio-card" htmlFor="jenis-rokok">
                  <input
                    id="jenis-rokok"
                    type="radio"
                    name="jenis"
                    value="ROKOK"
                    checked={jenis === "ROKOK"}
                    onChange={() => setJenis("ROKOK")}
                  />
                  <span>Rokok Konvensional</span>
                </label>
                <label className="radio-card" htmlFor="jenis-vape">
                  <input
                    id="jenis-vape"
                    type="radio"
                    name="jenis"
                    value="VAPE"
                    checked={jenis === "VAPE"}
                    onChange={() => setJenis("VAPE")}
                  />
                  <span>Vape / Rokok Elektrik</span>
                </label>
              </fieldset>

              <div className="field">
                <label htmlFor="catatan-input">Ciri Pelanggar / Keterangan Lokasi (Opsional)</label>
                <textarea
                  id="catatan-input"
                  name="catatan"
                  className="textarea"
                  maxLength={160}
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  placeholder="Contoh: Orang memakai topi dan baju biru di dekat pintu ruang tunggu."
                />
              </div>

              {error && (
                <div className="alert-box alert-danger" role="alert" aria-live="assertive">
                  <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
                {submitting ? "Mengirim ke Tim KTR..." : "Kirim Laporan"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
