import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import {
  acquireSharedMapboxRenderer,
  releaseSharedMapboxRenderer,
  requestSafeMapRepaint,
} from '../utils/sharedMapboxRenderer';
import {
  AirportRunwaySpec,
  WORLD_AIRPORTS_CATALOG,
  WORLD_SEAPORTS_CATALOG,
  WorldAirportItem,
  WorldSeaportItem,
} from '../config/airportsSeaportsData';
import {
  LodClusterableEntry,
  updateUnifiedMarkerClustering,
} from '../utils/lodClustering';
import { disposeThreeObjectTree } from '../utils/disposeThree';

export const AIRPORTS_SEAPORTS_3D_LAYER_ID = 'terravision-airports-seaports-3d-layer';

const RUNWAYS_SOURCE_ID = 'terravision-airports-runways-source';
const RUNWAYS_FILL_LAYER_ID = 'terravision-airports-runways-fill';
const RUNWAYS_LINE_LAYER_ID = 'terravision-airports-runways-line';
const RUNWAYS_CENTERLINE_SOURCE_ID = 'terravision-airports-centerlines-source';
const RUNWAYS_CENTERLINE_LAYER_ID = 'terravision-airports-centerlines-layer';

const SEAPORTS_QUAYS_SOURCE_ID = 'terravision-seaports-quays-source';
const SEAPORTS_QUAYS_FILL_LAYER_ID = 'terravision-seaports-quays-fill';
const SEAPORTS_QUAYS_GLOW_LAYER_ID = 'terravision-seaports-quays-glow';
const SEAPORTS_FAIRWAYS_SOURCE_ID = 'terravision-seaports-fairways-source';
const SEAPORTS_FAIRWAYS_LAYER_ID = 'terravision-seaports-fairways-line';

const MAX_RUNWAY_LIGHTS = 1200;
const MAX_PORT_BEACONS = 320;
const DEG_TO_RAD = Math.PI / 180;

interface BakedLightPoint {
  mercX: number;
  mercY: number;
  mercZ: number;
  r: number;
  g: number;
  b: number;
  scale: number;
  strobeSeqIndex: number; // -1 jeśli światło stałe; 0..11 jeśli pulsujący stroboskop podejścia ALS
}

function makeRotatedFootprintPolygon(
  centerLng: number,
  centerLat: number,
  headingDeg: number,
  lengthM: number,
  widthM: number
): [number, number][] {
  const cosLat = Math.max(0.2, Math.cos(centerLat * DEG_TO_RAD));
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * cosLat;

  const rad = headingDeg * DEG_TO_RAD;
  const fx = Math.sin(rad); // kierunek osi pasa (Wschód)
  const fy = Math.cos(rad); // kierunek osi pasa (Północ)
  const rx = fy;
  const ry = -fx;

  const halfL = lengthM * 0.5;
  const halfW = widthM * 0.5;

  const toLngLat = (along: number, across: number): [number, number] => [
    centerLng + (fx * along + rx * across) / mPerDegLng,
    centerLat + (fy * along + ry * across) / mPerDegLat,
  ];

  const p1 = toLngLat(-halfL, -halfW);
  const p2 = toLngLat(halfL, -halfW);
  const p3 = toLngLat(halfL, halfW);
  const p4 = toLngLat(-halfL, halfW);
  return [p1, p2, p3, p4, p1];
}

function makeRunwayAxisCoords(rw: AirportRunwaySpec): [number, number][] {
  const cosLat = Math.max(0.2, Math.cos(rw.centerLat * DEG_TO_RAD));
  const mPerDegLat = 111320;
  const mPerDegLng = 111320 * cosLat;
  const rad = rw.headingDeg * DEG_TO_RAD;
  const fx = Math.sin(rad);
  const fy = Math.cos(rad);
  const halfL = rw.lengthMeters * 0.48;

  return [
    [rw.centerLng - (fx * halfL) / mPerDegLng, rw.centerLat - (fy * halfL) / mPerDegLat],
    [rw.centerLng + (fx * halfL) / mPerDegLng, rw.centerLat + (fy * halfL) / mPerDegLat],
  ];
}

