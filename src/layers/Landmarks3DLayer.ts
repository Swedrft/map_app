import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import { CharacterAssetKey, loadBakedCharacterAsset } from '../utils/charactersGlbCache';
import {
  LANDMARKS_DATA,
  LandmarkData,
  getLandmarkModelStatus,
} from '../config/landmarksData';
import {
  updateUnifiedMarkerClustering,
  getLandmarkLodSpec,
  LodClusterableEntry,
} from '../utils/lodClustering';

export const LANDMARKS_3D_LAYER_ID = 'terravision-landmarks-3d-layer';

interface PedestrianWalkway {
  points: [number, number, number][]; // [x, y, z] w metrach lokalnych wokół znacznika (oś +Y to góra)
  lengths: number[];
  totalLength: number;
}

interface LandmarkPedestrian {
  walkwayIndex: number;
  distance: number;
  speed: number;
  direction: 1 | -1;
  lateralOffset: number;
  phase: number;
  variantIndex: number;
  heightScale: number;
}

type GlbLoadState = 'idle' | 'loading' | 'loaded' | 'failed';

interface LandmarkSceneEntry {
  data: LandmarkData;
  group: THREE.Group;
  pinGroup: THREE.Group;
  glbRoot: THREE.Group;
  pulsingOrb: THREE.Mesh;
  pulsingAura: THREE.Mesh;
  gyroRing1: THREE.Mesh;
  gyroRing2: THREE.Mesh;
  groundRadarRing: THREE.Mesh;
  pedestrianGroup: THREE.Group;
  pedestrianMeshes: THREE.InstancedMesh[];
  pedestrianGlbState: 'idle' | 'loading' | 'loaded';
  walkways: PedestrianWalkway[];
  pedestrians: LandmarkPedestrian[];
  mercatorOrigin: mapboxgl.MercatorCoordinate;
  meterScale: number;
  cachedTerrainElev: number;
  hasCachedTerrain: boolean;
  lastTerrainQueryMs: number;
  glbLoadState: GlbLoadState;
  hasGlbLoaded: boolean;
}

const VISITORS_PER_LANDMARK = 36;
const LANDMARK_PED_VARIANTS: CharacterAssetKey[] = [
  'female-c',
  'male-b',
  'female-d',
  'male-e',
];
const MAX_VISITORS_PER_VARIANT = Math.ceil(VISITORS_PER_LANDMARK / LANDMARK_PED_VARIANTS.length) + 2;
const GLB_LOAD_TIMEOUT_MS = 12000;

function buildCircularWalkway(radius: number, y = 0.0, segments = 24): PedestrianWalkway {
  const points: [number, number, number][] = [];
  const lengths: number[] = [];
  let totalLength = 0;

  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    points.push([Math.cos(a) * radius, y, Math.sin(a) * radius]);
    if (i > 0) {
      const dx = points[i][0] - points[i - 1][0];
      const dz = points[i][2] - points[i - 1][2];
      const len = Math.hypot(dx, dz);
      lengths.push(len);
      totalLength += len;
    }
  }

  return { points, lengths, totalLength };
}

/**
 * Buduje dyskretny, nisko-profilowy pierścień lokalizacyjny na gruncie (bez wielkiego słupa laserowego
 * i wielkiego żółtego dysku, które zasłaniałyby rzeczywiste budynki 3D i rzeźbę terenu).
 */
