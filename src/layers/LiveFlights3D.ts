import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import {
  acquireSharedMapboxRenderer,
  releaseSharedMapboxRenderer,
  requestSafeMapRepaint,
} from '../utils/sharedMapboxRenderer';
import {
  buildGreatCircleTrajectory,
  fetchGlobalFlights,
  FlightRecord,
  generateHybridGlobalFlights,
  interpolateGreatCircle,
} from '../services/flightRadarService';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import { loadLocalGltf, polishGltfMaterials } from '../components/sceneExplorerAssets';

const GLOBE_AIRCRAFT_GLB_PATH = '/models/aviation/Airplane by Poly by Google - a3XrQkLNna9.glb';
const MAX_GLB_FLIGHT_INSTANCES = 6;
const GLB_LOD_MIN_ZOOM = 12.0;

export const FLIGHTS_GPU_CUSTOM_LAYER_ID = 'terravision-flights-gpu-layer';
const FLIGHT_ROUTE_SOURCE_ID = 'terravision-flight-route-source';
const ROUTE_GLOW_LAYER_ID = 'terravision-flight-route-glow';
const ROUTE_PAST_LAYER_ID = 'terravision-flight-route-past';
const ROUTE_PREDICTED_LAYER_ID = 'terravision-flight-route-predicted';
const ROUTE_HUBS_LAYER_ID = 'terravision-flight-route-hubs';

const CONTRAIL_STEPS = 8; // 9 punktów na smugę kondensacyjną -> 1 draw call GPU dla wszystkich 250 lotów
const DEG_TO_RAD = Math.PI / 180;
const GLOBE_R = 1303.7972938;

const EMPTY_FC: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

