import { useEffect, useState } from "react";
import { CalendarCheck, CheckCircle2, MessageSquareText } from "lucide-react";
import { api } from "../api";
import type { SimrsReminder } from "../types";

const POLI_LIST = [
  "Poli Kebidanan & KIA",
  "Poli Anak & Imunisasi",
  "Klinik Laktasi & Perinatologi",
  "IGD Anak & Triase",
];

const KANAL_LIST = [
  "WhatsApp & Tiket Antrean",
  "Tiket Antrean Daring",
  "SMS Pengingat Jadwal Kontrol",
];

export function AntreanPage() {
  const [reminders, setReminders] = useState<SimrsReminder[]>([]);
  const [poli, setPoli] = useState(POLI_LIST[0]);
  const [kanal, setKanal] = useState(KANAL_LIST[0]);
  const [submitting, setSubmitting] = useState(false);
  const [lastMessage, setLastMessage] = useState("");
  const [lastCode, setLastCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api.getReminders().then((r) => setReminders(r.reminders)).catch(() => {});
  }, []);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await api.registerQueue({ poli, kanal });
      setReminders((prev) => [res.reminder, ...prev]);
      setLastMessage(res.pesan_terkirim);
      setLastCode(res.reminder.kode_antrean);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal menerbitkan antrean SIMRS.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Pengingat SIMRS</h1>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h2 className="card-title">
            <CalendarCheck size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Penerbitan tiket antrean &amp; pengingat KTR
          </h2>
          <form className="form-stack" onSubmit={handleRegister}>
            <div className="field">
              <label htmlFor="simrs-poli">Poliklinik Tujuan</label>
              <select
                id="simrs-poli"
                className="select"
                value={poli}
                onChange={(e) => setPoli(e.target.value)}
              >
                {POLI_LIST.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="simrs-kanal">Kanal Pengiriman Notifikasi</label>
              <select
                id="simrs-kanal"
                className="select"
                value={kanal}
                onChange={(e) => setKanal(e.target.value)}
              >
                {KANAL_LIST.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <span className="field-hint">
                Hanya mencatat log pengiriman template tanpa menyalin data rekam medis pasien.
              </span>
            </div>

            {error && (
              <div className="alert-box alert-danger" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Menerbitkan Tiket..." : "Terbitkan Tiket & Kirim Pengingat KTR"}
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="card-title">
            <MessageSquareText size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Pratinjau pesan yang diterima pasien
          </h2>
          {lastMessage ? (
            <div className="form-stack" role="status" aria-live="polite">
              <div className="alert-box alert-ok">
                <CheckCircle2 size={16} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>
                    Tiket <span className="mono">{lastCode}</span> terkirim
                  </div>
                  <div style={{ fontSize: 13.5 }}>{lastMessage}</div>
                </div>
              </div>
              <div style={{ fontSize: 12.5, color: "var(--ink-secondary)" }}>
                Status kepatuhan template: <strong>Aktif (KTR 100%)</strong> · Tercatat otomatis di log SIMRS
              </div>
            </div>
          ) : (
            <div className="alert-box alert-info">
              <div>
                <div style={{ fontWeight: 600, marginBottom: 4 }}>Template Standar KTR Aktif</div>
                <div style={{ fontSize: 13 }}>
                  &ldquo;[RS Ibu &amp; Anak — KTR 100%] Rumah sakit ini bebas rokok dan vape 100% termasuk
                  area parkir dan ruang tunggu demi melindungi ibu hamil dan anak-anak.&rdquo;
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Riwayat Pengiriman Pengingat SIMRS</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID Log</th>
                <th>Kode Antrean</th>
                <th>Poli Tujuan</th>
                <th>Kanal</th>
                <th>Pesan KTR</th>
                <th>Waktu Kirim</th>
              </tr>
            </thead>
            <tbody>
              {reminders.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{r.id}</td>
                  <td className="mono" style={{ fontWeight: 600 }}>{r.kode_antrean}</td>
                  <td>{r.poli}</td>
                  <td>{r.kanal}</td>
                  <td style={{ color: "var(--ok-text)", fontWeight: 500 }}>Termuat</td>
                  <td className="tabular">{new Date(r.created_at).toLocaleString("id-ID")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