function buildHolographicPin3D(landmark: LandmarkData): {
  group: THREE.Group;
  pinGroup: THREE.Group;
  pulsingOrb: THREE.Mesh;
  pulsingAura: THREE.Mesh;
  gyroRing1: THREE.Mesh;
  gyroRing2: THREE.Mesh;
  groundRadarRing: THREE.Mesh;
  pedestrianGroup: THREE.Group;
  walkways: PedestrianWalkway[];
  pedestrians: LandmarkPedestrian[];
} {
  const group = new THREE.Group();
  const pinGroup = new THREE.Group();
  group.add(pinGroup);

  const goldColor = new THREE.Color('#ffb829');
  const accentColor = new THREE.Color(landmark.accentColor || '#ffb829');

  // Subtelny, kompaktowy pierścień kotwiczący (promień 5.2 m — widoczny tylko ze średniej wysokości dla obiektów bez .glb)
  const innerRingGeo = new THREE.RingGeometry(3.4, 4.1, 48);
  innerRingGeo.rotateX(-Math.PI / 2);
  const innerRing = new THREE.Mesh(
    innerRingGeo,
    new THREE.MeshBasicMaterial({
      color: goldColor,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  innerRing.position.y = 0.45;
  pinGroup.add(innerRing);

  const outerRingGeo = new THREE.RingGeometry(5.8, 6.4, 48);
  outerRingGeo.rotateX(-Math.PI / 2);
  const groundRadarRing = new THREE.Mesh(
    outerRingGeo,
    new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  groundRadarRing.position.y = 0.45;
  pinGroup.add(groundRadarRing);

  // Dyskretny punkcik świetlny (brak wysokiego 58-metrowego słupa ani wirujących pierścieni zasłaniających obiekty)
  const pulsingOrb = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 16, 16),
    new THREE.MeshBasicMaterial({ color: 0xffd700 })
  );
  pulsingOrb.position.y = 2.2;
  pinGroup.add(pulsingOrb);

  const pulsingAura = new THREE.Mesh(
    new THREE.SphereGeometry(2.0, 16, 16),
    new THREE.MeshBasicMaterial({
      color: goldColor,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    })
  );
  pulsingAura.position.y = 2.2;
  pinGroup.add(pulsingAura);

  // Puste uchwyty dla kompatybilności struktury sceny (zero natrętnych pierścieni żyroskopowych)
  const gyroRing1 = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));
  const gyroRing2 = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ visible: false }));

  // 4. Kontener na spacerowiczów 3D z lokalnych modeli Kenney Mini Characters .glb (leniwe InstancedMesh przy zoom >= 16)
  const pedestrianGroup = new THREE.Group();
  pedestrianGroup.visible = false;
  group.add(pedestrianGroup);

  const walkways: PedestrianWalkway[] = [
    buildCircularWalkway(13.5, 0.0, 24),
    buildCircularWalkway(20.0, 0.0, 28),
    buildCircularWalkway(28.5, 0.0, 32),
  ];

  const pedestrians: LandmarkPedestrian[] = [];
  for (let i = 0; i < VISITORS_PER_LANDMARK; i++) {
    const wIdx = i % walkways.length;
    const w = walkways[wIdx];
    pedestrians.push({
      walkwayIndex: wIdx,
      distance: (i * 15.7) % Math.max(1, w.totalLength),
      speed: 1.35 + ((i * 7) % 10) * 0.1,
      direction: i % 2 === 0 ? 1 : -1,
      lateralOffset: ((i % 5) - 2) * 0.55,
      phase: i * 0.85,
      variantIndex: i % LANDMARK_PED_VARIANTS.length,
      heightScale: 0.94 + (i % 5) * 0.03,
    });
  }

  return {
    group,
    pinGroup,
    pulsingOrb,
    pulsingAura,
    gyroRing1,
    gyroRing2,
    groundRadarRing,
    pedestrianGroup,
    walkways,
    pedestrians,
  };
}

export class Landmarks3DLayerManager implements mapboxgl.CustomLayerInterface {
  public id = LANDMARKS_3D_LAYER_ID;
  public type: 'custom' = 'custom';
  public renderingMode: '3d' = '3d';

  private map: mapboxgl.Map;
  private renderer: THREE.WebGLRenderer | null = null;
  private camera: THREE.Camera;
  private gltfLoader: GLTFLoader;
  private dracoLoader: DRACOLoader;
  private entries: LandmarkSceneEntry[] = [];
  private htmlMarkers: {
    marker: mapboxgl.Marker;
    landmark: LandmarkData;
    el: HTMLElement;
    priority: number;
    minZoom: number;
  }[] = [];
  private onLandmarkSelect: (landmark: LandmarkData) => void;
  private isVisible = true;
  private pedestriansVisible = true;
  private orbitingLandmarkId: string | null = null;
  private activeLandmarkId: string | null = null;
  private lastTickTime = performance.now();
  private dummyPed = new THREE.Object3D();
  private isDestroyed = false;
  private scratchBaseProj = new THREE.Matrix4();
  private scratchModelMat = new THREE.Matrix4();
  private scratchRotXMat = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  private scratchScaleVec = new THREE.Vector3();
  private onMapClickHandler: ((e: mapboxgl.MapMouseEvent) => void) | null = null;
  private onMoveHorizonHandler: (() => void) | null = null;
  private onZoomHorizonHandler: (() => void) | null = null;
  private onDragStartHandler: (() => void) | null = null;

