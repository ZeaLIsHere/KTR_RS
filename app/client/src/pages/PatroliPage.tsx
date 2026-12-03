import { useEffect, useState } from "react";
import { ClipboardCheck, HeartHandshake } from "lucide-react";
import { api } from "../api";
import { SimrsReminderSection } from "../components/SimrsReminderSection";
import type { PatrolLog, PkrsReferral, Zone } from "../types";

export function PatroliPage() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [logs, setLogs] = useState<PatrolLog[]>([]);
  const [referrals, setReferrals] = useState<PkrsReferral[]>([]);

  // Patrol form state
  const [kodeZona, setKodeZona] = useState("POLI_KIA_L1");
  const [shift, setShift] = useState("Pagi");
  const [puntung, setPuntung] = useState("0");
  const [bauAsap, setBauAsap] = useState(false);
  const [catatan, setCatatan] = useState("");

  // PKRS form state
  const [pkrsPoli, setPkrsPoli] = useState("Poli Kebidanan & KIA");
  const [paparanRumah, setPaparanRumah] = useState(true);
  const [rujukanKonseling, setRujukanKonseling] = useState(true);

  const [statusMsg, setStatusMsg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.getZones().then((r) => setZones(r.zones)).catch(() => {});
    api.getPatrolLogs().then((r) => setLogs(r.logs)).catch(() => {});
    api.getPkrsReferrals().then((r) => setReferrals(r.referrals)).catch(() => {});
  }, []);

  async function handlePatrolSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    try {
      const res = await api.createPatrolLog({
        kode_zona: kodeZona,
        shift,
        temuan_puntung: Number.parseInt(puntung, 10) || 0,
        bau_asap: bauAsap,
        catatan: catatan.trim(),
      });
      setLogs((prev) => [res.log, ...prev]);
      setCatatan("");
      setPuntung("0");
      setBauAsap(false);
      setStatusMsg(`Catatan patroli ${res.log.nama_zona} berhasil disimpan.`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan log patroli.");
    }
  }

  async function handlePkrsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setStatusMsg("");
    try {
      const res = await api.createPkrsReferral({
        poli: pkrsPoli,
        paparan_rumah: paparanRumah,
        rujukan_konseling: rujukanKonseling,
      });
      setReferrals((prev) => [res.referral, ...prev]);
      setStatusMsg("Catatan skrining & rujukan konseling PKRS tersimpan.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mencatat rujukan PKRS.");
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Patroli, Konseling PKRS &amp; SIMRS</h1>
      </div>

      {statusMsg && (
        <div className="alert-box alert-ok" role="status" aria-live="polite" style={{ marginBottom: 16 }}>
          {statusMsg}
        </div>
      )}
      {error && (
        <div className="alert-box alert-danger" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h2 className="card-title">
            <ClipboardCheck size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Checklist patroli kebersihan zona
          </h2>
          <form className="form-stack" onSubmit={handlePatrolSubmit}>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="patrol-zona">Zona Diperiksa</label>
                <select
                  id="patrol-zona"
                  className="select"
                  value={kodeZona}
                  onChange={(e) => setKodeZona(e.target.value)}
                >
                  {zones.map((z) => (
                    <option key={z.kode} value={z.kode}>
                      {z.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="patrol-shift">Shift Patroli</label>
                <select
                  id="patrol-shift"
                  className="select"
                  value={shift}
                  onChange={(e) => setShift(e.target.value)}
                >
                  <option value="Pagi">Pagi (07.00–14.00)</option>
                  <option value="Siang">Siang (14.00–21.00)</option>
                  <option value="Malam">Malam (21.00–07.00)</option>
                </select>
              </div>
            </div>

            <div className="field">
              <label htmlFor="patrol-puntung">Jumlah Temuan Puntung / Residu</label>
              <input
                id="patrol-puntung"
                type="text"
                inputMode="numeric"
                className="input mono"
                value={puntung}
                onChange={(e) => setPuntung(e.target.value)}
                required
              />
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={bauAsap}
                onChange={(e) => setBauAsap(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: "var(--accent)" }}
              />
              <span>Tercium bau asap rokok atau aroma aerosol vape di area</span>
            </label>

            <div className="field">
              <label htmlFor="patrol-catatan">Catatan Pemeriksaan</label>
              <input
                id="patrol-catatan"
                type="text"
                className="input"
                maxLength={160}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Area tunggu bersih, rambu KTR terlihat jelas."
              />
            </div>

            <button type="submit" className="btn btn-primary">
              Simpan Log Patroli
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="card-title">
            <HeartHandshake size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Skrining &amp; rujukan berhenti merokok (PKRS)
          </h2>
          <form className="form-stack" onSubmit={handlePkrsSubmit}>
            <div className="field">
              <label htmlFor="pkrs-poli">Poli Pemeriksaan</label>
              <select
                id="pkrs-poli"
                className="select"
                value={pkrsPoli}
                onChange={(e) => setPkrsPoli(e.target.value)}
              >
                <option value="Poli Kebidanan & KIA">Poli Kebidanan &amp; KIA</option>
                <option value="Poli Anak & Imunisasi">Poli Anak &amp; Imunisasi</option>
                <option value="Rawat Anak & Perinatologi">Rawat Anak &amp; Perinatologi</option>
              </select>
            </div>

            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={paparanRumah}
                onChange={(e) => setPaparanRumah(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: "var(--accent)" }}
              />
              <span>Terdapat anggota keluarga yang merokok atau menggunakan vape di rumah</span>
            </label>

            <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13.5 }}>
              <input
                type="checkbox"
                checked={rujukanKonseling}
                onChange={(e) => setRujukanKonseling(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: "var(--accent)" }}
              />
              <span>Pasien/pendamping menerima rujukan ke layanan konseling berhenti merokok</span>
            </label>

            <div className="alert-box alert-info" style={{ fontSize: 12.5 }}>
              Pencatatan ini hanya menghitung jumlah agregat bulanan untuk evaluasi PKRS tanpa menyimpan nama
              atau nomor rekam medis pasien.
            </div>

            <button type="submit" className="btn btn-primary">
              Catat Skrining &amp; Rujukan PKRS
            </button>
          </form>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title">Riwayat Patroli Kebersihan</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Zona</th>
                  <th>Shift</th>
                  <th>Puntung</th>
                  <th>Bau Asap</th>
                  <th>Waktu</th>
                </tr>
              </thead>
              <tbody>
                {logs.slice(0, 8).map((l) => (
                  <tr key={l.id}>
                    <td style={{ fontWeight: 600 }}>{l.nama_zona}</td>
                    <td>{l.shift}</td>
                    <td className="tabular" style={{ color: l.temuan_puntung === 0 ? "var(--ok-text)" : "var(--danger-text)", fontWeight: 500 }}>
                      {l.temuan_puntung}
                    </td>
                    <td>{l.bau_asap ? "Ya" : "Tidak"}</td>
                    <td className="tabular">{new Date(l.created_at).toLocaleString("id-ID")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h2 className="card-title">Riwayat Rujukan Konseling PKRS</h2>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Poli</th>
                  <th>Paparan Rumah</th>
                  <th>Rujukan</th>
                  <th>Waktu</th>
                </tr>
              </thead>
              <tbody>
                {referrals.slice(0, 8).map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.id}</td>
                    <td>{r.poli}</td>
                    <td>{r.paparan_rumah ? "Ada" : "Tidak"}</td>
                    <td style={{ color: r.rujukan_konseling ? "var(--ok-text)" : "var(--ink-secondary)", fontWeight: 500 }}>
                      {r.rujukan_konseling ? "Dirujuk" : "Edukasi singkat"}
                    </td>
                    <td className="tabular">{new Date(r.created_at).toLocaleString("id-ID")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <SimrsReminderSection />
    </div>
  );
}
