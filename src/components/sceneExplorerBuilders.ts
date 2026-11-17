import * as THREE from 'three';
import { WorldAirportItem, WorldSeaportItem } from '../config/airportsSeaportsData';
import { FlightRecord } from '../services/flightRadarService';
import { MaritimeVessel } from '../services/maritimeRadarService';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import { buildCachedNatureInstancedMeshes, NatureInstancePlacement } from '../utils/natureGlbCache';
import { spawnAnimatedCharacterInstance } from '../utils/charactersGlbCache';
import {
  createAnimatedWaterMesh,
  createNormalizedSkinnedInstance,
  createNormalizedStaticInstance,
  createSkyDome,
  extractInstancedMeshAsset,
  extractNormalizedVariants,
  loadLocalGltf,
  polishGltfMaterials,
} from './sceneExplorerAssets';

const AVIATION_BASE = '/models/aviation';
const AVIATION_AIRLINER_GEAR_GLB = `${AVIATION_BASE}/Airplane by Poly by Google - 8ciDd9k8wha.glb`;
const AVIATION_AIRLINER_CRUISE_GLB = `${AVIATION_BASE}/Airplane by Poly by Google - a3XrQkLNna9.glb`;
const AVIATION_LIGHT_PLANE_GLB = `${AVIATION_BASE}/very cute airplane by Akash Rudra - 3UtIosDm9u-.glb`;
const AVIATION_COCKPIT_GLB = `${AVIATION_BASE}/Cockpit control center by Poly by Google - bm3pR6gG11N.glb`;
const AVIATION_BLDG_BASE = `${AVIATION_BASE}/Models/GLB format`;

export interface ExplorerHotspotInfo {
  id: string;
  title: string;
  subtitle: string;
  details: string;
  worldPos: [number, number, number];
  wikipediaTitle?: string;
}

export interface ExplorerLiveHudState {
  phaseLabel: string;
  metric1Label: string;
  metric1Val: string;
  metric2Label: string;
  metric2Val: string;
  metric3Label: string;
  metric3Val: string;
}

export interface OrbitControlState {
  yaw: number;
  pitch: number;
  distOffset: number;
}

export interface WalkControlState {
  x: number;
  z: number;
}

export interface SceneBuilderContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  registerHotspot: (obj: THREE.Object3D, info: ExplorerHotspotInfo) => void;
  setLiveHud: (hud: ExplorerLiveHudState) => void;
  getCamPreset: () => string;
  getOrbit: () => OrbitControlState;
  getWalkPos: () => WalkControlState;
  isDisposed: () => boolean;
  onCleanup: (fn: () => void) => void;
}

interface CockpitDisplayData {
  callsign: string;
  routeText: string;
  flightLevel: string;
  machText: string;
  gsKnots: number;
  headingDeg: number;
  aircraftShort: string;
}

function createCockpitDisplayTexture(
  type: 'pfd' | 'nd' | 'eicas' | 'mcp',
  data: CockpitDisplayData
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = type === 'mcp' ? 512 : 512;
  c.height = type === 'mcp' ? 96 : 384;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#050b16';
  ctx.fillRect(0, 0, c.width, c.height);

  if (type === 'mcp') {
    // Panel Autopilota MCP na krawędzi glareshieldu (czyste odstępy, bez ucinania tekstu)
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, 504, 88);
    const items = [
      { label: 'IAS / MACH', val: data.machText, x: 18, w: 106 },
      { label: 'HDG / TRK', val: `${String(data.headingDeg).padStart(3, '0')}°`, x: 138, w: 106 },
      { label: 'ALTITUDE', val: data.flightLevel, x: 258, w: 108 },
      { label: 'AUTOPILOT', val: 'CMD A', x: 380, w: 112 },
    ];
    for (const it of items) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(it.label, it.x + 2, 27);
      ctx.fillStyle = '#0a1426';
      ctx.fillRect(it.x, 35, it.w, 42);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(it.x, 35, it.w, 42);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 21px monospace';
      ctx.fillText(it.val, it.x + 10, 64);
    }
  } else if (type === 'pfd') {
    // Primary Flight Display (HD 512x384)
    // Sztuczny horyzont (niebo / ziemia)
    const skyGrad = ctx.createLinearGradient(0, 52, 0, 192);
    skyGrad.addColorStop(0, '#0369a1');
    skyGrad.addColorStop(1, '#38bdf8');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(88, 52, 336, 140);

    const gndGrad = ctx.createLinearGradient(0, 192, 0, 326);
    gndGrad.addColorStop(0, '#92400e');
    gndGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = gndGrad;
    ctx.fillRect(88, 192, 336, 134);

    // Linia horyzontu + drabinka kąta pochylenia
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(88, 192);
    ctx.lineTo(424, 192);
    ctx.stroke();

    ctx.lineWidth = 2;
    for (const dy of [-50, -25, 25, 50]) {
      ctx.beginPath();
      ctx.moveTo(216, 192 + dy);
      ctx.lineTo(296, 192 + dy);
      ctx.stroke();
    }

    // Symbol samolotu (żółte skrzydła + środek)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(180, 192);
    ctx.lineTo(232, 192);
    ctx.lineTo(232, 206);
    ctx.moveTo(332, 192);
    ctx.lineTo(280, 192);
    ctx.lineTo(280, 206);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(251, 187, 10, 10);

    // Taśmy prędkości i wysokości
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.fillRect(10, 52, 68, 274);
    ctx.fillRect(434, 52, 68, 274);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(10, 52, 68, 274);
    ctx.strokeRect(434, 52, 68, 274);

    // Pasek statusu FMA u góry
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('A/THR', 18, 32);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('LNAV · VNAV PATH', 148, 32);
    ctx.fillStyle = '#34d399';
    ctx.fillText('AP1 FD', 416, 32);

    // Odczyty cyfrowe prędkości i wysokości
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(12, 170, 64, 42);
    ctx.fillRect(436, 170, 64, 42);
    ctx.strokeStyle = '#facc15';
    ctx.strokeRect(12, 170, 64, 42);
    ctx.strokeRect(436, 170, 64, 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(String(data.gsKnots), 22, 198);
    ctx.fillText(data.flightLevel, 440, 198);

    // Dolny pasek kursu
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(88, 336, 336, 36);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`HDG ${String(data.headingDeg).padStart(3, '0')}°  ·  ${data.machText}`, 142, 361);
  } else if (type === 'nd') {
    // Navigation Display (HD 512x384)
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 2;
    for (const r of [72, 144, 216]) {
      ctx.beginPath();
      ctx.arc(256, 330, r, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    // Linia trasy magenta + punkty nawigacyjne
    ctx.strokeStyle = '#d946ef';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(256, 318);
    ctx.lineTo(256, 155);
    ctx.lineTo(318, 72);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(256, 155, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = 'bold 16px monospace';
    ctx.fillText('WPT01', 268, 160);
    ctx.fillText('DEST', 330, 78);

    // Trójkąt pozycji samolotu
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(256, 294);
    ctx.lineTo(270, 326);
    ctx.lineTo(242, 326);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`${data.callsign}  ${data.routeText}`, 18, 34);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`GS ${data.gsKnots} KT · TRK ${String(data.headingDeg).padStart(3, '0')}°`, 18, 62);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('RNG 80 NM · WXR ON', 320, 364);
  } else {
    // EICAS / ENG (HD 512x384)
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('ENG 1 N1         ENG 2 N1', 78, 38);

    for (const [cx, val] of [
      [148, '86.4%'],
      [364, '86.1%'],
    ] as [number, string][]) {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(cx, 128, 56, Math.PI * 0.75, Math.PI * 2.25);
      ctx.stroke();
      ctx.strokeStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(cx, 128, 56, Math.PI * 0.75, Math.PI * 1.94);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 24px monospace';
      ctx.fillText(val, cx - 36, 136);
    }

    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('EGT       742°C       739°C', 74, 242);
    ctx.fillText('FF      2 410 kg/h  2 395 kg/h', 58, 276);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`AIRCRAFT: ${data.aircraftShort}`, 58, 314);
    ctx.fillStyle = '#34d399';
    ctx.fillText('HYD · ELEC · PRESS · CABIN NORMAL', 58, 352);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSavannaGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Ciepła baza wyschniętej sawanny z delikatnym, naturalnym zróżnicowaniem barwy
  ctx.fillStyle = '#8b6838';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 19341.123) % 1;
    const px = Math.abs(x) * 512;
    const py = Math.abs(y) * 512;
    const r = 12 + (i % 5) * 10;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    const palette = ['rgba(154,116,58,0.22)', 'rgba(116,89,41,0.22)', 'rgba(131,115,49,0.20)', 'rgba(166,126,69,0.18)'];
    g.addColorStop(0, palette[i % palette.length]);
    g.addColorStop(1, 'rgba(139,104,56,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createQuayConcreteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475569';
  ctx.fillRect(0, 0, 512, 512);

  // Subtelna siatka płyt betonowych terminala
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Żółte linie pasów bezpieczeństwa na nabrzeżu
  ctx.fillStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.fillRect(14, 0, 8, 512);
  ctx.fillRect(128, 0, 4, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * 3. SAWANNA AFRYKAŃSKA SERENGETI (100% lokalne modele z public/models/nature/ + AnimationMixer + SkyDome)
 */
export function buildSavannaScene(ctx: SceneBuilderContext): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed, onCleanup } = ctx;

  const fogColor = 0xd69054;
  const fogDensity = 0.0042;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  // Ciepłe, filmowe oświetlenie złotej godziny Serengeti
  const sunDir = new THREE.Vector3(-0.62, 0.22, -0.75).normalize();
  scene.add(new THREE.HemisphereLight(0xffe4be, 0x5c3a1e, 1.38));
  const sunsetSun = new THREE.DirectionalLight(0xfff1d6, 2.25);
  sunsetSun.position.copy(sunDir).multiplyScalar(180);
  scene.add(sunsetSun);
  const fillLight = new THREE.DirectionalLight(0xfdba74, 0.65);
  fillLight.position.set(85, 42, 95);
  scene.add(fillLight);

  // Ciepły SkyDome z gradientem złotej godziny i miękką aureolą słońca
  const skyDome = createSkyDome({
    zenithColor: 0x1c3a66,
    midSkyColor: 0xa26d49,
    horizonColor: 0xf4a564,
    groundColor: 0x734925,
    sunDirection: sunDir,
    sunColor: 0xffe4b5,
    sunIntensity: 1.15,
    horizonSharpness: 3.6,
  });
  scene.add(skyDome.mesh);

  // Pofałdowana równina sawanny (płaska na y=0 w strefie zwierząt r=11..28, miękka niecka w środku na wodopój)
  const plainGeo = new THREE.PlaneGeometry(460, 460, 56, 56);
  const pPos = plainGeo.attributes.position;
  for (let i = 0; i < pPos.count; i++) {
    const x = pPos.getX(i);
    const yPlane = pPos.getY(i);
    const zWorld = -yPlane;
    const r = Math.hypot(x, zWorld);
    let h = 0;
    if (r < 11.5) {
      // Łagodne obniżenie niecki wodopoju poniżej lustra wody
      const t = 1 - r / 11.5;
      h = -0.52 * t * t;
    } else if (r > 30) {
      // Odległe, miękkie pofałdowania wzgórz Serengeti poza strefą zwierząt
      const hillMask = Math.min(1, (r - 30) / 48);
      h =
        hillMask *
        (Math.sin(x * 0.032) * Math.cos(zWorld * 0.028) * 3.8 +
          Math.sin((x + zWorld) * 0.055) * 1.4);
    }
    pPos.setZ(i, h);
  }
  plainGeo.computeVertexNormals();
  const groundTex = createSavannaGroundTexture();
  const plain = new THREE.Mesh(
    plainGeo,
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  plain.rotation.x = -Math.PI / 2;
  scene.add(plain);

  // Naturalny, nieregularny wodopój z odbiciem złotego nieba i falowaniem (zamiast płaskiego niebieskiego kółka)
  const pondShape = new THREE.Shape();
  const pondSegments = 36;
  for (let i = 0; i <= pondSegments; i++) {
    const a = (i / pondSegments) * Math.PI * 2;
    const rad = 10.6 + Math.sin(a * 2 + 0.4) * 1.9 + Math.cos(a * 3 - 0.8) * 1.25 + Math.sin(a * 5) * 0.45;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) pondShape.moveTo(px, py);
    else pondShape.lineTo(px, py);
  }
  const pondGeo = new THREE.ShapeGeometry(pondShape, 24);
  pondGeo.rotateX(-Math.PI / 2);
  const waterhole = createAnimatedWaterMesh({
    geometry: pondGeo,
    deepColor: 0x1b4d5c,
    shallowColor: 0x457b7d,
    skyReflectColor: 0xf4b679,
    sunDirection: sunDir,
    sunColor: 0xffe4b5,
    waveScale: 0.55,
    waveSpeed: 0.9,
    fogColor,
    fogDensity,
  });
  waterhole.mesh.position.set(0, 0.03, 0);
  scene.add(waterhole.mesh);

  registerHotspot(waterhole.mesh, {
    id: 'hotspot-savanna-waterhole',
    title: 'Naturalny Wodopój Serengeti',
    subtitle: 'Oaza życia w porze suchej · Tanzania',
    details:
      'Płytkie rozlewisko gromadzące wodę deszczową przyciąga o złotej godzinie stada bawołów, antylop kudu, gazel i drapieżników z całej równiny Serengeti.',
    worldPos: [0, 0.5, 0],
  });

  // Kontenery na asynchronicznie ładowane lokalne modele .glb / .gltf
  const naturePropsGroup = new THREE.Group();
  const animalsGroup = new THREE.Group();
  scene.add(naturePropsGroup, animalsGroup);

  const mixers: THREE.AnimationMixer[] = [];
  const walkingHorses: { wrapper: THREE.Group; baseX: number; baseZ: number; phase: number; radius: number }[] = [];

  onCleanup(() => {
    for (const m of mixers) {
      m.stopAllAction();
      m.uncacheRoot(m.getRoot());
    }
    mixers.length = 0;
  });

  const startClip = (
    mixer: THREE.AnimationMixer,
    clips: THREE.AnimationClip[],
    preferredNames: string[],
    timeScale = 1.0,
    phaseOffset = 0
  ) => {
    let chosen: THREE.AnimationClip | undefined;
    for (const name of preferredNames) {
      chosen = clips.find((c) => c.name.toLowerCase() === name.toLowerCase());
      if (chosen) break;
    }
    if (!chosen) chosen = clips[0];
    if (!chosen) return;
    const action = mixer.clipAction(chosen);
    action.setEffectiveTimeScale(timeScale);
    action.play();
    action.time = phaseOffset % Math.max(0.1, chosen.duration);
  };

  // Korytarz kamery: absolutny zakaz stawiania wysokich drzew przed obiektywem (Wodopój + Safari 4x4)
  const isInsideCameraViewCorridor = (x: number, z: number): boolean => {
    // Domyślna kamera Wodopój stoi przy (-10..+26, z=24..42), Safari 4x4 przy (18..28, z=18..32)
    if (z > 8 && x > -24 && x < 34) return true;
    // Bezpośredni pas przy samym wodopoju dla zwierząt
    if (Math.hypot(x, z) < 22) return true;
    return false;
  };

  // A) SKAŁY KOPJE I KAMIENIE BRZEGOWE Z /models/nature/Rocks.glb
  loadLocalGltf('/models/nature/Rocks.glb')
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const rocks = extractNormalizedVariants(gltf.scene);
      if (rocks.length === 0) return;

      // Granitowy ostaniec kopje w tle po lewej (x=-22, z=-14)
      const kopjeSpecs: [number, number, number, number, number][] = [
        [-22.5, -14.5, 5.2, 0.4, 0],
        [-26.2, -16.2, 3.8, 1.7, 1],
        [-19.2, -16.8, 3.2, 2.6, 2],
        [-24.4, -11.4, 2.4, 0.9, 3],
        [-16.2, -11.2, 1.9, 1.2, 4],
      ];
      for (const [rx, rz, h, rotY, vi] of kopjeSpecs) {
        const inst = createNormalizedStaticInstance(rocks[vi % rocks.length], h, 'height', -0.15);
        inst.position.set(rx, 0, rz);
        inst.rotation.y = rotY;
        naturePropsGroup.add(inst);
      }

      // Kamienie brzegowe wokół naturalnego wodopoju
      const shoreRocks: [number, number, number, number][] = [
        [-12.2, 1.8, 1.15, 0.5],
        [-11.0, -5.2, 1.35, 1.8],
        [-8.2, -10.8, 1.05, 2.3],
        [4.5, -11.8, 1.1, 0.9],
        [11.4, -5.4, 1.3, 1.4],
        [11.8, 8.6, 1.05, 2.8],
        [-4.2, 12.2, 0.85, 0.3],
        [6.8, 11.4, 0.9, 1.9],
      ];
      shoreRocks.forEach(([rx, rz, h, rotY], idx) => {
        const inst = createNormalizedStaticInstance(rocks[idx % rocks.length], h, 'height', -0.12);
        inst.position.set(rx, 0, rz);
        inst.rotation.y = rotY;
        naturePropsGroup.add(inst);
      });
    })
    .catch((err) => console.warn('[Savanna] Rocks.glb load warning:', err));

  // B) SUCHA ROŚLINNOŚĆ SAWANNY (WYŁĄCZNIE suche drzewa sawannowe, palmy przy oazie i kępy traw — BEZ zielonych europejskich lip!)
  loadLocalGltf('/models/nature/Dead Trees.glb')
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const deadTrees = extractNormalizedVariants(gltf.scene);
      if (deadTrees.length === 0) return;

      const deadPlacements: [number, number, number, number][] = [
        [-29, -8, 9.2, 0.5],
        [-36, -24, 10.6, 1.4],
        [-14, -34, 9.8, 2.1],
        [24, -18, 9.6, 1.8],
        [-6, -28, 8.8, 2.4],
        [36, 6, 9.2, 0.9],
        [-44, -20, 10.4, 1.2],
        [34, -28, 10.0, 0.3],
      ];
      deadPlacements.forEach(([tx, tz, h, rotY], idx) => {
        if (isInsideCameraViewCorridor(tx, tz)) return;
        const inst = createNormalizedStaticInstance(deadTrees[idx % deadTrees.length], h, 'height', -0.06);
        inst.position.set(tx, 0, tz);
        inst.rotation.y = rotY;
        naturePropsGroup.add(inst);
      });
    })
    .catch((err) => console.warn('[Savanna] Dead Trees.glb load warning:', err));

  loadLocalGltf('/models/nature/Dead Trees-F5I0Q7TwO5.glb')
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const deadExtra = extractNormalizedVariants(gltf.scene);
      if (deadExtra.length === 0) return;

      const extraPlacements: [number, number, number, number][] = [
        [10, -38, 10.4, 0.7],
        [-26, -42, 11.2, 2.3],
        [44, -8, 9.8, 1.5],
        [-42, 4, 9.4, 2.9],
        [26, -44, 10.8, 1.1],
      ];
      extraPlacements.forEach(([tx, tz, h, rotY], idx) => {
        if (isInsideCameraViewCorridor(tx, tz)) return;
        const inst = createNormalizedStaticInstance(deadExtra[idx % deadExtra.length], h, 'height', -0.06);
        inst.position.set(tx, 0, tz);
        inst.rotation.y = rotY;
        naturePropsGroup.add(inst);
      });
    })
    .catch((err) => console.warn('[Savanna] Dead Trees extra load warning:', err));

  loadLocalGltf('/models/nature/Palm Trees.glb')
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const palms = extractNormalizedVariants(gltf.scene, true);
      if (palms.length === 0) return;

      // Oszczędna kępa palm oazowych wyłącznie tuż przy wodopoju (poza osią kamery)
      const palmPlacements: [number, number, number, number][] = [
        [17.5, -14.5, 9.8, 0.3],
        [20.2, -12.0, 8.6, 1.7],
        [15.6, -17.2, 9.2, 2.6],
      ];
      palmPlacements.forEach(([px, pz, h, rotY], idx) => {
        const inst = createNormalizedStaticInstance(palms[idx % palms.length], h, 'height', -0.08);
        inst.position.set(px, 0, pz);
        inst.rotation.y = rotY;
        naturePropsGroup.add(inst);
      });
    })
    .catch((err) => console.warn('[Savanna] Palm Trees.glb load warning:', err));

  // C) GĘSTE KĘPY SUCHEJ TRAWY SAWANNOWEJ Z /models/nature/Grass.glb (bez soczystych europejskich krzewów!)
  loadLocalGltf('/models/nature/Grass.glb')
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const grasses = extractNormalizedVariants(gltf.scene, true);
      if (grasses.length === 0) return;

      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2 + (i % 3) * 0.08;
        const r = i < 24 ? 12.2 + (i % 4) * 1.5 : 20 + (i % 6) * 4.5;
        const gx = Math.cos(a) * r;
        const gz = Math.sin(a) * r;
        const h = 0.72 + (i % 4) * 0.24;
        const inst = createNormalizedStaticInstance(grasses[i % grasses.length], h, 'height', -0.03);
        inst.position.set(gx, 0, gz);
        inst.rotation.y = a * 1.7;
        naturePropsGroup.add(inst);
      }
    })
    .catch((err) => console.warn('[Savanna] Grass.glb load warning:', err));

  // D) FAUNA DOBRANA DO SAWANNY SERENGETI (Bawoły Afrykańskie, Stado Impali/Gazel, Płowe Koniowate — bez europejskich jeleni, lisów, wilków i białych koni!)
  // 1. Stado Bawołów Afrykańskich (Bull.gltf × 3 przez SkeletonUtils.clone)
  loadLocalGltf('/models/nature/glTF/Bull.gltf')
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const buffaloInfo: ExplorerHotspotInfo = {
        id: 'animal-buffalo',
        title: 'Bawół Afrykański (Syncerus caffer)',
        subtitle: 'Masa do 900 kg · Członek „Wielkiej Piątki” Afryki',
        details:
          'Potężny roślinożerca żyjący w dużych stadach strzegących się wzajemnie przed drapieżnikami. Jego masywne, zrośnięte u nasady rogi tworzą tarczę czołową chroniącą stado przy wodopoju.',
        worldPos: [12.8, 1.6, 3.8],
      };

      const herd = [
        { x: 12.8, z: 3.8, rotY: -2.05, h: 2.3, anim: ['Eating', 'Idle'], phase: 0.2 },
        { x: 16.5, z: -1.4, rotY: -1.65, h: 2.15, anim: ['Idle_2', 'Idle'], phase: 1.4 },
        { x: 14.4, z: 8.6, rotY: -2.45, h: 2.0, anim: ['Idle', 'Eating'], phase: 2.5 },
      ];
      herd.forEach((spec, idx) => {
        const { wrapper, model } = createNormalizedSkinnedInstance(gltf.scene, spec.h, idx > 0, 0);
        wrapper.position.set(spec.x, 0, spec.z);
        wrapper.rotation.y = spec.rotY;
        animalsGroup.add(wrapper);

        const mixer = new THREE.AnimationMixer(model);
        startClip(mixer, gltf.animations, spec.anim, 0.85, spec.phase);
        mixers.push(mixer);
        registerHotspot(wrapper, buffaloInfo);
      });
    })
    .catch((err) => console.warn('[Savanna] Bull.gltf load warning:', err));

  // 2. Stado Impali / Gazel Sawanny (Deer.gltf × 5 bez łopatowego poroża jelenia!)
  loadLocalGltf('/models/nature/glTF/Deer.gltf')
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const gazelleInfo: ExplorerHotspotInfo = {
        id: 'animal-gazelle',
        title: 'Impala / Gazela Sawanny (Aepyceros melampus)',
        subtitle: 'Prędkość biegu do 80 km/h · Stado przy wodopoju',
        details:
          'Zwinne, piaskowo-rude antylopy afrykańskiej sawanny. W obliczu zagrożenia wykonują synchroniczne skoki na odległość do 10 metrów, dezorientując ścigające je drapieżniki.',
        worldPos: [-10.5, 1.4, 3.5],
      };

      const herdSpecs: { x: number; z: number; rotY: number; h: number; anim: string[]; phase: number }[] = [
        { x: -11.4, z: 4.8, rotY: 1.15, h: 1.68, anim: ['Idle_2', 'Idle'], phase: 0.4 },
        { x: -13.6, z: -1.8, rotY: 1.42, h: 1.56, anim: ['Eating', 'Idle'], phase: 1.1 },
        { x: -5.2, z: -13.2, rotY: 0.45, h: 1.62, anim: ['Eating', 'Idle'], phase: 0.1 },
        { x: 1.6, z: -14.2, rotY: -0.25, h: 1.54, anim: ['Idle', 'Idle_Headlow'], phase: 1.7 },
        { x: 7.4, z: -11.6, rotY: -0.85, h: 1.48, anim: ['Idle_2', 'Eating'], phase: 2.3 },
      ];

      herdSpecs.forEach((spec, idx) => {
        const { wrapper, model } = createNormalizedSkinnedInstance(gltf.scene, spec.h, idx > 0, 0);
        wrapper.position.set(spec.x, 0, spec.z);
        wrapper.rotation.y = spec.rotY;
        animalsGroup.add(wrapper);

        const mixer = new THREE.AnimationMixer(model);
        startClip(mixer, gltf.animations, spec.anim, 0.9, spec.phase);
        mixers.push(mixer);
        registerHotspot(wrapper, gazelleInfo);
      });
    })
    .catch((err) => console.warn('[Savanna] Deer.gltf load warning:', err));

  // 3. Stado Koniowatych Stepowych (wyłącznie naturalnie brązowe Horse.gltf × 2, bez białego konia!)
  const equusInfo: ExplorerHotspotInfo = {
    id: 'animal-equus',
    title: 'Wędrowne Koniowate Stepowe (Equus)',
    subtitle: 'Wielka Migracja · Wytrzymałość do 50 km dziennie',
    details:
      'Koniowate otwartych równin przemieszczają się w zorganizowanych, rodzinnych grupach w poszukiwaniu świeżych pastwisk i wodopojów podczas pory suchej.',
    worldPos: [-1.0, 1.7, -21.0],
  };

  loadLocalGltf('/models/nature/glTF/Horse.gltf')
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const runners = [
        { x: -4.2, z: -20.5, phase: 0.0, radius: 5.5, h: 1.96 },
        { x: 3.4, z: -22.4, phase: 1.8, radius: 5.0, h: 1.88 },
      ];
      runners.forEach((cfg, idx) => {
        const { wrapper, model } = createNormalizedSkinnedInstance(gltf.scene, cfg.h, idx > 0, 0);
        wrapper.position.set(cfg.x, 0, cfg.z);
        animalsGroup.add(wrapper);

        const mixer = new THREE.AnimationMixer(model);
        startClip(mixer, gltf.animations, ['Walk', 'Idle'], 0.65, cfg.phase);
        mixers.push(mixer);

        walkingHorses.push({
          wrapper,
          baseX: cfg.x,
          baseZ: cfg.z,
          phase: cfg.phase,
          radius: cfg.radius,
        });
        registerHotspot(wrapper, equusInfo);
      });
    })
    .catch((err) => console.warn('[Savanna] Horse.gltf load warning:', err));

  setLiveHud({
    phaseLabel: 'Złota godzina na sawannie Serengeti',
    metric1Label: 'Stada przy wodopoju',
    metric1Val: 'Bawoły · Gazele/Impale · Equus',
    metric2Label: 'Temperatura',
    metric2Val: '31°C',
    metric3Label: 'Ekosystem',
    metric3Val: 'Tanzania · UNESCO',
  });

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();

  return (dt, elapsed) => {
    waterhole.uniforms.uTime.value = elapsed;
    skyDome.uniforms.uTime.value = elapsed;

    // Aktualizacja wszystkich AnimationMixerów bez jakichkolwiek alokacji
    for (let i = 0; i < mixers.length; i++) {
      mixers[i].update(dt);
    }

    // Spokojny, naturalny spacer koniowatych po łagodnym łuku w tle za wodopojem
    for (let i = 0; i < walkingHorses.length; i++) {
      const h = walkingHorses[i];
      const ang = elapsed * 0.16 + h.phase;
      const nx = h.baseX + Math.sin(ang) * h.radius;
      const nz = h.baseZ + Math.cos(ang) * (h.radius * 0.35);
      const vx = Math.cos(ang) * h.radius;
      const vz = -Math.sin(ang) * (h.radius * 0.35);
      h.wrapper.position.set(nx, 0, nz);
      h.wrapper.rotation.y = Math.atan2(vx, vz);
    }

    const camMode = getCamPreset();
    const orb = getOrbit();
    if (camMode === 'safari') {
      // Niskie filmowe ujęcie z maski samochodu Safari 4x4 — czysty widok na bawoła, wodopój i kudu
      camPos.set(
        18.5 + orb.yaw * 10,
        Math.max(2.1, 3.1 + orb.pitch * 4.5),
        22.5 + orb.distOffset * 0.25
      );
      camTarget.set(-2.5, 1.6, -2.0);
    } else if (camMode === 'balloon') {
      // Panoramiczny lot balonem nad wodopojem i stadami
      const a = 0.28 + orb.yaw;
      const d = Math.max(36, 52 + orb.distOffset * 0.45);
      camPos.set(Math.sin(a) * d, Math.max(16, 28 + orb.pitch * 14), Math.cos(a) * d);
      camTarget.set(-2, 1.5, -4);
    } else {
      // Domyślny kadr "Wodopój" — czyste kinowe ujęcie bez żadnych drzew na osi kadru
      const a = 0.22 + orb.yaw * 0.75;
      const d = Math.max(20, 29 + orb.distOffset * 0.35);
      camPos.set(Math.sin(a) * d, Math.max(3.2, 7.6 + orb.pitch * 8), Math.cos(a) * d);
      camTarget.set(-1.5, 1.7, -3.5);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  };
}

