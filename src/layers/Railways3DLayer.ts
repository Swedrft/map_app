import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import { loadLocalGltf, polishGltfMaterials } from '../components/sceneExplorerAssets';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import {
  acquireSharedMapboxRenderer,
  releaseSharedMapboxRenderer,
  requestSafeMapRepaint,
} from '../utils/sharedMapboxRenderer';
import { CharacterAssetKey, loadBakedCharacterAsset } from '../utils/charactersGlbCache';
import {
  ActiveRailTrain,
  RailCorridorDef,
  RailStationDef,
  WORLD_RAIL_CORRIDORS,
  WORLD_RAIL_STATIONS,
} from '../config/railwaysData';
import { updateUnifiedMarkerClustering, LodClusterableEntry } from '../utils/lodClustering';
import { LANDMARKS_DATA } from '../config/landmarksData';
import { LANDMARKS_3D_LAYER_ID } from './Landmarks3DLayer';
import { BUILDINGS_3D_LAYER_ID } from './GoldenRoadsLayer';

export const RAILWAYS_3D_LAYER_ID = 'terravision-railways-3d-layer';

/**
 * Strefy wyłączenia wokół makiet 3D zabytków (.glb), aby tory 3D ani pociągi
 * nigdy nie przenikały przez Koloseum, Luwr, Wieżę Eiffla, Notre-Dame itd.
 */
const LANDMARK_RAIL_EXCLUSIONS: { lng: number; lat: number; radiusDeg: number }[] = LANDMARKS_DATA
  .filter((l) => Boolean(l.glbUrl))
  .map((l) => ({
    lng: l.lng,
    lat: l.lat,
    radiusDeg: l.id === 'louvre-museum' ? 0.0022 : 0.00145,
  }));

function isInsideLandmarkFootprint(lng: number, lat: number): boolean {
  for (let i = 0; i < LANDMARK_RAIL_EXCLUSIONS.length; i++) {
    const ex = LANDMARK_RAIL_EXCLUSIONS[i];
    const dLng = lng - ex.lng;
    const dLat = lat - ex.lat;
    if (Math.abs(dLng) <= ex.radiusDeg && Math.abs(dLat) <= ex.radiusDeg) {
      if (dLng * dLng + dLat * dLat <= ex.radiusDeg * ex.radiusDeg) return true;
    }
  }
  return false;
}

const EXCLUDED_URBAN_RAIL_TYPES = new Set([
  'subway',
  'tram',
  'light_rail',
  'funicular',
  'monorail',
  'miniature',
  'narrow_gauge',
  'preserved',
  'disused',
  'abandoned',
]);

/** Filtr Mapbox ograniczający kolej wyłącznie do naziemnych głównych linii kolejowych (ZERO tuneli metra i ZERO tramwajów na ulicach!) */
const SURFACE_HEAVY_RAIL_FILTER: mapboxgl.FilterSpecification = [
  'all',
  ['==', ['get', 'class'], 'major_rail'],
  ['!=', ['get', 'structure'], 'tunnel'],
  [
    '!',
    [
      'in',
      ['get', 'type'],
      [
        'literal',
        [
          'subway',
          'tram',
          'light_rail',
          'funicular',
          'monorail',
          'miniature',
          'narrow_gauge',
          'preserved',
          'disused',
          'abandoned',
        ],
      ],
    ],
  ],
];

const RAIL_CORRIDORS_SOURCE_ID = 'terravision-rail-corridors-source';
const RAIL_CORRIDORS_GLOW_LAYER_ID = 'terravision-rail-corridors-glow';
const RAIL_CORRIDORS_CORE_LAYER_ID = 'terravision-rail-corridors-core';
const RAIL_CORRIDORS_TIES_LAYER_ID = 'terravision-rail-corridors-ties';
const MAPBOX_NATIVE_RAIL_CORE_ID = 'terravision-mapbox-native-rail-core';
const MAPBOX_NATIVE_RAIL_TIES_ID = 'terravision-mapbox-native-rail-ties';

const RAIL_GLB_BASE = '/models/rail/Models/GLB format';
const STATION_BLDG_BASE = '/models/aviation/Models/GLB format';

const RAIL_MODEL_FILES = {
  trackStraight: `${RAIL_GLB_BASE}/railroad-straight.glb`,
  bulletA: `${RAIL_GLB_BASE}/train-electric-bullet-a.glb`,
  bulletB: `${RAIL_GLB_BASE}/train-electric-bullet-b.glb`,
  bulletC: `${RAIL_GLB_BASE}/train-electric-bullet-c.glb`,
  doubleA: `${RAIL_GLB_BASE}/train-electric-double-a.glb`,
  doubleB: `${RAIL_GLB_BASE}/train-electric-double-b.glb`,
  cityA: `${RAIL_GLB_BASE}/train-electric-city-a.glb`,
  cityB: `${RAIL_GLB_BASE}/train-electric-city-b.glb`,
  alpineA: `${RAIL_GLB_BASE}/train-tram-modern.glb`,
  alpineB: `${RAIL_GLB_BASE}/train-locomotive-passenger-a.glb`,
  dieselA: `${RAIL_GLB_BASE}/train-diesel-a.glb`,
  cargoBlue: `${RAIL_GLB_BASE}/train-carriage-container-blue.glb`,
  cargoRed: `${RAIL_GLB_BASE}/train-carriage-container-red.glb`,
  cargoTank: `${RAIL_GLB_BASE}/train-carriage-tank.glb`,
  stationMain: `${STATION_BLDG_BASE}/building-j.glb`,
  stationCanopy: `${STATION_BLDG_BASE}/detail-overhang-wide.glb`,
} as const;

type RailAssetKey = keyof typeof RAIL_MODEL_FILES;

interface CachedRailPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

const railAssetPromiseCache = new Map<RailAssetKey, Promise<CachedRailPart[]>>();

function loadCachedRailAsset(key: RailAssetKey, targetLengthOrHeight: number, axis: 'lengthZ' | 'height'): Promise<CachedRailPart[]> {
  const existing = railAssetPromiseCache.get(key);
  if (existing) return existing;

  const url = RAIL_MODEL_FILES[key];
  const promise = loadLocalGltf(url)
    .then((gltf) => {
      const root = gltf.scene;
      polishGltfMaterials(root, false);
      root.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      const refDim = axis === 'lengthZ' ? Math.max(0.001, size.z) : Math.max(0.001, size.y);
      const scale = targetLengthOrHeight / refDim;

      const parts: CachedRailPart[] = [];
      root.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.geometry) return;
        const geo = node.geometry.clone();
        geo.applyMatrix4(node.matrixWorld);
        geo.translate(-center.x, -box.min.y, -center.z);
        geo.scale(scale, scale, scale);
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
        geo.userData.__sharedCacheAsset = true;

        const rawMat = Array.isArray(node.material) ? node.material[0] : node.material;
        const mat = rawMat ? rawMat.clone() : new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
        mat.userData.__sharedCacheAsset = true;
        parts.push({ geometry: geo, material: mat });
      });

      disposeThreeObjectTree(gltf.scene);
      return parts;
    })
    .catch((err) => {
      railAssetPromiseCache.delete(key);
      throw err;
    });

  railAssetPromiseCache.set(key, promise);
  return promise;
}

interface CompiledCorridor {
  def: RailCorridorDef;
  cumulativeKm: number[];
  totalKm: number;
}

interface SimulatedTrainInstance {
  state: ActiveRailTrain;
  corridor: CompiledCorridor;
  group: THREE.Group;
  modelLoaded: boolean;
  modelLoading: boolean;
  carKeys: RailAssetKey[];
}

interface StationPlatformTraveler {
  variantIndex: number;
  x: number;
  z: number;
  minZ: number;
  maxZ: number;
  speed: number;
  direction: 1 | -1;
  phase: number;
  heightScale: number;
}

interface Station3DEntry {
  def: RailStationDef;
  group: THREE.Group;
  modelLoaded: boolean;
  modelLoading: boolean;
  mercOrigin: mapboxgl.MercatorCoordinate;
  cachedElev: number;
  hasCachedElev: boolean;
  pedestrianGroup: THREE.Group;
  pedestrianMeshes: THREE.InstancedMesh[];
  travelers: StationPlatformTraveler[];
  pedestriansState: 'idle' | 'loading' | 'loaded';
}

