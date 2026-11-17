import * as THREE from 'three';
import { loadLocalGltf, polishGltfMaterials } from '../components/sceneExplorerAssets';

const VEHICLES_GLB_BASE = '/models/vehicles/Models/GLB format';

/**
 * Zweryfikowane lokalne pliki .glb z paczki Kenney Car Kit (public/models/vehicles/Models/GLB format/).
 * Wszystkie modele mają przód w osi +Z i górę w osi +Y (zweryfikowane wg pozycji kół wheel-front-left i grill).
 */
export const VEHICLE_GLB_SPECS = {
  sedan: { file: `${VEHICLES_GLB_BASE}/sedan.glb`, targetLengthMeters: 4.25, maxWidthMeters: 1.95 },
  'sedan-sports': { file: `${VEHICLES_GLB_BASE}/sedan-sports.glb`, targetLengthMeters: 4.25, maxWidthMeters: 1.95 },
  'hatchback-sports': { file: `${VEHICLES_GLB_BASE}/hatchback-sports.glb`, targetLengthMeters: 4.05, maxWidthMeters: 1.9 },
  suv: { file: `${VEHICLES_GLB_BASE}/suv.glb`, targetLengthMeters: 4.55, maxWidthMeters: 2.02 },
  'suv-luxury': { file: `${VEHICLES_GLB_BASE}/suv-luxury.glb`, targetLengthMeters: 4.7, maxWidthMeters: 2.05 },
  taxi: { file: `${VEHICLES_GLB_BASE}/taxi.glb`, targetLengthMeters: 4.35, maxWidthMeters: 1.95 },
  police: { file: `${VEHICLES_GLB_BASE}/police.glb`, targetLengthMeters: 4.45, maxWidthMeters: 1.98 },
  ambulance: { file: `${VEHICLES_GLB_BASE}/ambulance.glb`, targetLengthMeters: 5.05, maxWidthMeters: 2.1 },
  van: { file: `${VEHICLES_GLB_BASE}/van.glb`, targetLengthMeters: 4.85, maxWidthMeters: 2.05 },
  delivery: { file: `${VEHICLES_GLB_BASE}/delivery.glb`, targetLengthMeters: 5.55, maxWidthMeters: 2.18 },
  truck: { file: `${VEHICLES_GLB_BASE}/truck.glb`, targetLengthMeters: 5.85, maxWidthMeters: 2.22 },
  'truck-flat': { file: `${VEHICLES_GLB_BASE}/truck-flat.glb`, targetLengthMeters: 5.75, maxWidthMeters: 2.2 },
} as const;

export type VehicleAssetKey = keyof typeof VEHICLE_GLB_SPECS;

export const ALL_TRAFFIC_VEHICLE_KEYS: VehicleAssetKey[] = [
  'sedan',
  'sedan-sports',
  'hatchback-sports',
  'suv',
  'suv-luxury',
  'taxi',
  'police',
  'ambulance',
  'van',
  'delivery',
  'truck',
  'truck-flat',
];

/** Rozkład pojazdów na ulicach miejskich (przewaga aut osobowych, SUV i taksówek) */
export const CITY_VEHICLE_POOL: number[] = [
  0, 0, 0, // sedan
  1, 1,    // sedan-sports
  2, 2, 2, // hatchback-sports
  3, 3,    // suv
  4,       // suv-luxury
  5, 5,    // taxi
  6,       // police
  7,       // ambulance (rzadko)
  8, 8,    // van
  9,       // delivery (dostawczak miejski)
];

/** Rozkład pojazdów na autostradach i drogach ekspresowych (duży udział ciężarówek i dostawczaków) */
export const HIGHWAY_VEHICLE_POOL: number[] = [
  0, 0,    // sedan
  1,       // sedan-sports
  2,       // hatchback-sports
  3, 3,    // suv
  4,       // suv-luxury
  8, 8,    // van
  9, 9, 9, // delivery
  10, 10, 10, // truck
  11, 11,  // truck-flat
];

