import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { loadLocalGltf, polishGltfMaterials } from '../components/sceneExplorerAssets';

/**
 * Dokładne nazwy wszystkich oceanicznych plików .glb z public/models/ocean/
 * (pomijamy niepasujące lądowe chatki i ryby czysto słodkowodne).
 */
export const OCEAN_GLB_FILES = {
  // Koralowce, rośliny morskie i bezkręgowce dna (Rafa Koralowa)
  coralPoly: '/models/ocean/Coral by Poly by Google - 4KUXdtDdgHR.glb',
  orangeCoral: '/models/ocean/Orange Coral by Device Lab - 3HEc6LvqCJd.glb',
  coralBranchA: '/models/ocean/coral by Kelli Ray - 7Cs3rTEcpcD.glb',
  coralBranchB: '/models/ocean/coral by Kelli Ray - 8UNN578byC0.glb',
  anemoneA: '/models/ocean/Anemone by Poly by Google - eUZruaSm-9X.glb',
  anemoneB: '/models/ocean/Sea anemone by Poly by Google - 5mWGVL6VgMd.glb',
  seaweed: '/models/ocean/Seaweed by Laney XR Labs - 461xlaa6SZW.glb',
  kelp: '/models/ocean/kelp by M Smith Jonn - 5ECC8rIOZJl.glb',
  clam: '/models/ocean/Clam by Poly by Google - 8675QcluLQX.glb',
  seaUrchin: '/models/ocean/Sea Urchin by Poly by Google - f4iwEhEP3-d.glb',

  // Fauna rafowa (animowane SkinnedMesh Quaternius + modele statyczne)
  clownfish: '/models/ocean/Clownfish by Quaternius - 769fHo3eEB.glb',
  reefFish: '/models/ocean/Fish by Quaternius - XWl86YFtpF.glb',
  lionfish: '/models/ocean/Lionfish by Quaternius - czsz9Baw86.glb',
  puffer: '/models/ocean/Puffer by Quaternius - UKHtgpxTOk.glb',
  blowfish: '/models/ocean/Blowfish by jeremy - 8DXeKkgTS_s.glb',
  turtle: '/models/ocean/Turtle by Poly by Google - fklSEvGm1Q8.glb',
  killerWhale: '/models/ocean/Killer Whale by Poly by Google - 7pqZEQ9b_E-.glb',

  // Fauna głębinowa i oceaniczna (Rów Mariański + tonie otwarte)
  anglerFish: '/models/ocean/Angler Fish by Anonymous - 85n5_RiSeSf.glb',
  jellyfish: '/models/ocean/Jellyfish by Poly by Google - dA5osnS0Rzj.glb',
  manOfWar: '/models/ocean/Portuguese Man of War by Anonymous - b8iaC-cquYj.glb',
  squid: '/models/ocean/Squid by Poly by Google - aOY1Ae28E9k.glb',
  octopus: '/models/ocean/Octopus by jeremy - 6KQsV8qo5E0.glb',
  whale: '/models/ocean/Whale by sirkitree - fo1MBzTFRZ3.glb',
} as const;

export type OceanModelKey = keyof typeof OCEAN_GLB_FILES;
export type OceanPivotMode = 'bottom' | 'center';