interface LocalRailPoint {
  x: number;
  y: number;
  z: number;
  cumDist: number;
}

interface LocalRailPath {
  points: LocalRailPoint[];
  totalLength: number;
}

interface LocalViewportTrain {
  pathIndex: number;
  distance: number;
  direction: 1 | -1;
  speedMetersPerSec: number;
  carSpacing: number;
  cars: THREE.Group[];
  carKeys: RailAssetKey[];
  loaded: boolean;
  loading: boolean;
}

const LOCAL_TRAIN_PRESETS: RailAssetKey[][] = [
  ['bulletA', 'bulletB', 'bulletB', 'bulletC'],
  ['doubleA', 'doubleB', 'doubleB', 'doubleA'],
  ['cityA', 'cityB', 'cityA'],
  ['dieselA', 'cargoBlue', 'cargoRed', 'cargoTank'],
];
const MAX_LOCAL_VIEWPORT_TRAINS = 4;
const TRACK_TILE_STEP_METERS = 8.0;
const TRACK_TILE_LENGTH_METERS = 8.55;
const MIN_3D_TRACK_ZOOM = 14.2;

const STATION_PED_VARIANTS: CharacterAssetKey[] = [
  'female-a',
  'male-a',
  'female-d',
  'male-d',
  'worker',
];
const STATION_TRAVELERS_COUNT = 20;
const MAX_STATION_PEDS_PER_VARIANT = Math.ceil(STATION_TRAVELERS_COUNT / STATION_PED_VARIANTS.length) + 2;
const STATION_PED_MIN_ZOOM = 16.0;

