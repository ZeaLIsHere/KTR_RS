import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import { AlertTriangle, Clock } from "lucide-react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import type { Zone } from "../types";
import type { ZoneAlertSummary } from "../utils/zoneStatus";
import { FloorplanFallback2D } from "./FloorplanFallback2D";

export const HOSPITAL_MODEL_URL = "/models/rs-ktr.glb";
export const DRACO_DECODER_PATH = "/draco/gltf/";

export type FloorFilter = "all" | 1 | 2;

export interface MappingDiagnostic {
  missingInModel: string[];
  unregisteredMeshes: string[];
  matchedCount: number;
}

export interface CameraFocusRequest {
  zoneId: string | null;
  seq: number;
}

interface ZoneAnchor {
  zoneId: string;
  floorNum: number;
  center: THREE.Vector3;
  markerPos: [number, number, number];
  tooltipPos: [number, number, number];
}

interface HospitalScene3DProps {
  zones: Zone[];
  zoneSummaries: Map<string, ZoneAlertSummary>;
  selectedFloor: FloorFilter;
  selectedZoneId: string | null;
  focusRequest: CameraFocusRequest | null;
  onSelectZone: (zoneId: string) => void;
  onMappingDiagnostic?: (diag: MappingDiagnostic) => void;
}

const DEFAULT_CAMERA_POS = new THREE.Vector3(21, 16, 21);
const DEFAULT_TARGET_POS = new THREE.Vector3(0, 1.4, -0.5);

const COLOR_NORMAL = new THREE.Color("#dbe3de");
const COLOR_SELECTED = new THREE.Color("#b8cabf");
const COLOR_BLACK = new THREE.Color("#000000");
const COLOR_BARU = new THREE.Color("#dc2626");
const COLOR_BARU_EMISSIVE = new THREE.Color("#ef4444");
const COLOR_DITANGANI = new THREE.Color("#eab308");
const COLOR_DITANGANI_EMISSIVE = new THREE.Color("#ca8a04");

export function isWebGLAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends Component<
  { fallback: (errorMessage: string) => ReactNode; children: ReactNode },
  { errorMessage: string | null }
> {
  state: { errorMessage: string | null } = { errorMessage: null };

  static getDerivedStateFromError(error: Error) {
    return { errorMessage: error.message || "Gagal memuat tampilan 3D." };
  }

  componentDidCatch(error: Error) {
    console.error("[Denah 3D KTR] Fallback aktif karena error renderer/model:", error);
  }

  render() {
    if (this.state.errorMessage) {
      return this.props.fallback(this.state.errorMessage);
    }
    return this.props.children;
  }
}

function resolveObjectFloor(obj: THREE.Object3D, zonesById: Map<string, Zone>): number {
  let curr: THREE.Object3D | null = obj;
  while (curr) {
    if (curr.name === "floor_1") return 1;
    if (curr.name === "floor_2") return 2;
    curr = curr.parent;
  }
  if (obj.name.startsWith("zone_")) {
    const z = zonesById.get(obj.name.slice("zone_".length));
    if (z?.lantai_num) return z.lantai_num;
  }
  return 1;
}

function CameraRig({
  anchors,
  focusRequest,
  controlsRef,
}: {
  anchors: Map<string, ZoneAnchor>;
  focusRequest: CameraFocusRequest | null;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
}) {
  const { camera } = useThree();
  const animatingRef = useRef(false);
  const desiredTargetRef = useRef(DEFAULT_TARGET_POS.clone());
  const desiredCamRef = useRef(DEFAULT_CAMERA_POS.clone());
  const lastSeqRef = useRef(0);

  useEffect(() => {
    if (!focusRequest || focusRequest.seq === lastSeqRef.current) return;
    lastSeqRef.current = focusRequest.seq;

    if (!focusRequest.zoneId) {
      desiredTargetRef.current.copy(DEFAULT_TARGET_POS);
      desiredCamRef.current.copy(DEFAULT_CAMERA_POS);
      animatingRef.current = true;
      return;
    }

    const anchor = anchors.get(focusRequest.zoneId);
    if (!anchor) return;
    desiredTargetRef.current.copy(anchor.center);
    desiredCamRef.current.set(
      anchor.center.x + 9.5,
      anchor.center.y + 9.0,
      anchor.center.z + 10.5
    );
    animatingRef.current = true;
  }, [focusRequest, anchors]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!animatingRef.current || !controls) return;

    const alpha = 1 - Math.exp(-5.2 * delta);
    camera.position.lerp(desiredCamRef.current, alpha);
    controls.target.lerp(desiredTargetRef.current, alpha);
    controls.update();

    if (
      camera.position.distanceTo(desiredCamRef.current) < 0.08 &&
      controls.target.distanceTo(desiredTargetRef.current) < 0.08
    ) {
      camera.position.copy(desiredCamRef.current);
      controls.target.copy(desiredTargetRef.current);
      controls.update();
      animatingRef.current = false;
    }
  });

  useEffect(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const stopAnimation = () => {
      animatingRef.current = false;
    };
    controls.addEventListener("start", stopAnimation);
    return () => {
      controls.removeEventListener("start", stopAnimation);
    };
  }, [controlsRef]);

  return null;
}

