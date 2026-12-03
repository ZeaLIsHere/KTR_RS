import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, useGLTF, useProgress } from "@react-three/drei";
import * as THREE from "three";
import type { Zone } from "../types";

export const HOSPITAL_MODEL_URL = "/models/rs-ktr.glb";
export const DRACO_DECODER_PATH = "/draco/gltf/";

export interface MappingDiagnostic {
  missingInModel: string[];
  unregisteredMeshes: string[];
  matchedCount: number;
}

interface HospitalScene3DProps {
  zones: Zone[];
  onMappingDiagnostic?: (diag: MappingDiagnostic) => void;
}

function ModelContent({
  zones,
  onMappingDiagnostic,
}: {
  zones: Zone[];
  onMappingDiagnostic?: (diag: MappingDiagnostic) => void;
}) {
  const gltf = useGLTF(HOSPITAL_MODEL_URL, DRACO_DECODER_PATH, true);
  const clonedMaterialsRef = useRef<THREE.Material[]>([]);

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
    const clonedMats: THREE.Material[] = [];

    clonedScene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      if (obj.name.startsWith("zone_")) {
        foundZoneMeshNames.add(obj.name);
        if (obj.material instanceof THREE.Material) {
          const clonedMat = obj.material.clone();
          obj.material = clonedMat;
          clonedMats.push(clonedMat);
        }
      }
    });

    clonedMaterialsRef.current = clonedMats;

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
      for (const mat of clonedMaterialsRef.current) {
        mat.dispose();
      }
      clonedMaterialsRef.current = [];
    };
  }, [clonedScene, zones, onMappingDiagnostic]);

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

export function HospitalScene3D({ zones, onMappingDiagnostic }: HospitalScene3DProps) {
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
          <ModelContent zones={zones} onMappingDiagnostic={onMappingDiagnostic} />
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
