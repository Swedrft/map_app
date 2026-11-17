import * as THREE from 'three';
import {
  createAnimatedWaterMesh,
  createNormalizedSkinnedInstance,
  createSkyDome,
  loadLocalGltf,
} from './sceneExplorerAssets';
import type { ExplorerHotspotInfo, SceneBuilderContext } from './sceneExplorerBuilders';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import { buildCachedNatureInstancedMeshes, NatureInstancePlacement } from '../utils/natureGlbCache';
import { buildCachedPolarInstancedMeshes, PolarInstancePlacement } from '../utils/polarGlbCache';

export type PolarSceneRegion = 'arctic' | 'antarctica';

function createSnowGroundTexture(isAntarctica: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = isAntarctica ? '#d7e3ee' : '#e2ecf5';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 360; i++) {
    const px = Math.abs((Math.sin(i * 17.3) * 43758.5) % 1) * 512;
    const py = Math.abs((Math.sin(i * 63.7) * 19341.3) % 1) * 512;
    const r = 14 + (i % 5) * 11;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(255,255,255,0.34)' : 'rgba(148,176,204,0.22)');
    g.addColorStop(1, 'rgba(226,236,245,0)');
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

/**
 * Dedykowana scena polarna w SceneExplorerMode (z klikalnymi kartami z polskiej Wikipedii!):
 * - arctic (Arktyka — Svalbard / Grenlandia / Nunavut):
 *   lokalne modele .glb igloo z public/models/polar/ (InstancedMesh, Box3 -> y = 0),
 *   animowane psy zaprzęgowe Arktyki (/models/nature/glTF/Husky.gltf) i skały (/models/nature/Rocks.glb).
 * - antarctica (Antarktyda — Polska Stacja Polarna im. H. Arctowskiego):
 *   pawilon PAN „Samolot”, moduł badawczy, latarnia Point Thomas, Zatoka Admiralicji i bazaltowe skały (.glb)
 *   — ZERO igloo, ZERO niedźwiedzi polarnych i ZERO prymitywnych pingwinów!
 */
export function buildPolarScene(
  ctx: SceneBuilderContext,
  region: PolarSceneRegion,
  placeName?: string
): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed, onCleanup } = ctx;
  const isArctic = region === 'arctic';

  const fogColor = isArctic ? 0x9ec0db : 0xa9c7de;
  const fogDensity = 0.0042;
  scene.background = new THREE.Color(fogColor);
  scene.fog = new THREE.FogExp2(fogColor, fogDensity);

  const sunDir = isArctic
    ? new THREE.Vector3(-0.52, 0.22, -0.82).normalize()
    : new THREE.Vector3(0.45, 0.28, -0.85).normalize();

  scene.add(new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.4));
  const polarSun = new THREE.DirectionalLight(0xfff5e4, 2.05);
  polarSun.position.copy(sunDir).multiplyScalar(180);
  scene.add(polarSun);
  const iceRim = new THREE.DirectionalLight(0x7dd3fc, 0.85);
  iceRim.position.set(90, 48, 95);
  scene.add(iceRim);

  const skyDome = createSkyDome({
    zenithColor: isArctic ? 0x0f2d52 : 0x163d6b,
    midSkyColor: isArctic ? 0x457b9d : 0x5d8fb8,
    horizonColor: isArctic ? 0xdbeafe : 0xe0eef8,
    groundColor: 0x3a556e,
    sunDirection: sunDir,
    sunColor: 0xfff3d4,
    sunIntensity: 0.9,
    horizonSharpness: 4.0,
    addHighClouds: true,
    radius: 820,
  });
  scene.add(skyDome.mesh);

  // Równa pokrywa śnieżna w centrum (y = 0, zero lewitowania igloo i obiektów) + lodowata zatoka w tle
  const snowTex = createSnowGroundTexture(!isArctic);
  const snowGeo = new THREE.CircleGeometry(360, 64);
  snowGeo.rotateX(-Math.PI / 2);
  const snowGround = new THREE.Mesh(
    snowGeo,
    new THREE.MeshStandardMaterial({ map: snowTex, roughness: 0.86, metalness: 0.05 })
  );
  scene.add(snowGround);

  // Lodowata zatoka polarna / fiord za obozem (woda GLSL z refleksem nieba)
  const bayGeo = new THREE.PlaneGeometry(420, 180);
  bayGeo.rotateX(-Math.PI / 2);
  const bay = createAnimatedWaterMesh({
    geometry: bayGeo,
    deepColor: 0x0a2e4a,
    shallowColor: 0x1a5375,
    skyReflectColor: 0xcbe5f8,
    sunDirection: sunDir,
    sunColor: 0xfff3d4,
    waveScale: 0.24,
    waveSpeed: 0.95,
    fogColor,
    fogDensity,
  });
  bay.mesh.position.set(0, 0.05, -112);
  scene.add(bay.mesh);

  const mixers: THREE.AnimationMixer[] = [];
  // Lekkie animacje InstancedMesh (kołysanie pingwinów na Antarktydzie / oddech morsów w Arktyce — ZERO alokacji w pętli!)
  const animatedInstGroups: {
    meshes: THREE.InstancedMesh[];
    specs: PolarInstancePlacement[];
    waddleAmp: number;
    bobAmp: number;
    speed: number;
  }[] = [];
  const animDummy = new THREE.Object3D();

  onCleanup(() => {
    for (const m of mixers) {
      m.stopAllAction();
      m.uncacheRoot(m.getRoot());
    }
    mixers.length = 0;
  });

  if (isArctic) {
    // ARKTYKA: lokalne modele .glb igloo z public/models/polar/ (InstancedMesh, Box3 -> y = 0!)
    const iglooGroup = new THREE.Group();
    scene.add(iglooGroup);

    const iglooPlacements: PolarInstancePlacement[] = [
      { key: 'iglooDetailed', x: -7.5, y: 0, z: -3.5, rotY: 0.55, heightMeters: 4.2 },
      { key: 'iglooClassic', x: 7.2, y: 0, z: -2.0, rotY: -0.65, heightMeters: 3.4 },
      { key: 'iglooDetailed', x: 1.2, y: 0, z: -13.5, rotY: 0.15, heightMeters: 4.5 },
      { key: 'iglooClassic', x: -16.5, y: 0, z: -10.5, rotY: 0.95, heightMeters: 3.5 },
      { key: 'iglooClassic', x: 16.0, y: 0, z: -11.0, rotY: -1.05, heightMeters: 3.6 },
    ];

    buildCachedPolarInstancedMeshes(iglooPlacements, 12)
      .then((built) => {
        if (isDisposed()) {
          built.meshes.forEach((m) => m.dispose());
          return;
        }
        for (const m of built.meshes) {
          iglooGroup.add(m);
        }
        registerHotspot(iglooGroup, {
          id: 'polar-arctic-igloo',
          title: 'Igloo — Arktyczne Schronienie Inuitów',
          subtitle: placeName || 'Arktyka · Svalbard / Grenlandia / Nunavut',
          details:
            'Kopułowe schronienie ze sprasowanych bloków śniegu. Dzięki właściwościom izolacyjnym uwięzionego powietrza temperatura wewnątrz bywa nawet o 40°C wyższa niż na zewnątrz.',
          worldPos: [0, 2.5, -5],
          wikipediaTitle: 'Igloo',
        });
      })
      .catch((err) => console.warn('[Polar:Arctic] Igloo GLB load warning:', err));

    // Stado morsów arktycznych (Walrus by Poly by Google - 5T7nIjx9ekP.glb, InstancedMesh na brzegu fiordu, y = 0)
    const walrusGroup = new THREE.Group();
    scene.add(walrusGroup);
    const walrusPlacements: PolarInstancePlacement[] = [
      { key: 'walrus', x: -8.5, y: 0, z: -21.5, rotY: 0.45, heightMeters: 1.55 },
      { key: 'walrus', x: -4.2, y: 0, z: -23.0, rotY: -0.35, heightMeters: 1.72 },
      { key: 'walrus', x: 5.8, y: 0, z: -21.0, rotY: 0.9, heightMeters: 1.48 },
      { key: 'walrus', x: 9.6, y: 0, z: -23.5, rotY: -0.8, heightMeters: 1.66 },
      { key: 'walrus', x: 13.4, y: 0, z: -19.8, rotY: -1.35, heightMeters: 1.42 },
      { key: 'walrus', x: -12.6, y: 0, z: -19.2, rotY: 1.15, heightMeters: 1.38 },
      { key: 'walrus', x: 1.2, y: 0, z: -24.2, rotY: 0.12, heightMeters: 1.62 },
    ];
    buildCachedPolarInstancedMeshes(walrusPlacements, 12)
      .then((built) => {
        if (isDisposed()) {
          built.meshes.forEach((m) => m.dispose());
          return;
        }
        for (const m of built.meshes) {
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          walrusGroup.add(m);
        }
        animatedInstGroups.push({
          meshes: built.meshes,
          specs: walrusPlacements,
          waddleAmp: 0.025,
          bobAmp: 0.02,
          speed: 1.35,
        });
        registerHotspot(walrusGroup, {
          id: 'polar-arctic-walrus',
          title: 'Mors Arktyczny (Odobenus rosmarus)',
          subtitle: 'Stado nad brzegiem fiordu · Svalbard / Grenlandia',
          details:
            'Potężny ssak płetwonogi Arktyki osiągający do 1,5 tony masy ciała. Charakterystyczne ciosy z kości słoniowej służą morsom do wciągania się na kry lodowe oraz obrony na arktycznych plażach.',
          worldPos: [2, 1.5, -22],
          wikipediaTitle: 'Mors_arktyczny',
        });
      })
      .catch((err) => console.warn('[Polar:Arctic] Walrus GLB load warning:', err));

    // Animowane lokalne psy zaprzęgowe Arktyki (/models/nature/glTF/Husky.gltf × 3)
    const huskyGroup = new THREE.Group();
    scene.add(huskyGroup);
    loadLocalGltf('/models/nature/glTF/Husky.gltf')
      .then((gltf) => {
        if (isDisposed()) {
          disposeThreeObjectTree(gltf.scene);
          return;
        }
        const huskyInfo: ExplorerHotspotInfo = {
          id: 'polar-arctic-husky',
          title: 'Siberian Husky — Pies Zaprzęgowy Arktyki',
          subtitle: 'Arktyczne ekspedycje polarne · Odporność do -50°C',
          details:
            'Wytrzymałe psy zaprzęgowe o gęstym dwuwarstwowym podszerstku, od stuleci towarzyszące mieszkańcom Arktyki i ekspedycjom polarnym na Svalbardzie, Grenlandii i w Nunavut.',
          worldPos: [-2.5, 0.9, 4.5],
          wikipediaTitle: 'Siberian_husky',
        };

        const specs = [
          { x: -2.4, z: 4.2, rotY: 0.55, h: 0.95, anim: 'Idle_2', phase: 0.2 },
          { x: 2.8, z: 3.4, rotY: -0.75, h: 0.92, anim: 'Idle', phase: 1.1 },
          { x: -10.5, z: 2.2, rotY: 1.1, h: 0.9, anim: 'Eating', phase: 1.9 },
        ];
        specs.forEach((sp, idx) => {
          const { wrapper, model } = createNormalizedSkinnedInstance(gltf.scene, sp.h, idx > 0, 0);
          wrapper.position.set(sp.x, 0, sp.z);
          wrapper.rotation.y = sp.rotY;
          huskyGroup.add(wrapper);

          const mixer = new THREE.AnimationMixer(model);
          const clip =
            gltf.animations.find((c) => c.name.toLowerCase() === sp.anim.toLowerCase()) ||
            gltf.animations[0];
          if (clip) {
            const act = mixer.clipAction(clip);
            act.play();
            act.time = sp.phase % Math.max(0.1, clip.duration);
          }
          mixers.push(mixer);
          registerHotspot(wrapper, huskyInfo);
        });
      })
      .catch((err) => console.warn('[Polar:Arctic] Husky.gltf load warning:', err));

    // Arktyczne głazy tundrowe z /models/nature/Rocks.glb (InstancedMesh)
    const rockSpecs: NatureInstancePlacement[] = [
      { packKey: 'rocks', variantIndex: 0, x: -21, y: -0.1, z: -4, rotY: 0.5, heightMeters: 3.2, widthRatio: 1.3 },
      { packKey: 'rocks', variantIndex: 1, x: 22, y: -0.1, z: -6, rotY: 1.8, heightMeters: 3.6, widthRatio: 1.25 },
      { packKey: 'rocks', variantIndex: 2, x: -14, y: -0.1, z: -22, rotY: 2.3, heightMeters: 4.4, widthRatio: 1.4 },
      { packKey: 'rocks', variantIndex: 3, x: 15, y: -0.1, z: -24, rotY: 0.9, heightMeters: 4.0, widthRatio: 1.35 },
      { packKey: 'rocks', variantIndex: 4, x: -12, y: -0.08, z: 6, rotY: 1.4, heightMeters: 1.6, widthRatio: 1.2 },
      { packKey: 'rocks', variantIndex: 1, x: 13, y: -0.08, z: 5, rotY: 2.7, heightMeters: 1.5, widthRatio: 1.2 },
    ];
    buildCachedNatureInstancedMeshes(rockSpecs, 16)
      .then((res) => {
        if (isDisposed()) {
          res.meshes.forEach((m) => m.dispose());
          return;
        }
        res.meshes.forEach((m) => scene.add(m));
      })
      .catch((err) => console.warn('[Polar:Arctic] Rocks.glb load warning:', err));

    setLiveHud({
      phaseLabel: 'Arktyka — Osada Igloo i Stado Morsów 3D',
      metric1Label: 'Temperatura',
      metric1Val: '-18°C',
      metric2Label: 'Modele .glb',
      metric2Val: 'Igloo (×2) · Morsy · Psy Husky',
      metric3Label: 'Szerokość',
      metric3Val: '78°N · Arktyka',
    });
  } else {
    // ANTARKTYDA: Polska Stacja Antarktyczna im. H. Arctowskiego (ZERO igloo, ZERO niedźwiedzi polarnych, ZERO prymitywnych pingwinów!)
    const stationGroup = new THREE.Group();
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5, metalness: 0.15 });
    const slateMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.55,
      roughness: 0.18,
      metalness: 0.8,
    });

    // Pawilon główny „Samolot” na słupkach kotwiących w wiecznej zmarzlinie (y = 0)
    const mainHall = new THREE.Mesh(new THREE.BoxGeometry(22, 5.4, 9.2), yellowMat);
    mainHall.position.set(-4, 3.3, -6);
    stationGroup.add(mainHall);
    const hallWin = new THREE.Mesh(new THREE.BoxGeometry(22.2, 1.5, 9.4), glassMat);
    hallWin.position.set(-4, 3.8, -6);
    stationGroup.add(hallWin);
    const hallRoof = new THREE.Mesh(new THREE.BoxGeometry(22.8, 0.7, 9.8), slateMat);
    hallRoof.position.set(-4, 6.2, -6);
    stationGroup.add(hallRoof);
    for (const sx of [-12, -4, 4]) {
      for (const sz of [-9.5, -2.5]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 0.6), slateMat);
        leg.position.set(sx, 0.45, sz);
        stationGroup.add(leg);
      }
    }

    // Czerwony moduł laboratoryjny PAN
    const labBox = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.2, 6.2), redMat);
    labBox.position.set(-22, 2.1, -12);
    stationGroup.add(labBox);

    // Biało-czerwona latarnia morska Point Thomas nad Zatoką Admiralicji
    const lhBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.7, 5.2, 14),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
    );
    lhBase.position.set(16, 2.6, -16);
    stationGroup.add(lhBase);
    const lhBand = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.4, 2.6, 14), redMat);
    lhBand.position.set(16, 6.5, -16);
    stationGroup.add(lhBand);
    const lhLamp = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 14, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    lhLamp.position.set(16, 8.6, -16);
    stationGroup.add(lhLamp);

    scene.add(stationGroup);

    registerHotspot(mainHall, {
      id: 'polar-antarctica-station',
      title: 'Polska Stacja Antarktyczna im. Henryka Arctowskiego',
      subtitle: 'Polska Akademia Nauk · Wyspa Króla Jerzego (62°S)',
      details:
        'Całoroczna stacja badawcza PAN działająca nieprzerwanie od 1977 roku nad Zatoką Admiralicji. Prowadzi badania klimatyczne, oceanograficzne, glacjologiczne i ekologiczne Antarktyki.',
      worldPos: [-4, 4, -6],
      wikipediaTitle: 'Polska_Stacja_Antarktyczna_im._Henryka_Arctowskiego',
    });

    registerHotspot(lhBase, {
      id: 'polar-antarctica-lighthouse',
      title: 'Latarnia Morska Point Thomas · Zatoka Admiralicji',
      subtitle: 'Wyspa Króla Jerzego · Szetlandy Południowe',
      details:
        'Charakterystyczna biało-czerwona latarnia nawigacyjna naprowadzająca statki zaopatrzeniowe i ekspedycyjne wpływające do Zatoki Admiralicji.',
      worldPos: [16, 6, -16],
      wikipediaTitle: 'Wyspa_Króla_Jerzego',
    });

    // Naturalne bazaltowe skały wybrzeża z /models/nature/Rocks.glb (InstancedMesh)
    const antRocks: NatureInstancePlacement[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.25;
      const r = 19 + (i % 4) * 7.5;
      const rx = Math.cos(a) * r;
      const rz = Math.sin(a) * r - 10;
      if (rz > 6 && rx > -14 && rx < 18) continue;
      antRocks.push({
        packKey: 'rocks',
        variantIndex: i % 5,
        x: rx,
        y: -0.1,
        z: rz,
        rotY: i * 1.1,
        heightMeters: 2.2 + (i % 4) * 1.1,
        widthRatio: 1.35,
      });
    }
    buildCachedNatureInstancedMeshes(antRocks, 20)
      .then((res) => {
        if (isDisposed()) {
          res.meshes.forEach((m) => m.dispose());
          return;
        }
        res.meshes.forEach((m) => scene.add(m));
      })
      .catch((err) => console.warn('[Polar:Antarctica] Rocks.glb load warning:', err));

    // Kolonia pingwinów antarktycznych (Penguin by Poly by Google - fBXvsC6pe_V.glb, InstancedMesh, y = 0 — ZERO igloo i ZERO morsów!)
    const penguinGroup = new THREE.Group();
    scene.add(penguinGroup);
    const penguinPlacements: PolarInstancePlacement[] = [
      // Pierwszy plan — kolonia przy ścieżce do Zatoki Admiralicji (nie zasłania kamery!)
      { key: 'penguin', x: -7.2, y: 0, z: 3.4, rotY: 0.45, heightMeters: 0.98 },
      { key: 'penguin', x: -5.4, y: 0, z: 4.8, rotY: 0.85, heightMeters: 0.92 },
      { key: 'penguin', x: -3.2, y: 0, z: 5.2, rotY: -0.3, heightMeters: 1.04 },
      { key: 'penguin', x: -1.1, y: 0, z: 4.1, rotY: 0.15, heightMeters: 0.95 },
      { key: 'penguin', x: 1.6, y: 0, z: 5.5, rotY: -0.65, heightMeters: 1.02 },
      { key: 'penguin', x: 3.8, y: 0, z: 4.2, rotY: -0.25, heightMeters: 0.88 },
      { key: 'penguin', x: 5.6, y: 0, z: 5.8, rotY: -0.9, heightMeters: 0.96 },
      { key: 'penguin', x: 8.2, y: 0, z: 3.6, rotY: -1.2, heightMeters: 1.05 },
      // Druga grupa bliżej brzegu Zatoki Admiralicji i latarni Point Thomas
      { key: 'penguin', x: 9.8, y: 0, z: -2.2, rotY: 2.4, heightMeters: 0.94 },
      { key: 'penguin', x: 11.4, y: 0, z: -4.1, rotY: 2.1, heightMeters: 1.0 },
      { key: 'penguin', x: 13.0, y: 0, z: -6.5, rotY: -2.5, heightMeters: 0.91 },
      { key: 'penguin', x: 8.4, y: 0, z: -8.2, rotY: 1.8, heightMeters: 0.98 },
      { key: 'penguin', x: 10.6, y: 0, z: -10.4, rotY: 2.9, heightMeters: 1.06 },
      { key: 'penguin', x: 12.8, y: 0, z: -12.6, rotY: -2.1, heightMeters: 0.89 },
      // Trzecia grupa przy zachodnim brzegu stacji
      { key: 'penguin', x: -10.8, y: 0, z: 1.8, rotY: 0.7, heightMeters: 0.96 },
      { key: 'penguin', x: -12.4, y: 0, z: 3.5, rotY: 1.1, heightMeters: 1.02 },
      { key: 'penguin', x: -14.2, y: 0, z: -0.8, rotY: 0.4, heightMeters: 0.93 },
      { key: 'penguin', x: -8.8, y: 0, z: -16.2, rotY: 2.8, heightMeters: 1.01 },
      { key: 'penguin', x: -5.4, y: 0, z: -18.5, rotY: 3.0, heightMeters: 0.95 },
      { key: 'penguin', x: -1.8, y: 0, z: -19.2, rotY: -2.7, heightMeters: 1.04 },
      { key: 'penguin', x: 2.4, y: 0, z: -18.0, rotY: -2.9, heightMeters: 0.92 },
      { key: 'penguin', x: 5.8, y: 0, z: -19.4, rotY: 2.6, heightMeters: 0.99 },
      { key: 'penguin', x: -14.6, y: 0, z: -15.8, rotY: 2.3, heightMeters: 0.97 },
      { key: 'penguin', x: 19.2, y: 0, z: -9.5, rotY: -1.8, heightMeters: 0.95 },
    ];
    buildCachedPolarInstancedMeshes(penguinPlacements, 32)
      .then((built) => {
        if (isDisposed()) {
          built.meshes.forEach((m) => m.dispose());
          return;
        }
        for (const m of built.meshes) {
          m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          penguinGroup.add(m);
        }
        animatedInstGroups.push({
          meshes: built.meshes,
          specs: penguinPlacements,
          waddleAmp: 0.095,
          bobAmp: 0.035,
          speed: 3.4,
        });
        registerHotspot(penguinGroup, {
          id: 'polar-antarctica-penguins',
          title: 'Kolonia Pingwinów Antarktycznych (Pygoscelis)',
          subtitle: 'ASPA 128 · Wyspa Króla Jerzego · Zatoka Admiralicji',
          details:
            'W sąsiedztwie Polskiej Stacji Antarktycznej im. H. Arctowskiego gniazdują tysiące pingwinów Adeli, białobrewych (Gentoo) i maskowych. Obszar objęty jest ścisłą ochroną ASPA 128.',
          worldPos: [0, 1.0, 4.5],
          wikipediaTitle: 'Pingwiny',
        });
      })
      .catch((err) => console.warn('[Polar:Antarctica] Penguin GLB load warning:', err));

    setLiveHud({
      phaseLabel: 'Antarktyda — Stacja Arctowskiego i Kolonia Pingwinów',
      metric1Label: 'Temperatura',
      metric1Val: '-7°C',
      metric2Label: 'Fauna 3D .glb',
      metric2Val: 'Kolonia 24 pingwinów · ASPA 128',
      metric3Label: 'Szerokość',
      metric3Val: '62°S · Antarktyka',
    });
  }

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();

  return (dt, elapsed) => {
    skyDome.uniforms.uTime.value = elapsed;
    bay.uniforms.uTime.value = elapsed;
    for (let i = 0; i < mixers.length; i++) {
      mixers[i].update(dt);
    }
    for (let g = 0; g < animatedInstGroups.length; g++) {
      const grp = animatedInstGroups[g];
      const { meshes, specs, waddleAmp, bobAmp, speed } = grp;
      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        const ph = elapsed * speed + i * 1.15;
        const swayZ = Math.sin(ph) * waddleAmp;
        const bobY = Math.abs(Math.sin(ph)) * bobAmp;
        const sy = sp.heightMeters;
        const sxz = sp.heightMeters * (sp.widthRatio ?? 1.0);
        animDummy.position.set(sp.x, (sp.y ?? 0) + bobY, sp.z);
        animDummy.rotation.set(0, sp.rotY, swayZ);
        animDummy.scale.set(sxz, sy, sxz);
        animDummy.updateMatrix();
        for (let m = 0; m < meshes.length; m++) {
          meshes[m].setMatrixAt(i, animDummy.matrix);
        }
      }
      for (let m = 0; m < meshes.length; m++) {
        meshes[m].instanceMatrix.needsUpdate = true;
      }
    }

    const camMode = getCamPreset();
    const orb = getOrbit();

    if (camMode === 'closeup') {
      if (isArctic) {
        camPos.set(-14 + orb.yaw * 10, Math.max(2.0, 3.6 + orb.pitch * 4), 11 + orb.distOffset * 0.3);
        camTarget.set(-2, 1.8, -4);
      } else {
        camPos.set(16 + orb.yaw * 10, Math.max(2.2, 4.4 + orb.pitch * 4), 12 + orb.distOffset * 0.3);
        camTarget.set(-4, 3.0, -7);
      }
    } else if (camMode === 'aerial') {
      const a = 0.35 + orb.yaw;
      const d = Math.max(28, 46 + orb.distOffset * 0.45);
      camPos.set(Math.sin(a) * d, Math.max(14, 24 + orb.pitch * 12), Math.cos(a) * d - 6);
      camTarget.set(0, 2, -8);
    } else {
      // Domyślny, całkowicie czysty kadr polarny (zero przesłaniania!)
      const a = 0.14 + orb.yaw * 0.7;
      const d = Math.max(18, 25 + orb.distOffset * 0.35);
      camPos.set(Math.sin(a) * d, Math.max(2.8, 6.2 + orb.pitch * 7), Math.cos(a) * d + 2);
      camTarget.set(0, 2.2, -6);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  };
}
