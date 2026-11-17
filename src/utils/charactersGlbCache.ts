import * as THREE from 'three';
import { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { loadLocalGltf, polishGltfMaterials } from '../components/sceneExplorerAssets';

const CHAR_GLB_BASE = '/models/characters/Models/GLB format';

/**
 * Dokładne nazwy zweryfikowanych lokalnych plików .glb z paczki Kenney Mini Characters
 * w public/models/characters/Models/GLB format/.
 */
export const CHARACTER_GLB_FILES = {
  'female-a': `${CHAR_GLB_BASE}/character-female-a.glb`,
  'female-b': `${CHAR_GLB_BASE}/character-female-b.glb`,
  'female-c': `${CHAR_GLB_BASE}/character-female-c.glb`,
  'female-d': `${CHAR_GLB_BASE}/character-female-d.glb`,
  'female-e': `${CHAR_GLB_BASE}/character-female-e.glb`,
  'female-f': `${CHAR_GLB_BASE}/character-female-f.glb`,
  'male-a': `${CHAR_GLB_BASE}/character-male-a.glb`,
  'male-b': `${CHAR_GLB_BASE}/character-male-b.glb`,
  'male-c': `${CHAR_GLB_BASE}/character-male-c.glb`,
  'male-d': `${CHAR_GLB_BASE}/character-male-d.glb`,
  'male-e': `${CHAR_GLB_BASE}/character-male-e.glb`,
  'male-f': `${CHAR_GLB_BASE}/character-male-f.glb`,
  'male-g': `${CHAR_GLB_BASE}/character-male-g.glb`,
  worker: `${CHAR_GLB_BASE}/character-worker.glb`,
  'luggage-upright': `${CHAR_GLB_BASE}/item-luggage-upright.glb`,
  luggage: `${CHAR_GLB_BASE}/item-luggage.glb`,
} as const;

export type CharacterAssetKey = keyof typeof CHARACTER_GLB_FILES;

export const CIVILIAN_CHARACTER_KEYS: CharacterAssetKey[] = [
  'female-a',
  'male-a',
  'female-b',
  'male-b',
  'female-c',
  'male-c',
  'female-d',
  'male-d',
  'female-e',
  'male-e',
  'female-f',
  'male-f',
  'male-g',
];

/** Twardy limit jednocześnie animowanych postaci SkinnedMesh w pojedynczej scenie (ochrona 40-60 FPS) */
export const MAX_ANIMATED_CHARACTERS_PER_SCENE = 36;

export interface BakedCharacterAsset {
  key: CharacterAssetKey;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

interface RawCharacterCacheEntry {
  key: CharacterAssetKey;
  gltf: GLTF;
  rawBox: THREE.Box3;
  rawSize: THREE.Vector3;
  rawCenter: THREE.Vector3;
  primaryMaterial: THREE.Material;
}

const rawCharacterPromiseCache = new Map<CharacterAssetKey, Promise<RawCharacterCacheEntry>>();
const bakedCharacterCache = new Map<string, Promise<BakedCharacterAsset>>();

function markSharedCacheAssets(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    if (node.geometry) {
      node.geometry.userData.__sharedCacheAsset = true;
    }
    const mats = Array.isArray(node.material) ? node.material : [node.material];
    for (const mat of mats) {
      if (!mat) continue;
      mat.userData.__sharedCacheAsset = true;
      const std = mat as unknown as Record<string, unknown>;
      for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap']) {
        const tex = std[k];
        if (tex && tex instanceof THREE.Texture) {
          tex.userData.__sharedCacheAsset = true;
        }
      }
    }
  });
}

function loadRawCharacterAsset(key: CharacterAssetKey): Promise<RawCharacterCacheEntry> {
  const existing = rawCharacterPromiseCache.get(key);
  if (existing) return existing;

  const url = CHARACTER_GLB_FILES[key];
  const promise = loadLocalGltf(url)
    .then((gltf) => {
      const root = gltf.scene;
      polishGltfMaterials(root, false);
      root.updateMatrixWorld(true);

      let primaryMaterial: THREE.Material = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.58,
        metalness: 0.08,
      });

      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const m = Array.isArray(node.material) ? node.material[0] : node.material;
        if (m instanceof THREE.MeshStandardMaterial) {
          m.roughness = Math.max(0.45, m.roughness);
          m.metalness = Math.min(0.12, m.metalness);
          m.needsUpdate = true;
          primaryMaterial = m;
        }
      });

      markSharedCacheAssets(root);

      const rawBox = new THREE.Box3().setFromObject(root);
      const rawSize = new THREE.Vector3();
      const rawCenter = new THREE.Vector3();
      rawBox.getSize(rawSize);
      rawBox.getCenter(rawCenter);

      return {
        key,
        gltf,
        rawBox,
        rawSize,
        rawCenter,
        primaryMaterial,
      };
    })
    .catch((err) => {
      rawCharacterPromiseCache.delete(key);
      throw err;
    });

  rawCharacterPromiseCache.set(key, promise);
  return promise;
}