export class AirportsSeaportsLayerManager implements mapboxgl.CustomLayerInterface {
  public id = AIRPORTS_SEAPORTS_3D_LAYER_ID;
  public type: 'custom' = 'custom';
  public renderingMode: '3d' = '3d';

  private map: mapboxgl.Map;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private runwayLightsMesh!: THREE.InstancedMesh;
  private portBeaconsMesh!: THREE.InstancedMesh;

  private showAirports = true;
  private showSeaports = true;
  private markersSuppressed = false;
  private isDestroyed = false;

  private activeAirportId: string | null = null;
  private activeSeaportId: string | null = null;

  private airportMarkers: {
    marker: mapboxgl.Marker;
    item: WorldAirportItem;
    el: HTMLElement;
  }[] = [];

  private seaportMarkers: {
    marker: mapboxgl.Marker;
    item: WorldSeaportItem;
    el: HTMLElement;
  }[] = [];

  private onSelectAirport: (airport: WorldAirportItem) => void;
  private onSelectSeaport: (seaport: WorldSeaportItem) => void;

  private bakedCenterKey = '';
  private bakedLightPoints: BakedLightPoint[] = [];
  private bakedPortPoints: BakedLightPoint[] = [];

  // Reużywalne obiekty sceny (zero alokacji w pętli render)
  private scratchProjMat = new THREE.Matrix4();
  private scratchLocalMat = new THREE.Matrix4();
  private scratchScaleVec = new THREE.Vector3();
  private scratchDummy = new THREE.Object3D();
  private scratchColor = new THREE.Color();

  private onMoveHorizonHandler: (() => void) | null = null;
  private onZoomHorizonHandler: (() => void) | null = null;

  constructor(
    map: mapboxgl.Map,
    onSelectAirport: (airport: WorldAirportItem) => void,
    onSelectSeaport: (seaport: WorldSeaportItem) => void
  ) {
    this.map = map;
    this.onSelectAirport = onSelectAirport;
    this.onSelectSeaport = onSelectSeaport;
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.buildInstancedLightMeshes();
  }

  private buildInstancedLightMeshes(): void {
    const bulbGeo = new THREE.SphereGeometry(1.0, 8, 6);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

    this.runwayLightsMesh = new THREE.InstancedMesh(bulbGeo, bulbMat, MAX_RUNWAY_LIGHTS);
    this.runwayLightsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.runwayLightsMesh.frustumCulled = false;
    this.runwayLightsMesh.count = 0;

    // Zainicjuj bufor instanceColor przed pierwszą klatką
    const white = new THREE.Color('#ffffff');
    for (let i = 0; i < MAX_RUNWAY_LIGHTS; i++) {
      this.runwayLightsMesh.setColorAt(i, white);
    }
    if (this.runwayLightsMesh.instanceColor) {
      this.runwayLightsMesh.instanceColor.needsUpdate = true;
    }

    const beaconGeo = new THREE.OctahedronGeometry(1.0, 0);
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.portBeaconsMesh = new THREE.InstancedMesh(beaconGeo, beaconMat, MAX_PORT_BEACONS);
    this.portBeaconsMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.portBeaconsMesh.frustumCulled = false;
    this.portBeaconsMesh.count = 0;

    const cyan = new THREE.Color('#38bdf8');
    for (let i = 0; i < MAX_PORT_BEACONS; i++) {
      this.portBeaconsMesh.setColorAt(i, cyan);
    }
    if (this.portBeaconsMesh.instanceColor) {
      this.portBeaconsMesh.instanceColor.needsUpdate = true;
    }

    this.scene.add(this.runwayLightsMesh);
    this.scene.add(this.portBeaconsMesh);
  }

  public init(): void {
    this.initRunwayAndPortVectorLayers();
    this.createCapsuleMarkers();

    if (!this.map.getLayer(AIRPORTS_SEAPORTS_3D_LAYER_ID)) {
      this.map.addLayer(this);
    }

    this.onMoveHorizonHandler = () => this.updateMarkersLod();
    this.onZoomHorizonHandler = () => this.updateMarkersLod();
    this.map.on('move', this.onMoveHorizonHandler);
    this.map.on('zoom', this.onZoomHorizonHandler);

    this.updateMarkersLod();
  }