/**
 * 3B. PORT MORSKI (100% lokalne modele .glb z public/models/port/Models/GLB format/ + SkyDome + Woda GLSL)
 */
export function buildSeaportScene(
  ctx: SceneBuilderContext,
  sp: WorldSeaportItem
): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed } = ctx;

  const fogColor = 0xb8d6ee;
  const fogDensity = 0.00185;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  // Słoneczne, realistyczne oświetlenie portowe (późne popołudnie nad zatoką)
  const sunDir = new THREE.Vector3(-0.52, 0.38, -0.76).normalize();
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x26415c, 1.38));
  const seaSun = new THREE.DirectionalLight(0xfff5e4, 2.25);
  seaSun.position.copy(sunDir).multiplyScalar(240);
  scene.add(seaSun);
  const skyFill = new THREE.DirectionalLight(0x93c5fd, 0.78);
  skyFill.position.set(120, 80, 110);
  scene.add(skyFill);

  // SkyDome dopasowany do pogodnego dnia nad zatoką morską
  const skyDome = createSkyDome({
    zenithColor: 0x1c5199,
    midSkyColor: 0x6ba6db,
    horizonColor: 0xd8eaf8,
    groundColor: 0x163f61,
    sunDirection: sunDir,
    sunColor: 0xfff2d6,
    sunIntensity: 0.9,
    horizonSharpness: 4.0,
    addHighClouds: true,
    radius: 1200,
  });
  scene.add(skyDome.mesh);

  // Okrągła, falująca tafla wody zatoki i otwartego morza (100% GPU shader)
  const waterGeo = new THREE.CircleGeometry(1500, 64);
  waterGeo.rotateX(-Math.PI / 2);
  const water = createAnimatedWaterMesh({
    geometry: waterGeo,
    deepColor: 0x0a385b,
    shallowColor: 0x16648f,
    skyReflectColor: 0xb7dbf7,
    sunDirection: sunDir,
    sunColor: 0xfff2d6,
    waveScale: 0.14,
    waveSpeed: 1.05,
    fogColor,
    fogDensity,
  });
  scene.add(water.mesh);

  // =========================================================================
  // 1. ARCHITEKTURA ZATOKI PORTOWEJ I BASENU DOKOWEGO (U-kształtny ląd + doki)
  // =========================================================================
  const QUAY_TOP_Y = 3.8;
  const QUAY_HEIGHT = QUAY_TOP_Y + 6.0; // Głębokie ściany nabrzeża schodzące pod wodę (y = -6 .. +3.8)
  const QUAY_CENTER_Y = QUAY_TOP_Y - QUAY_HEIGHT / 2;

  const concreteTex = createQuayConcreteTexture();
  const quayDeckMat = new THREE.MeshStandardMaterial({
    map: concreteTex,
    roughness: 0.86,
    metalness: 0.06,
  });
  const seawallDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.9,
    metalness: 0.08,
  });
  const copingMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.65,
    metalness: 0.15,
  });
  const safetyStripeMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.55,
    metalness: 0.05,
  });
  const armorStoneMat = new THREE.MeshStandardMaterial({
    color: 0x576370,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true,
  });

  const addQuaySection = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    labelHotspot?: ExplorerHotspotInfo
  ) => {
    const grp = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(w, QUAY_HEIGHT, d), quayDeckMat);
    deck.position.set(cx, QUAY_CENTER_Y, cz);
    grp.add(deck);

    // Ciemna linia mokrej ściany hydrotechnicznej na styku z wodą
    const waterlineBand = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.25, 1.5, d + 0.25),
      seawallDarkMat
    );
    waterlineBand.position.set(cx, 0.25, cz);
    grp.add(waterlineBand);

    scene.add(grp);
    if (labelHotspot) {
      registerHotspot(deck, labelHotspot);
    }
    return deck;
  };

  // A) Nabrzeże Główne Wschodnie (Terminal Kontenerowy: x = 24 .. 168, z = -155 .. +145)
  addQuaySection(96, -5, 144, 300, {
    id: 'hotspot-east-quay',
    title: `Nabrzeże Główne i Dok nr 1 · ${sp.name}`,
    subtitle: `${sp.berthsCount} nabrzeży · Głębokość przy kei ${sp.maxDraftMeters.toFixed(1)} m`,
    details: `${sp.annualVolume}. Główna ściana dokowa z odbojnicami, pachołami cumowniczymi i placem składowym kontenerów intermodalnych.`,
    worldPos: [30, 5, -18],
  });

  // B) Nabrzeże Czołowe Północne (zamyka zatokę od północy: x = -132 .. +168, z = -165 .. -115)
  addQuaySection(18, -140, 300, 50);

  // C) Pirs Dokowy (Finger Pier) wydzielający wyraźny Basen Dokowy nr 1 (x = -40 .. -24, z = -115 .. +36)
  // Pomiędzy x = -24 (Pirs) a x = +24 (Nabrzeże Główne) powstaje 48 m szeroki, 151 m długi DOK STATKU!
  addQuaySection(-32, -39.5, 16, 151, {
    id: 'hotspot-finger-pier',
    title: `Pirs Dokowy (Basen nr 1 / nr 2) · ${sp.name}`,
    subtitle: `Stanowisko cumownicze z osłoną falochronową`,
    details:
      'Betonowy pirs rozdzielający główny dok kontenerowców od zachodniego basenu portowego. Zapewnia spokojną wodę podczas manewrów dobijania przy asyście holowników.',
    worldPos: [-32, 5, -10],
  });

  // D) Nabrzeże Zachodnie Zatoki (zamyka zachodni brzeg basenu: x = -132 .. -106, z = -115 .. +115)
  addQuaySection(-119, 0, 26, 230);

  // Krawężniki odbojowe i żółte linie bezpieczeństwa wzdłuż wszystkich krawędzi doków
  const quayEdgeSpecs: [number, number, number, number][] = [
    // [cx, cz, w, d]
    [24.6, -5, 1.3, 300], // Krawędź wschodnia Doku 1
    [-24.6, -39.5, 1.2, 151], // Krawędź wschodnia Pirsu (lewa burta Doku 1)
    [-39.4, -39.5, 1.2, 151], // Krawędź zachodnia Pirsu (Basen 2)
    [-32, 35.4, 16, 1.2], // Czoło Pirsu
    [0, -115.6, 48, 1.3], // Czoło północne Doku 1
    [-73, -115.6, 66, 1.3], // Czoło północne Basenu 2
    [-106.6, 0, 1.3, 230], // Krawędź zachodnia Basenu 2
  ];
  for (const [ex, ez, ew, ed] of quayEdgeSpecs) {
    const coping = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.45, ed), copingMat);
    coping.position.set(ex, QUAY_TOP_Y + 0.16, ez);
    scene.add(coping);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(ew > ed ? ew : 0.45, 0.08, ed > ew ? ed : 0.45),
      safetyStripeMat
    );
    stripe.position.set(
      ex + (ew < ed ? (ex > 0 ? 1.3 : ex === -24.6 ? -1.2 : 1.2) : 0),
      QUAY_TOP_Y + 0.05,
      ez + (ed < ew ? (ez < 0 ? -1.2 : -1.2) : 0)
    );
    scene.add(stripe);
  }

  // E) Pachoły cumownicze (bollards) i gumowe odbojnice (fenders) wzdłuż Doku 1 i Pirsu — InstancedMesh (2 draw calle!)
  const fenderPositions: [number, number, number][] = []; // [x, z, rotY]
  const bollardPositions: [number, number][] = [];
  for (let z = -106; z <= 132; z += 14) {
    fenderPositions.push([23.6, z, 0]);
    bollardPositions.push([25.6, z]);
  }
  for (let z = -104; z <= 28; z += 14) {
    fenderPositions.push([-23.6, z, 0]);
    bollardPositions.push([-25.6, z]);
    fenderPositions.push([-40.4, z, 0]);
    bollardPositions.push([-38.4, z]);
  }
  for (let z = -100; z <= 96; z += 18) {
    fenderPositions.push([-105.6, z, 0]);
    bollardPositions.push([-107.6, z]);
  }

  const instDummy = new THREE.Object3D();
  const fenderInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.95, 2.2, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.78 }),
    fenderPositions.length
  );
  fenderPositions.forEach(([fx, fz, rotY], i) => {
    instDummy.position.set(fx, 1.9, fz);
    instDummy.rotation.set(0, rotY, 0);
    instDummy.scale.set(1, 1, 1);
    instDummy.updateMatrix();
    fenderInst.setMatrixAt(i, instDummy.matrix);
  });
  fenderInst.instanceMatrix.needsUpdate = true;
  scene.add(fenderInst);

  const bollardInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.42, 0.55, 0.95, 8),
    new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.45, metalness: 0.4 }),
    bollardPositions.length
  );
  bollardPositions.forEach(([bx, bz], i) => {
    instDummy.position.set(bx, QUAY_TOP_Y + 0.48, bz);
    instDummy.rotation.set(0, 0, 0);
    instDummy.scale.set(1, 1, 1);
    instDummy.updateMatrix();
    bollardInst.setMatrixAt(i, instDummy.matrix);
  });
  bollardInst.instanceMatrix.needsUpdate = true;
  scene.add(bollardInst);

  // F) Kamienne falochrony tworzące wyraźne WEJŚCIE DO ZATOKI (z czerwoną i zieloną latarnią główkową!)
  const westMole1 = new THREE.Mesh(new THREE.BoxGeometry(16, 7.2, 74), armorStoneMat);
  westMole1.position.set(-116, 1.4, 134);
  westMole1.rotation.y = 0.28;
  scene.add(westMole1);

  const westMole2 = new THREE.Mesh(new THREE.BoxGeometry(64, 6.8, 16), armorStoneMat);
  westMole2.position.set(-80, 1.2, 162);
  westMole2.rotation.y = 0.14;
  scene.add(westMole2);

  const eastMole = new THREE.Mesh(new THREE.BoxGeometry(16, 6.8, 42), armorStoneMat);
  eastMole.position.set(22, 1.2, 158);
  eastMole.rotation.y = -0.35;
  scene.add(eastMole);

  // Latarnie główkowe wejścia do portu (IALA: czerwona lewa burta wejścia, zielona prawa burta)
  const addHarborBeacon = (x: number, z: number, colorHex: number, title: string) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 3.2, 2.4, 12),
      seawallDarkMat
    );
    base.position.y = 4.6;
    g.add(base);
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.75, 9.2, 12),
      new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45 })
    );
    tower.position.y = 10.2;
    g.add(tower);
    const lantern = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 10, 8),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    lantern.position.y = 15.2;
    g.add(lantern);
    g.position.set(x, 0, z);
    scene.add(g);
    registerHotspot(tower, {
      id: `hotspot-beacon-${x > 0 ? 'stbd' : 'port'}`,
      title,
      subtitle: `Główki wejściowe · ${sp.seaOrBay}`,
      details:
        'Latarnie główkowe wyznaczają bramę wejściową do osłoniętej zatoki portowej (system IALA-A: czerwone po lewej, zielone po prawej przy wejściu z morza).',
      worldPos: [x, 12, z],
    });
  };
  addHarborBeacon(-48, 166, 0xef4444, `Czerwona Latarnia Główkowa (Lewa Burta) · ${sp.name}`);
  addHarborBeacon(15, 174, 0x22c55e, `Zielona Latarnia Główkowa (Prawa Burta) · ${sp.name}`);

  // G) Otaczający Zatokę Ląd Przybrzeżny i Wzgórza (eliminuje wrażenie „płyty na otwartym morzu”!)
  const createCoastalLandmass = (
    cx: number,
    cz: number,
    width: number,
    depth: number,
    peakHeight: number,
    seed: number
  ) => {
    const geo = new THREE.PlaneGeometry(width, depth, 24, 24);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      const nx = Math.abs(lx) / (width * 0.5);
      const ny = Math.abs(ly) / (depth * 0.5);
      const edgeMask = Math.max(0, 1 - Math.max(nx, ny));
      const smoothMask = edgeMask * edgeMask * (3 - 2 * edgeMask);
      const undulation =
        0.55 +
        0.3 * Math.sin(lx * 0.022 + seed) * Math.cos(ly * 0.02 - seed) +
        0.15 * Math.sin((lx + ly) * 0.045);
      pos.setZ(i, -1.6 + smoothMask * peakHeight * Math.max(0.2, undulation));
    }
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: 0x4b6344,
        roughness: 0.94,
        metalness: 0.02,
        flatShading: true,
      })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(cx, 0, cz);
    scene.add(mesh);
  };

  // Pasmo wzgórz za północnym brzegiem zatoki, wschodnim terminalem i zachodnim półwyspem
  createCoastalLandmass(20, -285, 620, 270, 44, 1.2);
  createCoastalLandmass(275, -15, 250, 520, 38, 2.7);
  createCoastalLandmass(-245, -25, 250, 440, 36, 4.1);

  // Pas żwirowo-piaszczystej plaży na styku lądu z wodą po bokach falochronów
  const shoreMat = new THREE.MeshStandardMaterial({ color: 0xb9a88c, roughness: 0.95 });
  const eastShore = new THREE.Mesh(new THREE.BoxGeometry(85, 4.4, 340), shoreMat);
  eastShore.position.set(192, 0.8, 0);
  scene.add(eastShore);
  const northShore = new THREE.Mesh(new THREE.BoxGeometry(420, 4.4, 60), shoreMat);
  northShore.position.set(20, 0.8, -176);
  scene.add(northShore);
  const westShore = new THREE.Mesh(new THREE.BoxGeometry(70, 4.4, 290), shoreMat);
  westShore.position.set(-158, 0.8, -12);
  scene.add(westShore);

  // =========================================================================
  // 2. LOKALNE MODELE .GLB Z /models/port/, /models/aviation/ i /models/nature/
  // =========================================================================
  const PORT_BASE = '/models/port/Models/GLB format';
  const portStaticGroup = new THREE.Group();
  const mainShipGroup = new THREE.Group();
  const tugForeGroup = new THREE.Group();
  const tugAftGroup = new THREE.Group();
  scene.add(portStaticGroup, mainShipGroup, tugForeGroup, tugAftGroup);

  const animatedBuoys: { obj: THREE.Object3D; baseY: number; phase: number }[] = [];

  // Przybrzeżne skały wzdłuż falochronów oraz sosny na wzgórzach otaczających zatokę (cached InstancedMesh!)
  const coastalNaturePlacements: NatureInstancePlacement[] = [
    // Skały na główkach falochronów i brzegu półwyspu
    { packKey: 'rocks', variantIndex: 0, x: -56, y: 1.5, z: 168, heightMeters: 6.2, rotY: 0.4 },
    { packKey: 'rocks', variantIndex: 1, x: -74, y: 1.5, z: 169, heightMeters: 5.5, rotY: 1.7 },
    { packKey: 'rocks', variantIndex: 2, x: -102, y: 1.5, z: 164, heightMeters: 6.8, rotY: 2.3 },
    { packKey: 'rocks', variantIndex: 3, x: -126, y: 1.5, z: 142, heightMeters: 7.4, rotY: 0.9 },
    { packKey: 'rocks', variantIndex: 0, x: 30, y: 1.5, z: 164, heightMeters: 5.8, rotY: 1.1 },
    { packKey: 'rocks', variantIndex: 2, x: 38, y: 1.5, z: 152, heightMeters: 6.5, rotY: 2.6 },
    { packKey: 'rocks', variantIndex: 1, x: -146, y: 2.6, z: 112, heightMeters: 8.2, rotY: 0.6 },
    { packKey: 'rocks', variantIndex: 3, x: -148, y: 2.6, z: -128, heightMeters: 8.5, rotY: 1.9 },
    // Drzewa iglaste na zboczach wzgórz wokół zatoki
    { packKey: 'pineTrees', variantIndex: 0, x: -175, y: 8.5, z: -170, heightMeters: 16, rotY: 0.2 },
    { packKey: 'pineTrees', variantIndex: 1, x: -145, y: 11, z: -205, heightMeters: 18, rotY: 1.1 },
    { packKey: 'pineTrees', variantIndex: 2, x: -95, y: 14, z: -225, heightMeters: 19, rotY: 2.0 },
    { packKey: 'pineTrees', variantIndex: 0, x: -35, y: 15, z: -230, heightMeters: 18, rotY: 0.8 },
    { packKey: 'pineTrees', variantIndex: 1, x: 32, y: 15, z: -228, heightMeters: 20, rotY: 1.5 },
    { packKey: 'pineTrees', variantIndex: 2, x: 96, y: 14, z: -220, heightMeters: 18, rotY: 2.4 },
    { packKey: 'pineTrees', variantIndex: 0, x: 165, y: 12, z: -205, heightMeters: 17, rotY: 0.5 },
    { packKey: 'pineTrees', variantIndex: 1, x: 215, y: 13, z: -115, heightMeters: 18, rotY: 1.8 },
    { packKey: 'pineTrees', variantIndex: 2, x: 222, y: 15, z: -30, heightMeters: 19, rotY: 2.9 },
    { packKey: 'pineTrees', variantIndex: 0, x: 218, y: 14, z: 68, heightMeters: 17, rotY: 0.4 },
    { packKey: 'pineTrees', variantIndex: 1, x: -190, y: 11, z: -60, heightMeters: 17, rotY: 1.3 },
    { packKey: 'pineTrees', variantIndex: 2, x: -195, y: 10, z: 42, heightMeters: 16, rotY: 2.5 },
  ];
  buildCachedNatureInstancedMeshes(coastalNaturePlacements, 32)
    .then(({ meshes }) => {
      if (isDisposed()) {
        for (const m of meshes) m.dispose();
        return;
      }
      for (const m of meshes) portStaticGroup.add(m);
    })
    .catch((err) => console.warn('[Port] coastal nature GLB load warning:', err));

  // Magazyny logistyczne i kapitanat portu na głębokiej części nabrzeża (lokalne .glb z /models/aviation/Models/GLB format/)
  [
    { file: 'low-detail-building-wide-a.glb', x: 132, z: -84, h: 15, rotY: -Math.PI / 2 },
    { file: 'low-detail-building-wide-b.glb', x: 132, z: -18, h: 15, rotY: -Math.PI / 2 },
    { file: 'low-detail-building-wide-a.glb', x: 132, z: 54, h: 15, rotY: -Math.PI / 2 },
    { file: 'building-j.glb', x: 64, z: -138, h: 19, rotY: 0 },
    { file: 'building-m.glb', x: 12, z: -138, h: 24, rotY: 0 },
    { file: 'building-i.glb', x: -48, z: -138, h: 17, rotY: 0 },
    { file: 'low-detail-building-wide-b.glb', x: -119, z: -64, h: 13, rotY: Math.PI / 2 },
  ].forEach((b) => {
    loadLocalGltf(`${AVIATION_BLDG_BASE}/${b.file}`)
      .then((gltf) => {
        if (isDisposed()) {
          disposeThreeObjectTree(gltf.scene);
          return;
        }
        polishGltfMaterials(gltf.scene);
        const inst = createNormalizedStaticInstance(gltf.scene, b.h, 'height', QUAY_TOP_Y);
        inst.position.set(b.x, 0, b.z);
        inst.rotation.y = b.rotY;
        portStaticGroup.add(inst);
      })
      .catch((err) => console.warn(`[Port] building ${b.file} load warning:`, err));
  });

  // 1. Główny kontenerowiec wpływający do ZATOKI i cumujący w DOKU NR 1: ship-cargo-a.glb
  loadLocalGltf(`${PORT_BASE}/ship-cargo-a.glb`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const inst = createNormalizedStaticInstance(gltf.scene, 66, 'lengthZ', -0.45);
      // Obrót o 180°, aby dziób statku był skierowany w głąb doku (-Z)
      inst.rotation.y = Math.PI;
      mainShipGroup.add(inst);
      registerHotspot(mainShipGroup, {
        id: 'hotspot-vessel',
        title: sp.featuredVesselName,
        subtitle: `Wpłynięcie i cumowanie w Doku nr 1 (${sp.locode})`,
        details: sp.highlights[0] || sp.fallbackSummary,
        worldPos: [13, 8, -28],
      });
    })
    .catch((err) => console.warn('[Port] ship-cargo-a.glb load warning:', err));

  // 2. Drugi kontenerowiec zacumowany w Basenie nr 2 przy zachodniej ścianie Pirsu Dokowego: ship-cargo-b.glb
  loadLocalGltf(`${PORT_BASE}/ship-cargo-b.glb`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const inst = createNormalizedStaticInstance(gltf.scene, 58, 'lengthZ', -0.45);
      inst.position.set(-50.5, 0, -44);
      portStaticGroup.add(inst);
      registerHotspot(inst, {
        id: 'hotspot-vessel-berthed',
        title: `Jednostka przeładunkowa w Basenie nr 2 · ${sp.name}`,
        subtitle: `Pirs Zachodni · Zanurzenie do ${sp.maxDraftMeters.toFixed(1)} m`,
        details: `${sp.annualVolume}. Kontenerowiec zacumowany bezpośrednio przy betonowej ścianie pirsu dokowego w trakcie rozładunku kontenerów.`,
        worldPos: [-50.5, 7, -44],
      });
    })
    .catch((err) => console.warn('[Port] ship-cargo-b.glb load warning:', err));

  // 3. Wielki liniowiec oceaniczny zacumowany przy Zachodnim Nabrzeżu Zatoki: ship-ocean-liner.glb
  loadLocalGltf(`${PORT_BASE}/ship-ocean-liner.glb`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const inst = createNormalizedStaticInstance(gltf.scene, 78, 'lengthZ', -0.55);
      inst.position.set(-94.5, 0, -26);
      inst.rotation.y = 0;
      portStaticGroup.add(inst);
      registerHotspot(inst, {
        id: 'hotspot-ocean-liner',
        title: `Liniowiec oceaniczny przy Terminal Pasażerskim · ${sp.seaOrBay}`,
        subtitle: `Port ${sp.name} (${sp.locode})`,
        details: 'Jednostka pasażersko-oceaniczna zacumowana przy zachodnim nabrzeżu zatoki, osłoniętym kamiennym falochronem.',
        worldPos: [-94.5, 10, -26],
      });
    })
    .catch((err) => console.warn('[Port] ship-ocean-liner.glb load warning:', err));

  // 4. Dwa holowniki portowe wprowadzające kontenerowiec do Doku nr 1: boat-tug-a.glb & boat-tug-b.glb
  loadLocalGltf(`${PORT_BASE}/boat-tug-a.glb`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const inst = createNormalizedStaticInstance(gltf.scene, 13.5, 'lengthZ', -0.2);
      inst.rotation.y = Math.PI;
      tugForeGroup.add(inst);
    })
    .catch((err) => console.warn('[Port] boat-tug-a.glb load warning:', err));

  loadLocalGltf(`${PORT_BASE}/boat-tug-b.glb`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const inst = createNormalizedStaticInstance(gltf.scene, 12.5, 'lengthZ', -0.2);
      inst.rotation.y = Math.PI;
      tugAftGroup.add(inst);
    })
    .catch((err) => console.warn('[Port] boat-tug-b.glb load warning:', err));

  // 5. Trzeci statek cargo (ship-cargo-c.glb) zacumowany w Basenie Zachodnim przy kei pasażersko-przeładunkowej
  // (dzięki temu cały tor wejściowy i wschodnia ściana Doku nr 1 są całkowicie odsłonięte dla wpływającego statku!)
  loadLocalGltf(`${PORT_BASE}/ship-cargo-c.glb`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const inst = createNormalizedStaticInstance(gltf.scene, 46, 'lengthZ', -0.4);
      inst.position.set(-96, 0, 48);
      portStaticGroup.add(inst);
      registerHotspot(inst, {
        id: 'hotspot-sts',
        title: `Nabrzeże Feeder Cargo · ${sp.name}`,
        subtitle: `Typ portu: ${sp.portType} · ${sp.berthsCount} nabrzeży`,
        details: `${sp.annualVolume}. Nabrzeże głębokowodne przystosowane do obsługi jednostek o zanurzeniu do ${sp.maxDraftMeters.toFixed(1)} m.`,
        worldPos: [-96, 8, 48],
      });
    })
    .catch((err) => console.warn('[Port] ship-cargo-c.glb load warning:', err));

  // Jednostki pomocnicze zacumowane przy południowym odcinku nabrzeża zachodniego + rampy Ro-Ro na kei Doku 1
  [
    { file: 'boat-house-a.glb', x: -98, z: 84, len: 12, rotY: 0, onWater: true },
    { file: 'boat-house-b.glb', x: -98, z: 98, len: 12, rotY: 0, onWater: true },
    { file: 'boat-house-c.glb', x: -98, z: 112, len: 12, rotY: 0, onWater: true },
    { file: 'ramp-wide.glb', x: 26.2, z: 118, len: 14, rotY: -Math.PI / 2, onWater: false },
    { file: 'ramp-wide.glb', x: 26.2, z: -102, len: 14, rotY: -Math.PI / 2, onWater: false },
  ].forEach((b) => {
    loadLocalGltf(`${PORT_BASE}/${b.file}`)
      .then((gltf) => {
        if (isDisposed()) {
          disposeThreeObjectTree(gltf.scene);
          return;
        }
        polishGltfMaterials(gltf.scene);
        const inst = b.onWater
          ? createNormalizedStaticInstance(gltf.scene, b.len, 'lengthZ', -0.25)
          : createNormalizedStaticInstance(gltf.scene, 4.2, 'height', QUAY_TOP_Y);
        inst.position.set(b.x, 0, b.z);
        inst.rotation.y = b.rotY;
        portStaticGroup.add(inst);
      })
      .catch((err) => console.warn(`[Port] ${b.file} load warning:`, err));
  });

  // 6. Plac kontenerowy: 3 InstancedMesh z prawdziwych cargo-container-a/b/c.glb (na nabrzeżu wschodnim + na pirsie!)
  const containerSpecs: { file: string; placements: [number, number, number, number][] }[] = [
    { file: 'cargo-container-a.glb', placements: [] },
    { file: 'cargo-container-b.glb', placements: [] },
    { file: 'cargo-container-c.glb', placements: [] },
  ];
  const CONT_H = 3.1;
  // Rzędy kontenerów na Nabrzeżu Głównym (x = 44 .. 108)
  for (let row = 0; row < 5; row++) {
    for (let bay = 0; bay < 10; bay++) {
      const tiers = 1 + ((row * 3 + bay) % 3);
      for (let tier = 0; tier < tiers; tier++) {
        const bucket = (row + bay * 2 + tier) % 3;
        const cx = 44 + row * 12.2;
        const cy = QUAY_TOP_Y + tier * (CONT_H * 0.99);
        const cz = -102 + bay * 22.5;
        const rotY = (row + bay) % 5 === 0 ? 0.03 : 0;
        containerSpecs[bucket].placements.push([cx, cy, cz, rotY]);
      }
    }
  }
  // Pojedynczy schludny rząd kontenerów wzdłuż Pirsu Dokowego (x = -32, z = -96 .. +12)
  for (let bay = 0; bay < 5; bay++) {
    const bucket = bay % 3;
    containerSpecs[bucket].placements.push([-32, QUAY_TOP_Y, -94 + bay * 24, 0]);
    if (bay % 2 === 0) {
      containerSpecs[(bucket + 1) % 3].placements.push([-32, QUAY_TOP_Y + CONT_H * 0.99, -94 + bay * 24, 0]);
    }
  }

  containerSpecs.forEach((spec) => {
    loadLocalGltf(`${PORT_BASE}/${spec.file}`)
      .then((gltf) => {
        if (isDisposed()) {
          disposeThreeObjectTree(gltf.scene);
          return;
        }
        const asset = extractInstancedMeshAsset(gltf.scene, CONT_H);
        disposeThreeObjectTree(gltf.scene);
        if (!asset || spec.placements.length === 0) return;

        const instMesh = new THREE.InstancedMesh(asset.geometry, asset.material, spec.placements.length);
        for (let i = 0; i < spec.placements.length; i++) {
          const [cx, cy, cz, rotY] = spec.placements[i];
          instDummy.position.set(cx, cy, cz);
          instDummy.rotation.set(0, rotY, 0);
          instDummy.scale.set(1, 1, 1);
          instDummy.updateMatrix();
          instMesh.setMatrixAt(i, instDummy.matrix);
        }
        instMesh.instanceMatrix.needsUpdate = true;
        portStaticGroup.add(instMesh);
      })
      .catch((err) => console.warn(`[Port] ${spec.file} load warning:`, err));
  });

  // Palety i stosy drobnicy przy pasie przeładunkowym Doku 1 i Pirsu: cargo-pile-a.glb & cargo-pile-b.glb
  [
    { file: 'cargo-pile-a.glb', x: 35, z: -64, rotY: 0.2 },
    { file: 'cargo-pile-b.glb', x: 35, z: -22, rotY: 1.4 },
    { file: 'cargo-pile-a.glb', x: 35, z: 24, rotY: 0.8 },
    { file: 'cargo-pile-b.glb', x: 35, z: 68, rotY: 2.1 },
    { file: 'cargo-pile-a.glb', x: -32, z: 22, rotY: 0.5 },
  ].forEach((p) => {
    loadLocalGltf(`${PORT_BASE}/${p.file}`)
      .then((gltf) => {
        if (isDisposed()) {
          disposeThreeObjectTree(gltf.scene);
          return;
        }
        polishGltfMaterials(gltf.scene);
        const inst = createNormalizedStaticInstance(gltf.scene, 3.4, 'height', QUAY_TOP_Y);
        inst.position.set(p.x, 0, p.z);
        inst.rotation.y = p.rotY;
        portStaticGroup.add(inst);
      })
      .catch((err) => console.warn(`[Port] ${p.file} load warning:`, err));
  });

  // 7. Boje nawigacyjne IALA wyznaczające tor podejścia od morza przez bramę falochronu do Doku 1
  const buoyHotspot: ExplorerHotspotInfo = {
    id: 'hotspot-buoys',
    title: `Tor wodny & Boje IALA · ${sp.seaOrBay}`,
    subtitle: `Głębokość podejścia ${sp.maxDraftMeters.toFixed(1)} m`,
    details:
      'Oznakowanie boczne toru podejścia prowadzi statki od otwartego morza przez główkę falochronu prosto do osłoniętego basenu dokowego nr 1.',
    worldPos: [-30, 3, 185],
  };

  Promise.all([loadLocalGltf(`${PORT_BASE}/buoy.glb`), loadLocalGltf(`${PORT_BASE}/buoy-flag.glb`)])
    .then(([buoyGltf, flagGltf]) => {
      if (isDisposed()) {
        disposeThreeObjectTree(buoyGltf.scene);
        disposeThreeObjectTree(flagGltf.scene);
        return;
      }
      polishGltfMaterials(buoyGltf.scene);
      polishGltfMaterials(flagGltf.scene);

      const buoyZList = [265, 222, 182, 134, 92];
      buoyZList.forEach((bz, b) => {
        const leftBuoy = createNormalizedStaticInstance(
          b % 2 === 0 ? flagGltf.scene : buoyGltf.scene,
          b % 2 === 0 ? 5.2 : 3.8,
          'height',
          -0.4
        );
        leftBuoy.position.set(-42, 0, bz);
        portStaticGroup.add(leftBuoy);
        animatedBuoys.push({ obj: leftBuoy, baseY: 0, phase: b * 0.9 });
        registerHotspot(leftBuoy, buoyHotspot);

        const rightBuoy = createNormalizedStaticInstance(
          b % 2 === 1 ? flagGltf.scene : buoyGltf.scene,
          b % 2 === 1 ? 5.2 : 3.8,
          'height',
          -0.4
        );
        rightBuoy.position.set(10, 0, bz);
        portStaticGroup.add(rightBuoy);
        animatedBuoys.push({ obj: rightBuoy, baseY: 0, phase: b * 0.9 + 1.4 });
        registerHotspot(rightBuoy, buoyHotspot);
      });
    })
    .catch((err) => console.warn('[Port] buoy.glb load warning:', err));

  // 8. Pracownicy portowi 3D (lokalny character-worker.glb z animacją walk/idle — ścisły limit 8 postaci na nabrzeżu!)
  const dockWorkersGroup = new THREE.Group();
  scene.add(dockWorkersGroup);
  const dockWorkerMixers: THREE.AnimationMixer[] = [];
  const dockWorkerCleanups: (() => void)[] = [];
  const patrollingWorkers: {
    wrapper: THREE.Group;
    x: number;
    z0: number;
    z1: number;
    speed: number;
    phase: number;
  }[] = [];

  const workerSpecs: { x: number; z0: number; z1: number; speed: number; phase: number; clip: 'walk' | 'idle'; rotY?: number }[] = [
    { x: 27.2, z0: -56, z1: -16, speed: 0.22, phase: 0.0, clip: 'walk' },
    { x: 27.6, z0: -8, z1: 32, speed: 0.2, phase: 1.5, clip: 'walk' },
    { x: 31.8, z0: -42, z1: 12, speed: 0.18, phase: 2.9, clip: 'walk' },
    { x: 26.8, z0: -26, z1: -26, speed: 0, phase: 0.6, clip: 'idle', rotY: -Math.PI / 2 },
    { x: 26.8, z0: -32, z1: -32, speed: 0, phase: 1.8, clip: 'idle', rotY: -Math.PI / 2 + 0.2 },
    { x: -26.4, z0: -60, z1: -22, speed: 0.19, phase: 3.4, clip: 'walk' },
    { x: -26.2, z0: -12, z1: 14, speed: 0.21, phase: 4.5, clip: 'walk' },
    { x: 38.0, z0: 44, z1: 44, speed: 0, phase: 2.2, clip: 'idle', rotY: -1.1 },
  ];

  workerSpecs.forEach((ws, idx) => {
    spawnAnimatedCharacterInstance('worker', {
      heightMeters: 1.78 + (idx % 2) * 0.04,
      clipPreference: ws.clip,
      timeScale: ws.clip === 'walk' ? 0.95 : 0.75,
      phaseOffset: ws.phase,
    })
      .then((spawn) => {
        if (isDisposed()) {
          spawn.disposeAnimation();
          return;
        }
        spawn.wrapper.position.set(ws.x, QUAY_TOP_Y, ws.z0);
        if (ws.rotY !== undefined) {
          spawn.wrapper.rotation.y = ws.rotY;
        }
        dockWorkersGroup.add(spawn.wrapper);
        dockWorkerMixers.push(spawn.mixer);
        dockWorkerCleanups.push(spawn.disposeAnimation);
        if (ws.speed > 0) {
          patrollingWorkers.push({
            wrapper: spawn.wrapper,
            x: ws.x,
            z0: ws.z0,
            z1: ws.z1,
            speed: ws.speed,
            phase: ws.phase,
          });
        }
      })
      .catch((err) => console.warn('[Port] character-worker.glb load warning:', err));
  });

  ctx.onCleanup(() => {
    for (const fn of dockWorkerCleanups) fn();
    dockWorkerCleanups.length = 0;
  });

  setLiveHud({
    phaseLabel: 'Wejście przez falochron do zatoki',
    metric1Label: 'Prędkość wejścia',
    metric1Val: '9.8 kn',
    metric2Label: 'Maks. zanurzenie',
    metric2Val: `${sp.maxDraftMeters.toFixed(1)} m`,
    metric3Label: 'Stanowisko',
    metric3Val: 'DOK 01',
  });

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const cycleSec = 28.0;
  let simTime = 0;
  let hudAccum = 0;

  return (dt, elapsed) => {
    water.uniforms.uTime.value = elapsed;
    skyDome.uniforms.uTime.value = elapsed;

    for (let i = 0; i < dockWorkerMixers.length; i++) {
      dockWorkerMixers[i].update(dt);
    }
    for (let i = 0; i < patrollingWorkers.length; i++) {
      const w = patrollingWorkers[i];
      const ang = elapsed * w.speed + w.phase;
      const t = 0.5 + 0.5 * Math.sin(ang);
      const dir = Math.cos(ang) >= 0 ? 1 : -1;
      w.wrapper.position.set(w.x, QUAY_TOP_Y, w.z0 + (w.z1 - w.z0) * t);
      w.wrapper.rotation.y = (w.z1 - w.z0) * dir >= 0 ? 0 : Math.PI;
    }

    simTime = (simTime + dt) % cycleSec;
    const u = simTime / cycleSec;

    let shipX = -10;
    let shipZ = 190;
    let shipYaw = 0;
    let speedKnots = 9.8;
    let phaseLabel = 'Wejście do zatoki portowej';

    if (u < 0.42) {
      // Faza 1: Przejście przez bramę falochronów (z = 190 -> 48) i wyrównanie na oś Doku nr 1
      const t = u / 0.42;
      const smooth = t * t * (3 - 2 * t);
      shipZ = 190 - t * 142;
      shipX = -10 + smooth * 8; // -10 -> -2 (środek wejścia do Doku nr 1)
      shipYaw = (1 - smooth) * 0.06;
      speedKnots = 9.8 - t * 4.6;
      phaseLabel = 'Wejście do zatoki portowej';
    } else if (u < 0.84) {
      // Faza 2: Wpłynięcie w głąb Basenu Dokowego nr 1 (z = 48 -> -28) i precyzyjne dobicie do kei (x = -2 -> +13.0)
      const t = (u - 0.42) / 0.42;
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      const berthEase = t * t * (3 - 2 * t);
      shipZ = 48 - easeOut * 76;
      shipX = -2 + berthEase * 15.0; // -2 -> +13.0 (równolegle tuż przy odbojnicach kei x = +24!)
      shipYaw = Math.sin(t * Math.PI) * 0.075;
      speedKnots = Math.max(0.4, 5.2 * (1 - t));
      phaseLabel = t < 0.55 ? 'Wpływanie w Basen Dokowy nr 1' : 'Dobijanie burtą do nabrzeża (Dok 01)';
    } else {
      // Faza 3: Zacumowany w Doku nr 1 przy betonowej kei (czas na podziwianie zacumowanego statku)
      shipZ = -28;
      shipX = 13.0;
      shipYaw = 0;
      speedKnots = 0.0;
      phaseLabel = 'Zacumowany w Doku nr 1 (rozładunek)';
    }

    // Płynny ruch głównego kontenerowca + subtelniejsze kołysanie wewnątrz osłoniętego doku
    const waveDamping = shipZ < 40 ? 0.45 : 1.0;
    mainShipGroup.position.set(shipX, Math.sin(elapsed * 1.35) * 0.2 * waveDamping, shipZ);
    mainShipGroup.rotation.set(
      Math.cos(elapsed * 0.9) * 0.007 * waveDamping,
      shipYaw,
      Math.sin(elapsed * 1.1) * 0.013 * waveDamping
    );

    // Asysta dwóch holowników portowych dopychających burtę w Doku nr 1 (zawsze z bezpiecznym odstępem od Pirsu x=-24)
    const tugOffset = 11.2;
    tugForeGroup.position.set(
      Math.max(-17.5, shipX - tugOffset),
      Math.sin(elapsed * 1.8 + 0.5) * 0.2 * waveDamping,
      shipZ - 23
    );
    tugForeGroup.rotation.set(0, u > 0.42 && u < 0.84 ? 0.35 : 0.16, Math.sin(elapsed * 1.5) * 0.025);

    tugAftGroup.position.set(
      Math.max(-17.5, shipX - tugOffset),
      Math.sin(elapsed * 1.7 + 1.4) * 0.2 * waveDamping,
      shipZ + 23
    );
    tugAftGroup.rotation.set(0, u > 0.42 && u < 0.84 ? -0.32 : -0.14, Math.sin(elapsed * 1.6 + 1.0) * 0.025);

    // Miękkie kołysanie boi IALA na torze wodnym
    for (let i = 0; i < animatedBuoys.length; i++) {
      const b = animatedBuoys[i];
      b.obj.position.y = b.baseY + Math.sin(elapsed * 1.9 + b.phase) * 0.22;
      b.obj.rotation.z = Math.sin(elapsed * 1.4 + b.phase) * 0.08;
    }

    // 4 presety kamery pokazujące wyraźnie ZATOKĘ i BASEN DOKOWY STATKU (zero noclipu i zasłaniania!)
    const camMode = getCamPreset();
    const orb = getOrbit();
    if (camMode === 'dock') {
      // Bliski kadr z czoła Pirsu Dokowego prosto na wpływający i cumujący statek przy kei
      camPos.set(
        -24 + orb.yaw * 18,
        Math.max(9, 16 + orb.pitch * 12),
        34 + orb.distOffset * 0.45
      );
      camTarget.set(shipX + 5, 5.5, Math.min(26, shipZ - 6));
    } else if (camMode === 'approach') {
      // Widok od strony falochronów i latarni główkowych do wnętrza zatoki i doku
      camPos.set(
        -48 + orb.yaw * 30,
        Math.max(12, 24 + orb.pitch * 16),
        208 + orb.distOffset * 0.6
      );
      camTarget.set(-4, 5.5, Math.min(65, shipZ - 20));
    } else if (camMode === 'aerial') {
      // Panorama całej U-kształtnej zatoki, wzgórz przybrzeżnych, falochronów i obu basenów dokowych
      camPos.set(
        -78 + orb.yaw * 60,
        Math.max(42, 88 + orb.pitch * 30),
        162 + orb.distOffset * 0.75
      );
      camTarget.set(-6, 4, -22);
    } else {
      // Domyślny kadr "Zatoka i Dok Statku": idealny widok na basen dokowy, pirs po lewej, terminal po prawej i ląd w tle
      camPos.set(
        -16 + orb.yaw * 36,
        Math.max(15, 36 + orb.pitch * 20),
        104 + orb.distOffset * 0.6
      );
      camTarget.set(4, 5.0, Math.max(-34, Math.min(24, shipZ * 0.25 - 12)));
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    hudAccum += dt;
    if (hudAccum > 0.16) {
      hudAccum = 0;
      setLiveHud({
        phaseLabel,
        metric1Label: 'Prędkość wejścia',
        metric1Val: `${speedKnots.toFixed(1)} kn`,
        metric2Label: 'Maks. zanurzenie',
        metric2Val: `${sp.maxDraftMeters.toFixed(1)} m`,
        metric3Label: 'Stanowisko',
        metric3Val: 'DOK 01',
      });
    }
  };
}