export interface CachedOceanSubMesh {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

export interface CachedOceanStaticAsset {
  key: OceanModelKey;
  pivotMode: OceanPivotMode;
  parts: CachedOceanSubMesh[];
  normalizedSize: THREE.Vector3;
}

export interface OceanInstancePlacement {
  key: OceanModelKey;
  x: number;
  y?: number;
  z: number;
  rotX?: number;
  rotY: number;
  rotZ?: number;
  /** Docelowy maksymalny wymiar modelu (normalizacja wg Box3 max(x,y,z) = 1.0 m) */
  sizeMeters: number;
}

const rawGltfPromiseCache = new Map<OceanModelKey, Promise<GLTF>>();
const staticAssetPromiseCache = new Map<string, Promise<CachedOceanStaticAsset>>();
const staticAssetRegistry = new Map<string, CachedOceanStaticAsset>();

function markSharedMaterial(mat: THREE.Material, doubleSided: boolean): THREE.Material {
  const cloned = mat.clone();
  cloned.userData.__sharedCacheAsset = true;
  if (cloned instanceof THREE.MeshStandardMaterial) {
    if (!cloned.envMap && cloned.metalness > 0.32) {
      cloned.metalness = 0.2;
    }
    cloned.roughness = Math.max(0.38, cloned.roughness);
    if (doubleSided) {
      cloned.side = THREE.DoubleSide;
    }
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
 * Pobiera i parsuje każdy plik public/models/ocean/*.glb DOKŁADNIE RAZ (współdzielony cache GLTFLoader + DRACOLoader).
 */
export function loadOceanRawGltf(key: OceanModelKey): Promise<GLTF> {
  const existing = rawGltfPromiseCache.get(key);
  if (existing) return existing;

  const url = OCEAN_GLB_FILES[key];
  const promise = loadLocalGltf(url)
    .then((gltf) => {
      polishGltfMaterials(gltf.scene, false);
      return gltf;
    })
    .catch((err) => {
      rawGltfPromiseCache.delete(key);
      throw err;
    });

  rawGltfPromiseCache.set(key, promise);
  return promise;
}

/**
 * Zwraca wypieczony, znormalizowany wg Box3 (max(x,y,z) = 1.0 m) statyczny zasób z cache'u:
 * - pivotMode = 'bottom': dół modelu dokładnie na y = 0 (koralowce, ukwiały, wodorosty, małże, jeżowce)
 * - pivotMode = 'center': środek modelu w (0,0,0) (pływające ryby, żółwie, meduzy, kałamarnice, żabnice, wieloryby)
 */
export function loadOceanStaticAsset(
  key: OceanModelKey,
  pivotMode: OceanPivotMode = 'bottom'
): Promise<CachedOceanStaticAsset> {
  const cacheId = `${key}:${pivotMode}`;
  const existing = staticAssetPromiseCache.get(cacheId);
  if (existing) return existing;

  const doubleSided =
    key === 'seaweed' ||
    key === 'kelp' ||
    key === 'anemoneA' ||
    key === 'anemoneB' ||
    key === 'jellyfish' ||
    key === 'manOfWar';

  const promise = loadOceanRawGltf(key)
    .then((gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const maxDim = Math.max(0.001, size.x, size.y, size.z);
      const normScale = 1.0 / maxDim;
      const offsetY = pivotMode === 'bottom' ? -box.min.y : -center.y;

      const parts: CachedOceanSubMesh[] = [];
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.geometry) return;
        const bakedGeo = node.geometry.clone();
        bakedGeo.applyMatrix4(node.matrixWorld);
        bakedGeo.translate(-center.x, offsetY, -center.z);
        bakedGeo.scale(normScale, normScale, normScale);
        bakedGeo.computeBoundingBox();
        bakedGeo.computeBoundingSphere();
        bakedGeo.userData.__sharedCacheAsset = true;

        const rawMat = Array.isArray(node.material) ? node.material[0] : node.material;
        const mat = rawMat
          ? markSharedMaterial(rawMat, doubleSided)
          : new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.55 });
        mat.userData.__sharedCacheAsset = true;
        parts.push({ geometry: bakedGeo, material: mat });
      });

      const asset: CachedOceanStaticAsset = {
        key,
        pivotMode,
        parts,
        normalizedSize: size.clone().multiplyScalar(normScale),
      };
      staticAssetRegistry.set(cacheId, asset);
      return asset;
    })
    .catch((err) => {
      staticAssetPromiseCache.delete(cacheId);
      throw err;
    });

  staticAssetPromiseCache.set(cacheId, promise);
  return promise;
}

/**
 * Buduje zoptymalizowane grupy THREE.InstancedMesh z współdzielonego cache'u public/models/ocean/*.glb
 * z twardym limitem instancji.
 */
export async function buildCachedOceanInstancedMeshes(
  placements: OceanInstancePlacement[],
  pivotMode: OceanPivotMode = 'bottom',
  maxTotalInstances = 90,
  materialOverride?: (baseMat: THREE.Material) => THREE.Material
): Promise<{
  meshes: THREE.InstancedMesh[];
  usedKeys: OceanModelKey[];
}> {
  const capped = placements.slice(0, maxTotalInstances);
  const keys = Array.from(new Set(capped.map((p) => p.key)));

  const loaded = await Promise.all(
    keys.map(async (key) => ({
      key,
      asset: await loadOceanStaticAsset(key, pivotMode).catch(() => null),
    }))
  );

  const assetMap = new Map<OceanModelKey, CachedOceanStaticAsset>();
  const usedKeys: OceanModelKey[] = [];
  for (const item of loaded) {
    if (item.asset && item.asset.parts.length > 0) {
      assetMap.set(item.key, item.asset);
      usedKeys.push(item.key);
    }
  }

  const buckets = new Map<OceanModelKey, OceanInstancePlacement[]>();
  for (const p of capped) {
    if (!assetMap.has(p.key)) continue;
    const arr = buckets.get(p.key) || [];
    arr.push(p);
    buckets.set(p.key, arr);
  }

  const meshes: THREE.InstancedMesh[] = [];
  const dummy = new THREE.Object3D();

  for (const [key, items] of buckets.entries()) {
    const asset = assetMap.get(key);
    if (!asset || items.length === 0) continue;

    for (const part of asset.parts) {
      const mat = materialOverride ? materialOverride(part.material) : part.material;
      const inst = new THREE.InstancedMesh(part.geometry, mat, items.length);

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        dummy.position.set(it.x, it.y ?? 0, it.z);
        dummy.rotation.set(it.rotX ?? 0, it.rotY, it.rotZ ?? 0);
        dummy.scale.setScalar(it.sizeMeters);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }

      inst.instanceMatrix.needsUpdate = true;
      meshes.push(inst);
    }
  }

  return { meshes, usedKeys };
}