export interface BakedVehicleAsset {
  key: VehicleAssetKey;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

const bakedVehicleCache = new Map<string, Promise<BakedVehicleAsset>>();

function mergeVehicleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of geos) {
    const pos = g.attributes.position;
    if (!pos) continue;
    totalVerts += pos.count;
    totalIndices += g.index ? g.index.count : pos.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vertOffset = 0;
  let idxOffset = 0;

  for (const g of geos) {
    const pos = g.attributes.position;
    if (!pos) continue;
    if (!g.attributes.normal) {
      g.computeVertexNormals();
    }
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const v3 = (vertOffset + i) * 3;
      positions[v3] = pos.getX(i);
      positions[v3 + 1] = pos.getY(i);
      positions[v3 + 2] = pos.getZ(i);

      if (norm) {
        normals[v3] = norm.getX(i);
        normals[v3 + 1] = norm.getY(i);
        normals[v3 + 2] = norm.getZ(i);
      } else {
        normals[v3 + 1] = 1;
      }

      const v2 = (vertOffset + i) * 2;
      if (uv) {
        uvs[v2] = uv.getX(i);
        uvs[v2 + 1] = uv.getY(i);
      }
    }

    if (g.index) {
      const idxAttr = g.index;
      for (let i = 0; i < idxAttr.count; i++) {
        indices[idxOffset++] = idxAttr.getX(i) + vertOffset;
      }
    } else {
      for (let i = 0; i < count; i++) {
        indices[idxOffset++] = vertOffset + i;
      }
    }

    vertOffset += count;
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  merged.userData.__sharedCacheAsset = true;
  return merged;
}

/**
 * Ładuje model .glb pojazdu dokładnie raz (cache w pamięci), wyrównuje skalę przez THREE.Box3
 * względem szerokości pasa i długości pojazdu, osadza koła dokładnie na powierzchni (z = 0 lub y = 0)
 * i obraca przód dokładnie w kierunek jazdy (+X dla 'zUp' w StreetTraffic3D, +Z dla 'yUp').
 */
export function loadBakedVehicleAsset(
  key: VehicleAssetKey,
  orientation: 'zUp' | 'yUp' = 'zUp'
): Promise<BakedVehicleAsset> {
  const cacheId = `${key}|${orientation}`;
  const existing = bakedVehicleCache.get(cacheId);
  if (existing) return existing;

  const spec = VEHICLE_GLB_SPECS[key];
  const promise = loadLocalGltf(spec.file)
    .then((gltf) => {
      const root = gltf.scene;
      polishGltfMaterials(root, false);
      root.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      // Jednolita skala z zachowaniem limitu szerokości pasa drogowego (zero wystawania poza pas!)
      const scaleByLen = spec.targetLengthMeters / Math.max(0.1, size.z);
      const scaleByWidth = spec.maxWidthMeters / Math.max(0.1, size.x);
      const scale = Math.min(scaleByLen, scaleByWidth);

      let primaryMat: THREE.Material = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.35,
        metalness: 0.25,
      });

      const partGeos: THREE.BufferGeometry[] = [];
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.geometry) return;
        const m = Array.isArray(node.material) ? node.material[0] : node.material;
        if (m instanceof THREE.MeshStandardMaterial) {
          m.roughness = Math.max(0.32, Math.min(0.62, m.roughness));
          m.metalness = Math.min(0.28, m.metalness);
          m.userData.__sharedCacheAsset = true;
          const std = m as unknown as Record<string, unknown>;
          for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
            const tex = std[k];
            if (tex && tex instanceof THREE.Texture) {
              tex.userData.__sharedCacheAsset = true;
            }
          }
          primaryMat = m;
        }

        const g = node.geometry.clone();
        g.applyMatrix4(node.matrixWorld);
        // Koła dokładnie na y = 0, środek pojazdu na x = 0, z = 0
        g.translate(-center.x, -box.min.y, -center.z);
        g.scale(scale, scale, scale);

        if (orientation === 'zUp') {
          // Przejście z Kenney (+Y góra, +Z przód) -> StreetTraffic3D (+Z góra, +X przód zgodny z yaw=atan2(dy,dx))
          g.rotateX(Math.PI / 2);
          g.rotateZ(Math.PI / 2);
        }
        partGeos.push(g);
      });

      const merged = mergeVehicleGeometries(partGeos);
      for (const g of partGeos) g.dispose();

      // Zwolnij wyłącznie surowe nieużywane geometrie z gltf.scene (materiał/tekstura są w cache'u!)
      root.traverse((node) => {
        if (node instanceof THREE.Mesh && node.geometry) {
          node.geometry.dispose();
        }
      });

      return {
        key,
        geometry: merged,
        material: primaryMat,
      };
    })
    .catch((err) => {
      bakedVehicleCache.delete(cacheId);
      throw err;
    });

  bakedVehicleCache.set(cacheId, promise);
  return promise;
}
