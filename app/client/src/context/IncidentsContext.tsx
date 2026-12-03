import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { api, apiUrl } from "../api";
import type { Incident, Zone } from "../types";
import { summarizeZones, type ZoneAlertSummary } from "../utils/zoneStatus";

export type StaffUnit = "KEAMANAN" | "PKRS_KEBERSIHAN" | "TIM_KTR" | "SIMRS";

interface IncidentsContextValue {
  zones: Zone[];
  activeIncidents: Incident[];
  zoneSummaries: Map<string, ZoneAlertSummary>;
  sseConnected: boolean;
  lastNewIncident: Incident | null;
  newIncidentSeq: number;
  unit: StaffUnit;
  setUnit: (unit: StaffUnit) => void;
  refreshActive: () => Promise<void>;
  applyIncidentUpdate: (incident: Incident) => void;
}

const IncidentsContext = createContext<IncidentsContextValue | null>(null);

export function IncidentsProvider({ children }: { children: ReactNode }) {
  const [zones, setZones] = useState<Zone[]>([]);
  const [activeIncidents, setActiveIncidents] = useState<Incident[]>([]);
  const [sseConnected, setSseConnected] = useState(false);
  const [lastNewIncident, setLastNewIncident] = useState<Incident | null>(null);
  const [newIncidentSeq, setNewIncidentSeq] = useState(0);
  const [unit, setUnit] = useState<StaffUnit>("KEAMANAN");

  const hasConnectedOnceRef = useRef(false);

  const refreshActive = useCallback(async () => {
    const [zRes, incRes] = await Promise.all([api.getZones(), api.getActiveIncidents()]);
    setZones(zRes.zones);
    setActiveIncidents(incRes.incidents);
  }, []);

  const applyIncidentUpdate = useCallback((incident: Incident) => {
    setActiveIncidents((prev) => {
      const remaining = prev.filter((item) => item.id !== incident.id);
      if (incident.status === "CLOSED" || incident.status_3d === "selesai") {
        return remaining;
      }
      return [incident, ...remaining];
    });
  }, []);

  useEffect(() => {
    refreshActive().catch(() => {});

    const es = new EventSource(apiUrl("/api/stream"));

    es.addEventListener("connected", () => {
      setSseConnected(true);
      if (hasConnectedOnceRef.current) {
        // Re-sync missed events cleanly after reconnect
        api
          .getActiveIncidents()
          .then((res) => setActiveIncidents(res.incidents))
          .catch(() => {});
      }
      hasConnectedOnceRef.current = true;
    });

    es.addEventListener("incident:created", (evt) => {
      try {
        const created = JSON.parse((evt as MessageEvent<string>).data) as Incident;
        setActiveIncidents((prev) => [created, ...prev.filter((i) => i.id !== created.id)]);
        setLastNewIncident(created);
        setNewIncidentSeq((s) => s + 1);
      } catch {
        // Ignore malformed SSE JSON payload
      }
    });

    es.addEventListener("incident:updated", (evt) => {
      try {
        const updated = JSON.parse((evt as MessageEvent<string>).data) as Incident;
        applyIncidentUpdate(updated);
      } catch {
        // Ignore malformed SSE JSON payload
      }
    });

    es.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      es.close();
    };
  }, [refreshActive, applyIncidentUpdate]);

  const zoneSummaries = useMemo(
    () => summarizeZones(zones, activeIncidents),
    [zones, activeIncidents]
  );

  const value = useMemo<IncidentsContextValue>(
    () => ({
      zones,
      activeIncidents,
      zoneSummaries,
      sseConnected,
      lastNewIncident,
      newIncidentSeq,
      unit,
      setUnit,
      refreshActive,
      applyIncidentUpdate,
    }),
    [
      zones,
      activeIncidents,
      zoneSummaries,
      sseConnected,
      lastNewIncident,
      newIncidentSeq,
      unit,
      refreshActive,
      applyIncidentUpdate,
    ]
  );

  return <IncidentsContext.Provider value={value}>{children}</IncidentsContext.Provider>;
}

export function useIncidents() {
  const ctx = useContext(IncidentsContext);
  if (!ctx) {
    throw new Error("useIncidents must be used inside IncidentsProvider");
  }
  return ctx;
}