  private initRunwayAndPortVectorLayers(): void {
    const styleLayers = this.map.getStyle()?.layers || [];
    let beforeSymbolId: string | undefined;
    for (const l of styleLayers) {
      if (l.type === 'symbol') {
        beforeSymbolId = l.id;
        break;
      }
    }

    // 1. Pasy startowe i drogi kołowania lotnisk (Polygon + Centerline)
    const runwayPolyFeatures: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
    const runwayLineFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = [];

    for (const ap of WORLD_AIRPORTS_CATALOG) {
      for (const rw of ap.runways) {
        runwayPolyFeatures.push({
          type: 'Feature',
          properties: { airportId: ap.id, designator: rw.designator, iata: ap.iata },
          geometry: {
            type: 'Polygon',
            coordinates: [
              makeRotatedFootprintPolygon(
                rw.centerLng,
                rw.centerLat,
                rw.headingDeg,
                rw.lengthMeters,
                rw.widthMeters
              ),
            ],
          },
        });
        runwayLineFeatures.push({
          type: 'Feature',
          properties: { airportId: ap.id },
          geometry: {
            type: 'LineString',
            coordinates: makeRunwayAxisCoords(rw),
          },
        });
      }
    }

    if (!this.map.getSource(RUNWAYS_SOURCE_ID)) {
      this.map.addSource(RUNWAYS_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: runwayPolyFeatures },
      });
    }
    if (!this.map.getSource(RUNWAYS_CENTERLINE_SOURCE_ID)) {
      this.map.addSource(RUNWAYS_CENTERLINE_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: runwayLineFeatures },
      });
    }

    if (!this.map.getLayer(RUNWAYS_FILL_LAYER_ID)) {
      this.map.addLayer(
        {
          id: RUNWAYS_FILL_LAYER_ID,
          type: 'fill',
          source: RUNWAYS_SOURCE_ID,
          minzoom: 10.0,
          paint: {
            'fill-color': '#111827',
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 10.0, 0.0, 11.5, 0.86],
          },
        },
        beforeSymbolId
      );
    }

    if (!this.map.getLayer(RUNWAYS_LINE_LAYER_ID)) {
      this.map.addLayer(
        {
          id: RUNWAYS_LINE_LAYER_ID,
          type: 'line',
          source: RUNWAYS_SOURCE_ID,
          minzoom: 9.8,
          paint: {
            'line-color': '#ffb829',
            'line-width': ['interpolate', ['linear'], ['zoom'], 9.8, 1.0, 14.0, 2.4],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 9.8, 0.0, 11.2, 0.85],
            'line-emissive-strength': 0.9,
          },
        },
        beforeSymbolId
      );
    }

    if (!this.map.getLayer(RUNWAYS_CENTERLINE_LAYER_ID)) {
      this.map.addLayer(
        {
          id: RUNWAYS_CENTERLINE_LAYER_ID,
          type: 'line',
          source: RUNWAYS_CENTERLINE_SOURCE_ID,
          minzoom: 11.2,
          paint: {
            'line-color': '#f8fafc',
            'line-dasharray': [3, 3],
            'line-width': ['interpolate', ['linear'], ['zoom'], 11.2, 1.0, 15.0, 2.2],
            'line-opacity': 0.88,
            'line-emissive-strength': 0.85,
          },
        },
        beforeSymbolId
      );
    }

    // 2. Keje i tory podejścia portów morskich
    const quayFeatures: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
    const fairwayFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = [];

    for (const sp of WORLD_SEAPORTS_CATALOG) {
      for (const q of sp.quays) {
        quayFeatures.push({
          type: 'Feature',
          properties: { seaportId: sp.id, name: q.name },
          geometry: {
            type: 'Polygon',
            coordinates: [
              makeRotatedFootprintPolygon(
                q.centerLng,
                q.centerLat,
                q.headingDeg,
                q.lengthMeters,
                q.widthMeters
              ),
            ],
          },
        });
        fairwayFeatures.push({
          type: 'Feature',
          properties: { seaportId: sp.id },
          geometry: {
            type: 'LineString',
            coordinates: makeRunwayAxisCoords({
              id: q.name,
              designator: q.name,
              centerLng: q.centerLng,
              centerLat: q.centerLat,
              headingDeg: q.headingDeg,
              lengthMeters: q.lengthMeters * 1.35,
              widthMeters: q.widthMeters,
            }),
          },
        });
      }
    }

    if (!this.map.getSource(SEAPORTS_QUAYS_SOURCE_ID)) {
      this.map.addSource(SEAPORTS_QUAYS_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: quayFeatures },
      });
    }
    if (!this.map.getSource(SEAPORTS_FAIRWAYS_SOURCE_ID)) {
      this.map.addSource(SEAPORTS_FAIRWAYS_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: fairwayFeatures },
      });
    }

    if (!this.map.getLayer(SEAPORTS_QUAYS_FILL_LAYER_ID)) {
      this.map.addLayer(
        {
          id: SEAPORTS_QUAYS_FILL_LAYER_ID,
          type: 'fill',
          source: SEAPORTS_QUAYS_SOURCE_ID,
          minzoom: 9.6,
          paint: {
            'fill-color': '#0f2942',
            'fill-opacity': ['interpolate', ['linear'], ['zoom'], 9.6, 0.0, 11.2, 0.58],
          },
        },
        beforeSymbolId
      );
    }

    if (!this.map.getLayer(SEAPORTS_QUAYS_GLOW_LAYER_ID)) {
      this.map.addLayer(
        {
          id: SEAPORTS_QUAYS_GLOW_LAYER_ID,
          type: 'line',
          source: SEAPORTS_QUAYS_SOURCE_ID,
          minzoom: 9.6,
          paint: {
            'line-color': '#06b6d4',
            'line-width': ['interpolate', ['linear'], ['zoom'], 9.6, 1.0, 14.0, 2.6],
            'line-opacity': ['interpolate', ['linear'], ['zoom'], 9.6, 0.0, 11.0, 0.85],
            'line-emissive-strength': 0.9,
          },
        },
        beforeSymbolId
      );
    }

    if (!this.map.getLayer(SEAPORTS_FAIRWAYS_LAYER_ID)) {
      this.map.addLayer(
        {
          id: SEAPORTS_FAIRWAYS_LAYER_ID,
          type: 'line',
          source: SEAPORTS_FAIRWAYS_SOURCE_ID,
          minzoom: 9.8,
          paint: {
            'line-color': '#38bdf8',
            'line-dasharray': [4, 3],
            'line-width': 1.8,
            'line-opacity': 0.65,
            'line-emissive-strength': 0.8,
          },
        },
        beforeSymbolId
      );
    }
  }

  private createCapsuleMarkers(): void {
    this.airportMarkers.forEach((m) => m.marker.remove());
    this.seaportMarkers.forEach((m) => m.marker.remove());
    this.airportMarkers = [];
    this.seaportMarkers = [];

    const planeSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#c4b5fd" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>`;
    const anchorSvg = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#67e8f9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22V8"/><path d="M5 12H2a10 10 0 0 0 20 0h-3"/><circle cx="12" cy="5" r="3"/></svg>`;

    for (const ap of WORLD_AIRPORTS_CATALOG) {
      const el = document.createElement('div');
      el.className = 'landmark-marker-badge group';
      el.setAttribute('data-airport-id', ap.id);
      el.innerHTML = `
        <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#090d1a]/92 backdrop-blur-md border border-[#8052ff]/55 hover:border-[#ffb829] shadow-[0_6px_16px_rgba(0,0,0,0.82)] transition-colors cursor-pointer">
          <span class="shrink-0">${planeSvg}</span>
          <span class="font-mono text-[10px] font-bold text-[#ffb829]">${ap.iata}</span>
          <span class="text-[11px] font-medium text-white group-hover:text-[#ffb829] whitespace-nowrap">${ap.city}</span>
        </div>
      `;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.focusAirport(ap);
      });

      const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] })
        .setLngLat([ap.lng, ap.lat])
        .addTo(this.map);

      this.airportMarkers.push({ marker, item: ap, el });
    }

    for (const sp of WORLD_SEAPORTS_CATALOG) {
      const el = document.createElement('div');
      el.className = 'landmark-marker-badge group';
      el.setAttribute('data-seaport-id', sp.id);
      el.innerHTML = `
        <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#06131f]/92 backdrop-blur-md border border-[#06b6d4]/55 hover:border-[#38bdf8] shadow-[0_6px_16px_rgba(0,0,0,0.82)] transition-colors cursor-pointer">
          <span class="shrink-0">${anchorSvg}</span>
          <span class="font-mono text-[10px] font-bold text-[#67e8f9]">${sp.locode}</span>
          <span class="text-[11px] font-medium text-white group-hover:text-[#38bdf8] whitespace-nowrap">${sp.city}</span>
        </div>
      `;
      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.focusSeaport(sp);
      });

      const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] })
        .setLngLat([sp.lng, sp.lat])
        .addTo(this.map);

      this.seaportMarkers.push({ marker, item: sp, el });
    }
  }

  public focusAirport(ap: WorldAirportItem): void {
    this.activeAirportId = ap.id;
    this.activeSeaportId = null;
    this.bakedCenterKey = '';
    this.updateMarkersLod();
    this.onSelectAirport(ap);

    const primaryRw = ap.runways[0];
    this.map.flyTo({
      center: [primaryRw ? primaryRw.centerLng : ap.lng, primaryRw ? primaryRw.centerLat : ap.lat],
      zoom: 13.6,
      pitch: 58,
      bearing: primaryRw ? primaryRw.headingDeg - 28 : 20,
      duration: 2100,
      essential: true,
    });
  }

  public focusSeaport(sp: WorldSeaportItem): void {
    this.activeSeaportId = sp.id;
    this.activeAirportId = null;
    this.bakedCenterKey = '';
    this.updateMarkersLod();
    this.onSelectSeaport(sp);

    this.map.flyTo({
      center: [sp.lng, sp.lat],
      zoom: 13.2,
      pitch: 56,
      bearing: 24,
      duration: 2100,
      essential: true,
    });
  }

  public clearActiveSelection(): void {
    this.activeAirportId = null;
    this.activeSeaportId = null;
    this.updateMarkersLod();
  }

  private updateMarkersLod(): void {
    if (this.isDestroyed) return;

    const apEntries: LodClusterableEntry[] = this.airportMarkers.map((m) => {
      const enabled = !this.markersSuppressed && this.showAirports;
      m.el.style.display = enabled ? 'block' : 'none';
      return {
        id: m.item.id,
        lng: m.item.lng,
        lat: m.item.lat,
        el: m.el,
        priority: m.item.lodPriority,
        minZoom: m.item.minZoom,
        enabled,
      };
    });

    const spEntries: LodClusterableEntry[] = this.seaportMarkers.map((m) => {
      const enabled = !this.markersSuppressed && this.showSeaports;
      m.el.style.display = enabled ? 'block' : 'none';
      return {
        id: m.item.id,
        lng: m.item.lng,
        lat: m.item.lat,
        el: m.el,
        priority: m.item.lodPriority,
        minZoom: m.item.minZoom,
        enabled,
      };
    });

    updateUnifiedMarkerClustering('airports', this.map, apEntries, this.activeAirportId);
    updateUnifiedMarkerClustering('seaports', this.map, spEntries, this.activeSeaportId);
  }

  private rebuildLightsNearCamera(centerLng: number, centerLat: number): void {
    this.bakedLightPoints = [];
    this.bakedPortPoints = [];

    if (this.showAirports) {
      for (const ap of WORLD_AIRPORTS_CATALOG) {
        if (Math.abs(ap.lng - centerLng) > 0.35 || Math.abs(ap.lat - centerLat) > 0.35) continue;
        for (const rw of ap.runways) {
          const cosLat = Math.max(0.2, Math.cos(rw.centerLat * DEG_TO_RAD));
          const mPerDegLat = 111320;
          const mPerDegLng = 111320 * cosLat;
          const rad = rw.headingDeg * DEG_TO_RAD;
          const fx = Math.sin(rad);
          const fy = Math.cos(rad);
          const rx = fy;
          const ry = -fx;

          const baseElev = (() => {
            try {
              const raw = this.map.queryTerrainElevation([rw.centerLng, rw.centerLat], {
                exaggerated: true,
              });
              return typeof raw === 'number' && Number.isFinite(raw) ? raw : ap.elevationMeters;
            } catch {
              return ap.elevationMeters;
            }
          })();

          const pushLight = (
            alongM: number,
            acrossM: number,
            r: number,
            g: number,
            b: number,
            scale: number,
            strobeSeqIndex = -1
          ) => {
            if (this.bakedLightPoints.length >= MAX_RUNWAY_LIGHTS) return;
            const lng = rw.centerLng + (fx * alongM + rx * acrossM) / mPerDegLng;
            const lat = rw.centerLat + (fy * alongM + ry * acrossM) / mPerDegLat;
            const m = mapboxgl.MercatorCoordinate.fromLngLat([lng, lat], baseElev + 1.8);
            this.bakedLightPoints.push({
              mercX: m.x,
              mercY: m.y,
              mercZ: m.z,
              r,
              g,
              b,
              scale,
              strobeSeqIndex,
            });
          };

          const halfL = rw.lengthMeters * 0.5;
          const halfW = rw.widthMeters * 0.52;
          const stepEdgeM = Math.max(85, rw.lengthMeters / 28);

          // 1. Światła krawędziowe (ciepła biel, a na ostatnich 600m bursztynowa strefa końcowa)
          for (let d = -halfL; d <= halfL; d += stepEdgeM) {
            const isCautionZone = Math.abs(d) > halfL - 600;
            const cr = 1.0;
            const cg = isCautionZone ? 0.72 : 0.96;
            const cb = isCautionZone ? 0.16 : 0.85;
            pushLight(d, -halfW, cr, cg, cb, 3.2);
            pushLight(d, halfW, cr, cg, cb, 3.2);
          }

          // 2. Światła osiowe pasa (biel/chłodny błękit)
          for (let d = -halfL + 120; d <= halfL - 120; d += 150) {
            pushLight(d, 0, 0.88, 0.96, 1.0, 2.2);
          }

          // 3. Zielone progi pasa i czerwone światła końca pasa
          for (let w = -halfW * 0.85; w <= halfW * 0.85; w += halfW * 0.28) {
            pushLight(-halfL, w, 0.06, 0.92, 0.52, 3.4);
            pushLight(halfL, w, 0.96, 0.24, 0.36, 3.4);
          }

          // 4. Sekwencyjna linia świateł podejścia (ALS "biegający zając" z obu końców)
          for (let s = 1; s <= 10; s++) {
            const offsetOut = halfL + s * 72;
            const phase = 10 - s;
            pushLight(-offsetOut, 0, 0.55, 0.85, 1.0, 4.2, phase);
            pushLight(offsetOut, 0, 0.55, 0.85, 1.0, 4.2, phase);
            if (s === 4 || s === 8) {
              pushLight(-offsetOut, -18, 1.0, 0.82, 0.35, 3.2);
              pushLight(-offsetOut, 18, 1.0, 0.82, 0.35, 3.2);
            }
          }
        }
      }
    }

    if (this.showSeaports) {
      for (const sp of WORLD_SEAPORTS_CATALOG) {
        if (Math.abs(sp.lng - centerLng) > 0.35 || Math.abs(sp.lat - centerLat) > 0.35) continue;
        for (const q of sp.quays) {
          const cosLat = Math.max(0.2, Math.cos(q.centerLat * DEG_TO_RAD));
          const mPerDegLat = 111320;
          const mPerDegLng = 111320 * cosLat;
          const rad = q.headingDeg * DEG_TO_RAD;
          const fx = Math.sin(rad);
          const fy = Math.cos(rad);
          const rx = fy;
          const ry = -fx;
          const halfL = q.lengthMeters * 0.55;
          const halfW = q.widthMeters * 0.52;

          for (let s = 0; s < 10; s++) {
            if (this.bakedPortPoints.length >= MAX_PORT_BEACONS) break;
            const along = -halfL + (s / 9) * (halfL * 2);
            const isLeft = s % 2 === 0;
            const across = isLeft ? -halfW : halfW;
            const lng = q.centerLng + (fx * along + rx * across) / mPerDegLng;
            const lat = q.centerLat + (fy * along + ry * across) / mPerDegLat;
            const m = mapboxgl.MercatorCoordinate.fromLngLat([lng, lat], 3.5);
            this.bakedPortPoints.push({
              mercX: m.x,
              mercY: m.y,
              mercZ: m.z,
              r: isLeft ? 0.06 : 0.98,
              g: isLeft ? 0.92 : 0.32,
              b: isLeft ? 0.65 : 0.42,
              scale: 4.5,
              strobeSeqIndex: s,
            });
          }
        }
      }
    }
  }

  public onAdd(map: mapboxgl.Map, gl: WebGLRenderingContext): void {
    this.map = map;
    this.renderer = acquireSharedMapboxRenderer(map.getCanvas(), gl);
  }

  public render(_gl: WebGLRenderingContext, matrix: number[]): void {
    if (!this.renderer || !this.map || this.isDestroyed) return;
    if (this.markersSuppressed || (!this.showAirports && !this.showSeaports)) return;

    const zoom = this.map.getZoom();
    if (zoom < 10.8) {
      this.runwayLightsMesh.count = 0;
      this.portBeaconsMesh.count = 0;
      return;
    }

    const center = this.map.getCenter();
    const cellKey = `${center.lng.toFixed(2)}_${center.lat.toFixed(2)}_${this.showAirports ? 1 : 0}_${this.showSeaports ? 1 : 0}`;
    if (cellKey !== this.bakedCenterKey) {
      this.bakedCenterKey = cellKey;
      this.rebuildLightsNearCamera(center.lng, center.lat);
    }

    if (this.bakedLightPoints.length === 0 && this.bakedPortPoints.length === 0) return;

    const mercScale = mapboxgl.MercatorCoordinate.fromLngLat([center.lng, center.lat], 0)
      .meterInMercatorCoordinateUnits();
    const lightZoomScale = zoom < 13.0 ? 1.45 : zoom < 14.5 ? 1.15 : 0.92;
    const nowSec = performance.now() * 0.001;
    const activePhase = Math.floor(nowSec * 12) % 10;

    // 1. Aktualizuj światła pasów startowych (zero nowych alokacji obiektów w pętli!)
    const rwCount = Math.min(MAX_RUNWAY_LIGHTS, this.bakedLightPoints.length);
    this.runwayLightsMesh.count = rwCount;
    for (let i = 0; i < rwCount; i++) {
      const lp = this.bakedLightPoints[i];
      let pulseBoost = 1.0;
      if (lp.strobeSeqIndex >= 0) {
        pulseBoost = lp.strobeSeqIndex === activePhase ? 1.9 : 0.45;
      }
      const s = lp.scale * lightZoomScale * pulseBoost * mercScale;
      this.scratchDummy.position.set(lp.mercX, lp.mercY, lp.mercZ);
      this.scratchDummy.rotation.set(0, 0, 0);
      this.scratchDummy.scale.set(s, s, s);
      this.scratchDummy.updateMatrix();
      this.runwayLightsMesh.setMatrixAt(i, this.scratchDummy.matrix);
      this.scratchColor.setRGB(
        Math.min(1, lp.r * pulseBoost),
        Math.min(1, lp.g * pulseBoost),
        Math.min(1, lp.b * pulseBoost)
      );
      this.runwayLightsMesh.setColorAt(i, this.scratchColor);
    }
    this.runwayLightsMesh.instanceMatrix.needsUpdate = true;
    if (this.runwayLightsMesh.instanceColor) {
      this.runwayLightsMesh.instanceColor.needsUpdate = true;
    }

    // 2. Aktualizuj boje podejścia portowego
    const pbCount = Math.min(MAX_PORT_BEACONS, this.bakedPortPoints.length);
    this.portBeaconsMesh.count = pbCount;
    for (let i = 0; i < pbCount; i++) {
      const bp = this.bakedPortPoints[i];
      const wave = 0.72 + 0.38 * Math.sin(nowSec * 3.5 + bp.strobeSeqIndex * 0.8);
      const s = bp.scale * lightZoomScale * wave * mercScale;
      this.scratchDummy.position.set(bp.mercX, bp.mercY, bp.mercZ);
      this.scratchDummy.scale.set(s, s, s * 1.4);
      this.scratchDummy.updateMatrix();
      this.portBeaconsMesh.setMatrixAt(i, this.scratchDummy.matrix);
      this.scratchColor.setRGB(bp.r * wave, bp.g * wave, bp.b * wave);
      this.portBeaconsMesh.setColorAt(i, this.scratchColor);
    }
    this.portBeaconsMesh.instanceMatrix.needsUpdate = true;
    if (this.portBeaconsMesh.instanceColor) {
      this.portBeaconsMesh.instanceColor.needsUpdate = true;
    }

    this.scratchProjMat.fromArray(matrix);
    this.scratchLocalMat.identity();
    this.camera.projectionMatrix.copy(this.scratchProjMat);

    const gl2 = _gl as unknown as WebGL2RenderingContext;
    const prevVao = gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl2.bindVertexArray?.(null);
    this.renderer.resetState();
    _gl.clear(_gl.DEPTH_BUFFER_BIT);
    this.renderer.render(this.scene, this.camera);
    gl2.bindVertexArray?.(prevVao);
    requestSafeMapRepaint(this.map);
  }

  public setAirportsVisible(visible: boolean): void {
    this.showAirports = visible;
    this.bakedCenterKey = '';
    const vis = visible && !this.markersSuppressed ? 'visible' : 'none';
    [RUNWAYS_FILL_LAYER_ID, RUNWAYS_LINE_LAYER_ID, RUNWAYS_CENTERLINE_LAYER_ID].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    });
    this.updateMarkersLod();
    this.map.triggerRepaint();
  }

  public setSeaportsVisible(visible: boolean): void {
    this.showSeaports = visible;
    this.bakedCenterKey = '';
    const vis = visible && !this.markersSuppressed ? 'visible' : 'none';
    [SEAPORTS_QUAYS_FILL_LAYER_ID, SEAPORTS_QUAYS_GLOW_LAYER_ID, SEAPORTS_FAIRWAYS_LAYER_ID].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    });
    this.updateMarkersLod();
    this.map.triggerRepaint();
  }

  public setMarkersSuppressed(suppressed: boolean): void {
    this.markersSuppressed = suppressed;
    this.setAirportsVisible(this.showAirports);
    this.setSeaportsVisible(this.showSeaports);
  }

  public onRemove(): void {
    if (this.onMoveHorizonHandler) {
      this.map.off('move', this.onMoveHorizonHandler);
      this.onMoveHorizonHandler = null;
    }
    if (this.onZoomHorizonHandler) {
      this.map.off('zoom', this.onZoomHorizonHandler);
      this.onZoomHorizonHandler = null;
    }
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.onRemove();
    this.airportMarkers.forEach((m) => m.marker.remove());
    this.seaportMarkers.forEach((m) => m.marker.remove());
    this.airportMarkers = [];
    this.seaportMarkers = [];

    disposeThreeObjectTree(this.scene);
    releaseSharedMapboxRenderer(this.renderer);
    this.renderer = null;

    try {
      if (!this.map.getStyle()) return;
      [
        AIRPORTS_SEAPORTS_3D_LAYER_ID,
        RUNWAYS_CENTERLINE_LAYER_ID,
        RUNWAYS_LINE_LAYER_ID,
        RUNWAYS_FILL_LAYER_ID,
        SEAPORTS_FAIRWAYS_LAYER_ID,
        SEAPORTS_QUAYS_GLOW_LAYER_ID,
        SEAPORTS_QUAYS_FILL_LAYER_ID,
      ].forEach((id) => {
        if (this.map.getLayer(id)) this.map.removeLayer(id);
      });
      [
        RUNWAYS_CENTERLINE_SOURCE_ID,
        RUNWAYS_SOURCE_ID,
        SEAPORTS_FAIRWAYS_SOURCE_ID,
        SEAPORTS_QUAYS_SOURCE_ID,
      ].forEach((id) => {
        if (this.map.getSource(id)) this.map.removeSource(id);
      });
    } catch {
      // Mapa mogła zostać usunięta
    }
  }
}