function wrapDeltaDeg(delta: number): number {
  let d = delta;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

function latToMercY(latDeg: number): number {
  const rad = Math.max(-85.05, Math.min(85.05, latDeg)) * DEG_TO_RAD;
  const sinLat = Math.max(-0.9994, Math.min(0.9994, Math.sin(rad)));
  return 0.5 - (0.25 * Math.log((1 + sinLat) / (1 - sinLat))) / Math.PI;
}

function createJetSpriteCanvas(isSelected: boolean): HTMLCanvasElement {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.scale(1.38, 1.38);

  ctx.shadowColor = isSelected ? '#ffb829' : 'rgba(56, 189, 248, 0.7)';
  ctx.shadowBlur = isSelected ? 10 : 5;

  // Skośne skrzydła główne (dziób w stronę -Y = UV.y +1 po flipY)
  ctx.fillStyle = isSelected ? '#ffb829' : '#e2e8f0';
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(23, 7);
  ctx.lineTo(23, 11);
  ctx.lineTo(3, 4);
  ctx.lineTo(-3, 4);
  ctx.lineTo(-23, 11);
  ctx.lineTo(-23, 7);
  ctx.closePath();
  ctx.fill();

  // Statecznik poziomy (ogon)
  ctx.fillStyle = isSelected ? '#f59e0b' : '#cbd5e1';
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.lineTo(9, 21);
  ctx.lineTo(9, 24);
  ctx.lineTo(0, 20);
  ctx.lineTo(-9, 24);
  ctx.lineTo(-9, 21);
  ctx.closePath();
  ctx.fill();

  // Smukły biały kadłub 3D
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.quadraticCurveTo(3.8, -15, 3.4, 7);
  ctx.lineTo(0, 24);
  ctx.lineTo(-3.4, 7);
  ctx.quadraticCurveTo(-3.8, -15, 0, -24);
  ctx.closePath();
  ctx.fill();

  // Okna kokpitu
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(0, -16, 1.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return canvas;
}

const SHARED_FLIGHT_PROJECTION_GLSL = `
  const float DEG2RAD = 0.017453292519943295;
  const float GLOBE_R = ${GLOBE_R};

  uniform mat4 uMercatorMatrix;
  uniform mat4 uGlobeViewProj;
  uniform mat4 uInvGlobeToMerc;
  uniform vec4 uOriginClip;
  uniform vec2 uOriginMerc;
  uniform float uUseGlobe;
  uniform float uTransition;
  uniform float uHasGlobeToMerc;
  uniform vec4 uGlobeClipPlane;
  uniform float uHasClipPlane;
  uniform vec2 uViewport;

  vec4 projectFlightPt(vec2 lngLatDeg, vec2 deltaMerc, float altitudeRatio, out float horizonDot) {
    float lngRad = lngLatDeg.x * DEG2RAD;
    float latRad = clamp(lngLatDeg.y, -85.0, 85.0) * DEG2RAD;

    float cosLat = cos(latRad);
    float r = GLOBE_R * (1.0 + altitudeRatio);
    vec3 globePos = vec3(
      cosLat * sin(lngRad) * r,
      -sin(latRad) * r,
      cosLat * cos(lngRad) * r
    );

    horizonDot = dot(uGlobeClipPlane.xyz, globePos) + uGlobeClipPlane.w;

    if (uUseGlobe > 0.5 && uTransition < 0.01) {
      return uGlobeViewProj * vec4(globePos, 1.0);
    }

    if (uUseGlobe > 0.5 && uHasGlobeToMerc > 0.5) {
      vec4 mercPos = vec4(uOriginMerc + deltaMerc, altitudeRatio * 0.00025, 1.0);
      vec4 mercInGlobe = uInvGlobeToMerc * mercPos;
      vec3 blended = mix(globePos, mercInGlobe.xyz / max(0.0001, mercInGlobe.w), uTransition);
      return uGlobeViewProj * vec4(blended, 1.0);
    }

    return uOriginClip + uMercatorMatrix * vec4(deltaMerc, altitudeRatio * 0.000025, 0.0);
  }
`;

/**
 * Silnik 60 FPS GPU-Native dla 250 globalnych lotów + smug kondensacyjnych + płynnego śledzenia z kokpitu.
 * Zero wywołań GeoJSONSource.setData() w pętli klatek (tylko 2 wywołania draw-call WebGL na klatkę).
 */
export class LiveFlights3DManager {
  private map: mapboxgl.Map;
  private flights: FlightRecord[] = [];
  private feedSource: 'opensky-live' | 'hybrid-simulated' = 'hybrid-simulated';
  private selectedFlightId: string | null = null;
  private followingFlightId: string | null = null;
  private followLockReadyAt = 0;
  private smoothedFollowBearing: number | null = null;
  private followCameraRafId: number | null = null;
  private pendingFollowLng = 0;
  private pendingFollowLat = 0;
  private pendingFollowBearing = 0;
  private onFlightSelect: (flight: FlightRecord | null) => void;

  private isVisible = true;
  private isDestroyed = false;
  private lastFrameTime = performance.now();
  private lastUiNotifyTime = 0;
  private lastRouteUpdateTime = 0;
  private lastHoverCheckTime = 0;
  private lastTrailGeoUploadTime = 0;
  private refreshIntervalId: number | null = null;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private jetNormalTexture!: THREE.CanvasTexture;
  private jetSelectedTexture!: THREE.CanvasTexture;

  // LOD 3D .glb dla samolotów przy dużym zbliżeniu (zoom >= 12) lub w trybie Follow Plane
  private glbScene: THREE.Scene;
  private glbCamera: THREE.Camera;
  private glbSlots: THREE.Group[] = [];
  private glbLoadRequested = false;
  private glbReady = false;
  private glbActiveFlights: FlightRecord[] = [];
  private glbActiveIdSet: Set<string> = new Set();
  private tmpGlbModelMat = new THREE.Matrix4();
  private tmpGlbRotXMat = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  private tmpGlbRotYMat = new THREE.Matrix4();
  private tmpGlbScaleVec = new THREE.Vector3();

  // GPU bufory smug kondensacyjnych
  private trailGeometry!: THREE.BufferGeometry;
  private trailLngLatAttr!: THREE.BufferAttribute;
  private trailNextLngLatAttr!: THREE.BufferAttribute;
  private trailDeltaMercAttr!: THREE.BufferAttribute;
  private trailNextDeltaMercAttr!: THREE.BufferAttribute;
  private trailMetaAttr!: THREE.BufferAttribute; // (side, along, selected, visibility)
  private trailMaterial!: THREE.ShaderMaterial;
  private trailMesh!: THREE.Mesh;

  // GPU bufory 250 sylwetek samolotów
  private planeGeometry!: THREE.BufferGeometry;
  private planeLngLatAttr!: THREE.BufferAttribute;
  private planeNextLngLatAttr!: THREE.BufferAttribute;
  private planeDeltaMercAttr!: THREE.BufferAttribute;
  private planeNextDeltaMercAttr!: THREE.BufferAttribute;
  private planeCornerAttr!: THREE.BufferAttribute;
  private planeMetaAttr!: THREE.BufferAttribute; // (selected, visibility, sizeScale)
  private planeMaterial!: THREE.ShaderMaterial;
  private planeMesh!: THREE.Mesh;

  // Reużywalne bufory pomocnicze (0 alokacji na klatkę)
  private tmpProjMat = new THREE.Matrix4();
  private tmpViewMat = new THREE.Matrix4();
  private tmpGlobeViewProj = new THREE.Matrix4();
  private tmpMercMat = new THREE.Matrix4();
  private tmpInvG2M = new THREE.Matrix4();
  private tmpClipVec = new THREE.Vector4(0, 0, 0, 1);
  private tmpOriginClip = new THREE.Vector4(0, 0, 0, 1);
  private acceptedLng = new Float32Array(300);
  private acceptedLat = new Float32Array(300);

  private onMapClickHandler: ((e: mapboxgl.MapMouseEvent) => void) | null = null;
  private onMapMouseMoveHandler: ((e: mapboxgl.MapMouseEvent) => void) | null = null;

  constructor(map: mapboxgl.Map, onFlightSelect: (flight: FlightRecord | null) => void) {
    this.map = map;
    this.onFlightSelect = onFlightSelect;
    this.flights = generateHybridGlobalFlights(250);
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();

    // Dedykowana lekka scena 3D dla lokalnego modelu .glb samolotu (LOD zoom >= 12 / Follow Plane)
    this.glbScene = new THREE.Scene();
    this.glbCamera = new THREE.Camera();
    this.glbScene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.55));
    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.2);
    keyLight.position.set(1.2, 2.4, 1.6);
    this.glbScene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-1.5, 1.0, -1.2);
    this.glbScene.add(rimLight);
  }

  private ensureGlbAircraftLoaded(): void {
    if (this.glbLoadRequested || this.isDestroyed) return;
    this.glbLoadRequested = true;

    loadLocalGltf(GLOBE_AIRCRAFT_GLB_PATH)
      .then((gltf) => {
        if (this.isDestroyed) {
          disposeThreeObjectTree(gltf.scene);
          return;
        }
        polishGltfMaterials(gltf.scene);

        // Normalizacja modelu wg Box3 do długości 1.0 w osi Z i środka w (0, 0, 0)
        gltf.scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(gltf.scene);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const normScale = 1.0 / Math.max(0.001, size.z);

        const baseTemplate = new THREE.Group();
        gltf.scene.scale.setScalar(normScale);
        gltf.scene.position.set(-center.x * normScale, -center.y * normScale, -center.z * normScale);
        baseTemplate.add(gltf.scene);

        // Pre-alokacja puli slotów .glb (zero alokacji w pętli klatek!)
        for (let i = 0; i < MAX_GLB_FLIGHT_INSTANCES; i++) {
          const slot = i === 0 ? baseTemplate : baseTemplate.clone(true);
          slot.visible = false;
          this.glbScene.add(slot);
          this.glbSlots.push(slot);
        }
        this.glbReady = true;
        this.map.triggerRepaint();
      })
      .catch((err) => {
        console.warn('[LiveFlights3D] Local airplane .glb load warning:', err);
      });
  }

  public init(): void {
    this.buildGpuMeshes();

    if (!this.map.getSource(FLIGHT_ROUTE_SOURCE_ID)) {
      this.map.addSource(FLIGHT_ROUTE_SOURCE_ID, {
        type: 'geojson',
        lineMetrics: true,
        data: EMPTY_FC,
      });
    }

    // Warstwy trasy wybranego samolotu (aktualizowane tylko przy wyborze i co ~2.5 s)
    if (!this.map.getLayer(ROUTE_GLOW_LAYER_ID)) {
      this.map.addLayer({
        id: ROUTE_GLOW_LAYER_ID,
        type: 'line',
        source: FLIGHT_ROUTE_SOURCE_ID,
        filter: ['in', ['get', 'segment'], ['literal', ['past', 'predicted']]],
        paint: {
          'line-color': ['match', ['get', 'segment'], 'past', '#ffb829', '#8052ff'],
          'line-width': 7.5,
          'line-blur': 5,
          'line-opacity': 0.5,
          'line-emissive-strength': 1.0,
        },
      });
    }

    if (!this.map.getLayer(ROUTE_PAST_LAYER_ID)) {
      this.map.addLayer({
        id: ROUTE_PAST_LAYER_ID,
        type: 'line',
        source: FLIGHT_ROUTE_SOURCE_ID,
        filter: ['==', ['get', 'segment'], 'past'],
        paint: {
          'line-color': '#ffb829',
          'line-width': 2.6,
          'line-opacity': 0.96,
          'line-emissive-strength': 1.0,
        },
      });
    }

    if (!this.map.getLayer(ROUTE_PREDICTED_LAYER_ID)) {
      this.map.addLayer({
        id: ROUTE_PREDICTED_LAYER_ID,
        type: 'line',
        source: FLIGHT_ROUTE_SOURCE_ID,
        filter: ['==', ['get', 'segment'], 'predicted'],
        paint: {
          'line-color': '#ffffff',
          'line-width': 1.8,
          'line-dasharray': [2.5, 2.0],
          'line-opacity': 0.85,
          'line-emissive-strength': 1.0,
        },
      });
    }

    if (!this.map.getLayer(ROUTE_HUBS_LAYER_ID)) {
      this.map.addLayer({
        id: ROUTE_HUBS_LAYER_ID,
        type: 'circle',
        source: FLIGHT_ROUTE_SOURCE_ID,
        filter: ['==', ['get', 'segment'], 'hub'],
        paint: {
          'circle-radius': 5.2,
          'circle-color': '#ffb829',
          'circle-stroke-width': 2.0,
          'circle-stroke-color': '#000d10',
          'circle-emissive-strength': 1.0,
        },
      });
    }

    if (!this.map.getLayer(FLIGHTS_GPU_CUSTOM_LAYER_ID)) {
      const customLayer: mapboxgl.CustomLayerInterface = {
        id: FLIGHTS_GPU_CUSTOM_LAYER_ID,
        type: 'custom',
        renderingMode: '3d',
        onAdd: (map, gl) => {
          this.renderer = acquireSharedMapboxRenderer(map.getCanvas(), gl);
        },
        render: (
          gl: WebGLRenderingContext,
          matrix: number[],
          projection?: any,
          projectionToMercatorMatrix?: number[],
          projectionToMercatorTransition?: number,
          centerInMercator?: number[],
          _pixelsPerMeterRatio?: number,
          renderParameters?: any
        ) => {
          this.renderFrame(
            gl,
            matrix,
            projection,
            projectionToMercatorMatrix,
            projectionToMercatorTransition,
            centerInMercator,
            renderParameters
          );
        },
      };
      this.map.addLayer(customLayer);
    }

    this.bindInteractions();
    this.refreshOpenSkyFeed();
    this.refreshIntervalId = window.setInterval(() => this.refreshOpenSkyFeed(), 35000);
  }

  private createUniforms(): Record<string, THREE.IUniform> {
    return {
      uMercatorMatrix: { value: new THREE.Matrix4() },
      uGlobeViewProj: { value: new THREE.Matrix4() },
      uInvGlobeToMerc: { value: new THREE.Matrix4() },
      uOriginClip: { value: new THREE.Vector4(0, 0, 0, 1) },
      uOriginMerc: { value: new THREE.Vector2(0.5, 0.5) },
      uUseGlobe: { value: 1.0 },
      uTransition: { value: 0.0 },
      uHasGlobeToMerc: { value: 0.0 },
      uGlobeClipPlane: { value: new THREE.Vector4(0, 0, 0, 1) },
      uHasClipPlane: { value: 0.0 },
      uViewport: { value: new THREE.Vector2(1280, 720) },
      uZoom: { value: 2.0 },
    };
  }

  private buildGpuMeshes(): void {
    const flightCount = this.flights.length;
    const ptsPerTrail = CONTRAIL_STEPS + 1;
    const trailVerts = flightCount * ptsPerTrail * 2;
    const trailIndices: number[] = [];

    for (let f = 0; f < flightCount; f++) {
      const base = f * ptsPerTrail * 2;
      for (let s = 0; s < CONTRAIL_STEPS; s++) {
        const i0 = base + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        trailIndices.push(i0, i1, i2, i1, i3, i2);
      }
    }

    this.trailLngLatAttr = new THREE.BufferAttribute(new Float32Array(trailVerts * 2), 2);
    this.trailNextLngLatAttr = new THREE.BufferAttribute(new Float32Array(trailVerts * 2), 2);
    this.trailDeltaMercAttr = new THREE.BufferAttribute(new Float32Array(trailVerts * 2), 2);
    this.trailNextDeltaMercAttr = new THREE.BufferAttribute(new Float32Array(trailVerts * 2), 2);
    this.trailMetaAttr = new THREE.BufferAttribute(new Float32Array(trailVerts * 4), 4);
    this.trailLngLatAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailNextLngLatAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailDeltaMercAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailNextDeltaMercAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailMetaAttr.setUsage(THREE.DynamicDrawUsage);

    this.trailGeometry = new THREE.BufferGeometry();
    this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(trailVerts * 3), 3));
    this.trailGeometry.setAttribute('aLngLat', this.trailLngLatAttr);
    this.trailGeometry.setAttribute('aNextLngLat', this.trailNextLngLatAttr);
    this.trailGeometry.setAttribute('aDeltaMerc', this.trailDeltaMercAttr);
    this.trailGeometry.setAttribute('aNextDeltaMerc', this.trailNextDeltaMercAttr);
    this.trailGeometry.setAttribute('aMeta', this.trailMetaAttr);
    this.trailGeometry.setIndex(trailIndices);

    this.trailMaterial = new THREE.ShaderMaterial({
      uniforms: this.createUniforms(),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec2 aLngLat;
        attribute vec2 aNextLngLat;
        attribute vec2 aDeltaMerc;
        attribute vec2 aNextDeltaMerc;
        attribute vec4 aMeta;
        uniform float uZoom;
        varying vec4 vMeta;
        varying float vHorizonDot;
        ${SHARED_FLIGHT_PROJECTION_GLSL}
        void main() {
          vMeta = aMeta;
          float hNext;
          vec4 pCur = projectFlightPt(aLngLat, aDeltaMerc, 0.0020, vHorizonDot);
          vec4 pNext = projectFlightPt(aNextLngLat, aNextDeltaMerc, 0.0020, hNext);

          vec2 curScr = pCur.xy / max(0.0001, pCur.w);
          vec2 nextScr = pNext.xy / max(0.0001, pNext.w);
          vec2 diff = (nextScr - curScr) * uViewport;
          float len = length(diff);
          vec2 dir = len > 0.001 ? (diff / len) : vec2(0.0, 1.0);
          vec2 perp = vec2(-dir.y, dir.x);

          float widthPx = mix(1.3, 4.2, clamp((uZoom - 1.5) / 8.5, 0.0, 1.0));
          widthPx *= mix(0.45, 1.1, aMeta.y);
          if (aMeta.z > 0.5) widthPx *= 1.5;

          vec4 pos = pCur;
          pos.xy += perp * aMeta.x * widthPx * pos.w / max(vec2(1.0), uViewport);
          gl_Position = pos;
        }
      `,
      fragmentShader: `
        uniform float uUseGlobe;
        uniform float uHasClipPlane;
        varying vec4 vMeta;
        varying float vHorizonDot;
        void main() {
          if (uUseGlobe > 0.5 && uHasClipPlane > 0.5 && vHorizonDot < -0.01) {
            discard;
          }
          float vis = vMeta.w;
          if (vis < 0.01) discard;

          float sideDist = abs(vMeta.x);
          float alongFade = pow(clamp(vMeta.y, 0.0, 1.0), 1.8);
          float halo = exp(-sideDist * sideDist * 3.0) * 0.42;
          float core = smoothstep(0.35, 0.0, sideDist) * 0.8;

          vec3 baseCol = mix(vec3(0.22, 0.74, 0.97), vec3(1.0, 0.72, 0.16), vMeta.z);
          vec3 coreCol = mix(vec3(0.92, 0.98, 1.0), vec3(1.0, 0.96, 0.75), vMeta.z);
          vec3 col = mix(baseCol, coreCol, clamp(core, 0.0, 1.0));

          float alpha = (halo + core) * alongFade * vis * 0.78;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.92));
        }
      `,
    });

    this.trailMesh = new THREE.Mesh(this.trailGeometry, this.trailMaterial);
    this.trailMesh.frustumCulled = false;
    this.scene.add(this.trailMesh);

    // 2. 250 rzeźbiarskich sylwetek samolotów (1 quad na maszynę = 1 draw call!)
    this.jetNormalTexture = new THREE.CanvasTexture(createJetSpriteCanvas(false));
    this.jetNormalTexture.minFilter = THREE.LinearFilter;
    this.jetNormalTexture.magFilter = THREE.LinearFilter;
    this.jetSelectedTexture = new THREE.CanvasTexture(createJetSpriteCanvas(true));
    this.jetSelectedTexture.minFilter = THREE.LinearFilter;
    this.jetSelectedTexture.magFilter = THREE.LinearFilter;

    const planeVerts = flightCount * 4;
    const pCorner = new Float32Array(planeVerts * 2);
    const planeIndices: number[] = [];
    const cornerUV: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let f = 0; f < flightCount; f++) {
      const b = f * 4;
      for (let c = 0; c < 4; c++) {
        pCorner[(b + c) * 2] = cornerUV[c][0];
        pCorner[(b + c) * 2 + 1] = cornerUV[c][1];
      }
      planeIndices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }

    this.planeLngLatAttr = new THREE.BufferAttribute(new Float32Array(planeVerts * 2), 2);
    this.planeNextLngLatAttr = new THREE.BufferAttribute(new Float32Array(planeVerts * 2), 2);
    this.planeDeltaMercAttr = new THREE.BufferAttribute(new Float32Array(planeVerts * 2), 2);
    this.planeNextDeltaMercAttr = new THREE.BufferAttribute(new Float32Array(planeVerts * 2), 2);
    this.planeCornerAttr = new THREE.BufferAttribute(pCorner, 2);
    this.planeMetaAttr = new THREE.BufferAttribute(new Float32Array(planeVerts * 3), 3);

    this.planeLngLatAttr.setUsage(THREE.DynamicDrawUsage);
    this.planeNextLngLatAttr.setUsage(THREE.DynamicDrawUsage);
    this.planeDeltaMercAttr.setUsage(THREE.DynamicDrawUsage);
    this.planeNextDeltaMercAttr.setUsage(THREE.DynamicDrawUsage);
    this.planeMetaAttr.setUsage(THREE.DynamicDrawUsage);

    this.planeGeometry = new THREE.BufferGeometry();
    this.planeGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(planeVerts * 3), 3));
    this.planeGeometry.setAttribute('aLngLat', this.planeLngLatAttr);
    this.planeGeometry.setAttribute('aNextLngLat', this.planeNextLngLatAttr);
    this.planeGeometry.setAttribute('aDeltaMerc', this.planeDeltaMercAttr);
    this.planeGeometry.setAttribute('aNextDeltaMerc', this.planeNextDeltaMercAttr);
    this.planeGeometry.setAttribute('aCorner', this.planeCornerAttr);
    this.planeGeometry.setAttribute('aPlaneMeta', this.planeMetaAttr);
    this.planeGeometry.setIndex(planeIndices);

    const planeUniforms = this.createUniforms();
    planeUniforms.uJetTex = { value: this.jetNormalTexture };
    planeUniforms.uJetSelTex = { value: this.jetSelectedTexture };

    this.planeMaterial = new THREE.ShaderMaterial({
      uniforms: planeUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute vec2 aLngLat;
        attribute vec2 aNextLngLat;
        attribute vec2 aDeltaMerc;
        attribute vec2 aNextDeltaMerc;
        attribute vec2 aCorner;
        attribute vec3 aPlaneMeta;
        uniform float uZoom;
        varying vec2 vUv;
        varying vec3 vPlaneMeta;
        varying float vHorizonDot;
        ${SHARED_FLIGHT_PROJECTION_GLSL}
        void main() {
          vUv = aCorner * 0.5 + 0.5;
          vPlaneMeta = aPlaneMeta;
          float hNext;
          vec4 pCur = projectFlightPt(aLngLat, aDeltaMerc, 0.0022, vHorizonDot);
          vec4 pNext = projectFlightPt(aNextLngLat, aNextDeltaMerc, 0.0022, hNext);

          vec2 curScr = pCur.xy / max(0.0001, pCur.w);
          vec2 nextScr = pNext.xy / max(0.0001, pNext.w);
          vec2 diff = (nextScr - curScr) * uViewport;
          float len = length(diff);
          vec2 fwd = len > 0.001 ? (diff / len) : vec2(0.0, 1.0);
          vec2 right = vec2(fwd.y, -fwd.x);

          float zt = clamp((uZoom - 1.5) / 8.5, 0.0, 1.0);
          // Half-size w pikselach CSS: na globie ~12-14 px, przy zbliżeniu ~22-26 px
          float baseHalfPx = mix(6.8, 13.5, zt);
          float sz = baseHalfPx * aPlaneMeta.z;
          if (aPlaneMeta.x > 0.5) sz *= 1.45;

          vec2 scrOffset = right * (aCorner.x * sz) + fwd * (aCorner.y * sz);
          vec4 pos = pCur;
          pos.xy += scrOffset * pos.w * 2.0 / max(vec2(1.0), uViewport);
          gl_Position = pos;
        }
      `,
      fragmentShader: `
        uniform float uUseGlobe;
        uniform float uHasClipPlane;
        uniform sampler2D uJetTex;
        uniform sampler2D uJetSelTex;
        varying vec2 vUv;
        varying vec3 vPlaneMeta;
        varying float vHorizonDot;

        void main() {
          if (uUseGlobe > 0.5 && uHasClipPlane > 0.5 && vHorizonDot < -0.01) {
            discard;
          }
          float vis = vPlaneMeta.y;
          if (vis < 0.01) discard;

          vec4 texCol = vPlaneMeta.x > 0.5
            ? texture2D(uJetSelTex, vUv)
            : texture2D(uJetTex, vUv);
          float alpha = texCol.a * vis;
          if (alpha < 0.04) discard;
          gl_FragColor = vec4(texCol.rgb, alpha);
        }
      `,
    });

    this.planeMesh = new THREE.Mesh(this.planeGeometry, this.planeMaterial);
    this.planeMesh.frustumCulled = false;
    this.scene.add(this.planeMesh);
  }

  private renderFrame(
    gl: WebGLRenderingContext,
    matrix: number[],
    projection?: any,
    projectionToMercatorMatrix?: number[],
    projectionToMercatorTransition?: number,
    _centerInMercator?: number[],
    renderParameters?: any
  ): void {
    if (!this.renderer || !this.isVisible || this.isDestroyed) return;

    const zoom = this.map.getZoom();
    const isFollowing = Boolean(this.followingFlightId);
    if (zoom >= 17.5 && !isFollowing) return;

    if (zoom >= GLB_LOD_MIN_ZOOM || isFollowing) {
      this.ensureGlbAircraftLoaded();
    }

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    const isCameraFlying = (this.map.isMoving() || this.map.isZooming()) && !this.followingFlightId;
    const isGlobe = projection?.name === 'globe' && Boolean(renderParameters);
    const transition = projectionToMercatorTransition ?? 0;
    const canRenderGlbMercator = !isGlobe || transition >= 0.92;

    // 1. Płynny krok symulacji 60 FPS (podczas szybkiego przelotu flyTo wstrzymujemy 2250 wyliczeń trygonometrycznych smug!)
    const count = this.flights.length;
    let followedFlight: FlightRecord | null = null;
    let selectedFlight: FlightRecord | null = null;

    for (let i = 0; i < count; i++) {
      const f = this.flights[i];
      if (!isCameraFlying) {
        if (f.isSimulated) {
          f.progress += dt * 0.0022 * (f.velocityMs / 250);
          if (f.progress >= 0.99) {
            f.progress = 0.02;
          }
          const pos = interpolateGreatCircle(
            f.originHub.lng,
            f.originHub.lat,
            f.destinationHub.lng,
            f.destinationHub.lat,
            f.progress
          );
          f.lng = pos.lng;
          f.lat = pos.lat;
          f.trueTrack = pos.bearing;
        } else {
          const headingRad = f.trueTrack * DEG_TO_RAD;
          const degPerSec = (f.velocityMs / 111320) * 1.8;
          f.lng += Math.sin(headingRad) * degPerSec * dt;
          f.lat += Math.cos(headingRad) * degPerSec * dt;
        }
      }

      if (f.id === this.selectedFlightId) selectedFlight = f;
      if (f.id === this.followingFlightId) followedFlight = f;
    }

    // 2. Płynne 60 FPS śledzenie samolotu (wykonywane czysto przed kolejną klatką w rAF, nigdy w środku render())
    if (followedFlight && now >= this.followLockReadyAt) {
      if (this.smoothedFollowBearing === null) {
        this.smoothedFollowBearing = this.map.getBearing();
      }
      const deltaB = wrapDeltaDeg(followedFlight.trueTrack - this.smoothedFollowBearing);
      this.smoothedFollowBearing += deltaB * Math.min(1, dt * 4.0);
      this.pendingFollowLng = followedFlight.lng;
      this.pendingFollowLat = followedFlight.lat;
      this.pendingFollowBearing = this.smoothedFollowBearing;

      if (this.followCameraRafId === null) {
        this.followCameraRafId = requestAnimationFrame(() => {
          this.followCameraRafId = null;
          if (!this.isDestroyed && this.followingFlightId && this.isVisible) {
            this.map.jumpTo({
              center: [this.pendingFollowLng, this.pendingFollowLat],
              bearing: this.pendingFollowBearing,
            });
          }
        });
      }
    }

    // Rzadka aktualizacja karty React UI (raz na 1.0 s) i podziału trasy (raz na 2.5 s) -> zero zacięć UI
    if (selectedFlight && now - this.lastUiNotifyTime > 1000) {
      this.lastUiNotifyTime = now;
      this.onFlightSelect({ ...selectedFlight });
    }
    if (selectedFlight && now - this.lastRouteUpdateTime > 2500) {
      this.lastRouteUpdateTime = now;
      this.updateRouteGeoJSON(selectedFlight);
    }

    // 3. Wyznacz loty kwalifikujące się do modelu 3D .glb (LOD: zoom >= 12 lub aktywny Follow Plane)
    const center = this.map.getCenter();
    const originLng = center.lng;
    this.glbActiveFlights.length = 0;
    this.glbActiveIdSet.clear();

    if (this.glbReady && canRenderGlbMercator) {
      if (followedFlight && zoom >= 5.5) {
        this.glbActiveFlights.push(followedFlight);
        this.glbActiveIdSet.add(followedFlight.id);
      }
      if (zoom >= GLB_LOD_MIN_ZOOM && this.glbActiveFlights.length < MAX_GLB_FLIGHT_INSTANCES) {
        const searchDeg = Math.max(0.06, 0.55 / Math.pow(2, Math.max(0, zoom - GLB_LOD_MIN_ZOOM)));
        for (let i = 0; i < count; i++) {
          const f = this.flights[i];
          if (this.glbActiveIdSet.has(f.id)) continue;
          if (
            Math.abs(wrapDeltaDeg(f.lng - center.lng)) <= searchDeg &&
            Math.abs(f.lat - center.lat) <= searchDeg
          ) {
            this.glbActiveFlights.push(f);
            this.glbActiveIdSet.add(f.id);
            if (this.glbActiveFlights.length >= MAX_GLB_FLIGHT_INSTANCES) break;
          }
        }
      }
    }

    // Jeśli jesteśmy bardzo blisko na ulicy (zoom >= 12) bez Follow Plane i bez samolotów w oknie, oszczędzamy GPU
    if (zoom >= GLB_LOD_MIN_ZOOM && !isFollowing && this.glbActiveFlights.length === 0) {
      return;
    }

    const originMerc = mapboxgl.MercatorCoordinate.fromLngLat([center.lng, center.lat], 0);
    const ox = originMerc.x;
    const oy = originMerc.y;

    const clipX = matrix[0] * ox + matrix[4] * oy + matrix[12];
    const clipY = matrix[1] * ox + matrix[5] * oy + matrix[13];
    const clipZ = matrix[2] * ox + matrix[6] * oy + matrix[14];
    const clipW = matrix[3] * ox + matrix[7] * oy + matrix[15];
    this.tmpOriginClip.set(clipX, clipY, clipZ, clipW);

    const shouldRebuildBuffers =
      this.lastTrailGeoUploadTime === 0 ||
      !isCameraFlying ||
      !isGlobe ||
      transition >= 0.01 ||
      this.glbActiveFlights.length > 0 ||
      now - this.lastTrailGeoUploadTime > 90;

    if (shouldRebuildBuffers) {
      this.lastTrailGeoUploadTime = now;
      const tLL = this.trailLngLatAttr.array as Float32Array;
      const tNLL = this.trailNextLngLatAttr.array as Float32Array;
      const tDM = this.trailDeltaMercAttr.array as Float32Array;
      const tNDM = this.trailNextDeltaMercAttr.array as Float32Array;
      const tMeta = this.trailMetaAttr.array as Float32Array;

      const pLL = this.planeLngLatAttr.array as Float32Array;
      const pNLL = this.planeNextLngLatAttr.array as Float32Array;
      const pDM = this.planeDeltaMercAttr.array as Float32Array;
      const pNDM = this.planeNextDeltaMercAttr.array as Float32Array;
      const pMeta = this.planeMetaAttr.array as Float32Array;

      // Anty-nakładanie samolotów na niskim zoomie (0 alokacji, zawsze widoczny wybrany lot)
      const minSepDeg = zoom < 6.5 ? (20.0 * 360.0) / (512.0 * Math.pow(2.0, zoom)) : 0.0;
      const minSepDegSq = minSepDeg * minSepDeg;
      let acceptedCount = 0;

      if (selectedFlight) {
        this.acceptedLng[acceptedCount] = selectedFlight.lng;
        this.acceptedLat[acceptedCount] = selectedFlight.lat;
        acceptedCount++;
      }

      const ptsPerTrail = CONTRAIL_STEPS + 1;
      const zoomFadeOut = zoom >= GLB_LOD_MIN_ZOOM && !isFollowing ? 0.0 : 1.0;

      for (let i = 0; i < count; i++) {
        const f = this.flights[i];
        const isSelected = f.id === this.selectedFlightId;
        const isRenderedAsGlb = this.glbActiveIdSet.has(f.id);
        const selectedFlag = isSelected ? 1.0 : 0.0;

        let vis = isRenderedAsGlb || isSelected ? 1.0 : zoomFadeOut;
        if (!isSelected && minSepDegSq > 0 && vis > 0.01) {
          const cosLat = Math.max(0.18, Math.cos(f.lat * DEG_TO_RAD));
          let overlaps = false;
          for (let a = 0; a < acceptedCount; a++) {
            const dLat = f.lat - this.acceptedLat[a];
            if (Math.abs(dLat) >= minSepDeg) continue;
            const dLng = wrapDeltaDeg(f.lng - this.acceptedLng[a]) * cosLat;
            if (dLat * dLat + dLng * dLng < minSepDegSq) {
              overlaps = true;
              break;
            }
          }
          if (overlaps) {
            vis = 0.0;
          } else if (acceptedCount < this.acceptedLng.length) {
            this.acceptedLng[acceptedCount] = f.lng;
            this.acceptedLat[acceptedCount] = f.lat;
            acceptedCount++;
          }
        }

        const headingRad = f.trueTrack * DEG_TO_RAD;
        const fwdLng = f.lng + Math.sin(headingRad) * 0.05;
        const fwdLat = f.lat + Math.cos(headingRad) * 0.05;

        // Smuga kondensacyjna (9 punktów wzdłuż łuku ortodromy za samolotem)
        const tBase = i * ptsPerTrail * 2;
        const trailSpan = f.isSimulated ? Math.min(0.085, f.progress * 0.85) : 0.0;

        for (let s = 0; s <= CONTRAIL_STEPS; s++) {
          const frac = s / CONTRAIL_STEPS; // 0 = koniec ogona, 1 = samolot
          let ptLng = f.lng;
          let ptLat = f.lat;
          let nextLng = fwdLng;
          let nextLat = fwdLat;

          if (s < CONTRAIL_STEPS) {
            if (f.isSimulated) {
              const sampleP = Math.max(0.002, f.progress - (1 - frac) * trailSpan);
              const sp = interpolateGreatCircle(
                f.originHub.lng,
                f.originHub.lat,
                f.destinationHub.lng,
                f.destinationHub.lat,
                sampleP
              );
              ptLng = sp.lng;
              ptLat = sp.lat;
              const bRad = sp.bearing * DEG_TO_RAD;
              nextLng = ptLng + Math.sin(bRad) * 0.05;
              nextLat = ptLat + Math.cos(bRad) * 0.05;
            } else {
              const backDist = (1 - frac) * 2.4;
              ptLng = f.lng - Math.sin(headingRad) * backDist;
              ptLat = f.lat - Math.cos(headingRad) * backDist;
              nextLng = ptLng + Math.sin(headingRad) * 0.05;
              nextLat = ptLat + Math.cos(headingRad) * 0.05;
            }
          }

          const dMx = wrapDeltaDeg(ptLng - originLng) / 360;
          const dMy = latToMercY(ptLat) - oy;
          const ndMx = wrapDeltaDeg(nextLng - originLng) / 360;
          const ndMy = latToMercY(nextLat) - oy;

          for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
            const vIdx = tBase + s * 2 + sideIdx;
            const side = sideIdx === 0 ? -1 : 1;
            tLL[vIdx * 2] = ptLng;
            tLL[vIdx * 2 + 1] = ptLat;
            tNLL[vIdx * 2] = nextLng;
            tNLL[vIdx * 2 + 1] = nextLat;
            tDM[vIdx * 2] = dMx;
            tDM[vIdx * 2 + 1] = dMy;
            tNDM[vIdx * 2] = ndMx;
            tNDM[vIdx * 2 + 1] = ndMy;
            tMeta[vIdx * 4] = side;
            tMeta[vIdx * 4 + 1] = frac;
            tMeta[vIdx * 4 + 2] = selectedFlag;
            tMeta[vIdx * 4 + 3] = vis;
          }
        }

        // Sylwetka samolotu 2D (ukrywana automatycznie gdy dany lot jest renderowany jako 3D .glb!)
        const dMx = wrapDeltaDeg(f.lng - originLng) / 360;
        const dMy = latToMercY(f.lat) - oy;
        const ndMx = wrapDeltaDeg(fwdLng - originLng) / 360;
        const ndMy = latToMercY(fwdLat) - oy;
        const sizeScale = f.passengerCapacity > 320 ? 1.12 : 0.96;
        const spriteVis = isRenderedAsGlb ? 0.0 : vis;

        const pBase = i * 4;
        for (let c = 0; c < 4; c++) {
          const idx = pBase + c;
          pLL[idx * 2] = f.lng;
          pLL[idx * 2 + 1] = f.lat;
          pNLL[idx * 2] = fwdLng;
          pNLL[idx * 2 + 1] = fwdLat;
          pDM[idx * 2] = dMx;
          pDM[idx * 2 + 1] = dMy;
          pNDM[idx * 2] = ndMx;
          pNDM[idx * 2 + 1] = ndMy;
          pMeta[idx * 3] = selectedFlag;
          pMeta[idx * 3 + 1] = spriteVis;
          pMeta[idx * 3 + 2] = sizeScale;
        }
      }

      this.trailLngLatAttr.needsUpdate = true;
      this.trailNextLngLatAttr.needsUpdate = true;
      this.trailDeltaMercAttr.needsUpdate = true;
      this.trailNextDeltaMercAttr.needsUpdate = true;
      this.trailMetaAttr.needsUpdate = true;

      this.planeLngLatAttr.needsUpdate = true;
      this.planeNextLngLatAttr.needsUpdate = true;
      this.planeDeltaMercAttr.needsUpdate = true;
      this.planeNextDeltaMercAttr.needsUpdate = true;
      this.planeMetaAttr.needsUpdate = true;
    }

    this.tmpMercMat.fromArray(matrix);

    if (renderParameters?.projectionMatrix && renderParameters?.viewMatrix) {
      this.tmpProjMat.fromArray(renderParameters.projectionMatrix);
      this.tmpViewMat.fromArray(renderParameters.viewMatrix);
      this.tmpGlobeViewProj.multiplyMatrices(this.tmpProjMat, this.tmpViewMat);
    }

    let hasInv = 0.0;
    if (projectionToMercatorMatrix && projectionToMercatorMatrix.length === 16) {
      this.tmpInvG2M.fromArray(projectionToMercatorMatrix).invert();
      hasInv = 1.0;
    }

    let hasClip = 0.0;
    if (renderParameters?.globeClippingPlane) {
      const cp = renderParameters.globeClippingPlane;
      this.tmpClipVec.set(cp[0], cp[1], cp[2], cp[3]);
      hasClip = 1.0;
    } else {
      this.tmpClipVec.set(0, 0, 0, 1);
    }

    const canvas = this.map.getCanvas();
    const vpW = Math.max(1, canvas.clientWidth || canvas.width);
    const vpH = Math.max(1, canvas.clientHeight || canvas.height);

    for (const mat of [this.trailMaterial, this.planeMaterial]) {
      mat.uniforms.uMercatorMatrix.value.copy(this.tmpMercMat);
      mat.uniforms.uGlobeViewProj.value.copy(this.tmpGlobeViewProj);
      mat.uniforms.uInvGlobeToMerc.value.copy(this.tmpInvG2M);
      mat.uniforms.uOriginClip.value.copy(this.tmpOriginClip);
      mat.uniforms.uOriginMerc.value.set(ox, oy);
      mat.uniforms.uUseGlobe.value = isGlobe ? 1.0 : 0.0;
      mat.uniforms.uTransition.value = transition;
      mat.uniforms.uHasGlobeToMerc.value = hasInv;
      mat.uniforms.uGlobeClipPlane.value.copy(this.tmpClipVec);
      mat.uniforms.uHasClipPlane.value = hasClip;
      mat.uniforms.uViewport.value.set(vpW, vpH);
      mat.uniforms.uZoom.value = zoom;
    }

    const gl2 = gl as unknown as WebGL2RenderingContext;
    const prevVao = gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl2.bindVertexArray?.(null);
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);

    // 4. Renderuj lokalny model 3D .glb dla bliskich samolotów (zoom >= 12) i śledzonego lotu (Follow Plane)
    if (this.glbReady && this.glbActiveFlights.length > 0 && canRenderGlbMercator) {
      gl.clear(gl.DEPTH_BUFFER_BIT);
      for (let s = 0; s < this.glbSlots.length; s++) {
        this.glbSlots[s].visible = false;
      }

      for (let k = 0; k < this.glbActiveFlights.length; k++) {
        const f = this.glbActiveFlights[k];
        const slot = this.glbSlots[k];
        if (!slot) break;

        // Wizualna wysokość lotu spójna z kadrem kamery (wyraźnie nad ziemią, zawsze w polu widzenia)
        const zoomAltScale = zoom < 12 ? Math.pow(2, 12 - zoom) * 0.22 : 1.0;
        const visualAltMeters = Math.min(3500, Math.max(220, 260 * zoomAltScale));
        const merc = mapboxgl.MercatorCoordinate.fromLngLat([f.lng, f.lat], visualAltMeters);
        const meterScale = merc.meterInMercatorCoordinateUnits();

        // Płynne skalowanie czytelności modelu .glb: na zoom >= 14.5 realistyczne ~90 m, przy mniejszym zoomie ~72 px
        const metersPerPixel =
          (156543.03392 * Math.cos(Math.max(-80, Math.min(80, f.lat)) * DEG_TO_RAD)) /
          Math.pow(2, zoom);
        const targetLenMeters = Math.max(90, metersPerPixel * 72);
        const s = meterScale * targetLenMeters;

        const headingRad = f.trueTrack * DEG_TO_RAD;
        // W modelu a3XrQkLNna9.glb dziób wskazuje +Z -> Ry(PI - heading) po Rx(PI/2) i S(s,-s,s) kieruje dziób dokładnie wzdłuż kursu trueTrack!
        this.tmpGlbRotYMat.makeRotationY(Math.PI - headingRad);
        this.tmpGlbScaleVec.set(s, -s, s);
        this.tmpGlbModelMat
          .makeTranslation(merc.x, merc.y, merc.z)
          .scale(this.tmpGlbScaleVec)
          .multiply(this.tmpGlbRotXMat)
          .multiply(this.tmpGlbRotYMat);

        this.glbCamera.projectionMatrix.copy(this.tmpMercMat).multiply(this.tmpGlbModelMat);
        slot.visible = true;
        this.renderer.render(this.glbScene, this.glbCamera);
        slot.visible = false;
      }
    }

    gl2.bindVertexArray?.(prevVao);

    requestSafeMapRepaint(this.map);
  }

  private findClosestFlightAtPoint(point: mapboxgl.Point, lngLat: mapboxgl.LngLat): FlightRecord | null {
    const zoom = this.map.getZoom();
    if (zoom >= 17.5 && !this.followingFlightId) return null;
    const searchDeg = zoom < 4 ? 12.0 : zoom < 8 ? 4.0 : zoom < 12 ? 1.0 : 0.35;
    let best: FlightRecord | null = null;
    let bestPx = zoom >= GLB_LOD_MIN_ZOOM ? 36 : 22;

    for (let i = 0; i < this.flights.length; i++) {
      const f = this.flights[i];
      if (
        Math.abs(wrapDeltaDeg(f.lng - lngLat.lng)) > searchDeg ||
        Math.abs(f.lat - lngLat.lat) > searchDeg
      ) {
        continue;
      }
      const p = this.map.project([f.lng, f.lat]);
      const d = Math.hypot(p.x - point.x, p.y - point.y);
      if (d < bestPx) {
        bestPx = d;
        best = f;
      }
    }
    return best;
  }

  private bindInteractions(): void {
    this.onMapClickHandler = (e: mapboxgl.MapMouseEvent) => {
      if (!this.isVisible || (this.map.getZoom() >= 17.5 && !this.followingFlightId)) return;
      if ((e.originalEvent as any)?.__terravisionClickHandled) return;
      const hit = this.findClosestFlightAtPoint(e.point, e.lngLat);
      if (hit) {
        (e.originalEvent as any).__terravisionClickHandled = true;
        this.selectFlight(hit.id, true);
      }
    };

    this.onMapMouseMoveHandler = (e: mapboxgl.MapMouseEvent) => {
      if (!this.isVisible || (this.map.getZoom() >= 17.5 && !this.followingFlightId)) return;
      const now = performance.now();
      if (now - this.lastHoverCheckTime < 70) return;
      this.lastHoverCheckTime = now;
      const hit = this.findClosestFlightAtPoint(e.point, e.lngLat);
      if (hit) {
        this.map.getCanvas().style.cursor = 'pointer';
      } else if (this.map.getCanvas().style.cursor === 'pointer') {
        this.map.getCanvas().style.cursor = '';
      }
    };

    this.map.on('click', this.onMapClickHandler);
    this.map.on('mousemove', this.onMapMouseMoveHandler);
  }

  private async refreshOpenSkyFeed(): Promise<void> {
    if (this.isDestroyed) return;
    const result = await fetchGlobalFlights();
    if (this.isDestroyed) return;
    this.feedSource = result.source;
    if (result.source === 'opensky-live' && result.flights.length >= 40) {
      // Zachowaj stałą liczbę slotów dla buforów GPU
      const limit = Math.min(this.flights.length, result.flights.length);
      for (let i = 0; i < limit; i++) {
        this.flights[i] = result.flights[i];
      }
    }
  }

  public clearSelectionSilent(): void {
    this.selectedFlightId = null;
    this.followingFlightId = null;
    this.smoothedFollowBearing = null;
    if (this.followCameraRafId !== null) {
      cancelAnimationFrame(this.followCameraRafId);
      this.followCameraRafId = null;
    }
    this.updateRouteGeoJSON(null);
    this.map.triggerRepaint();
  }

  public selectFlight(flightId: string | null, zoomToPlane = true): void {
    this.selectedFlightId = flightId;
    if (!flightId) {
      this.followingFlightId = null;
      this.smoothedFollowBearing = null;
      this.updateRouteGeoJSON(null);
      this.onFlightSelect(null);
      this.map.triggerRepaint();
      return;
    }

    const flight = this.flights.find((f) => f.id === flightId) || null;
    this.updateRouteGeoJSON(flight);
    this.lastRouteUpdateTime = performance.now();
    this.lastUiNotifyTime = performance.now();
    this.onFlightSelect(flight);
    this.map.triggerRepaint();

    if (flight && zoomToPlane) {
      this.map.flyTo({
        center: [flight.lng, flight.lat],
        zoom: Math.max(this.map.getZoom(), 5.0),
        pitch: 50,
        bearing: flight.trueTrack * 0.25,
        duration: 1800,
        essential: true,
      });
    }
  }

  public setFollowFlight(flightId: string | null): void {
    this.followingFlightId = flightId;
    this.smoothedFollowBearing = null;
    if (flightId) {
      this.ensureGlbAircraftLoaded();
      const flight = this.flights.find((f) => f.id === flightId);
      if (flight) {
        const introDuration = 1600;
        this.followLockReadyAt = performance.now() + introDuration + 40;
        this.smoothedFollowBearing = flight.trueTrack;
        this.map.flyTo({
          center: [flight.lng, flight.lat],
          zoom: 12.2,
          pitch: 62,
          bearing: flight.trueTrack,
          duration: introDuration,
          essential: true,
        });
      }
    }
  }

  private updateRouteGeoJSON(flight: FlightRecord | null): void {
    const source = this.map.getSource(FLIGHT_ROUTE_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    if (!source) return;

    if (!flight) {
      source.setData(EMPTY_FC);
      return;
    }

    const fullTrajectory = buildGreatCircleTrajectory(
      flight.originHub,
      flight.destinationHub,
      flight.baroAltitude,
      80
    );

    const splitIndex = Math.max(
      1,
      Math.min(fullTrajectory.length - 2, Math.round(flight.progress * (fullTrajectory.length - 1)))
    );

    const pastCoords = fullTrajectory.slice(0, splitIndex + 1).map(([lng, lat]) => [lng, lat]);
    pastCoords[pastCoords.length - 1] = [flight.lng, flight.lat];

    const predictedCoords = [
      [flight.lng, flight.lat],
      ...fullTrajectory.slice(splitIndex + 1).map(([lng, lat]) => [lng, lat]),
    ];

    source.setData({
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          properties: { segment: 'past' },
          geometry: { type: 'LineString', coordinates: pastCoords },
        },
        {
          type: 'Feature',
          properties: { segment: 'predicted' },
          geometry: { type: 'LineString', coordinates: predictedCoords },
        },
        {
          type: 'Feature',
          properties: { segment: 'hub', code: flight.originHub.code },
          geometry: { type: 'Point', coordinates: [flight.originHub.lng, flight.originHub.lat] },
        },
        {
          type: 'Feature',
          properties: { segment: 'hub', code: flight.destinationHub.code },
          geometry: {
            type: 'Point',
            coordinates: [flight.destinationHub.lng, flight.destinationHub.lat],
          },
        },
      ],
    });
  }

  public getFlightCount(): number {
    return this.isVisible ? this.flights.length : 0;
  }

  public getFeedSource(): 'opensky-live' | 'hybrid-simulated' {
    return this.feedSource;
  }

  public setVisible(visible: boolean): void {
    this.isVisible = visible;
    const visibility = visible ? 'visible' : 'none';
    [ROUTE_GLOW_LAYER_ID, ROUTE_PAST_LAYER_ID, ROUTE_PREDICTED_LAYER_ID, ROUTE_HUBS_LAYER_ID].forEach(
      (id) => {
        if (this.map.getLayer(id)) {
          this.map.setLayoutProperty(id, 'visibility', visibility);
        }
      }
    );
    if (!visible) {
      this.followingFlightId = null;
    }
    this.map.triggerRepaint();
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.followingFlightId = null;
    if (this.followCameraRafId !== null) {
      cancelAnimationFrame(this.followCameraRafId);
      this.followCameraRafId = null;
    }
    if (this.refreshIntervalId !== null) {
      window.clearInterval(this.refreshIntervalId);
      this.refreshIntervalId = null;
    }
    if (this.onMapClickHandler) {
      this.map.off('click', this.onMapClickHandler);
      this.onMapClickHandler = null;
    }
    if (this.onMapMouseMoveHandler) {
      this.map.off('mousemove', this.onMapMouseMoveHandler);
      this.onMapMouseMoveHandler = null;
    }

    this.trailGeometry?.dispose();
    this.trailMaterial?.dispose();
    this.planeGeometry?.dispose();
    this.planeMaterial?.dispose();
    this.jetNormalTexture?.dispose();
    this.jetSelectedTexture?.dispose();
    disposeThreeObjectTree(this.glbScene);
    this.glbSlots = [];
    releaseSharedMapboxRenderer(this.renderer);
    this.renderer = null;

    try {
      if (!this.map.getStyle()) return;
      [
        FLIGHTS_GPU_CUSTOM_LAYER_ID,
        ROUTE_HUBS_LAYER_ID,
        ROUTE_PREDICTED_LAYER_ID,
        ROUTE_PAST_LAYER_ID,
        ROUTE_GLOW_LAYER_ID,
      ].forEach((id) => {
        if (this.map.getLayer(id)) {
          this.map.removeLayer(id);
        }
      });
      if (this.map.getSource(FLIGHT_ROUTE_SOURCE_ID)) {
        this.map.removeSource(FLIGHT_ROUTE_SOURCE_ID);
      }
    } catch {
      // Mapa mogła zostać już usunięta
    }
  }
}
