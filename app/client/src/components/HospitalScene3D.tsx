import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import * as THREE from "three";
import type { Zone } from "../types";
import type { ZoneAlertSummary } from "../utils/zoneStatus";

export const HOSPITAL_MODEL_URL = "/models/rs-ktr.glb";
export const DRACO_DECODER_PATH = "/draco/gltf/";

export interface MappingDiagnostic {
  missingInModel: string[];
  unregisteredMeshes: string[];
  matchedCount: number;
}

interface HospitalScene3DProps {
  zones: Zone[];
  zoneSummaries: Map<string, ZoneAlertSummary>;
  onMappingDiagnostic?: (diag: MappingDiagnostic) => void;
}

const COLOR_NORMAL = new THREE.Color("#dbe3de");
const COLOR_BLACK = new THREE.Color("#000000");
const COLOR_BARU = new THREE.Color("#dc2626");
const COLOR_BARU_EMISSIVE = new THREE.Color("#ef4444");
const COLOR_DITANGANI = new THREE.Color("#eab308");
const COLOR_DITANGANI_EMISSIVE = new THREE.Color("#ca8a04");

function ModelContent({
  zones,
  zoneSummaries,
  onMappingDiagnostic,
}: {
  zones: Zone[];
  zoneSummaries: Map<string, ZoneAlertSummary>;
  onMappingDiagnostic?: (diag: MappingDiagnostic) => void;
}) {
  const gltf = useGLTF(HOSPITAL_MODEL_URL, DRACO_DECODER_PATH, true);
  const zoneMaterialsRef = useRef<Map<string, THREE.MeshStandardMaterial>>(new Map());
  const summariesRef = useRef(zoneSummaries);
  summariesRef.current = zoneSummaries;

  const clonedScene = useMemo(() => {
    return gltf.scene.clone(true);
  }, [gltf.scene]);

  useEffect(() => {
    const expectedMeshByZoneId = new Map<string, Zone>();
    for (const z of zones) {
      if (z.zone_id) {
        expectedMeshByZoneId.set(`zone_${z.zone_id}`, z);
      }
    }

    const foundZoneMeshNames = new Set<string>();
    const matByZoneId = new Map<string, THREE.MeshStandardMaterial>();

    clonedScene.traverse((obj) => {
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
      }
    });

    zoneMaterialsRef.current = matByZoneId;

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
      for (const mat of matByZoneId.values()) {
        mat.dispose();
      }
      zoneMaterialsRef.current = new Map();
    };
  }, [clonedScene, zones, onMappingDiagnostic]);

  useFrame(({ clock }) => {
    const pulse = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 5.5);
    const summaries = summariesRef.current;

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
      } else {
        mat.color.copy(COLOR_NORMAL);
        mat.emissive.copy(COLOR_BLACK);
        mat.emissiveIntensity = 0;
      }
    }
  });

  return <primitive object={clonedScene} />;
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
  onMappingDiagnostic,
}: HospitalScene3DProps) {
  return (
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
            onMappingDiagnostic={onMappingDiagnostic}
          />
        </Suspense>

        <OrbitControls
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
  );
}

useGLTF.preload(HOSPITAL_MODEL_URL, DRACO_DECODER_PATH, true);
