import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import {
  acquireSharedMapboxRenderer,
  releaseSharedMapboxRenderer,
  requestSafeMapRepaint,
} from '../utils/sharedMapboxRenderer';
import { LANDMARKS_DATA } from '../config/landmarksData';
import { CharacterAssetKey, loadBakedCharacterAsset } from '../utils/charactersGlbCache';
import {
  ALL_TRAFFIC_VEHICLE_KEYS,
  CITY_VEHICLE_POOL,
  HIGHWAY_VEHICLE_POOL,
  loadBakedVehicleAsset,
} from '../utils/vehiclesGlbCache';

export const STREET_TRAFFIC_LAYER_ID = 'terravision-street-traffic-3d';

interface RoadPathSegment {
  pointsMeters: { x: number; y: number; z: number; lng?: number; lat?: number; isBridge?: boolean }[];
  segmentLengths: number[];
  totalLength: number;
  roadClass: string;
  speedMetersPerSec: number;
  isOneWay: boolean;
  isDedicatedWalkway?: boolean;
  nextForwardPaths: number[];
  nextBackwardPaths: number[];
}

interface VehicleInstance {
  pathIndex: number;
  distanceAlongPath: number;
  direction: 1 | -1;
  laneOffsetMeters: number;
  laneSlot: number;
  speedMultiplier: number;
  vehicleTypeIndex: number;
}

interface SidewalkPedestrianInstance {
  pathIndex: number;
  distanceAlongPath: number;
  direction: 1 | -1;
  sidewalkOffsetMeters: number;
  walkSpeed: number;
  phase: number;
  variantIndex: number;
  heightScale: number;
}

const MAX_VEHICLES = 240;
const MAX_VEHICLES_PER_TYPE = 96;
const MAX_SIDEWALK_PEDESTRIANS = 72;
const MIN_TRAFFIC_ZOOM = 12.8;
const MIN_3D_VEHICLE_ZOOM = 14.5;
const MIN_PEDESTRIAN_ZOOM = 16.0;

const STREET_PED_VARIANTS: CharacterAssetKey[] = [
  'female-a',
  'male-a',
  'female-b',
  'male-c',
  'female-e',
  'male-f',
];
const MAX_PEDS_PER_VARIANT = Math.ceil(MAX_SIDEWALK_PEDESTRIANS / STREET_PED_VARIANTS.length) + 4;

/**
 * Strefy całkowicie wyłączone z ruchu samochodowego (wyspy piesze, stanowiska archeologiczne,
 * dzikie parki narodowe, mosty z nakładką 3D GLB nad wodą i płyty deptaków wokół pomników):
 * [lng, lat, radiusDegrees]
 */
const CAR_FREE_EXCLUSION_ZONES: [number, number, number][] = [
  [-74.0445, 40.6892, 0.0065], // Liberty Island (Statua Wolności) — wyspa w 100% bez ruchu kołowego
  [-74.0396, 40.6995, 0.0055], // Ellis Island
  [116.0169, 40.3542, 0.0055], // Wielki Mur Chiński (grzbiet górski Badaling)
  [-72.5450, -13.1631, 0.0080], // Machu Picchu (tarasy inkaskie w Andach)
  [35.4517, 30.3222, 0.0075],  // Petra (wąwóz Siq i Al-Chazna)
  [-88.5678, 20.6843, 0.0065], // Chichén Itzá (strefa archeologiczna)
  [31.1342, 29.9792, 0.0055],  // Płaskowyż Piramid w Gizie
  [78.0421, 27.1751, 0.0042],  // Ogrody Tadż Mahal
  [-110.8382, 44.5250, 0.0060], // Yellowstone Grand Prismatic kładki
  [-112.1129, 36.0544, 0.0060], // Wielki Kanion (szlak krawędziowy)
  [34.8333, -2.3333, 0.0150],   // Serengeti
  [23.8622, 52.7228, 0.0070],   // Rezerwat Ścisły Białowieskiego Parku Narodowego
  [-116.2167, 51.4167, 0.0055], // Jezioro Lake Louise (szlak brzegowy)
  [147.6992, -18.2871, 0.0200], // Wielka Rafa Koralowa
  [15.4914, 78.2356, 0.0065],   // Globalny Bank Nasion Svalbard
  [-58.4714, -62.1597, 0.0120], // Stacja Antarktyczna im. H. Arctowskiego
  [151.2153, -33.8568, 0.0022], // Cypel Bennelong Point (deptak wokół Opery w Sydney)
  // Wnętrza i obrysy miejskich zabytków 3D .glb oraz ogrodów (ulice obwodowe na zewnątrz pozostają czynne!)
  [2.3364, 48.8608, 0.0014],    // Luwr (dziedziniec Cour Napoléon / Piramida i skrzydła pałacu)
  [2.3335, 48.8614, 0.0011],    // Luwr (skrzydło zachodnie i Łuk Karuzeli)
  [2.3318, 48.8618, 0.0009],    // Luwr (zachodnie pawilony Marsan/Flore i przejazd podziemny)
  [2.3385, 48.8604, 0.0010],    // Luwr (Cour Carrée — dziedziniec wschodni)
  [2.2945, 48.8583, 0.0013],    // Wieża Eiffla (plac pod filarami)
  [12.4922, 41.8902, 0.0011],   // Koloseum (wnętrze amfiteatru)
  [-0.1246, 51.4993, 0.0008],   // Big Ben / Pałac Westminsterski
  [55.2742, 25.1972, 0.0013],   // Burj Khalifa i basen fontann
  [2.1743, 41.4036, 0.0009],    // Sagrada Família (wnętrze bazyliki)
  [-0.1269, 51.5194, 0.0011],   // British Museum (Great Court)
  [-73.9590, 40.7830, 0.0005],  // Muzeum Guggenheima NYC
  [-43.2105, -22.9519, 0.0015], // Statua Chrystusa Zbawiciela (platforma szczytowa Corcovado)
  [19.9355, 50.0540, 0.0016],   // Wzgórze Wawelskie i dziedziniec Zamku Królewskiego
  [21.0067, 52.2318, 0.0014],   // Pałac Kultury i Nauki (płyta i tarasy)
  [-2.9340, 43.2687, 0.0010],   // Muzeum Guggenheima w Bilbao
  [4.8852, 52.3600, 0.0009],    // Rijksmuseum (przejazd rowerowo-pieszy przez środek gmachu)
  [12.4536, 41.9065, 0.0014],   // Muzea Watykańskie / Dziedziniec Szyszki
  [23.7257, 37.9715, 0.0022],   // Akropol Ateński (Partenon)
  [103.8670, 13.4125, 0.0045],  // Angkor Wat (kompleks świątynny)
  [2.1155, 48.8049, 0.0038],    // Ogrody Wersalu (partery i Basen Apollina)
  [136.6626, 36.5621, 0.0022],  // Ogród Kenroku-en
  [103.8636, 1.2816, 0.0025],   // Gardens by the Bay (Supertree Grove)
];

const GLB_LANDMARK_COORDS: [number, number][] = LANDMARKS_DATA.filter((l) => Boolean(l.glbUrl)).map(
  (l) => [l.lng, l.lat]
);

