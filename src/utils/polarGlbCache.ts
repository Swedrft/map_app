import * as THREE from 'three';
import { loadLocalGltf } from '../components/sceneExplorerAssets';
import type { GroundedPlacement, TerrainGroundedInstanced } from '../layers/NatureBiomesBuilder';

/**
 * Dokładne ścieżki wszystkich lokalnych plików .glb w public/models/polar/
 */
export const POLAR_GLB_FILES = {
  iglooDetailed: '/models/polar/Igloo by Poly by Google - 4CNw6ZPb4x3.glb',
  iglooClassic: '/models/polar/Igloo by Poly by Google - d-ad5gtnq8Z.glb',
  penguin: '/models/polar/Penguin by Poly by Google - fBXvsC6pe_V.glb',
  walrus: '/models/polar/Walrus by Poly by Google - 5T7nIjx9ekP.glb',
} as const;

export type PolarModelKey = keyof typeof POLAR_GLB_FILES;

export interface CachedPolarSubMesh {
  geometry: THREE.BufferGeometry;
  material: THREE.Material | THREE.Material[];
}

export interface CachedPolarAsset {
  key: PolarModelKey;
  parts: CachedPolarSubMesh[];
}

export interface PolarInstancePlacement {
  key: PolarModelKey;
  x: number;
  y?: number;
  z: number;
  rotY: number;
  /** Docelowa wysokość modelu w metrach (znormalizowany wg Box3 do 1.0 m z podstawą na y = 0!) */
  heightMeters: number;
  widthRatio?: number;
}

const polarPromiseCache = new Map<PolarModelKey, Promise<CachedPolarAsset>>();
const polarLoadedRegistry = new Map<PolarModelKey, CachedPolarAsset>();

function markSharedPolarMaterial(mat: THREE.Material): THREE.Material {
  const cloned = mat.clone();
  cloned.userData.__sharedCacheAsset = true;
  if (cloned instanceof THREE.MeshStandardMaterial) {
    if (!cloned.envMap && cloned.metalness > 0.3) {
      cloned.metalness = 0.15;
    }
    cloned.roughness = Math.max(0.45, cloned.roughness);
    const rec = cloned as unknown as Record<string, unknown>;
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']) {
      const tex = rec[k];
      if (tex && tex instanceof THREE.Texture) {
        tex.userData.__sharedCacheAsset = true;
      }
    }
    cloned.needsUpdate = true;
  }
  return cloned;
}

/**
 * Ładuje lokalny model polarny .glb (GLTFLoader + DRACOLoader) dokładnie RAZ (cache w pamięci),
 * wyrównuje jego skalę na podstawie Box3 do wysokości 1.0 m i osadza podstawę dokładnie na y = 0.
 */
export function loadPolarGlbAsset(key: PolarModelKey): Promise<CachedPolarAsset> {
  const existing = polarPromiseCache.get(key);
  if (existing) return existing;

  const url = POLAR_GLB_FILES[key];
  const promise = loadLocalGltf(url)
    .then((gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const normScale = 1.0 / Math.max(0.001, size.y);
      const parts: CachedPolarSubMesh[] = [];

      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.geometry) return;
        const bakedGeo = node.geometry.clone();
        bakedGeo.applyMatrix4(node.matrixWorld);
        // Centrowanie w XZ, osadzenie podstawy dokładnie na y = 0, normalizacja wysokości do 1.0 m
        bakedGeo.translate(-center.x, -box.min.y, -center.z);
        bakedGeo.scale(normScale, normScale, normScale);
        bakedGeo.computeBoundingBox();
        bakedGeo.computeBoundingSphere();
        bakedGeo.userData.__sharedCacheAsset = true;

        const mat: THREE.Material | THREE.Material[] = Array.isArray(node.material)
          ? node.material.map((m) => markSharedPolarMaterial(m))
          : node.material
            ? markSharedPolarMaterial(node.material)
            : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
        if (!Array.isArray(mat)) {
          mat.userData.__sharedCacheAsset = true;
        }
        parts.push({ geometry: bakedGeo, material: mat });
      });

      const asset: CachedPolarAsset = { key, parts };
      polarLoadedRegistry.set(key, asset);
      return asset;
    })
    .catch((err) => {
      polarPromiseCache.delete(key);
      throw err;
    });

  polarPromiseCache.set(key, promise);
  return promise;
}

/**
 * Buduje zoptymalizowane THREE.InstancedMesh z współdzielonego cache'u public/models/polar/*.glb
 * z twardym limitem instancji i gotową tablicą `grounded` dla terenu DEM.
 */
export async function buildCachedPolarInstancedMeshes(
  placements: PolarInstancePlacement[],
  maxTotalInstances = 24
): Promise<{
  meshes: THREE.InstancedMesh[];
  grounded: TerrainGroundedInstanced[];
  usedKeys: PolarModelKey[];
}> {
  const capped = placements.slice(0, maxTotalInstances);
  const keys = Array.from(new Set(capped.map((p) => p.key)));

  const loaded = await Promise.all(
    keys.map(async (key) => ({
      key,
      asset: await loadPolarGlbAsset(key).catch(() => null),
    }))
  );

  const assetMap = new Map<PolarModelKey, CachedPolarAsset>();
  const usedKeys: PolarModelKey[] = [];
  for (const item of loaded) {
    if (item.asset && item.asset.parts.length > 0) {
      assetMap.set(item.key, item.asset);
      usedKeys.push(item.key);
    }
  }

  const buckets = new Map<PolarModelKey, PolarInstancePlacement[]>();
  for (const p of capped) {
    if (!assetMap.has(p.key)) continue;
    const arr = buckets.get(p.key) || [];
    arr.push(p);
    buckets.set(p.key, arr);
  }

  const meshes: THREE.InstancedMesh[] = [];
  const grounded: TerrainGroundedInstanced[] = [];
  const dummy = new THREE.Object3D();

  for (const [key, items] of buckets.entries()) {
    const asset = assetMap.get(key);
    if (!asset || items.length === 0) continue;

    for (const part of asset.parts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, items.length);
      const gPlacements: GroundedPlacement[] = [];

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const sy = it.heightMeters;
        const sxz = it.heightMeters * (it.widthRatio ?? 1.0);
        const by = it.y ?? 0;

        dummy.position.set(it.x, by, it.z);
        dummy.rotation.set(0, it.rotY, 0);
        dummy.scale.set(sxz, sy, sxz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        gPlacements.push({
          lx: it.x,
          lz: it.z,
          baseY: by,
          rotY: it.rotY,
          sx: sxz,
          sy,
          sz: sxz,
        });
      }

      inst.instanceMatrix.needsUpdate = true;
      meshes.push(inst);
      grounded.push({ mesh: inst, placements: gPlacements });
    }
  }

  return { meshes, grounded, usedKeys };
}

export function disposePolarGlbCache(): void {
  for (const asset of polarLoadedRegistry.values()) {
    for (const p of asset.parts) {
      p.geometry.dispose();
      if (Array.isArray(p.material)) {
        p.material.forEach((m) => m.dispose());
      } else {
        p.material.dispose();
      }
    }
  }
  polarLoadedRegistry.clear();
  polarPromiseCache.clear();
}