function ModelContent({
  zones,
  zoneSummaries,
  selectedFloor,
  selectedZoneId,
  focusRequest,
  controlsRef,
  onSelectZone,
  onMappingDiagnostic,
}: {
  zones: Zone[];
  zoneSummaries: Map<string, ZoneAlertSummary>;
  selectedFloor: FloorFilter;
  selectedZoneId: string | null;
  focusRequest: CameraFocusRequest | null;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  onSelectZone: (zoneId: string) => void;
  onMappingDiagnostic?: (diag: MappingDiagnostic) => void;
}) {
  const gltf = useGLTF(HOSPITAL_MODEL_URL, DRACO_DECODER_PATH, true);
  const zoneMaterialsRef = useRef<Map<string, THREE.MeshStandardMaterial>>(new Map());
  const floorGroupsRef = useRef<{ f1: THREE.Object3D[]; f2: THREE.Object3D[] }>({ f1: [], f2: [] });
  const summariesRef = useRef(zoneSummaries);
  summariesRef.current = zoneSummaries;
  const selectedRef = useRef(selectedZoneId);
  selectedRef.current = selectedZoneId;

  const [hoveredZoneId, setHoveredZoneId] = useState<string | null>(null);
  const [anchors, setAnchors] = useState<Map<string, ZoneAnchor>>(new Map());

  const clonedScene = useMemo(() => {
    return gltf.scene.clone(true);
  }, [gltf.scene]);

  useEffect(() => {
    const expectedMeshByZoneId = new Map<string, Zone>();
    const zonesById = new Map<string, Zone>();
    for (const z of zones) {
      if (z.zone_id) {
        expectedMeshByZoneId.set(`zone_${z.zone_id}`, z);
        zonesById.set(z.zone_id, z);
      }
    }

    clonedScene.updateMatrixWorld(true);
    const foundZoneMeshNames = new Set<string>();
    const matByZoneId = new Map<string, THREE.MeshStandardMaterial>();
    const anchorMap = new Map<string, ZoneAnchor>();
    const f1Objects: THREE.Object3D[] = [];
    const f2Objects: THREE.Object3D[] = [];

    clonedScene.traverse((obj) => {
      if (obj.name === "floor_1") f1Objects.push(obj);
      if (obj.name === "floor_2") f2Objects.push(obj);

      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.name.startsWith("zone_")) {
        foundZoneMeshNames.add(obj.name);
        const zoneSlug = obj.name.slice("zone_".length);
        const baseMat =
          obj.material instanceof THREE.MeshStandardMaterial
            ? obj.material.clone()
            : new THREE.MeshStandardMaterial({ color: COLOR_NORMAL, roughness: 0.5, metalness: 0.08 });
        obj.material = baseMat;
        matByZoneId.set(zoneSlug, baseMat);

        const box = new THREE.Box3().setFromObject(obj);
        const center = new THREE.Vector3();
        box.getCenter(center);
        anchorMap.set(zoneSlug, {
          zoneId: zoneSlug,
          floorNum: resolveObjectFloor(obj, zonesById),
          center,
          markerPos: [center.x, box.max.y + 0.65, center.z],
          tooltipPos: [center.x, box.max.y + 1.35, center.z],
        });
      }
    });

    floorGroupsRef.current = { f1: f1Objects, f2: f2Objects };
    zoneMaterialsRef.current = matByZoneId;
    setAnchors(anchorMap);

    const missingInModel: string[] = [];
    for (const [meshName, z] of expectedMeshByZoneId.entries()) {
      if (!foundZoneMeshNames.has(meshName)) {
        missingInModel.push(`${meshName} (${z.nama})`);
      }
    }

    const unregisteredMeshes: string[] = [];
    for (const meshName of foundZoneMeshNames) {
      if (!expectedMeshByZoneId.has(meshName)) {
        unregisteredMeshes.push(meshName);
      }
    }

    if (missingInModel.length > 0) {
      console.warn("[Denah 3D KTR] Lokasi database tanpa mesh GLB:", missingInModel);
    }
    if (unregisteredMeshes.length > 0) {
      console.warn("[Denah 3D KTR] Mesh zona di GLB belum terdaftar di database:", unregisteredMeshes);
    }

    onMappingDiagnostic?.({
      missingInModel,
      unregisteredMeshes,
      matchedCount: expectedMeshByZoneId.size - missingInModel.length,
    });

    return () => {
      document.body.style.cursor = "auto";
      for (const mat of matByZoneId.values()) {
        mat.dispose();
      }
      zoneMaterialsRef.current = new Map();
    };
  }, [clonedScene, zones, onMappingDiagnostic]);

  // Apply multi-floor visibility filter cleanly without occluding lower floors
  useEffect(() => {
    const { f1, f2 } = floorGroupsRef.current;
    for (const obj of f1) {
      obj.visible = selectedFloor === "all" || selectedFloor === 1;
    }
    for (const obj of f2) {
      obj.visible = selectedFloor === "all" || selectedFloor === 2;
    }
    setHoveredZoneId(null);
  }, [selectedFloor, anchors]);

  useFrame(({ clock }) => {
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 5.5);
    const summaries = summariesRef.current;
    const selectedId = selectedRef.current;

    for (const [zoneId, mat] of zoneMaterialsRef.current.entries()) {
      const summary = summaries.get(zoneId);
      const status = summary?.criticalStatus ?? "selesai";

      if (status === "baru") {
        mat.color.copy(COLOR_BARU);
        mat.emissive.copy(COLOR_BARU_EMISSIVE);
        mat.emissiveIntensity = 0.28 + pulse * 0.62;
      } else if (status === "ditangani") {
        mat.color.copy(COLOR_DITANGANI);
        mat.emissive.copy(COLOR_DITANGANI_EMISSIVE);
        mat.emissiveIntensity = 0.24;
      } else if (zoneId === selectedId) {
        mat.color.copy(COLOR_SELECTED);
        mat.emissive.copy(COLOR_BLACK);
        mat.emissiveIntensity = 0;
      } else {
        mat.color.copy(COLOR_NORMAL);
        mat.emissive.copy(COLOR_BLACK);
        mat.emissiveIntensity = 0;
      }
    }
  });

  const handlePointerOver = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (!(e.object instanceof THREE.Mesh) || !e.object.name.startsWith("zone_")) return;
    e.stopPropagation();
    const zoneId = e.object.name.slice("zone_".length);
    setHoveredZoneId(zoneId);
    document.body.style.cursor = "pointer";
  }, []);

  const handlePointerOut = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (!(e.object instanceof THREE.Mesh) || !e.object.name.startsWith("zone_")) return;
    setHoveredZoneId((prev) => (prev === e.object.name.slice("zone_".length) ? null : prev));
    document.body.style.cursor = "auto";
  }, []);

  const handleClick = useCallback(
    (e: ThreeEvent<MouseEvent>) => {
      if (!(e.object instanceof THREE.Mesh) || !e.object.name.startsWith("zone_")) return;
      e.stopPropagation();
      const zoneId = e.object.name.slice("zone_".length);
      onSelectZone(zoneId);
    },
    [onSelectZone]
  );

  const hoveredSummary = hoveredZoneId ? zoneSummaries.get(hoveredZoneId) : undefined;
  const hoveredAnchor = hoveredZoneId ? anchors.get(hoveredZoneId) : undefined;
  const isHoverVisible =
    hoveredAnchor !== undefined &&
    (selectedFloor === "all" || hoveredAnchor.floorNum === selectedFloor);

  return (
    <>
      <CameraRig anchors={anchors} focusRequest={focusRequest} controlsRef={controlsRef} />
      <primitive
        object={clonedScene}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onClick={handleClick}
      />

      {Array.from(anchors.values()).map((anchor) => {
        if (selectedFloor !== "all" && anchor.floorNum !== selectedFloor) return null;
        const summary = zoneSummaries.get(anchor.zoneId);
        if (!summary || summary.activeCount === 0) return null;
        const isBaru = summary.criticalStatus === "baru";

        return (
          <Html
            key={`marker-${anchor.zoneId}`}
            position={anchor.markerPos}
            center
            zIndexRange={[10, 0]}
          >
            <button
              type="button"
              onClick={() => onSelectZone(anchor.zoneId)}
              className={`scene-zone-pin ${isBaru ? "is-baru" : "is-ditangani"}`}
              aria-label={`${summary.zone.nama}: ${isBaru ? "Baru" : "Ditangani"} (${summary.activeCount} laporan)`}
            >
              {isBaru ? (
                <AlertTriangle size={12} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Clock size={12} strokeWidth={2} aria-hidden="true" />
              )}
              <span>
                {summary.zone.nama} · {isBaru ? "Baru" : "Ditangani"} ({summary.activeCount})
              </span>
            </button>
          </Html>
        );
      })}

      {hoveredZoneId && isHoverVisible && hoveredAnchor && hoveredSummary && (
        <Html
          position={hoveredAnchor.tooltipPos}
          center
          zIndexRange={[20, 0]}
          style={{ pointerEvents: "none" }}
        >
          <div className="scene-hover-tooltip">
            <div style={{ fontWeight: 600 }}>{hoveredSummary.zone.nama}</div>
            <div style={{ fontSize: 11, color: "var(--ink-secondary)" }}>
              {hoveredSummary.zone.lantai} ·{" "}
              {hoveredSummary.criticalStatus === "baru"
                ? `Baru (${hoveredSummary.activeCount})`
                : hoveredSummary.criticalStatus === "ditangani"
                  ? `Ditangani (${hoveredSummary.activeCount})`
                  : "Normal"}
            </div>
          </div>
        </Html>
      )}
    </>
  );
}

