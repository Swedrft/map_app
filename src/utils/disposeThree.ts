import * as THREE from 'three';

/**
 * Zwalnia rekurencyjnie wszystkie geometrie, materiały oraz tekstury powiązane z drzewem sceny Three.js,
 * opcjonalnie pomijając geometrie współdzielone globalnie (skipGeometries lub userData.__sharedCacheAsset).
 * Dla InstancedMesh zwalnia także bufory macierzy/kolorów instancji na GPU.
 */
export function disposeThreeObjectTree(
  root: THREE.Object3D,
  skipGeometries?: Set<THREE.BufferGeometry>
): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.InstancedMesh) {
      obj.dispose();
    }

    const anyObj = obj as unknown as {
      geometry?: THREE.BufferGeometry;
      material?: THREE.Material | THREE.Material[];
    };

    if (
      anyObj.geometry &&
      !skipGeometries?.has(anyObj.geometry) &&
      !anyObj.geometry.userData?.__sharedCacheAsset
    ) {
      anyObj.geometry.dispose();
    }

    if (anyObj.material) {
      const mats = Array.isArray(anyObj.material) ? anyObj.material : [anyObj.material];
      for (const mat of mats) {
        if (!mat || mat.userData?.__sharedCacheAsset) continue;
        const stdMat = mat as unknown as Record<string, unknown>;
        for (const propKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap']) {
          const tex = stdMat[propKey];
          if (tex && tex instanceof THREE.Texture && !tex.userData?.__sharedCacheAsset) {
            tex.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}