/**
 * Scala geometrię wszystkich pod-meshy postaci (body-mesh + head-mesh) do jednego lekkiego BufferGeometry
 * bez skinIndex/skinWeight, dzięki czemu InstancedMesh renderuje tłum w 1 draw call bez przeliczania kości!
 */
function mergeNormalizedStaticGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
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
 * Zwraca zwypieczoną, statyczną geometrię postaci (1 BufferGeometry + 1 materiał) gotową pod THREE.InstancedMesh:
 * - wyrównana przez Box3 do dokładnej wysokości `heightMeters` (domyślnie 1.75 m),
 * - stopy osadzone dokładnie na powierzchni (y = 0 dla 'yUp' lub z = 0 dla 'zUp'),
 * - kierunek patrzenia: +Z (dla 'yUp' — Landmarks/Railways/SceneExplorer) lub +X (dla 'zUp' — StreetTraffic3D).
 */
export function loadBakedCharacterAsset(
  key: CharacterAssetKey,
  heightMeters = 1.75,
  orientation: 'yUp' | 'zUp' = 'yUp'
): Promise<BakedCharacterAsset> {
  const cacheId = `${key}|${heightMeters.toFixed(2)}|${orientation}`;
  const existing = bakedCharacterCache.get(cacheId);
  if (existing) return existing;

  const promise = loadRawCharacterAsset(key)
    .then((entry) => {
      const { gltf, rawBox, rawSize, rawCenter, primaryMaterial } = entry;
      const scale = heightMeters / Math.max(0.05, rawSize.y);
      const partGeos: THREE.BufferGeometry[] = [];

      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.geometry) return;
        const g = node.geometry.clone();
        g.deleteAttribute('skinIndex');
        g.deleteAttribute('skinWeight');
        g.applyMatrix4(node.matrixWorld);
        g.translate(-rawCenter.x, -rawBox.min.y, -rawCenter.z);
        g.scale(scale, scale, scale);

        if (orientation === 'zUp') {
          // Przejście z (+Y góra, +Z przód) -> (+Z góra, +X przód) dla StreetTraffic3D (yaw wokół osi +Z)
          g.rotateX(Math.PI / 2);
          g.rotateZ(Math.PI / 2);
        }
        partGeos.push(g);
      });

      const merged = mergeNormalizedStaticGeometries(partGeos);
      for (const g of partGeos) g.dispose();

      return {
        key,
        geometry: merged,
        material: primaryMaterial,
      };
    })
    .catch((err) => {
      bakedCharacterCache.delete(cacheId);
      throw err;
    });

  bakedCharacterCache.set(cacheId, promise);
  return promise;
}

export interface AnimatedCharacterSpawn {
  wrapper: THREE.Group;
  model: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  disposeAnimation: () => void;
}

/**
 * Klonuje zcache'owany model .glb postaci (SkinnedMesh) przez SkeletonUtils.clone(),
 * normalizuje przez Box3 do zadanej wysokości (stopy dokładnie na y = 0, przód w +Z)
 * i uruchamia wybraną animację szkieletową ('walk' lub 'idle').
 */
export async function spawnAnimatedCharacterInstance(
  key: CharacterAssetKey,
  options?: {
    heightMeters?: number;
    clipPreference?: 'walk' | 'idle' | 'sprint';
    timeScale?: number;
    phaseOffset?: number;
    castShadow?: boolean;
  }
): Promise<AnimatedCharacterSpawn> {
  const entry = await loadRawCharacterAsset(key);
  const heightMeters = options?.heightMeters ?? 1.75;
  const clipPref = options?.clipPreference ?? 'walk';
  const timeScale = options?.timeScale ?? 0.92;
  const phaseOffset = options?.phaseOffset ?? 0;

  const cloned = SkeletonUtils.clone(entry.gltf.scene);
  cloned.updateMatrixWorld(true);

  const scale = heightMeters / Math.max(0.05, entry.rawSize.y);
  cloned.scale.setScalar(scale);
  cloned.position.set(
    -entry.rawCenter.x * scale,
    -entry.rawBox.min.y * scale,
    -entry.rawCenter.z * scale
  );

  cloned.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.frustumCulled = false;
      if (options?.castShadow) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    }
  });

  const wrapper = new THREE.Group();
  wrapper.name = `char-${key}`;
  wrapper.add(cloned);

  const mixer = new THREE.AnimationMixer(cloned);
  const clips = entry.gltf.animations;
  if (clips.length > 0) {
    const preferred =
      clips.find((c) => c.name.toLowerCase() === clipPref) ||
      clips.find((c) => c.name.toLowerCase().includes(clipPref)) ||
      clips.find((c) => c.name.toLowerCase().includes('idle')) ||
      clips[0];
    const action = mixer.clipAction(preferred);
    action.setEffectiveTimeScale(timeScale);
    action.play();
    if (phaseOffset > 0 && preferred.duration > 0) {
      mixer.setTime(phaseOffset % preferred.duration);
    }
  }

  return {
    wrapper,
    model: cloned,
    mixer,
    disposeAnimation: () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(cloned);
    },
  };
}