  constructor(map: mapboxgl.Map, onLandmarkSelect: (landmark: LandmarkData) => void) {
    this.map = map;
    this.onLandmarkSelect = onLandmarkSelect;
    this.camera = new THREE.Camera();

    // Standardowy GLTFLoader z DRACOLoader dla zewnętrznych, zoptymalizowanych modeli .glb
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
  }

  public init(): void {
    this.entries = LANDMARKS_DATA.map((landmark) => {
      const built = buildHolographicPin3D(landmark);

      const glbRoot = new THREE.Group();
      if (!landmark.glbIsPreOriented && typeof landmark.glbHeadingDeg === 'number') {
        glbRoot.rotation.y = ((180 - landmark.glbHeadingDeg) * Math.PI) / 180;
      }
      built.group.add(glbRoot);

      // Zbalansowane oświetlenie architektoniczne (niebo + ziemia + główne światło słoneczne + kontura)
      const hemi = new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.9);
      built.group.add(hemi);

      const ambient = new THREE.AmbientLight(0xffffff, 1.15);
      built.group.add(ambient);

      const dirLight1 = new THREE.DirectionalLight(0xfff7ed, 2.6);
      dirLight1.position.set(160, 320, 180);
      built.group.add(dirLight1);

      const dirLight2 = new THREE.DirectionalLight(0x93c5fd, 1.25);
      dirLight2.position.set(-160, 180, -160);
      built.group.add(dirLight2);

      const mercatorOrigin = mapboxgl.MercatorCoordinate.fromLngLat(
        [landmark.lng, landmark.lat],
        0
      );

      const entry: LandmarkSceneEntry = {
        data: landmark,
        group: built.group,
        pinGroup: built.pinGroup,
        glbRoot,
        pulsingOrb: built.pulsingOrb,
        pulsingAura: built.pulsingAura,
        gyroRing1: built.gyroRing1,
        gyroRing2: built.gyroRing2,
        groundRadarRing: built.groundRadarRing,
        pedestrianGroup: built.pedestrianGroup,
        pedestrianMeshes: [],
        pedestrianGlbState: 'idle',
        walkways: built.walkways,
        pedestrians: built.pedestrians,
        mercatorOrigin,
        meterScale: mercatorOrigin.meterInMercatorCoordinateUnits(),
        cachedTerrainElev: landmark.fallbackElevationMeters ?? 0,
        hasCachedTerrain: false,
        lastTerrainQueryMs: 0,
        glbLoadState: 'idle',
        hasGlbLoaded: false,
      };

      return entry;
    });

    this.createGlassmorphismCapsuleMarkers();

    if (!this.map.getLayer(LANDMARKS_3D_LAYER_ID)) {
      this.map.addLayer(this);
    }

    this.onMapClickHandler = (e) => {
      if (!this.isVisible) return;
      if ((e.originalEvent as any)?.__terravisionClickHandled) return;
      const clickZoom = this.map.getZoom();
      const thresholdDeg = clickZoom > 14 ? 0.008 : clickZoom > 8 ? 0.08 : 0.65;

      for (const entry of this.entries) {
        const dist = Math.hypot(
          e.lngLat.lng - entry.data.lng,
          e.lngLat.lat - entry.data.lat
        );
        if (dist < thresholdDeg) {
          this.focusAndOrbitLandmark(entry.data);
          break;
        }
      }
    };
    this.onMoveHorizonHandler = () => {
      this.updateCapsuleHorizonVisibility();
    };
    this.onZoomHorizonHandler = () => {
      this.updateCapsuleHorizonVisibility();
    };
    this.onDragStartHandler = () => {
      this.stopOrbit();
    };

    this.map.on('click', this.onMapClickHandler);
    this.map.on('move', this.onMoveHorizonHandler);
    this.map.on('zoom', this.onZoomHorizonHandler);
    this.map.on('dragstart', this.onDragStartHandler);

