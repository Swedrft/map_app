import * as THREE from 'three';
import { loadLocalGltf } from '../components/sceneExplorerAssets';
import type { GroundedPlacement, TerrainGroundedInstanced } from '../layers/NatureBiomesBuilder';

/**
 * Dokładne ścieżki wszystkich lokalnych paczek roślinności i skał w public/models/nature/
 */
export const NATURE_GLB_PACKS = {
  mapleTrees: '/models/nature/Maple Trees.glb',
  birchTrees: '/models/nature/Birch Trees.glb',
  pineTrees: '/models/nature/Pine Trees.glb',
  trees: '/models/nature/Trees.glb',
  deadTrees: '/models/nature/Dead Trees.glb',
  deadTreesExtra: '/models/nature/Dead Trees-F5I0Q7TwO5.glb',
  palmTrees: '/models/nature/Palm Trees.glb',
  bamboo: '/models/nature/Bamboo by Poly by Google - eixDUxUDkTK.glb',
  ornamentalTree: '/models/nature/Tree by konta johanna - bk19zLgwVAW.glb',
  toriiGate: '/models/culture/Japanese Torii by Jacques Fourie - cXyQGUwmlA5.glb',
  bushes: '/models/nature/Bushes.glb',
  flowerBushes: '/models/nature/Flower Bushes.glb',
  flowers: '/models/nature/Flowers.glb',
  grass: '/models/nature/Grass.glb',
  rocks: '/models/nature/Rocks.glb',
} as const;

export type NaturePackKey = keyof typeof NATURE_GLB_PACKS;

export interface CachedNatureSubMesh {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

export interface CachedNatureVariant {
  packKey: NaturePackKey;
  name: string;
  parts: CachedNatureSubMesh[];
  /** Proporcja szerokości do znormalizowanej wysokości 1.0 m */
  aspectXZ: number;
}

export interface NatureInstancePlacement {
  packKey: NaturePackKey;
  variantIndex: number;
  x: number;
  y?: number;
  z: number;
  rotY: number;
  rotX?: number;
  rotZ?: number;
  /** Docelowa wysokość rośliny / skały w metrach (wariant jest znormalizowany do 1.0 m!) */
  heightMeters: number;
  /** Opcjonalny mnożnik szerokości XZ względem heightMeters */
  widthRatio?: number;
}

const packPromiseCache = new Map<NaturePackKey, Promise<CachedNatureVariant[]>>();
const loadedPacksRegistry = new Map<NaturePackKey, CachedNatureVariant[]>();

function markSharedMaterial(mat: THREE.Material, doubleSided: boolean): THREE.Material {
  const cloned = mat.clone();
  cloned.userData.__sharedCacheAsset = true;
  if (cloned instanceof THREE.MeshStandardMaterial) {
    if (!cloned.envMap && cloned.metalness > 0.3) {
      cloned.metalness = 0.2;
    }
    cloned.roughness = Math.max(0.45, cloned.roughness);
    if (doubleSided) {
      cloned.side = THREE.DoubleSide;
    }
    const stdRecord = cloned as unknown as Record<string, unknown>;
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']) {
      const t = stdRecord[k];
      if (t && t instanceof THREE.Texture) {
        t.userData.__sharedCacheAsset = true;
      }
    }
    cloned.needsUpdate = true;
  }
  return cloned;
}

/**
 * Ładuje paczkę .glb z public/models/nature/ DOKŁADNIE RAZ (współdzielony cache w pamięci),
 * wyodrębnia warianty (np. MapleTree_1..5, Rock_1..5), wypieka ich transformacje w lokalnym (0,0,0),
 * normalizuje wysokość wg Box3 do 1.0 m i osadza podstawę dokładnie na y = 0.
 */
export function loadNatureGlbPack(packKey: NaturePackKey): Promise<CachedNatureVariant[]> {
  const existing = packPromiseCache.get(packKey);
  if (existing) return existing;

  const url = NATURE_GLB_PACKS[packKey];
  const doubleSided = packKey !== 'rocks' && packKey !== 'deadTrees' && packKey !== 'deadTreesExtra';

  const promise = loadLocalGltf(url)
    .then((gltf) => {
      const variants: CachedNatureVariant[] = [];
      const root = gltf.scene;
      const isSingleObjectPack =
        packKey === 'bamboo' || packKey === 'ornamentalTree' || packKey === 'toriiGate';
      const container =
        root.children.length === 1 && root.children[0].children.length > 0
          ? root.children[0]
          : root;
      const childrenToProcess = isSingleObjectPack ? [root] : container.children;

      const box = new THREE.Box3();
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      const invWrapperMat = new THREE.Matrix4();
      const relMat = new THREE.Matrix4();

      for (const child of childrenToProcess) {
        const clone = child.clone(true);
        // Usuń przesunięcie katalogowe w pliku źródłowym (np. x = 200..225), zachowaj rotację i skalę eksportu
        clone.position.set(0, 0, 0);
        const wrapper = new THREE.Group();
        wrapper.add(clone);
        wrapper.updateMatrixWorld(true);

        box.setFromObject(wrapper);
        if (box.isEmpty()) continue;
        box.getCenter(center);
        box.getSize(size);
        if (size.y < 1e-4) continue;

        const normScale = 1.0 / size.y;
        invWrapperMat.copy(wrapper.matrixWorld).invert();

        const parts: CachedNatureSubMesh[] = [];
        wrapper.traverse((node) => {
          if (!(node instanceof THREE.Mesh) || !node.geometry) return;
          const bakedGeo = node.geometry.clone();
          relMat.multiplyMatrices(invWrapperMat, node.matrixWorld);
          bakedGeo.applyMatrix4(relMat);
          // Wycentruj XZ na 0, osadź dół dokładnie na y = 0 i przeskaluj do wysokości 1.0 m
          bakedGeo.translate(-center.x, -box.min.y, -center.z);
          bakedGeo.scale(normScale, normScale, normScale);
          bakedGeo.computeBoundingBox();
          bakedGeo.computeBoundingSphere();
          bakedGeo.userData.__sharedCacheAsset = true;

          const rawMat = Array.isArray(node.material) ? node.material[0] : node.material;
          const mat = rawMat
            ? markSharedMaterial(rawMat, doubleSided)
            : new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.8 });
          mat.userData.__sharedCacheAsset = true;

          parts.push({ geometry: bakedGeo, material: mat });
        });

        if (parts.length > 0) {
          variants.push({
            packKey,
            name: child.name || `${packKey}_${variants.length}`,
            parts,
            aspectXZ: Math.max(size.x, size.z) / Math.max(0.001, size.y),
          });
        }
      }

      loadedPacksRegistry.set(packKey, variants);
      return variants;
    })
    .catch((err) => {
      packPromiseCache.delete(packKey);
      throw err;
    });

  packPromiseCache.set(packKey, promise);
  return promise;
}

