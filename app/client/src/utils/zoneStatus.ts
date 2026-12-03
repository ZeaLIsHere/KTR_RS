import type { Incident, Status3D, Zone } from "../types";

export interface ZoneAlertSummary {
  zone: Zone;
  zoneId: string;
  activeCount: number;
  criticalStatus: Status3D;
  incidents: Incident[];
}

const SEVERITY_RANK: Record<Status3D, number> = {
  baru: 3,
  ditangani: 2,
  selesai: 1,
};

export function summarizeZones(
  zones: Zone[],
  activeIncidents: Incident[]
): Map<string, ZoneAlertSummary> {
  const map = new Map<string, ZoneAlertSummary>();

  for (const z of zones) {
    const zoneId = z.zone_id || z.kode.toLowerCase().replace(/_/g, "-");
    map.set(zoneId, {
      zone: z,
      zoneId,
      activeCount: 0,
      criticalStatus: "selesai",
      incidents: [],
    });
  }

  for (const inc of activeIncidents) {
    if (inc.status === "CLOSED" || inc.status_3d === "selesai") continue;
    const zoneId = inc.zone_id || inc.kode_zona.toLowerCase().replace(/_/g, "-");
    const entry = map.get(zoneId);
    if (!entry) continue;
    entry.incidents.push(inc);
    entry.activeCount += 1;
    const st: Status3D = inc.status_3d || (inc.status === "OPEN" ? "baru" : "ditangani");
    if (SEVERITY_RANK[st] > SEVERITY_RANK[entry.criticalStatus]) {
      entry.criticalStatus = st;
    }
  }

  for (const entry of map.values()) {
    entry.incidents.sort((a, b) => {
      const rankDiff = SEVERITY_RANK[b.status_3d] - SEVERITY_RANK[a.status_3d];
      if (rankDiff !== 0) return rankDiff;
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });
  }

  return map;
}
