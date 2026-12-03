import type { IncidentSource, IncidentStatus, ViolationType } from "../types";

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const map: Record<IncidentStatus, { label: string; color: string; dot: boolean }> = {
    OPEN: { label: "Menunggu respons", color: "var(--danger-text)", dot: true },
    ACK: { label: "Menuju lokasi", color: "var(--warn-text)", dot: true },
    ESCALATED: { label: "Eskalasi satpam", color: "var(--danger-text)", dot: true },
    CLOSED: { label: "Selesai", color: "var(--ok-text)", dot: false },
  };
  const cfg = map[status];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        fontSize: 12.5,
        fontWeight: 500,
        color: cfg.color,
        whiteSpace: "nowrap",
      }}
    >
      {cfg.dot && <span className="live-dot" aria-hidden="true" />}
      {cfg.label}
    </span>
  );
}

export function TypeBadge({ jenis }: { jenis: ViolationType }) {
  return (
    <span style={{ fontSize: 13, color: "var(--ink-primary)", whiteSpace: "nowrap" }}>
      {jenis === "VAPE" ? "Vape / elektrik" : "Rokok konvensional"}
    </span>
  );
}

export function SourceLabel({ sumber }: { sumber: IncidentSource }) {
  switch (sumber) {
    case "QR_ANONIM":
      return "QR anonim";
    case "STAF_POLI":
      return "Staf poli";
    case "SENSOR_UDARA":
      return "Sensor PM2.5/VOC";
  }
}
