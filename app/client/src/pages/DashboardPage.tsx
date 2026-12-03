import { useEffect, useState } from "react";
import { BarChart3, Clock, Database, ShieldCheck } from "lucide-react";
import { api } from "../api";
import { StatusBadge, TypeBadge } from "../components/StatusBadge";
import type { AnalyticsResponse } from "../types";

export function DashboardPage() {
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getAnalytics()
      .then(setData)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Gagal memuat analitik KTR.");
      });
  }, []);

  const maxZoneCount = data ? Math.max(1, ...data.byZone.map((z) => z.total_insiden)) : 1;
  const maxHourCount = data ? Math.max(1, ...data.hourlyCounts.map((h) => h.count)) : 1;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Analitik &amp; Audit KTR</h1>
      </div>

      {error && (
        <div className="alert-box alert-danger" role="alert" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid-4" style={{ marginBottom: 20 }}>
            <div className="metric-tile">
              <div className="metric-label">Kepatuhan SLA (&le; 5 menit)</div>
              <div className="metric-value">{data.summary.slaCompliancePct}%</div>
              <div className="metric-sub">Target operasional 300 detik</div>
            </div>
            <div className="metric-tile">
              <div className="metric-label">Rata-rata waktu tanggap</div>
              <div className="metric-value">{data.summary.avgSlaSeconds} dtk</div>
              <div className="metric-sub">Dari laporan masuk hingga ACK</div>
            </div>
            <div className="metric-tile">
              <div className="metric-label">Temuan puntung patroli</div>
              <div className="metric-value">{data.summary.totalPuntung}</div>
              <div className="metric-sub">Dari {data.summary.totalPatroli} pemeriksaan shift</div>
            </div>
            <div className="metric-tile">
              <div className="metric-label">Rujukan berhenti merokok</div>
              <div className="metric-value">{data.summary.totalRujukanPkrs}</div>
              <div className="metric-sub">Dari {data.summary.totalSkriningPkrs} skrining keluarga</div>
            </div>
          </div>

          <div className="grid-analytics" style={{ marginBottom: 20 }}>
            <div className="card">
              <h2 className="card-title">
                <BarChart3 size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
                Sebaran pelanggaran per zona rumah sakit
              </h2>
              <div className="form-stack" style={{ gap: 16 }}>
                {data.byZone.map((z) => {
                  const pct = Math.round((z.total_insiden / maxZoneCount) * 100);
                  return (
                    <div key={z.kode}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, fontSize: 13, marginBottom: 6 }}>
                        <span style={{ fontWeight: 500, color: "var(--ink-primary)" }}>{z.nama}</span>
                        <span className="tabular" style={{ color: "var(--ink-secondary)", whiteSpace: "nowrap" }}>
                          {z.total_insiden} total ({z.total_rokok} rokok, {z.total_vape} vape)
                        </span>
                      </div>
                      <div style={{ height: 8, borderRadius: 4, backgroundColor: "var(--bg-subtle)", overflow: "hidden" }}>
                        <div
                          style={{
                            width: `${pct}%`,
                            height: "100%",
                            backgroundColor: z.prioritas ? "var(--accent-mid)" : "var(--accent-soft)",
                            borderRadius: 4,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="card">
              <h2 className="card-title">
                <Clock size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
                Peta jam rawan (24 jam)
              </h2>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
                  gap: 8,
                }}
              >
                {data.hourlyCounts.map((h) => {
                  const ratio = h.count / maxHourCount;
                  const bg =
                    h.count === 0
                      ? "var(--bg-canvas)"
                      : ratio > 0.66
                        ? "#4e6357"
                        : ratio > 0.33
                          ? "#839788"
                          : "#f5e4d7";
                  const fg = h.count > 0 && ratio > 0.66 ? "#ffffff" : "var(--ink-primary)";
                  return (
                    <div
                      key={h.hour}
                      style={{
                        backgroundColor: bg,
                        color: fg,
                        border: "1px solid var(--border)",
                        borderRadius: "var(--radius-sm)",
                        padding: "6px 4px",
                        textAlign: "center",
                        fontSize: 12,
                      }}
                    >
                      <div className="mono" style={{ fontWeight: 500 }}>{String(h.hour).padStart(2, "0")}:00</div>
                      <div className="tabular" style={{ fontSize: 11 }}>{h.count}x</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: 20 }}>
            <h2 className="card-title">
              <Database size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
              Rekam insiden (Zero-PII)
            </h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID insiden</th>
                    <th>Kode zona</th>
                    <th>Jenis</th>
                    <th>Status</th>
                    <th>Durasi SLA (dtk)</th>
                    <th>Identitas pelapor</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentIncidents.slice(0, 6).map((inc) => (
                    <tr key={inc.id}>
                      <td className="mono">{inc.id}</td>
                      <td className="mono">{inc.kode_zona}</td>
                      <td><TypeBadge jenis={inc.jenis} /></td>
                      <td><StatusBadge status={inc.status} /></td>
                      <td className="mono">{inc.durasi_sla_detik ?? "—"}</td>
                      <td className="mono" style={{ color: "var(--ok-text)" }}>NULL</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <h2 className="card-title">
              <ShieldCheck size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
              Log audit Privacy Gate (ACM 1.2 &amp; 1.6)
            </h2>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>ID audit</th>
                    <th>Peristiwa</th>
                    <th>Zona</th>
                    <th>Keterangan kebijakan</th>
                    <th>Waktu</th>
                  </tr>
                </thead>
                <tbody>
                  {data.auditLogs.map((a) => (
                    <tr key={a.id}>
                      <td className="mono">{a.id}</td>
                      <td>
                        <span
                          className="mono"
                          style={{
                            fontSize: 12,
                            fontWeight: 500,
                            color:
                              a.event_type === "PII_REJECTED" || a.event_type === "RATE_LIMIT_BLOCK"
                                ? "var(--warn-text)"
                                : "var(--ok-text)",
                          }}
                        >
                          {a.event_type}
                        </span>
                      </td>
                      <td className="mono">{a.kode_zona}</td>
                      <td>{a.detail}</td>
                      <td className="tabular">{new Date(a.created_at).toLocaleString("id-ID")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
