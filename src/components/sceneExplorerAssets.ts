import * as THREE from 'three';
import { GLTFLoader, GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const sharedDracoLoader = new DRACOLoader();
sharedDracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');

const sharedGltfLoader = new GLTFLoader();
sharedGltfLoader.setDRACOLoader(sharedDracoLoader);

/**
 * Ładuje lokalny plik .glb lub .gltf z folderu public/ (z bezpiecznym kodowaniem spacji w ścieżkach).
 */
export function loadLocalGltf(publicPath: string): Promise<GLTF> {
  return new Promise((resolve, reject) => {
    sharedGltfLoader.load(
      encodeURI(publicPath),
      (gltf) => resolve(gltf),
      undefined,
      (err) => reject(err)
    );
  });
}

/**
 * Delikatnie dostraja materiały załadowanego modelu glTF/GLB pod oświetlenie sceny bez envMapy,
 * aby powierzchnie nie wyglądały na zbyt ciemne ani plastikowe.
 */
export function polishGltfMaterials(root: THREE.Object3D, doubleSided = false): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const mat of mats) {
      if (!mat) continue;
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (!mat.envMap && mat.metalness > 0.35) {
          mat.metalness = 0.28;
        }
        mat.roughness = Math.max(0.32, mat.roughness);
        if (doubleSided) {
          mat.side = THREE.DoubleSide;
        }
        mat.needsUpdate = true;
      }
    }
  });
}

/**
 * Wyodrębnia pojedyncze, niezależne warianty (np. NormalTree_1..5, Rock_1..5) z wieloobiektowej paczki .glb,
 * zachowując rotację i skalę eksportu każdego dziecka, a jednocześnie centrując każdy wariant w XZ
 * i osadzając jego najniższy punkt dokładnie na y = 0.
 */
export function extractNormalizedVariants(sceneRoot: THREE.Object3D, doubleSided = false): THREE.Group[] {
  const variants: THREE.Group[] = [];
  const container =
    sceneRoot.children.length === 1 && sceneRoot.children[0].children.length > 0
      ? sceneRoot.children[0]
      : sceneRoot;

  const box = new THREE.Box3();
  const center = new THREE.Vector3();
  const size = new THREE.Vector3();

  for (const child of container.children) {
    const clone = child.clone(true);
    // Zerujemy przesunięcie z pliku źródłowego (często obiekty leżą w szeregu x=200..225),
    // zachowując rotację i skalę eksportu FBX->GLB.
    clone.position.set(0, 0, 0);
    clone.updateMatrixWorld(true);

    const wrapper = new THREE.Group();
    wrapper.name = child.name || 'variant';
    wrapper.add(clone);
    wrapper.updateMatrixWorld(true);

    box.setFromObject(wrapper);
    if (box.isEmpty()) continue;

    box.getCenter(center);
    box.getSize(size);
    if (size.y < 1e-4 && size.x < 1e-4 && size.z < 1e-4) continue;

    clone.position.x -= center.x;
    clone.position.z -= center.z;
    clone.position.y -= box.min.y;
    wrapper.updateMatrixWorld(true);

    polishGltfMaterials(wrapper, doubleSided);
    variants.push(wrapper);
  }

  return variants;
}

/**
 * Klonuje wariant (lub dowolny statyczny obiekt 3D), skaluje go dokładnie wg Box3 do docelowego wymiaru
 * (wysokość Y, długość Z lub maksymalny wymiar) i osadza podstawę na y = groundY.
 */
