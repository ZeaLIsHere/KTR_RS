import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Volume2,
  VolumeX,
  Wind,
} from "lucide-react";
import { api, apiUrl } from "../api";
import { SourceLabel, StatusBadge, TypeBadge } from "../components/StatusBadge";
import type { Incident, IncidentStatus, ViolationType, Zone } from "../types";

function playAlertTone() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(780, ctx.currentTime);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Ignore audio context blocks prior to user gesture
  }
}

function formatTimer(seconds: number): string {
  const abs = Math.max(0, Math.floor(seconds));
  const m = Math.floor(abs / 60);
  const s = abs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function SatpamPage() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [sseConnected, setSseConnected] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  // Staff quick input & enclosed room sensor controls
  const [staffZona, setStaffZona] = useState("POLI_KIA_L1");
  const [staffJenis, setStaffJenis] = useState<ViolationType>("ROKOK");
  const [staffNote, setStaffNote] = useState("");
  const [pm25Value, setPm25Value] = useState("86");
  const [vocValue, setVocValue] = useState("680");

  const soundRef = useRef(soundEnabled);
  soundRef.current = soundEnabled;

  useEffect(() => {
    api.getIncidents().then((r) => setIncidents(r.incidents)).catch(() => {});
    api.getZones().then((r) => setZones(r.zones)).catch(() => {});

    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    const es = new EventSource(apiUrl("/api/stream"));

    es.addEventListener("connected", () => setSseConnected(true));
    es.addEventListener("incident:created", (evt) => {
      const created = JSON.parse((evt as MessageEvent<string>).data) as Incident;
      setIncidents((prev) => [created, ...prev.filter((i) => i.id !== created.id)]);
      if (soundRef.current) playAlertTone();
    });
    es.addEventListener("incident:updated", (evt) => {
      const updated = JSON.parse((evt as MessageEvent<string>).data) as Incident;
      setIncidents((prev) => prev.map((i) => (i.id === updated.id ? updated : i)));
    });
    es.onerror = () => setSseConnected(false);

    return () => {
      window.clearInterval(timer);
      es.close();
    };
  }, []);

  async function handleTransition(id: string, nextStatus: IncidentStatus, defaultNote: string) {
    setBusyId(id);
    setError("");
    try {
      const res = await api.updateIncidentStatus(id, nextStatus, defaultNote);
      setIncidents((prev) => prev.map((i) => (i.id === res.incident.id ? res.incident : i)));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal memperbarui status insiden.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleStaffSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.submitStaffReport({
        kode_zona: staffZona,
        jenis: staffJenis,
        catatan: staffNote.trim(),
      });
      setStaffNote("");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal mencatat laporan staf.");
    }
  }

  async function handleSensorTrigger(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api.triggerSensorThreshold({
        kode_zona: "TOILET_TANGGA_L1",
        pm25: Number(pm25Value),
        voc: Number(vocValue),
      });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Gagal membaca ambang sensor.");
    }
  }

  const activeIncidents = incidents.filter((i) => i.status !== "CLOSED");
  const closedIncidents = incidents.filter((i) => i.status === "CLOSED");

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Piket Keamanan &amp; SLA</h1>
        <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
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
            {sseConnected ? "Terhubung" : "Menghubungkan..."}
          </span>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setSoundEnabled((v) => !v)}
          >
            {soundEnabled ? (
              <Volume2 size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <VolumeX size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
            {soundEnabled ? "Suara alert aktif" : "Suara alert senyap"}
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-box alert-danger" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      <div className="card" style={{ marginBottom: 20 }}>
        <h2 className="card-title">
          <BellRing size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
          Antrean insiden aktif ({activeIncidents.length})
        </h2>

        {activeIncidents.length === 0 ? (
          <div className="alert-box alert-ok">
            <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
            <span>Seluruh zona terpantau bersih. Tidak ada pelanggaran aktif yang menunggu penanganan.</span>
          </div>
        ) : (
          <div className="form-stack">
            {activeIncidents.map((inc) => {
              const elapsed = Math.max(0, Math.floor((nowMs - Date.parse(inc.created_at)) / 1000));
              const remaining = 300 - elapsed;
              const overdue = remaining <= 0;
              const urgent = remaining <= 60;

              return (
                <div
                  key={inc.id}
                  style={{
                    border: `1px solid ${overdue ? "var(--danger-border)" : "var(--border-strong)"}`,
                    backgroundColor: overdue ? "var(--danger-bg)" : "var(--bg-surface)",
                    borderRadius: "var(--radius-md)",
                    padding: "16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13, color: "var(--ink-secondary)" }}>
                      <span className="mono" style={{ fontWeight: 600, color: "var(--ink-primary)" }}>{inc.id}</span>
                      <span>·</span>
                      <StatusBadge status={inc.status} />
                      <span>·</span>
                      <TypeBadge jenis={inc.jenis} />
                      <span>·</span>
                      <span>{SourceLabel({ sumber: inc.sumber })}</span>
                    </div>

                    <div
                      className="tabular"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 13,
                        fontWeight: 500,
                        color: overdue ? "var(--danger-text)" : urgent ? "var(--warn-text)" : "var(--accent)",
                      }}
                    >
                      <Clock size={16} strokeWidth={1.5} aria-hidden="true" />
                      {overdue
                        ? `SLA terlewati (+${formatTimer(Math.abs(remaining))})`
                        : `Sisa SLA ${formatTimer(remaining)}`}
                    </div>
                  </div>

                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>
                      {inc.nama_zona}{" "}
                      <span className="mono" style={{ fontWeight: 400, fontSize: 12.5, color: "var(--ink-muted)" }}>
                        ({inc.kode_zona})
                      </span>
                    </div>
                    {inc.catatan && (
                      <div style={{ fontSize: 13.5, color: "var(--ink-secondary)", marginTop: 2 }}>
                        {inc.catatan}
                      </div>
                    )}
                    {inc.tindak_lanjut && (
                      <div style={{ fontSize: 12.5, color: "var(--ink-muted)", marginTop: 4 }}>
                        Catatan piket: {inc.tindak_lanjut}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {inc.status === "OPEN" && (
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busyId === inc.id}
                        onClick={() =>
                          handleTransition(inc.id, "ACK", "Petugas keamanan sedang menuju lokasi.")
                        }
                      >
                        1. ACK — Menuju Lokasi
                      </button>
                    )}
                    {(inc.status === "OPEN" || inc.status === "ACK") && (
                      <button
                        type="button"
                        className="btn btn-warn"
                        disabled={busyId === inc.id}
                        onClick={() =>
                          handleTransition(
                            inc.id,
                            "ESCALATED",
                            "Pelanggar menolak teguran awal; dilakukan eskalasi satpam & peringatan."
                          )
                        }
                      >
                        2. Eskalasi Satpam
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busyId === inc.id}
                      onClick={() =>
                        handleTransition(
                          inc.id,
                          "CLOSED",
                          "Pelanggar telah diarahkan keluar dari area rumah sakit secara tertib."
                        )
                      }
                    >
                      3. Selesai &amp; Tutup Insiden
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h2 className="card-title">
            <ShieldAlert size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Input cepat staf poli / kebersihan
          </h2>
          <form className="form-stack" onSubmit={handleStaffSubmit}>
            <div className="field">
              <label htmlFor="staff-zona">Zona Kejadian</label>
              <select
                id="staff-zona"
                className="select"
                value={staffZona}
                onChange={(e) => setStaffZona(e.target.value)}
              >
                {zones.map((z) => (
                  <option key={z.kode} value={z.kode}>
                    {z.nama} ({z.lantai})
                  </option>
                ))}
              </select>
            </div>
            <fieldset className="radio-fieldset">
              <legend>Jenis Pelanggaran</legend>
              <label className="radio-card" htmlFor="staf-rokok">
                <input
                  id="staf-rokok"
                  type="radio"
                  name="staffJenis"
                  checked={staffJenis === "ROKOK"}
                  onChange={() => setStaffJenis("ROKOK")}
                />
                <span>Rokok Konvensional</span>
              </label>
              <label className="radio-card" htmlFor="staf-vape">
                <input
                  id="staf-vape"
                  type="radio"
                  name="staffJenis"
                  checked={staffJenis === "VAPE"}
                  onChange={() => setStaffJenis("VAPE")}
                />
                <span>Vape / Elektrik</span>
              </label>
            </fieldset>
            <div className="field">
              <label htmlFor="staff-note">Keterangan Situasi</label>
              <input
                id="staff-note"
                type="text"
                className="input"
                maxLength={160}
                value={staffNote}
                onChange={(e) => setStaffNote(e.target.value)}
                placeholder="Contoh: Pengunjung merokok di tangga darurat."
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Catat &amp; Panggil Piket Keamanan
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="card-title">
            <Wind size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
            Sensor udara non-kamera (ruang tertutup)
          </h2>
          <p style={{ margin: "0 0 12px", fontSize: 13.5, color: "var(--ink-secondary)" }}>
            Alternatif etis pengganti CCTV pengenalan wajah pada Toilet &amp; Tangga Darurat Timur. Hanya
            membaca ambang batas partikel PM2.5 (&ge; 35 &mu;g/m&sup3;) dan VOC tanpa merekam citra.
          </p>
          <form className="form-stack" onSubmit={handleSensorTrigger}>
            <div className="grid-2">
              <div className="field">
                <label htmlFor="pm25-input">Konsentrasi PM2.5 (&mu;g/m&sup3;)</label>
                <input
                  id="pm25-input"
                  type="text"
                  inputMode="numeric"
                  className="input mono"
                  value={pm25Value}
                  onChange={(e) => setPm25Value(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="voc-input">Indeks VOC (ppb)</label>
                <input
                  id="voc-input"
                  type="text"
                  inputMode="numeric"
                  className="input mono"
                  value={vocValue}
                  onChange={(e) => setVocValue(e.target.value)}
                  required
                />
              </div>
            </div>
            <button type="submit" className="btn btn-secondary">
              Kirim Sinyal Ambang Sensor ke Piket
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">Riwayat Penanganan Selesai ({closedIncidents.length})</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID Insiden</th>
                <th>Zona</th>
                <th>Jenis</th>
                <th>Sumber</th>
                <th>Durasi SLA</th>
                <th>Tindak Lanjut SOP</th>
              </tr>
            </thead>
            <tbody>
              {closedIncidents.slice(0, 10).map((inc) => (
                <tr key={inc.id}>
                  <td className="mono">{inc.id}</td>
                  <td>{inc.nama_zona}</td>
                  <td><TypeBadge jenis={inc.jenis} /></td>
                  <td>{SourceLabel({ sumber: inc.sumber })}</td>
                  <td className="tabular" style={{ color: (inc.durasi_sla_detik ?? 0) <= 300 ? "var(--ok-text)" : "var(--danger-text)", fontWeight: 500 }}>
                    {inc.durasi_sla_detik ?? 0} detik
                  </td>
                  <td>{inc.tindak_lanjut || "Selesai ditangani"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
