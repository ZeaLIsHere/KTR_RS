import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import type { Zone } from "../types";
import type { ZoneAlertSummary } from "../utils/zoneStatus";

interface FloorplanFallback2DProps {
  zones: Zone[];
  zoneSummaries: Map<string, ZoneAlertSummary>;
  selectedFloor: "all" | 1 | 2;
  selectedZoneId: string | null;
  reason?: string;
  onSelectZone: (zoneId: string) => void;
}

export function FloorplanFallback2D({
  zones,
  zoneSummaries,
  selectedFloor,
  selectedZoneId,
  reason,
  onSelectZone,
}: FloorplanFallback2DProps) {
  const floors: Array<1 | 2> = selectedFloor === "all" ? [2, 1] : [selectedFloor];

  return (
    <div className="fallback-2d-wrap">
      {reason && (
        <div className="alert-box alert-warn" role="status" style={{ marginBottom: 14 }}>
          <AlertTriangle size={16} strokeWidth={1.6} style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <strong>Mode Denah 2D Aktif:</strong> {reason}
          </div>
        </div>
      )}

      <div className="form-stack" style={{ gap: 16 }}>
        {floors.map((floorNum) => {
          const floorZones = zones.filter((z) => (z.lantai_num ?? 1) === floorNum);
          if (floorZones.length === 0) return null;

          return (
            <div key={floorNum} className="fallback-floor-group">
              <div className="fallback-floor-title">Lantai {floorNum}</div>
              <div className="fallback-zones-grid">
                {floorZones.map((z) => {
                  const summary = zoneSummaries.get(z.zone_id);
                  const status = summary?.criticalStatus ?? "selesai";
                  const count = summary?.activeCount ?? 0;
                  const isSelected = selectedZoneId === z.zone_id;

                  return (
                    <button
                      key={z.kode}
                      type="button"
                      onClick={() => onSelectZone(z.zone_id)}
                      className={`fallback-zone-card is-${status}${isSelected ? " is-selected" : ""}`}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, width: "100%" }}>
                        <span className="mono" style={{ fontSize: 11.5, color: "var(--ink-muted)" }}>
                          zone_{z.zone_id}
                        </span>
                        <span
                          className={`status-pill ${
                            status === "baru"
                              ? "status-pill-danger"
                              : status === "ditangani"
                                ? "status-pill-warn"
                                : "status-pill-ok"
                          }`}
                          style={{ fontSize: 11, padding: "2px 7px" }}
                        >
                          {status === "baru" ? (
                            <AlertTriangle size={12} aria-hidden="true" />
                          ) : status === "ditangani" ? (
                            <Clock size={12} aria-hidden="true" />
                          ) : (
                            <CheckCircle2 size={12} aria-hidden="true" />
                          )}
                          {status === "baru"
                            ? `Baru (${count})`
                            : status === "ditangani"
                              ? `Ditangani (${count})`
                              : "Normal"}
                        </span>
                      </div>
                      <div style={{ fontWeight: 600, fontSize: 14, color: "var(--ink-primary)", marginTop: 8, textAlign: "left" }}>
                        {z.nama}
                      </div>
                      <div style={{ fontSize: 12, color: "var(--ink-secondary)", marginTop: 2, textAlign: "left" }}>
                        {z.kategori}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
