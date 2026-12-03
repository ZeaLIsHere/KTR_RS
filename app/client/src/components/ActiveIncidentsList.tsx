import { AlertTriangle, BellRing, CheckCircle2, Clock } from "lucide-react";
import type { Incident } from "../types";
import { SourceLabel } from "./StatusBadge";

interface ActiveIncidentsListProps {
  incidents: Incident[];
  selectedZoneId: string | null;
  onSelectIncident: (incident: Incident) => void;
}

export function ActiveIncidentsList({
  incidents,
  selectedZoneId,
  onSelectIncident,
}: ActiveIncidentsListProps) {
  return (
    <section className="card" aria-label="Daftar laporan aktif">
      <h2 className="card-title" style={{ marginBottom: 12 }}>
        <BellRing size={16} strokeWidth={1.5} color="var(--ink-muted)" aria-hidden="true" />
        Laporan aktif ({incidents.length})
      </h2>

      {incidents.length === 0 ? (
        <div className="alert-box alert-ok">
          <CheckCircle2 size={16} strokeWidth={1.5} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <span>Seluruh zona terpantau aman. Tidak ada laporan aktif saat ini.</span>
        </div>
      ) : (
        <div className="active-incidents-scroll">
          {incidents.map((inc) => {
            const isSelected = selectedZoneId === inc.zone_id;
            const isBaru = inc.status === "OPEN" || inc.status_3d === "baru";

            return (
              <button
                key={inc.id}
                type="button"
                className={`incident-list-item${isSelected ? " is-selected" : ""}`}
                onClick={() => onSelectIncident(inc)}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, width: "100%" }}>
                  <span
                    className={`status-pill ${isBaru ? "status-pill-danger" : "status-pill-warn"}`}
                    style={{ fontSize: 11.5, padding: "2px 8px" }}
                  >
                    {isBaru ? (
                      <AlertTriangle size={12} strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Clock size={12} strokeWidth={1.8} aria-hidden="true" />
                    )}
                    {isBaru ? "Baru" : "Ditangani"}
                  </span>
                  <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                    {new Date(inc.created_at).toLocaleTimeString("id-ID", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                <div style={{ fontWeight: 600, fontSize: 13.5, color: "var(--ink-primary)", marginTop: 6, textAlign: "left" }}>
                  {inc.nama_zona}
                </div>
                <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 2, textAlign: "left" }}>
                  {inc.lantai} · {inc.jenis === "VAPE" ? "Vape" : "Rokok"} · {SourceLabel({ sumber: inc.sumber })}
                </div>
                {inc.catatan && (
                  <div
                    style={{
                      fontSize: 12,
                      color: "var(--ink-muted)",
                      marginTop: 4,
                      textAlign: "left",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      width: "100%",
                    }}
                  >
                    {inc.catatan}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