/**
 * Buduje zoptymalizowane grupy THREE.InstancedMesh z twardym limitem instancji,
 * współdzieląc geometrie i materiały z cache'u `natureGlbCache`.
 * Zwraca zarówno gotowe meshe do dodania do sceny, jak i tablicę `groundedInstanced`
 * do próbkowania wysokości DEM w NatureGeography3DLayer.
 */
export async function buildCachedNatureInstancedMeshes(
  placements: NatureInstancePlacement[],
  maxTotalInstances = 72
): Promise<{
  meshes: THREE.InstancedMesh[];
  grounded: TerrainGroundedInstanced[];
  usedPacks: NaturePackKey[];
}> {
  const capped = placements.slice(0, maxTotalInstances);
  const packKeys = Array.from(new Set(capped.map((p) => p.packKey)));

  const loadedEntries = await Promise.all(
    packKeys.map(async (key) => ({
      key,
      variants: await loadNatureGlbPack(key).catch(() => [] as CachedNatureVariant[]),
    }))
  );

  const packMap = new Map<NaturePackKey, CachedNatureVariant[]>();
  const usedPacks: NaturePackKey[] = [];
  for (const entry of loadedEntries) {
    if (entry.variants.length > 0) {
      packMap.set(entry.key, entry.variants);
      usedPacks.push(entry.key);
    }
  }

  // Zgrupuj rozmieszczenia po (packKey, variantIndex) — każdy wariant dostaje tylko 1-2 InstancedMesh!
  const buckets = new Map<string, { variant: CachedNatureVariant; items: NatureInstancePlacement[] }>();
  for (const p of capped) {
    const vars = packMap.get(p.packKey);
    if (!vars || vars.length === 0) continue;
    const vIdx = ((p.variantIndex % vars.length) + vars.length) % vars.length;
    const key = `${p.packKey}:${vIdx}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = { variant: vars[vIdx], items: [] };
      buckets.set(key, bucket);
    }
    bucket.items.push(p);
  }

  const meshes: THREE.InstancedMesh[] = [];
  const grounded: TerrainGroundedInstanced[] = [];
  const dummy = new THREE.Object3D();

  for (const { variant, items } of buckets.values()) {
    const count = items.length;
    if (count === 0) continue;

    for (const part of variant.parts) {
      const inst = new THREE.InstancedMesh(part.geometry, part.material, count);
      const gPlacements: GroundedPlacement[] = [];

      for (let i = 0; i < count; i++) {
        const it = items[i];
        const sy = it.heightMeters;
        const sxz = it.heightMeters * (it.widthRatio ?? 1.0);
        const by = it.y ?? 0;

        dummy.position.set(it.x, by, it.z);
        dummy.rotation.set(it.rotX ?? 0, it.rotY, it.rotZ ?? 0);
        dummy.scale.set(sxz, sy, sxz);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);

        gPlacements.push({
          lx: it.x,
          lz: it.z,
          baseY: by,
          rotY: it.rotY,
          rotX: it.rotX,
          rotZ: it.rotZ,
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

  return { meshes, grounded, usedPacks };
}

/**
 * Opcjonalne pełne zwolnienie całego współdzielonego cache'u natury z pamięci GPU.
 */
export function disposeNatureGlbCache(): void {
  for (const variants of loadedPacksRegistry.values()) {
    for (const v of variants) {
      for (const p of v.parts) {
        p.geometry.dispose();
        const stdRecord = p.material as unknown as Record<string, unknown>;
        for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']) {
          const t = stdRecord[k];
          if (t && t instanceof THREE.Texture) {
            t.dispose();
          }
        }
        p.material.dispose();
      }
    }
  }
  loadedPacksRegistry.clear();
  packPromiseCache.clear();
}
