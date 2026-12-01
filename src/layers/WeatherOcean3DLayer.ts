import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import {
  acquireSharedMapboxRenderer,
  releaseSharedMapboxRenderer,
  requestSafeMapRepaint,
} from '../utils/sharedMapboxRenderer';
import {
  buildWeatherHeatmapTextureData,
  getLandMaskVersion,
  isOceanAt,
  MAJOR_OCEAN_CURRENT_STREAMLINES,
  onLandMaskUpdated,
  sampleOceanCurrentVector,
  sampleWindVector,
} from '../services/weatherOceanService';

export const WEATHER_OCEAN_3D_LAYER_ID = 'terravision-weather-ocean-3d-layer';

const STREAMLINES_SOURCE_ID = 'terravision-ocean-streamlines-source';
const STREAMLINES_GLOW_LAYER_ID = 'terravision-ocean-streamlines-glow';
const STREAMLINES_CORE_LAYER_ID = 'terravision-ocean-streamlines-core';
const STREAMLINES_PULSE_LAYER_ID = 'terravision-ocean-streamlines-pulse';

const WIND_PARTICLE_COUNT = 2000;
const OCEAN_PARTICLE_COUNT = 1400;
const TRAIL_STEPS = 16; // 16 punktów historii -> długie, zakrzywione smugi wstęgowe!
const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export interface WeatherLayerSubVisibility {
  heatmap: boolean;
  windParticles: boolean;
  oceanCurrents: boolean;
}

interface AdvectedParticle {
  lng: number;
  lat: number;
  age: number;
  maxAge: number;
  speedNorm: number;
  trailLng: Float32Array;
  trailLat: Float32Array;
}

/**
 * Wspólna funkcja GLSL rzutująca dowolne współrzędne geograficzne (lngDeg, latDeg)
 * zarówno na kulę ziemską 3D w projekcji 'globe', przez płynne rozprostowanie (projectionToMercatorTransition),
 * jak i na płaszczyznę Mercator po przybliżeniu kamery (zoom >= 6).
 */
const GEO_VERTEX_PROJECTION_GLSL = `
  const float PI = 3.141592653589793;
  const float DEG2RAD = 0.017453292519943295;
  const float GLOBE_R = 1303.7972938;

  uniform mat4 uMercatorMatrix;
  uniform mat4 uGlobeViewProj;
  uniform mat4 uInvGlobeToMerc;
  uniform float uUseGlobe;
  uniform float uTransition;
  uniform float uHasGlobeToMerc;
  uniform vec4 uGlobeClipPlane;
  uniform float uHasClipPlane;
  uniform float uCenterMercX;
  uniform vec2 uViewport;

  vec4 projectLngLat(vec2 lngLatDeg, float altitudeRatio, out float horizonDot) {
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

    float mercX = (lngLatDeg.x + 180.0) / 360.0;
    if (uUseGlobe < 0.5) {
      mercX += floor(uCenterMercX - mercX + 0.5);
    }
    float sinLat = clamp(sin(latRad), -0.9994, 0.9994);
    float mercY = 0.5 - 0.25 * log((1.0 + sinLat) / (1.0 - sinLat)) / PI;
    vec4 mercPos = vec4(mercX, mercY, altitudeRatio * 0.0004, 1.0);

    if (uUseGlobe > 0.5 && uTransition < 0.98) {
      if (uTransition > 0.01 && uHasGlobeToMerc > 0.5) {
        vec4 mercInGlobe = uInvGlobeToMerc * mercPos;
        vec3 blended = mix(globePos, mercInGlobe.xyz / max(0.0001, mercInGlobe.w), uTransition);
        return uGlobeViewProj * vec4(blended, 1.0);
      }
      return uGlobeViewProj * vec4(globePos, 1.0);
    }

    return uMercatorMatrix * mercPos;
  }
`;

