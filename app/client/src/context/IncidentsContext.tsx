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
import { useAuth } from "./AuthContext";
import type { Incident, StaffRole, Zone } from "../types";
import { summarizeZones, type ZoneAlertSummary } from "../utils/zoneStatus";

export type StaffUnit = StaffRole;

interface IncidentsContextValue {
  zones: Zone[];
  activeIncidents: Incident[];
  escalatedIncidents: Incident[];
  zoneSummaries: Map<string, ZoneAlertSummary>;
  escalatedZoneSummaries: Map<string, ZoneAlertSummary>;
  sseConnected: boolean;
  lastNewIncident: Incident | null;
  newIncidentSeq: number;
  lastEscalatedIncident: Incident | null;
  escalatedSeq: number;
  unit: StaffUnit;
  refreshActive: () => Promise<void>;
  applyIncidentUpdate: (incident: Incident) => void;
}

const IncidentsContext = createContext<IncidentsContextValue | null>(null);

export function IncidentsProvider({ children }: { children: ReactNode }) {
  const { token, user } = useAuth();
  const [zones, setZones] = useState<Zone[]>([]);
  const [activeIncidents, setActiveIncidents] = useState<Incident[]>([]);
  const [sseConnected, setSseConnected] = useState(false);
  const [lastNewIncident, setLastNewIncident] = useState<Incident | null>(null);
  const [newIncidentSeq, setNewIncidentSeq] = useState(0);
  const [lastEscalatedIncident, setLastEscalatedIncident] = useState<Incident | null>(null);
  const [escalatedSeq, setEscalatedSeq] = useState(0);

  const hasConnectedOnceRef = useRef(false);
  const prevStatusMapRef = useRef<Map<string, string>>(new Map());

  const syncPrevStatusMap = useCallback((list: Incident[]) => {
    const map = new Map<string, string>();
    for (const item of list) {
      map.set(item.id, item.status);
    }
    prevStatusMapRef.current = map;
  }, []);

  const refreshActive = useCallback(async () => {
    if (!token) return;
    const [zRes, incRes] = await Promise.all([api.getZones(), api.getActiveIncidents()]);
    setZones(zRes.zones);
    setActiveIncidents(incRes.incidents);
    syncPrevStatusMap(incRes.incidents);
  }, [token, syncPrevStatusMap]);

  const applyIncidentUpdate = useCallback((incident: Incident) => {
    const prevStatus = prevStatusMapRef.current.get(incident.id);
    if (incident.status === "ESCALATED" && prevStatus !== "ESCALATED") {
      setLastEscalatedIncident(incident);
      setEscalatedSeq((s) => s + 1);
    }
    prevStatusMapRef.current.set(incident.id, incident.status);

    setActiveIncidents((prev) => {
      const remaining = prev.filter((item) => item.id !== incident.id);
      if (incident.status === "CLOSED" || incident.status_3d === "selesai") {
        prevStatusMapRef.current.delete(incident.id);
        return remaining;
      }
      return [incident, ...remaining];
    });
  }, []);

  useEffect(() => {
    if (!token) return;

    refreshActive().catch(() => {});

    const es = new EventSource(apiUrl(`/api/stream?token=${encodeURIComponent(token)}`));

    es.addEventListener("connected", () => {
      setSseConnected(true);
      if (hasConnectedOnceRef.current) {
        api
          .getActiveIncidents()
          .then((res) => {
            setActiveIncidents(res.incidents);
            syncPrevStatusMap(res.incidents);
          })
          .catch(() => {});
      }
      hasConnectedOnceRef.current = true;
    });

    es.addEventListener("incident:created", (evt) => {
      try {
        const created = JSON.parse((evt as MessageEvent<string>).data) as Incident;
        prevStatusMapRef.current.set(created.id, created.status);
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
      setSseConnected(false);
    };
  }, [token, refreshActive, applyIncidentUpdate, syncPrevStatusMap]);

  const escalatedIncidents = useMemo(
    () => activeIncidents.filter((inc) => inc.status === "ESCALATED"),
    [activeIncidents]
  );

  const zoneSummaries = useMemo(
    () => summarizeZones(zones, activeIncidents),
    [zones, activeIncidents]
  );

  // For Satpam 3D map: highlight escalated incidents with critical pulsing red ("baru")
  const escalatedZoneSummaries = useMemo(
    () =>
      summarizeZones(
        zones,
        escalatedIncidents.map((inc) => ({ ...inc, status_3d: "baru" }))
      ),
    [zones, escalatedIncidents]
  );

  const unit: StaffUnit = user?.role ?? "TIM_KTR";

  const value = useMemo<IncidentsContextValue>(
    () => ({
      zones,
      activeIncidents,
      escalatedIncidents,
      zoneSummaries,
      escalatedZoneSummaries,
      sseConnected,
      lastNewIncident,
      newIncidentSeq,
      lastEscalatedIncident,
      escalatedSeq,
      unit,
      refreshActive,
      applyIncidentUpdate,
    }),
    [
      zones,
      activeIncidents,
      escalatedIncidents,
      zoneSummaries,
      escalatedZoneSummaries,
      sseConnected,
      lastNewIncident,
      newIncidentSeq,
      lastEscalatedIncident,
      escalatedSeq,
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
    throw new Error("useIncidents harus digunakan di dalam IncidentsProvider.");
  }
  return ctx;
}