function isInsideCarFreeZone(lng: number, lat: number): boolean {
  for (let i = 0; i < CAR_FREE_EXCLUSION_ZONES.length; i++) {
    const [zLng, zLat, r] = CAR_FREE_EXCLUSION_ZONES[i];
    if (Math.abs(lng - zLng) <= r && Math.abs(lat - zLat) <= r) {
      const dist = Math.hypot(lng - zLng, lat - zLat);
      if (dist <= r) return true;
    }
  }
  return false;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class StreetTraffic3DLayer implements mapboxgl.CustomLayerInterface {
  public id = STREET_TRAFFIC_LAYER_ID;
  public type: 'custom' = 'custom';
  public renderingMode: '3d' = '3d';

  private map: mapboxgl.Map | null = null;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private renderer: THREE.WebGLRenderer | null = null;

  // Pojazdy 3D wyłącznie z lokalnych modeli Kenney Car Kit .glb (1 InstancedMesh na typ auta, LOD zoom >= 14.5)
  private vehicleTypeMeshes: THREE.InstancedMesh[] = [];
  private vehicleAssetsState: 'idle' | 'loading' | 'loaded' = 'idle';
  private vehicleTypeCounts = new Int32Array(ALL_TRAFFIC_VEHICLE_KEYS.length);

  // Lekkie punkty świetlne reflektorów/świateł tylnych z daleka (LOD 12.8 <= zoom < 14.5, 1 draw call!)
  private distantLightsPoints!: THREE.Points;
  private distantLightPositions = new Float32Array(MAX_VEHICLES * 2 * 3);
  private distantLightColors = new Float32Array(MAX_VEHICLES * 2 * 3);

  // Piesi 3D wyłącznie z lokalnych modeli Kenney Mini Characters .glb (InstancedMesh per wariant, 0 kości na klatkę!)
  private pedestrianVariantMeshes: THREE.InstancedMesh[] = [];
  private pedestrianAssetsState: 'idle' | 'loading' | 'loaded' = 'idle';
  private pedestrianVariantCounts = new Int32Array(STREET_PED_VARIANTS.length);
  private isDestroyed = false;

  private originLng = 21.0085;
  private originLat = 52.2308;
  private originMerc = mapboxgl.MercatorCoordinate.fromLngLat([21.0085, 52.2308], 0);
  private mercScale = this.originMerc.meterInMercatorCoordinateUnits();

  private roadPaths: RoadPathSegment[] = [];
  private pedestrianPaths: RoadPathSegment[] = [];
  private vehicles: VehicleInstance[] = [];
  private pedestrians: SidewalkPedestrianInstance[] = [];
  private activeVehicleCount = 0;
  private isVisible = true;
  private pedestriansVisible = true;
  private lastFrameTime = performance.now();
  private lastExtractCenter: [number, number] | null = null;
  private lastExtractZoom = 0;
  private lastExtractTimestamp = 0;
  private lastHadMissingTerrain = false;
  private missingTerrainRetries = 0;
  private tempPrevDists = new Float64Array(MAX_VEHICLES);
  private tempWrappedFlags = new Uint8Array(MAX_VEHICLES);
  private laneBuckets = new Map<number, number[]>();
  private pathOccupancy = new Uint16Array(512);

  private dummyObj = new THREE.Object3D();
  private scratchProjMat = new THREE.Matrix4();
  private scratchLocalMat = new THREE.Matrix4();
  private scratchScaleVec = new THREE.Vector3();
  private onMoveEndHandler: (() => void) | null = null;
  private onZoomEndHandler: (() => void) | null = null;
  private onIdleHandler: (() => void) | null = null;
  private onSourceDataHandler: ((e: mapboxgl.MapSourceDataEvent) => void) | null = null;

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.buildInstancedMeshes();
  }

  private buildInstancedMeshes(): void {
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.85);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 2.3);
    dirLight.position.set(80, -80, 220);
    this.scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.9);
    fillLight.position.set(-100, 110, 120);
    this.scene.add(fillLight);

    // Lekki fallback świetlny dla oddalonego widoku (12.8 <= zoom < 14.5): białe reflektory + czerwone światła tylne
    for (let i = 0; i < MAX_VEHICLES; i++) {
      const hIdx = i * 6;
      // Reflektor przedni (ciepła biel)
      this.distantLightColors[hIdx] = 1.0;
      this.distantLightColors[hIdx + 1] = 0.96;
      this.distantLightColors[hIdx + 2] = 0.82;
      // Światło tylne (rubinowa czerwień)
      this.distantLightColors[hIdx + 3] = 1.0;
      this.distantLightColors[hIdx + 4] = 0.22;
      this.distantLightColors[hIdx + 5] = 0.18;
    }

    const ptsGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.distantLightPositions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    ptsGeo.setAttribute('position', posAttr);
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(this.distantLightColors, 3));
    ptsGeo.setDrawRange(0, 0);

    const ptsMat = new THREE.PointsMaterial({
      size: 4.5,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.distantLightsPoints = new THREE.Points(ptsGeo, ptsMat);
    this.distantLightsPoints.frustumCulled = false;
    this.scene.add(this.distantLightsPoints);
  }

  /**
   * Leniwe, jednorazowe ładowanie lokalnych modeli Kenney Car Kit (.glb) po 1 InstancedMesh na typ pojazdu
   * — uruchamiane dopiero przy zbliżeniu (zoom >= 14.5).
   */
  private ensureVehicleGlbMeshesLoaded(): void {
    if (this.vehicleAssetsState !== 'idle' || this.isDestroyed) return;
    this.vehicleAssetsState = 'loading';
    Promise.all(ALL_TRAFFIC_VEHICLE_KEYS.map((key) => loadBakedVehicleAsset(key, 'zUp')))
      .then((assets) => {
        if (this.isDestroyed) return;
        for (const asset of assets) {
          const inst = new THREE.InstancedMesh(
            asset.geometry,
            asset.material,
            MAX_VEHICLES_PER_TYPE
          );
          inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          inst.frustumCulled = false;
          inst.count = 0;
          this.scene.add(inst);
          this.vehicleTypeMeshes.push(inst);
        }
        this.vehicleAssetsState = 'loaded';
        this.map?.triggerRepaint();
      })
      .catch((err) => {
        console.warn('[StreetTraffic3D] vehicle GLB load warning:', err);
        this.vehicleAssetsState = 'idle';
      });
  }

  /**
   * Leniwe jednorazowe ładowanie lokalnych modeli Kenney Mini Characters (.glb) do lekkich InstancedMesh
   * — uruchamiane wyłącznie przy dużym zbliżeniu na miasto (zoom >= 16).
   */
  private ensurePedestrianGlbMeshesLoaded(): void {
    if (this.pedestrianAssetsState !== 'idle' || this.isDestroyed) return;
    this.pedestrianAssetsState = 'loading';
    Promise.all(
      STREET_PED_VARIANTS.map((key) => loadBakedCharacterAsset(key, 1.75, 'zUp'))
    )
      .then((assets) => {
        if (this.isDestroyed) return;
        for (const asset of assets) {
          const inst = new THREE.InstancedMesh(
            asset.geometry,
            asset.material,
            MAX_PEDS_PER_VARIANT
          );
          inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          inst.frustumCulled = false;
          inst.count = 0;
          this.scene.add(inst);
          this.pedestrianVariantMeshes.push(inst);
        }
        this.pedestrianAssetsState = 'loaded';
        this.map?.triggerRepaint();
      })
      .catch((err) => {
        console.warn('[StreetTraffic3D] character GLB load warning:', err);
        this.pedestrianAssetsState = 'idle';
      });
  }

  public onAdd(map: mapboxgl.Map, gl: WebGLRenderingContext): void {
    this.map = map;
    this.renderer = acquireSharedMapboxRenderer(map.getCanvas(), gl);

    const triggerExtraction = () => {
      if (!this.map) return;
      if (this.map.getZoom() >= MIN_TRAFFIC_ZOOM) {
        this.extractRoadsFromMap(false);
      } else {
        this.activeVehicleCount = 0;
      }
    };

    this.onMoveEndHandler = triggerExtraction;
    this.onZoomEndHandler = triggerExtraction;
    this.onIdleHandler = () => {
      if (!this.map || this.map.getZoom() < MIN_TRAFFIC_ZOOM) return;
      if (this.roadPaths.length === 0 && Date.now() - this.lastExtractTimestamp > 900) {
        this.extractRoadsFromMap(true);
      } else if (this.lastHadMissingTerrain && this.missingTerrainRetries < 6) {
        this.missingTerrainRetries++;
        this.refreshTerrainHeightsOnly();
      }
    };
    this.onSourceDataHandler = (e: mapboxgl.MapSourceDataEvent) => {
      if (
        e.sourceId === 'composite' &&
        e.isSourceLoaded &&
        this.map &&
        this.map.getZoom() >= MIN_TRAFFIC_ZOOM &&
        this.roadPaths.length === 0 &&
        Date.now() - this.lastExtractTimestamp > 900
      ) {
        this.extractRoadsFromMap(true);
      }
    };

    map.on('moveend', this.onMoveEndHandler);
    map.on('zoomend', this.onZoomEndHandler);
    map.on('idle', this.onIdleHandler);
    map.on('sourcedata', this.onSourceDataHandler);

    if (map.getZoom() >= MIN_TRAFFIC_ZOOM) {
      this.extractRoadsFromMap(true);
    }
  }

  private getTerrainElevation(
    lng: number,
    lat: number,
    elevationCache?: Map<string, number>
  ): number {
    const key = `${lng.toFixed(5)}_${lat.toFixed(5)}`;
    if (elevationCache && elevationCache.has(key)) {
      return elevationCache.get(key)!;
    }
    let elev = 0;
    try {
      const raw = this.map?.queryTerrainElevation([lng, lat], { exaggerated: true });
      if (typeof raw === 'number' && Number.isFinite(raw)) {
        elev = raw;
      } else if (this.map?.getTerrain()) {
        this.lastHadMissingTerrain = true;
      }
    } catch {
      elev = 0;
    }
    if (elevationCache) {
      elevationCache.set(key, elev);
    }
    return elev;
  }

  private isOnGoldenGateDeckCorridor(lng: number, lat: number): boolean {
    let bridgeCenterLng = -122.4785624 - 0.1174 * (lat - 37.8197586);
    // Uwzględnij łuk dojazdowy na północy (Marin w lewo/zachód) i południu (Presidio w prawo/wschód)
    if (lat > 37.8296) {
      const t = Math.min(1, (lat - 37.8296) / 0.0029);
      bridgeCenterLng -= 0.00072 * t * t;
    } else if (lat < 37.8098) {
      const t = Math.min(1, (37.8098 - lat) / 0.0020);
      bridgeCenterLng += 0.00058 * t * t;
    }
    return lat >= 37.8075 && lat <= 37.8327 && Math.abs(lng - bridgeCenterLng) <= 0.00125;
  }

  private getGoldenGateBridgeDeckAltitude(
    lng: number,
    lat: number,
    terrainElev: number,
    isBridge: boolean
  ): number {
    if (!isBridge || !this.isOnGoldenGateDeckCorridor(lng, lat)) {
      return terrainElev;
    }
    // Dokładny profil wysokości jezdni Q44440/model.glb (w skali 1:1 przy exaggeration = 1.0):
    // 74.65 m na przęsłach wiszących, 72.0 m przy przyczółku północnym Marin (lat ~37.8324), 68.5 m przy Presidio (lat ~37.8080)
    let deckElev = 74.75;
    if (lat > 37.8296) {
      const t = smoothstep(37.8296, 37.8325, lat);
      deckElev = 74.75 + (72.1 - 74.75) * t;
    } else if (lat < 37.8098) {
      const t = smoothstep(37.8098, 37.8079, lat);
      deckElev = 74.75 + (68.6 - 74.75) * t;
    }

    let blend = 1.0;
    if (lat < 37.8086) {
      blend = smoothstep(37.8075, 37.8086, lat);
    } else if (lat > 37.8318) {
      blend = 1.0 - smoothstep(37.8318, 37.8327, lat);
    }
    return terrainElev + (Math.max(terrainElev, deckElev) - terrainElev) * blend;
  }

  private refreshTerrainHeightsOnly(): void {
    if (!this.map || this.roadPaths.length === 0) return;
    const elevationCache = new Map<string, number>();
    this.lastHadMissingTerrain = false;

    const updateList = (paths: RoadPathSegment[]) => {
      for (const path of paths) {
        for (const pt of path.pointsMeters) {
          if (pt.lng === undefined || pt.lat === undefined) continue;
          const rawElev = this.getTerrainElevation(pt.lng, pt.lat, elevationCache);
          const elev = this.getGoldenGateBridgeDeckAltitude(
            pt.lng,
            pt.lat,
            rawElev,
            Boolean(pt.isBridge)
          );
          const merc = mapboxgl.MercatorCoordinate.fromLngLat([pt.lng, pt.lat], elev + 0.06);
          pt.z = (merc.z - this.originMerc.z) / this.mercScale;
        }
      }
    };

    updateList(this.roadPaths);
    updateList(this.pedestrianPaths);
  }

  private lngLatToLocalMeters(
    lng: number,
    lat: number,
    elevationCache?: Map<string, number>,
    isBridge = false
  ): { x: number; y: number; z: number; lng: number; lat: number; isBridge: boolean } {
    // Identyczna transformacja MercatorCoordinate.fromLngLat(..., altitude) jak w potoku renderingu Three.js -> Mapbox
    const rawElev = this.getTerrainElevation(lng, lat, elevationCache);
    const elev = this.getGoldenGateBridgeDeckAltitude(lng, lat, rawElev, isBridge);
    const merc = mapboxgl.MercatorCoordinate.fromLngLat([lng, lat], elev + 0.06);

    return {
      x: (merc.x - this.originMerc.x) / this.mercScale,
      y: (this.originMerc.y - merc.y) / this.mercScale,
      z: (merc.z - this.originMerc.z) / this.mercScale,
      lng,
      lat,
      isBridge,
    };
  }

  private getSpeedForClass(roadClass: string): number {
    switch (roadClass) {
      case 'motorway':
      case 'motorway_link':
        return 26.0;
      case 'trunk':
      case 'trunk_link':
      case 'primary':
      case 'primary_link':
        return 19.0;
      case 'secondary':
      case 'secondary_link':
      case 'tertiary':
      case 'tertiary_link':
        return 14.5;
      default:
        return 11.0;
    }
  }

  /**
   * Łączy sąsiadujące ze sobą odcinki dróg o wspólnym kierunku i wysokości DEM w długie arterie,
   * eliminując przeskoki po przekątnej przez górskie zbocza i skrzyżowania.
   */
  private stitchAndConnectPaths(rawPaths: RoadPathSegment[]): RoadPathSegment[] {
    if (rawPaths.length <= 1) return rawPaths;

    const used = new Array(rawPaths.length).fill(false);
    const stitched: RoadPathSegment[] = [];

    for (let i = 0; i < rawPaths.length; i++) {
      if (used[i]) continue;
      used[i] = true;

      const currentPts = [...rawPaths[i].pointsMeters];
      const currentLens = [...rawPaths[i].segmentLengths];
      let currentTotal = rawPaths[i].totalLength;
      const roadClass = rawPaths[i].roadClass;
      const isOneWay = rawPaths[i].isOneWay;

      // Łącz wyłącznie bezpośrednio styczne końce tego samego korytarza (< 3.2 m i zbliżone Z)
      let extended = true;
      let chainGuard = 0;
      while (extended && chainGuard < 8 && currentTotal < 1800) {
        extended = false;
        chainGuard++;
        const tail = currentPts[currentPts.length - 1];
        const prevTail = currentPts[currentPts.length - 2];
        const tailDx = tail.x - prevTail.x;
        const tailDy = tail.y - prevTail.y;
        const tailLen = Math.max(0.001, Math.hypot(tailDx, tailDy));

        let bestIdx = -1;
        let bestDist = 3.2;

        for (let j = 0; j < rawPaths.length; j++) {
          if (used[j]) continue;
          const cand = rawPaths[j];
          if (cand.isOneWay !== isOneWay || cand.roadClass !== roadClass) continue;
          const candHead = cand.pointsMeters[0];
          const d = Math.hypot(candHead.x - tail.x, candHead.y - tail.y);
          if (d < bestDist && Math.abs(candHead.z - tail.z) < 4.0) {
            const candNext = cand.pointsMeters[1];
            const cDx = candNext.x - candHead.x;
            const cDy = candNext.y - candHead.y;
            const cLen = Math.max(0.001, Math.hypot(cDx, cDy));
            const cosAngle = (tailDx * cDx + tailDy * cDy) / (tailLen * cLen);
            if (cosAngle > 0.88) {
              bestDist = d;
              bestIdx = j;
            }
          }
        }

        if (bestIdx !== -1) {
          used[bestIdx] = true;
          const cand = rawPaths[bestIdx];
          const candHead = cand.pointsMeters[0];
          const bridgeDist = Math.hypot(candHead.x - tail.x, candHead.y - tail.y);
          if (bridgeDist >= 0.8) {
            currentPts.push(candHead);
            currentLens.push(bridgeDist);
            currentTotal += bridgeDist;
          }
          for (let k = 1; k < cand.pointsMeters.length; k++) {
            const pt = cand.pointsMeters[k];
            const prev = currentPts[currentPts.length - 1];
            const segD = Math.hypot(pt.x - prev.x, pt.y - prev.y);
            if (segD >= 0.8) {
              currentPts.push(pt);
              currentLens.push(segD);
              currentTotal += segD;
            }
          }
          extended = true;
        }
      }

      stitched.push({
        pointsMeters: currentPts,
        segmentLengths: currentLens,
        totalLength: currentTotal,
        roadClass,
        speedMetersPerSec: rawPaths[i].speedMetersPerSec,
        isOneWay,
        nextForwardPaths: [],
        nextBackwardPaths: [],
      });
    }

    // Graf przejść na skrzyżowaniach wyłącznie przy realnym styku jezdni (< 3.8 m), wspólnej wysokości i zgodnym kierunku
    for (let i = 0; i < stitched.length; i++) {
      const a = stitched[i];
      const aStart = a.pointsMeters[0];
      const aNextStart = a.pointsMeters[1];
      const aPrevEnd = a.pointsMeters[a.pointsMeters.length - 2];
      const aEnd = a.pointsMeters[a.pointsMeters.length - 1];

      const aEndDx = aEnd.x - aPrevEnd.x;
      const aEndDy = aEnd.y - aPrevEnd.y;
      const aEndLen = Math.max(0.001, Math.hypot(aEndDx, aEndDy));

      const aStartDx = aStart.x - aNextStart.x;
      const aStartDy = aStart.y - aNextStart.y;
      const aStartLen = Math.max(0.001, Math.hypot(aStartDx, aStartDy));

      for (let j = 0; j < stitched.length; j++) {
        if (i === j) continue;
        const b = stitched[j];
        const bStart = b.pointsMeters[0];
        const bNextStart = b.pointsMeters[1];
        const bPrevEnd = b.pointsMeters[b.pointsMeters.length - 2];
        const bEnd = b.pointsMeters[b.pointsMeters.length - 1];

        if (
          Math.hypot(aEnd.x - bStart.x, aEnd.y - bStart.y) < 3.8 &&
          Math.abs(aEnd.z - bStart.z) < 3.5
        ) {
          const bDx = bNextStart.x - bStart.x;
          const bDy = bNextStart.y - bStart.y;
          const bLen = Math.max(0.001, Math.hypot(bDx, bDy));
          const cosF = (aEndDx * bDx + aEndDy * bDy) / (aEndLen * bLen);
          if (cosF > 0.50) {
            a.nextForwardPaths.push(j);
          }
        }

        if (
          !a.isOneWay &&
          !b.isOneWay &&
          Math.hypot(aStart.x - bEnd.x, aStart.y - bEnd.y) < 3.8 &&
          Math.abs(aStart.z - bEnd.z) < 3.5
        ) {
          const bBackDx = bPrevEnd.x - bEnd.x;
          const bBackDy = bPrevEnd.y - bEnd.y;
          const bBackLen = Math.max(0.001, Math.hypot(bBackDx, bBackDy));
          const cosB = (aStartDx * bBackDx + aStartDy * bBackDy) / (aStartLen * bBackLen);
          if (cosB > 0.50) {
            a.nextBackwardPaths.push(j);
          }
        }
      }
    }

    return stitched;
  }

  public extractRoadsFromMap(force = false): void {
    if (!this.map) return;

    const zoom = this.map.getZoom();
    if (zoom < MIN_TRAFFIC_ZOOM) {
      this.activeVehicleCount = 0;
      return;
    }

    const center = this.map.getCenter();
    // Strefy bez ruchu (wyspy, mosty GLB, stanowiska archeologiczne) są wycinane per-wierzchołek
    // w processCoordinateChain, dzięki czemu ruch na sąsiednich ulicach pozostaje aktywny.

    // Podczas dalszego przybliżania w tym samym miejscu (zoom >= lastExtractZoom) NIE resetujemy sieci dróg ani pozycji aut!
    // Ponowna ekstrakcja następuje tylko po przesunięciu kamery > ~450 m, znacznym oddaleniu lub gdy sieć jest pusta.
    const distMoved = this.lastExtractCenter
      ? Math.hypot(center.lng - this.lastExtractCenter[0], center.lat - this.lastExtractCenter[1])
      : Infinity;
    const zoomedOutSignificantly = this.lastExtractZoom - zoom > 1.25;

    if (
      !force &&
      this.lastExtractCenter &&
      this.roadPaths.length > 0 &&
      !zoomedOutSignificantly &&
      distMoved < 0.0042
    ) {
      return;
    }

    this.originLng = center.lng;
    this.originLat = center.lat;
    this.originMerc = mapboxgl.MercatorCoordinate.fromLngLat([this.originLng, this.originLat], 0);
    this.mercScale = this.originMerc.meterInMercatorCoordinateUnits();
    this.lastExtractCenter = [center.lng, center.lat];
    this.lastExtractZoom = zoom;
    this.lastExtractTimestamp = Date.now();

    let features: mapboxgl.GeoJSONFeature[] = [];
    try {
      features = this.map.querySourceFeatures('composite', {
        sourceLayer: 'road',
      });
    } catch {
      features = [];
    }

    // Wyłącznie prawdziwe jezdnie samochodowe w tym drogi afrykańskie ('unclassified'), BEZ ścieżek i deptaków ('street_limited')
    const allowedVehicleClasses = new Set([
      'motorway',
      'motorway_link',
      'trunk',
      'trunk_link',
      'primary',
      'primary_link',
      'secondary',
      'secondary_link',
      'tertiary',
      'tertiary_link',
      'street',
      'residential',
      'unclassified',
    ]);

    // Wyklucz wszystkie podtypy piesze, mola, ścieżki parkowe, schody i drogi wewnętrzne
    const forbiddenRoadTypes = new Set([
      'pedestrian',
      'footway',
      'path',
      'steps',
      'corridor',
      'pier',
      'platform',
      'track',
      'service',
      'alley',
      'driveway',
      'parking_aisle',
      'cycleway',
      'bridleway',
      'construction',
      'ferry',
      'golf',
    ]);

    const rawPaths: RoadPathSegment[] = [];
    const rawPedPaths: RoadPathSegment[] = [];
    const seenSegmentKeys = new Set<string>();
    const elevationCache = new Map<string, number>();
    this.lastHadMissingTerrain = false;
    this.missingTerrainRetries = 0;
    const radiusLng = 0.015;
    const radiusLat = 0.012;
    const isNearGoldenGate =
      Math.abs(this.originLng - -122.4785) < 0.025 &&
      Math.abs(this.originLat - 37.8197) < 0.025;

    // Wielokąty wody w obszarze ekstrakcji — piesi nigdy nie mogą pojawić się na wodzie
    const waterPolys: { bbox: [number, number, number, number]; rings: number[][][] }[] = [];
    try {
      const waterFeats = this.map.querySourceFeatures('composite', { sourceLayer: 'water' });
      for (const wf of waterFeats) {
        const g = wf.geometry;
        if (!g) continue;
        const polys: number[][][][] =
          g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
        for (const rings of polys) {
          if (!rings[0] || rings[0].length < 4) continue;
          let minX = Infinity;
          let minY = Infinity;
          let maxX = -Infinity;
          let maxY = -Infinity;
          for (const [x, y] of rings[0]) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
          if (
            maxX < this.originLng - radiusLng ||
            minX > this.originLng + radiusLng ||
            maxY < this.originLat - radiusLat ||
            minY > this.originLat + radiusLat
          ) {
            continue;
          }
          waterPolys.push({ bbox: [minX, minY, maxX, maxY], rings });
        }
      }
    } catch {
      // brak warstwy wody w stylu — pomijamy weryfikację
    }

    const isOverWater = (lng: number, lat: number): boolean => {
      for (const wp of waterPolys) {
        const [minX, minY, maxX, maxY] = wp.bbox;
        if (lng < minX || lng > maxX || lat < minY || lat > maxY) continue;
        let inside = false;
        for (const ring of wp.rings) {
          for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const xi = ring[i][0];
            const yi = ring[i][1];
            const xj = ring[j][0];
            const yj = ring[j][1];
            if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi) {
              inside = !inside;
            }
          }
        }
        if (inside) return true;
      }
      return false;
    };

    const flushSubSegment = (
      pts: { x: number; y: number; z: number; lng?: number; lat?: number; isBridge?: boolean }[],
      segLengths: number[],
      totalLen: number,
      roadClass: string,
      isOneWay: boolean,
      minLen: number,
      sink: RoadPathSegment[],
      isDedicatedWalkway = false
    ) => {
      if (pts.length >= 2 && totalLen >= minLen) {
        const pStart = pts[0];
        const pMid = pts[Math.floor(pts.length / 2)];
        const pEnd = pts[pts.length - 1];
        const aKey = `${Math.round(pStart.x)},${Math.round(pStart.y)}`;
        const mKey = `${Math.round(pMid.x)},${Math.round(pMid.y)}`;
        const bKey = `${Math.round(pEnd.x)},${Math.round(pEnd.y)}`;
        const prefix = isDedicatedWalkway ? `ped:${roadClass}` : roadClass;
        const canonicalKey =
          aKey <= bKey ? `${prefix}|${aKey}|${mKey}|${bKey}` : `${prefix}|${bKey}|${mKey}|${aKey}`;
        if (seenSegmentKeys.has(canonicalKey)) return;
        seenSegmentKeys.add(canonicalKey);

        sink.push({
          pointsMeters: [...pts],
          segmentLengths: [...segLengths],
          totalLength: totalLen,
          roadClass,
          speedMetersPerSec: this.getSpeedForClass(roadClass),
          isOneWay,
          isDedicatedWalkway,
          nextForwardPaths: [],
          nextBackwardPaths: [],
        });
      }
    };

    const processCoordinateChain = (
      coords: number[][],
      roadClass: string,
      isOneWay: boolean,
      minLen: number,
      sink: RoadPathSegment[],
      options: { isDedicatedWalkway?: boolean; skipWaterCheck?: boolean; isBridge?: boolean } = {}
    ) => {
      if (coords.length < 2) return;

      // Zagęść długie odcinki (np. 1.28 km przęsło mostu Golden Gate) w przestrzeni (lng, lat) przed filtracją granic
      const expandedCoords: number[][] = [coords[0]];
      for (let i = 1; i < coords.length; i++) {
        const [pLng, pLat] = coords[i - 1];
        const [cLng, cLat] = coords[i];
        const degSpan = Math.hypot(cLng - pLng, cLat - pLat);
        if (degSpan > 0.00025) {
          const steps = Math.min(180, Math.ceil(degSpan / 0.00025));
          for (let s = 1; s < steps; s++) {
            const frac = s / steps;
            expandedCoords.push([pLng + (cLng - pLng) * frac, pLat + (cLat - pLat) * frac]);
          }
        }
        expandedCoords.push(coords[i]);
      }

      let pts: { x: number; y: number; z: number; lng?: number; lat?: number; isBridge?: boolean }[] = [];
      let segLengths: number[] = [];
      let totalLen = 0;

      for (let i = 0; i < expandedCoords.length; i++) {
        const [lng, lat] = expandedCoords[i];
        const onGoldenGateCorridor = Boolean(options.isBridge) && this.isOnGoldenGateDeckCorridor(lng, lat);
        const inBounds =
          Math.abs(lng - this.originLng) <= radiusLng &&
          Math.abs(lat - this.originLat) <= radiusLat &&
          !isInsideCarFreeZone(lng, lat) &&
          (options.skipWaterCheck || onGoldenGateCorridor || !isOverWater(lng, lat));

        if (!inBounds) {
          flushSubSegment(pts, segLengths, totalLen, roadClass, isOneWay, minLen, sink, options.isDedicatedWalkway);
          pts = [];
          segLengths = [];
          totalLen = 0;
          continue;
        }

        const pt = this.lngLatToLocalMeters(lng, lat, elevationCache, onGoldenGateCorridor);
        if (pts.length > 0) {
          const prev = pts[pts.length - 1];
          const d = Math.hypot(pt.x - prev.x, pt.y - prev.y);
          if (d < 0.6 && i < expandedCoords.length - 1) continue;
          if (d > 450) {
            flushSubSegment(pts, segLengths, totalLen, roadClass, isOneWay, minLen, sink, options.isDedicatedWalkway);
            pts = [pt];
            segLengths = [];
            totalLen = 0;
            continue;
          }

          segLengths.push(d);
          totalLen += d;
        }
        pts.push(pt);
      }

      flushSubSegment(pts, segLengths, totalLen, roadClass, isOneWay, minLen, sink, options.isDedicatedWalkway);
    };

    const dedicatedWalkwayClasses = new Set(['pedestrian', 'street_limited', 'path']);
    const dedicatedWalkwayTypes = new Set(['pedestrian', 'footway', 'living_street', 'sidewalk']);
    const sidewalkStreetClasses = new Set(['street', 'residential']);

    // Zweryfikowane centra zabudowy miejskiej w obszarze ekstrakcji — brak pieszych na pustych polach i wiejskich drogach
    const buildingCentersMeters: { x: number; y: number }[] = [];
    try {
      const buildingFeats = this.map.querySourceFeatures('composite', { sourceLayer: 'building' });
      for (const bf of buildingFeats) {
        const bg = bf.geometry;
        if (!bg || (bg.type !== 'Polygon' && bg.type !== 'MultiPolygon')) continue;
        const firstRing = bg.type === 'Polygon' ? bg.coordinates[0] : bg.coordinates[0]?.[0];
        if (!firstRing || firstRing.length < 3) continue;
        const [bLng, bLat] = firstRing[0];
        if (
          Math.abs(bLng - this.originLng) > radiusLng ||
          Math.abs(bLat - this.originLat) > radiusLat
        ) {
          continue;
        }
        const bMerc = mapboxgl.MercatorCoordinate.fromLngLat([bLng, bLat], 0);
        buildingCentersMeters.push({
          x: (bMerc.x - this.originMerc.x) / this.mercScale,
          y: (this.originMerc.y - bMerc.y) / this.mercScale,
        });
        if (buildingCentersMeters.length >= 600) break;
      }
    } catch {
      // Brak warstwy building w stylu
    }

    const isNearUrbanBuilding = (xMeters: number, yMeters: number): boolean => {
      for (let i = 0; i < buildingCentersMeters.length; i++) {
        const bc = buildingCentersMeters[i];
        if (Math.abs(bc.x - xMeters) <= 65 && Math.abs(bc.y - yMeters) <= 65) {
          return true;
        }
      }
      return false;
    };

    for (const feat of features) {
      const roadClass = String(feat.properties?.class || '');
      const roadType = String(feat.properties?.type || '').toLowerCase();
      const structure = String(feat.properties?.structure || '').toLowerCase();

      // Nigdy nie umieszczamy ruchu w tunelach, na molo ani brodach; arteria US-101 przez Golden Gate dostaje wysokość płyty GLB
      if (structure === 'tunnel' || structure === 'pier' || structure === 'ford') continue;
      const isGoldenGateBridgeFeat =
        isNearGoldenGate &&
        (structure === 'bridge' ||
          roadClass === 'motorway' ||
          roadClass === 'motorway_link' ||
          roadClass === 'trunk' ||
          roadClass === 'trunk_link');

      const rawOneway = feat.properties?.oneway;
      const isReverseOneWay = rawOneway === -1 || rawOneway === '-1';
      const isOneWay =
        isReverseOneWay ||
        rawOneway === true ||
        rawOneway === 'true' ||
        rawOneway === 1 ||
        rawOneway === '1' ||
        rawOneway === 'yes' ||
        roadClass === 'motorway' ||
        roadClass === 'motorway_link';

      const geom = feat.geometry;
      if (!geom) continue;

      const isVehicleRoad =
        allowedVehicleClasses.has(roadClass) && !forbiddenRoadTypes.has(roadType);
      const isWalkway =
        !isVehicleRoad &&
        (dedicatedWalkwayTypes.has(roadType) ||
          (dedicatedWalkwayClasses.has(roadClass) &&
            !forbiddenRoadTypes.has(roadType) &&
            roadType !== 'steps' &&
            roadType !== 'cycleway' &&
            roadType !== 'track' &&
            roadType !== 'bridleway' &&
            roadType !== 'golf'));

      const isPriorityArtery =
        isGoldenGateBridgeFeat ||
        roadClass === 'motorway' ||
        roadClass === 'motorway_link' ||
        roadClass === 'trunk' ||
        roadClass === 'trunk_link';

      if (isVehicleRoad && (rawPaths.length < 220 || (isPriorityArtery && rawPaths.length < 280))) {
        const roadOpts = {
          skipWaterCheck: isNearGoldenGate && structure === 'bridge',
          isBridge: isGoldenGateBridgeFeat,
        };
        if (geom.type === 'LineString') {
          const coords = isReverseOneWay ? [...geom.coordinates].reverse() : geom.coordinates;
          processCoordinateChain(coords, roadClass, isOneWay, 24, rawPaths, roadOpts);
        } else if (geom.type === 'MultiLineString') {
          for (const line of geom.coordinates) {
            const coords = isReverseOneWay ? [...line].reverse() : line;
            processCoordinateChain(coords, roadClass, isOneWay, 24, rawPaths, roadOpts);
          }
        }
      } else if (isWalkway && !isGoldenGateBridgeFeat && rawPedPaths.length < 80) {
        if (geom.type === 'LineString') {
          processCoordinateChain(geom.coordinates, roadClass, false, 14, rawPedPaths, {
            isDedicatedWalkway: true,
          });
        } else if (geom.type === 'MultiLineString') {
          for (const line of geom.coordinates) {
            processCoordinateChain(line, roadClass, false, 14, rawPedPaths, {
              isDedicatedWalkway: true,
            });
          }
        }
      }

      if (rawPaths.length >= 280 && rawPedPaths.length >= 60) break;
    }

    const classPriority = (cls: string): number => {
      if (cls.startsWith('motorway')) return 0;
      if (cls.startsWith('trunk') || cls.startsWith('primary')) return 1;
      if (cls.startsWith('secondary')) return 2;
      if (cls.startsWith('tertiary')) return 3;
      return 4;
    };
    rawPaths.sort((a, b) => {
      const pa = classPriority(a.roadClass);
      const pb = classPriority(b.roadClass);
      if (pa !== pb) return pa - pb;
      const am = a.pointsMeters[Math.floor(a.pointsMeters.length / 2)];
      const bm = b.pointsMeters[Math.floor(b.pointsMeters.length / 2)];
      return am.x * am.x + am.y * am.y - (bm.x * bm.x + bm.y * bm.y);
    });

    const stitchedPaths = this.stitchAndConnectPaths(rawPaths);

    // Chodniki wzdłuż spokojnych ulic miejskich wyłącznie w bezpośrednim sąsiedztwie rzeczywistych budynków
    if (rawPedPaths.length < 18 && buildingCentersMeters.length > 0) {
      for (const sp of stitchedPaths) {
        if (rawPedPaths.length >= 45) break;
        if (!sidewalkStreetClasses.has(sp.roadClass) || sp.totalLength < 28) continue;
        const mid = sp.pointsMeters[Math.floor(sp.pointsMeters.length / 2)];
        if (isNearUrbanBuilding(mid.x, mid.y)) {
          rawPedPaths.push({
            ...sp,
            isDedicatedWalkway: false,
          });
        }
      }
    }

    this.roadPaths = stitchedPaths;
    this.pedestrianPaths = rawPedPaths;
    this.spawnVehiclesAndPedestrians();
  }

  private spawnVehiclesAndPedestrians(): void {
    const vehicles: VehicleInstance[] = [];
    const peds: SidewalkPedestrianInstance[] = [];

    for (let pIdx = 0; pIdx < this.roadPaths.length; pIdx++) {
      const path = this.roadPaths[pIdx];

      const isGoldenGateDeckPath = path.pointsMeters.some((pt) => Boolean(pt.isBridge));

      // Precyzyjne trzymanie się osi jezdni: wyzerowane odchylenie na wąskich ulicach i drogach jednokierunkowych
      const laneConfigs: { dir: 1 | -1; offset: number; slot: number }[] = [];
      if (path.isOneWay) {
        if (path.roadClass === 'motorway' || path.roadClass === 'trunk') {
          const halfLane = isGoldenGateDeckPath ? 1.5 : 0.42;
          laneConfigs.push(
            { dir: 1, offset: -halfLane, slot: 0 },
            { dir: 1, offset: halfLane, slot: 1 }
          );
        } else {
          laneConfigs.push({ dir: 1, offset: 0.0, slot: 0 });
        }
      } else {
        if (path.roadClass === 'motorway' || path.roadClass === 'trunk') {
          const splitOffset = isGoldenGateDeckPath ? 2.2 : 0.55;
          laneConfigs.push(
            { dir: 1, offset: splitOffset, slot: 0 },
            { dir: -1, offset: splitOffset, slot: 0 }
          );
        } else if (path.roadClass === 'primary' || path.roadClass === 'secondary') {
          const primaryOffset = isGoldenGateDeckPath ? 2.0 : 0.36;
          laneConfigs.push(
            { dir: 1, offset: primaryOffset, slot: 0 },
            { dir: -1, offset: primaryOffset, slot: 0 }
          );
        } else {
          // Pojedyncze ulice miejskie / osiedlowe: jazda dokładnie po osi jezdni (zero wyjeżdżania poza linię drogi)
          laneConfigs.push({ dir: pIdx % 2 === 0 ? 1 : -1, offset: 0.0, slot: 0 });
        }
      }

      const maxPerLane = isGoldenGateDeckPath ? 18 : 4;
      const carsPerLane = Math.max(1, Math.min(maxPerLane, Math.floor(path.totalLength / 62)));

      const isHighwayRoad =
        path.roadClass === 'motorway' ||
        path.roadClass === 'motorway_link' ||
        path.roadClass === 'trunk' ||
        path.roadClass === 'trunk_link';
      const vehiclePool = isHighwayRoad ? HIGHWAY_VEHICLE_POOL : CITY_VEHICLE_POOL;

      for (const lane of laneConfigs) {
        // Jednolita prędkość kolumny na tym pasie eliminuje doganianie i nakładanie się aut
        const laneSpeedMult = 0.95 + ((pIdx * 7 + lane.slot * 3 + (lane.dir > 0 ? 1 : 2)) % 12) / 100;
        const lanePhaseShift = ((pIdx * 0.29 + lane.slot * 0.37) % 0.65) / carsPerLane;

        for (let c = 0; c < carsPerLane; c++) {
          if (vehicles.length >= MAX_VEHICLES) break;
          const baseDist = ((c + 0.18) / carsPerLane + lanePhaseShift) % 0.98;
          const poolIdx = (pIdx * 13 + c * 7 + lane.slot * 3 + (lane.dir > 0 ? 0 : 5)) % vehiclePool.length;
          vehicles.push({
            pathIndex: pIdx,
            distanceAlongPath: baseDist * path.totalLength,
            direction: lane.dir,
            laneOffsetMeters: lane.offset,
            laneSlot: lane.slot,
            speedMultiplier: laneSpeedMult,
            vehicleTypeIndex: vehiclePool[poolIdx],
          });
        }
      }
    }

    // Piesi poruszają się wyłącznie po dedykowanych deptakach (pedestrian/footway) lub wąskim chodniku (2.3 m)
    for (let pIdx = 0; pIdx < this.pedestrianPaths.length; pIdx++) {
      const pedPath = this.pedestrianPaths[pIdx];
      const pedsOnPath = Math.max(1, Math.min(5, Math.floor(pedPath.totalLength / 65)));
      for (let p = 0; p < pedsOnPath; p++) {
        if (peds.length >= MAX_SIDEWALK_PEDESTRIANS) break;
        const dir: 1 | -1 = p % 2 === 0 ? 1 : -1;
        const sidewalkOffsetMeters = pedPath.isDedicatedWalkway
          ? ((p % 3) - 1) * 0.45
          : 2.25 + (p % 2) * 0.35;

        peds.push({
          pathIndex: pIdx,
          distanceAlongPath: ((p + 0.2) / pedsOnPath) * pedPath.totalLength,
          direction: dir,
          sidewalkOffsetMeters,
          walkSpeed: 1.35 + ((pIdx + p * 5) % 10) * 0.1,
          phase: (pIdx * 3 + p) * 0.9,
          variantIndex: (pIdx * 5 + p) % STREET_PED_VARIANTS.length,
          heightScale: 0.94 + ((pIdx + p * 3) % 5) * 0.03,
        });
      }
    }

    this.vehicles = vehicles;
    this.pedestrians = peds;
    this.activeVehicleCount = vehicles.length;
  }

  public render(_gl: WebGLRenderingContext, matrix: number[]): void {
    if (!this.renderer || !this.map || !this.isVisible) return;

    const zoom = this.map.getZoom();
    if (zoom < MIN_TRAFFIC_ZOOM || (this.vehicles.length === 0 && this.pedestrians.length === 0)) {
      this.activeVehicleCount = 0;
      for (let t = 0; t < this.vehicleTypeMeshes.length; t++) {
        this.vehicleTypeMeshes[t].count = 0;
      }
      this.distantLightsPoints.geometry.setDrawRange(0, 0);
      for (let v = 0; v < this.pedestrianVariantMeshes.length; v++) {
        this.pedestrianVariantMeshes[v].count = 0;
      }
      return;
    }

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    const use3DVehicleModels = zoom >= MIN_3D_VEHICLE_ZOOM;
    if (use3DVehicleModels && this.vehicleAssetsState === 'idle') {
      this.ensureVehicleGlbMeshesLoaded();
    }
    const render3DCarsNow = use3DVehicleModels && this.vehicleAssetsState === 'loaded' && this.vehicleTypeMeshes.length > 0;
    const zoomScale = zoom < 15.2 ? 1.08 : 1.0;

    // 1. Przesuń auta po torach jazdy z poszanowaniem kierunków, skrzyżowań i limitu pojemności pasa
    const count = this.vehicles.length;
    this.activeVehicleCount = count;

    const pathCount = Math.max(1, this.roadPaths.length);
    if (this.pathOccupancy.length < pathCount) {
      this.pathOccupancy = new Uint16Array(pathCount);
    } else {
      this.pathOccupancy.fill(0, 0, pathCount);
    }
    const pathOccupancy = this.pathOccupancy;
    for (let i = 0; i < count; i++) {
      const pIdx = this.vehicles[i].pathIndex;
      if (pIdx >= 0 && pIdx < pathCount) {
        pathOccupancy[pIdx]++;
      }
    }

    const laneBuckets = this.laneBuckets;
    laneBuckets.forEach((arr) => {
      arr.length = 0;
    });

    for (let i = 0; i < count; i++) {
      const v = this.vehicles[i];
      let path = this.roadPaths[v.pathIndex];
      if (!path || path.totalLength <= 1) continue;

      this.tempPrevDists[i] = v.distanceAlongPath;
      this.tempWrappedFlags[i] = 0;

      const step = path.speedMetersPerSec * v.speedMultiplier * dt * v.direction;
      v.distanceAlongPath += step;

      if (v.distanceAlongPath >= path.totalLength) {
        const overflow = Math.min(4.0, v.distanceAlongPath - path.totalLength);
        this.tempWrappedFlags[i] = 1;
        let transitioned = false;
        if (path.nextForwardPaths.length > 0) {
          for (let attempt = 0; attempt < path.nextForwardPaths.length; attempt++) {
            const nextIdx = path.nextForwardPaths[(i + attempt) % path.nextForwardPaths.length];
            const cand = this.roadPaths[nextIdx];
            if (!cand) continue;
            const maxCap = Math.max(2, Math.floor(cand.totalLength / 26));
            if (pathOccupancy[nextIdx] < maxCap) {
              pathOccupancy[v.pathIndex] = Math.max(0, pathOccupancy[v.pathIndex] - 1);
              pathOccupancy[nextIdx]++;
              v.pathIndex = nextIdx;
              path = cand;
              v.distanceAlongPath = Math.min(Math.max(0.2, overflow), Math.max(0.2, path.totalLength - 0.5));
              v.direction = 1;
              transitioned = true;
              break;
            }
          }
        }
        if (!transitioned) {
          v.distanceAlongPath = Math.min(Math.max(0.2, overflow), Math.max(0.2, path.totalLength - 0.5));
        }
      } else if (v.distanceAlongPath < 0) {
        const underflow = Math.min(4.0, -v.distanceAlongPath);
        this.tempWrappedFlags[i] = 1;
        let transitioned = false;
        if (path.nextBackwardPaths.length > 0 && !path.isOneWay) {
          for (let attempt = 0; attempt < path.nextBackwardPaths.length; attempt++) {
            const prevIdx = path.nextBackwardPaths[(i + attempt) % path.nextBackwardPaths.length];
            const cand = this.roadPaths[prevIdx];
            if (!cand || cand.isOneWay) continue;
            const maxCap = Math.max(2, Math.floor(cand.totalLength / 26));
            if (pathOccupancy[prevIdx] < maxCap) {
              pathOccupancy[v.pathIndex] = Math.max(0, pathOccupancy[v.pathIndex] - 1);
              pathOccupancy[prevIdx]++;
              v.pathIndex = prevIdx;
              path = cand;
              v.distanceAlongPath = Math.max(0.2, path.totalLength - Math.max(0.2, underflow));
              v.direction = -1;
              transitioned = true;
              break;
            }
          }
        }
        if (!transitioned) {
          v.distanceAlongPath = Math.max(0.2, path.totalLength - Math.max(0.2, underflow));
        }
      }

      const laneKey = (v.pathIndex << 4) | (v.direction === 1 ? 8 : 0) | v.laneSlot;
      let bucket = laneBuckets.get(laneKey);
      if (!bucket) {
        bucket = [];
        laneBuckets.set(laneKey, bucket);
      }
      bucket.push(i);
    }

    // 1B. Płynne dopasowanie prędkości kolumny bez blokowania/zatrzymywania aut w miejscu na krótkich odcinkach
    const minSafeGap = 11.5 * zoomScale;
    laneBuckets.forEach((indices) => {
      if (indices.length < 2) return;
      const firstV = this.vehicles[indices[0]];
      const pathLen = this.roadPaths[firstV.pathIndex]?.totalLength || 0;
      if (pathLen <= minSafeGap * 1.6) return;

      indices.sort((aIdx, bIdx) => {
        const va = this.vehicles[aIdx];
        const vb = this.vehicles[bIdx];
        return firstV.direction === 1
          ? vb.distanceAlongPath - va.distanceAlongPath
          : va.distanceAlongPath - vb.distanceAlongPath;
      });

      for (let k = 1; k < indices.length; k++) {
        const leader = this.vehicles[indices[k - 1]];
        const followerIdx = indices[k];
        const follower = this.vehicles[followerIdx];
        const gap =
          firstV.direction === 1
            ? leader.distanceAlongPath - follower.distanceAlongPath
            : follower.distanceAlongPath - leader.distanceAlongPath;

        if (gap >= 0 && gap < minSafeGap && gap < pathLen * 0.45) {
          // Dopasuj prędkość podążającego do lidera zamiast zamrażać go na 0.2 m
          follower.speedMultiplier = Math.min(follower.speedMultiplier, leader.speedMultiplier);
          if (this.tempWrappedFlags[followerIdx] === 0) {
            const desired =
              firstV.direction === 1
                ? leader.distanceAlongPath - minSafeGap
                : leader.distanceAlongPath + minSafeGap;
            // Pozwól autu nadal delikatnie toczyć się do przodu (min 25% kroku), nigdy nie cofając ani nie zatrzymując na amen
            const prevD = this.tempPrevDists[followerIdx];
            const minForward =
              firstV.direction === 1
                ? prevD + Math.max(0.01, (follower.distanceAlongPath - prevD) * 0.25)
                : prevD - Math.max(0.01, (prevD - follower.distanceAlongPath) * 0.25);
            follower.distanceAlongPath =
              firstV.direction === 1
                ? Math.max(minForward, Math.min(follower.distanceAlongPath, desired))
                : Math.min(minForward, Math.max(follower.distanceAlongPath, desired));
          }
        }
      }
    });

    // 1C. Wylicz macierze 3D (.glb InstancedMesh przy zoom >= 14.5) LUB punkty świetlne (12.8 <= zoom < 14.5) — ZERO alokacji!
    this.vehicleTypeCounts.fill(0);
    let lightPointVerts = 0;

    for (let i = 0; i < count; i++) {
      const v = this.vehicles[i];
      const path = this.roadPaths[v.pathIndex];
      if (!path || path.totalLength <= 1) continue;

      let terminalFade = 1.0;
      const distFromStart = v.distanceAlongPath;
      const distFromEnd = path.totalLength - v.distanceAlongPath;
      if (distFromStart < 20 && path.nextBackwardPaths.length === 0) {
        terminalFade = smoothstep(0, 20, distFromStart);
      } else if (distFromEnd < 20 && path.nextForwardPaths.length === 0) {
        terminalFade = smoothstep(0, 20, distFromEnd);
      }

      let accum = 0;
      let segIndex = 0;
      for (let s = 0; s < path.segmentLengths.length; s++) {
        const segLen = path.segmentLengths[s];
        if (accum + segLen >= v.distanceAlongPath || s === path.segmentLengths.length - 1) {
          segIndex = s;
          break;
        }
        accum += segLen;
      }

      const p0 = path.pointsMeters[segIndex];
      const p1 = path.pointsMeters[segIndex + 1] || p0;
      const segLen = Math.max(0.001, path.segmentLengths[segIndex] || 1);
      const localT = Math.max(0, Math.min(1, (v.distanceAlongPath - accum) / segLen));

      const baseX = p0.x + (p1.x - p0.x) * localT;
      const baseY = p0.y + (p1.y - p0.y) * localT;
      const baseZ = p0.z + (p1.z - p0.z) * localT;

      const dx = (p1.x - p0.x) * v.direction;
      const dy = (p1.y - p0.y) * v.direction;
      const dz = (p1.z - p0.z) * v.direction;
      const horizLen = Math.hypot(dx, dy);
      const yaw = Math.atan2(dy, dx);
      const slopePitch =
        horizLen > 0.2 ? Math.max(-0.42, Math.min(0.42, Math.atan2(dz, horizLen))) : 0;

      const rightNormalX = Math.sin(yaw);
      const rightNormalY = -Math.cos(yaw);

      const finalX = baseX + rightNormalX * v.laneOffsetMeters;
      const finalY = baseY + rightNormalY * v.laneOffsetMeters;

      if (render3DCarsNow) {
        const typeIdx = v.vehicleTypeIndex;
        const slot = this.vehicleTypeCounts[typeIdx];
        if (slot < MAX_VEHICLES_PER_TYPE) {
          const effectiveScale = zoomScale * terminalFade;
          this.dummyObj.position.set(finalX, finalY, baseZ);
          this.dummyObj.rotation.order = 'ZYX';
          this.dummyObj.rotation.set(0, -slopePitch, yaw);
          this.dummyObj.scale.setScalar(effectiveScale);
          this.dummyObj.updateMatrix();

          this.vehicleTypeMeshes[typeIdx].setMatrixAt(slot, this.dummyObj.matrix);
          this.vehicleTypeCounts[typeIdx] = slot + 1;
        }
      } else if (terminalFade > 0.15) {
        // Oddalony LOD (12.8 <= zoom < 14.5): lekkie punkty świetlne reflektorów przednich i świateł tylnych
        const cosY = Math.cos(yaw);
        const sinY = Math.sin(yaw);
        const pBase = lightPointVerts * 3;
        this.distantLightPositions[pBase] = finalX + cosY * 2.1;
        this.distantLightPositions[pBase + 1] = finalY + sinY * 2.1;
        this.distantLightPositions[pBase + 2] = baseZ + 1.1;
        this.distantLightPositions[pBase + 3] = finalX - cosY * 2.1;
        this.distantLightPositions[pBase + 4] = finalY - sinY * 2.1;
        this.distantLightPositions[pBase + 5] = baseZ + 1.1;
        lightPointVerts += 2;
      }
    }

    if (render3DCarsNow) {
      for (let t = 0; t < this.vehicleTypeMeshes.length; t++) {
        const m = this.vehicleTypeMeshes[t];
        m.count = this.vehicleTypeCounts[t];
        m.instanceMatrix.needsUpdate = true;
      }
      this.distantLightsPoints.geometry.setDrawRange(0, 0);
    } else {
      for (let t = 0; t < this.vehicleTypeMeshes.length; t++) {
        this.vehicleTypeMeshes[t].count = 0;
      }
      this.distantLightsPoints.geometry.setDrawRange(0, lightPointVerts);
      (this.distantLightsPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // 2. Aktualizacja pieszych 3D (.glb Kenney Mini Characters) wyłącznie przy dużym zbliżeniu (zoom >= 16)
    const isCameraTransitioning = this.map.isMoving() || this.map.isZooming();
    const pedCount =
      this.pedestriansVisible && zoom >= MIN_PEDESTRIAN_ZOOM ? this.pedestrians.length : 0;

    if (pedCount > 0 && this.pedestrianAssetsState === 'idle') {
      this.ensurePedestrianGlbMeshesLoaded();
    }

    if (this.pedestrianAssetsState === 'loaded' && this.pedestrianVariantMeshes.length > 0) {
      if (pedCount === 0) {
        for (let v = 0; v < this.pedestrianVariantMeshes.length; v++) {
          this.pedestrianVariantMeshes[v].count = 0;
        }
      } else if (!isCameraTransitioning) {
        this.pedestrianVariantCounts.fill(0);

        for (let i = 0; i < pedCount; i++) {
          const ped = this.pedestrians[i];
          const path = this.pedestrianPaths[ped.pathIndex];
          if (!path || path.totalLength <= 1) continue;

          const vIdx = ped.variantIndex;
          const slot = this.pedestrianVariantCounts[vIdx];
          if (slot >= MAX_PEDS_PER_VARIANT) continue;

          ped.distanceAlongPath += ped.walkSpeed * dt * ped.direction;
          if (ped.distanceAlongPath >= path.totalLength) {
            ped.distanceAlongPath -= path.totalLength;
          } else if (ped.distanceAlongPath < 0) {
            ped.distanceAlongPath += path.totalLength;
          }

          let accum = 0;
          let segIndex = 0;
          for (let s = 0; s < path.segmentLengths.length; s++) {
            const segLen = path.segmentLengths[s];
            if (accum + segLen >= ped.distanceAlongPath || s === path.segmentLengths.length - 1) {
              segIndex = s;
              break;
            }
            accum += segLen;
          }

          const p0 = path.pointsMeters[segIndex];
          const p1 = path.pointsMeters[segIndex + 1] || p0;
          const segLen = Math.max(0.001, path.segmentLengths[segIndex] || 1);
          const localT = Math.max(0, Math.min(1, (ped.distanceAlongPath - accum) / segLen));

          const baseX = p0.x + (p1.x - p0.x) * localT;
          const baseY = p0.y + (p1.y - p0.y) * localT;
          const baseZ = p0.z + (p1.z - p0.z) * localT;

          const dx = (p1.x - p0.x) * ped.direction;
          const dy = (p1.y - p0.y) * ped.direction;
          const yaw = Math.atan2(dy, dx);

          const rightNormalX = Math.sin(yaw);
          const rightNormalY = -Math.cos(yaw);

          const stridePhase = now * 0.0085 + ped.phase;
          const walkBob = Math.abs(Math.sin(stridePhase)) * 0.08;
          const strideRoll = Math.sin(stridePhase) * 0.045;

          this.dummyObj.position.set(
            baseX + rightNormalX * ped.sidewalkOffsetMeters,
            baseY + rightNormalY * ped.sidewalkOffsetMeters,
            baseZ + walkBob
          );
          this.dummyObj.rotation.order = 'ZYX';
          this.dummyObj.rotation.set(strideRoll, 0, yaw);
          this.dummyObj.scale.setScalar(ped.heightScale);
          this.dummyObj.updateMatrix();

          this.pedestrianVariantMeshes[vIdx].setMatrixAt(slot, this.dummyObj.matrix);
          this.pedestrianVariantCounts[vIdx] = slot + 1;
        }

        for (let v = 0; v < this.pedestrianVariantMeshes.length; v++) {
          const mesh = this.pedestrianVariantMeshes[v];
          mesh.count = this.pedestrianVariantCounts[v];
          mesh.instanceMatrix.needsUpdate = true;
        }
      }
    }

    this.scratchProjMat.fromArray(matrix);
    this.scratchScaleVec.set(this.mercScale, -this.mercScale, this.mercScale);
    this.scratchLocalMat
      .makeTranslation(this.originMerc.x, this.originMerc.y, this.originMerc.z)
      .scale(this.scratchScaleVec);

    this.camera.projectionMatrix.copy(this.scratchProjMat).multiply(this.scratchLocalMat);

    const gl2 = _gl as unknown as WebGL2RenderingContext;
    const prevVao = gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl2.bindVertexArray?.(null);
    this.renderer.resetState();
    // W pobliżu dowolnego zabytku 3D .glb (Luwr, Wieża Eiffla, Koloseum, Golden Gate itd.) zachowujemy bufor głębi
    // z Landmarks3DLayer — dzięki temu auta jadące ulicami ZA budynkiem chowają się za jego murami zamiast prześwitywać na dachu!
    let isNearAnyGlbLandmark = false;
    for (let g = 0; g < GLB_LANDMARK_COORDS.length; g++) {
      const [glng, glat] = GLB_LANDMARK_COORDS[g];
      if (Math.abs(this.originLng - glng) < 0.025 && Math.abs(this.originLat - glat) < 0.025) {
        isNearAnyGlbLandmark = true;
        break;
      }
    }
    if (!isNearAnyGlbLandmark) {
      _gl.clear(_gl.DEPTH_BUFFER_BIT);
    }
    this.renderer.render(this.scene, this.camera);
    gl2.bindVertexArray?.(prevVao);
    requestSafeMapRepaint(this.map);
  }

  public getActiveVehicleCount(): number {
    return this.isVisible ? this.activeVehicleCount : 0;
  }

  public setVisible(visible: boolean): void {
    this.isVisible = visible;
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

  public onRemove(): void {
    if (this.map) {
      if (this.onMoveEndHandler) {
        this.map.off('moveend', this.onMoveEndHandler);
        this.onMoveEndHandler = null;
      }
      if (this.onZoomEndHandler) {
        this.map.off('zoomend', this.onZoomEndHandler);
        this.onZoomEndHandler = null;
      }
      if (this.onIdleHandler) {
        this.map.off('idle', this.onIdleHandler);
        this.onIdleHandler = null;
      }
      if (this.onSourceDataHandler) {
        this.map.off('sourcedata', this.onSourceDataHandler);
        this.onSourceDataHandler = null;
      }
    }
    this.roadPaths = [];
    this.pedestrianPaths = [];
    this.vehicles = [];
    this.pedestrians = [];
    this.activeVehicleCount = 0;
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.onRemove();
    disposeThreeObjectTree(this.scene);
    this.vehicleTypeMeshes = [];
    this.pedestrianVariantMeshes = [];
    releaseSharedMapboxRenderer(this.renderer);
    this.renderer = null;
    try {
      if (this.map && this.map.getStyle() && this.map.getLayer(STREET_TRAFFIC_LAYER_ID)) {
        this.map.removeLayer(STREET_TRAFFIC_LAYER_ID);
      }
    } catch {
      // Mapa mogła zostać usunięta
    }
    this.map = null;
  }
}