function createThermalSphereGridGeometry(): THREE.BufferGeometry {
  const segLng = 144;
  const segLat = 72;
  const vertexCount = (segLng + 1) * (segLat + 1);
  const positions = new Float32Array(vertexCount * 3);
  const lngLats = new Float32Array(vertexCount * 2);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  let ptr = 0;
  for (let iy = 0; iy <= segLat; iy++) {
    const v = iy / segLat;
    const lat = -85 + v * 170;
    for (let ix = 0; ix <= segLng; ix++) {
      const u = ix / segLng;
      const lng = -180 + u * 360;

      lngLats[ptr * 2] = lng;
      lngLats[ptr * 2 + 1] = lat;
      uvs[ptr * 2] = u;
      uvs[ptr * 2 + 1] = (lat + 90) / 180;

      positions[ptr * 3] = lng;
      positions[ptr * 3 + 1] = lat;
      positions[ptr * 3 + 2] = 0;
      ptr++;
    }
  }

  for (let iy = 0; iy < segLat; iy++) {
    for (let ix = 0; ix < segLng; ix++) {
      const a = iy * (segLng + 1) + ix;
      const b = a + 1;
      const c = (iy + 1) * (segLng + 1) + ix;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aLngLat', new THREE.BufferAttribute(lngLats, 2));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export class WeatherOcean3DLayer implements mapboxgl.CustomLayerInterface {
  public id = WEATHER_OCEAN_3D_LAYER_ID;
  public type: 'custom' = 'custom';
  public renderingMode: '3d' = '3d';

  private map: mapboxgl.Map;
  private onPointProbe: (lng: number, lat: number) => void;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.Camera;

  private isModeActive = false;
  private subVisibility: WeatherLayerSubVisibility = {
    heatmap: true,
    windParticles: true,
    oceanCurrents: true,
  };

  private currentUtcDate: Date = new Date();
  private lastTickTime = performance.now();
  private dashPhaseTimerId: number | null = null;
  private dashPhaseIdx = 0;

  private weatherGridTexture!: THREE.DataTexture;
  private lastLandMaskVersion = -1;

  private heatmapMesh!: THREE.Mesh;
  private heatmapMaterial!: THREE.ShaderMaterial;

  private windParticles: AdvectedParticle[] = [];
  private windGeometry!: THREE.BufferGeometry;
  private windLngLatAttr!: THREE.BufferAttribute;
  private windTangentAttr!: THREE.BufferAttribute;
  private windMetaAttr!: THREE.BufferAttribute; // (side, alpha, speed)
  private windRibbonMesh!: THREE.Mesh;
  private windMaterial!: THREE.ShaderMaterial;

  private oceanParticles: AdvectedParticle[] = [];
  private oceanGeometry!: THREE.BufferGeometry;
  private oceanLngLatAttr!: THREE.BufferAttribute;
  private oceanTangentAttr!: THREE.BufferAttribute;
  private oceanMetaAttr!: THREE.BufferAttribute; // (side, alpha, speed)
  private oceanRibbonMesh!: THREE.Mesh;
  private oceanMaterial!: THREE.ShaderMaterial;

  private currentBadges: { marker: mapboxgl.Marker; el: HTMLElement; lng: number; lat: number }[] = [];
  private probeMarker: mapboxgl.Marker | null = null;
  private probeEl: HTMLElement | null = null;

  private unsubLandMask: (() => void) | null = null;

  private tmpProjMat = new THREE.Matrix4();
  private tmpViewMat = new THREE.Matrix4();
  private tmpGlobeViewProj = new THREE.Matrix4();
  private tmpMercMat = new THREE.Matrix4();
  private tmpInvG2M = new THREE.Matrix4();
  private tmpClipVec = new THREE.Vector4(0, 0, 0, 1);

  constructor(map: mapboxgl.Map, onPointProbe: (lng: number, lat: number) => void) {
    this.map = map;
    this.onPointProbe = onPointProbe;
    this.scene = new THREE.Scene();
    this.camera = new THREE.Camera();
    this.buildThreeObjects();
  }

  private createSharedUniforms(): Record<string, THREE.IUniform> {
    return {
      uMercatorMatrix: { value: new THREE.Matrix4() },
      uGlobeViewProj: { value: new THREE.Matrix4() },
      uInvGlobeToMerc: { value: new THREE.Matrix4() },
      uUseGlobe: { value: 1.0 },
      uTransition: { value: 0.0 },
      uHasGlobeToMerc: { value: 0.0 },
      uGlobeClipPlane: { value: new THREE.Vector4(0, 0, 0, 1) },
      uHasClipPlane: { value: 0.0 },
      uCenterMercX: { value: 0.5 },
      uTime: { value: 0.0 },
      uViewport: { value: new THREE.Vector2(1280, 720) },
    };
  }

  private buildThreeObjects(): void {
    // 1. Tekstura 360×180 GPU dla Termicznej Mapy Ziemi (-30°C .. +45°C)
    const texBytes = buildWeatherHeatmapTextureData(this.currentUtcDate);
    this.lastLandMaskVersion = getLandMaskVersion();
    this.weatherGridTexture = new THREE.DataTexture(
      texBytes,
      360,
      180,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    this.weatherGridTexture.minFilter = THREE.LinearFilter;
    this.weatherGridTexture.magFilter = THREE.LinearFilter;
    this.weatherGridTexture.wrapS = THREE.RepeatWrapping;
    this.weatherGridTexture.wrapT = THREE.ClampToEdgeWrapping;
    this.weatherGridTexture.needsUpdate = true;

    // 2. WARSTWA TERMICZNA (Thermal Heatmap GLSL Shader)
    const heatmapUniforms = {
      ...this.createSharedUniforms(),
      uWeatherTex: { value: this.weatherGridTexture },
      uOpacity: { value: 0.64 },
    };

    this.heatmapMaterial = new THREE.ShaderMaterial({
      uniforms: heatmapUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: `
        attribute vec2 aLngLat;
        varying vec2 vUv;
        varying float vHorizonDot;
        ${GEO_VERTEX_PROJECTION_GLSL}
        void main() {
          vUv = uv;
          gl_Position = projectLngLat(aLngLat, 0.0012, vHorizonDot);
        }
      `,
      fragmentShader: `
        uniform sampler2D uWeatherTex;
        uniform float uOpacity;
        uniform float uHasClipPlane;
        uniform float uUseGlobe;
        uniform float uTime;
        varying vec2 vUv;
        varying float vHorizonDot;

        // Skala barw od -30°C (granat/biel polarna) przez cyjan, szmaragd, bursztyn po +45°C (czerwień równikowa)
        vec3 thermalColorRamp(float t) {
          vec3 cArcticDeep = vec3(0.05, 0.13, 0.42);  // -30°C Głęboki granat polarny
          vec3 cFrost      = vec3(0.72, 0.92, 1.00);  // -14°C Lodowy błękit / biały szron polarny
          vec3 cCyan       = vec3(0.02, 0.72, 0.88);  //  -2°C Chłodny oceaniczny cyjan
          vec3 cEmerald    = vec3(0.06, 0.76, 0.48);  // +12°C Strefa umiarkowana
          vec3 cAmberGold  = vec3(0.99, 0.76, 0.10);  // +24°C Subtropikalny bursztyn
          vec3 cCoralRed   = vec3(0.96, 0.30, 0.12);  // +35°C Gorące zwrotniki i pustynie
          vec3 cCrimson    = vec3(0.82, 0.05, 0.15);  // +45°C Ekstremum równikowe

          if (t < 0.22) return mix(cArcticDeep, cFrost, t / 0.22);
          if (t < 0.38) return mix(cFrost, cCyan, (t - 0.22) / 0.16);
          if (t < 0.56) return mix(cCyan, cEmerald, (t - 0.38) / 0.18);
          if (t < 0.72) return mix(cEmerald, cAmberGold, (t - 0.56) / 0.16);
          if (t < 0.86) return mix(cAmberGold, cCoralRed, (t - 0.72) / 0.14);
          return mix(cCoralRed, cCrimson, clamp((t - 0.86) / 0.14, 0.0, 1.0));
        }

        void main() {
          if (uUseGlobe > 0.5 && uHasClipPlane > 0.5 && vHorizonDot < 0.0) {
            discard;
          }

          vec4 sampleData = texture2D(uWeatherTex, vUv);
          float tempNorm = sampleData.r;
          float oceanCurrentNorm = sampleData.b;
          float landMask = sampleData.a;

          vec3 baseThermal = thermalColorRamp(tempNorm);

          float isothermBand = abs(fract(tempNorm * 14.0) - 0.5);
          float isothermGlow = smoothstep(0.06, 0.0, isothermBand) * 0.16;

          float seaPulse = 0.0;
          if (landMask < 0.5) {
            float wave = sin(vUv.x * 160.0 + uTime * 1.4) * sin(vUv.y * 90.0 - uTime * 0.9);
            seaPulse = max(0.0, wave) * 0.08 + oceanCurrentNorm * 0.20;
            baseThermal = mix(baseThermal, vec3(0.05, 0.82, 0.96), oceanCurrentNorm * 0.24);
          }

          vec3 finalCol = baseThermal + vec3(isothermGlow + seaPulse);
          float alpha = uOpacity * (landMask > 0.5 ? 0.54 : 0.62);
          gl_FragColor = vec4(finalCol, alpha);
        }
      `,
    });

    this.heatmapMesh = new THREE.Mesh(
      createThermalSphereGridGeometry(),
      this.heatmapMaterial
    );
    this.heatmapMesh.frustumCulled = false;
    this.scene.add(this.heatmapMesh);

    // 3. SYSTEM CZĄSTECZEK WIATRU 3D (2,000 wstęgowych smug 3D o szerokości sterowanej w shaderze, zero limitu 1px ANGLE!)
    this.windParticles = this.createInitialParticlePool(WIND_PARTICLE_COUNT, false);
    const windBuffers = this.createRibbonBuffers(WIND_PARTICLE_COUNT);
    this.windGeometry = windBuffers.geometry;
    this.windLngLatAttr = windBuffers.lngLatAttr;
    this.windTangentAttr = windBuffers.tangentAttr;
    this.windMetaAttr = windBuffers.metaAttr;

    this.windMaterial = new THREE.ShaderMaterial({
      uniforms: {
        ...this.createSharedUniforms(),
        uRibbonHalfWidth: { value: 2.1 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec2 aLngLat;
        attribute vec2 aTangent;
        attribute vec3 aMeta; // x: side (-1/+1), y: alpha (0..1), z: speedNorm (0..1)
        uniform float uRibbonHalfWidth;
        varying float vAlpha;
        varying float vSpeed;
        varying float vHorizonDot;
        ${GEO_VERTEX_PROJECTION_GLSL}
        void main() {
          vAlpha = aMeta.y;
          vSpeed = aMeta.z;

          float h1 = 0.0;
          float h2 = 0.0;
          vec4 pCurr = projectLngLat(aLngLat, 0.0115, h1);
          vec4 pNext = projectLngLat(aLngLat + aTangent, 0.0115, h2);
          vHorizonDot = h1;

          vec2 ndcCurr = pCurr.xy / max(0.0001, pCurr.w);
          vec2 ndcNext = pNext.xy / max(0.0001, pNext.w);
          vec2 dirPx = (ndcNext - ndcCurr) * uViewport * 0.5;
          float dLen = length(dirPx);
          vec2 normalPx = dLen > 0.001
            ? vec2(-dirPx.y / dLen, dirPx.x / dLen)
            : vec2(0.0, 1.0);

          float widthTaper = uRibbonHalfWidth * (0.18 + 0.82 * aMeta.y) * (0.8 + 0.55 * aMeta.z);
          gl_Position = pCurr;
          gl_Position.xy += normalPx * (widthTaper * aMeta.x) * (2.0 / max(vec2(1.0), uViewport)) * pCurr.w;
        }
      `,
      fragmentShader: `
        uniform float uUseGlobe;
        uniform float uHasClipPlane;
        varying float vAlpha;
        varying float vSpeed;
        varying float vHorizonDot;
        void main() {
          if (uUseGlobe > 0.5 && uHasClipPlane > 0.5 && vHorizonDot < -10.0) {
            discard;
          }
          if (vAlpha <= 0.01) discard;

          vec3 frostWhite = vec3(0.92, 0.98, 1.00);
          vec3 skyJet     = vec3(0.45, 0.88, 1.00);
          vec3 amberJet   = vec3(1.00, 0.80, 0.25);

          vec3 col = mix(frostWhite, skyJet, clamp(vSpeed * 0.8, 0.0, 1.0));
          col = mix(col, amberJet, smoothstep(0.58, 0.98, vSpeed));

          float alpha = pow(vAlpha, 1.25) * (0.55 + 0.42 * vSpeed);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.windRibbonMesh = new THREE.Mesh(this.windGeometry, this.windMaterial);
    this.windRibbonMesh.frustumCulled = false;
    this.scene.add(this.windRibbonMesh);

    // 4. NURTY WODNE I PRĄDY OCEANICZNE (1,400 płynnych, wolniejszych turkusowych smug na oceanach)
    this.oceanParticles = this.createInitialParticlePool(OCEAN_PARTICLE_COUNT, true);
    const oceanBuffers = this.createRibbonBuffers(OCEAN_PARTICLE_COUNT);
    this.oceanGeometry = oceanBuffers.geometry;
    this.oceanLngLatAttr = oceanBuffers.lngLatAttr;
    this.oceanTangentAttr = oceanBuffers.tangentAttr;
    this.oceanMetaAttr = oceanBuffers.metaAttr;

    this.oceanMaterial = new THREE.ShaderMaterial({
      uniforms: {
        ...this.createSharedUniforms(),
        uRibbonHalfWidth: { value: 2.35 },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        attribute vec2 aLngLat;
        attribute vec2 aTangent;
        attribute vec3 aMeta;
        uniform float uRibbonHalfWidth;
        varying float vAlpha;
        varying float vSpeed;
        varying float vHorizonDot;
        ${GEO_VERTEX_PROJECTION_GLSL}
        void main() {
          vAlpha = aMeta.y;
          vSpeed = aMeta.z;

          float h1 = 0.0;
          float h2 = 0.0;
          vec4 pCurr = projectLngLat(aLngLat, 0.0034, h1);
          vec4 pNext = projectLngLat(aLngLat + aTangent, 0.0034, h2);
          vHorizonDot = h1;

          vec2 ndcCurr = pCurr.xy / max(0.0001, pCurr.w);
          vec2 ndcNext = pNext.xy / max(0.0001, pNext.w);
          vec2 dirPx = (ndcNext - ndcCurr) * uViewport * 0.5;
          float dLen = length(dirPx);
          vec2 normalPx = dLen > 0.001
            ? vec2(-dirPx.y / dLen, dirPx.x / dLen)
            : vec2(0.0, 1.0);

          float widthTaper = uRibbonHalfWidth * (0.2 + 0.8 * aMeta.y);
          gl_Position = pCurr;
          gl_Position.xy += normalPx * (widthTaper * aMeta.x) * (2.0 / max(vec2(1.0), uViewport)) * pCurr.w;
        }
      `,
      fragmentShader: `
        uniform float uUseGlobe;
        uniform float uHasClipPlane;
        varying float vAlpha;
        varying float vSpeed;
        varying float vHorizonDot;
        void main() {
          if (uUseGlobe > 0.5 && uHasClipPlane > 0.5 && vHorizonDot < -1.5) {
            discard;
          }
          if (vAlpha <= 0.01) discard;

          vec3 deepBlueSea   = vec3(0.04, 0.62, 0.96);
          vec3 biolumeCyan   = vec3(0.45, 0.98, 1.00);
          vec3 col = mix(deepBlueSea, biolumeCyan, clamp(vAlpha * 0.72 + vSpeed * 0.45, 0.0, 1.0));
          float alpha = pow(vAlpha, 1.1) * (0.50 + 0.48 * vSpeed);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    this.oceanRibbonMesh = new THREE.Mesh(this.oceanGeometry, this.oceanMaterial);
    this.oceanRibbonMesh.frustumCulled = false;
    this.scene.add(this.oceanRibbonMesh);
  }

  private spawnRandomGeoPoint(oceanOnly: boolean): [number, number] {
    if (!oceanOnly) {
      const lng = Math.random() * 360 - 180;
      const lat = Math.asin(Math.random() * 1.92 - 0.96) * RAD_TO_DEG;
      return [lng, lat];
    }

    for (let attempt = 0; attempt < 28; attempt++) {
      const lng = Math.random() * 360 - 180;
      const lat = Math.asin(Math.random() * 1.76 - 0.88) * RAD_TO_DEG;
      if (isOceanAt(lng, lat)) {
        return [lng, lat];
      }
    }
    return [-45 + (Math.random() - 0.5) * 30, 28 + (Math.random() - 0.5) * 20];
  }

  private createInitialParticlePool(
    count: number,
    oceanOnly: boolean
  ): AdvectedParticle[] {
    const pool: AdvectedParticle[] = [];
    for (let i = 0; i < count; i++) {
      const [startLng, startLat] = this.spawnRandomGeoPoint(oceanOnly);
      const trailLng = new Float32Array(TRAIL_STEPS);
      const trailLat = new Float32Array(TRAIL_STEPS);

      // Od razu zasiej początkowy ślad wzdłuż pola wektorowego, aby od 1. klatki po otwarciu
      // wszystkie smugi miały pełną, elegancką długość!
      let curLng = startLng;
      let curLat = startLat;
      let spdNorm = 0.45;
      const initDt = oceanOnly ? 0.055 : 0.032;

      for (let s = 0; s < TRAIL_STEPS; s++) {
        trailLng[s] = curLng;
        trailLat[s] = curLat;

        const cosLat = Math.max(0.28, Math.cos(curLat * DEG_TO_RAD));
        if (oceanOnly) {
          const c = sampleOceanCurrentVector(curLng, curLat);
          curLng += (c.uMs * 3.1 * initDt) / cosLat;
          curLat = Math.max(-76, Math.min(78, curLat + c.vMs * 3.1 * initDt));
          spdNorm = Math.min(1, c.speedMs / 1.8);
        } else {
          const w = sampleWindVector(curLng, curLat, 0);
          curLng += (w.uMs * 0.78 * initDt) / cosLat;
          curLat = Math.max(-84, Math.min(84, curLat + w.vMs * 0.78 * initDt));
          spdNorm = Math.min(1, w.speedMs / 24);
        }
        curLng = ((curLng + 540) % 360) - 180;
      }

      const maxAge = oceanOnly ? 5.0 + Math.random() * 4.5 : 3.2 + Math.random() * 3.2;
      pool.push({
        lng: curLng,
        lat: curLat,
        age: Math.random() * maxAge,
        maxAge,
        speedNorm: spdNorm,
        trailLng,
        trailLat,
      });
    }
    return pool;
  }

  private createRibbonBuffers(particleCount: number): {
    geometry: THREE.BufferGeometry;
    lngLatAttr: THREE.BufferAttribute;
    tangentAttr: THREE.BufferAttribute;
    metaAttr: THREE.BufferAttribute;
  } {
    const vertsPerParticle = TRAIL_STEPS * 2;
    const totalVerts = particleCount * vertsPerParticle;

    const positions = new Float32Array(totalVerts * 3);
    const lngLatArr = new Float32Array(totalVerts * 2);
    const tangentArr = new Float32Array(totalVerts * 2);
    const metaArr = new Float32Array(totalVerts * 3);

    const segsPerParticle = TRAIL_STEPS - 1;
    const indices = new Uint32Array(particleCount * segsPerParticle * 6);
    let iPtr = 0;

    for (let p = 0; p < particleCount; p++) {
      const baseV = p * vertsPerParticle;
      for (let s = 0; s < segsPerParticle; s++) {
        const v0L = baseV + s * 2;
        const v0R = v0L + 1;
        const v1L = v0L + 2;
        const v1R = v0L + 3;

        indices[iPtr++] = v0L;
        indices[iPtr++] = v0R;
        indices[iPtr++] = v1L;

        indices[iPtr++] = v0R;
        indices[iPtr++] = v1R;
        indices[iPtr++] = v1L;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    const lngLatAttr = new THREE.BufferAttribute(lngLatArr, 2);
    lngLatAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aLngLat', lngLatAttr);

    const tangentAttr = new THREE.BufferAttribute(tangentArr, 2);
    tangentAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aTangent', tangentAttr);

    const metaAttr = new THREE.BufferAttribute(metaArr, 3);
    metaAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aMeta', metaAttr);

    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    return { geometry, lngLatAttr, tangentAttr, metaAttr };
  }

  public init(): void {
    const styleLayers = this.map.getStyle()?.layers || [];
    let beforeOverlayId: string | undefined;
    for (const l of styleLayers) {
      if (
        l.id.includes('coastline') ||
        l.id.includes('admin') ||
        l.type === 'symbol'
      ) {
        beforeOverlayId = l.id;
        break;
      }
    }

    if (!this.map.getLayer(WEATHER_OCEAN_3D_LAYER_ID)) {
      this.map.addLayer(this, beforeOverlayId);
    }

    this.initOceanStreamlineVectorLayers();
    this.createOceanCurrentLabels();

    this.unsubLandMask = onLandMaskUpdated(() => {
      const updatedTexData = buildWeatherHeatmapTextureData(this.currentUtcDate);
      (this.weatherGridTexture.image as { data: Uint8Array }).data.set(updatedTexData);
      this.weatherGridTexture.needsUpdate = true;
      this.lastLandMaskVersion = getLandMaskVersion();
      if (this.isModeActive) {
        this.map.triggerRepaint();
      }
    });

    this.map.on('click', (e) => {
      if (!this.isModeActive) return;
      this.placeProbeMarker(e.lngLat.lng, e.lngLat.lat);
      this.onPointProbe(e.lngLat.lng, e.lngLat.lat);
    });

    this.setModeActive(false);
  }

  private initOceanStreamlineVectorLayers(): void {
    const features: GeoJSON.Feature<GeoJSON.LineString>[] =
      MAJOR_OCEAN_CURRENT_STREAMLINES.map((curr) => ({
        type: 'Feature',
        properties: {
          id: curr.id,
          name: curr.name,
          temperatureType: curr.temperatureType,
          speedMs: curr.speedMs,
        },
        geometry: {
          type: 'LineString',
          coordinates: curr.coordinates,
        },
      }));

    if (!this.map.getSource(STREAMLINES_SOURCE_ID)) {
      this.map.addSource(STREAMLINES_SOURCE_ID, {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features,
        },
      });
    }

    if (!this.map.getLayer(STREAMLINES_GLOW_LAYER_ID)) {
      this.map.addLayer({
        id: STREAMLINES_GLOW_LAYER_ID,
        type: 'line',
        source: STREAMLINES_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          visibility: 'none',
        },
        paint: {
          'line-color': [
            'match',
            ['get', 'temperatureType'],
            'warm',
            '#22d3ee',
            '#38bdf8',
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.5, 7.0,
            5, 11.5,
            9, 16.0,
          ],
          'line-blur': 5.0,
          'line-opacity': 0.42,
          'line-emissive-strength': 1.0,
        },
      });
    }

    if (!this.map.getLayer(STREAMLINES_CORE_LAYER_ID)) {
      this.map.addLayer({
        id: STREAMLINES_CORE_LAYER_ID,
        type: 'line',
        source: STREAMLINES_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          visibility: 'none',
        },
        paint: {
          'line-color': [
            'match',
            ['get', 'temperatureType'],
            'warm',
            '#ffb829',
            '#7dd3fc',
          ],
          'line-width': 1.6,
          'line-opacity': 0.72,
          'line-emissive-strength': 1.0,
        },
      });
    }

    if (!this.map.getLayer(STREAMLINES_PULSE_LAYER_ID)) {
      this.map.addLayer({
        id: STREAMLINES_PULSE_LAYER_ID,
        type: 'line',
        source: STREAMLINES_SOURCE_ID,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
          visibility: 'none',
        },
        paint: {
          'line-color': '#a5f3fc',
          'line-width': 2.6,
          'line-dasharray': [2, 3],
          'line-opacity': 0.92,
          'line-emissive-strength': 1.0,
        },
      });
    }

    const dashPatterns = [
      [0, 1.5, 2, 1.5],
      [0.8, 1.5, 2, 0.7],
      [1.6, 1.5, 1.9, 0],
      [2, 1.5, 0, 1.5],
    ];
    this.dashPhaseTimerId = window.setInterval(() => {
      if (!this.isModeActive || !this.subVisibility.oceanCurrents) return;
      this.dashPhaseIdx = (this.dashPhaseIdx + 1) % dashPatterns.length;
      if (this.map.getLayer(STREAMLINES_PULSE_LAYER_ID)) {
        this.map.setPaintProperty(
          STREAMLINES_PULSE_LAYER_ID,
          'line-dasharray',
          dashPatterns[this.dashPhaseIdx]
        );
      }
    }, 160);
  }

  private createOceanCurrentLabels(): void {
    const highlightCurrents = [
      { name: 'Prąd Zatokowy (Golfstrom)', speed: '2.3 m/s', warm: true, lng: -56.0, lat: 41.0 },
      { name: 'Prąd Kuro Siwo', speed: '2.2 m/s', warm: true, lng: 136.5, lat: 33.0 },
      { name: 'Prąd Humboldta', speed: '0.9 m/s', warm: false, lng: -76.5, lat: -18.0 },
      { name: 'Prąd Agulhas', speed: '2.1 m/s', warm: true, lng: 31.5, lat: -30.5 },
      { name: 'Prąd Labradorski', speed: '1.0 m/s', warm: false, lng: -53.5, lat: 51.0 },
      { name: 'Dryf Wiatrów Zachodnich', speed: '1.3 m/s', warm: false, lng: 18.0, lat: -52.5 },
    ];

    for (const hc of highlightCurrents) {
      const el = document.createElement('div');
      el.className = 'landmark-marker-badge';
      el.style.display = 'none';
      const dotCol = hc.warm ? '#ffb829' : '#38bdf8';

      el.innerHTML = `
        <div class="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#04101d]/95 border border-[#38bdf8]/45 hover:border-[#22d3ee] shadow-lg transition-colors duration-150 cursor-pointer">
          <span class="w-2 h-2 rounded-full shrink-0" style="background-color: ${dotCol}; box-shadow: 0 0 8px ${dotCol};"></span>
          <span class="text-[10.5px] font-medium text-white whitespace-nowrap">${hc.name}</span>
          <span class="text-[9.5px] font-mono text-[#7dd3fc]">${hc.speed}</span>
        </div>
      `;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (!this.isModeActive) return;
        this.placeProbeMarker(hc.lng, hc.lat);
        this.onPointProbe(hc.lng, hc.lat);
      });

      const marker = new mapboxgl.Marker({ element: el, anchor: 'center' })
        .setLngLat([hc.lng, hc.lat])
        .addTo(this.map);

      this.currentBadges.push({ marker, el, lng: hc.lng, lat: hc.lat });
    }
  }

  public placeProbeMarker(lng: number, lat: number): void {
    if (!this.probeEl) {
      this.probeEl = document.createElement('div');
      this.probeEl.innerHTML = `
        <div class="relative flex items-center justify-center pointer-events-none">
          <span class="animate-ping absolute w-9 h-9 rounded-full bg-[#38bdf8]/60"></span>
          <span class="w-4 h-4 rounded-full bg-[#ffb829] border-2 border-white shadow-[0_0_16px_#ffb829]"></span>
        </div>
      `;
      this.probeMarker = new mapboxgl.Marker({
        element: this.probeEl,
        anchor: 'center',
      })
        .setLngLat([lng, lat])
        .addTo(this.map);
    } else {
      this.probeEl.style.display = 'block';
      this.probeMarker?.setLngLat([lng, lat]);
    }
  }

  public clearProbeMarker(): void {
    if (this.probeEl) {
      this.probeEl.style.display = 'none';
    }
  }

  public updateTime(date: Date): void {
    this.currentUtcDate = date;
    const texData = buildWeatherHeatmapTextureData(date);
    (this.weatherGridTexture.image as { data: Uint8Array }).data.set(texData);
    this.weatherGridTexture.needsUpdate = true;
    if (this.isModeActive) {
      this.map.triggerRepaint();
    }
  }

  private writeParticleRibbonVertices(
    pool: AdvectedParticle[],
    lngLatArr: Float32Array,
    tangentArr: Float32Array,
    metaArr: Float32Array
  ): void {
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      const lifeFade = Math.sin((p.age / p.maxAge) * Math.PI);
      const baseV = i * TRAIL_STEPS * 2;

      for (let s = 0; s < TRAIL_STEPS; s++) {
        const prevIdx = Math.max(0, s - 1);
        const nextIdx = Math.min(TRAIL_STEPS - 1, s + 1);
        let tLng = p.trailLng[nextIdx] - p.trailLng[prevIdx];
        const tLat = p.trailLat[nextIdx] - p.trailLat[prevIdx];

        const crossesAntimeridian =
          Math.abs(p.trailLng[s] - p.trailLng[prevIdx]) > 45 ||
          Math.abs(p.trailLng[nextIdx] - p.trailLng[s]) > 45;

        if (crossesAntimeridian) {
          tLng = 0;
        }

        const stepAlpha = crossesAntimeridian
          ? 0
          : (s / (TRAIL_STEPS - 1)) * lifeFade;

        const vLeft = baseV + s * 2;
        const vRight = vLeft + 1;

        lngLatArr[vLeft * 2] = p.trailLng[s];
        lngLatArr[vLeft * 2 + 1] = p.trailLat[s];
        lngLatArr[vRight * 2] = p.trailLng[s];
        lngLatArr[vRight * 2 + 1] = p.trailLat[s];

        tangentArr[vLeft * 2] = tLng;
        tangentArr[vLeft * 2 + 1] = tLat;
        tangentArr[vRight * 2] = tLng;
        tangentArr[vRight * 2 + 1] = tLat;

        metaArr[vLeft * 3] = -1.0;
        metaArr[vLeft * 3 + 1] = stepAlpha;
        metaArr[vLeft * 3 + 2] = p.speedNorm;

        metaArr[vRight * 3] = 1.0;
        metaArr[vRight * 3 + 1] = stepAlpha;
        metaArr[vRight * 3 + 2] = p.speedNorm;
      }
    }
  }

  private stepParticles(dt: number, nowSeconds: number): void {
    // 1. Cząsteczki Wiatru 3D (wyraźne wstęgi wiatrowe wirujące wokół globu)
    if (this.subVisibility.windParticles) {
      for (let i = 0; i < WIND_PARTICLE_COUNT; i++) {
        const p = this.windParticles[i];
        p.age += dt;

        let jumped = false;
        if (p.age >= p.maxAge || Math.abs(p.lat) > 84) {
          const [nLng, nLat] = this.spawnRandomGeoPoint(false);
          p.lng = nLng;
          p.lat = nLat;
          p.age = 0;
          p.trailLng.fill(nLng);
          p.trailLat.fill(nLat);
          jumped = true;
        } else {
          const wind = sampleWindVector(p.lng, p.lat, nowSeconds);
          const cosLat = Math.max(0.28, Math.cos(p.lat * DEG_TO_RAD));
          const windScale = 0.72; // płynne długie strugi wiatru (~5°-8° w układach niżowych)

          let nextLng = p.lng + (wind.uMs * windScale * dt) / cosLat;
          const nextLat = Math.max(
            -84.5,
            Math.min(84.5, p.lat + wind.vMs * windScale * dt)
          );

          if (nextLng > 180 || nextLng < -180) {
            nextLng = ((nextLng + 540) % 360) - 180;
            p.trailLng.fill(nextLng);
            p.trailLat.fill(nextLat);
            jumped = true;
          }

          p.lng = nextLng;
          p.lat = nextLat;
          p.speedNorm = Math.min(1, wind.speedMs / 24);

          if (!jumped) {
            for (let s = 0; s < TRAIL_STEPS - 1; s++) {
              p.trailLng[s] = p.trailLng[s + 1];
              p.trailLat[s] = p.trailLat[s + 1];
            }
            p.trailLng[TRAIL_STEPS - 1] = p.lng;
            p.trailLat[TRAIL_STEPS - 1] = p.lat;
          }
        }
      }

      this.writeParticleRibbonVertices(
        this.windParticles,
        this.windLngLatAttr.array as Float32Array,
        this.windTangentAttr.array as Float32Array,
        this.windMetaAttr.array as Float32Array
      );
      this.windLngLatAttr.needsUpdate = true;
      this.windTangentAttr.needsUpdate = true;
      this.windMetaAttr.needsUpdate = true;
    }

    // 2. Cząsteczki Nurtów Oceanicznych (spokojniejszy, płynniejszy ruch wody z błękitno-turkusowym rozbłyskiem)
    if (this.subVisibility.oceanCurrents) {
      for (let i = 0; i < OCEAN_PARTICLE_COUNT; i++) {
        const p = this.oceanParticles[i];
        p.age += dt;

        let respawn = p.age >= p.maxAge;
        if (!respawn) {
          const curr = sampleOceanCurrentVector(p.lng, p.lat);
          const cosLat = Math.max(0.32, Math.cos(p.lat * DEG_TO_RAD));
          const oceanScale = 2.6; // wyraźnie wolniejszy i bardziej dostojny ruch prądów morskich
          let nextLng = p.lng + (curr.uMs * oceanScale * dt) / cosLat;
          const nextLat = Math.max(
            -76,
            Math.min(78, p.lat + curr.vMs * oceanScale * dt)
          );

          if (Math.abs(nextLng) > 179.5) {
            respawn = true;
          } else {
            nextLng = ((nextLng + 540) % 360) - 180;
            if (!isOceanAt(nextLng, nextLat) || curr.speedMs < 0.04) {
              respawn = true;
            } else {
              p.lng = nextLng;
              p.lat = nextLat;
              p.speedNorm = Math.min(1, curr.speedMs / 1.8);
              for (let s = 0; s < TRAIL_STEPS - 1; s++) {
                p.trailLng[s] = p.trailLng[s + 1];
                p.trailLat[s] = p.trailLat[s + 1];
              }
              p.trailLng[TRAIL_STEPS - 1] = p.lng;
              p.trailLat[TRAIL_STEPS - 1] = p.lat;
            }
          }
        }

        if (respawn) {
          const [nLng, nLat] = this.spawnRandomGeoPoint(true);
          p.lng = nLng;
          p.lat = nLat;
          p.age = 0;
          p.trailLng.fill(nLng);
          p.trailLat.fill(nLat);
          p.speedNorm = Math.min(1, sampleOceanCurrentVector(nLng, nLat).speedMs / 1.8);
        }
      }

      this.writeParticleRibbonVertices(
        this.oceanParticles,
        this.oceanLngLatAttr.array as Float32Array,
        this.oceanTangentAttr.array as Float32Array,
        this.oceanMetaAttr.array as Float32Array
      );
      this.oceanLngLatAttr.needsUpdate = true;
      this.oceanTangentAttr.needsUpdate = true;
      this.oceanMetaAttr.needsUpdate = true;
    }
  }

  public onAdd(map: mapboxgl.Map, gl: WebGLRenderingContext): void {
    this.map = map;
    this.renderer = acquireSharedMapboxRenderer(map.getCanvas(), gl);
  }

  public render(
    gl: WebGLRenderingContext,
    matrix: number[],
    projection?: any,
    projectionToMercatorMatrix?: number[],
    projectionToMercatorTransition?: number,
    centerInMercator?: number[],
    _pixelsPerMeterRatio?: number,
    renderParameters?: any
  ): void {
    if (!this.renderer || !this.map || !this.isModeActive) return;

    const nowMs = performance.now();
    const dt = Math.min(0.05, Math.max(0.005, (nowMs - this.lastTickTime) / 1000));
    this.lastTickTime = nowMs;
    const nowSec = nowMs / 1000;

    this.heatmapMesh.visible = this.subVisibility.heatmap;
    this.windRibbonMesh.visible = this.subVisibility.windParticles;
    this.oceanRibbonMesh.visible = this.subVisibility.oceanCurrents;

    this.stepParticles(dt, nowSec);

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

    const centerMercX = centerInMercator?.[0] ?? 0.5;
    const canvas = this.map.getCanvas();
    const vpW = Math.max(1, canvas.clientWidth || canvas.width);
    const vpH = Math.max(1, canvas.clientHeight || canvas.height);

    for (const mat of [this.heatmapMaterial, this.windMaterial, this.oceanMaterial]) {
      mat.uniforms.uMercatorMatrix.value.copy(this.tmpMercMat);
      mat.uniforms.uGlobeViewProj.value.copy(this.tmpGlobeViewProj);
      mat.uniforms.uInvGlobeToMerc.value.copy(this.tmpInvG2M);
      mat.uniforms.uUseGlobe.value = isGlobe ? 1.0 : 0.0;
      mat.uniforms.uTransition.value = transition;
      mat.uniforms.uHasGlobeToMerc.value = hasInv;
      mat.uniforms.uGlobeClipPlane.value.copy(this.tmpClipVec);
      mat.uniforms.uHasClipPlane.value = hasClip;
      mat.uniforms.uCenterMercX.value = centerMercX;
      mat.uniforms.uTime.value = nowSec;
      mat.uniforms.uViewport.value.set(vpW, vpH);
    }

    this.updateCurrentBadgeHorizon();

    const gl2 = gl as unknown as WebGL2RenderingContext;
    const prevVao = gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl2.bindVertexArray?.(null);
    this.renderer.resetState();
    this.renderer.render(this.scene, this.camera);
    gl2.bindVertexArray?.(prevVao);
    requestSafeMapRepaint(this.map);
  }

  private updateCurrentBadgeHorizon(): void {
    const showBadges = this.isModeActive && this.subVisibility.oceanCurrents;
    const center = this.map.getCenter();
    const zoom = this.map.getZoom();
    const cLat = center.lat * DEG_TO_RAD;
    const cLng = center.lng * DEG_TO_RAD;

    for (const b of this.currentBadges) {
      if (!showBadges) {
        b.el.style.display = 'none';
        continue;
      }
      b.el.style.display = 'block';
      if (zoom < 5.5) {
        const lLat = b.lat * DEG_TO_RAD;
        const lLng = b.lng * DEG_TO_RAD;
        const cosAngle =
          Math.sin(cLat) * Math.sin(lLat) +
          Math.cos(cLat) * Math.cos(lLat) * Math.cos(lLng - cLng);
        const visible = cosAngle > 0.25;
        b.el.style.opacity = visible ? '1' : '0';
        b.el.style.pointerEvents = visible ? 'auto' : 'none';
      } else {
        b.el.style.opacity = '1';
        b.el.style.pointerEvents = 'auto';
      }
    }
  }

  public setModeActive(active: boolean): void {
    this.isModeActive = active;
    this.lastTickTime = performance.now();

    const streamVis = active && this.subVisibility.oceanCurrents ? 'visible' : 'none';
    [
      STREAMLINES_GLOW_LAYER_ID,
      STREAMLINES_CORE_LAYER_ID,
      STREAMLINES_PULSE_LAYER_ID,
    ].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', streamVis);
      }
    });

    if (active && this.lastLandMaskVersion !== getLandMaskVersion()) {
      const updatedTexData = buildWeatherHeatmapTextureData(this.currentUtcDate);
      (this.weatherGridTexture.image as { data: Uint8Array }).data.set(updatedTexData);
      this.weatherGridTexture.needsUpdate = true;
      this.lastLandMaskVersion = getLandMaskVersion();
    }

    if (!active) {
      this.clearProbeMarker();
    }

    this.updateCurrentBadgeHorizon();
    this.map.triggerRepaint();
  }

  public setSubVisibility(next: Partial<WeatherLayerSubVisibility>): void {
    this.subVisibility = { ...this.subVisibility, ...next };
    const streamVis =
      this.isModeActive && this.subVisibility.oceanCurrents ? 'visible' : 'none';
    [
      STREAMLINES_GLOW_LAYER_ID,
      STREAMLINES_CORE_LAYER_ID,
      STREAMLINES_PULSE_LAYER_ID,
    ].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', streamVis);
      }
    });
    this.updateCurrentBadgeHorizon();
    this.map.triggerRepaint();
  }

  public destroy(): void {
    if (this.dashPhaseTimerId !== null) {
      window.clearInterval(this.dashPhaseTimerId);
      this.dashPhaseTimerId = null;
    }
    if (this.unsubLandMask) {
      this.unsubLandMask();
      this.unsubLandMask = null;
    }
    this.currentBadges.forEach((b) => b.marker.remove());
    this.probeMarker?.remove();
    this.weatherGridTexture.dispose();
    releaseSharedMapboxRenderer(this.renderer);
    this.renderer = null;
  }
}
