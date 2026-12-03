import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as THREE from "../client/node_modules/three/build/three.module.js";
import { GLTFExporter } from "../client/node_modules/three/examples/jsm/exporters/GLTFExporter.js";

// Polyfill FileReader for Node so GLTFExporter binary mode works cleanly without browser APIs
if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class NodeFileReader {
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (typeof this.onloadend === "function") this.onloadend();
          if (typeof this.onload === "function") this.onload();
        })
        .catch((err) => {
          if (typeof this.onerror === "function") this.onerror(err);
        });
    }
  };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outPath = path.resolve(__dirname, "..", "client", "public", "models", "rs-ktr.glb");

function createBoxMesh(name, w, h, d, [x, y, z], material) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildHospitalScene() {
  const scene = new THREE.Scene();
  scene.name = "RS_KTR_Building";

  const slabMat = new THREE.MeshStandardMaterial({
    name: "StructSlab",
    color: 0xe6e3dc,
    roughness: 0.85,
    metalness: 0.05,
  });

  const corridorMat = new THREE.MeshStandardMaterial({
    name: "StructCorridor",
    color: 0xd5d2ca,
    roughness: 0.9,
    metalness: 0.02,
  });

  const wallMat = new THREE.MeshStandardMaterial({
    name: "StructGlassWall",
    color: 0xc5d0c9,
    roughness: 0.3,
    metalness: 0.1,
    transparent: true,
    opacity: 0.35,
  });

  const pillarMat = new THREE.MeshStandardMaterial({
    name: "StructPillar",
    color: 0x9aa59e,
    roughness: 0.65,
    metalness: 0.1,
  });

  const sharedZoneMat = new THREE.MeshStandardMaterial({
    name: "ZoneDefaultMaterial",
    color: 0xdbe3de,
    roughness: 0.5,
    metalness: 0.08,
  });

  // FLOOR 1 GROUP
  const floor1 = new THREE.Group();
  floor1.name = "floor_1";

  floor1.add(createBoxMesh("struct_f1_slab", 28, 0.3, 18, [0, -0.15, 0], slabMat));
  floor1.add(createBoxMesh("struct_f1_corridor_h", 26, 0.06, 2.2, [0, 0.03, 0.6], corridorMat));
  floor1.add(createBoxMesh("struct_f1_corridor_v", 2.2, 0.06, 16, [-3.6, 0.03, 0], corridorMat));
  floor1.add(createBoxMesh("struct_f1_canopy_igd", 5.6, 0.18, 3.2, [-8.5, 2.3, 8.1], pillarMat));

  // Translucent perimeter frames for Floor 1
  floor1.add(createBoxMesh("struct_f1_wall_n", 27.6, 2.1, 0.18, [0, 1.05, -8.8], wallMat));
  floor1.add(createBoxMesh("struct_f1_wall_w", 0.18, 2.1, 17.6, [-13.8, 1.05, 0], wallMat));
  floor1.add(createBoxMesh("struct_f1_wall_e", 0.18, 2.1, 17.6, [13.8, 1.05, 0], wallMat));

  // 5 Interactive Zone Meshes on Floor 1 (exact format: zone_<zone_id>)
  floor1.add(createBoxMesh("zone_poli-kia-lt1", 8.0, 1.5, 5.8, [-8.6, 0.78, -4.4], sharedZoneMat));
  floor1.add(createBoxMesh("zone_poli-anak-lt1", 8.0, 1.5, 5.8, [1.8, 0.78, -4.4], sharedZoneMat));
  floor1.add(createBoxMesh("zone_igd-anak-lt1", 7.6, 1.5, 5.2, [-8.8, 0.78, 4.6], sharedZoneMat));
  floor1.add(createBoxMesh("zone_lobby-lt1", 7.8, 1.5, 5.0, [1.6, 0.78, 4.7], sharedZoneMat));
  floor1.add(createBoxMesh("zone_toilet-tangga-lt1", 5.2, 1.5, 11.4, [10.0, 0.78, 0.0], sharedZoneMat));

  scene.add(floor1);

  // FLOOR 2 GROUP
  const floor2 = new THREE.Group();
  floor2.name = "floor_2";

  const floor2BaseY = 4.0;
  floor2.add(createBoxMesh("struct_f2_slab", 24, 0.28, 10.6, [-0.5, floor2BaseY - 0.14, -3.2], slabMat));

  // Structural support pillars connecting Floor 1 and Floor 2
  const pillarCoords = [
    [-11.8, -7.8],
    [-11.8, 1.6],
    [0, -7.8],
    [0, 1.6],
    [10.8, -7.8],
    [10.8, 1.6],
  ];
  pillarCoords.forEach(([px, pz], idx) => {
    floor2.add(createBoxMesh(`struct_f2_pillar_${idx + 1}`, 0.36, 3.8, 0.36, [px, 2.0, pz], pillarMat));
  });

  // Stair core on East wing
  floor2.add(createBoxMesh("struct_f2_stair_core", 3.6, 3.8, 3.6, [9.2, 2.0, -3.2], corridorMat));

  // Translucent perimeter frames for Floor 2
  floor2.add(createBoxMesh("struct_f2_wall_n", 23.6, 2.0, 0.16, [-0.5, floor2BaseY + 1.0, -8.3], wallMat));
  floor2.add(createBoxMesh("struct_f2_wall_s", 23.6, 1.1, 0.14, [-0.5, floor2BaseY + 0.55, 1.9], wallMat));
  floor2.add(createBoxMesh("struct_f2_wall_w", 0.16, 2.0, 10.2, [-12.3, floor2BaseY + 1.0, -3.2], wallMat));

  // Interactive Zone Mesh on Floor 2
  floor2.add(createBoxMesh("zone_perinatologi-lt2", 14.8, 1.6, 6.2, [-2.8, floor2BaseY + 0.84, -3.2], sharedZoneMat));

  scene.add(floor2);

  return scene;
}

const scene = buildHospitalScene();
const exporter = new GLTFExporter();

exporter.parse(
  scene,
  (result) => {
    if (!(result instanceof ArrayBuffer)) {
      throw new Error("Expected binary ArrayBuffer from GLTFExporter");
    }
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    fs.writeFileSync(outPath, Buffer.from(result));
    console.log(`Generated ${outPath} (${result.byteLength} bytes)`);
  },
  (err) => {
    console.error("GLTF export error:", err);
    process.exit(1);
  },
  { binary: true }
);