interface AirportBulbSpec {
  x: number;
  y: number;
  z: number;
  r: number;
  g: number;
  b: number;
  scale: number;
  strobeIdx: number; // -1 = stałe; 0..9 = biegający stroboskop ALS
}

function createRunwayAsphaltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1d2432';
  ctx.fillRect(0, 0, 512, 1024);

  // Delikatna tekstura nawierzchni asfaltowej i ślady opon w strefie przyziemienia
  for (let i = 0; i < 650; i++) {
    const px = Math.abs((Math.sin(i * 19.13) * 43758.5) % 1) * 512;
    const py = Math.abs((Math.sin(i * 47.71) * 19341.3) % 1) * 1024;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(px, py, 6, 18);
  }
  const skidGrad = ctx.createRadialGradient(256, 720, 12, 256, 720, 110);
  skidGrad.addColorStop(0, 'rgba(6, 8, 14, 0.55)');
  skidGrad.addColorStop(1, 'rgba(6, 8, 14, 0)');
  ctx.fillStyle = skidGrad;
  ctx.fillRect(140, 560, 232, 320);

  // Białe krawędzie pasa startowego
  ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.fillRect(22, 0, 10, 1024);
  ctx.fillRect(480, 0, 10, 1024);

  // Przerywana linia osiowa
  for (let y = 76; y < 948; y += 64) {
    ctx.fillRect(250, y, 12, 34);
  }

  // Zebra progowa na obu końcach
  for (let s = 0; s < 6; s++) {
    const sx = 54 + s * 68;
    ctx.fillRect(sx, 16, 26, 48);
    ctx.fillRect(sx, 960, 26, 48);
  }

  // Prostokąty strefy przyziemienia (Aiming Point)
  ctx.fillRect(92, 740, 44, 96);
  ctx.fillRect(376, 740, 44, 96);
  ctx.fillRect(92, 188, 44, 96);
  ctx.fillRect(376, 188, 44, 96);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createAirfieldGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Wyraźna, słoneczna murawa lotniskowa z pasami koszenia i zróżnicowaniem barwy lądu
  ctx.fillStyle = '#476838';
  ctx.fillRect(0, 0, 512, 512);

  // Pasy koszenia trawy wzdłuż pasa startowego (natychmiastowy punkt odniesienia dla prędkości i wysokości!)
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? 'rgba(134, 178, 92, 0.14)' : 'rgba(28, 52, 24, 0.12)';
    ctx.fillRect(x, 0, 16, 512);
  }

  // Naturalne łaty łąk, ścieżek serwisowych i ziemi
  for (let i = 0; i < 420; i++) {
    const px = Math.abs((Math.sin(i * 19.37) * 43758.5) % 1) * 512;
    const py = Math.abs((Math.sin(i * 73.19) * 19341.3) % 1) * 512;
    const r = 10 + (i % 6) * 9;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    const col =
      i % 3 === 0
        ? 'rgba(116, 148, 72, 0.24)'
        : i % 3 === 1
          ? 'rgba(64, 92, 46, 0.24)'
          : 'rgba(128, 112, 74, 0.18)';
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(71, 104, 56, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * 3C. LOTNISKO I LĄDOWANIE SAMOLOTU (100% lokalne modele .glb + wyraźny ląd, wzgórza, pas, ALS i cień samolotu)
 */
export function buildAirportLandingScene(
  ctx: SceneBuilderContext,
  ap: WorldAirportItem
): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed } = ctx;
  const rw = ap.runways[0];

  // Wyraźne, słoneczne popołudnie z lekką mgłą dystansową (ląd i wzgórza są w 100% czytelne aż po horyzont!)
  const fogColor = 0xb8cfe6;
  const fogDensity = 0.00088;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  const sunDir = new THREE.Vector3(-0.62, 0.32, -0.71).normalize();
  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x3b4d32, 1.38));
  const duskSun = new THREE.DirectionalLight(0xfff1d6, 2.25);
  duskSun.position.copy(sunDir).multiplyScalar(240);
  scene.add(duskSun);
  const apronFill = new THREE.DirectionalLight(0x93c5fd, 0.72);
  apronFill.position.set(110, 85, 95);
  scene.add(apronFill);

  // Pełny SkyDome z wyraźnym, jasnym horyzontem (radius 1300 > promień widocznego terenu)
  const skyDome = createSkyDome({
    zenithColor: 0x164488,
    midSkyColor: 0x5c96cf,
    horizonColor: 0xe6d5c3,
    groundColor: 0x3f5a34,
    sunDirection: sunDir,
    sunColor: 0xfff0cc,
    sunIntensity: 0.92,
    horizonSharpness: 4.4,
    addHighClouds: true,
    radius: 1350,
  });
  scene.add(skyDome.mesh);

  // 1. REALISTYCZNY LĄD Z RZEŹBĄ TERENU (płaska płyta lotniska na y = 0 + otaczające wzgórza i doliny!)
  const terrainSize = 2100;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  const tColors = new Float32Array(tPos.count * 3);
  const cFlat = new THREE.Color(0xffffff); // Mnoży się z teksturą murawy lotniskowej
  const cMeadow = new THREE.Color(0xc5d6a6);
  const cSlope = new THREE.Color(0x88a372);
  const cRidge = new THREE.Color(0xb6b9a8);
  const tmpCol = new THREE.Color();

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);

    // Płaski obszar lotniska (|x| < 175, |z| < 365) na dokładnie y = 0 + otwarty korytarz podejścia na południe (+Z)
    const dxFlat = Math.max(0, Math.abs(x) - 165);
    const dzFlat = z > 0 ? Math.max(0, z - 360) : Math.max(0, -z - 250);
    const distOutside = Math.hypot(dxFlat, dzFlat);

    // Korytarz podejścia (|x| < 85 dla z > 0) pozostaje niski, aby nic nigdy nie przecinało ścieżki ILS!
    const approachClearance =
      z > 80 ? Math.min(1, Math.max(0, (Math.abs(x) - 70) / 110)) : 1.0;

    let h = 0;
    if (distOutside > 0) {
      const ramp = Math.min(1, distOutside / 220);
      const smoothRamp = ramp * ramp * (3 - 2 * ramp);
      const hills =
        28 +
        Math.sin(x * 0.009 + 0.6) * Math.cos(z * 0.008 - 0.3) * 26 +
        Math.sin((x + z) * 0.015) * 12 +
        Math.cos(x * 0.022 - z * 0.019) * 7;
      h = Math.max(0, hills) * smoothRamp * approachClearance;
    }

    tPos.setY(i, h);

    if (h < 1.0) {
      tmpCol.copy(cFlat);
    } else if (h < 18) {
      tmpCol.copy(cFlat).lerp(cMeadow, (h - 1.0) / 17);
    } else if (h < 42) {
      tmpCol.copy(cMeadow).lerp(cSlope, (h - 18) / 24);
    } else {
      tmpCol.copy(cSlope).lerp(cRidge, Math.min(1, (h - 42) / 26));
    }
    tColors[i * 3] = tmpCol.r;
    tColors[i * 3 + 1] = tmpCol.g;
    tColors[i * 3 + 2] = tmpCol.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(tColors, 3));
  terrainGeo.computeVertexNormals();

  const airfieldTex = createAirfieldGroundTexture();
  const ground = new THREE.Mesh(
    terrainGeo,
    new THREE.MeshStandardMaterial({
      map: airfieldTex,
      vertexColors: true,
      roughness: 0.94,
      metalness: 0.02,
    })
  );
  scene.add(ground);

  // Betonowe pobocza pasa startowego + strefy bezpieczeństwa (blast pads), aby pas był mocno osadzony w lądzie
  const runwayWidth = 26;
  const runwayLength = 360;
  const shoulderMat = new THREE.MeshStandardMaterial({ color: 0x3a4454, roughness: 0.9 });
  const runwayShoulders = new THREE.Mesh(
    new THREE.PlaneGeometry(runwayWidth + 11, runwayLength + 34),
    shoulderMat
  );
  runwayShoulders.rotation.x = -Math.PI / 2;
  runwayShoulders.position.set(0, 0.06, 0);
  scene.add(runwayShoulders);

  const runwayTex = createRunwayAsphaltTexture();
  const runwayMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(runwayWidth, runwayLength),
    new THREE.MeshStandardMaterial({
      map: runwayTex,
      roughness: 0.78,
      metalness: 0.08,
    })
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.set(0, 0.12, 0);
  scene.add(runwayMesh);

  registerHotspot(runwayMesh, {
    id: 'hotspot-runway',
    title: `Droga startowa ${rw?.designator ?? '02L/20R'} · ${ap.iata}`,
    subtitle: `Długość ${rw ? rw.lengthMeters.toLocaleString('pl-PL') : '4 000'} m × ${rw?.widthMeters ?? 60} m`,
    details:
      'Wyposażona w wysokointensywne światła krawędziowe, osiowe, zielony próg pasa, 4-lampowy wskaźnik ścieżki podejścia PAPI oraz sekwencyjne stroby podejścia ALS.',
    worldPos: [0, 1.5, 40],
  });

  // Równoległa droga kołowania, zjazdy, droga serwisowa i pełna betonowa płyta postojowa pod WSZYSTKIMI budynkami!
  const taxiMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.86 });
  const apronConcreteMat = new THREE.MeshStandardMaterial({ color: 0x525d6d, roughness: 0.88 });
  const yellowLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });

  const taxiMain = new THREE.Mesh(new THREE.PlaneGeometry(13, runwayLength * 0.95), taxiMat);
  taxiMain.rotation.x = -Math.PI / 2;
  taxiMain.position.set(36, 0.09, 0);
  scene.add(taxiMain);

  const taxiLine = new THREE.Mesh(new THREE.PlaneGeometry(0.45, runwayLength * 0.92), yellowLineMat);
  taxiLine.rotation.x = -Math.PI / 2;
  taxiLine.position.set(36, 0.12, 0);
  scene.add(taxiLine);

  // Szeroka płyta postojowa i podbudowa pod terminalem, wieżą ATC i biurowcami (x = 42 .. 138, z = -126 .. +86)
  const apronPad = new THREE.Mesh(new THREE.PlaneGeometry(96, 212), apronConcreteMat);
  apronPad.rotation.x = -Math.PI / 2;
  apronPad.position.set(90, 0.08, -20);
  scene.add(apronPad);

  // Zachodnia płyta hangarowa i droga obwodowa lotniska (daje mocne poczucie skali i lądu!)
  const westApron = new THREE.Mesh(new THREE.PlaneGeometry(46, 92), apronConcreteMat);
  westApron.rotation.x = -Math.PI / 2;
  westApron.position.set(-86, 0.08, -48);
  scene.add(westApron);

  const westPerimeterRoad = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 520), taxiMat);
  westPerimeterRoad.rotation.x = -Math.PI / 2;
  westPerimeterRoad.position.set(-54, 0.07, 45);
  scene.add(westPerimeterRoad);

  const southPerimeterRoad = new THREE.Mesh(new THREE.PlaneGeometry(260, 8), taxiMat);
  southPerimeterRoad.rotation.x = -Math.PI / 2;
  southPerimeterRoad.position.set(16, 0.07, 206);
  scene.add(southPerimeterRoad);

  for (const exitZ of [-90, 80]) {
    const exitLink = new THREE.Mesh(new THREE.PlaneGeometry(28, 10), taxiMat);
    exitLink.rotation.x = -Math.PI / 2;
    exitLink.rotation.z = 0.34;
    exitLink.position.set(20, 0.1, exitZ);
    scene.add(exitLink);
  }

  // 2. Wyraźne oświetlenie pasa startowego + PAPI + osadzone na ziemi bramki świateł podejścia ALS!
  const bulbSpecs: AirportBulbSpec[] = [];
  for (let z = -176; z <= 176; z += 11) {
    const isEndZone = z < -112;
    for (const side of [-1, 1]) {
      bulbSpecs.push({
        x: side * (runwayWidth * 0.52),
        y: 0.42,
        z,
        r: 1.0,
        g: isEndZone ? 0.72 : 0.96,
        b: isEndZone ? 0.18 : 0.85,
        scale: 0.44,
        strobeIdx: -1,
      });
    }
  }
  for (let z = -166; z <= 166; z += 12) {
    bulbSpecs.push({ x: 0, y: 0.24, z, r: 0.85, g: 0.96, b: 1.0, scale: 0.26, strobeIdx: -1 });
  }
  for (let x = -12; x <= 12; x += 2.4) {
    bulbSpecs.push({ x, y: 0.42, z: 178, r: 0.08, g: 0.96, b: 0.52, scale: 0.5, strobeIdx: -1 });
    bulbSpecs.push({ x, y: 0.42, z: -178, r: 1.0, g: 0.22, b: 0.32, scale: 0.5, strobeIdx: -1 });
  }
  // System PAPI (4 światła po lewej stronie strefy przyziemienia: 2 białe + 2 czerwone)
  for (let p = 0; p < 4; p++) {
    bulbSpecs.push({
      x: -17.5 - p * 2.2,
      y: 0.58,
      z: 92,
      r: p < 2 ? 1.0 : 0.98,
      g: p < 2 ? 0.98 : 0.2,
      b: p < 2 ? 0.95 : 0.25,
      scale: 0.58,
      strobeIdx: -1,
    });
  }
  // Światła podejścia ALS (z fizycznymi słupkami zakotwiczonymi w ziemi od z=+190 do z=+310!)
  const alsPostMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65, metalness: 0.4 });
  const alsPostInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.45, 1.4, 0.45), alsPostMat, 14);
  const scratchDummy = new THREE.Object3D();
  let alsPostIdx = 0;
  for (let s = 0; s < 10; s++) {
    const z = 190 + s * 12;
    bulbSpecs.push({ x: 0, y: 1.35, z, r: 0.72, g: 0.94, b: 1.0, scale: 0.72, strobeIdx: 9 - s });
    scratchDummy.position.set(0, 0.65, z);
    scratchDummy.rotation.set(0, 0, 0);
    scratchDummy.scale.set(1, 1, 1);
    scratchDummy.updateMatrix();
    alsPostInst.setMatrixAt(alsPostIdx++, scratchDummy.matrix);
    if (s === 4 || s === 7) {
      bulbSpecs.push({ x: -7, y: 1.35, z, r: 1.0, g: 0.9, b: 0.55, scale: 0.48, strobeIdx: -1 });
      bulbSpecs.push({ x: 7, y: 1.35, z, r: 1.0, g: 0.9, b: 0.55, scale: 0.48, strobeIdx: -1 });
      for (const bx of [-7, 7]) {
        scratchDummy.position.set(bx, 0.65, z);
        scratchDummy.updateMatrix();
        alsPostInst.setMatrixAt(alsPostIdx++, scratchDummy.matrix);
      }
    }
  }
  alsPostInst.count = alsPostIdx;
  alsPostInst.instanceMatrix.needsUpdate = true;
  scene.add(alsPostInst);

  // Niebieskie światła krawędziowe drogi kołowania
  for (let z = -150; z <= 150; z += 18) {
    bulbSpecs.push({ x: 29.5, y: 0.34, z, r: 0.22, g: 0.65, b: 1.0, scale: 0.32, strobeIdx: -1 });
  }

  const scratchColor = new THREE.Color();
  const runwayLightsInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
    bulbSpecs.length
  );
  for (let i = 0; i < bulbSpecs.length; i++) {
    const b = bulbSpecs[i];
    scratchDummy.position.set(b.x, b.y, b.z);
    scratchDummy.rotation.set(0, 0, 0);
    scratchDummy.scale.setScalar(b.scale);
    scratchDummy.updateMatrix();
    runwayLightsInst.setMatrixAt(i, scratchDummy.matrix);
    scratchColor.setRGB(b.r, b.g, b.b);
    runwayLightsInst.setColorAt(i, scratchColor);
  }
  runwayLightsInst.instanceMatrix.needsUpdate = true;
  if (runwayLightsInst.instanceColor) runwayLightsInst.instanceColor.needsUpdate = true;
  scene.add(runwayLightsInst);

  // 3. Otoczenie pasa startowego — 100% lokalne modele .glb z /models/aviation/ oraz las wokół lotniska (.glb InstancedMesh!)
  const airportStaticGroup = new THREE.Group();
  scene.add(airportStaticGroup);

  // Zadrzewienie i głazy wzdłuż obrzeży lotniska oraz wzdłuż korytarza podejścia (poza strefą |x| < 58, zero zasłaniania kamer!)
  const perimeterNature: NatureInstancePlacement[] = [];
  for (let i = 0; i < 42; i++) {
    const side = i < 26 ? -1 : 1;
    const tx =
      side < 0
        ? -74 - ((i * 29) % 78)
        : i < 34
          ? 148 + ((i * 19) % 52)
          : 58 + ((i * 23) % 72);
    const tz =
      side < 0
        ? -180 + i * 20.5
        : i < 34
          ? -120 + (i - 26) * 32
          : 190 + (i - 34) * 22;
    // Omijaj zachodnią płytę hangarową (x = -112..-60, z = -98..+2)
    if (tx > -115 && tx < -56 && tz > -100 && tz < 6) continue;
    const packKey = i % 3 === 0 ? 'pineTrees' : i % 3 === 1 ? 'trees' : 'birchTrees';
    perimeterNature.push({
      packKey,
      variantIndex: i % 5,
      x: tx,
      y: 0,
      z: tz,
      rotY: i * 1.17,
      heightMeters: 11.5 + (i % 4) * 2.4,
    });
  }
  for (let i = 0; i < 12; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    perimeterNature.push({
      packKey: i % 3 === 0 ? 'rocks' : 'bushes',
      variantIndex: i % 5,
      x: side * (62 + (i % 4) * 14),
      y: 0,
      z: 196 + i * 11,
      rotY: i * 0.9,
      heightMeters: i % 3 === 0 ? 2.4 : 2.6,
    });
  }
  buildCachedNatureInstancedMeshes(perimeterNature, 56)
    .then(({ meshes }) => {
      if (isDisposed()) {
        for (const m of meshes) m.dispose();
        return;
      }
      for (const m of meshes) airportStaticGroup.add(m);
    })
    .catch((err) => console.warn('[Airport] perimeter nature GLB load warning:', err));

  // Subtelne cienie kontaktowe pod zaparkowanymi maszynami na płycie postojowej
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x090d16,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const addStaticPlaneShadow = (x: number, z: number, rx: number, rz: number) => {
    const sh = new THREE.Mesh(new THREE.CircleGeometry(1, 24), contactShadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.scale.set(rx, rz, 1);
    sh.position.set(x, 0.13, z);
    airportStaticGroup.add(sh);
  };
  addStaticPlaneShadow(56, -48, 12.5, 11.5);
  addStaticPlaneShadow(56, 14, 6.2, 5.8);

  // Dynamiczny cień lądującego samolotu na ziemi/pasie (natychmiast wiąże samolot z lądem podczas podejścia i przyziemienia!)
  const dynamicShadowMat = new THREE.MeshBasicMaterial({
    color: 0x080c14,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const planeGroundShadow = new THREE.Mesh(new THREE.CircleGeometry(1, 24), dynamicShadowMat);
  planeGroundShadow.rotation.x = -Math.PI / 2;
  planeGroundShadow.position.set(0, 0.16, 200);
  scene.add(planeGroundShadow);

  const buildingSpecs: {
    file: string;
    x: number;
    z: number;
    h: number;
    rotY: number;
    hotspot?: ExplorerHotspotInfo;
  }[] = [
    {
      file: 'building-skyscraper-d.glb',
      x: 68,
      z: 56,
      h: 42,
      rotY: -Math.PI / 2,
      hotspot: {
        id: 'hotspot-atc',
        title: `Wieża Kontroli Ruchu Lotniczego (TWR · ${ap.icao})`,
        subtitle: ap.name,
        details: ap.terminalsSummary,
        worldPos: [68, 36, 56],
      },
    },
    {
      file: 'building-j.glb',
      x: 86,
      z: -12,
      h: 18,
      rotY: -Math.PI / 2,
      hotspot: {
        id: 'hotspot-terminal',
        title: `Terminal Główny · ${ap.name}`,
        subtitle: `${ap.annualPassengers} · ${ap.iata}/${ap.icao}`,
        details: ap.terminalsSummary,
        worldPos: [86, 12, -12],
      },
    },
    { file: 'building-i.glb', x: 86, z: -50, h: 17, rotY: -Math.PI / 2 },
    { file: 'building-m.glb', x: 86, z: 22, h: 21, rotY: -Math.PI / 2 },
    { file: 'building-skyscraper-b.glb', x: 118, z: -28, h: 32, rotY: -Math.PI / 2 },
    { file: 'building-skyscraper-c.glb', x: 118, z: 16, h: 28, rotY: -Math.PI / 2 },
    { file: 'low-detail-building-wide-a.glb', x: 96, z: -102, h: 15, rotY: -Math.PI / 2 },
    { file: 'low-detail-building-wide-b.glb', x: -86, z: -48, h: 14, rotY: Math.PI / 2 },
    { file: 'detail-overhang-wide.glb', x: 74, z: -12, h: 5.5, rotY: -Math.PI / 2 },
    { file: 'detail-overhang-wide.glb', x: 74, z: -44, h: 5.5, rotY: -Math.PI / 2 },
  ];

  buildingSpecs.forEach((b) => {
    loadLocalGltf(`${AVIATION_BLDG_BASE}/${b.file}`)
      .then((gltf) => {
        if (isDisposed()) {
          disposeThreeObjectTree(gltf.scene);
          return;
        }
        polishGltfMaterials(gltf.scene);
        const inst = createNormalizedStaticInstance(gltf.scene, b.h, 'height', 0);
        inst.position.set(b.x, 0, b.z);
        inst.rotation.y = b.rotY;
        airportStaticGroup.add(inst);
        if (b.hotspot) {
          registerHotspot(inst, b.hotspot);
        }
      })
      .catch((err) => console.warn(`[Airport] ${b.file} load warning:`, err));
  });

  // Zaparkowane samoloty na płycie postojowej przed terminalem (lokalne .glb!)
  loadLocalGltf(AVIATION_AIRLINER_CRUISE_GLB)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const parkedJet = createNormalizedStaticInstance(gltf.scene, 28, 'lengthZ', 0.14);
      parkedJet.position.set(56, 0, -48);
      parkedJet.rotation.y = Math.PI / 2; // Dziób (+Z) skierowany w stronę terminala (+X)
      airportStaticGroup.add(parkedJet);
      registerHotspot(parkedJet, {
        id: 'hotspot-gse',
        title: 'Stanowiska Postojowe & Płyta Terminala',
        subtitle: `${ap.annualPassengers}`,
        details:
          'Maszyny szerokokadłubowe zaparkowane przy rękawach pasażerskich w trakcie przygotowania do kolejnego rejsu międzykontynentalnego.',
        worldPos: [56, 4, -48],
      });
    })
    .catch((err) => console.warn('[Airport] parked airliner load warning:', err));

  loadLocalGltf(AVIATION_LIGHT_PLANE_GLB)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const regionalPlane = createNormalizedStaticInstance(gltf.scene, 14, 'lengthZ', 0.14);
      regionalPlane.position.set(56, 0, 14);
      regionalPlane.rotation.y = Math.PI * 0.42;
      airportStaticGroup.add(regionalPlane);
    })
    .catch((err) => console.warn('[Airport] regional plane load warning:', err));

  // 4. LĄDUJĄCY SAMOLOT — 100% lokalny .glb z podwoziem (Airplane by Poly by Google - 8ciDd9k8wha.glb)
  const planeGroup = new THREE.Group();
  scene.add(planeGroup);

  loadLocalGltf(AVIATION_AIRLINER_GEAR_GLB)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      // Normalizacja wg Box3 do 32 m długości i osadzenie kół podwozia dokładnie na y = 0
      const airliner = createNormalizedStaticInstance(gltf.scene, 32, 'lengthZ', 0);
      // W źródłowym .glb dziób wskazuje +Z, a samolot na pasie leci w kierunku -Z -> obrót o 180° (Math.PI)
      airliner.rotation.y = Math.PI;
      planeGroup.add(airliner);

      registerHotspot(planeGroup, {
        id: 'hotspot-aircraft',
        title: ap.featuredAircraft,
        subtitle: `Operacja lądowania na pasie ${rw?.designator ?? 'głównym'}`,
        details: ap.highlights[0] || ap.fallbackSummary,
        worldPos: [0, 4, 40],
      });
    })
    .catch((err) => console.warn('[Airport] landing airliner GLB load warning:', err));

  // Subtelny krąg dymu z opon przy przyziemieniu
  const smokeMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const tireSmoke = new THREE.Mesh(new THREE.RingGeometry(1.4, 4.8, 24), smokeMat);
  tireSmoke.rotation.x = -Math.PI / 2;
  tireSmoke.position.set(0, 0.2, 68);
  scene.add(tireSmoke);

  setLiveHud({
    phaseLabel: 'Podejście końcowe ILS',
    metric1Label: 'Wysokość AGL',
    metric1Val: '420 ft',
    metric2Label: 'Prędkość IAS',
    metric2Val: '146 kts',
    metric3Label: 'Kąt Pitch',
    metric3Val: '+2.8°',
  });

  const strobeIndices = bulbSpecs
    .map((b, idx) => ({ idx, strobeIdx: b.strobeIdx }))
    .filter((x) => x.strobeIdx >= 0);

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const cycleDurationSec = 17.0;
  let simTime = 0;
  let hudAccum = 0;

  return (dt, elapsed) => {
    skyDome.uniforms.uTime.value = elapsed;

    simTime = (simTime + dt) % cycleDurationSec;
    const u = simTime / cycleDurationSec;

    let planeX = 0;
    let planeY = 0.14;
    let planeZ = 0;
    let pitchDeg = 0;
    let yawRad = 0;
    let speedKts = 148;
    let phaseLabel = 'Podejście końcowe ILS';
    let smokeOpacity = 0;

    if (u < 0.44) {
      // Faza 1: Podejście końcowe ILS (z: +315 -> +94, y: 42 -> 3.2)
      const t = u / 0.44;
      planeZ = 315 - t * 221;
      planeY = 42 * (1 - t) + 3.2 * t;
      pitchDeg = 2.8 + Math.sin(t * Math.PI) * 0.6;
      speedKts = Math.round(148 - t * 9);
      phaseLabel = 'Podejście końcowe (Final Approach)';
    } else if (u < 0.58) {
      // Faza 2: Wyrównanie (Flare) i przyziemienie na koła podwozia (z: +94 -> +52, y: 3.2 -> 0.14)
      const t = (u - 0.44) / 0.14;
      const easeOut = 1 - Math.pow(1 - t, 2.2);
      planeZ = 94 - t * 42;
      planeY = 3.2 - easeOut * 3.06;
      pitchDeg = t < 0.68 ? 2.8 + (t / 0.68) * 3.6 : 6.4 * (1 - (t - 0.68) / 0.32) + 0.6;
      speedKts = Math.round(139 - t * 14);
      phaseLabel = t < 0.68 ? 'Wyrównanie (Flare)' : 'Przyziemienie (Touchdown)';
      if (t >= 0.64) {
        const st = (t - 0.64) / 0.36;
        smokeOpacity = Math.sin(st * Math.PI) * 0.55;
        tireSmoke.scale.setScalar(1 + st * 2.3);
      }
    } else if (u < 0.84) {
      // Faza 3: Dobieg i hamowanie na pasie (z: +52 -> -76, płynne opuszczenie nosa do 0°)
      const t = (u - 0.58) / 0.26;
      const decel = t - 0.25 * t * t;
      planeZ = 52 - (decel / 0.75) * 128;
      planeY = 0.14;
      pitchDeg = Math.max(0, 0.8 * (1 - t * 4.5));
      speedKts = Math.round(125 * (1 - t * 0.82));
      phaseLabel = 'Dobieg i hamowanie (Rollout)';
    } else {
      // Faza 4: Zjazd szybką drogą kołowania ku terminalowi (x: 0 -> +36, z: -76 -> -112)
      const t = (u - 0.84) / 0.16;
      const smoothT = t * t * (3 - 2 * t);
      planeX = smoothT * 36;
      planeZ = -76 - t * 36;
      planeY = 0.14;
      pitchDeg = 0;
      yawRad = -Math.min(Math.PI * 0.42, smoothT * 1.15);
      speedKts = Math.round(22 - t * 8);
      phaseLabel = 'Kołowanie do stanowiska (Taxi)';
    }

    planeGroup.position.set(planeX, planeY, planeZ);
    planeGroup.rotation.order = 'YXZ';
    planeGroup.rotation.set((pitchDeg * Math.PI) / 180, yawRad, 0);
    smokeMat.opacity = smokeOpacity;

    // Aktualizacja cienia samolotu na ziemi/pasie (wyraźna percepcja wysokości nad lądem przy podejściu i przyziemieniu!)
    const agl = Math.max(0, planeY - 0.14);
    const shadowSpread = 1 + agl * 0.025;
    planeGroundShadow.position.set(planeX + agl * 0.28, 0.16, planeZ + agl * 0.22);
    planeGroundShadow.rotation.z = yawRad;
    planeGroundShadow.scale.set(13.5 * shadowSpread, 15.5 * shadowSpread, 1);
    dynamicShadowMat.opacity = Math.max(0.08, 0.46 - agl * 0.0085);

    // Aktualizacja sekwencyjnych stroboskopów ALS bez alokacji
    const strobeStep = Math.floor(elapsed * 14) % 10;
    if (runwayLightsInst.instanceColor) {
      for (let k = 0; k < strobeIndices.length; k++) {
        const { idx, strobeIdx } = strobeIndices[k];
        const lit = strobeIdx === strobeStep ? 1.0 : 0.25;
        scratchColor.setRGB(0.65 * lit, 0.9 * lit, 1.0 * lit);
        runwayLightsInst.setColorAt(idx, scratchColor);
      }
      runwayLightsInst.instanceColor.needsUpdate = true;
    }

    // 4 zweryfikowane presety kamery (zero zasłaniania i zero noclippingu!)
    const camMode = getCamPreset();
    const orb = getOrbit();
    if (camMode === 'atc') {
      // Taras obserwacyjny przed wieżą ATC (całkowicie przed bryłą w x=68, z=56)
      camPos.set(
        46 + orb.yaw * 14,
        Math.max(20, 35 + orb.pitch * 12),
        42 + orb.distOffset * 0.35
      );
      camTarget.set(planeX * 0.55, Math.max(2.2, planeY + 2.5), planeZ * 0.72);
    } else if (camMode === 'threshold') {
      camPos.set(
        -24 + orb.yaw * 10,
        Math.max(3, 6.8 + orb.pitch * 6),
        178 + orb.distOffset * 0.3
      );
      camTarget.set(planeX, planeY + 2.5, planeZ);
    } else if (camMode === 'follow') {
      const ang = -0.58 + orb.yaw;
      const dist = Math.max(30, 52 + orb.distOffset * 0.5);
      camPos.set(
        planeX + Math.sin(ang) * dist,
        planeY + Math.max(5, 14 + orb.pitch * 18),
        planeZ + Math.cos(ang) * dist
      );
      camTarget.set(planeX, planeY + 3.2, planeZ - 8);
    } else {
      // Widok z dziobu / kokpitu lądującej maszyny (przed czubkiem nosa 32 m modelu, bez noclipu!)
      camPos.set(planeX, planeY + 4.2, planeZ - 16.8);
      camTarget.set(
        planeX + orb.yaw * 12,
        Math.max(0.4, planeY + 1.4 + orb.pitch * 8),
        planeZ - 90
      );
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    hudAccum += dt;
    if (hudAccum > 0.12) {
      hudAccum = 0;
      const altFt = Math.max(0, Math.round((planeY - 0.14) * 14));
      setLiveHud({
        phaseLabel,
        metric1Label: 'Wysokość AGL',
        metric1Val: `${altFt} ft`,
        metric2Label: 'Prędkość IAS',
        metric2Val: `${speedKts} kts`,
        metric3Label: 'Kąt Pitch',
        metric3Val: `${pitchDeg >= 0 ? '+' : ''}${pitchDeg.toFixed(1)}°`,
      });
    }
  };
}

function createOverheadPanelTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c111b';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  for (let col = 0; col < 4; col++) {
    ctx.strokeRect(10 + col * 124, 10, 116, 236);
  }

  const labels = ['ELEC / APU', 'HYD / FUEL', 'AIR / PRESS', 'EXT LIGHTS'];
  ctx.font = 'bold 13px monospace';
  labels.forEach((lbl, idx) => {
    ctx.fillStyle = '#ffbb55';
    ctx.fillText(lbl, 24 + idx * 124, 30);
    for (let r = 0; r < 5; r++) {
      for (let k = 0; k < 3; k++) {
        const bx = 22 + idx * 124 + k * 32;
        const by = 48 + r * 36;
        const lit = (idx + r * 2 + k) % 3 !== 0;
        ctx.fillStyle = lit
          ? (idx + r + k) % 4 === 0
            ? '#38bdf8'
            : (r + k) % 3 === 0
              ? '#34d399'
              : '#ffaa33'
          : '#1e293b';
        ctx.fillRect(bx, by, 22, 16);
        ctx.strokeStyle = '#475569';
        ctx.strokeRect(bx, by, 22, 16);
      }
    }
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCurvedEarthTextures(): {
  dayMap: THREE.CanvasTexture;
  nightLightsMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const W = 1024;
  const H = 512;
  const dayCanvas = document.createElement('canvas');
  dayCanvas.width = W;
  dayCanvas.height = H;
  const dCtx = dayCanvas.getContext('2d')!;

  const nightCanvas = document.createElement('canvas');
  nightCanvas.width = W;
  nightCanvas.height = H;
  const nCtx = nightCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Głębokie oceany z subtelnym gradientem szerokości geograficznych
  const oceanGrad = dCtx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0.0, '#103556');
  oceanGrad.addColorStop(0.25, '#0b3d6b');
  oceanGrad.addColorStop(0.5, '#0d4f82');
  oceanGrad.addColorStop(0.75, '#0b3d6b');
  oceanGrad.addColorStop(1.0, '#103556');
  dCtx.fillStyle = oceanGrad;
  dCtx.fillRect(0, 0, W, H);

  nCtx.fillStyle = '#000000';
  nCtx.fillRect(0, 0, W, H);

  bCtx.fillStyle = '#181818';
  bCtx.fillRect(0, 0, W, H);

  // Rysowanie realistycznych kontynentów (Ameryki, Europa, Afryka, Azja, Australia, Grenlandia) + szelfy i miasta nocą
  const drawContinent = (
    pts: [number, number][],
    fill: string,
    desertZone?: [number, number, number, number],
    mountainPts?: [number, number, number][]
  ) => {
    const trace = (ctx: CanvasRenderingContext2D) => {
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        if (i === 0) ctx.moveTo(px * W, py * H);
        else ctx.lineTo(px * W, py * H);
      });
      ctx.closePath();
    };

    // Turkusowy szelf przybrzeżny
    dCtx.save();
    trace(dCtx);
    dCtx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    dCtx.lineWidth = 10;
    dCtx.stroke();
    dCtx.fillStyle = fill;
    dCtx.fill();

    // Wewnętrzne zróżnicowanie terenu (pustynie, góry)
    dCtx.clip();
    if (desertZone) {
      const [dx, dy, drx, dry] = desertZone;
      const g = dCtx.createRadialGradient(dx * W, dy * H, 8, dx * W, dy * H, Math.max(drx * W, dry * H));
      g.addColorStop(0, '#c8a66e');
      g.addColorStop(0.65, '#9d8c59');
      g.addColorStop(1, 'rgba(90, 120, 68, 0)');
      dCtx.fillStyle = g;
      dCtx.fillRect(0, 0, W, H);
    }
    if (mountainPts) {
      for (const [mx, my, mr] of mountainPts) {
        const mg = dCtx.createRadialGradient(mx * W, my * H, 2, mx * W, my * H, mr * W);
        mg.addColorStop(0, '#d6d3cb');
        mg.addColorStop(0.45, '#7c7668');
        mg.addColorStop(1, 'rgba(90, 110, 70, 0)');
        dCtx.fillStyle = mg;
        dCtx.beginPath();
        dCtx.arc(mx * W, my * H, mr * W, 0, Math.PI * 2);
        dCtx.fill();
      }
    }
    dCtx.restore();

    // Mapa wysokości (bumpMap)
    bCtx.save();
    trace(bCtx);
    bCtx.fillStyle = '#707070';
    bCtx.fill();
    if (mountainPts) {
      bCtx.clip();
      for (const [mx, my, mr] of mountainPts) {
        const bg = bCtx.createRadialGradient(mx * W, my * H, 2, mx * W, my * H, mr * W);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(1, 'rgba(112,112,112,0)');
        bCtx.fillStyle = bg;
        bCtx.beginPath();
        bCtx.arc(mx * W, my * H, mr * W, 0, Math.PI * 2);
        bCtx.fill();
      }
    }
    bCtx.restore();

    // Nocne światła miast w obrębie kontynentu
    nCtx.save();
    trace(nCtx);
    nCtx.clip();
    const minX = Math.min(...pts.map((p) => p[0]));
    const maxX = Math.max(...pts.map((p) => p[0]));
    const minY = Math.min(...pts.map((p) => p[1]));
    const maxY = Math.max(...pts.map((p) => p[1]));
    for (let i = 0; i < 65; i++) {
      const rx = minX + Math.abs((Math.sin(i * 19.7 + minX * 50) * 43758.5) % 1) * (maxX - minX);
      const ry = minY + Math.abs((Math.sin(i * 47.3 + minY * 50) * 19341.3) % 1) * (maxY - minY);
      const r = 3 + (i % 4) * 2.5;
      const cg = nCtx.createRadialGradient(rx * W, ry * H, 0.5, rx * W, ry * H, r);
      cg.addColorStop(0, 'rgba(255, 224, 150, 0.95)');
      cg.addColorStop(0.5, 'rgba(255, 168, 64, 0.45)');
      cg.addColorStop(1, 'rgba(255, 140, 30, 0)');
      nCtx.fillStyle = cg;
      nCtx.beginPath();
      nCtx.arc(rx * W, ry * H, r, 0, Math.PI * 2);
      nCtx.fill();
    }
    nCtx.restore();
  };

  // Ameryka Północna
  drawContinent(
    [[0.07,0.16],[0.16,0.12],[0.27,0.15],[0.31,0.24],[0.27,0.34],[0.22,0.44],[0.18,0.46],[0.14,0.36],[0.09,0.28]],
    '#4c7442',
    [0.16, 0.33, 0.06, 0.06],
    [[0.14, 0.24, 0.05], [0.16, 0.32, 0.05]]
  );
  // Ameryka Południowa
  drawContinent(
    [[0.23,0.48],[0.31,0.52],[0.35,0.62],[0.31,0.75],[0.27,0.86],[0.24,0.82],[0.23,0.64],[0.21,0.54]],
    '#3f6e38',
    undefined,
    [[0.23, 0.62, 0.04], [0.25, 0.75, 0.04]]
  );
  // Europa + Skandynawia
  drawContinent(
    [[0.46,0.17],[0.54,0.13],[0.60,0.18],[0.61,0.29],[0.56,0.34],[0.49,0.34],[0.45,0.29],[0.47,0.23]],
    '#527b44',
    undefined,
    [[0.52, 0.28, 0.035]]
  );
  // Afryka
  drawContinent(
    [[0.46,0.37],[0.56,0.36],[0.63,0.45],[0.61,0.62],[0.55,0.78],[0.50,0.74],[0.48,0.58],[0.43,0.46]],
    '#667c42',
    [0.53, 0.44, 0.09, 0.07],
    [[0.58, 0.56, 0.04]]
  );
  // Azja
  drawContinent(
    [[0.59,0.14],[0.76,0.12],[0.88,0.18],[0.91,0.30],[0.84,0.44],[0.75,0.48],[0.66,0.44],[0.60,0.34]],
    '#577847',
    [0.72, 0.34, 0.11, 0.08],
    [[0.73, 0.36, 0.06], [0.78, 0.33, 0.05]]
  );
  // Australia
  drawContinent(
    [[0.78,0.62],[0.88,0.61],[0.92,0.70],[0.88,0.79],[0.79,0.77],[0.76,0.69]],
    '#9a7e4f',
    [0.84, 0.70, 0.07, 0.05]
  );

  // Czapy polarne
  dCtx.fillStyle = 'rgba(232, 244, 252, 0.85)';
  dCtx.fillRect(0, 0, W, 24);
  dCtx.fillRect(0, H - 22, W, 22);

  const dayMap = new THREE.CanvasTexture(dayCanvas);
  dayMap.wrapS = THREE.RepeatWrapping;
  dayMap.wrapT = THREE.ClampToEdgeWrapping;
  dayMap.colorSpace = THREE.SRGBColorSpace;

  const nightLightsMap = new THREE.CanvasTexture(nightCanvas);
  nightLightsMap.wrapS = THREE.RepeatWrapping;
  nightLightsMap.wrapT = THREE.ClampToEdgeWrapping;
  nightLightsMap.colorSpace = THREE.SRGBColorSpace;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;

  return { dayMap, nightLightsMap, bumpMap };
}