function LoadingOverlay() {
  const { active, progress } = useProgress();
  if (!active && progress >= 100) return null;

  const pct = Math.min(100, Math.round(progress));
  return (
    <div className="scene-loading-overlay" role="status" aria-live="polite">
      <div className="scene-loading-card">
        <div style={{ fontSize: 13, fontWeight: 500, color: "var(--ink-primary)", marginBottom: 8 }}>
          Memuat model 3D gedung rumah sakit ({pct}%)
        </div>
        <div className="scene-progress-track">
          <div className="scene-progress-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

export function HospitalScene3D({
  zones,
  zoneSummaries,
  selectedFloor,
  selectedZoneId,
  focusRequest,
  onSelectZone,
  onMappingDiagnostic,
}: HospitalScene3DProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const webglSupported = useMemo(() => isWebGLAvailable(), []);

  if (!webglSupported) {
    return (
      <FloorplanFallback2D
        zones={zones}
        zoneSummaries={zoneSummaries}
        selectedFloor={selectedFloor}
        selectedZoneId={selectedZoneId}
        reason="Peramban atau GPU perangkat ini tidak mendukung WebGL. Menampilkan denah 2D real-time."
        onSelectZone={onSelectZone}
      />
    );
  }

  return (
    <SceneErrorBoundary
      fallback={(errorMessage) => (
        <FloorplanFallback2D
          zones={zones}
          zoneSummaries={zoneSummaries}
          selectedFloor={selectedFloor}
          selectedZoneId={selectedZoneId}
          reason={`Gagal merender model 3D (${errorMessage}). Menampilkan denah 2D real-time.`}
          onSelectZone={onSelectZone}
        />
      )}
    >
      <div className="scene-3d-viewport">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [21, 16, 21], fov: 38, near: 0.5, far: 150 }}
          gl={{ antialias: true, powerPreference: "high-performance" }}
        >
          <color attach="background" args={["#f2f1ec"]} />
          <ambientLight intensity={0.75} />
          <directionalLight
            position={[18, 28, 16]}
            intensity={1.15}
            castShadow
            shadow-mapSize-width={1024}
            shadow-mapSize-height={1024}
          />
          <directionalLight position={[-14, 12, -14]} intensity={0.35} />
          <gridHelper args={[36, 18, "#c7ccc7", "#e0e2dd"]} position={[0, -0.32, 0]} />

          <Suspense fallback={null}>
            <ModelContent
              zones={zones}
              zoneSummaries={zoneSummaries}
              selectedFloor={selectedFloor}
              selectedZoneId={selectedZoneId}
              focusRequest={focusRequest}
              controlsRef={controlsRef}
              onSelectZone={onSelectZone}
              onMappingDiagnostic={onMappingDiagnostic}
            />
          </Suspense>

          <OrbitControls
            ref={controlsRef}
            makeDefault
            enableDamping
            dampingFactor={0.08}
            minDistance={10}
            maxDistance={46}
            maxPolarAngle={Math.PI / 2 - 0.08}
            target={[0, 1.4, -0.5]}
          />
        </Canvas>
        <LoadingOverlay />
      </div>
    </SceneErrorBoundary>
  );
}

useGLTF.preload(HOSPITAL_MODEL_URL, DRACO_DECODER_PATH, true);