export function createNormalizedStaticInstance(
  source: THREE.Object3D,
  targetMeters: number,
  axis: 'height' | 'lengthZ' | 'max' = 'height',
  groundY = 0
): THREE.Group {
  const clone = source.clone(true);
  clone.position.set(0, 0, 0);
  clone.updateMatrixWorld(true);

  const wrapper = new THREE.Group();
  wrapper.add(clone);
  wrapper.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(wrapper);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const refDim =
    axis === 'height'
      ? Math.max(0.001, size.y)
      : axis === 'lengthZ'
        ? Math.max(0.001, size.z)
        : Math.max(0.001, Math.max(size.x, size.y, size.z));
  const scale = targetMeters / refDim;

  clone.scale.multiplyScalar(scale);
  clone.position.set(-center.x * scale, -box.min.y * scale + groundY, -center.z * scale);
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

/**
 * Normalizuje załadowany model animowany (SkinnedMesh / glTF) do zadanej wysokości w metrach
 * i osadza jego kopyta/łapy dokładnie na y = groundY.
 * Gdy useSkeletonClone = true, klonuje model za pomocą SkeletonUtils.clone (niezależne kości i AnimationMixer).
 */
export function createNormalizedSkinnedInstance(
  source: THREE.Object3D,
  targetHeightMeters: number,
  useSkeletonClone = false,
  groundY = 0
): { wrapper: THREE.Group; model: THREE.Object3D } {
  const model = useSkeletonClone ? SkeletonUtils.clone(source) : source;
  model.position.set(0, 0, 0);
  model.rotation.set(0, 0, 0);
  model.scale.set(1, 1, 1);
  model.updateMatrixWorld(true);

  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = targetHeightMeters / Math.max(0.01, size.y);
  model.scale.setScalar(scale);
  model.position.set(-center.x * scale, -box.min.y * scale + groundY, -center.z * scale);
  polishGltfMaterials(model, false);

  const wrapper = new THREE.Group();
  wrapper.add(model);
  wrapper.updateMatrixWorld(true);
  return { wrapper, model };
}

/**
 * Wydobywa pojedynczą znormalizowaną geometrię (wyśrodkowaną w XZ, z podstawą na y=0 i przeskalowaną
 * do docelowej wysokości w metrach) oraz materiał z jednomeshowego pliku .glb — idealne pod InstancedMesh.
 */
export function extractInstancedMeshAsset(
  sceneRoot: THREE.Object3D,
  targetHeightMeters: number
): { geometry: THREE.BufferGeometry; material: THREE.Material | THREE.Material[]; size: THREE.Vector3 } | null {
  sceneRoot.updateMatrixWorld(true);
  let targetMesh: THREE.Mesh | null = null;
  sceneRoot.traverse((obj) => {
    if (!targetMesh && obj instanceof THREE.Mesh && obj.geometry) {
      targetMesh = obj;
    }
  });
  if (!targetMesh) return null;

  const mesh = targetMesh as THREE.Mesh;
  const geom = mesh.geometry.clone();
  geom.applyMatrix4(mesh.matrixWorld);
  geom.computeBoundingBox();

  const box = geom.boundingBox;
  if (!box) {
    geom.dispose();
    return null;
  }

  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = targetHeightMeters / Math.max(0.01, size.y);
  geom.translate(-center.x, -box.min.y, -center.z);
  geom.scale(scale, scale, scale);
  geom.computeBoundingBox();
  geom.computeBoundingSphere();

  const scaledSize = size.multiplyScalar(scale);

  const cloneMat = (m: THREE.Material): THREE.Material => {
    const cm = m.clone();
    if (cm instanceof THREE.MeshStandardMaterial) {
      if (!cm.envMap && cm.metalness > 0.35) cm.metalness = 0.25;
      cm.roughness = Math.max(0.35, cm.roughness);
    }
    return cm;
  };
  const material = Array.isArray(mesh.material)
    ? mesh.material.map(cloneMat)
    : cloneMat(mesh.material);

  return { geometry: geom, material, size: scaledSize };
}

export interface SkyDomeOptions {
  zenithColor: number;
  midSkyColor: number;
  horizonColor: number;
  groundColor: number;
  sunDirection: THREE.Vector3;
  sunColor: number;
  sunIntensity?: number;
  radius?: number;
  horizonSharpness?: number;
  addHighClouds?: boolean;
}

/**
 * Tworzy pełną kopułę nieba (SkyDome) w GLSL z płynnym gradientem atmosferycznym, wyraźną linią horyzontu,
 * miękką aureolą słońca i opcjonalną warstwą delikatnych chmur wysokościowych (dla kokpitu).
 */
export function createSkyDome(opts: SkyDomeOptions): {
  mesh: THREE.Mesh;
  uniforms: { uTime: { value: number } };
} {
  const uniforms = {
    uZenith: { value: new THREE.Color(opts.zenithColor) },
    uMidSky: { value: new THREE.Color(opts.midSkyColor) },
    uHorizon: { value: new THREE.Color(opts.horizonColor) },
    uGround: { value: new THREE.Color(opts.groundColor) },
    uSunDir: { value: opts.sunDirection.clone().normalize() },
    uSunColor: { value: new THREE.Color(opts.sunColor) },
    uSunIntensity: { value: opts.sunIntensity ?? 1.0 },
    uHorizonSharpness: { value: opts.horizonSharpness ?? 3.8 },
    uHasClouds: { value: opts.addHighClouds ? 1.0 : 0.0 },
    uTime: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMidSky;
      uniform vec3 uHorizon;
      uniform vec3 uGround;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uSunIntensity;
      uniform float uHorizonSharpness;
      uniform float uHasClouds;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise2d(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise2d(p);
          p *= 2.05;
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = dir.y;

        vec3 skyCol;
        if (h >= 0.0) {
          float t1 = smoothstep(0.0, 0.24, h);
          float t2 = smoothstep(0.18, 0.85, h);
          skyCol = mix(uHorizon, uMidSky, t1);
          skyCol = mix(skyCol, uZenith, t2);
        } else {
          float g = smoothstep(0.0, -0.25, h);
          skyCol = mix(uHorizon, uGround, g);
        }

        // Miękka poświata linii horyzontu
        float horizonGlow = exp(-abs(h) * uHorizonSharpness) * 0.35;
        skyCol += uHorizon * horizonGlow;

        // Słońce + miękkie rozpraszanie Mie
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        float sunGlow = pow(sunDot, 10.0) * 0.42 * uSunIntensity;
        float sunCore = smoothstep(0.9965, 0.9994, sunDot) * 1.45 * uSunIntensity;
        skyCol += uSunColor * (sunGlow + sunCore);

        // Opcjonalne delikatne pasma chmur pierzastych i mgły horyzontu (kokpit)
        if (uHasClouds > 0.5 && h > -0.02 && h < 0.42) {
          vec2 uv = dir.xz / (abs(h) + 0.16);
          float c = fbm(uv * 1.45 + vec2(uTime * 0.012, -uTime * 0.028));
          float mask = smoothstep(0.46, 0.78, c) * smoothstep(0.42, 0.06, h) * smoothstep(-0.02, 0.03, h);
          vec3 cloudCol = mix(uHorizon * 1.15, vec3(0.96, 0.98, 1.0), 0.55);
          skyCol = mix(skyCol, cloudCol, mask * 0.42);
        }

        gl_FragColor = vec4(skyCol, 1.0);
      }
    `,
  });

  const geo = new THREE.SphereGeometry(opts.radius ?? 760, 36, 22);
  const mesh = new THREE.Mesh(geo, mat);
  return { mesh, uniforms };
}

export interface AnimatedWaterOptions {
  geometry: THREE.BufferGeometry;
  deepColor: number;
  shallowColor: number;
  skyReflectColor: number;
  sunDirection: THREE.Vector3;
  sunColor: number;
  waveScale?: number;
  waveSpeed?: number;
  fogColor: number;
  fogDensity: number;
}

/**
 * Tworzy lekką, w 100% napędzaną przez GPU taflę wody (ShaderMaterial) z delikatnym falowaniem,
 * odbiciem nieba (Fresnel), błyskiem słońca i dopasowaną wykładniczą mgłą sceny.
 */
export function createAnimatedWaterMesh(opts: AnimatedWaterOptions): {
  mesh: THREE.Mesh;
  uniforms: { uTime: { value: number } };
} {
  const uniforms = {
    uTime: { value: 0.0 },
    uDeepColor: { value: new THREE.Color(opts.deepColor) },
    uShallowColor: { value: new THREE.Color(opts.shallowColor) },
    uSkyReflect: { value: new THREE.Color(opts.skyReflectColor) },
    uSunDir: { value: opts.sunDirection.clone().normalize() },
    uSunColor: { value: new THREE.Color(opts.sunColor) },
    uWaveScale: { value: opts.waveScale ?? 0.16 },
    uWaveSpeed: { value: opts.waveSpeed ?? 1.1 },
    uFogColor: { value: new THREE.Color(opts.fogColor) },
    uFogDensity: { value: opts.fogDensity },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyReflect;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uWaveScale;
      uniform float uWaveSpeed;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz * uWaveScale;
        float t = uTime * uWaveSpeed;

        // Suma łagodnych fal kierunkowych (normalna analityczna na GPU)
        float w1 = sin(p.x * 1.2 + p.y * 0.7 + t * 1.4);
        float w2 = cos(p.x * 0.85 - p.y * 1.45 + t * 1.1);
        float w3 = sin((p.x + p.y) * 2.1 - t * 1.85) * 0.45;
        float w4 = cos((p.x * 2.4 - p.y * 1.9) + t * 1.55) * 0.3;

        float dx = (w1 * 0.055 + w3 * 0.045 + w4 * 0.035);
        float dz = (w2 * 0.055 - w3 * 0.04 + w4 * 0.03);
        vec3 N = normalize(vec3(dx, 1.0, dz));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
        float rippleMix = clamp(0.5 + (w1 + w2) * 0.22, 0.0, 1.0);
        vec3 baseWater = mix(uDeepColor, uShallowColor, rippleMix * 0.45);
        vec3 col = mix(baseWater, uSkyReflect, clamp(0.18 + fresnel * 0.72, 0.0, 0.88));

        // Błysk słońca na grzbietach fal
        float specBroad = pow(max(dot(N, H), 0.0), 42.0) * 0.35;
        float specSharp = pow(max(dot(N, H), 0.0), 220.0) * 1.35;
        col += uSunColor * (specBroad + specSharp);

        // Wykładnicza mgła dystansowa spójna z THREE.FogExp2
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(opts.geometry, mat);
  return { mesh, uniforms };
}
