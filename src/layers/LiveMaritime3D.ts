import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import {
  acquireSharedMapboxRenderer,
  releaseSharedMapboxRenderer,
  requestSafeMapRepaint,
} from '../utils/sharedMapboxRenderer';
import {
  MaritimeVessel,
  getInitialMaritimeFleet,
  advanceMaritimeFleet,
  getCorridorTotalArcDeg,
  sampleCorridorPoint,
} from '../services/maritimeRadarService';

export const MARITIME_GPU_CUSTOM_LAYER_ID = 'terravision-maritime-gpu-layer';
export const MARITIME_SELECTED_ROUTE_SOURCE_ID = 'terravision-maritime-selected-route-source';
export const MARITIME_SELECTED_ROUTE_GLOW_LAYER_ID = 'terravision-maritime-selected-route-glow';
export const MARITIME_SELECTED_ROUTE_LAYER_ID = 'terravision-maritime-selected-route';

const WAKE_STEPS = 12; // 13 punktów na ślad -> gładki łuk kilwateru przy minimalnym koszcie GPU
const DEG_TO_RAD = Math.PI / 180;
const GLOBE_R = 1303.7972938;

const EMPTY_LINES_FC: GeoJSON.FeatureCollection<GeoJSON.LineString> = {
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

const SHARED_VESSEL_PROJECTION_GLSL = `
  const float PI = 3.141592653589793;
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

  vec4 projectMaritimePt(vec2 lngLatDeg, vec2 deltaMerc, float altitudeRatio, out float horizonDot) {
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
      vec4 mercPos = vec4(uOriginMerc + deltaMerc, altitudeRatio * 0.0002, 1.0);
      vec4 mercInGlobe = uInvGlobeToMerc * mercPos;
      vec3 blended = mix(globePos, mercInGlobe.xyz / max(0.0001, mercInGlobe.w), uTransition);
      return uGlobeViewProj * vec4(blended, 1.0);
    }

    return uOriginClip + uMercatorMatrix * vec4(deltaMerc, altitudeRatio * 0.000015, 0.0);
  }
`;

export class LiveMaritime3DLayer {
  private map: mapboxgl.Map;
  private fleet: MaritimeVessel[] = [];
  private selectedVesselId: string | null = null;
  private onVesselSelect: (vessel: MaritimeVessel | null) => void;
  private isVisible = true;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.Camera;
  private lastTickTime = performance.now();
  private lastHoverCheckTime = 0;

  // GPU bufory kilwaterów
  private wakeGeometry!: THREE.BufferGeometry;
  private wakeLngLatAttr!: THREE.BufferAttribute;
  private wakeNextLngLatAttr!: THREE.BufferAttribute;
  private wakeDeltaMercAttr!: THREE.BufferAttribute;
  private wakeNextDeltaMercAttr!: THREE.BufferAttribute;
  private wakeMetaAttr!: THREE.BufferAttribute; // (side, along, selected, visibility)
  private wakeMaterial!: THREE.ShaderMaterial;
  private wakeMesh!: THREE.Mesh;

  // GPU bufory 3D sylwetek statków
  private shipGeometry!: THREE.BufferGeometry;
  private shipLngLatAttr!: THREE.BufferAttribute;
  private shipNextLngLatAttr!: THREE.BufferAttribute;
  private shipDeltaMercAttr!: THREE.BufferAttribute;
  private shipNextDeltaMercAttr!: THREE.BufferAttribute;
  private shipUvAttr!: THREE.BufferAttribute;
  private shipMetaAttr!: THREE.BufferAttribute; // (selected, visibility, sizeScale)
  private shipMaterial!: THREE.ShaderMaterial;
  private shipMesh!: THREE.Mesh;

  private tmpProjMat = new THREE.Matrix4();
  private tmpViewMat = new THREE.Matrix4();
  private tmpGlobeViewProj = new THREE.Matrix4();
  private tmpMercMat = new THREE.Matrix4();
  private tmpInvG2M = new THREE.Matrix4();
  private tmpClipVec = new THREE.Vector4(0, 0, 0, 1);
  private tmpOriginClip = new THREE.Vector4(0, 0, 0, 1);
  private acceptedLng = new Float32Array(256);
  private acceptedLat = new Float32Array(256);

  constructor(
    map: mapboxgl.Map,
    onVesselSelect: (vessel: MaritimeVessel | null) => void
  ) {
    this.map = map;
    this.onVesselSelect = onVesselSelect;
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
  }

  public init(): void {
    this.fleet = getInitialMaritimeFleet(156);
    this.buildGpuMeshes();

    if (!this.map.getSource(MARITIME_SELECTED_ROUTE_SOURCE_ID)) {
      this.map.addSource(MARITIME_SELECTED_ROUTE_SOURCE_ID, {
        type: 'geojson',
        lineMetrics: true,
        data: EMPTY_LINES_FC,
      });
    }

    // Rozświetlona trasa wybranego statku (aktualizowana wyłącznie przy kliknięciu -> 0 obciążenia klatek)
    if (!this.map.getLayer(MARITIME_SELECTED_ROUTE_GLOW_LAYER_ID)) {
      this.map.addLayer({
        id: MARITIME_SELECTED_ROUTE_GLOW_LAYER_ID,
        type: 'line',
        source: MARITIME_SELECTED_ROUTE_SOURCE_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 5.5, 8, 9.5, 15, 16.0],
          'line-blur': 7.0,
          'line-opacity': 0.72,
          'line-emissive-strength': 1.0,
          'line-gradient': [
            'interpolate',
            ['linear'],
            ['line-progress'],
            0.0, 'rgba(56, 189, 248, 0.0)',
            0.12, 'rgba(56, 189, 248, 0.38)',
            0.5, 'rgba(125, 211, 252, 0.62)',
            0.88, 'rgba(56, 189, 248, 0.38)',
            1.0, 'rgba(56, 189, 248, 0.0)',
          ],
        },
      });
    }

    if (!this.map.getLayer(MARITIME_SELECTED_ROUTE_LAYER_ID)) {
      this.map.addLayer({
        id: MARITIME_SELECTED_ROUTE_LAYER_ID,
        type: 'line',
        source: MARITIME_SELECTED_ROUTE_SOURCE_ID,
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: {
          'line-width': ['interpolate', ['linear'], ['zoom'], 2, 1.6, 8, 2.8, 15, 4.4],
          'line-blur': 0.8,
          'line-opacity': 0.95,
          'line-emissive-strength': 1.0,
          'line-gradient': [
            'interpolate',
            ['linear'],
            ['line-progress'],
            0.0, 'rgba(56, 189, 248, 0.0)',
            0.10, 'rgba(125, 211, 252, 0.85)',
            0.5, 'rgba(224, 242, 254, 0.98)',
            0.90, 'rgba(125, 211, 252, 0.85)',
            1.0, 'rgba(56, 189, 248, 0.0)',
          ],
        },
      });
    }

    if (!this.map.getLayer(MARITIME_GPU_CUSTOM_LAYER_ID)) {
      const customLayer: mapboxgl.CustomLayerInterface = {
        id: MARITIME_GPU_CUSTOM_LAYER_ID,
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
    const vesselCount = this.fleet.length;
    const ptsPerWake = WAKE_STEPS + 1;
    const wakeVerts = vesselCount * ptsPerWake * 2;
    const wakeIndices: number[] = [];

    for (let v = 0; v < vesselCount; v++) {
      const base = v * ptsPerWake * 2;
      for (let s = 0; s < WAKE_STEPS; s++) {
        const i0 = base + s * 2;
        const i1 = i0 + 1;
        const i2 = i0 + 2;
        const i3 = i0 + 3;
        wakeIndices.push(i0, i1, i2, i1, i3, i2);
      }
    }

    const wPos = new Float32Array(wakeVerts * 3);
    const wLngLat = new Float32Array(wakeVerts * 2);
    const wNextLngLat = new Float32Array(wakeVerts * 2);
    const wDMerc = new Float32Array(wakeVerts * 2);
    const wNextDMerc = new Float32Array(wakeVerts * 2);
    const wMeta = new Float32Array(wakeVerts * 4);

    this.wakeLngLatAttr = new THREE.BufferAttribute(wLngLat, 2);
    this.wakeNextLngLatAttr = new THREE.BufferAttribute(wNextLngLat, 2);
    this.wakeDeltaMercAttr = new THREE.BufferAttribute(wDMerc, 2);
    this.wakeNextDeltaMercAttr = new THREE.BufferAttribute(wNextDMerc, 2);
    this.wakeMetaAttr = new THREE.BufferAttribute(wMeta, 4);
    this.wakeLngLatAttr.setUsage(THREE.DynamicDrawUsage);
    this.wakeNextLngLatAttr.setUsage(THREE.DynamicDrawUsage);
    this.wakeDeltaMercAttr.setUsage(THREE.DynamicDrawUsage);
    this.wakeNextDeltaMercAttr.setUsage(THREE.DynamicDrawUsage);
    this.wakeMetaAttr.setUsage(THREE.DynamicDrawUsage);

    this.wakeGeometry = new THREE.BufferGeometry();
    this.wakeGeometry.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    this.wakeGeometry.setAttribute('aLngLat', this.wakeLngLatAttr);
    this.wakeGeometry.setAttribute('aNextLngLat', this.wakeNextLngLatAttr);
    this.wakeGeometry.setAttribute('aDeltaMerc', this.wakeDeltaMercAttr);
    this.wakeGeometry.setAttribute('aNextDeltaMerc', this.wakeNextDeltaMercAttr);
    this.wakeGeometry.setAttribute('aMeta', this.wakeMetaAttr);
    this.wakeGeometry.setIndex(wakeIndices);

    this.wakeMaterial = new THREE.ShaderMaterial({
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
        ${SHARED_VESSEL_PROJECTION_GLSL}
        void main() {
          vMeta = aMeta;
          float hNext;
          vec4 pCur = projectMaritimePt(aLngLat, aDeltaMerc, 0.0005, vHorizonDot);
          vec4 pNext = projectMaritimePt(aNextLngLat, aNextDeltaMerc, 0.0005, hNext);

          vec2 curScr = pCur.xy / max(0.0001, pCur.w);
          vec2 nextScr = pNext.xy / max(0.0001, pNext.w);
          vec2 diff = (nextScr - curScr) * uViewport;
          float len = length(diff);
          vec2 dir = len > 0.001 ? (diff / len) : vec2(0.0, 1.0);
          vec2 perp = vec2(-dir.y, dir.x);

          float widthPx = mix(1.4, 5.2, clamp((uZoom - 1.5) / 11.5, 0.0, 1.0));
          widthPx *= mix(0.55, 1.15, aMeta.y);
          if (aMeta.z > 0.5) widthPx *= 1.35;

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
          float alongFade = pow(clamp(vMeta.y, 0.0, 1.0), 1.65);
          float halo = exp(-sideDist * sideDist * 2.8) * 0.52;
          float core = smoothstep(0.32, 0.0, sideDist) * 0.85;

          vec3 baseCol = mix(vec3(0.06, 0.65, 0.96), vec3(0.98, 0.68, 0.06), vMeta.z);
          vec3 coreCol = mix(vec3(0.86, 0.96, 1.00), vec3(1.00, 0.96, 0.68), vMeta.z);
          vec3 col = mix(baseCol, coreCol, clamp(core, 0.0, 1.0));

          float alpha = (halo + core) * alongFade * vis;
          if (alpha < 0.005) discard;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
        }
      `,
    });

    this.wakeMesh = new THREE.Mesh(this.wakeGeometry, this.wakeMaterial);
    this.wakeMesh.frustumCulled = false;
    this.scene.add(this.wakeMesh);

    // 2. Zorientowane sylwetki 3D statków (1 quad na jednostkę = 1 draw call)
    const shipVerts = vesselCount * 4;
    const sPos = new Float32Array(shipVerts * 3);
    const sLngLat = new Float32Array(shipVerts * 2);
    const sNextLngLat = new Float32Array(shipVerts * 2);
    const sDMerc = new Float32Array(shipVerts * 2);
    const sNextDMerc = new Float32Array(shipVerts * 2);
    const sUv = new Float32Array(shipVerts * 2);
    const sMeta = new Float32Array(shipVerts * 3); // (selected, visibility, scaleFactor)
    const shipIndices: number[] = [];

    const cornerUV: [number, number][] = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (let v = 0; v < vesselCount; v++) {
      const b = v * 4;
      for (let c = 0; c < 4; c++) {
        sUv[(b + c) * 2] = cornerUV[c][0];
        sUv[(b + c) * 2 + 1] = cornerUV[c][1];
      }
      shipIndices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }

    this.shipLngLatAttr = new THREE.BufferAttribute(sLngLat, 2);
    this.shipNextLngLatAttr = new THREE.BufferAttribute(sNextLngLat, 2);
    this.shipDeltaMercAttr = new THREE.BufferAttribute(sDMerc, 2);
    this.shipNextDeltaMercAttr = new THREE.BufferAttribute(sNextDMerc, 2);
    this.shipUvAttr = new THREE.BufferAttribute(sUv, 2);
    this.shipMetaAttr = new THREE.BufferAttribute(sMeta, 3);
    this.shipLngLatAttr.setUsage(THREE.DynamicDrawUsage);
    this.shipNextLngLatAttr.setUsage(THREE.DynamicDrawUsage);
    this.shipDeltaMercAttr.setUsage(THREE.DynamicDrawUsage);
    this.shipNextDeltaMercAttr.setUsage(THREE.DynamicDrawUsage);
    this.shipMetaAttr.setUsage(THREE.DynamicDrawUsage);

    this.shipGeometry = new THREE.BufferGeometry();
    this.shipGeometry.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    this.shipGeometry.setAttribute('aLngLat', this.shipLngLatAttr);
    this.shipGeometry.setAttribute('aNextLngLat', this.shipNextLngLatAttr);
    this.shipGeometry.setAttribute('aDeltaMerc', this.shipDeltaMercAttr);
    this.shipGeometry.setAttribute('aNextDeltaMerc', this.shipNextDeltaMercAttr);
    this.shipGeometry.setAttribute('aCorner', this.shipUvAttr);
    this.shipGeometry.setAttribute('aShipMeta', this.shipMetaAttr);
    this.shipGeometry.setIndex(shipIndices);

    this.shipMaterial = new THREE.ShaderMaterial({
      uniforms: this.createUniforms(),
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
        attribute vec3 aShipMeta;
        uniform float uZoom;
        varying vec2 vCorner;
        varying vec3 vShipMeta;
        varying float vHorizonDot;
        ${SHARED_VESSEL_PROJECTION_GLSL}
        void main() {
          vCorner = aCorner;
          vShipMeta = aShipMeta;
          float hNext;
          vec4 pCur = projectMaritimePt(aLngLat, aDeltaMerc, 0.0006, vHorizonDot);
          vec4 pNext = projectMaritimePt(aNextLngLat, aNextDeltaMerc, 0.0006, hNext);

          vec2 curScr = pCur.xy / max(0.0001, pCur.w);
          vec2 nextScr = pNext.xy / max(0.0001, pNext.w);
          vec2 diff = (nextScr - curScr) * uViewport;
          float len = length(diff);
          vec2 fwd = len > 0.001 ? (diff / len) : vec2(0.0, 1.0);
          vec2 right = vec2(fwd.y, -fwd.x);

          float zt = clamp((uZoom - 1.5) / 13.5, 0.0, 1.0);
          // Half-size w pikselach CSS: na globie ~8-10 px długości całkowitej (zbliżone do samolotów), w porcie ~22-26 px
          float baseHalfPx = mix(5.2, 14.5, pow(zt, 1.2));
          float sz = baseHalfPx * aShipMeta.z;
          if (aShipMeta.x > 0.5) sz *= 1.35;

          vec2 scrOffset = right * (aCorner.x * sz * 0.58) + fwd * (aCorner.y * sz * 0.92);
          vec4 pos = pCur;
          pos.xy += scrOffset * pos.w * 2.0 / max(vec2(1.0), uViewport);
          gl_Position = pos;
        }
      `,
      fragmentShader: `
        uniform float uUseGlobe;
        uniform float uHasClipPlane;
        varying vec2 vCorner;
        varying vec3 vShipMeta;
        varying float vHorizonDot;

        void main() {
          if (uUseGlobe > 0.5 && uHasClipPlane > 0.5 && vHorizonDot < -0.01) {
            discard;
          }
          float vis = vShipMeta.y;
          if (vis < 0.01) discard;

          float x = vCorner.x;
          float y = vCorner.y;
          float sel = vShipMeta.x;

          // Profil kadłuba statku: ostry dziób (+Y), szeroka śródokręcia, zwężona rufa (-Y)
          float bowWidth = clamp((0.86 - y) / 0.72, 0.0, 1.0);
          float maxHullX = mix(0.32, 0.42, smoothstep(-0.72, -0.35, y)) * pow(bowWidth, 0.52);
          float inHull = smoothstep(maxHullX + 0.06, maxHullX - 0.04, abs(x))
                       * smoothstep(-0.84, -0.70, y)
                       * smoothstep(0.90, 0.78, y);

          // Subtelna zewnętrzna poświata wokół kadłuba (bez rozmywania sąsiednich statków)
          float auraDist = length(vec2(x / max(0.24, maxHullX + 0.12), (y + 0.02) * 0.95));
          float aura = exp(-auraDist * auraDist * 3.4) * 0.24;

          // Pokład główny i bloki ładunkowe / nadbudówka mostka kapitańskiego
          float deckMask = smoothstep(maxHullX * 0.74, maxHullX * 0.56, abs(x))
                         * smoothstep(-0.62, -0.52, y)
                         * smoothstep(0.68, 0.58, y);
          float bridgeHouse = smoothstep(0.26, 0.18, abs(x))
                            * smoothstep(-0.58, -0.50, y)
                            * smoothstep(-0.34, -0.40, y);

          vec3 hullEdgeCol = mix(vec3(0.22, 0.74, 0.97), vec3(1.00, 0.72, 0.16), sel);
          vec3 deckCol = mix(vec3(0.08, 0.45, 0.76), vec3(0.85, 0.50, 0.18), sel);
          vec3 bridgeCol = vec3(1.0, 1.0, 1.0);

          vec3 col = mix(hullEdgeCol, deckCol, deckMask * 0.85);
          col = mix(col, bridgeCol, bridgeHouse);

          float alpha = clamp(max(inHull * 0.98, aura), 0.0, 1.0) * vis;
          if (alpha < 0.02) discard;

          vec3 finalRgb = mix(hullEdgeCol, col, clamp(inHull * 1.4, 0.0, 1.0));
          gl_FragColor = vec4(finalRgb, alpha);
        }
      `,
    });

    this.shipMesh = new THREE.Mesh(this.shipGeometry, this.shipMaterial);
    this.shipMesh.frustumCulled = false;
    this.scene.add(this.shipMesh);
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
    if (!this.renderer || !this.isVisible) return;

    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.002, (now - this.lastTickTime) / 1000));
    this.lastTickTime = now;

    // 1. Płynny krok symulacji 60 FPS (skipWakeRebuild = true -> zero zbędnych alokacji!)
    if (!this.map.isMoving() && !this.map.isZooming()) {
      advanceMaritimeFleet(this.fleet, dt, true);
    }

    const zoom = this.map.getZoom();
    const center = this.map.getCenter();
    const originLng = center.lng;
    const originMerc = mapboxgl.MercatorCoordinate.fromLngLat([center.lng, center.lat], 0);
    const ox = originMerc.x;
    const oy = originMerc.y;

    // Oblicz dokładnie pozycję środka w przestrzeni clip w Float64 po stronie JS!
    const clipX = matrix[0] * ox + matrix[4] * oy + matrix[12];
    const clipY = matrix[1] * ox + matrix[5] * oy + matrix[13];
    const clipZ = matrix[2] * ox + matrix[6] * oy + matrix[14];
    const clipW = matrix[3] * ox + matrix[7] * oy + matrix[15];
    this.tmpOriginClip.set(clipX, clipY, clipZ, clipW);

    const harborFade = Math.max(0, Math.min(1, (zoom - 8.0) / 1.4));

    const wLL = this.wakeLngLatAttr.array as Float32Array;
    const wNLL = this.wakeNextLngLatAttr.array as Float32Array;
    const wDM = this.wakeDeltaMercAttr.array as Float32Array;
    const wNDM = this.wakeNextDeltaMercAttr.array as Float32Array;
    const wMeta = this.wakeMetaAttr.array as Float32Array;

    const sLL = this.shipLngLatAttr.array as Float32Array;
    const sNLL = this.shipNextLngLatAttr.array as Float32Array;
    const sDM = this.shipDeltaMercAttr.array as Float32Array;
    const sNDM = this.shipNextDeltaMercAttr.array as Float32Array;
    const sMeta = this.shipMetaAttr.array as Float32Array;

    const ptsPerWake = WAKE_STEPS + 1;

    // Anty-nakładanie statków zależne od zoomu (0 alokacji, kątowy dystans w stopniach na sferze)
    // Dzięki temu na widoku globu i w ciasnych cieśninach (Gibraltar, Bałtyk, Svalbard) statki nie zlewają się w łańcuchy
    const minSepDeg = zoom < 10.0 ? (22.0 * 360.0) / (512.0 * Math.pow(2.0, zoom)) : 0.0;
    const minSepDegSq = minSepDeg * minSepDeg;
    let acceptedCount = 0;

    if (this.selectedVesselId) {
      const selVessel = this.fleet.find((fv) => fv.id === this.selectedVesselId);
      if (selVessel && acceptedCount < this.acceptedLng.length) {
        this.acceptedLng[acceptedCount] = selVessel.lng;
        this.acceptedLat[acceptedCount] = selVessel.lat;
        acceptedCount++;
      }
    }

    for (let i = 0; i < this.fleet.length; i++) {
      const v = this.fleet[i];
      let vis = v.isHarborLocal ? harborFade : 1.0;
      const selectedFlag = v.id === this.selectedVesselId ? 1.0 : 0.0;

      if (vis > 0.01 && selectedFlag < 0.5 && minSepDegSq > 0) {
        const cosLat = Math.max(0.18, Math.cos(v.lat * DEG_TO_RAD));
        let overlaps = false;
        for (let a = 0; a < acceptedCount; a++) {
          const dLat = v.lat - this.acceptedLat[a];
          if (Math.abs(dLat) >= minSepDeg) continue;
          const dLng = wrapDeltaDeg(v.lng - this.acceptedLng[a]) * cosLat;
          if (dLat * dLat + dLng * dLng < minSepDegSq) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) {
          vis = 0.0;
        } else if (acceptedCount < this.acceptedLng.length) {
          this.acceptedLng[acceptedCount] = v.lng;
          this.acceptedLat[acceptedCount] = v.lat;
          acceptedCount++;
        }
      }

      // Ślad kilwateru próbkowany gładko bezpośrednio do bufora GPU
      const totalArc = getCorridorTotalArcDeg(v.corridorIndex);
      const baseArcDeg = v.isHarborLocal ? 0.0055 : 1.85;
      const scaledArcDeg = baseArcDeg * (0.28 + 0.72 * Math.max(0, Math.min(1, v.speedFactor)));
      const wakeSpanT = Math.min(0.22, scaledArcDeg / Math.max(1e-4, totalArc));

      const wBase = i * ptsPerWake * 2;
      for (let s = 0; s <= WAKE_STEPS; s++) {
        const frac = s / WAKE_STEPS; // 0 = ogon, 1 = rufa
        const sampleT = Math.max(
          0.005,
          Math.min(0.995, v.progress - v.direction * (1 - frac) * wakeSpanT)
        );
        const pt =
          s === WAKE_STEPS
            ? { lng: v.lng, lat: v.lat, fx: Math.sin(v.heading * DEG_TO_RAD), fy: Math.cos(v.heading * DEG_TO_RAD) }
            : sampleCorridorPoint(
                v.corridorIndex,
                sampleT,
                v.direction,
                v.laneFactor,
                v.currentLaneOffset
              );

        const nextLng = pt.lng + pt.fx * 0.02;
        const nextLat = pt.lat + pt.fy * 0.02;

        const dMx = wrapDeltaDeg(pt.lng - originLng) / 360;
        const dMy = latToMercY(pt.lat) - oy;
        const ndMx = wrapDeltaDeg(nextLng - originLng) / 360;
        const ndMy = latToMercY(nextLat) - oy;

        for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
          const vIdx = wBase + s * 2 + sideIdx;
          const side = sideIdx === 0 ? -1 : 1;

          wLL[vIdx * 2] = pt.lng;
          wLL[vIdx * 2 + 1] = pt.lat;
          wNLL[vIdx * 2] = nextLng;
          wNLL[vIdx * 2 + 1] = nextLat;

          wDM[vIdx * 2] = dMx;
          wDM[vIdx * 2 + 1] = dMy;
          wNDM[vIdx * 2] = ndMx;
          wNDM[vIdx * 2 + 1] = ndMy;

          wMeta[vIdx * 4] = side;
          wMeta[vIdx * 4 + 1] = frac;
          wMeta[vIdx * 4 + 2] = selectedFlag;
          wMeta[vIdx * 4 + 3] = vis;
        }
      }

      // Sylwetka statku
      const headingRad = v.heading * DEG_TO_RAD;
      const fwdLng = v.lng + Math.sin(headingRad) * 0.03;
      const fwdLat = v.lat + Math.cos(headingRad) * 0.03;
      const dMx = wrapDeltaDeg(v.lng - originLng) / 360;
      const dMy = latToMercY(v.lat) - oy;
      const ndMx = wrapDeltaDeg(fwdLng - originLng) / 360;
      const ndMy = latToMercY(fwdLat) - oy;
      const sizeScale = Math.max(0.75, Math.min(1.25, v.lengthMeters / 280));

      const sBase = i * 4;
      for (let c = 0; c < 4; c++) {
        const idx = sBase + c;
        sLL[idx * 2] = v.lng;
        sLL[idx * 2 + 1] = v.lat;
        sNLL[idx * 2] = fwdLng;
        sNLL[idx * 2 + 1] = fwdLat;
        sDM[idx * 2] = dMx;
        sDM[idx * 2 + 1] = dMy;
        sNDM[idx * 2] = ndMx;
        sNDM[idx * 2 + 1] = ndMy;
        sMeta[idx * 3] = selectedFlag;
        sMeta[idx * 3 + 1] = vis;
        sMeta[idx * 3 + 2] = sizeScale;
      }
    }

    this.wakeLngLatAttr.needsUpdate = true;
    this.wakeNextLngLatAttr.needsUpdate = true;
    this.wakeDeltaMercAttr.needsUpdate = true;
    this.wakeNextDeltaMercAttr.needsUpdate = true;
    this.wakeMetaAttr.needsUpdate = true;

    this.shipLngLatAttr.needsUpdate = true;
    this.shipNextLngLatAttr.needsUpdate = true;
    this.shipDeltaMercAttr.needsUpdate = true;
    this.shipNextDeltaMercAttr.needsUpdate = true;
    this.shipMetaAttr.needsUpdate = true;

    this.tmpMercMat.fromArray(matrix);
    const isGlobe = projection?.name === 'globe' && Boolean(renderParameters);
    const transition = projectionToMercatorTransition ?? 0;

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

    for (const mat of [this.wakeMaterial, this.shipMaterial]) {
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
    gl2.bindVertexArray?.(prevVao);

    requestSafeMapRepaint(this.map);
  }

  private findClosestVesselAtPoint(point: mapboxgl.Point, lngLat: mapboxgl.LngLat): MaritimeVessel | null {
    const zoom = this.map.getZoom();
    const searchDeg = zoom < 4 ? 12.0 : zoom < 8 ? 3.5 : 0.15;
    let best: MaritimeVessel | null = null;
    let bestPx = 22;

    for (let i = 0; i < this.fleet.length; i++) {
      const v = this.fleet[i];
      if (v.isHarborLocal && zoom < 8.2) continue;
      if (
        Math.abs(wrapDeltaDeg(v.lng - lngLat.lng)) > searchDeg ||
        Math.abs(v.lat - lngLat.lat) > searchDeg
      ) {
        continue;
      }
      const p = this.map.project([v.lng, v.lat]);
      const d = Math.hypot(p.x - point.x, p.y - point.y);
      if (d < bestPx) {
        bestPx = d;
        best = v;
      }
    }
    return best;
  }

  private bindInteractions(): void {
    this.map.on('click', (e) => {
      if (!this.isVisible) return;
      if ((e.originalEvent as any)?.__terravisionClickHandled) return;
      const hit = this.findClosestVesselAtPoint(e.point, e.lngLat);
      if (hit) {
        (e.originalEvent as any).__terravisionClickHandled = true;
        this.selectVessel(hit);
      }
    });

    this.map.on('mousemove', (e) => {
      if (!this.isVisible) return;
      const now = performance.now();
      if (now - this.lastHoverCheckTime < 75) return;
      this.lastHoverCheckTime = now;
      const hit = this.findClosestVesselAtPoint(e.point, e.lngLat);
      this.map.getCanvas().style.cursor = hit ? 'pointer' : '';
    });
  }

  private setSourceData<T extends GeoJSON.Geometry>(
    sourceId: string,
    data: GeoJSON.FeatureCollection<T>
  ): void {
    const src = this.map.getSource(sourceId) as mapboxgl.GeoJSONSource | undefined;
    if (src) {
      src.setData(data);
    }
  }

  public clearSelectionSilent(): void {
    this.selectedVesselId = null;
    this.setSourceData<GeoJSON.LineString>(MARITIME_SELECTED_ROUTE_SOURCE_ID, EMPTY_LINES_FC);
    this.map.triggerRepaint();
  }

  public selectVessel(vessel: MaritimeVessel | null): void {
    this.selectedVesselId = vessel ? vessel.id : null;
    this.onVesselSelect(vessel);

    if (vessel && vessel.routeCoordinates.length >= 2) {
      this.setSourceData<GeoJSON.LineString>(MARITIME_SELECTED_ROUTE_SOURCE_ID, {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { id: vessel.id },
            geometry: {
              type: 'LineString',
              coordinates: vessel.routeCoordinates,
            },
          },
        ],
      });
    } else {
      this.setSourceData<GeoJSON.LineString>(MARITIME_SELECTED_ROUTE_SOURCE_ID, EMPTY_LINES_FC);
    }

    if (vessel) {
      const targetZoom = Math.max(this.map.getZoom(), vessel.isHarborLocal ? 12.2 : 6.2);
      this.map.flyTo({
        center: [vessel.lng, vessel.lat],
        zoom: targetZoom,
        pitch: Math.max(this.map.getPitch(), 45),
        duration: 1800,
        essential: true,
      });
    }
    this.map.triggerRepaint();
  }

  public getVesselCount(): number {
    return this.isVisible ? this.fleet.length : 0;
  }

  public getVesselsSnapshot(): MaritimeVessel[] {
    return this.fleet;
  }

  public setVisible(visible: boolean): void {
    this.isVisible = visible;
    const vis = visible ? 'visible' : 'none';
    [MARITIME_SELECTED_ROUTE_GLOW_LAYER_ID, MARITIME_SELECTED_ROUTE_LAYER_ID].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    });
    if (!visible) {
      this.selectVessel(null);
    }
    this.map.triggerRepaint();
  }

  public destroy(): void {
    this.wakeGeometry?.dispose();
    this.wakeMaterial?.dispose();
    this.shipGeometry?.dispose();
    this.shipMaterial?.dispose();
    releaseSharedMapboxRenderer(this.renderer);
    this.renderer = null;
  }
}