/**
 * 4. KOKPIT SAMOLOTU OD ŚRODKA (LOKALNY cockpit.glb + BURSZTYNOWE ŚWIATŁO + CIENIE PCF + ZAKRZYWIONA ZIEMIA I KONTYNENTY)
 */
export function buildCockpitScene(
  ctx: SceneBuilderContext,
  flight?: FlightRecord | null
): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed } = ctx;

  const dayFogColor = new THREE.Color(0xb2d5f0);
  const nightFogColor = new THREE.Color(0x061024);
  scene.background = new THREE.Color(0x0b2244);
  scene.fog = new THREE.FogExp2(0xb2d5f0, 0.0012);

  // 1. OŚWIETLENIE ZEWNĘTRZNE + CIEPŁE BURSZTYNOWE ŚWIATŁO WEWNĄTRZ KOKPITU + MIĘKKIE CIENIE (1024×1024)
  const sunDir = new THREE.Vector3(-0.36, 0.25, -0.9).normalize();
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.05);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff3d8, 2.2);
  sunLight.position.copy(sunDir).multiplyScalar(80);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 140;
  sunLight.shadow.camera.left = -6;
  sunLight.shadow.camera.right = 6;
  sunLight.shadow.camera.top = 6;
  sunLight.shadow.camera.bottom = -6;
  sunLight.shadow.bias = -0.0012;
  scene.add(sunLight);

  // 2 ciepłe bursztynowe źródła THREE.PointLight wewnątrz kokpitu (nad konsolą i przy panelu górnym)
  const amberConsoleLight = new THREE.PointLight(0xffaa44, 2.2, 5.4, 1.7);
  amberConsoleLight.position.set(0, 2.02, -0.58);
  amberConsoleLight.castShadow = true;
  amberConsoleLight.shadow.mapSize.set(1024, 1024);
  amberConsoleLight.shadow.bias = -0.0015;
  scene.add(amberConsoleLight);

  const amberOverheadLight = new THREE.PointLight(0xff9933, 1.85, 5.0, 1.8);
  amberOverheadLight.position.set(0, 2.48, 0.32);
  scene.add(amberOverheadLight);

  // 2. ATMOSFERYCZNY SKYDOME (DZIEŃ & NOC) Z WYRAŹNĄ LINIĄ HORYZONTU I SCATTERINGIEM
  const skyDomeDay = createSkyDome({
    zenithColor: 0x05173d,
    midSkyColor: 0x2060aa,
    horizonColor: 0xd9ecfa,
    groundColor: 0x234c75,
    sunDirection: sunDir,
    sunColor: 0xfff0cc,
    sunIntensity: 0.85,
    horizonSharpness: 4.8,
    addHighClouds: true,
    radius: 1050,
  });
  scene.add(skyDomeDay.mesh);

  const skyDomeNight = createSkyDome({
    zenithColor: 0x01040d,
    midSkyColor: 0x06132b,
    horizonColor: 0x1e3f6e,
    groundColor: 0x020714,
    sunDirection: sunDir,
    sunColor: 0x93c5fd,
    sunIntensity: 0.28,
    horizonSharpness: 5.5,
    addHighClouds: false,
    radius: 1040,
  });
  skyDomeNight.mesh.visible = false;
  scene.add(skyDomeNight.mesh);

  // Nocne gwiazdy widoczne przez przednią szybę w trybie nocnym
  const starCount = 460;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const u = Math.abs((Math.sin(i * 19.37) * 43758.5) % 1);
    const v = Math.abs((Math.sin(i * 73.13) * 19341.3) % 1);
    const theta = u * Math.PI * 2;
    const phi = Math.acos(0.08 + v * 0.92);
    const r = 920;
    starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPos[i * 3 + 1] = r * Math.cos(phi);
    starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const nightStars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xe2f0ff, size: 2.8, transparent: true, opacity: 0.92, fog: false, depthWrite: false })
  );
  nightStars.visible = false;
  scene.add(nightStars);

  // 3. ZAKRZYWIONA POWIERZCHNIA ZIEMI POD SAMOLOTEM (KONTYNENTY, OCEANY, RZEŹBA I NOCNE ŚWIATŁA MIAST!)
  const { dayMap, nightLightsMap, bumpMap } = createCurvedEarthTextures();
  const earthRadius = 680;
  const earthMat = new THREE.MeshStandardMaterial({
    map: dayMap,
    bumpMap,
    bumpScale: 1.8,
    emissiveMap: nightLightsMap,
    emissive: new THREE.Color(0xffbb55),
    emissiveIntensity: 0.08,
    roughness: 0.78,
    metalness: 0.08,
  });
  const earthSphere = new THREE.Mesh(new THREE.SphereGeometry(earthRadius, 72, 48), earthMat);
  earthSphere.position.set(0, -earthRadius - 30, -90);
  // Ustaw Europę / Atlantyk / kontynenty dokładnie w polu widzenia za przednią szybą
  earthSphere.rotation.set(0.52, -0.35, 0.08);
  scene.add(earthSphere);

  // Półprzezroczysta zakrzywiona warstwa miękkich chmur poniżej wysokości przelotowej (GLSL fBM — ZERO elipsoid!)
  const cloudSeaUniforms = {
    uTime: { value: 0.0 },
    uFogColor: { value: new THREE.Color(0xb2d5f0) },
    uSunColor: { value: new THREE.Color(0xfff0cc) },
    uNightFactor: { value: 0.0 },
  };
  const cloudSeaMat = new THREE.ShaderMaterial({
    uniforms: cloudSeaUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform vec3 uSunColor;
      uniform float uNightFactor;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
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
        vec2 uv = vUv * vec2(26.0, 14.0) + vec2(0.0, -uTime * 0.025);
        float n = fbm(uv);
        float puff = smoothstep(0.46, 0.82, n);
        float dist = length(vWorldPos.xz);
        float edgeFade = 1.0 - smoothstep(260.0, 620.0, dist);
        vec3 dayCol = mix(vec3(0.84, 0.91, 0.98), vec3(1.0, 0.99, 0.97), puff);
        dayCol = mix(dayCol, uSunColor, 0.12);
        vec3 nightCol = vec3(0.10, 0.16, 0.28);
        vec3 baseCol = mix(dayCol, nightCol, uNightFactor);
        vec3 finalCol = mix(baseCol, uFogColor, smoothstep(180.0, 560.0, dist) * 0.65);
        // Półprzezroczysta warstwa chmur (prześwitują kontynenty, oceany i światła miast poniżej!)
        float alpha = puff * edgeFade * mix(0.46, 0.24, uNightFactor);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `,
  });
  const cloudShell = new THREE.Mesh(
    new THREE.SphereGeometry(earthRadius + 7, 56, 36, 0, Math.PI * 2, 0, Math.PI * 0.48),
    cloudSeaMat
  );
  cloudShell.position.copy(earthSphere.position);
  scene.add(cloudShell);

  // Dane lotu spójne z wybranym samolotem
  const callsign = flight?.callsign ?? 'LOT281';
  const aircraftModel = flight?.aircraftModel ?? 'Boeing 787-9 Dreamliner';
  const altM = Math.round(flight?.baroAltitude ?? 11280);
  const altFt = Math.round(altM * 3.28084);
  const flNum = Math.max(100, Math.round(altFt / 100));
  const speedKmh = Math.round((flight?.velocityMs ?? 248) * 3.6);
  const gsKnots = Math.round(speedKmh * 0.539957);
  const machVal = Math.min(0.89, Math.max(0.68, (flight?.velocityMs ?? 248) / 298));
  const headingDeg = Math.round(((flight?.trueTrack ?? 284) % 360 + 360) % 360);
  const routeText = flight ? `${flight.originHub.code} → ${flight.destinationHub.code}` : 'WAW → JFK';

  const displayData: CockpitDisplayData = {
    callsign,
    routeText,
    flightLevel: `FL${flNum}`,
    machText: `M.${Math.round(machVal * 100)}`,
    gsKnots,
    headingDeg,
    aircraftShort: aircraftModel.split(' ').slice(0, 2).join(' ').toUpperCase(),
  };

  // 4. LOKALNY MODEL WNĘTRZA KOKPITU Z public/models/aviation/ (GLTFLoader + DRACOLoader)
  // + AUTOMATYCZNE WYDZIELENIE PRZEDNIEJ SZYBY NA PRZEZROCZYSTE SZKŁO (opacity: 0.08, depthWrite: false!)
  const cockpitGroup = new THREE.Group();
  scene.add(cockpitGroup);

  const COCKPIT_SCALE = 0.42; // Szerokość ~5.0 m, podłoga y=0, glareshield y=1.90 m, okno y=1.95..2.62 m!
  let cockpitBodyMatRef: THREE.MeshStandardMaterial | null = null;
  const glowingScreenMaterials: THREE.MeshStandardMaterial[] = [];

  loadLocalGltf(AVIATION_COCKPIT_GLB)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xbfe8ff,
        transparent: true,
        opacity: 0.08,
        roughness: 0.1,
        metalness: 0.15,
        depthWrite: false,
        side: THREE.DoubleSide,
      });

      const modelRoot = new THREE.Group();
      modelRoot.scale.setScalar(COCKPIT_SCALE);

      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse((node) => {
        if (!(node instanceof THREE.Mesh) || !node.geometry) return;
        const srcGeo = node.geometry;
        const pos = srcGeo.attributes.position;
        const index = srcGeo.index;
        const rawMat = Array.isArray(node.material) ? node.material[0] : node.material;
        const bodyMat =
          rawMat instanceof THREE.MeshStandardMaterial
            ? rawMat
            : new THREE.MeshStandardMaterial({ color: 0x263142, roughness: 0.65 });
        bodyMat.roughness = Math.max(0.48, bodyMat.roughness);
        bodyMat.metalness = Math.min(0.28, bodyMat.metalness);
        bodyMat.emissive = new THREE.Color(0x3a2410);
        bodyMat.emissiveIntensity = 0.12;
        cockpitBodyMatRef = bodyMat;

        if (index && pos) {
          // Wydziel trójkąty przedniej i bocznej szyby (strefa okna: Y 4.58..6.30, Z -4.75..-1.65)
          const opaqueIndices: number[] = [];
          const glassIndices: number[] = [];
          for (let k = 0; k < index.count; k += 3) {
            const i0 = index.getX(k);
            const i1 = index.getX(k + 1);
            const i2 = index.getX(k + 2);
            const y0 = pos.getY(i0), y1 = pos.getY(i1), y2 = pos.getY(i2);
            const z0 = pos.getZ(i0), z1 = pos.getZ(i1), z2 = pos.getZ(i2);
            const x0 = pos.getX(i0), x1 = pos.getX(i1), x2 = pos.getX(i2);
            const minY = Math.min(y0, y1, y2);
            const maxY = Math.max(y0, y1, y2);
            const avgZ = (z0 + z1 + z2) / 3;
            // Oblicz normalną Z trójkąta
            const ux = x1 - x0, uy = y1 - y0, uz = z1 - z0;
            const vx = x2 - x0, vy = y2 - y0, vz = z2 - z0;
            const nx = uy * vz - uz * vy;
            const ny = uz * vx - ux * vz;
            const nz = ux * vy - uy * vx;
            const nLen = Math.hypot(nx, ny, nz) || 1;
            const normZ = nz / nLen;

            // Przednia wewnętrzna szyba panoramiczna (Y 4.58..6.30, Z -3.1..-1.65, normZ > 0.35)
            // oraz zewnętrzna przesłona nosa bezpośrednio przed szybą (Z < -4.2, Y 4.55..7.1, normZ < -0.75)
            const isInnerWindshield =
              minY >= 4.58 && maxY <= 6.30 && avgZ <= -1.65 && avgZ >= -3.1 && normZ > 0.35;
            const isOuterWindowCover =
              minY >= 4.55 && maxY <= 7.12 && avgZ < -4.1 && normZ < -0.75;

            if (isInnerWindshield) {
              glassIndices.push(i0, i1, i2);
            } else if (!isOuterWindowCover) {
              opaqueIndices.push(i0, i1, i2);
            }
          }

          const opaqueGeo = srcGeo.clone();
          opaqueGeo.setIndex(opaqueIndices);
          const opaqueMesh = new THREE.Mesh(opaqueGeo, bodyMat);
          opaqueMesh.applyMatrix4(node.matrixWorld);
          opaqueMesh.castShadow = true;
          opaqueMesh.receiveShadow = true;
          modelRoot.add(opaqueMesh);

          if (glassIndices.length > 0) {
            const glassGeo = srcGeo.clone();
            glassGeo.setIndex(glassIndices);
            const glassMesh = new THREE.Mesh(glassGeo, glassMat);
            glassMesh.applyMatrix4(node.matrixWorld);
            modelRoot.add(glassMesh);
          }
          srcGeo.dispose();
        } else {
          const cloned = node.clone();
          cloned.material = bodyMat;
          cloned.castShadow = true;
          cloned.receiveShadow = true;
          modelRoot.add(cloned);
        }
      });

      cockpitGroup.add(modelRoot);
    })
    .catch((err) => console.warn('[Cockpit] local cockpit.glb load warning:', err));

  // 5. ŚWIECĄCE EKRANY AWIONIKI (PFD / ND / EICAS / MCP) I PODŚWIETLANY OVERHEAD PANEL (emissiveIntensity!)
  const pfdTex = createCockpitDisplayTexture('pfd', displayData);
  const ndTex = createCockpitDisplayTexture('nd', displayData);
  const eicasTex = createCockpitDisplayTexture('eicas', displayData);
  const mcpTex = createCockpitDisplayTexture('mcp', displayData);
  const overheadTex = createOverheadPanelTexture();

  const makeLuminousScreenMat = (tex: THREE.CanvasTexture, baseEmissive = 1.25) => {
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: baseEmissive,
      roughness: 0.25,
      metalness: 0.1,
    });
    glowingScreenMaterials.push(mat);
    return mat;
  };

  // Panel Autopilota MCP osadzony tuż pod krawędzią przedniej szyby (y = 1.88 m)
  const mcpPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.155), makeLuminousScreenMat(mcpTex, 1.35));
  mcpPanel.position.set(0, 1.88, -0.86);
  mcpPanel.rotation.x = -0.22;
  cockpitGroup.add(mcpPanel);

  // 4 podświetlane ekrany HD na konsoli głównej (y = 1.54 m, czysty widok bez zasłaniania szyby!)
  const displaySpecs: { x: number; w: number; h: number; tex: THREE.CanvasTexture; id: string; title: string }[] = [
    { x: -1.32, w: 0.68, h: 0.44, tex: pfdTex, id: 'pfd-cpt', title: 'Primary Flight Display (PFD Kapitana)' },
    { x: -0.54, w: 0.68, h: 0.44, tex: ndTex, id: 'nd-cpt', title: 'Navigation Display (ND / Radar Trasy)' },
    { x: 0.22, w: 0.66, h: 0.44, tex: eicasTex, id: 'eicas', title: 'EICAS — Parametry Silników (N1 / EGT)' },
    { x: 0.98, w: 0.68, h: 0.44, tex: pfdTex, id: 'pfd-fo', title: 'Primary Flight Display (Drugi Pilot)' },
  ];

  const avionicsInfo: ExplorerHotspotInfo = {
    id: 'hotspot-avionics',
    title: 'Awionika Glass-Cockpit (PFD / ND / EICAS)',
    subtitle: `${aircraftModel} · Lot ${callsign} (${routeText})`,
    details:
      `Podświetlany zestaw wyświetlaczy pokazujący sztuczny horyzont, wysokość ${displayData.flightLevel}, prędkość ${gsKnots} kt (${displayData.machText}), kurs ${headingDeg}° oraz parametry silników.`,
    worldPos: [-0.8, 1.54, -0.92],
    wikipediaTitle: 'Glass_cockpit',
  };

  for (const ds of displaySpecs) {
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(ds.w, ds.h),
      makeLuminousScreenMat(ds.tex, 1.25)
    );
    screen.position.set(ds.x, 1.54, -0.92);
    screen.rotation.x = -0.26;
    cockpitGroup.add(screen);
    registerHotspot(screen, { ...avionicsInfo, id: `hotspot-${ds.id}`, title: ds.title });
  }

  // Podświetlany panel górny (Overhead Panel) na suficie kokpitu z bursztynowo-cyjanowymi przyciskami
  const overheadScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 0.85),
    makeLuminousScreenMat(overheadTex, 1.45)
  );
  overheadScreen.position.set(0, 2.63, -0.32);
  overheadScreen.rotation.x = Math.PI / 2 + 0.14;
  cockpitGroup.add(overheadScreen);
  registerHotspot(overheadScreen, {
    id: 'hotspot-overhead',
    title: 'Panel Górny (Overhead Panel)',
    subtitle: 'Zasilanie APU · Hydraulika · Klimatyzacja · Oświetlenie',
    details:
      'Górna tablica przełączników umieszczona nad głowami pilotów, podświetlana ciepłym bursztynowym światłem w lotach nocnych.',
    worldPos: [0, 2.63, -0.32],
    wikipediaTitle: 'Kokpit_(lotnictwo)',
  });

  // B) PODGLĄD MASZYNY 3D (prawdziwy lokalny .glb samolotu z 3 klikalnymi punktami — ZERO wireframe!)
  const aircraftPreviewGroup = new THREE.Group();
  aircraftPreviewGroup.position.set(0, 48, 0);
  aircraftPreviewGroup.visible = false;
  scene.add(aircraftPreviewGroup);

  const previewModelHolder = new THREE.Group();
  aircraftPreviewGroup.add(previewModelHolder);

  loadLocalGltf(AVIATION_AIRLINER_GEAR_GLB)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const airliner = createNormalizedStaticInstance(gltf.scene, 34, 'lengthZ', -4.2);
      airliner.rotation.y = Math.PI;
      previewModelHolder.add(airliner);
      registerHotspot(airliner, {
        id: 'hotspot-preview-airframe',
        title: `${aircraftModel} — Kadłub i Konstrukcja`,
        subtitle: flight
          ? `Lot ${callsign} · ${flight.passengerCount}/${flight.passengerCapacity} pasażerów`
          : `Konfiguracja dalekodystansowa · ${routeText}`,
        details:
          'Hermetyzowany kadłub ciśnieniowy utrzymujący podczas lotu na pułapie 11–12 km ciśnienie równoważne wysokości ~1 800 m n.p.m.',
        worldPos: [0, 48, 0],
      });
    })
    .catch((err) => console.warn('[Cockpit] preview airliner GLB load warning:', err));

  const pinPulseMeshes: THREE.Mesh[] = [];
  const createPreviewHotspotPin = (
    pos: [number, number, number],
    colorHex: number,
    info: ExplorerHotspotInfo
  ) => {
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 16, 12),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    core.position.set(pos[0], pos[1], pos[2]);
    previewModelHolder.add(core);

    const halo = new THREE.Mesh(
      new THREE.RingGeometry(0.85, 1.25, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    halo.position.set(pos[0], pos[1], pos[2]);
    previewModelHolder.add(halo);
    pinPulseMeshes.push(halo);

    const hitSphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.4, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitSphere.position.set(pos[0], pos[1], pos[2]);
    previewModelHolder.add(hitSphere);
    registerHotspot(core, info);
    registerHotspot(hitSphere, info);
  };

  createPreviewHotspotPin([0, 1.4, -14.2], 0x38bdf8, {
    id: 'hotspot-preview-cockpit',
    title: 'Kokpit i Sekcja Dziobowa (Glass-Cockpit)',
    subtitle: `${aircraftModel} · Lot ${callsign}`,
    details:
      'Dwupilotowa kabina z cyfrowymi ekranami PFD/ND/EICAS, radarem pogodowym w osłonie dziobowej oraz systemem lądowania ILS kat. III.',
    worldPos: [0, 49.4, -14.2],
  });
  createPreviewHotspotPin([-9.8, 0.2, 0.2], 0xf59e0b, {
    id: 'hotspot-preview-wings-l',
    title: 'Skrzydła Kompozytowe & Silniki Turbowentylatorowe',
    subtitle: `Prędkość ${speedKmh} km/h (${displayData.machText})`,
    details:
      'Skrzydła z kompozytów węglowych mieszczą zbiorniki paliwa Jet A-1, a silniki high-bypass generują ponad 85% ciągu przednim wentylatorem.',
    worldPos: [-9.8, 48.2, 0.2],
  });
  createPreviewHotspotPin([9.8, 0.2, 0.2], 0xf59e0b, {
    id: 'hotspot-preview-wings-r',
    title: 'Skrzydła Kompozytowe & Silniki Turbowentylatorowe',
    subtitle: `Prędkość ${speedKmh} km/h (${displayData.machText})`,
    details:
      'Profil aerodynamiczny z wingletami zmniejsza opór indukowany na końcówkach skrzydeł i obniża zużycie paliwa.',
    worldPos: [9.8, 48.2, 0.2],
  });
  createPreviewHotspotPin([0, 3.6, 8.2], 0xa855f7, {
    id: 'hotspot-preview-fuselage',
    title: 'Kadłub Pasażerski & Usterzenie Ogonowe',
    subtitle: flight
      ? `${flight.passengerCount} / ${flight.passengerCapacity} pasażerów · ${routeText}`
      : `Konfiguracja 3-klasowa · ${routeText}`,
    details:
      'Sekcja pasażerska z klimatyzacją wysokociśnieniową oraz statecznik pionowy zapewniający stateczność kierunkową na wysokości przelotowej.',
    worldPos: [0, 51.6, 8.2],
  });

  setLiveHud({
    phaseLabel: `Lot ${callsign} · Przelot (${routeText})`,
    metric1Label: 'Pułap',
    metric1Val: `${altM.toLocaleString('pl-PL')} m (${displayData.flightLevel})`,
    metric2Label: 'Prędkość',
    metric2Val: `${speedKmh} km/h (${displayData.machText})`,
    metric3Label: 'Maszyna',
    metric3Val: aircraftModel.split(' ').slice(0, 2).join(' '),
  });

  // Pre-alokowane zmienne (ZERO alokacji w pętli animate!)
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  let smoothYaw = 0;
  let smoothPitch = 0;
  let lastNightMode: boolean | null = null;

  const headingRad = (headingDeg * Math.PI) / 180;
  const earthAngularSpeed = (speedKmh / 900) * 0.012;

  return (dt, elapsed) => {
    skyDomeDay.uniforms.uTime.value = elapsed;
    skyDomeNight.uniforms.uTime.value = elapsed;
    cloudSeaUniforms.uTime.value = elapsed;

    // Płynny obrót zakrzywionej Ziemi pod samolotem zgodnie z prędkością i kursem lotu
    earthSphere.rotation.x += earthAngularSpeed * dt;
    earthSphere.rotation.z = Math.sin(headingRad) * 0.14;

    const camMode = getCamPreset();
    const orb = getOrbit();
    const isPreviewMode = camMode === 'blueprint';
    const isNightMode = camMode === 'captain-night';

    // Przełączanie trybu Dzień / Noc (bursztynowe oświetlenie kokpitu + nocne światła miast na kontynentach!)
    if (lastNightMode !== isNightMode) {
      lastNightMode = isNightMode;
      skyDomeDay.mesh.visible = !isNightMode;
      skyDomeNight.mesh.visible = isNightMode;
      nightStars.visible = isNightMode;
      cloudSeaUniforms.uNightFactor.value = isNightMode ? 1.0 : 0.0;
      cloudSeaUniforms.uFogColor.value.copy(isNightMode ? nightFogColor : dayFogColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(isNightMode ? nightFogColor : dayFogColor);
      }
      hemiLight.intensity = isNightMode ? 0.24 : 1.08;
      sunLight.intensity = isNightMode ? 0.35 : 2.25;
      amberConsoleLight.intensity = isNightMode ? 3.8 : 1.75;
      amberOverheadLight.intensity = isNightMode ? 3.1 : 1.25;
      earthMat.emissiveIntensity = isNightMode ? 1.65 : 0.08;
      if (cockpitBodyMatRef) {
        cockpitBodyMatRef.emissiveIntensity = isNightMode ? 0.22 : 0.08;
      }
      const screenBoost = isNightMode ? 1.75 : 1.15;
      for (let i = 0; i < glowingScreenMaterials.length; i++) {
        glowingScreenMaterials[i].emissiveIntensity = screenBoost;
      }
    }

    cockpitGroup.visible = !isPreviewMode;
    aircraftPreviewGroup.visible = isPreviewMode;

    if (isPreviewMode) {
      previewModelHolder.rotation.y = elapsed * 0.14;
      const pulse = 1.0 + Math.sin(elapsed * 3.2) * 0.16;
      for (let i = 0; i < pinPulseMeshes.length; i++) {
        pinPulseMeshes[i].scale.setScalar(pulse);
        pinPulseMeshes[i].lookAt(camera.position);
      }

      const a = 0.68 + orb.yaw * 1.45;
      const elev = Math.max(-0.35, Math.min(0.85, 0.24 + orb.pitch * 0.7));
      const dist = Math.max(22, Math.min(72, 42 + orb.distOffset * 0.55));
      camPos.set(
        Math.sin(a) * Math.cos(elev) * dist,
        48 + Math.sin(elev) * dist,
        Math.cos(a) * Math.cos(elev) * dist
      );
      camTarget.set(0, 48, 0);
      camera.position.copy(camPos);
      camera.lookAt(camTarget);
      return;
    }

    // Ograniczone, płynne rozglądanie z oczu pilota w kokpicie .glb (zero wyjścia przez ściany lub oparcie fotela!)
    const targetYaw = Math.max(-0.56, Math.min(0.56, orb.yaw * 0.56));
    const targetPitch = Math.max(-0.26, Math.min(0.28, -orb.pitch * 0.36));
    const damp = dt > 0 ? 1 - Math.exp(-dt * 11) : 1;
    smoothYaw += (targetYaw - smoothYaw) * damp;
    smoothPitch += (targetPitch - smoothPitch) * damp;

    // Dokładna pozycja oczu pilota w znormalizowanym cockpit.glb (okno y=1.95..2.62, glareshield y=1.90)
    const seatX = camMode === 'copilot' ? 0.92 : -0.92;
    const microBob = Math.sin(elapsed * 1.35) * 0.008;
    const microSway = Math.cos(elapsed * 0.85) * 0.006;
    camPos.set(seatX + microSway, 2.22 + microBob, 0.44);

    const lookDist = 14.0;
    const basePitch = -0.105; // Jednocześnie czysty widok kontynentów/horyzontu za szybą i podświetlonych ekranów poniżej
    const pitchAngle = basePitch + smoothPitch;
    camTarget.set(
      seatX + Math.sin(smoothYaw) * lookDist,
      2.22 + Math.sin(pitchAngle) * lookDist,
      0.44 - Math.cos(smoothYaw) * Math.cos(pitchAngle) * lookDist
    );

    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  };
}

/**
 * 5. REJS I FILMOWY WIDOK STATKU 3D (100% lokalne .glb z public/models/port/, SkyDome wg pory dnia, ocean GLSL z odbiciem specular)
 */
export function buildShipDeckScene(
  ctx: SceneBuilderContext,
  vessel?: MaritimeVessel | null
): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed } = ctx;

  const vesselName = vessel?.name ?? 'MSC Gulsun · Mega Container';
  const vesselType = vessel?.vesselType ?? 'Kontenerowiec ULCV';
  const speedKn = vessel?.speedKnots ?? 18.4;

  // Wybierz realistyczną porę dnia wg lokalnej długości geograficznej statku (domyślnie złoty zachód słońca na morzu)
  const nowUtc = new Date();
  const utcHours = nowUtc.getUTCHours() + nowUtc.getUTCMinutes() / 60;
  const localHour = vessel ? (((utcHours + vessel.lng / 15) % 24) + 24) % 24 : 18.4;
  const isNight = localHour < 5.5 || localHour >= 20.5;
  const isGoldenHour = !isNight && (localHour < 8.5 || localHour >= 16.5);

  const fogColor = isNight ? 0x091628 : isGoldenHour ? 0xc79274 : 0x9ec6e6;
  const fogDensity = isNight ? 0.00145 : isGoldenHour ? 0.00115 : 0.00095;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  // Oświetlenie dopasowane do pory dnia (dzień / złota godzina / noc z księżycem)
  const sunDir = isNight
    ? new THREE.Vector3(-0.42, 0.32, -0.85).normalize()
    : isGoldenHour
      ? new THREE.Vector3(-0.56, 0.17, -0.81).normalize()
      : new THREE.Vector3(-0.44, 0.56, -0.7).normalize();

  scene.add(
    new THREE.HemisphereLight(
      isNight ? 0x3b6699 : isGoldenHour ? 0xffdfb8 : 0xdbeafe,
      isNight ? 0x071324 : 0x163854,
      isNight ? 0.95 : 1.45
    )
  );
  const seaSun = new THREE.DirectionalLight(
    isNight ? 0x93c5fd : isGoldenHour ? 0xffd7a3 : 0xfff8e8,
    isNight ? 1.15 : isGoldenHour ? 2.35 : 2.25
  );
  seaSun.position.copy(sunDir).multiplyScalar(240);
  scene.add(seaSun);

  const rimLight = new THREE.DirectionalLight(isNight ? 0x38bdf8 : 0x93c5fd, isNight ? 0.55 : 0.72);
  rimLight.position.set(110, 64, 95);
  scene.add(rimLight);

  // Pełny SkyDome z wyraźnym horyzontem i chmurami / poświatą słoneczną lub księżycową
  const skyDome = createSkyDome({
    zenithColor: isNight ? 0x030a1a : isGoldenHour ? 0x122c59 : 0x154c96,
    midSkyColor: isNight ? 0x0b2242 : isGoldenHour ? 0x6b5b7a : 0x5c9dd6,
    horizonColor: isNight ? 0x1c3a5e : isGoldenHour ? 0xf2a36b : 0xd6ebfa,
    groundColor: isNight ? 0x051120 : 0x103552,
    sunDirection: sunDir,
    sunColor: isNight ? 0xdbeafe : isGoldenHour ? 0xffe0a8 : 0xfff6dc,
    sunIntensity: isNight ? 0.55 : isGoldenHour ? 1.15 : 0.88,
    horizonSharpness: 4.2,
    addHighClouds: !isNight,
    radius: 1200,
  });
  scene.add(skyDome.mesh);

  // Gwiazdy na kopule nocnej lub o zmierzchu (THREE.Points — 1 draw call)
  if (isNight || isGoldenHour) {
    const starCount = isNight ? 420 : 160;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = Math.abs((Math.sin(i * 19.37) * 43758.5) % 1);
      const v = Math.abs((Math.sin(i * 73.13) * 19341.3) % 1);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(0.18 + v * 0.82); // Tylko nad linią horyzontu
      const r = 980;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({
        color: 0xe2f0ff,
        size: isNight ? 3.2 : 2.1,
        transparent: true,
        opacity: isNight ? 0.88 : 0.45,
        fog: false,
        depthWrite: false,
      })
    );
    scene.add(stars);
  }

  // Animowana, falująca powierzchnia oceanu w GLSL z odbiciem specular słońca/księżyca (zero płaskich prostokątów!)
  const oceanGeo = new THREE.CircleGeometry(1500, 72);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = createAnimatedWaterMesh({
    geometry: oceanGeo,
    deepColor: isNight ? 0x041529 : isGoldenHour ? 0x082a45 : 0x08385c,
    shallowColor: isNight ? 0x0c3052 : isGoldenHour ? 0x165272 : 0x146a94,
    skyReflectColor: isNight ? 0x3b6e9c : isGoldenHour ? 0xf2b583 : 0xbce0fa,
    sunDirection: sunDir,
    sunColor: isNight ? 0xcbe5ff : isGoldenHour ? 0xffe0a6 : 0xfff6dc,
    waveScale: 0.13,
    waveSpeed: 1.35,
    fogColor,
    fogDensity,
  });
  scene.add(ocean.mesh);

  // Pieniący się kilwater (ślad torowy) za rufą statku w shaderze GLSL
  const wakeUniforms = { uTime: { value: 0.0 } };
  const wakeMat = new THREE.ShaderMaterial({
    uniforms: wakeUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        // vUv.y = 0 przy rufie, 1 daleko za statkiem; vUv.x = 0..1 szerokość śladu
        float distFade = (1.0 - smoothstep(0.05, 1.0, vUv.y)) * smoothstep(0.0, 0.08, vUv.y);
        float spread = mix(0.18, 0.48, vUv.y);
        float centerDist = abs(vUv.x - 0.5);
        float vEdge = smoothstep(spread, spread * 0.55, centerDist);
        float vCrest = smoothstep(0.09, 0.0, abs(centerDist - spread * 0.78));
        float ripple = 0.6 + 0.4 * sin(vUv.y * 42.0 - uTime * 7.5 + sin(vUv.x * 16.0) * 1.4);
        float alpha = clamp((vEdge * 0.24 + vCrest * 0.52) * distFade * ripple, 0.0, 0.65);
        gl_FragColor = vec4(0.84, 0.95, 1.0, alpha);
      }
    `,
  });
  const wakeGeo = new THREE.PlaneGeometry(34, 155);
  wakeGeo.rotateX(-Math.PI / 2);
  const wakeMesh = new THREE.Mesh(wakeGeo, wakeMat);
  wakeMesh.position.set(0, 0.16, 114);
  scene.add(wakeMesh);

  // Kontener głównego statku (.glb z public/models/port/Models/GLB format/)
  const PORT_BASE = '/models/port/Models/GLB format';
  const shipRoot = new THREE.Group();
  scene.add(shipRoot);

  // Dobór autentycznego modelu .glb dokładnie pod typ jednostki (ZERO kontenerów na gazowcu LNG czy wycieczkowcu!)
  const selectVesselGlbSpec = (): {
    file: string;
    lengthMeters: number;
    wikiTitle: string;
    deckNote: string;
  } => {
    const t = vesselType.toLowerCase();
    if (t.includes('wycieczk') || t.includes('cruise')) {
      return {
        file: 'ship-ocean-liner.glb',
        lengthMeters: 92,
        wikiTitle: 'Statek_wycieczkowy',
        deckNote: 'Wielopokładowa jednostka pasażerska z otwartymi promenadami widokowymi i mostkiem nawigacyjnym.',
      };
    }
    if (t.includes('prom') || t.includes('ro-pax')) {
      return {
        file: 'ship-ocean-liner-small.glb',
        lengthMeters: 78,
        wikiTitle: 'Prom_(statek)',
        deckNote: 'Jednostka pasażersko-samochodowa Ro-Pax przystosowana do szybkiej żeglugi morskiej i cieśninowej.',
      };
    }
    if (t.includes('gazowiec') || t.includes('lng') || t.includes('tankowiec')) {
      return {
        file: 'ship-cargo-c.glb',
        lengthMeters: 84,
        wikiTitle: 'Gazowiec',
        deckNote: 'Specjalistyczny zbiornikowiec / gazowiec LNG z gładkim pokładem technologicznym i systemami kriogenicznymi (bez kontenerów).',
      };
    }
    if (t.includes('żaglowiec') || t.includes('badaw')) {
      return {
        file: 'ship-large.glb',
        lengthMeters: 58,
        wikiTitle: 'Żaglowiec',
        deckNote: 'Jednostka żaglowo-badawcza pokonująca szlaki oceaniczne z pełnym omasztowaniem i wyposażeniem nawigacyjnym.',
      };
    }
    return {
      file: 'ship-cargo-a.glb',
      lengthMeters: 88,
      wikiTitle: 'Kontenerowiec',
      deckNote: 'Oceaniczny kontenerowiec przystosowany do przewozu kontenerów intermodalnych ISO 40 ft na długich trasach międzykontynentalnych.',
    };
  };

  const vesselSpec = selectVesselGlbSpec();
  const shipMetaRef = {
    halfLen: vesselSpec.lengthMeters * 0.5,
    halfBeam: 10,
    topY: 16,
  };

  // Ciepłe światła pokładowe i światła nawigacyjne COLREGs (białe masztowe, czerwone lewa burta, zielone prawa burta)
  const deckWarmLight = new THREE.PointLight(0xffcb80, isNight ? 5.5 : isGoldenHour ? 3.2 : 1.4, 72, 1.3);
  deckWarmLight.position.set(0, 18, 12);
  shipRoot.add(deckWarmLight);

  const bowDeckLight = new THREE.PointLight(0xffdfaa, isNight ? 3.6 : 1.6, 55, 1.4);
  bowDeckLight.position.set(0, 12, -26);
  shipRoot.add(bowDeckLight);

  const addNavLight = (x: number, y: number, z: number, colorHex: number, radius = 0.42) => {
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 10, 8),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    bulb.position.set(x, y, z);
    shipRoot.add(bulb);
    return bulb;
  };

  loadLocalGltf(`${PORT_BASE}/${vesselSpec.file}`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const inst = createNormalizedStaticInstance(gltf.scene, vesselSpec.lengthMeters, 'lengthZ', -1.05);
      // Dziób w źródłowym modelu wskazuje +Z -> obrót o 180°, aby dziób kierował się w stronę kursu (-Z)
      inst.rotation.y = Math.PI;
      shipRoot.add(inst);

      const box = new THREE.Box3().setFromObject(inst);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      shipMetaRef.halfLen = sz.z * 0.5;
      shipMetaRef.halfBeam = sz.x * 0.5;
      shipMetaRef.topY = Math.max(10, box.max.y);

      deckWarmLight.position.set(0, shipMetaRef.topY + 3.5, shipMetaRef.halfLen * 0.25);
      bowDeckLight.position.set(0, shipMetaRef.topY * 0.65, -shipMetaRef.halfLen * 0.55);

      // Światła nawigacyjne COLREGs dopasowane dokładnie do wymiarów Box3 modelu .glb
      addNavLight(-shipMetaRef.halfBeam * 0.92, shipMetaRef.topY * 0.68, shipMetaRef.halfLen * 0.12, 0xef4444, 0.45); // Lewa burta (czerwone)
      addNavLight(shipMetaRef.halfBeam * 0.92, shipMetaRef.topY * 0.68, shipMetaRef.halfLen * 0.12, 0x22c55e, 0.45); // Prawa burta (zielone)
      addNavLight(0, shipMetaRef.topY + 1.2, -shipMetaRef.halfLen * 0.18, 0xfef3c7, 0.52); // Masztowe białe

      registerHotspot(shipRoot, {
        id: 'hotspot-ship-hero',
        title: vesselName,
        subtitle: `${vesselType} · ${vessel?.lengthMeters ?? Math.round(vesselSpec.lengthMeters)} m · AIS ${vessel?.mmsi ?? '219024810'}`,
        details: vessel?.cargoSummary
          ? `${vessel.cargoSummary}. ${vesselSpec.deckNote}`
          : vesselSpec.deckNote,
        worldPos: [0, shipMetaRef.topY * 0.6, 0],
        wikipediaTitle: vesselSpec.wikiTitle,
      });
    })
    .catch((err) => console.warn(`[ShipDeck] ${vesselSpec.file} load warning:`, err));

  // Eskorta / łódź pilotowa (boat-tug-a.glb) płynąca na trawersie + boje szlaku żeglugowego (buoy-flag.glb)
  const escortGroup = new THREE.Group();
  scene.add(escortGroup);
  loadLocalGltf(`${PORT_BASE}/boat-tug-a.glb`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      const tug = createNormalizedStaticInstance(gltf.scene, 14.5, 'lengthZ', -0.25);
      tug.rotation.y = Math.PI;
      escortGroup.add(tug);
      registerHotspot(escortGroup, {
        id: 'hotspot-ship-escort',
        title: 'Jednostka Pilotowa / Holownik Eskorty',
        subtitle: `Asysta nawigacyjna przy prędkości ${speedKn.toFixed(1)} kn`,
        details:
          'Jednostki pilotowe i holowniki asekurują duże statki morskie na podejściach do cieśnin, torów wodnych i red portowych.',
        worldPos: [-32, 3, 8],
        wikipediaTitle: 'Holownik',
      });
    })
    .catch((err) => console.warn('[ShipDeck] escort boat warning:', err));

  const passingBuoys: { obj: THREE.Object3D; x: number; baseZ: number; phase: number }[] = [];
  loadLocalGltf(`${PORT_BASE}/buoy-flag.glb`)
    .then((gltf) => {
      if (isDisposed()) {
        disposeThreeObjectTree(gltf.scene);
        return;
      }
      polishGltfMaterials(gltf.scene);
      [
        { x: -58, z: -120, phase: 0.4 },
        { x: 64, z: -30, phase: 1.9 },
        { x: -66, z: 95, phase: 3.1 },
      ].forEach((b) => {
        const inst = createNormalizedStaticInstance(gltf.scene, 5.2, 'height', -0.45);
        inst.position.set(b.x, 0, b.z);
        scene.add(inst);
        passingBuoys.push({ obj: inst, x: b.x, baseZ: b.z, phase: b.phase });
        registerHotspot(inst, {
          id: `hotspot-sea-buoy-${b.x}`,
          title: 'Boja Nawigacyjna Szlaku Morskiego (IALA)',
          subtitle: `Kurs ${Math.round(vessel?.heading ?? 242)}° · Oznakowanie morskie`,
          details:
            'Pływający znak nawigacyjny wyznaczający bezpieczny tor żeglugowy na otwartych akwenach i podejściach do portów.',
          worldPos: [b.x, 3, b.z],
          wikipediaTitle: 'System_IALA',
        });
      });
    })
    .catch((err) => console.warn('[ShipDeck] buoy-flag warning:', err));

  setLiveHud({
    phaseLabel: isNight
      ? 'Rejs nocny — nawigacja morska'
      : isGoldenHour
        ? 'Rejs o złotej godzinie'
        : 'Rejs morski na kursie',
    metric1Label: 'Prędkość SOG',
    metric1Val: `${speedKn.toFixed(1)} kn`,
    metric2Label: 'Zanurzenie',
    metric2Val: `${(vessel?.draughtMeters ?? 14.2).toFixed(1)} m`,
    metric3Label: 'Jednostka',
    metric3Val: vesselType,
  });

  // Pre-alokowane wektory kamery (ZERO alokacji w pętli animate!)
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();

  return (_dt, elapsed) => {
    ocean.uniforms.uTime.value = elapsed;
    skyDome.uniforms.uTime.value = elapsed;
    wakeUniforms.uTime.value = elapsed;

    // Płynne, realistyczne kołysanie statku .glb na falach oceanicznych
    const heave = Math.sin(elapsed * 0.95) * 0.28;
    shipRoot.position.y = heave;
    shipRoot.rotation.z = Math.sin(elapsed * 0.72) * 0.024;
    shipRoot.rotation.x = Math.cos(elapsed * 0.58) * 0.014;

    // Eskorta pilotowa płynąca obok na trawersie lewej burty
    escortGroup.position.set(
      -34 + Math.sin(elapsed * 0.35) * 2.4,
      Math.sin(elapsed * 1.45 + 0.8) * 0.32,
      8 + Math.cos(elapsed * 0.28) * 5.0
    );
    escortGroup.rotation.set(
      Math.cos(elapsed * 1.1) * 0.025,
      Math.sin(elapsed * 0.35) * 0.05,
      Math.sin(elapsed * 1.4) * 0.045
    );

    // Płynne mijanie boi szlaku wodnego (daje realistyczne odczucie prędkości marszowej statku!)
    const travelSpeed = Math.max(6, speedKn * 0.9);
    for (let i = 0; i < passingBuoys.length; i++) {
      const b = passingBuoys[i];
      const wrappedZ = (((b.baseZ + elapsed * travelSpeed + 220) % 440) + 440) % 440 - 220;
      b.obj.position.set(b.x, Math.sin(elapsed * 1.8 + b.phase) * 0.25, wrappedZ);
      b.obj.rotation.z = Math.sin(elapsed * 1.4 + b.phase) * 0.09;
    }

    // 3 płynne, filmowe ujęcia kamery wokół i nad lokalnym modelem .glb statku (zero płaskiego WASD!)
    const camMode = getCamPreset();
    const orb = getOrbit();
    const hl = shipMetaRef.halfLen;
    const topY = shipMetaRef.topY;

    if (camMode === 'bridge') {
      // Mostek kapitański: wyniesiony widok ponad nadbudówką w stronę dziobu i horyzontu (zero noclipu!)
      const bridgeY = topY + 2.6 + heave;
      camPos.set(
        orb.yaw * 10,
        Math.max(topY + 1.5, bridgeY + orb.pitch * 6),
        hl * 0.24 + orb.distOffset * 0.3
      );
      camTarget.set(
        orb.yaw * 24,
        Math.max(1.5, topY * 0.35 + orb.pitch * 12),
        -hl * 1.45
      );
    } else if (camMode === 'bow') {
      // Dziób i kurs: dynamiczne ujęcie tuż przed dziobem prującym fale (z pełnym rozglądaniem)
      const a = -0.36 + orb.yaw * 0.85;
      const dist = Math.max(26, hl * 1.05 + orb.distOffset * 0.5);
      camPos.set(
        Math.sin(a) * dist,
        Math.max(4.5, 11.5 + orb.pitch * 10),
        -hl * 0.72 - Math.cos(a) * (dist * 0.62)
      );
      camTarget.set(0, topY * 0.35, -hl * 0.1);
    } else {
      // Domyślny filmowy "Lot wzdłuż burty" — delikatnie sunie wokół sylwetki statku .glb na tle horyzontu i oceanu
      const baseAngle = 0.62 + Math.sin(elapsed * 0.09) * 0.22 + orb.yaw;
      const dist = Math.max(36, hl * 1.55 + orb.distOffset * 0.65);
      camPos.set(
        Math.sin(baseAngle) * dist,
        Math.max(7.5, topY * 0.95 + 6.5 + orb.pitch * 14),
        Math.cos(baseAngle) * dist - 4
      );
      camTarget.set(0, topY * 0.35, -4);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  };
}
