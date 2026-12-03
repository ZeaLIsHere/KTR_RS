import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";
import { api } from "../api";
import type { Incident, ViolationType, Zone } from "../types";

export function LaporPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialZona = searchParams.get("zona")?.toUpperCase() || "POLI_ANAK_L1";

  const [zones, setZones] = useState<Zone[]>([]);
  const [kodeZona, setKodeZona] = useState(initialZona);
  const [jenis, setJenis] = useState<ViolationType>("ROKOK");
  const [catatan, setCatatan] = useState("");
  const [token, setToken] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submittedIncident, setSubmittedIncident] = useState<Incident | null>(null);

  useEffect(() => {
    api.getZones().then((res) => setZones(res.zones)).catch(() => {});
    api.getSessionToken().then((res) => setToken(res.token)).catch(() => {});
  }, []);

  useEffect(() => {
    const paramZona = searchParams.get("zona")?.toUpperCase();
    if (paramZona) {
      setKodeZona(paramZona);
    }
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      const sessionToken = token || (await api.getSessionToken()).token;
      if (!token) setToken(sessionToken);

      const res = await api.submitAnonymousReport(
        { kode_zona: kodeZona, jenis, catatan: catatan.trim() },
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
    <div className="qr-mobile-shell">
      <div className="qr-mobile-card">
        <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", marginBottom: 12 }}>
          <Link to="/" style={{ fontSize: 12.5, color: "var(--ink-secondary)", display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}>
            <ArrowLeft size={16} strokeWidth={1.5} aria-hidden="true" />
            Portal utama
          </Link>
        </div>

        <h1 style={{ margin: "0 0 8px", fontSize: 20, fontWeight: 600 }}>
          Lapor Pelanggaran Rokok &amp; Vape
        </h1>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
          Petugas keamanan akan dikerahkan untuk menindaklanjuti.
        </p>

        {submittedIncident ? (
          <div role="status" aria-live="polite" className="form-stack">
            <div className="alert-box alert-ok">
              <CheckCircle2 size={16} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Laporan diterima piket keamanan</div>
                <div>
                  Kode insiden: <span className="mono">{submittedIncident.id}</span>
                </div>
                <div>Lokasi: {submittedIncident.nama_zona}</div>
                <div>Identitas Anda tidak dicatat oleh sistem.</div>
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
            <div className="field">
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
              <label htmlFor="catatan-input">Keterangan Titik Spesifik (Opsional)</label>
              <textarea
                id="catatan-input"
                name="catatan"
                className="textarea"
                maxLength={160}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Dekat pintu kaca ruang tunggu atau bangku taman luar."
              />
            </div>

            {error && (
              <div className="alert-box alert-danger" role="alert" aria-live="assertive">
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-lg" disabled={submitting}>
              {submitting ? "Mengirim ke Piket Keamanan..." : "Kirim Laporan Anonim"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