function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLng = ((b[0] - a[0]) * Math.PI) / 180;
  const lat1 = (a[1] * Math.PI) / 180;
  const lat2 = (b[1] * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

function sampleCorridorPoint(
  corridor: CompiledCorridor,
  progress: number,
  out: { lng: number; lat: number; headingDeg: number }
): void {
  const pts = corridor.def.waypoints;
  const targetKm = Math.max(0, Math.min(1, progress)) * corridor.totalKm;
  let segIdx = 0;
  for (let i = 0; i < corridor.cumulativeKm.length - 1; i++) {
    if (targetKm <= corridor.cumulativeKm[i + 1] || i === corridor.cumulativeKm.length - 2) {
      segIdx = i;
      break;
    }
  }
  const d0 = corridor.cumulativeKm[segIdx];
  const d1 = corridor.cumulativeKm[segIdx + 1];
  const frac = d1 > d0 ? (targetKm - d0) / (d1 - d0) : 0;
  const p0 = pts[segIdx];
  const p1 = pts[segIdx + 1];
  out.lng = p0[0] + (p1[0] - p0[0]) * frac;
  out.lat = p0[1] + (p1[1] - p0[1]) * frac;

  const cosLat = Math.cos((out.lat * Math.PI) / 180);
  const dx = (p1[0] - p0[0]) * cosLat;
  const dy = p1[1] - p0[1];
  out.headingDeg = ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

/**
 * ETAP 2: GLOBALNY SYSTEM KOLEJOWY 3D (public/models/rail/)
 * - Wyróżniona warstwa linii kolejowych (cyjan/fiolet z podkładami — całkowicie odróżniona od złotych dróg!)
 * - Tory 3D (railroad-straight.glb przez InstancedMesh przy zoom >= 15 z frustum/viewport cullingiem)
 * - Lokalne pociągi .glb (Shinkansen/TGV/Pendolino, ICE, regionalne, towarowe) poruszające się po trasach
 * - Dworce kolejowe 3D z klikalną kartą z polskiej Wikipedii
 */
export class Railways3DLayerManager implements mapboxgl.CustomLayerInterface {
  public id = RAILWAYS_3D_LAYER_ID;
  public type: 'custom' = 'custom';
  public renderingMode: '3d' = '3d';

  private map: mapboxgl.Map;
  private renderer: THREE.WebGLRenderer | null = null;
  private camera: THREE.Camera;
  private onSelectStation: (station: RailStationDef) => void;
  private onSelectTrain: (train: ActiveRailTrain) => void;

  private showRailways = true;
  private showStations = true;
  private markersSuppressed = false;
  private isDestroyed = false;

  private compiledCorridors: CompiledCorridor[] = [];
  private trains: SimulatedTrainInstance[] = [];
  private stations: Station3DEntry[] = [];
  private stationMarkers: {
    marker: mapboxgl.Marker;
    station: RailStationDef;
    el: HTMLElement;
  }[] = [];
  private activeStationId: string | null = null;

  // InstancedMesh torów 3D (LOD zoom >= 14.2, max 480 ciągłych segmentów toru w kadrze!) + lokalne pociągi .glb na tych torach!
  private trackGroup = new THREE.Group();
  private trackInstMeshes: THREE.InstancedMesh[] = [];
  private trackLoadState: 'idle' | 'loading' | 'loaded' = 'idle';
  private lastTrackRebuildCenterLng = 999;
  private lastTrackRebuildCenterLat = 999;
  private lastTrackRebuildZoom = -1;
  private trackAnchorMerc = mapboxgl.MercatorCoordinate.fromLngLat([0, 0], 0);
  private trackAnchorElev = 0;
  private readonly MAX_TRACK_INSTANCES = 480;
  private localRailPaths: LocalRailPath[] = [];
  private localViewportTrains: LocalViewportTrain[] = [];
  private localTrainsRoot = new THREE.Group();

  // Pre-alokowane zmienne (ZERO alokacji w pętli render!)
  private lastTickMs = performance.now();
  private scratchBaseProj = new THREE.Matrix4();
  private scratchModelMat = new THREE.Matrix4();
  private scratchRotXMat = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  private scratchScaleVec = new THREE.Vector3();
  private scratchDummy = new THREE.Object3D();
  private scratchSample = { lng: 0, lat: 0, headingDeg: 0 };
  private scratchLocalSample = { x: 0, y: 0, z: 0, rotY: 0, pitch: 0 };
  private stationPedCounts = new Int32Array(STATION_PED_VARIANTS.length);

  private onMoveHandler: (() => void) | null = null;
  private onZoomHandler: (() => void) | null = null;
  private onIdleHandler: (() => void) | null = null;
  private onClickHandler: ((e: mapboxgl.MapMouseEvent) => void) | null = null;

  constructor(
    map: mapboxgl.Map,
    onSelectStation: (station: RailStationDef) => void,
    onSelectTrain: (train: ActiveRailTrain) => void
  ) {
    this.map = map;
    this.onSelectStation = onSelectStation;
    this.onSelectTrain = onSelectTrain;
    this.camera = new THREE.Camera();
  }

  public init(): void {
    // 1. Kompilacja korytarzy i symulowanych składów kolejowych
    this.compiledCorridors = WORLD_RAIL_CORRIDORS.map((def) => {
      const cumulativeKm: number[] = [0];
      let totalKm = 0;
      for (let i = 1; i < def.waypoints.length; i++) {
        totalKm += haversineKm(def.waypoints[i - 1], def.waypoints[i]);
        cumulativeKm.push(totalKm);
      }
      return { def, cumulativeKm, totalKm: Math.max(1, totalKm) };
    });

    const presetCars: Record<RailCorridorDef['consistPreset'], RailAssetKey[]> = {
      bullet: ['bulletA', 'bulletB', 'bulletB', 'bulletC'],
      double: ['doubleA', 'doubleB', 'doubleB', 'doubleA'],
      city: ['cityA', 'cityB', 'cityA'],
      alpine: ['alpineA', 'alpineB', 'alpineA'],
      freight: ['dieselA', 'cargoBlue', 'cargoRed', 'cargoTank', 'cargoBlue'],
    };

    const addLighting = (grp: THREE.Group) => {
      grp.add(new THREE.AmbientLight(0xffffff, 1.55));
      const sun = new THREE.DirectionalLight(0xfff7ed, 2.2);
      sun.position.set(120, 260, 140);
      grp.add(sun);
      const fill = new THREE.DirectionalLight(0x38bdf8, 1.1);
      fill.position.set(-100, 140, -100);
      grp.add(fill);
    };

    addLighting(this.trackGroup);
    this.trackGroup.add(this.localTrainsRoot);

    // Pre-twórz sloty dla 4 lokalnych pociągów .glb jadących po rzeczywistych torach widocznych w kadrze!
    for (let i = 0; i < MAX_LOCAL_VIEWPORT_TRAINS; i++) {
      const carKeys = LOCAL_TRAIN_PRESETS[i % LOCAL_TRAIN_PRESETS.length];
      this.localViewportTrains.push({
        pathIndex: -1,
        distance: 0,
        direction: i % 2 === 0 ? 1 : -1,
        speedMetersPerSec: 16 + (i % 3) * 5,
        carSpacing: 12.2,
        cars: [],
        carKeys,
        loaded: false,
        loading: false,
      });
    }

    let trainSeq = 101;
    for (const corridor of this.compiledCorridors) {
      for (let i = 0; i < corridor.def.trainCount; i++) {
        const direction: 1 | -1 = i % 2 === 0 ? 1 : -1;
        const progress = (i + 0.15) / corridor.def.trainCount;
        sampleCorridorPoint(corridor, progress, this.scratchSample);

        const group = new THREE.Group();
        addLighting(group);

        const prefix =
          corridor.def.id === 'shinkansen-tokaido'
            ? 'NOZOMI'
            : corridor.def.id === 'tgv-paris-lyon'
              ? 'TGV'
              : corridor.def.id === 'eurostar-london-paris'
                ? 'ESTAR'
                : corridor.def.id === 'pkp-eip-cmk'
                  ? 'EIP'
                  : corridor.def.id === 'db-ice-north-south'
                    ? 'ICE'
                    : corridor.def.id === 'amtrak-acela-nec'
                      ? 'ACELA'
                      : corridor.def.category === 'freight'
                        ? 'CARGO'
                        : 'GEX';

        const state: ActiveRailTrain = {
          id: `${corridor.def.id}-train-${i}`,
          trainNumber: `${prefix} ${trainSeq++}`,
          corridorId: corridor.def.id,
          corridorName: corridor.def.name,
          operator: corridor.def.operator,
          category: corridor.def.category,
          categoryLabel: corridor.def.categoryLabel,
          countryFlag: corridor.def.countryFlag,
          speedKmh: corridor.def.maxSpeedKmh,
          consistPreset: corridor.def.consistPreset,
          progress,
          direction,
          lng: this.scratchSample.lng,
          lat: this.scratchSample.lat,
          headingDeg: direction > 0 ? this.scratchSample.headingDeg : (this.scratchSample.headingDeg + 180) % 360,
          dataSourceNote: 'Sieć kolejowa: dane mapowe OSM/Mapbox · Ruch pociągów: symulacja rozkładowa 3D',
        };

        this.trains.push({
          state,
          corridor,
          group,
          modelLoaded: false,
          modelLoading: false,
          carKeys: presetCars[corridor.def.consistPreset],
        });
      }
    }

    // 2. Dworce kolejowe 3D
    this.stations = WORLD_RAIL_STATIONS.map((def) => {
      const group = new THREE.Group();
      addLighting(group);

      const pedestrianGroup = new THREE.Group();
      pedestrianGroup.rotation.y = (-def.bearingDeg * Math.PI) / 180;
      pedestrianGroup.visible = false;
      group.add(pedestrianGroup);

      const travelers: StationPlatformTraveler[] = [];
      for (let i = 0; i < STATION_TRAVELERS_COUNT; i++) {
        const lane = i % 3;
        const x = lane === 0 ? 11.2 : lane === 1 ? 14.8 : 18.6;
        travelers.push({
          variantIndex: i % STATION_PED_VARIANTS.length,
          x: x + ((i % 5) - 2) * 0.35,
          z: -28 + (i * 3.1) % 56,
          minZ: -30,
          maxZ: 30,
          speed: 1.2 + ((i * 7) % 8) * 0.12,
          direction: i % 2 === 0 ? 1 : -1,
          phase: i * 0.9,
          heightScale: 0.94 + (i % 5) * 0.03,
        });
      }

      return {
        def,
        group,
        modelLoaded: false,
        modelLoading: false,
        mercOrigin: mapboxgl.MercatorCoordinate.fromLngLat([def.lng, def.lat], 0),
        cachedElev: 0,
        hasCachedElev: false,
        pedestrianGroup,
        pedestrianMeshes: [],
        travelers,
        pedestriansState: 'idle',
      };
    });

    this.initVectorRailLayers();
    this.createStationMarkers();

    if (!this.map.getLayer(RAILWAYS_3D_LAYER_ID)) {
      // Umieść warstwę 3D kolei PRZED Landmarks3DLayer, aby makiety zabytków 3D zawsze przesłaniały tory za nimi!
      const beforeLandmarkId = this.map.getLayer(LANDMARKS_3D_LAYER_ID)
        ? LANDMARKS_3D_LAYER_ID
        : undefined;
      this.map.addLayer(this, beforeLandmarkId);
    }

    this.onMoveHandler = () => this.updateStationMarkerVisibility();
    this.onZoomHandler = () => this.updateStationMarkerVisibility();
    this.onIdleHandler = () => {
      if (this.isDestroyed || !this.showRailways) return;
      const z = this.map.getZoom();
      if (z >= MIN_3D_TRACK_ZOOM && this.trackLoadState === 'loaded') {
        const c = this.map.getCenter();
        this.rebuildVisible3DTracks(c.lng, c.lat, z);
        this.map.triggerRepaint();
      }
    };
    this.onClickHandler = (e) => {
      if (!this.showRailways) return;
      if ((e.originalEvent as unknown as Record<string, unknown>)?.__terravisionClickHandled) return;
      const z = this.map.getZoom();
      const thresholdDeg = z > 13 ? 0.008 : z > 9 ? 0.04 : 0.28;
      for (const tr of this.trains) {
        if (Math.hypot(e.lngLat.lng - tr.state.lng, e.lngLat.lat - tr.state.lat) < thresholdDeg) {
          (e.originalEvent as unknown as Record<string, unknown>).__terravisionClickHandled = true;
          this.onSelectTrain({ ...tr.state });
          break;
        }
      }
    };

    this.map.on('move', this.onMoveHandler);
    this.map.on('zoom', this.onZoomHandler);
    if (this.onIdleHandler) this.map.on('idle', this.onIdleHandler);
    this.map.on('click', this.onClickHandler);
    this.updateStationMarkerVisibility();
  }

  /**
   * Wyróżniona warstwa wektorowa linii kolejowych (cyjan + fiolet + przerywane podkłady),
   * wyraźnie odróżniająca się od złotych autostrad i bursztynowych dróg krajowych!
   */
  private initVectorRailLayers(): void {
    const styleLayers = this.map.getStyle()?.layers || [];
    let firstSymbolId: string | undefined;
    for (const l of styleLayers) {
      if (l.type === 'symbol') {
        firstSymbolId = l.id;
        break;
      }
    }
    // Wstawiaj linie kolejowe PONIŻEJ dróg (terravision-golden-roads-*), budynków 3D oraz makiet zabytków!
    let railBeforeId = firstSymbolId;
    for (const l of styleLayers) {
      if (
        l.id.startsWith('terravision-golden-roads') ||
        l.id === BUILDINGS_3D_LAYER_ID ||
        l.id === LANDMARKS_3D_LAYER_ID
      ) {
        railBeforeId = l.id;
        break;
      }
    }

    // A) Rzeczywiste NAZIEMNE główne linie kolejowe z Mapbox (wykluczone tunele metra i tramwaje na ulicach!)
    if (!this.map.getLayer(MAPBOX_NATIVE_RAIL_CORE_ID)) {
      this.map.addLayer(
        {
          id: MAPBOX_NATIVE_RAIL_CORE_ID,
          type: 'line',
          source: 'composite',
          'source-layer': 'road',
          minzoom: 9.5,
          filter: SURFACE_HEAVY_RAIL_FILTER,
          paint: {
            'line-color': '#22d3ee',
            'line-width': ['interpolate', ['linear'], ['zoom'], 9.5, 1.3, 14, 2.8, 16.5, 4.2],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 9.5, 0.85, 14.5, 0.72, 16, 0.45],
            'line-emissive-strength': 0.65,
          },
        },
        railBeforeId
      );
    }

    if (!this.map.getLayer(MAPBOX_NATIVE_RAIL_TIES_ID)) {
      this.map.addLayer(
        {
          id: MAPBOX_NATIVE_RAIL_TIES_ID,
          type: 'line',
          source: 'composite',
          'source-layer': 'road',
          minzoom: 12.2,
          maxzoom: 14.8,
          filter: SURFACE_HEAVY_RAIL_FILTER,
          paint: {
            'line-color': '#0f172a',
            'line-width': ['interpolate', ['linear'], ['zoom'], 12.2, 2.0, 14.5, 4.4],
            'line-dasharray': [0.5, 1.2],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 12.2, 0.85, 14.6, 0.0],
          },
        },
        railBeforeId
      );
    }

    // B) Globalne korytarze KDP / towarowe — widoczne z orbity/kontynentu, płynnie wygaszane przed zbliżeniem na miasto (maxzoom: 12.4)
    const geojson: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
      type: 'FeatureCollection',
      features: WORLD_RAIL_CORRIDORS.map((c) => ({
        type: 'Feature',
        properties: {
          id: c.id,
          name: c.name,
          color: c.colorHex,
          category: c.category,
        },
        geometry: {
          type: 'LineString',
          coordinates: c.waypoints,
        },
      })),
    };

    if (!this.map.getSource(RAIL_CORRIDORS_SOURCE_ID)) {
      this.map.addSource(RAIL_CORRIDORS_SOURCE_ID, {
        type: 'geojson',
        data: geojson,
      });
    }

    if (!this.map.getLayer(RAIL_CORRIDORS_GLOW_LAYER_ID)) {
      this.map.addLayer(
        {
          id: RAIL_CORRIDORS_GLOW_LAYER_ID,
          type: 'line',
          source: RAIL_CORRIDORS_SOURCE_ID,
          maxzoom: 12.5,
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['interpolate', ['linear'], ['zoom'], 2, 3.0, 8, 5.2, 12, 6.5],
            'line-blur': 3.5,
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.42, 10.5, 0.36, 12.2, 0.0],
            'line-emissive-strength': 0.85,
          },
        },
        railBeforeId
      );
    }

    if (!this.map.getLayer(RAIL_CORRIDORS_CORE_LAYER_ID)) {
      this.map.addLayer(
        {
          id: RAIL_CORRIDORS_CORE_LAYER_ID,
          type: 'line',
          source: RAIL_CORRIDORS_SOURCE_ID,
          maxzoom: 12.5,
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.4, 8, 2.4, 12, 3.0],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 2, 0.95, 10.5, 0.85, 12.2, 0.0],
            'line-emissive-strength': 0.95,
          },
        },
        railBeforeId
      );
    }

    if (!this.map.getLayer(RAIL_CORRIDORS_TIES_LAYER_ID)) {
      this.map.addLayer(
        {
          id: RAIL_CORRIDORS_TIES_LAYER_ID,
          type: 'line',
          source: RAIL_CORRIDORS_SOURCE_ID,
          minzoom: 6.5,
          maxzoom: 12.5,
          paint: {
            'line-color': '#090d16',
            'line-width': ['interpolate', ['linear'], ['zoom'], 6.5, 2.0, 12, 3.8],
            'line-dasharray': [0.45, 1.15],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 6.5, 0.82, 10.5, 0.7, 12.2, 0.0],
          },
        },
        railBeforeId
      );
    }
  }

  private createStationMarkers(): void {
    this.stationMarkers.forEach((m) => m.marker.remove());
    this.stationMarkers = [];

    for (const st of WORLD_RAIL_STATIONS) {
      const el = document.createElement('div');
      el.className = 'landmark-marker-badge group';
      el.setAttribute('data-station-id', st.id);
      el.innerHTML = `
        <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#07111e]/95 hover:bg-[#0d1f38] border border-[#22d3ee]/60 hover:border-[#e879f9] shadow-[0_6px_16px_rgba(0,0,0,0.85)] transition-colors cursor-pointer">
          <span class="w-2 h-2 rounded-full bg-[#22d3ee] shadow-[0_0_8px_#22d3ee] shrink-0"></span>
          <span class="text-[11px] font-semibold text-white group-hover:text-[#67e8f9] whitespace-nowrap">${st.name}</span>
          <span class="px-1.5 py-0.5 rounded-full bg-[#22d3ee]/15 text-[9.5px] font-mono text-[#67e8f9]">${st.tracksCount} tor.</span>
        </div>
      `;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.focusStation(st);
      });

      const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] })
        .setLngLat([st.lng, st.lat])
        .addTo(this.map);

      this.stationMarkers.push({ marker, station: st, el });
    }
  }

  private updateStationMarkerVisibility(): void {
    const enabled = this.showStations && !this.markersSuppressed;
    const entries: LodClusterableEntry[] = this.stationMarkers.map((m) => {
      m.el.style.display = enabled ? 'block' : 'none';
      return {
        id: m.station.id,
        lng: m.station.lng,
        lat: m.station.lat,
        el: m.el,
        priority: 58,
        minZoom: 4.2,
        enabled,
      };
    });
    updateUnifiedMarkerClustering('rail-stations', this.map, entries, this.activeStationId);
  }

  public focusStation(station: RailStationDef): void {
    this.activeStationId = station.id;
    this.updateStationMarkerVisibility();
    this.onSelectStation(station);
    this.map.flyTo({
      center: [station.lng, station.lat],
      zoom: 16.0,
      pitch: 62,
      bearing: (station.bearingDeg + 35) % 360,
      duration: 2400,
      essential: true,
    });
  }

  public clearActiveSelection(): void {
    this.activeStationId = null;
    this.updateStationMarkerVisibility();
  }

  public setRailwaysVisible(visible: boolean): void {
    this.showRailways = visible;
    const vis = visible ? 'visible' : 'none';
    [
      MAPBOX_NATIVE_RAIL_CORE_ID,
      MAPBOX_NATIVE_RAIL_TIES_ID,
      RAIL_CORRIDORS_GLOW_LAYER_ID,
      RAIL_CORRIDORS_CORE_LAYER_ID,
      RAIL_CORRIDORS_TIES_LAYER_ID,
    ].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    });
    this.map.triggerRepaint();
  }

  public setStationsVisible(visible: boolean): void {
    this.showStations = visible;
    this.updateStationMarkerVisibility();
    this.map.triggerRepaint();
  }

  public setMarkersSuppressed(suppressed: boolean): void {
    this.markersSuppressed = suppressed;
    this.updateStationMarkerVisibility();
  }

  public getActiveTrainCount(): number {
    return this.trains.length;
  }

  public onAdd(map: mapboxgl.Map, gl: WebGLRenderingContext): void {
    this.map = map;
    this.renderer = acquireSharedMapboxRenderer(map.getCanvas(), gl);
  }

  private ensureTrackAssetLoaded(): void {
    if (this.trackLoadState !== 'idle' || this.isDestroyed) return;
    this.trackLoadState = 'loading';
    // Długość 8.55 m przy kroku 8.0 m daje płynną zakładkę 0.55 m — ZERO przerw na prostych i łukach!
    loadCachedRailAsset('trackStraight', TRACK_TILE_LENGTH_METERS, 'lengthZ')
      .then((parts) => {
        if (this.isDestroyed) return;
        for (const p of parts) {
          const inst = new THREE.InstancedMesh(p.geometry, p.material, this.MAX_TRACK_INSTANCES);
          inst.count = 0;
          inst.frustumCulled = false;
          this.trackInstMeshes.push(inst);
          this.trackGroup.add(inst);
        }
        this.trackLoadState = 'loaded';
        this.lastTrackRebuildZoom = -1;
        this.ensureLocalTrainsLoaded();
        if (this.map.getZoom() >= MIN_3D_TRACK_ZOOM) {
          const c = this.map.getCenter();
          this.rebuildVisible3DTracks(c.lng, c.lat, this.map.getZoom());
        }
        this.map.triggerRepaint();
      })
      .catch((err) => {
        console.warn('[Railways3D] trackStraight GLB warning:', err);
        this.trackLoadState = 'idle';
      });
  }

  private ensureLocalTrainsLoaded(): void {
    for (const lt of this.localViewportTrains) {
      if (lt.loaded || lt.loading || this.isDestroyed) continue;
      lt.loading = true;
      const uniqueKeys = Array.from(new Set(lt.carKeys));
      Promise.all(uniqueKeys.map((k) => loadCachedRailAsset(k, 12.0, 'lengthZ').then((parts) => ({ k, parts }))))
        .then((loaded) => {
          if (this.isDestroyed) return;
          const mapByKey = new Map(loaded.map((x) => [x.k, x.parts]));
          lt.cars = [];
          lt.carKeys.forEach((key, idx) => {
            const parts = mapByKey.get(key);
            if (!parts) return;
            const carGrp = new THREE.Group();
            const inner = new THREE.Group();
            for (const p of parts) {
              inner.add(new THREE.Mesh(p.geometry, p.material));
            }
            if (idx === lt.carKeys.length - 1 && (key === 'bulletC' || key === 'doubleA' || key === 'cityA')) {
              inner.rotation.y = Math.PI;
            }
            carGrp.add(inner);
            carGrp.visible = false;
            this.localTrainsRoot.add(carGrp);
            lt.cars.push(carGrp);
          });
          lt.loaded = true;
          lt.loading = false;
          this.map.triggerRepaint();
        })
        .catch((err) => {
          console.warn('[Railways3D] local viewport train GLB warning:', err);
          lt.loading = false;
        });
    }
  }

  private ensureTrainModelLoaded(tr: SimulatedTrainInstance): void {
    if (tr.modelLoaded || tr.modelLoading || this.isDestroyed) return;
    tr.modelLoading = true;
    const uniqueKeys = Array.from(new Set(tr.carKeys));
    Promise.all(uniqueKeys.map((k) => loadCachedRailAsset(k, 12.0, 'lengthZ').then((parts) => ({ k, parts }))))
      .then((loaded) => {
        if (this.isDestroyed) return;
        const mapByKey = new Map(loaded.map((x) => [x.k, x.parts]));
        const carSpacing = 12.6;
        const halfSpan = ((tr.carKeys.length - 1) * carSpacing) / 2;

        tr.carKeys.forEach((key, idx) => {
          const parts = mapByKey.get(key);
          if (!parts) return;
          const carGrp = new THREE.Group();
          for (const p of parts) {
            carGrp.add(new THREE.Mesh(p.geometry, p.material));
          }
          // Zwróć ostatni wagon czołowy bullet/double tyłem na końcu składu
          if (idx === tr.carKeys.length - 1 && (key === 'bulletC' || key === 'doubleA' || key === 'cityA')) {
            carGrp.rotation.y = Math.PI;
          }
          carGrp.position.set(0, 0.35, halfSpan - idx * carSpacing);
          tr.group.add(carGrp);
        });

        tr.modelLoaded = true;
        tr.modelLoading = false;
        this.map.triggerRepaint();
      })
      .catch((err) => {
        console.warn(`[Railways3D] train GLB warning (${tr.state.id}):`, err);
        tr.modelLoading = false;
      });
  }

  private ensureStationModelLoaded(st: Station3DEntry): void {
    if (st.modelLoaded || st.modelLoading || this.isDestroyed) return;
    st.modelLoading = true;
    Promise.all([
      loadCachedRailAsset('stationMain', 24.0, 'height'),
      loadCachedRailAsset('stationCanopy', 6.5, 'height'),
      loadCachedRailAsset('trackStraight', 14.0, 'lengthZ'),
    ])
      .then(([mainParts, canopyParts, trackParts]) => {
        if (this.isDestroyed) return;
        const stationRoot = new THREE.Group();
        stationRoot.rotation.y = (-st.def.bearingDeg * Math.PI) / 180;

        // Główny gmach dworca po jednej stronie torów
        const hallGrp = new THREE.Group();
        for (const p of mainParts) hallGrp.add(new THREE.Mesh(p.geometry, p.material));
        hallGrp.position.set(28, 0, 0);
        stationRoot.add(hallGrp);

        // Zadaszenia peronów wzdłuż osi torowiska
        for (const pz of [-22, 0, 22]) {
          const canGrp = new THREE.Group();
          for (const p of canopyParts) canGrp.add(new THREE.Mesh(p.geometry, p.material));
          canGrp.position.set(10, 0, pz);
          stationRoot.add(canGrp);
        }

        // 2 równoległe tory peronowe z railroad-straight.glb (InstancedMesh!)
        const trackSlots = 12;
        for (const tp of trackParts) {
          const inst = new THREE.InstancedMesh(tp.geometry, tp.material, trackSlots);
          let ti = 0;
          for (const tx of [-5.2, 5.2]) {
            for (let tz = -35; tz <= 35; tz += 14) {
              if (ti >= trackSlots) break;
              this.scratchDummy.position.set(tx, 0.08, tz);
              this.scratchDummy.rotation.set(0, 0, 0);
              this.scratchDummy.scale.set(1, 1, 1);
              this.scratchDummy.updateMatrix();
              inst.setMatrixAt(ti++, this.scratchDummy.matrix);
            }
          }
          inst.count = ti;
          inst.instanceMatrix.needsUpdate = true;
          stationRoot.add(inst);
        }

        st.group.add(stationRoot);
        st.modelLoaded = true;
        st.modelLoading = false;
        this.map.triggerRepaint();
      })
      .catch((err) => {
        console.warn(`[Railways3D] station GLB warning (${st.def.id}):`, err);
        st.modelLoading = false;
      });
  }

  /**
   * Leniwie ładuje zcache'owane modele Kenney Mini Characters (.glb) oraz walizki na perony dworca (tylko zoom >= 16).
   */
  private ensureStationPedestriansLoaded(st: Station3DEntry): void {
    if (st.pedestriansState !== 'idle' || this.isDestroyed) return;
    st.pedestriansState = 'loading';
    Promise.all([
      ...STATION_PED_VARIANTS.map((key) => loadBakedCharacterAsset(key, 1.75, 'yUp')),
      loadBakedCharacterAsset('luggage-upright', 0.78, 'yUp'),
      loadBakedCharacterAsset('luggage', 0.62, 'yUp'),
    ])
      .then((assets) => {
        if (this.isDestroyed) return;
        const charAssets = assets.slice(0, STATION_PED_VARIANTS.length);
        const luggageUpright = assets[STATION_PED_VARIANTS.length];
        const luggageFlat = assets[STATION_PED_VARIANTS.length + 1];

        for (const asset of charAssets) {
          const inst = new THREE.InstancedMesh(
            asset.geometry,
            asset.material,
            MAX_STATION_PEDS_PER_VARIANT
          );
          inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          inst.frustumCulled = false;
          inst.count = 0;
          st.pedestrianGroup.add(inst);
          st.pedestrianMeshes.push(inst);
        }

        // Statyczne walizki podróżnych rozstawione przy zadaszeniach peronowych (1 InstancedMesh na typ)
        const bagSlots: [number, number, number][] = [
          [12.4, -20.5, 0.3],
          [16.2, -7.2, -0.5],
          [12.8, 8.4, 0.8],
          [17.0, 21.0, 0.1],
        ];
        const uprightInst = new THREE.InstancedMesh(
          luggageUpright.geometry,
          luggageUpright.material,
          bagSlots.length
        );
        bagSlots.forEach(([bx, bz, rot], idx) => {
          this.scratchDummy.position.set(bx, 0, bz);
          this.scratchDummy.rotation.set(0, rot, 0);
          this.scratchDummy.scale.setScalar(1);
          this.scratchDummy.updateMatrix();
          uprightInst.setMatrixAt(idx, this.scratchDummy.matrix);
        });
        uprightInst.instanceMatrix.needsUpdate = true;
        st.pedestrianGroup.add(uprightInst);

        const flatInst = new THREE.InstancedMesh(
          luggageFlat.geometry,
          luggageFlat.material,
          2
        );
        [
          [13.4, -19.8, 0.9],
          [16.8, 9.1, -0.4],
        ].forEach(([bx, bz, rot], idx) => {
          this.scratchDummy.position.set(bx, 0, bz);
          this.scratchDummy.rotation.set(0, rot, 0);
          this.scratchDummy.scale.setScalar(1);
          this.scratchDummy.updateMatrix();
          flatInst.setMatrixAt(idx, this.scratchDummy.matrix);
        });
        flatInst.instanceMatrix.needsUpdate = true;
        st.pedestrianGroup.add(flatInst);

        st.pedestriansState = 'loaded';
        this.map.triggerRepaint();
      })
      .catch((err) => {
        console.warn(`[Railways3D] station character GLB warning (${st.def.id}):`, err);
        st.pedestriansState = 'idle';
      });
  }

  private updateStationTravelers(st: Station3DEntry, dt: number, now: number): void {
    const meshes = st.pedestrianMeshes;
    if (meshes.length === 0) return;

    this.stationPedCounts.fill(0);
    for (let i = 0; i < st.travelers.length; i++) {
      const tr = st.travelers[i];
      const slot = this.stationPedCounts[tr.variantIndex];
      if (slot >= MAX_STATION_PEDS_PER_VARIANT) continue;

      tr.z += tr.speed * dt * tr.direction;
      if (tr.z > tr.maxZ) {
        tr.z = tr.maxZ;
        tr.direction = -1;
      } else if (tr.z < tr.minZ) {
        tr.z = tr.minZ;
        tr.direction = 1;
      }

      const stridePhase = now * 0.0085 + tr.phase;
      const walkBob = Math.abs(Math.sin(stridePhase)) * 0.07;
      const strideRoll = Math.sin(stridePhase) * 0.04;
      const yaw = tr.direction > 0 ? 0 : Math.PI;

      this.scratchDummy.position.set(tr.x, walkBob, tr.z);
      this.scratchDummy.rotation.set(0, yaw, strideRoll);
      this.scratchDummy.scale.setScalar(tr.heightScale);
      this.scratchDummy.updateMatrix();

      meshes[tr.variantIndex].setMatrixAt(slot, this.scratchDummy.matrix);
      this.stationPedCounts[tr.variantIndex] = slot + 1;
    }

    for (let v = 0; v < meshes.length; v++) {
      meshes[v].count = this.stationPedCounts[v];
      meshes[v].instanceMatrix.needsUpdate = true;
    }
  }

  private sampleLocalRailPath(
    path: LocalRailPath,
    dist: number,
    out: { x: number; y: number; z: number; rotY: number; pitch: number }
  ): void {
    const pts = path.points;
    if (pts.length < 2) return;
    const clamped = Math.max(0, Math.min(path.totalLength, dist));
    let segIdx = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      if (clamped <= pts[i + 1].cumDist || i === pts.length - 2) {
        segIdx = i;
        break;
      }
    }
    const p0 = pts[segIdx];
    const p1 = pts[segIdx + 1];
    const segLen = Math.max(0.001, p1.cumDist - p0.cumDist);
    const t = Math.max(0, Math.min(1, (clamped - p0.cumDist) / segLen));
    out.x = p0.x + (p1.x - p0.x) * t;
    out.y = p0.y + (p1.y - p0.y) * t;
    out.z = p0.z + (p1.z - p0.z) * t;

    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dz = p1.z - p0.z;
    const horiz = Math.hypot(dx, dz);
    out.rotY = Math.atan2(dx, dz);
    out.pitch = horiz > 0.05 ? Math.max(-0.28, Math.min(0.28, Math.atan2(-dy, horiz))) : 0;
  }

  /**
   * Przebudowuje CIĄGŁE tory 3D (zero przerw! dokładna projekcja MercatorCoordinate + próbkowanie po długości łuku)
   * oraz przypisuje żywe wielowagonowe pociągi .glb do rzeczywistych torów widocznych w kadrze!
   */
  private rebuildVisible3DTracks(centerLng: number, centerLat: number, zoom: number): void {
    if (this.trackLoadState !== 'loaded' || this.trackInstMeshes.length === 0) return;

    const elevRaw = this.map.queryTerrainElevation([centerLng, centerLat], { exaggerated: true });
    this.trackAnchorElev = typeof elevRaw === 'number' && Number.isFinite(elevRaw) ? elevRaw : 0;
    this.trackAnchorMerc = mapboxgl.MercatorCoordinate.fromLngLat([centerLng, centerLat], this.trackAnchorElev);
    const mScale = this.trackAnchorMerc.meterInMercatorCoordinateUnits();
    const halfSpanMeters = 640;

    // Dokładna konwersja [lng, lat] -> lokalne metry 3D zgodne co do centymetra z linią wektorową Mapbox!
    const toLocalPt = (lng: number, lat: number): { x: number; y: number; z: number } => {
      const e = this.map.queryTerrainElevation([lng, lat], { exaggerated: true });
      const alt = typeof e === 'number' && Number.isFinite(e) ? e : this.trackAnchorElev;
      const mc = mapboxgl.MercatorCoordinate.fromLngLat([lng, lat], alt + 0.14);
      return {
        x: (mc.x - this.trackAnchorMerc.x) / mScale,
        y: (mc.z - this.trackAnchorMerc.z) / mScale,
        z: (mc.y - this.trackAnchorMerc.y) / mScale,
      };
    };

    const rawChains: { x: number; y: number; z: number }[][] = [];
    const seenEdgeKeys = new Set<string>();

    // 1. Pobierz wyłącznie rzeczywiste NAZIEMNE linie kolejowe z Mapbox (bez tuneli metra, bez tramwajów i bez stref makiet 3D!)
    const pushCleanChain = (chain: { x: number; y: number; z: number }[]) => {
      if (chain.length < 2) return;
      const pA = chain[0];
      const pM = chain[Math.floor(chain.length / 2)];
      const pB = chain[chain.length - 1];
      const k1 = `${Math.round(pA.x / 2)},${Math.round(pA.z / 2)}|${Math.round(pM.x / 2)},${Math.round(pM.z / 2)}|${Math.round(pB.x / 2)},${Math.round(pB.z / 2)}`;
      const k2 = `${Math.round(pB.x / 2)},${Math.round(pB.z / 2)}|${Math.round(pM.x / 2)},${Math.round(pM.z / 2)}|${Math.round(pA.x / 2)},${Math.round(pA.z / 2)}`;
      if (!seenEdgeKeys.has(k1) && !seenEdgeKeys.has(k2)) {
        seenEdgeKeys.add(k1);
        rawChains.push(chain);
      }
    };

    try {
      const railFeatures = this.map.queryRenderedFeatures({
        layers: [MAPBOX_NATIVE_RAIL_CORE_ID],
      });

      for (let f = 0; f < railFeatures.length; f++) {
        const props = railFeatures[f].properties as Record<string, unknown> | undefined;
        const structure = String(props?.structure ?? '');
        const railType = String(props?.type ?? '').toLowerCase();
        // Odrzuć tunele podziemne (metro pod Koloseum/Luwr!) oraz tramwaje miejskie jadące po ulicach!
        if (structure === 'tunnel' || EXCLUDED_URBAN_RAIL_TYPES.has(railType)) continue;

        const geom = railFeatures[f].geometry;
        const lines: number[][][] =
          geom.type === 'LineString'
            ? [geom.coordinates]
            : geom.type === 'MultiLineString'
              ? geom.coordinates
              : [];

        for (let l = 0; l < lines.length; l++) {
          const coords = lines[l];
          if (coords.length < 2) continue;
          let chain: { x: number; y: number; z: number }[] = [];
          for (let i = 0; i < coords.length; i++) {
            const lng = coords[i][0];
            const lat = coords[i][1];
            // Przerwij łańcuch torów, jeśli punkt wpada w strefę makiety 3D zabytku (np. Koloseum, Luwr, Notre-Dame)!
            if (isInsideLandmarkFootprint(lng, lat)) {
              pushCleanChain(chain);
              chain = [];
              continue;
            }
            const pt = toLocalPt(lng, lat);
            if (Math.abs(pt.x) <= halfSpanMeters * 1.35 && Math.abs(pt.z) <= halfSpanMeters * 1.35) {
              if (
                chain.length === 0 ||
                Math.hypot(pt.x - chain[chain.length - 1].x, pt.z - chain[chain.length - 1].z) > 0.5
              ) {
                chain.push(pt);
              }
            }
          }
          pushCleanChain(chain);
        }
      }
    } catch {
      // Kafelki wektorowe mogą się jeszcze doczytywać
    }

    // 2. Fallback (tylko poza strefami zabytków 3D): jeśli brak linii Mapbox w pobliżu korytarza kolejowego
    if (rawChains.length === 0 && !isInsideLandmarkFootprint(centerLng, centerLat)) {
      for (const c of this.compiledCorridors) {
        const pts = c.def.waypoints;
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = toLocalPt(pts[i][0], pts[i][1]);
          const p1 = toLocalPt(pts[i + 1][0], pts[i + 1][1]);
          const dx = p1.x - p0.x;
          const dz = p1.z - p0.z;
          const lenSq = dx * dx + dz * dz;
          if (lenSq < 1) continue;
          const tProj = Math.max(0, Math.min(1, (-p0.x * dx - p0.z * dz) / lenSq));
          const cx = p0.x + dx * tProj;
          const cz = p0.z + dz * tProj;
          if (Math.hypot(cx, cz) > halfSpanMeters) continue;
          const segLen = Math.sqrt(lenSq);
          const ux = dx / segLen;
          const uz = dz / segLen;
          rawChains.push([
            { x: cx - ux * 280, y: 0.14, z: cz - uz * 280 },
            { x: cx + ux * 280, y: 0.14, z: cz + uz * 280 },
          ]);
        }
      }
    }

    // 3. Zszyj sąsiednie odcinki polilinii (granice kafelków Mapbox!) w długie, ciągłe szlaki bez przerw
    const used = new Uint8Array(rawChains.length);
    const compiledPaths: LocalRailPath[] = [];

    for (let i = 0; i < rawChains.length; i++) {
      if (used[i]) continue;
      used[i] = 1;
      const merged = [...rawChains[i]];

      let grew = true;
      let guard = 0;
      while (grew && guard < 18) {
        grew = false;
        guard++;
        const tail = merged[merged.length - 1];
        const head = merged[0];
        for (let j = 0; j < rawChains.length; j++) {
          if (used[j]) continue;
          const cand = rawChains[j];
          const cStart = cand[0];
          const cEnd = cand[cand.length - 1];
          if (Math.hypot(tail.x - cStart.x, tail.z - cStart.z) < 6.0) {
            for (let k = 1; k < cand.length; k++) merged.push(cand[k]);
            used[j] = 1;
            grew = true;
            break;
          } else if (Math.hypot(tail.x - cEnd.x, tail.z - cEnd.z) < 6.0) {
            for (let k = cand.length - 2; k >= 0; k--) merged.push(cand[k]);
            used[j] = 1;
            grew = true;
            break;
          } else if (Math.hypot(head.x - cEnd.x, head.z - cEnd.z) < 6.0) {
            for (let k = cand.length - 2; k >= 0; k--) merged.unshift(cand[k]);
            used[j] = 1;
            grew = true;
            break;
          } else if (Math.hypot(head.x - cStart.x, head.z - cStart.z) < 6.0) {
            for (let k = 1; k < cand.length; k++) merged.unshift(cand[k]);
            used[j] = 1;
            grew = true;
            break;
          }
        }
      }

      const lPts: LocalRailPoint[] = [];
      let cum = 0;
      for (let k = 0; k < merged.length; k++) {
        if (k > 0) {
          cum += Math.hypot(merged[k].x - merged[k - 1].x, merged[k].z - merged[k - 1].z);
        }
        lPts.push({ x: merged[k].x, y: merged[k].y, z: merged[k].z, cumDist: cum });
      }
      if (cum >= 12) {
        compiledPaths.push({ points: lPts, totalLength: cum });
      }
    }

    // Sortuj od najdłuższych głównych magistral, aby limit instancji zawsze pokrywał najważniejsze tory!
    compiledPaths.sort((a, b) => b.totalLength - a.totalLength);
    this.localRailPaths = compiledPaths.slice(0, 14);

    // 4. Rozłóż segmenty toru 3D równomiernie PO DŁUGOŚCI ŁUKU (krok 8.0 m, model 8.55 m = 100% ciągłe szyny!)
    let placedCount = 0;
    for (let p = 0; p < this.localRailPaths.length && placedCount < this.MAX_TRACK_INSTANCES; p++) {
      const path = this.localRailPaths[p];
      for (
        let d = TRACK_TILE_STEP_METERS * 0.5;
        d < path.totalLength && placedCount < this.MAX_TRACK_INSTANCES;
        d += TRACK_TILE_STEP_METERS
      ) {
        this.sampleLocalRailPath(path, d, this.scratchLocalSample);
        const s = this.scratchLocalSample;
        if (Math.abs(s.x) > halfSpanMeters || Math.abs(s.z) > halfSpanMeters) continue;

        this.scratchDummy.position.set(s.x, s.y, s.z);
        this.scratchDummy.rotation.order = 'YXZ';
        this.scratchDummy.rotation.set(s.pitch, s.rotY, 0);
        this.scratchDummy.scale.set(1, 1, 1);
        this.scratchDummy.updateMatrix();
        for (let m = 0; m < this.trackInstMeshes.length; m++) {
          this.trackInstMeshes[m].setMatrixAt(placedCount, this.scratchDummy.matrix);
        }
        placedCount++;
      }
    }

    for (let m = 0; m < this.trackInstMeshes.length; m++) {
      this.trackInstMeshes[m].count = placedCount;
      this.trackInstMeshes[m].instanceMatrix.needsUpdate = true;
    }

    // 5. Przypisz lokalne składy pociągów .glb do najdłuższych ciągłych torów w kadrze (min. 65 m)!
    const eligibleIndices: number[] = [];
    for (let p = 0; p < this.localRailPaths.length; p++) {
      if (this.localRailPaths[p].totalLength >= 65) eligibleIndices.push(p);
    }

    for (let t = 0; t < this.localViewportTrains.length; t++) {
      const lt = this.localViewportTrains[t];
      if (eligibleIndices.length === 0) {
        lt.pathIndex = -1;
        for (const car of lt.cars) car.visible = false;
        continue;
      }
      const assignedPathIdx = eligibleIndices[t % eligibleIndices.length];
      const assignedPath = this.localRailPaths[assignedPathIdx];
      lt.pathIndex = assignedPathIdx;
      const frac = 0.22 + ((t * 0.27) % 0.62);
      lt.distance = assignedPath.totalLength * frac;
      lt.direction = t % 2 === 0 ? 1 : -1;
    }

    this.lastTrackRebuildCenterLng = centerLng;
    this.lastTrackRebuildCenterLat = centerLat;
    this.lastTrackRebuildZoom = zoom;
  }

  private updateLocalViewportTrains(dt: number): void {
    for (let t = 0; t < this.localViewportTrains.length; t++) {
      const lt = this.localViewportTrains[t];
      if (!lt.loaded || lt.pathIndex < 0 || lt.pathIndex >= this.localRailPaths.length) {
        for (let c = 0; c < lt.cars.length; c++) lt.cars[c].visible = false;
        continue;
      }
      const path = this.localRailPaths[lt.pathIndex];
      const trainSpan = (lt.cars.length - 1) * lt.carSpacing;
      const minD = Math.min(path.totalLength * 0.45, trainSpan + 6);
      const maxD = Math.max(minD + 1, path.totalLength - 6);

      lt.distance += lt.speedMetersPerSec * dt * lt.direction;
      if (lt.distance >= maxD) {
        lt.distance = maxD;
        lt.direction = -1;
      } else if (lt.distance <= minD) {
        lt.distance = minD;
        lt.direction = 1;
      }

      for (let c = 0; c < lt.cars.length; c++) {
        const carDist = lt.distance - c * lt.carSpacing * lt.direction;
        const carObj = lt.cars[c];
        if (carDist < 2 || carDist > path.totalLength - 2) {
          carObj.visible = false;
          continue;
        }
        this.sampleLocalRailPath(path, carDist, this.scratchLocalSample);
        const s = this.scratchLocalSample;
        carObj.visible = true;
        carObj.position.set(s.x, s.y + 0.32, s.z);
        carObj.rotation.order = 'YXZ';
        const yaw = lt.direction > 0 ? s.rotY : s.rotY + Math.PI;
        const pitch = lt.direction > 0 ? s.pitch : -s.pitch;
        carObj.rotation.set(pitch, yaw, 0);
      }
    }
  }

  public render(_gl: WebGLRenderingContext, matrix: number[]): void {
    if (!this.renderer || !this.map || this.isDestroyed) return;
    if (!this.showRailways && !this.showStations) return;

    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;

    // 1. Płynna symulacja ruchu pociągów po korytarzach (ZERO alokacji!)
    if (this.showRailways) {
      for (let i = 0; i < this.trains.length; i++) {
        const tr = this.trains[i];
        // Lekkie przyspieszenie wizualne w skali globalnej (6× w skali makro, 1× przy dużym zbliżeniu)
        const zoom = this.map.getZoom();
        const timeMult = zoom >= 14 ? 1.5 : zoom >= 10 ? 6.0 : 24.0;
        const kmStep = (tr.state.speedKmh / 3600) * dt * timeMult;
        const dp = kmStep / tr.corridor.totalKm;
        let nextP = tr.state.progress + dp * tr.state.direction;
        if (nextP >= 1) {
          nextP = 1;
          tr.state.direction = -1;
        } else if (nextP <= 0) {
          nextP = 0;
          tr.state.direction = 1;
        }
        tr.state.progress = nextP;
        sampleCorridorPoint(tr.corridor, nextP, this.scratchSample);
        tr.state.lng = this.scratchSample.lng;
        tr.state.lat = this.scratchSample.lat;
        tr.state.headingDeg =
          tr.state.direction > 0
            ? this.scratchSample.headingDeg
            : (this.scratchSample.headingDeg + 180) % 360;
      }
    }

    const zoom = this.map.getZoom();
    if (zoom < 9.5) return;

    const center = this.map.getCenter();
    const gl2 = _gl as unknown as WebGL2RenderingContext;
    const prevVao = gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl2.bindVertexArray?.(null);
    this.renderer.resetState();

    this.scratchBaseProj.fromArray(matrix);

    // 2. Renderowanie ciągłych torów 3D + lokalnych pociągów .glb jadących po tych torach (LOD zoom >= 14.2!)
    if (this.showRailways && zoom >= MIN_3D_TRACK_ZOOM) {
      if (this.trackLoadState === 'idle') {
        this.ensureTrackAssetLoaded();
      } else if (this.trackLoadState === 'loaded') {
        const movedEnough =
          Math.abs(center.lng - this.lastTrackRebuildCenterLng) > 0.0018 ||
          Math.abs(center.lat - this.lastTrackRebuildCenterLat) > 0.0018 ||
          Math.abs(zoom - this.lastTrackRebuildZoom) > 0.6;
        if (movedEnough && !this.map.isMoving()) {
          this.rebuildVisible3DTracks(center.lng, center.lat, zoom);
        }
        this.updateLocalViewportTrains(dt);
        if (this.trackInstMeshes.length > 0 && this.trackInstMeshes[0].count > 0) {
          const mScale = this.trackAnchorMerc.meterInMercatorCoordinateUnits();
          this.scratchScaleVec.set(mScale, -mScale, mScale);
          this.scratchModelMat
            .makeTranslation(this.trackAnchorMerc.x, this.trackAnchorMerc.y, this.trackAnchorMerc.z)
            .scale(this.scratchScaleVec)
            .multiply(this.scratchRotXMat);
          this.camera.projectionMatrix.copy(this.scratchBaseProj).multiply(this.scratchModelMat);
          this.renderer.render(this.trackGroup, this.camera);
        }
      }
    }

    // 3. Renderowanie dworców kolejowych 3D przy zbliżeniu zoom >= 13.5
    if (this.showStations && zoom >= 13.5) {
      for (let i = 0; i < this.stations.length; i++) {
        const st = this.stations[i];
        if (Math.abs(st.def.lng - center.lng) > 0.1 || Math.abs(st.def.lat - center.lat) > 0.1) continue;
        if (!st.modelLoaded && !st.modelLoading) {
          this.ensureStationModelLoaded(st);
          continue;
        }
        if (!st.modelLoaded) continue;

        // Ścisły LOD: pasażerowie 3D (.glb) na peronach dworca renderowani wyłącznie przy zoom >= 16.0
        if (zoom >= STATION_PED_MIN_ZOOM) {
          if (st.pedestriansState === 'idle') {
            this.ensureStationPedestriansLoaded(st);
          }
          if (st.pedestriansState === 'loaded') {
            st.pedestrianGroup.visible = true;
            if (!this.map.isMoving() && !this.map.isZooming()) {
              this.updateStationTravelers(st, dt, now);
            }
          }
        } else {
          st.pedestrianGroup.visible = false;
        }

        // Cache wysokości DEM dla statycznych dworców (zamiast odpytywać DEM 60×/sek!)
        if (!st.hasCachedElev) {
          const elev = this.map.queryTerrainElevation([st.def.lng, st.def.lat], { exaggerated: true });
          if (typeof elev === 'number' && Number.isFinite(elev)) {
            st.cachedElev = elev;
            st.hasCachedElev = true;
            st.mercOrigin = mapboxgl.MercatorCoordinate.fromLngLat([st.def.lng, st.def.lat], elev);
          }
        }
        const s = st.mercOrigin.meterInMercatorCoordinateUnits();
        this.scratchScaleVec.set(s, -s, s);
        this.scratchModelMat
          .makeTranslation(st.mercOrigin.x, st.mercOrigin.y, st.mercOrigin.z)
          .scale(this.scratchScaleVec)
          .multiply(this.scratchRotXMat);
        this.camera.projectionMatrix.copy(this.scratchBaseProj).multiply(this.scratchModelMat);
        this.renderer.render(st.group, this.camera);
      }
    }

    // 4. Renderowanie globalnych pociągów korytarzowych .glb (poprawna orientacja Math.PI - headingRad!)
    if (this.showRailways) {
      const rangeDeg = zoom >= 14 ? 0.14 : 0.85;
      const scaleBoost = zoom >= 15 ? 1.0 : zoom >= 13 ? 1.8 : 4.2;
      for (let i = 0; i < this.trains.length; i++) {
        const tr = this.trains[i];
        if (Math.abs(tr.state.lng - center.lng) > rangeDeg || Math.abs(tr.state.lat - center.lat) > rangeDeg) {
          continue;
        }
        if (!tr.modelLoaded && !tr.modelLoading) {
          this.ensureTrainModelLoaded(tr);
          continue;
        }
        if (!tr.modelLoaded) continue;

        const elev = this.map.queryTerrainElevation([tr.state.lng, tr.state.lat], { exaggerated: true });
        const alt = typeof elev === 'number' && Number.isFinite(elev) ? elev + 0.32 : 0.32;
        const origin = mapboxgl.MercatorCoordinate.fromLngLat([tr.state.lng, tr.state.lat], alt);
        const s = origin.meterInMercatorCoordinateUnits() * scaleBoost;

        tr.group.rotation.y = Math.PI - (tr.state.headingDeg * Math.PI) / 180;
        this.scratchScaleVec.set(s, -s, s);
        this.scratchModelMat
          .makeTranslation(origin.x, origin.y, origin.z)
          .scale(this.scratchScaleVec)
          .multiply(this.scratchRotXMat);
        this.camera.projectionMatrix.copy(this.scratchBaseProj).multiply(this.scratchModelMat);
        this.renderer.render(tr.group, this.camera);
      }
    }

    gl2.bindVertexArray?.(prevVao);
    requestSafeMapRepaint(this.map);
  }

  public destroy(): void {
    this.isDestroyed = true;
    if (this.onMoveHandler) {
      this.map.off('move', this.onMoveHandler);
      this.onMoveHandler = null;
    }
    if (this.onZoomHandler) {
      this.map.off('zoom', this.onZoomHandler);
      this.onZoomHandler = null;
    }
    if (this.onIdleHandler) {
      this.map.off('idle', this.onIdleHandler);
      this.onIdleHandler = null;
    }
    if (this.onClickHandler) {
      this.map.off('click', this.onClickHandler);
      this.onClickHandler = null;
    }

    this.stationMarkers.forEach((m) => m.marker.remove());
    this.stationMarkers = [];

    disposeThreeObjectTree(this.trackGroup);
    this.trackInstMeshes = [];
    this.localRailPaths = [];
    this.localViewportTrains = [];
    for (const tr of this.trains) disposeThreeObjectTree(tr.group);
    for (const st of this.stations) disposeThreeObjectTree(st.group);
    this.trains = [];
    this.stations = [];
    releaseSharedMapboxRenderer(this.renderer);
    this.renderer = null;

    try {
      if (!this.map.getStyle()) return;
      [
        RAILWAYS_3D_LAYER_ID,
        RAIL_CORRIDORS_TIES_LAYER_ID,
        RAIL_CORRIDORS_CORE_LAYER_ID,
        RAIL_CORRIDORS_GLOW_LAYER_ID,
        MAPBOX_NATIVE_RAIL_TIES_ID,
        MAPBOX_NATIVE_RAIL_CORE_ID,
      ].forEach((id) => {
        if (this.map.getLayer(id)) this.map.removeLayer(id);
      });
      if (this.map.getSource(RAIL_CORRIDORS_SOURCE_ID)) {
        this.map.removeSource(RAIL_CORRIDORS_SOURCE_ID);
      }
    } catch {
      // Mapa mogła zostać usunięta
    }
  }
}