    this.updateCapsuleHorizonVisibility();
  }

  private loadGlbWithTimeout(url: string, timeoutMs: number): Promise<any> {
    return new Promise((resolve, reject) => {
      let settled = false;
      const timerId = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(new Error(`GLB load timeout (${timeoutMs} ms): ${url}`));
      }, timeoutMs);

      this.gltfLoader.load(
        encodeURI(url),
        (gltf) => {
          if (settled) {
            disposeThreeObjectTree(gltf.scene);
            return;
          }
          settled = true;
          window.clearTimeout(timerId);
          resolve(gltf);
        },
        undefined,
        (err) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timerId);
          reject(err);
        }
      );
    });
  }

  /**
   * Pobiera zewnętrzny model (lub pakiet części, np. Luwr + Piramida) na żądanie przy zbliżeniu lub wyborze.
   * Zapewnia bezpieczny timeout, pełną obsługę onError oraz zwalnianie zasobów przy odmontowaniu warstwy,
   * zachowując dokładną skalę metryczną 1:1 i kotwicę terenową.
   */
  private ensureGlbRequested(entry: LandmarkSceneEntry): void {
    const primaryUrl = entry.data.glbUrl;
    if (!primaryUrl || entry.glbLoadState !== 'idle' || this.isDestroyed) return;

    entry.glbLoadState = 'loading';
    const urls = [primaryUrl, ...(entry.data.extraGlbUrls ?? [])];

    Promise.all(urls.map((url) => this.loadGlbWithTimeout(url, GLB_LOAD_TIMEOUT_MS)))
      .then((gltfs) => {
        if (this.isDestroyed) {
          for (const gltf of gltfs) {
            disposeThreeObjectTree(gltf.scene);
          }
          return;
        }
        for (const gltf of gltfs) {
          const model = gltf.scene;
          this.stripFlatMapBaseplates(model);
          this.polishLoadedGlbMaterials(model);
          if (typeof entry.data.glbTargetHeightMeters === 'number' && entry.data.glbTargetHeightMeters > 0) {
            model.position.set(0, 0, 0);
            model.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(model);
            const sz = new THREE.Vector3();
            const ctr = new THREE.Vector3();
            box.getSize(sz);
            box.getCenter(ctr);
            const sc = entry.data.glbTargetHeightMeters / Math.max(0.001, sz.y);
            model.scale.multiplyScalar(sc);
            model.position.set(-ctr.x * sc, -box.min.y * sc, -ctr.z * sc);
          }
          entry.glbRoot.add(model);
        }
        entry.glbLoadState = 'loaded';
        entry.hasGlbLoaded = true;
        entry.pinGroup.visible = false;
        this.map.triggerRepaint();
      })
      .catch((err) => {
        if (this.isDestroyed) return;
        console.warn(`[Landmarks3D] GLB fallback to Holographic Pin for ${entry.data.id}:`, err);
        entry.glbLoadState = 'failed';
        entry.hasGlbLoaded = false;
        entry.pinGroup.visible = true;
        this.map.triggerRepaint();
      });
  }

  /**
   * Usuwa płaskie podstawki zrzutów mapy Google Earth / SketchUp (np. 4-wierzchołkowy quad „Google Earth Snapshot”
   * w Notre+Dame+de+Paris.glb) przed wyliczeniem Box3, pozostawiając nienaruszoną bryłę samej budowli.
   */
  private stripFlatMapBaseplates(root: THREE.Object3D): void {
    root.updateMatrixWorld(true);
    const toRemove: THREE.Mesh[] = [];
    const meshBox = new THREE.Box3();
    const meshSize = new THREE.Vector3();

    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const hasSnapshotMat = mats.some((m) =>
        /google\s*earth|snapshot|terrain\s*plane|map\s*base/i.test(m?.name || '')
      );
      if (!hasSnapshotMat) return;

      meshBox.setFromObject(obj);
      meshBox.getSize(meshSize);
      const isFlatPlane = meshSize.y < 0.5 && (meshSize.x > 10 || meshSize.z > 10);
      if (isFlatPlane) {
        toRemove.push(obj);
      }
    });

    for (const mesh of toRemove) {
      mesh.parent?.remove(mesh);
      mesh.geometry.dispose();
    }
  }

  private polishLoadedGlbMaterials(root: THREE.Object3D): void {
    root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (mat instanceof THREE.MeshStandardMaterial) {
          // Bez mapy środowiskowej wysoka metaliczność (np. żeliwo Wieży Eiffla 0.7) tłumi światło rozproszone
          if (!mat.envMap && mat.metalness > 0.38) {
            mat.metalness = 0.35;
          }
          mat.roughness = Math.max(0.24, mat.roughness);
          mat.needsUpdate = true;
        }
      }
    });
  }

  /**
   * ZADANIE 2: Wszystkie pływające etykiety tekstowe nazw zabytków na globie zamknięte
   * w spójnych, ciemnych kapsułkach UI z efektem backdrop-blur, rounded-full i półprzezroczystą ramką.
   */
  private createGlassmorphismCapsuleMarkers(): void {
    this.htmlMarkers.forEach((m) => m.marker.remove());
    this.htmlMarkers = [];

    for (const landmark of LANDMARKS_DATA) {
      const el = document.createElement('div');
      el.className = 'landmark-marker-badge group';
      el.setAttribute('data-landmark-id', landmark.id);

      const dotColor =
        landmark.category === 'Cud Świata'
          ? '#ffb829'
          : landmark.category === 'Zamek / Pałac'
            ? '#f59e0b'
            : landmark.category === 'Muzeum'
              ? '#a855f7'
              : landmark.category === 'Park Narodowy / Natura'
                ? '#10b981'
                : landmark.category === 'Ogród Świata'
                  ? '#f472b6'
                  : landmark.category === 'Formacja / Wyspa'
                    ? '#22d3ee'
                    : '#fbbf24';

      el.innerHTML = `
        <div class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#070b15]/95 hover:bg-[#0d1428] border border-white/25 hover:border-[#ffb829]/90 shadow-[0_6px_18px_rgba(0,0,0,0.85)] transition-colors duration-150 cursor-pointer">
          <span class="relative flex h-2.5 w-2.5 shrink-0">
            <span class="animate-ping absolute inline-flex h-full w-full rounded-full opacity-75" style="background-color: ${dotColor};"></span>
            <span class="relative inline-flex rounded-full h-2.5 w-2.5" style="background-color: ${dotColor}; box-shadow: 0 0 8px ${dotColor};"></span>
          </span>
          <span class="text-[11.5px] font-medium text-white group-hover:text-[#ffb829] whitespace-nowrap transition-colors">${landmark.name}</span>
        </div>
      `;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.focusAndOrbitLandmark(landmark);
      });

      const marker = new mapboxgl.Marker({
        element: el,
        anchor: 'bottom',
        offset: [0, -10],
      })
        .setLngLat([landmark.lng, landmark.lat])
        .addTo(this.map);

      const lod = getLandmarkLodSpec(landmark.id);
      this.htmlMarkers.push({
        marker,
        landmark,
        el,
        priority: lod.priority,
        minZoom: lod.minZoom,
      });
    }
  }

  /**
   * Klastrowanie przestrzenne kapsułek zabytków zależne od zoomu oraz ukrywanie
   * etykiet za horyzontem globu w celu zachowania przejrzystości Apple Maps.
   */
  private updateCapsuleHorizonVisibility(): void {
    const clusterEntries: LodClusterableEntry[] = this.htmlMarkers.map((item) => {
      item.el.style.display = this.isVisible ? 'block' : 'none';
      return {
        id: item.landmark.id,
        lng: item.landmark.lng,
        lat: item.landmark.lat,
        el: item.el,
        priority: item.priority,
        minZoom: item.minZoom,
        enabled: this.isVisible,
      };
    });

    updateUnifiedMarkerClustering(
      'landmarks',
      this.map,
      clusterEntries,
      this.activeLandmarkId || this.orbitingLandmarkId
    );
  }

  public focusAndOrbitLandmark(landmark: LandmarkData): void {
    this.stopOrbit();
    this.activeLandmarkId = landmark.id;
    this.orbitingLandmarkId = landmark.id;
    const matchedEntry = this.entries.find((e) => e.data.id === landmark.id);
    if (matchedEntry) {
      this.ensureGlbRequested(matchedEntry);
    }
    this.updateCapsuleHorizonVisibility();
    this.onLandmarkSelect(landmark);

    this.map.flyTo({
      center: [landmark.lng, landmark.lat],
      zoom: landmark.focusZoom ?? 16.4,
      pitch: 63,
      bearing: 26,
      duration: 2400,
      essential: true,
    });

    this.map.once('moveend', () => {
      if (this.orbitingLandmarkId !== landmark.id) return;
      this.map.easeTo({
        bearing: this.map.getBearing() + 90,
        duration: 28000,
        easing: (t) => t,
      });
    });
  }

  public stopOrbit(): void {
    this.orbitingLandmarkId = null;
  }

  public clearActiveSelection(): void {
    this.orbitingLandmarkId = null;
    this.activeLandmarkId = null;
    this.updateCapsuleHorizonVisibility();
  }

  public onAdd(map: mapboxgl.Map, gl: WebGLRenderingContext): void {
    this.map = map;
    this.renderer = new THREE.WebGLRenderer({
      canvas: map.getCanvas(),
      context: gl,
      antialias: true,
    });
    this.renderer.autoClear = false;
  }

  private pedVariantCounts = new Int32Array(LANDMARK_PED_VARIANTS.length);

  private ensureEntryPedestrianGlbs(entry: LandmarkSceneEntry): void {
    if (entry.pedestrianGlbState !== 'idle' || this.isDestroyed) return;
    entry.pedestrianGlbState = 'loading';
    Promise.all(
      LANDMARK_PED_VARIANTS.map((key) => loadBakedCharacterAsset(key, 1.75, 'yUp'))
    )
      .then((assets) => {
        if (this.isDestroyed) return;
        for (const asset of assets) {
          const inst = new THREE.InstancedMesh(
            asset.geometry,
            asset.material,
            MAX_VISITORS_PER_VARIANT
          );
          inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          inst.frustumCulled = false;
          inst.count = 0;
          entry.pedestrianGroup.add(inst);
          entry.pedestrianMeshes.push(inst);
        }
        entry.pedestrianGlbState = 'loaded';
        this.map.triggerRepaint();
      })
      .catch((err) => {
        console.warn(`[Landmarks3D] character GLB warning (${entry.data.id}):`, err);
        entry.pedestrianGlbState = 'idle';
      });
  }

  private updateEntryPedestrians(entry: LandmarkSceneEntry, dt: number, now: number): void {
    const peds = entry.pedestrians;
    const walkways = entry.walkways;
    const meshes = entry.pedestrianMeshes;
    if (meshes.length === 0) return;

    this.pedVariantCounts.fill(0);

    for (let i = 0; i < peds.length; i++) {
      const p = peds[i];
      const w = walkways[p.walkwayIndex];
      if (!w || w.totalLength <= 0.5) continue;

      const vIdx = p.variantIndex;
      const slot = this.pedVariantCounts[vIdx];
      if (slot >= MAX_VISITORS_PER_VARIANT) continue;

      p.distance += p.speed * dt * p.direction;
      if (p.distance >= w.totalLength) {
        p.distance -= w.totalLength;
      } else if (p.distance < 0) {
        p.distance += w.totalLength;
      }

      let accum = 0;
      let segIdx = 0;
      for (let s = 0; s < w.lengths.length; s++) {
        if (accum + w.lengths[s] >= p.distance || s === w.lengths.length - 1) {
          segIdx = s;
          break;
        }
        accum += w.lengths[s];
      }

      const p0 = w.points[segIdx];
      const p1 = w.points[segIdx + 1] || p0;
      const segLen = Math.max(0.01, w.lengths[segIdx] || 1);
      const t = Math.max(0, Math.min(1, (p.distance - accum) / segLen));

      const bx = p0[0] + (p1[0] - p0[0]) * t;
      const by = p0[1] + (p1[1] - p0[1]) * t;
      const bz = p0[2] + (p1[2] - p0[2]) * t;

      const dx = (p1[0] - p0[0]) * p.direction;
      const dz = (p1[2] - p0[2]) * p.direction;
      const yaw = Math.atan2(dx, dz);

      const stridePhase = now * 0.0082 + p.phase;
      const walkBob = Math.abs(Math.sin(stridePhase)) * 0.08;
      const strideRoll = Math.sin(stridePhase) * 0.04;
      const nx = Math.cos(yaw) * p.lateralOffset;
      const nz = -Math.sin(yaw) * p.lateralOffset;

      this.dummyPed.position.set(bx + nx, by + walkBob, bz + nz);
      this.dummyPed.rotation.set(0, yaw, strideRoll);
      this.dummyPed.scale.setScalar(p.heightScale);
      this.dummyPed.updateMatrix();
      meshes[vIdx].setMatrixAt(slot, this.dummyPed.matrix);
      this.pedVariantCounts[vIdx] = slot + 1;
    }

    for (let v = 0; v < meshes.length; v++) {
      meshes[v].count = this.pedVariantCounts[v];
      meshes[v].instanceMatrix.needsUpdate = true;
    }
  }

  public render(_gl: WebGLRenderingContext, matrix: number[]): void {
    if (!this.renderer || !this.map || !this.isVisible) return;

    const zoom = this.map.getZoom();
    if (zoom < 10.5) return;

    const center = this.map.getCenter();
    const visibleEntries = this.entries.filter(
      (e) =>
        Math.abs(e.data.lng - center.lng) < 0.28 &&
        Math.abs(e.data.lat - center.lat) < 0.28
    );

    if (visibleEntries.length === 0) return;

    const now = performance.now();
    const dt = Math.min(0.05, (now - this.lastTickTime) / 1000);
    this.lastTickTime = now;

    // Płynne skalowanie wyłącznie dla fallbacku Holograficznego Pinu (modele .glb zawsze w skali 1:1 m)
    const zoomBoost = zoom < 13.5 ? 2.4 : zoom < 15.0 ? 1.45 : 1.0;
    this.scratchBaseProj.fromArray(matrix);

    const gl2 = _gl as unknown as WebGL2RenderingContext;
    const prevVao = gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl2.bindVertexArray?.(null);
    this.renderer.resetState();
    _gl.clear(_gl.DEPTH_BUFFER_BIT);

    const pulseScale = 1.0 + Math.sin(now * 0.0042) * 0.14;
    const auraScale = 1.0 + Math.sin(now * 0.0042 + 0.9) * 0.24;

    for (const entry of visibleEntries) {
      this.ensureGlbRequested(entry);

      const modelStatus = getLandmarkModelStatus(entry.data);
      // Ukryj dyskretny pierścień lokalizacyjny dla biomów 3D, załadowanych .glb oraz przy bliskim podglądzie (zoom >= 15.0)
      if (modelStatus === 'procedural-biome' || entry.hasGlbLoaded || zoom >= 15.0) {
        entry.pinGroup.visible = false;
      } else if (modelStatus === 'glb-verified' && entry.glbLoadState !== 'failed') {
        entry.pinGroup.visible = false;
      } else {
        entry.pinGroup.visible = true;
      }

      if (!entry.hasGlbLoaded && entry.pinGroup.visible) {
        entry.pulsingOrb.scale.setScalar(pulseScale);
        entry.pulsingAura.scale.setScalar(auraScale);
        entry.gyroRing1.rotation.z = now * 0.0018;
        entry.gyroRing1.rotation.y = now * 0.0012;
        entry.gyroRing2.rotation.x = -now * 0.0015;
        entry.gyroRing2.rotation.z = now * 0.0011;
        entry.groundRadarRing.scale.setScalar(1.0 + Math.sin(now * 0.003) * 0.08);
      }

      // Piesi na placach miejskich pojawiają się wyłącznie przy dużym zbliżeniu i tylko wokół zabytków miejskich (bez szczytów górskich)
      const allowsUrbanPlazaPedestrians =
        entry.data.category !== 'Park Narodowy / Natura' &&
        entry.data.category !== 'Formacja / Wyspa' &&
        entry.data.id !== 'great-wall' &&
        entry.data.id !== 'machu-picchu' &&
        entry.data.id !== 'christ-redeemer';

      const isCameraMoving = this.map.isMoving() || this.map.isZooming();
      if (
        !entry.hasGlbLoaded &&
        !isCameraMoving &&
        this.pedestriansVisible &&
        allowsUrbanPlazaPedestrians &&
        zoom >= 16.0
      ) {
        if (entry.pedestrianGlbState === 'idle') {
          this.ensureEntryPedestrianGlbs(entry);
        }
        if (entry.pedestrianGlbState === 'loaded') {
          entry.pedestrianGroup.visible = true;
          this.updateEntryPedestrians(entry, dt, now);
        }
      } else if (isCameraMoving && entry.pedestrianGroup.visible) {
        // Wstrzymaj aktualizację macierzy pieszych w trakcie płynnego flyTo
      } else {
        entry.pedestrianGroup.visible = false;
      }

      // Odświeżaj wysokość DEM co 180 ms (także w trakcie orbity), aby górskie zabytki (Corcovado 701 m, Machu Picchu 2430 m)
      // natychmiast wskakiwały na właściwą wysokość po doładowaniu kafelków DEM i nigdy nie tonęły pod górą
      if (!entry.hasCachedTerrain || now - entry.lastTerrainQueryMs > 180) {
        entry.lastTerrainQueryMs = now;
        const terrainElev = this.map.queryTerrainElevation(
          [entry.data.lng, entry.data.lat],
          { exaggerated: true }
        );
        if (typeof terrainElev === 'number' && Number.isFinite(terrainElev)) {
          const fallbackMin = entry.data.fallbackElevationMeters ?? 0;
          // Jeśli kafelki DEM dopiero się ładują i zwracają 0 na wysokim szczycie, zachowaj wysokość bazową szczytu
          if (fallbackMin > 100 && terrainElev < fallbackMin * 0.25) {
            entry.cachedTerrainElev = fallbackMin;
          } else {
            entry.cachedTerrainElev = Math.max(0, terrainElev);
            entry.hasCachedTerrain = true;
          }
        }
      }
      const validTerrain = entry.cachedTerrainElev;
      const elevMeters = entry.hasGlbLoaded ? validTerrain : validTerrain + 1.0;

      const mercOrigin =
        elevMeters > 0.05
          ? mapboxgl.MercatorCoordinate.fromLngLat(
            [entry.data.lng, entry.data.lat],
            elevMeters
          )
          : entry.mercatorOrigin;
      const meterScale =
        elevMeters > 0.05
          ? mercOrigin.meterInMercatorCoordinateUnits()
          : entry.meterScale;

      const s = meterScale * (entry.hasGlbLoaded ? (entry.data.glbScale ?? 1.0) : zoomBoost);

      this.scratchScaleVec.set(s, -s, s);
      this.scratchModelMat
        .makeTranslation(mercOrigin.x, mercOrigin.y, mercOrigin.z)
        .scale(this.scratchScaleVec)
        .multiply(this.scratchRotXMat);

      this.camera.projectionMatrix.copy(this.scratchBaseProj).multiply(this.scratchModelMat);
      this.renderer.render(entry.group, this.camera);
    }

    gl2.bindVertexArray?.(prevVao);
    this.map.triggerRepaint();
  }

  public setVisible(visible: boolean): void {
    this.isVisible = visible;
    for (const item of this.htmlMarkers) {
      item.el.style.display = visible ? 'block' : 'none';
    }
    this.updateCapsuleHorizonVisibility();
    if (!visible) {
      this.stopOrbit();
    }
    if (this.map) {
      this.map.triggerRepaint();
    }
  }

  public setPedestriansVisible(visible: boolean): void {
    this.pedestriansVisible = visible;
    if (this.map) {
      this.map.triggerRepaint();
    }
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.stopOrbit();

    if (this.onMapClickHandler) {
      this.map.off('click', this.onMapClickHandler);
      this.onMapClickHandler = null;
    }
    if (this.onMoveHorizonHandler) {
      this.map.off('move', this.onMoveHorizonHandler);
      this.onMoveHorizonHandler = null;
    }
    if (this.onZoomHorizonHandler) {
      this.map.off('zoom', this.onZoomHorizonHandler);
      this.onZoomHorizonHandler = null;
    }
    if (this.onDragStartHandler) {
      this.map.off('dragstart', this.onDragStartHandler);
      this.onDragStartHandler = null;
    }

    this.htmlMarkers.forEach((m) => m.marker.remove());
    this.htmlMarkers = [];

    for (const entry of this.entries) {
      disposeThreeObjectTree(entry.group);
    }
    this.entries = [];

    this.renderer?.dispose();
    this.renderer = null;
    this.dracoLoader.dispose();

    try {
      if (this.map.getStyle() && this.map.getLayer(LANDMARKS_3D_LAYER_ID)) {
        this.map.removeLayer(LANDMARKS_3D_LAYER_ID);
      }
    } catch {
      // Mapa mogła zostać usunięta
    }
  }
}
