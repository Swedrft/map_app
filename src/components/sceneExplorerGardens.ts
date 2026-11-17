import * as THREE from 'three';
import {
  createAnimatedWaterMesh,
  createNormalizedSkinnedInstance,
  createSkyDome,
  loadLocalGltf,
} from './sceneExplorerAssets';
import type { ExplorerHotspotInfo, SceneBuilderContext } from './sceneExplorerBuilders';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import {
  buildCachedNatureInstancedMeshes,
  NatureInstancePlacement,
  NaturePackKey,
} from '../utils/natureGlbCache';
import {
  CharacterAssetKey,
  MAX_ANIMATED_CHARACTERS_PER_SCENE,
  spawnAnimatedCharacterInstance,
} from '../utils/charactersGlbCache';

export type GardenParkTheme = 'japanese-garden' | 'royal-garden' | 'national-park';

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function createGardenGroundTexture(theme: GardenParkTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  if (theme === 'royal-garden') {
    // Barokowa trawa parterów z jasnymi, geometrycznymi ścieżkami żwirowymi
    ctx.fillStyle = '#3f6e33';
    ctx.fillRect(0, 0, 512, 512);
    // Delikatne pasy koszenia trawnika
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let x = 0; x < 512; x += 32) {
      ctx.fillRect(x, 0, 16, 512);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(12, 12);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  if (theme === 'japanese-garden') {
    // Mszysta zieleń japońskiego ogrodu z subtelną fakturą ściółki i mchu
    ctx.fillStyle = '#486238';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 360; i++) {
      const px = hash01(i + 2) * 512;
      const py = hash01(i + 19) * 512;
      const r = 10 + (i % 6) * 8;
      const g = ctx.createRadialGradient(px, py, 2, px, py, r);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(104, 134, 72, 0.24)' : 'rgba(64, 86, 48, 0.24)');
      g.addColorStop(1, 'rgba(72, 98, 56, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Park narodowy / Puszcza — naturalna leśna polana i runo
  ctx.fillStyle = '#3c542e';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 420; i++) {
    const px = hash01(i + 5) * 512;
    const py = hash01(i + 31) * 512;
    const r = 12 + (i % 5) * 9;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    const cols = ['rgba(86, 112, 55, 0.22)', 'rgba(66, 78, 42, 0.22)', 'rgba(108, 92, 56, 0.18)'];
    g.addColorStop(0, cols[i % cols.length]);
    g.addColorStop(1, 'rgba(60, 84, 46, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Zróżnicowana scena 3D dla ogrodów i parków świata w SceneExplorerMode:
 * - japanese-garden: Ogród Japoński (Kenroku-en / Kioto)
 * - royal-garden: Ogrody Królewskie (Wersal)
 * - national-park: Park Narodowy / Puszcza Pierwotna (Białowieża / Yellowstone / Banff)
 * Cała roślinność i skały pochodzą z cache'owanych lokalnych plików public/models/nature/*.glb (InstancedMesh!).
 */
export function buildGardenParkScene(
  ctx: SceneBuilderContext,
  theme: GardenParkTheme,
  placeName?: string
): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed, onCleanup } = ctx;

  const isJapanese = theme === 'japanese-garden';
  const isRoyal = theme === 'royal-garden';

  const fogColor = isJapanese ? 0xd8c1a8 : isRoyal ? 0xc6ddf2 : 0xa3bdb6;
  const fogDensity = isJapanese ? 0.0044 : isRoyal ? 0.0029 : 0.0048;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  // Dedykowane oświetlenie i SkyDome dopasowane do charakteru ogrodu/parku
  const sunDir = isJapanese
    ? new THREE.Vector3(-0.56, 0.26, -0.78).normalize()
    : isRoyal
      ? new THREE.Vector3(-0.38, 0.56, -0.73).normalize()
      : new THREE.Vector3(-0.64, 0.28, -0.71).normalize();

  scene.add(
    new THREE.HemisphereLight(
      isJapanese ? 0xffe4cc : isRoyal ? 0xe0f2fe : 0xd9f99d,
      isJapanese ? 0x3b2f24 : 0x263824,
      1.35
    )
  );
  const sunLight = new THREE.DirectionalLight(isJapanese ? 0xffedd5 : 0xfffbeb, 2.15);
  sunLight.position.copy(sunDir).multiplyScalar(190);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.62);
  fillLight.position.set(95, 55, 95);
  scene.add(fillLight);

  const skyDome = createSkyDome({
    zenithColor: isJapanese ? 0x234473 : isRoyal ? 0x1b56a6 : 0x1f4b6e,
    midSkyColor: isJapanese ? 0xa38579 : isRoyal ? 0x6ea8e0 : 0x739eb0,
    horizonColor: isJapanese ? 0xf2c59b : isRoyal ? 0xdeeffa : 0xd8e5d8,
    groundColor: isJapanese ? 0x455834 : isRoyal ? 0x3a6131 : 0x324728,
    sunDirection: sunDir,
    sunColor: isJapanese ? 0xffe2b8 : 0xfff5db,
    sunIntensity: isJapanese ? 1.0 : 0.85,
    horizonSharpness: 3.8,
    addHighClouds: true,
    radius: 820,
  });
  scene.add(skyDome.mesh);

  // Podłoże (okrągłe, bez narożników, równe y=0 w strefie roślin, aby nic nie lewitowało)
  const groundTex = createGardenGroundTexture(theme);
  const groundGeo = new THREE.CircleGeometry(360, 64);
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.92, metalness: 0.02 })
  );
  scene.add(ground);

  let waterUniforms: { uTime: { value: number } } | null = null;
  const fountainJets: THREE.Mesh[] = [];
  const placements: NatureInstancePlacement[] = [];

  if (isJapanese) {
    // 1. OGRÓD JAPOŃSKI (Kenroku-en / Kioto): staw z odbiciem, łukowy mostek, latarnia, klony, sosny, kamienie zen, kwiaty
    const pondShape = new THREE.Shape();
    const segs = 36;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const rad = 12.2 + Math.sin(a * 2 + 0.3) * 2.4 + Math.cos(a * 3 - 0.5) * 1.4;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad * 0.85;
      if (i === 0) pondShape.moveTo(px, py);
      else pondShape.lineTo(px, py);
    }
    const pondGeo = new THREE.ShapeGeometry(pondShape, 24);
    pondGeo.rotateX(-Math.PI / 2);
    const pond = createAnimatedWaterMesh({
      geometry: pondGeo,
      deepColor: 0x16414f,
      shallowColor: 0x2b6e78,
      skyReflectColor: 0xf2c9a0,
      sunDirection: sunDir,
      sunColor: 0xffe2b8,
      waveScale: 0.65,
      waveSpeed: 0.8,
      fogColor,
      fogDensity,
    });
    pond.mesh.position.set(0, 0.05, -2);
    scene.add(pond.mesh);
    waterUniforms = pond.uniforms;

    registerHotspot(pond.mesh, {
      id: 'garden-jp-pond',
      title: 'Staw Kasumiga-ike (Zwierciadło Mgły)',
      subtitle: placeName || 'Ogród Japoński Kenroku-en · Japonia',
      details:
        'Centralny akwen ogrodu spacerowego (chisen-kaiyū-shiki) zaprojektowany tak, by odbijać jesienne klony Momiji, sosny i niebo o złotej godzinie.',
      worldPos: [0, 0.6, -2],
    });

    // Łukowy czerwony mostek Taiko-bashi nad wschodnią zatoką stawu
    const bridgeGroup = new THREE.Group();
    const lacqMat = new THREE.MeshStandardMaterial({ color: 0xc82323, roughness: 0.42, metalness: 0.12 });
    const deckWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.82 });
    const archSpan = 9.5;
    for (let s = 0; s < 14; s++) {
      const t = s / 13;
      const lx = (t - 0.5) * archSpan;
      const ly = Math.sin(t * Math.PI) * 2.1 + 0.15;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 2.8), deckWoodMat);
      plank.position.set(lx, ly, 0);
      plank.rotation.z = Math.cos(t * Math.PI) * 0.44;
      bridgeGroup.add(plank);
    }
    for (const sz of [-1.32, 1.32]) {
      const rail = new THREE.Mesh(new THREE.TorusGeometry(archSpan * 0.5, 0.14, 8, 24, Math.PI), lacqMat);
      rail.scale.set(1, 0.46, 1);
      rail.position.set(0, 1.15, sz);
      bridgeGroup.add(rail);
    }
    bridgeGroup.position.set(8.5, 0, 1.5);
    bridgeGroup.rotation.y = 0.58;
    scene.add(bridgeGroup);

    registerHotspot(bridgeGroup, {
      id: 'garden-jp-bridge',
      title: 'Czerwony Mostek Łukowy (Taiko-bashi)',
      subtitle: 'Tradycyjna architektura ogrodowa Edo',
      details:
        'Symboliczne przejście między światem codziennym a spokojną wyspą kontemplacji. Odbicie łuku w wodzie tworzy pełny okrąg zwany „mostem bębnowym”.',
      worldPos: [8.5, 2.2, 1.5],
    });

    // Kamienna latarnia Kotojitoro na zachodnim brzegu
    const lanternGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc7c3bc, roughness: 0.88 });
    for (const sx of [-0.45, 0.45]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 2.6, 8), stoneMat);
      leg.position.set(sx, 1.25, 0);
      leg.rotation.z = -sx * 0.28;
      lanternGroup.add(leg);
    }
    const firebox = new THREE.Mesh(
      new THREE.CylinderGeometry(0.52, 0.52, 0.72, 6),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    firebox.position.y = 2.65;
    lanternGroup.add(firebox);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.85, 6), stoneMat);
    cap.position.y = 3.35;
    lanternGroup.add(cap);
    lanternGroup.position.set(-9.5, 0, -6.5);
    scene.add(lanternGroup);

    registerHotspot(lanternGroup, {
      id: 'garden-jp-lantern',
      title: 'Kamienna Latarnia Kotojitoro',
      subtitle: 'Symbol ogrodów Kanazawy (XVII w.)',
      details:
        'Charakterystyczna dwunożna latarnia z granitu o podstawie przypominającej mostek tradycyjnego instrumentu koto, podświetlająca taflę stawu o zmierzchu.',
      worldPos: [-9.5, 2.6, -6.5],
    });

    // Lokalna roślinność i skały .glb (z czystym korytarzem dla kamer z południa z > 12!)
    const inCameraCorridor = (x: number, z: number) => z > 10 && x > -16 && x < 24;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + hash01(i + 4) * 0.2;
      const r = 18 + (i % 4) * 7.5 + hash01(i + 11) * 4;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 2;
      if (inCameraCorridor(x, z)) continue;
      placements.push({
        packKey: i % 5 === 0 ? 'bamboo' : i % 4 === 0 ? 'ornamentalTree' : i % 3 === 0 ? 'pineTrees' : 'mapleTrees',
        variantIndex: i % 5,
        x,
        y: 0,
        z,
        rotY: hash01(i + 17) * Math.PI * 2,
        heightMeters: i % 5 === 0 ? 11.8 + (i % 3) * 1.5 : i % 3 === 0 ? 10.5 + (i % 3) * 1.6 : 8.2 + (i % 4) * 1.4,
      });
    }
    // Skały zen na wysepce i brzegach stawu
    const rockCoords: [number, number, number][] = [
      [-1.5, -3.5, 2.8],
      [-3.2, -4.4, 1.9],
      [-12.2, -1.2, 2.2],
      [-10.8, 5.2, 1.5],
      [11.6, -6.5, 2.4],
      [4.5, -12.6, 2.0],
      [-5.5, -13.0, 2.3],
      [12.5, 4.2, 1.4],
      [-4.2, 8.8, 1.15],
      [4.8, 8.2, 1.1],
    ];
    rockCoords.forEach(([rx, rz, h], idx) => {
      placements.push({
        packKey: 'rocks',
        variantIndex: idx % 5,
        x: rx,
        y: -0.08,
        z: rz,
        rotY: idx * 1.2,
        heightMeters: h,
        widthRatio: 1.25,
      });
    });
    // Krzewy azalii, kwiaty i trawy wokół stawu i pod klonami
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + 0.08;
      const r = 13.8 + (i % 4) * 3.8;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 2;
      if (z > 15 && x > -8 && x < 16) continue;
      const packKey: NaturePackKey =
        i % 4 === 0 ? 'flowers' : i % 4 === 1 ? 'flowerBushes' : i % 4 === 2 ? 'bushes' : 'grass';
      placements.push({
        packKey,
        variantIndex: i % 5,
        x,
        y: 0,
        z,
        rotY: i * 0.9,
        heightMeters:
          packKey === 'grass' ? 0.85 + (i % 3) * 0.25 : packKey === 'flowers' ? 0.95 + (i % 2) * 0.35 : 1.7 + (i % 3) * 0.45,
      });
    }

    setLiveHud({
      phaseLabel: 'Ogród Japoński — Spokojna Kompozycja Zen',
      metric1Label: 'Styl',
      metric1Val: 'Chisen-kaiyū-shiki',
      metric2Label: 'Flora 3D .glb',
      metric2Val: 'Klony · Sosny · Azalie',
      metric3Label: 'Lokalizacja',
      metric3Val: 'Kanazawa / Kioto',
    });
  } else if (isRoyal) {
    // 2. OGRÓD KRÓLEWSKI (WERSAL): ściśle symetryczne alejki żwirowe, Basen Apollina, równe szpalery krzewów i kwiatów
    const gravelMat = new THREE.MeshStandardMaterial({ color: 0xd6cab4, roughness: 0.9 });
    // Krzyż głównych alei królewskich
    const avenueNS = new THREE.Mesh(new THREE.PlaneGeometry(14, 190), gravelMat);
    avenueNS.rotation.x = -Math.PI / 2;
    avenueNS.position.y = 0.03;
    scene.add(avenueNS);

    const avenueEW = new THREE.Mesh(new THREE.PlaneGeometry(190, 14), gravelMat);
    avenueEW.rotation.x = -Math.PI / 2;
    avenueEW.position.y = 0.035;
    scene.add(avenueEW);

    // Okrągły plac żwirowy wokół centralnego Basenu Apollina
    const plazaGeo = new THREE.CircleGeometry(17.5, 48);
    plazaGeo.rotateX(-Math.PI / 2);
    const plaza = new THREE.Mesh(plazaGeo, gravelMat);
    plaza.position.y = 0.04;
    scene.add(plaza);

    // Kamienna cembrowina i woda Basenu Apollina z odbiciem nieba
    const stoneRimMat = new THREE.MeshStandardMaterial({ color: 0xe5dfd3, roughness: 0.65 });
    const basinRim = new THREE.Mesh(new THREE.TorusGeometry(10.5, 0.75, 10, 48), stoneRimMat);
    basinRim.rotation.x = Math.PI / 2;
    basinRim.position.y = 0.55;
    scene.add(basinRim);

    const basinWaterGeo = new THREE.CircleGeometry(10.2, 48);
    basinWaterGeo.rotateX(-Math.PI / 2);
    const basinWater = createAnimatedWaterMesh({
      geometry: basinWaterGeo,
      deepColor: 0x0d5c78,
      shallowColor: 0x2689a8,
      skyReflectColor: 0xdbeafe,
      sunDirection: sunDir,
      sunColor: 0xfff5db,
      waveScale: 0.85,
      waveSpeed: 1.4,
      fogColor,
      fogDensity,
    });
    basinWater.mesh.position.y = 0.45;
    scene.add(basinWater.mesh);
    waterUniforms = basinWater.uniforms;

    // Centralny postument fontanny ze złotym akcentem i animowanymi pióropuszami wody
    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.6, 2.4, 2.2, 16),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.35, metalness: 0.55 })
    );
    pedestal.position.y = 1.1;
    scene.add(pedestal);

    const jetMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.72 });
    const mainJet = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6.2, 12, 1, true), jetMat);
    mainJet.rotation.x = Math.PI;
    mainJet.position.y = 5.1;
    scene.add(mainJet);
    fountainJets.push(mainJet);

    registerHotspot(basinWater.mesh, {
      id: 'garden-royal-fountain',
      title: 'Basen Apollina i Oś Królewska',
      subtitle: placeName || 'Ogrody Królewskie Wersalu · Francja',
      details:
        'Arcydzieło barokowej geometrii André Le Nôtre’a. Z idealnie symetrycznego basenu rozchodzą się proste aleje żwirowe obramowane szpalerami drzew, żywopłotów i rabat kwiatowych.',
      worldPos: [0, 2.0, 0],
    });

    // Ściśle symetryczne szpalery drzew wzdłuż głównych osi N-S i E-W (Trees.glb)
    for (const step of [-56, -42, -28, 28, 42, 56]) {
      for (const side of [-10.5, 10.5]) {
        placements.push({
          packKey: 'trees',
          variantIndex: Math.abs(step) % 5,
          x: side,
          y: 0,
          z: step,
          rotY: side > 0 ? 0 : Math.PI,
          heightMeters: 9.6,
        });
        placements.push({
          packKey: 'trees',
          variantIndex: (Math.abs(step) + 1) % 5,
          x: step,
          y: 0,
          z: side,
          rotY: step > 0 ? Math.PI / 2 : -Math.PI / 2,
          heightMeters: 9.6,
        });
      }
    }

    // Uporządkowane szpalery krzewów (Bushes.glb) i równe rabaty kwiatów (Flower Bushes.glb + Flowers.glb) w 4 kwaterach
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let r = 0; r < 4; r++) {
          const d = 16 + r * 6.5;
          // Równy rząd krzewów wzdłuż krawędzi alei N-S
          placements.push({
            packKey: 'bushes',
            variantIndex: 1,
            x: sx * 8.2,
            y: 0,
            z: sz * d,
            rotY: 0,
            heightMeters: 1.55,
            widthRatio: 1.15,
          });
          // Symetryczny pas kwitnących krzewów i kwiatów wewnątrz kwatery parteru
          placements.push({
            packKey: r % 2 === 0 ? 'flowerBushes' : 'flowers',
            variantIndex: r % 5,
            x: sx * (14.5 + r * 5.2),
            y: 0,
            z: sz * (14.5 + (r % 2) * 5.5),
            rotY: 0,
            heightMeters: r % 2 === 0 ? 1.5 : 1.05,
          });
          placements.push({
            packKey: 'flowers',
            variantIndex: (r + 2) % 5,
            x: sx * (14.5 + (r % 2) * 5.5),
            y: 0,
            z: sz * (22.0 + r * 4.5),
            rotY: 0,
            heightMeters: 1.05,
          });
        }
      }
    }

    setLiveHud({
      phaseLabel: 'Ogród Królewski — Symetria Barokowa',
      metric1Label: 'Układ',
      metric1Val: 'Oś symetrii · Partery',
      metric2Label: 'Flora 3D .glb',
      metric2Val: 'Szpalery · Krzewy · Kwiaty',
      metric3Label: 'Lokalizacja',
      metric3Val: 'Wersal · UNESCO',
    });
  } else {
    // 3. PARK NARODOWY / PUSZCZA PIERWOTNA (Białowieża / Yellowstone / Banff):
    // Naturalne, nieregularne skupiska drzew iglastych i liściastych, powalone pnie, głazy i leśna polana!
    const streamShape = new THREE.Shape();
    streamShape.moveTo(-26, -12);
    streamShape.quadraticCurveTo(-8, -4, 4, -7);
    streamShape.quadraticCurveTo(18, -10, 32, -2);
    streamShape.lineTo(32, 3.5);
    streamShape.quadraticCurveTo(16, -4, 3, -1);
    streamShape.quadraticCurveTo(-10, 2, -26, -6);
    streamShape.closePath();

    const streamGeo = new THREE.ShapeGeometry(streamShape, 20);
    streamGeo.rotateX(-Math.PI / 2);
    const stream = createAnimatedWaterMesh({
      geometry: streamGeo,
      deepColor: 0x164454,
      shallowColor: 0x2d6e7a,
      skyReflectColor: 0xd0e6df,
      sunDirection: sunDir,
      sunColor: 0xfff3d4,
      waveScale: 0.72,
      waveSpeed: 1.35,
      fogColor,
      fogDensity,
    });
    stream.mesh.position.y = 0.04;
    scene.add(stream.mesh);
    waterUniforms = stream.uniforms;

    registerHotspot(stream.mesh, {
      id: 'garden-park-stream',
      title: 'Naturalny Potok Leśny i Polana',
      subtitle: placeName || 'Puszcza Pierwotna · Park Narodowy',
      details:
        'Nieregulowany ciek wodny meandrujący przez leśną polanę tworzy mikrosiedliska dla płazów, mszaków i ptaków, a rozkładające się pnie magazynują wodę w ściółce.',
      worldPos: [2, 0.5, -4],
    });

    // Nieregularne skupiska drzew iglastych (Pine), brzóz (Birch) i starych dębów (Trees) — czysty korytarz kamery z południa!
    const inParkCorridor = (x: number, z: number) => z > 8 && x > -16 && x < 20;
    for (let i = 0; i < 46; i++) {
      const cluster = i % 6;
      const baseA = (cluster / 6) * Math.PI * 2 + 0.35;
      const a = baseA + (hash01(i + 5) - 0.5) * 0.75;
      const r = 16 + hash01(i + 19) * 32;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 4;
      if (inParkCorridor(x, z)) continue;
      // Omijaj środek strumienia
      if (Math.abs(z + 4) < 4.5 && x > -24 && x < 28) continue;

      const packKey: NaturePackKey =
        i % 3 === 0 ? 'pineTrees' : i % 3 === 1 ? 'birchTrees' : 'trees';
      placements.push({
        packKey,
        variantIndex: i % 5,
        x,
        y: 0,
        z,
        rotY: hash01(i + 29) * Math.PI * 2,
        heightMeters: packKey === 'pineTrees' ? 12.5 + hash01(i + 41) * 5.0 : 9.8 + hash01(i + 43) * 4.2,
      });
    }

    // Powalone poziomo pnie i stojące martwe drzewa (Dead Trees.glb + Dead Trees-F5I0Q7TwO5.glb)
    const deadSpecs: [number, number, number, boolean, number][] = [
      [-8.5, 4.5, 0.65, true, 9.2],
      [10.2, -11.0, 2.1, true, 8.6],
      [-15.5, -12.5, 1.3, false, 10.4],
      [17.0, 3.8, 0.4, false, 9.5],
      [-2.5, -16.2, 2.7, true, 8.8],
    ];
    deadSpecs.forEach(([dx, dz, rotY, isFallen, h], idx) => {
      placements.push({
        packKey: idx % 2 === 0 ? 'deadTrees' : 'deadTreesExtra',
        variantIndex: idx % 5,
        x: dx,
        y: isFallen ? 0.55 : 0,
        z: dz,
        rotY,
        rotZ: isFallen ? Math.PI * 0.47 : 0,
        heightMeters: h,
      });
    });

    // Głazy polodowcowe + kępy traw i leśnych krzewów na polanie
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.25;
      const r = 10 + (i % 3) * 8;
      placements.push({
        packKey: 'rocks',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.06,
        z: Math.sin(a) * r - 3,
        rotY: i * 1.1,
        heightMeters: 1.4 + (i % 3) * 0.85,
        widthRatio: 1.3,
      });
    }
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2 + hash01(i + 71) * 0.25;
      const r = 7 + hash01(i + 83) * 24;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r - 3;
      if (Math.abs(z + 4) < 3.4 && x > -22 && x < 24) continue;
      const packKey: NaturePackKey = i % 5 === 0 ? 'flowers' : i % 3 === 0 ? 'bushes' : 'grass';
      placements.push({
        packKey,
        variantIndex: i % 5,
        x,
        y: 0,
        z,
        rotY: i * 1.3,
        heightMeters: packKey === 'bushes' ? 1.65 : packKey === 'flowers' ? 0.85 : 0.95 + (i % 3) * 0.25,
      });
    }

    setLiveHud({
      phaseLabel: 'Puszcza Pierwotna — Naturalny Ekosystem Leśny',
      metric1Label: 'Struktura',
      metric1Val: 'Skupiska · Martwe pnie · Polana',
      metric2Label: 'Flora 3D .glb',
      metric2Val: 'Świerki · Brzozy · Dęby',
      metric3Label: 'Status',
      metric3Val: 'Rezerwat Ścisły UNESCO',
    });
  }

  // Zbuduj wszystkie InstancedMesh z współdzielonego cache'u public/models/nature/*.glb (twardy limit 115 instancji!)
  const floraGroup = new THREE.Group();
  scene.add(floraGroup);

  buildCachedNatureInstancedMeshes(placements, 115)
    .then((built) => {
      if (isDisposed()) {
        built.meshes.forEach((m) => m.dispose());
        return;
      }
      for (const m of built.meshes) {
        floraGroup.add(m);
      }
      if (built.meshes.length > 0) {
        registerHotspot(floraGroup, {
          id: `garden-flora-${theme}`,
          title: isJapanese
            ? 'Klony Momiji, Sosny Karasaki i Azalie'
            : isRoyal
              ? 'Szpalery Królewskie i Kwatery Kwiatowe'
              : 'Wielogatunkowy Drzewostan i Martwe Drewno',
          subtitle: `${built.usedPacks.length} lokalnych paczek botanicznych .glb (InstancedMesh)`,
          details: isJapanese
            ? 'Asymetryczna, harmonijna kompozycja drzew ozdobnych, krzewów i skał zen oparta o zasadę shakkei (zapożyczonego krajobrazu).'
            : isRoyal
              ? 'Klasycystyczne szpalery w równych odstępach podkreślające perspektywę alei i geometryczny porządek ogrodów pałacowych.'
              : 'Naturalne skupiska drzew iglastych i liściastych z powalonymi pniami zapewniającymi siedlisko dla setek gatunków grzybów, mchów i bezkręgowców.',
          worldPos: [0, 3, -12],
        });
      }
    })
    .catch((err) => console.warn(`[GardenPark:${theme}] GLB flora load warning:`, err));

  // FAUNA DOPASOWANA BIOLOGICZNIE I GEOGRAFICZNIE DO DANEGO TERENU (AnimationMixer + klikalne karty gatunków!)
  const animalsGroup = new THREE.Group();
  scene.add(animalsGroup);
  const mixers: THREE.AnimationMixer[] = [];
  const strollingAnimals: { wrapper: THREE.Group; baseX: number; baseZ: number; spanZ: number; speed: number; phase: number }[] = [];

  onCleanup(() => {
    for (const m of mixers) {
      m.stopAllAction();
      m.uncacheRoot(m.getRoot());
    }
    mixers.length = 0;
  });

  const playPreferredClip = (
    mixer: THREE.AnimationMixer,
    clips: THREE.AnimationClip[],
    names: string[],
    timeScale = 0.9,
    phase = 0
  ) => {
    let clip: THREE.AnimationClip | undefined;
    for (const n of names) {
      clip = clips.find((c) => c.name.toLowerCase() === n.toLowerCase());
      if (clip) break;
    }
    if (!clip) clip = clips[0];
    if (!clip) return;
    const action = mixer.clipAction(clip);
    action.setEffectiveTimeScale(timeScale);
    action.play();
    action.time = phase % Math.max(0.1, clip.duration);
  };

  interface AnimalPlacementSpec {
    path: string;
    height: number;
    instances: { x: number; z: number; rotY: number; anim: string[]; phase: number; strollSpanZ?: number; strollSpeed?: number }[];
    hotspot: ExplorerHotspotInfo;
  }

  const animalSpecs: AnimalPlacementSpec[] = isJapanese
    ? [
        {
          path: '/models/nature/glTF/Deer.gltf',
          height: 1.48,
          instances: [
            { x: -12.6, z: 3.4, rotY: 1.05, anim: ['Eating', 'Idle'], phase: 0.3 },
            { x: -14.8, z: -0.6, rotY: 1.45, anim: ['Idle_2', 'Idle'], phase: 1.5 },
          ],
          hotspot: {
            id: 'fauna-jp-sika',
            title: 'Jeleń Sika (Cervus nippon)',
            subtitle: 'Święty mieszkaniec japońskich ogrodów i parków',
            details:
              'Oswojone jelenie Sika swobodnie spacerują po tradycyjnych ogrodach i parkach Japonii (Nara, Kioto, Miyajima), będąc żywym symbolem harmonii z naturą.',
            worldPos: [-12.6, 1.3, 3.4],
          },
        },
        {
          path: '/models/nature/glTF/ShibaInu.gltf',
          height: 0.78,
          instances: [{ x: 11.4, z: 7.2, rotY: -0.65, anim: ['Idle_2', 'Idle'], phase: 0.8 }],
          hotspot: {
            id: 'fauna-jp-shiba',
            title: 'Shiba Inu — Japoński Pies Narodowy',
            subtitle: 'Skarb Narodowy Japonii · Najstarsza rodzima rasa',
            details:
              'Czujny, elegancki pies towarzyszący spacerowiczom w japońskich parkach i ogrodach od epoki Jōmon.',
            worldPos: [11.4, 0.7, 7.2],
          },
        },
        {
          path: '/models/nature/glTF/Fox.gltf',
          height: 0.88,
          instances: [{ x: -8.6, z: -8.2, rotY: 0.55, anim: ['Idle', 'Idle_2_HeadLow'], phase: 1.2 }],
          hotspot: {
            id: 'fauna-jp-kitsune',
            title: 'Lis Japoński — Kitsune (Vulpes vulpes japonica)',
            subtitle: 'Posłaniec bóstwa Inari w folklorze Japonii',
            details:
              'Zwinny mieszkaniec japońskich zagajników klonowych i wzgórz, w tradycji shintō strzegący świątyń i ogrodów.',
            worldPos: [-8.6, 0.8, -8.2],
          },
        },
      ]
    : isRoyal
      ? [
          {
            path: '/models/nature/glTF/Horse_White.gltf',
            height: 1.98,
            instances: [
              { x: -3.2, z: -22.0, rotY: 0, anim: ['Walk', 'Idle'], phase: 0.2, strollSpanZ: 10.5, strollSpeed: 0.16 },
            ],
            hotspot: {
              id: 'fauna-royal-horse-white',
              title: 'Królewski Wierzchowiec Gwardii (Wielka Stajnia Wersalu)',
              subtitle: 'Akademia Jeździecka Wersalu · Tradycja od 1682 r.',
              details:
                'Wielkie Stajnie Królewskie w Wersalu (Grande Écurie) do dziś kultywują klasyczną sztukę ujeżdżenia na reprezentacyjnych białych koniach wzdłuż barokowych alei.',
              worldPos: [-3.2, 1.8, -22.0],
            },
          },
          {
            path: '/models/nature/glTF/Horse.gltf',
            height: 1.92,
            instances: [{ x: 4.0, z: -18.5, rotY: -0.35, anim: ['Idle_2', 'Idle'], phase: 1.4 }],
            hotspot: {
              id: 'fauna-royal-horse-bay',
              title: 'Koń Paradny Gwardii Królewskiej',
              subtitle: 'Aleja Królewska · Ogrody Wersalu',
              details:
                'Reprezentacyjny wierzchowiec patrolujący główne osie widokowe parku wersalskiego pomiędzy Basenem Apollina a Wielkim Kanałem.',
              worldPos: [4.0, 1.8, -18.5],
            },
          },
        ]
      : [
          {
            path: '/models/nature/glTF/Bull.gltf',
            height: 2.25,
            instances: [{ x: 10.4, z: 2.6, rotY: -1.85, anim: ['Eating', 'Idle'], phase: 0.2 }],
            hotspot: {
              id: 'fauna-forest-bison',
              title: 'Żubr Europejski (Bison bonasus)',
              subtitle: 'Król Puszczy Białowieskiej · Masa do 900 kg',
              details:
                'Najcięższy ssak lądowy Europy, uratowany przed wyginięciem dzięki hodowli w Białowieży. Preferuje śródleśne polany i starodrzewy dębowo-grabowe.',
              worldPos: [10.4, 1.8, 2.6],
            },
          },
          {
            path: '/models/nature/glTF/Stag.gltf',
            height: 2.35,
            instances: [{ x: -9.8, z: -9.6, rotY: 0.65, anim: ['Idle_2', 'Idle'], phase: 0.7 }],
            hotspot: {
              id: 'fauna-forest-stag',
              title: 'Jeleń Szlachetny (Cervus elaphus)',
              subtitle: 'Władca kniei · Poroże zrzucane co roku wiosną',
              details:
                'Majestatyczny mieszkaniec lasów mieszanych i borów strefy umiarkowanej. Podczas jesiennego rykowiska jego głos niesie się na kilka kilometrów po puszczańskich polanach.',
              worldPos: [-9.8, 1.8, -9.6],
            },
          },
          {
            path: '/models/nature/glTF/Deer.gltf',
            height: 1.52,
            instances: [
              { x: -13.2, z: -6.8, rotY: 0.95, anim: ['Eating', 'Idle'], phase: 1.1 },
              { x: -6.4, z: -12.4, rotY: 0.35, anim: ['Idle', 'Eating'], phase: 2.0 },
            ],
            hotspot: {
              id: 'fauna-forest-doe',
              title: 'Łania / Sarna Leśna (Capreolus capreolus)',
              subtitle: 'Płochliwa mieszkanka leśnych polan i młodników',
              details:
                'Żeruje o świcie i zmierzchu na skraju otwartych polan w pobliżu leśnych strumieni, żywiąc się pędami drzew, ziołami i trawą.',
              worldPos: [-11.0, 1.3, -8.5],
            },
          },
          {
            path: '/models/nature/glTF/Wolf.gltf',
            height: 1.22,
            instances: [{ x: -11.4, z: 5.2, rotY: 0.92, anim: ['Idle_2', 'Idle'], phase: 0.5 }],
            hotspot: {
              id: 'fauna-forest-wolf',
              title: 'Wilk Szary (Canis lupus)',
              subtitle: 'Szczytowy drapieżnik Puszczy i Parków Narodowych',
              details:
                'Żyje w rodzinnych watahach regulujących naturalną równowagę populacji jeleniowatych w puszczach Europy (Białowieża) i Ameryki Północnej (Yellowstone, Banff).',
              worldPos: [-11.4, 1.1, 5.2],
            },
          },
          {
            path: '/models/nature/glTF/Fox.gltf',
            height: 0.88,
            instances: [{ x: 4.8, z: -0.6, rotY: -2.15, anim: ['Idle', 'Idle_2_HeadLow'], phase: 1.6 }],
            hotspot: {
              id: 'fauna-forest-fox',
              title: 'Lis Rudy (Vulpes vulpes)',
              subtitle: 'Zwinny łowca nad leśnym strumieniem',
              details:
                'Wykorzystuje niezwykle wyczulony słuch i pole magnetyczne Ziemi do precyzyjnego polowania w wysokiej trawie leśnych polan.',
              worldPos: [4.8, 0.8, -0.6],
            },
          },
        ];

  animalSpecs.forEach((spec) => {
    loadLocalGltf(spec.path)
      .then((gltf) => {
        if (isDisposed()) {
          disposeThreeObjectTree(gltf.scene);
          return;
        }
        spec.instances.forEach((instSpec, idx) => {
          const { wrapper, model } = createNormalizedSkinnedInstance(
            gltf.scene,
            spec.height,
            idx > 0,
            0
          );
          wrapper.position.set(instSpec.x, 0, instSpec.z);
          wrapper.rotation.y = instSpec.rotY;
          animalsGroup.add(wrapper);

          const mixer = new THREE.AnimationMixer(model);
          playPreferredClip(mixer, gltf.animations, instSpec.anim, 0.85, instSpec.phase);
          mixers.push(mixer);
          registerHotspot(wrapper, spec.hotspot);

          if (instSpec.strollSpanZ && instSpec.strollSpeed) {
            strollingAnimals.push({
              wrapper,
              baseX: instSpec.x,
              baseZ: instSpec.z,
              spanZ: instSpec.strollSpanZ,
              speed: instSpec.strollSpeed,
              phase: instSpec.phase,
            });
          }
        });
      })
      .catch((err) => console.warn(`[GardenPark:${theme}] ${spec.path} load warning:`, err));
  });

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();

  // Spacerowicze / turyści 3D z lokalnych modeli Kenney Mini Characters (.glb SkinnedMesh, ścisły limit instancji!)
  const visitorsGroup = new THREE.Group();
  scene.add(visitorsGroup);
  const animatedVisitorCleanups: (() => void)[] = [];
  const strollingVisitors: {
    wrapper: THREE.Group;
    x0: number;
    z0: number;
    x1: number;
    z1: number;
    speed: number;
    phase: number;
  }[] = [];

  const visitorSpecs: {
    key: CharacterAssetKey;
    x0: number;
    z0: number;
    x1: number;
    z1: number;
    speed: number;
    phase: number;
    clip: 'walk' | 'idle';
    rotY?: number;
  }[] = isRoyal
    ? [
        { key: 'female-a', x0: -4.2, z0: 14, x1: -4.2, z1: 42, speed: 0.24, phase: 0.0, clip: 'walk' },
        { key: 'male-a', x0: 4.2, z0: 40, x1: 4.2, z1: 15, speed: 0.22, phase: 1.4, clip: 'walk' },
        { key: 'female-c', x0: 14, z0: -3.8, x1: 42, z1: -3.8, speed: 0.21, phase: 2.3, clip: 'walk' },
        { key: 'male-d', x0: -14, z0: 3.6, x1: -40, z1: 3.6, speed: 0.2, phase: 0.8, clip: 'walk' },
        { key: 'female-e', x0: -2.4, z0: -15, x1: -2.4, z1: -40, speed: 0.23, phase: 3.1, clip: 'walk' },
        { key: 'male-f', x0: 12.6, z0: 11.8, x1: 12.6, z1: 11.8, speed: 0, phase: 0.4, clip: 'idle', rotY: -2.35 },
        { key: 'female-b', x0: -12.4, z0: 12.2, x1: -12.4, z1: 12.2, speed: 0, phase: 1.9, clip: 'idle', rotY: 2.2 },
        { key: 'male-c', x0: 2.8, z0: 22, x1: 2.8, z1: 46, speed: 0.19, phase: 4.2, clip: 'walk' },
      ]
    : isJapanese
      ? [
          { key: 'female-b', x0: -15, z0: 14, x1: -11, z1: -10, speed: 0.18, phase: 0.3, clip: 'walk' },
          { key: 'male-b', x0: -12, z0: 17, x1: 12, z1: 14, speed: 0.19, phase: 1.7, clip: 'walk' },
          { key: 'female-d', x0: 16, z0: 12, x1: 15, z1: -12, speed: 0.17, phase: 2.8, clip: 'walk' },
          { key: 'male-e', x0: -8.8, z0: 9.2, x1: -8.8, z1: 9.2, speed: 0, phase: 0.5, clip: 'idle', rotY: 0.72 },
          { key: 'female-f', x0: 11.6, z0: 8.4, x1: 11.6, z1: 8.4, speed: 0, phase: 1.3, clip: 'idle', rotY: -0.95 },
          { key: 'male-g', x0: -5, z0: 18, x1: 9, z1: 16, speed: 0.2, phase: 3.9, clip: 'walk' },
        ]
      : [
          { key: 'male-c', x0: -16, z0: 13, x1: 8, z1: 11, speed: 0.19, phase: 0.4, clip: 'walk' },
          { key: 'female-a', x0: 10, z0: 14, x1: -12, z1: 16, speed: 0.18, phase: 2.1, clip: 'walk' },
          { key: 'worker', x0: -7.5, z0: 9.5, x1: -7.5, z1: 9.5, speed: 0, phase: 0.8, clip: 'idle', rotY: 0.45 },
          { key: 'female-e', x0: 14.2, z0: 8.6, x1: 14.2, z1: 8.6, speed: 0, phase: 1.6, clip: 'idle', rotY: -1.1 },
        ];

  visitorSpecs.slice(0, MAX_ANIMATED_CHARACTERS_PER_SCENE).forEach((spec, idx) => {
    spawnAnimatedCharacterInstance(spec.key, {
      heightMeters: 1.72 + (idx % 3) * 0.05,
      clipPreference: spec.clip,
      timeScale: spec.clip === 'walk' ? 0.92 : 0.75,
      phaseOffset: spec.phase,
    })
      .then((spawn) => {
        if (isDisposed()) {
          spawn.disposeAnimation();
          return;
        }
        spawn.wrapper.position.set(spec.x0, 0, spec.z0);
        if (spec.rotY !== undefined) {
          spawn.wrapper.rotation.y = spec.rotY;
        }
        visitorsGroup.add(spawn.wrapper);
        mixers.push(spawn.mixer);
        animatedVisitorCleanups.push(spawn.disposeAnimation);
        if (spec.speed > 0) {
          strollingVisitors.push({
            wrapper: spawn.wrapper,
            x0: spec.x0,
            z0: spec.z0,
            x1: spec.x1,
            z1: spec.z1,
            speed: spec.speed,
            phase: spec.phase,
          });
        }
      })
      .catch((err) => console.warn(`[GardenPark:${theme}] character ${spec.key} warning:`, err));
  });

  ctx.onCleanup(() => {
    for (const fn of animatedVisitorCleanups) fn();
    animatedVisitorCleanups.length = 0;
  });

  return (dt, elapsed) => {
    skyDome.uniforms.uTime.value = elapsed;
    if (waterUniforms) {
      waterUniforms.uTime.value = elapsed;
    }
    for (let i = 0; i < fountainJets.length; i++) {
      const s = 0.92 + Math.sin(elapsed * 5.2 + i) * 0.1;
      fountainJets[i].scale.set(1, s, 1);
    }
    for (let i = 0; i < mixers.length; i++) {
      mixers[i].update(dt);
    }
    for (let i = 0; i < strollingAnimals.length; i++) {
      const st = strollingAnimals[i];
      const ang = elapsed * st.speed + st.phase;
      const nz = st.baseZ + Math.sin(ang) * st.spanZ;
      const vz = Math.cos(ang) * st.spanZ;
      st.wrapper.position.set(st.baseX, 0, nz);
      st.wrapper.rotation.y = vz >= 0 ? 0 : Math.PI;
    }
    for (let i = 0; i < strollingVisitors.length; i++) {
      const v = strollingVisitors[i];
      const ang = elapsed * v.speed + v.phase;
      const t = 0.5 + 0.5 * Math.sin(ang);
      const dirSign = Math.cos(ang) >= 0 ? 1 : -1;
      const px = v.x0 + (v.x1 - v.x0) * t;
      const pz = v.z0 + (v.z1 - v.z0) * t;
      const dx = (v.x1 - v.x0) * dirSign;
      const dz = (v.z1 - v.z0) * dirSign;
      v.wrapper.position.set(px, 0, pz);
      v.wrapper.rotation.y = Math.atan2(dx, dz);
    }

    const camMode = getCamPreset();
    const orb = getOrbit();

    if (camMode === 'alley') {
      if (isRoyal) {
        // Niski spacer wzdłuż parterów kwiatowych ku fontannie
        camPos.set(14 + orb.yaw * 10, Math.max(2.0, 3.6 + orb.pitch * 4), 26 + orb.distOffset * 0.3);
        camTarget.set(0, 2.2, 0);
      } else if (isJapanese) {
        camPos.set(-14 + orb.yaw * 10, Math.max(2.2, 4.2 + orb.pitch * 4), 16 + orb.distOffset * 0.3);
        camTarget.set(4, 1.8, -2);
      } else {
        camPos.set(-11 + orb.yaw * 10, Math.max(2.0, 3.4 + orb.pitch * 4), 17 + orb.distOffset * 0.3);
        camTarget.set(3, 2.5, -6);
      }
    } else if (camMode === 'aerial') {
      const a = 0.42 + orb.yaw;
      const d = Math.max(32, 54 + orb.distOffset * 0.5);
      camPos.set(Math.sin(a) * d, Math.max(16, 30 + orb.pitch * 14), Math.cos(a) * d);
      camTarget.set(0, 2, -2);
    } else {
      // Domyślny, całkowicie czysty, filmowy kadr ogrodu / parku
      const baseAngle = isRoyal ? 0.0 : isJapanese ? 0.18 : 0.12;
      const a = baseAngle + orb.yaw * 0.7;
      const d = Math.max(18, (isRoyal ? 34 : 26) + orb.distOffset * 0.35);
      camPos.set(Math.sin(a) * d, Math.max(3.0, (isRoyal ? 8.2 : 6.8) + orb.pitch * 8), Math.cos(a) * d);
      camTarget.set(0, 2.0, isRoyal ? -4 : -3);
    }

    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  };
}