/**
 * Tworzy lekki klon (współdzielona geometria z cache'u) dla pojedynczego bohatera sceny
 * (np. żółw zielony, żabnica głębinowa, kałamarnica olbrzymia, wieloryb, ośmiornica).
 */
export async function createCachedOceanHeroMesh(
  key: OceanModelKey,
  targetSizeMeters: number,
  pivotMode: OceanPivotMode = 'center',
  options?: {
    emissiveHex?: number;
    emissiveIntensity?: number;
    colorTintHex?: number;
    transparentOpacity?: number;
  }
): Promise<THREE.Group | null> {
  const asset = await loadOceanStaticAsset(key, pivotMode).catch(() => null);
  if (!asset || asset.parts.length === 0) return null;

  const grp = new THREE.Group();
  for (const part of asset.parts) {
    let mat = part.material;
    if (options) {
      const clonedMat = part.material.clone();
      // Scenowy wariant materiału (np. bioluminescencja w Rowie Mariańskim) jest zwalniany przy wyjściu ze sceny
      clonedMat.userData.__sharedCacheAsset = false;
      if (clonedMat instanceof THREE.MeshStandardMaterial) {
        if (options.emissiveHex !== undefined) {
          clonedMat.emissive = new THREE.Color(options.emissiveHex);
          clonedMat.emissiveIntensity = options.emissiveIntensity ?? 0.45;
        }
        if (options.colorTintHex !== undefined) {
          clonedMat.color.multiply(new THREE.Color(options.colorTintHex));
        }
        if (options.transparentOpacity !== undefined) {
          clonedMat.transparent = true;
          clonedMat.opacity = options.transparentOpacity;
        }
        clonedMat.needsUpdate = true;
      }
      mat = clonedMat;
    }
    const mesh = new THREE.Mesh(part.geometry, mat);
    mesh.scale.setScalar(targetSizeMeters);
    grp.add(mesh);
  }
  return grp;
}

/**
 * Klonuje animowany model SkinnedMesh z cache'u (Clownfish, Fish, Lionfish, Puffer) przez SkeletonUtils.clone
 * z normalizacją skali wg Box3 (max(x,y,z) = targetSizeMeters) i wycentrowanym pivotem.
 */
export async function createCachedSkinnedOceanCreature(
  key: OceanModelKey,
  targetSizeMeters: number
): Promise<{ wrapper: THREE.Group; model: THREE.Object3D; animations: THREE.AnimationClip[] } | null> {
  const gltf = await loadOceanRawGltf(key).catch(() => null);
  if (!gltf) return null;

  const model = SkeletonUtils.clone(gltf.scene);
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(0.0005, size.x, size.y, size.z);
  const scale = targetSizeMeters / maxDim;
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

  // Klonowany SkinnedMesh ma własny szkielet, więc jego klonowane materiały oznaczamy jako lokalne dla sceny
  model.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    if (obj.geometry) {
      obj.geometry.userData.__sharedCacheAsset = true;
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      m.userData.__sharedCacheAsset = true;
    }
  });

  const wrapper = new THREE.Group();
  wrapper.add(model);
  wrapper.updateMatrixWorld(true);
  return { wrapper, model, animations: gltf.animations };
}

export function disposeOceanGlbCache(): void {
  for (const asset of staticAssetRegistry.values()) {
    for (const p of asset.parts) {
      p.geometry.dispose();
      p.material.dispose();
    }
  }
  staticAssetRegistry.clear();
  staticAssetPromiseCache.clear();
  rawGltfPromiseCache.clear();
}
