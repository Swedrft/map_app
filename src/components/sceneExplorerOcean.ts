import * as THREE from 'three';
import type { ExplorerHotspotInfo, SceneBuilderContext } from './sceneExplorerBuilders';
import {
  buildCachedOceanInstancedMeshes,
  createCachedOceanHeroMesh,
  createCachedSkinnedOceanCreature,
  loadOceanStaticAsset,
  OceanInstancePlacement,
  OceanModelKey,
} from '../utils/oceanGlbCache';
import { buildCachedNatureInstancedMeshes, NatureInstancePlacement } from '../utils/natureGlbCache';

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function createSandSeabedTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  // Ciepły koralowy piasek z falistymi zmarszczkami prądów morskich i subtelną kaustyką
  ctx.fillStyle = '#d4c39a';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 8) {
    const ripple = Math.sin((y / 512) * Math.PI * 12);
    ctx.fillStyle = ripple > 0 ? 'rgba(255, 250, 232, 0.14)' : 'rgba(138, 120, 86, 0.12)';
    ctx.fillRect(0, y, 512, 4);
  }

  for (let i = 0; i < 280; i++) {
    const px = hash01(i + 3) * 512;
    const py = hash01(i + 17) * 512;
    const r = 8 + (i % 5) * 8;
    const g = ctx.createRadialGradient(px, py, 1, px, py, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(175, 238, 248, 0.18)' : 'rgba(155, 136, 98, 0.16)');
    g.addColorStop(1, 'rgba(212, 195, 154, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(12, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAbyssalBasaltTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#090f1a';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 380; i++) {
    const px = hash01(i + 11) * 512;
    const py = hash01(i + 29) * 512;
    const r = 8 + (i % 6) * 10;
    const g = ctx.createRadialGradient(px, py, 2, px, py, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(28, 43, 66, 0.35)' : 'rgba(4, 8, 16, 0.45)');
    g.addColorStop(1, 'rgba(9, 15, 26, 0)');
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

function createSoftParticleTexture(innerRgba: string, outerRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerRgba);
  g.addColorStop(1, outerRgba);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface OrbitSwimmerEntry {
  obj: THREE.Object3D;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  baseY: number;
  bobAmp: number;
  speed: number;
  phase: number;
  dir: number;
  yawOffset: number;
  wiggleAmp: number;
}

/**
 * 1. WIELKA RAFA KORALOWA 3D (100% lokalne modele z public/models/ocean/*.glb)
 * - Jasna, turkusowo-błękitna woda, FogExp2, światło z góry z promieniami słonecznymi i planktonem
 * - Koralowce, ukwiały, wodorosty, małże i jeżowce przez InstancedMesh na y = 0
 * - Animowane ławice ryb Quaternius + Blowfish InstancedMesh + Żółw zielony + Ośmiornica + Wieloryb
 * - Klikalność wszystkich gatunków (Raycaster -> polska Wikipedia)
 */
export function buildCoralReefScene(ctx: SceneBuilderContext): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed, onCleanup } = ctx;

  // Atmosfera płytkiej, nasłonecznionej rafy tropikalnej (turkusowo-błękitna mgła podwodna)
  const fogColor = 0x0b6c8c;
  scene.background = new THREE.Color(0x095e7d);
  scene.fog = new THREE.FogExp2(fogColor, 0.0085);

  // Podwodne oświetlenie kierunkowe z góry (promienie słońca przez taflę) + odbicie od jasnego piasku
  scene.add(new THREE.HemisphereLight(0x88f3ff, 0x165e73, 1.75));
  const overheadSun = new THREE.DirectionalLight(0xe8fbff, 2.35);
  overheadSun.position.set(35, 130, -25);
  scene.add(overheadSun);
  const causticBounce = new THREE.DirectionalLight(0x5eead4, 0.8);
  causticBounce.position.set(-45, 28, 55);
  scene.add(causticBounce);

  // Podwodna kopuła gradientowa (jasny turkusowy sufit u tafli -> głębszy błękit przy horyzoncie)
  const waterDomeUniforms = { uTime: { value: 0.0 } };
  const waterDomeMat = new THREE.ShaderMaterial({
    uniforms: waterDomeUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -0.2, 1.0);
        vec3 deepCol = vec3(0.035, 0.34, 0.48);
        vec3 midCol = vec3(0.06, 0.50, 0.65);
        vec3 topCol = vec3(0.38, 0.88, 0.96);
        vec3 col = mix(deepCol, midCol, smoothstep(-0.1, 0.25, h));
        col = mix(col, topCol, smoothstep(0.25, 0.95, h));
        // Delikatne słoneczne fale załamania na tafli nad głową
        float ripple = sin(vDir.x * 22.0 + uTime * 1.1) * cos(vDir.z * 22.0 - uTime * 0.9);
        col += vec3(0.14, 0.22, 0.24) * smoothstep(0.55, 0.98, h) * (0.5 + 0.5 * ripple);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const waterDome = new THREE.Mesh(new THREE.SphereGeometry(260, 28, 18), waterDomeMat);
  scene.add(waterDome);

  // Piaszczyste dno morskie — idealnie płaskie y = 0 w strefie rafy (r < 42), łagodne wydmy w oddali!
  const sandGeo = new THREE.PlaneGeometry(420, 420, 48, 48);
  const sPos = sandGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const yPlane = sPos.getY(i);
    const zWorld = -yPlane;
    const r = Math.hypot(x, zWorld);
    let h = 0;
    if (r > 42) {
      const m = Math.min(1, (r - 42) / 52);
      h = m * (Math.sin(x * 0.045) * Math.cos(zWorld * 0.045) * 3.4 + Math.sin(x * 0.09) * 1.1);
    }
    sPos.setZ(i, h);
  }
  sandGeo.computeVertexNormals();
  const sandTex = createSandSeabedTexture();
  const seabed = new THREE.Mesh(
    sandGeo,
    new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.92, metalness: 0.02 })
  );
  seabed.rotation.x = -Math.PI / 2;
  scene.add(seabed);

  // Miękkie, półprzezroczyste kurtyny promieni słonecznych w GLSL (zero pełnych stożków!)
  const sunShaftUniforms = { uTime: { value: 0.0 } };
  const sunShaftMat = new THREE.ShaderMaterial({
    uniforms: sunShaftUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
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
        float edge = sin(vUv.x * 3.14159);
        float vertical = smoothstep(0.0, 0.35, vUv.y) * (1.0 - smoothstep(0.75, 1.0, vUv.y));
        float streak = 0.55 + 0.45 * sin(vUv.x * 16.0 + uTime * 0.7);
        float alpha = edge * edge * vertical * streak * 0.14;
        gl_FragColor = vec4(0.56, 0.94, 1.0, alpha);
      }
    `,
  });
  const shaftGeo = new THREE.PlaneGeometry(24, 58);
  const shaftSpecs: [number, number, number][] = [
    [-22, -16, 0.3],
    [-4, -22, -0.2],
    [18, -14, 0.5],
    [6, -6, 1.1],
    [-14, 4, -0.6],
  ];
  for (const [sx, sz, rotY] of shaftSpecs) {
    const shaft = new THREE.Mesh(shaftGeo, sunShaftMat);
    shaft.position.set(sx, 28, sz);
    shaft.rotation.set(0, rotY, 0.14);
    scene.add(shaft);
  }

  // Delikatne cząsteczki planktonu i bąbelków w 1 draw callu (THREE.Points)
  const planktonCount = 260;
  const planktonPositions = new Float32Array(planktonCount * 3);
  const planktonSpeeds = new Float32Array(planktonCount);
  for (let i = 0; i < planktonCount; i++) {
    planktonPositions[i * 3] = (hash01(i + 1) - 0.5) * 90;
    planktonPositions[i * 3 + 1] = 1.5 + hash01(i + 11) * 30;
    planktonPositions[i * 3 + 2] = (hash01(i + 23) - 0.5) * 90;
    planktonSpeeds[i] = 0.45 + hash01(i + 37) * 0.75;
  }
  const planktonGeo = new THREE.BufferGeometry();
  planktonGeo.setAttribute('position', new THREE.BufferAttribute(planktonPositions, 3));
  const planktonTex = createSoftParticleTexture('rgba(224,250,255,0.85)', 'rgba(125,211,252,0.0)');
  const planktonPoints = new THREE.Points(
    planktonGeo,
    new THREE.PointsMaterial({
      map: planktonTex,
      size: 0.48,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(planktonPoints);

  // KONTENERY NA LOKALNE MODELE .GLB Z public/models/ocean/
  const reefFloraGroup = new THREE.Group();
  const faunaGroup = new THREE.Group();
  scene.add(reefFloraGroup, faunaGroup);

  // A) KORALOWCE, UKWIAŁY, WODOROSTY, MAŁŻE I JEŻOWCE NA DNIE (y = 0, InstancedMesh, limit 84 instancje!)
  // Czysty korytarz kamer na froncie (z > 14, -22 < x < 18), aby żaden koral nie zasłaniał startowego kadru!
  const reefPlacements: OceanInstancePlacement[] = [];
  const inReefCamCorridor = (x: number, z: number) => z > 13 && x > -22 && x < 20;

  const coralKeys: OceanModelKey[] = ['coralPoly', 'orangeCoral', 'coralBranchA', 'coralBranchB'];
  for (let i = 0; i < 34; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = 4.5 + Math.sqrt(i / 34) * 34;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 3;
    if (inReefCamCorridor(x, z)) continue;
    const key = coralKeys[i % coralKeys.length];
    reefPlacements.push({
      key,
      x,
      y: 0,
      z,
      rotY: hash01(i + 5) * Math.PI * 2,
      sizeMeters: key === 'coralBranchA' || key === 'coralBranchB' ? 4.2 + (i % 3) * 1.1 : 3.2 + (i % 4) * 0.9,
    });
  }

  // Ukwiały i roślinność morska (Anemone, Sea anemone, Seaweed, Kelp)
  const plantKeys: OceanModelKey[] = ['anemoneA', 'anemoneB', 'seaweed', 'kelp'];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 + hash01(i + 19) * 0.22;
    const r = 6 + (i % 5) * 6.2;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 3;
    if (inReefCamCorridor(x, z)) continue;
    const key = plantKeys[i % plantKeys.length];
    reefPlacements.push({
      key,
      x,
      y: 0,
      z,
      rotY: hash01(i + 29) * Math.PI * 2,
      sizeMeters: key === 'kelp' ? 5.8 + (i % 3) * 1.4 : key === 'seaweed' ? 3.8 + (i % 3) * 0.9 : 2.3 + (i % 3) * 0.65,
    });
  }

  // Małże (Clam) i Jeżowce (Sea Urchin) w piaszczystej lagunie na y = 0
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.35;
    const r = 5 + (i % 3) * 6.5;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r - 2;
    if (inReefCamCorridor(x, z)) continue;
    const isClam = i % 2 === 0;
    reefPlacements.push({
      key: isClam ? 'clam' : 'seaUrchin',
      x,
      y: 0,
      z,
      rotY: i * 1.1,
      sizeMeters: isClam ? 1.85 + (i % 2) * 0.45 : 1.15 + (i % 3) * 0.25,
    });
  }

  buildCachedOceanInstancedMeshes(reefPlacements, 'bottom', 84)
    .then(({ meshes }) => {
      if (isDisposed()) {
        meshes.forEach((m) => m.dispose());
        return;
      }
      meshes.forEach((m) => reefFloraGroup.add(m));
      registerHotspot(reefFloraGroup, {
        id: 'ocean-reef-corals',
        title: 'Ogród Koralowy, Ukwiały i Wodorosty',
        subtitle: 'Wielka Rafa Koralowa · Morze Koralowe (UNESCO)',
        details:
          'Ponad 400 gatunków koralowców madreporowych, ukwiałów, przydaczni i glonów morskich tworzy największą strukturę zbudowaną przez organizmy żywe na Ziemi.',
        worldPos: [0, 2, -4],
        wikipediaTitle: 'Wielka_Rafa_Koralowa',
      });
    })
    .catch((err) => console.warn('[CoralReef] flora GLB warning:', err));

  // B) PŁYWAJĄCE GATUNKI RAFOWE (animowane SkinnedMesh + InstancedMesh + Hero GLB)
  const mixers: THREE.AnimationMixer[] = [];
  const swimmers: OrbitSwimmerEntry[] = [];
  onCleanup(() => {
    for (const m of mixers) {
      m.stopAllAction();
      m.uncacheRoot(m.getRoot());
    }
    mixers.length = 0;
  });

  const spawnAnimatedFishGroup = (
    key: OceanModelKey,
    count: number,
    sizeMeters: number,
    radiusRange: [number, number],
    yRange: [number, number],
    speedBase: number,
    dir: number,
    hotspot: ExplorerHotspotInfo
  ) => {
    for (let i = 0; i < count; i++) {
      createCachedSkinnedOceanCreature(key, sizeMeters * (0.85 + (i % 3) * 0.14))
        .then((res) => {
          if (!res) return;
          if (isDisposed()) return;
          faunaGroup.add(res.wrapper);

          const mixer = new THREE.AnimationMixer(res.model);
          const clip =
            res.animations.find((c) => c.name.toLowerCase().includes('swim')) || res.animations[0];
          if (clip) {
            const act = mixer.clipAction(clip);
            act.setEffectiveTimeScale(0.9 + (i % 3) * 0.15);
            act.play();
            act.time = (i * 0.7) % Math.max(0.1, clip.duration);
          }
          mixers.push(mixer);
          registerHotspot(res.wrapper, hotspot);

          const r = radiusRange[0] + (i / Math.max(1, count - 1)) * (radiusRange[1] - radiusRange[0]);
          const by = yRange[0] + ((i * 3) % Math.max(1, count)) * ((yRange[1] - yRange[0]) / Math.max(1, count));
          swimmers.push({
            obj: res.wrapper,
            centerX: (i % 3 - 1) * 3.2,
            centerZ: -3 + (i % 2) * 2.5,
            radiusX: r,
            radiusZ: r * 0.82,
            baseY: Math.max(3.2, by),
            bobAmp: 0.45 + (i % 3) * 0.15,
            speed: speedBase + (i % 4) * 0.04,
            phase: (i / count) * Math.PI * 2,
            dir,
            yawOffset: 0,
            wiggleAmp: 0.08,
          });
        })
        .catch((err) => console.warn(`[CoralReef] ${key} load warning:`, err));
    }
  };

  spawnAnimatedFishGroup(
    'clownfish',
    6,
    1.15,
    [6.5, 13.5],
    [3.4, 7.2],
    0.34,
    1,
    {
      id: 'ocean-reef-clownfish',
      title: 'Błazenek okoniowy (Amphiprion ocellaris)',
      subtitle: 'Symbioza z ukwiałami morskimi · Rafa tropikalna',
      details:
        'Charakterystyczne pomarańczowo-białe ryby rafowe odporne na jad parzydełek ukwiałów, w których znajdują bezpieczne schronienie przed drapieżnikami.',
      worldPos: [6, 5, 0],
      wikipediaTitle: 'Błazenek_okoniowy',
    }
  );

  spawnAnimatedFishGroup(
    'reefFish',
    7,
    1.25,
    [9.0, 17.5],
    [5.0, 10.5],
    0.38,
    -1,
    {
      id: 'ocean-reef-tropical-school',
      title: 'Ławica tropikalnych ryb rafowych',
      subtitle: 'Ponad 1 500 gatunków ryb na Wielkiej Rafie Koralowej',
      details:
        'Zsynchronizowane ławice ryb rafowych patrolują jasne, płytkie wody bogate w tlen i plankton, chroniąc się przed drapieżnikami dzięki wspólnemu manewrowaniu.',
      worldPos: [0, 8, -4],
      wikipediaTitle: 'Wielka_Rafa_Koralowa',
    }
  );

  spawnAnimatedFishGroup(
    'lionfish',
    4,
    1.75,
    [8.0, 15.0],
    [4.2, 8.2],
    0.2,
    1,
    {
      id: 'ocean-reef-lionfish',
      title: 'Skrzydlica ognista (Pterois volitans)',
      subtitle: 'Drapieżnik raf koralowych · Jadowite promienie płetw',
      details:
        'Efektowna ryba rafowa o wachlarzowatych płetwach piersiowych i kontrastowym ubarwieniu ostrzegawczym, polująca o zmierzchu na drobne skorupiaki i ryby.',
      worldPos: [-8, 6, -4],
      wikipediaTitle: 'Skrzydlica_ognista',
    }
  );

  spawnAnimatedFishGroup(
    'puffer',
    3,
    1.35,
    [7.5, 14.0],
    [4.8, 8.8],
    0.24,
    -1,
    {
      id: 'ocean-reef-puffer',
      title: 'Rozdymka rafowa (Tetraodontidae)',
      subtitle: 'Zdolność nadymania ciała w obliczu zagrożenia',
      details:
        'Ryba rafowa potrafiąca gwałtownie zwiększyć swoją objętość przez nabranie wody, aby zniechęcić drapieżniki. Żywi się głównie bezkręgowcami i skorupiakami.',
      worldPos: [8, 6.5, -6],
      wikipediaTitle: 'Rozdymkowate',
    }
  );

  // InstancedMesh ławicy 18 ryb Blowfish (1 draw call dla całej ławicy!)
  let blowfishInst: THREE.InstancedMesh | null = null;
  const blowfishCount = 18;
  const blowfishSpecs: { r: number; y: number; speed: number; phase: number; sc: number }[] = [];
  for (let i = 0; i < blowfishCount; i++) {
    blowfishSpecs.push({
      r: 11 + (i % 5) * 3.8,
      y: 5.5 + (i % 4) * 1.9,
      speed: 0.25 + (i % 4) * 0.045,
      phase: (i / blowfishCount) * Math.PI * 2,
      sc: 0.95 + (i % 3) * 0.2,
    });
  }
  loadOceanStaticAsset('blowfish', 'center')
    .then((asset) => {
      if (isDisposed() || asset.parts.length === 0) return;
      const part = asset.parts[0];
      blowfishInst = new THREE.InstancedMesh(part.geometry, part.material, blowfishCount);
      faunaGroup.add(blowfishInst);
      registerHotspot(blowfishInst, {
        id: 'ocean-reef-blowfish-school',
        title: 'Ławica najeżek i rozdymek rafowych',
        subtitle: 'Współdzielone InstancedMesh · Wielka Rafa Koralowa',
        details:
          'Spokojne ryby rafowe krążące ponad kolorowymi ogrodami koralowców na głębokości 5–20 metrów.',
        worldPos: [10, 7, -4],
        wikipediaTitle: 'Rozdymkowate',
      });
    })
    .catch((err) => console.warn('[CoralReef] blowfish InstancedMesh warning:', err));

  // Bohaterowie Rafy: Żółw zielony, Ośmiornica i Wieloryb przepływający wysoko pod taflą
  let turtleObj: THREE.Object3D | null = null;
  createCachedOceanHeroMesh('turtle', 4.4, 'center')
    .then((grp) => {
      if (!grp || isDisposed()) return;
      turtleObj = grp;
      faunaGroup.add(grp);
      registerHotspot(grp, {
        id: 'ocean-reef-turtle',
        title: 'Żółw zielony (Chelonia mydas)',
        subtitle: 'Gatunek chroniony · Długowieczność > 80 lat',
        details:
          'Wędruje tysiące kilometrów między żerowiskami traw morskich na Wielkiej Rafie Koralowej a plażami lęgowymi, na których sam przyszedł na świat.',
        worldPos: [-8, 7.5, 4],
        wikipediaTitle: 'Żółw_zielony',
      });
      swimmers.push({
        obj: grp,
        centerX: 0,
        centerZ: -2,
        radiusX: 16.5,
        radiusZ: 13.5,
        baseY: 7.4,
        bobAmp: 0.9,
        speed: 0.16,
        phase: 1.5,
        dir: -1,
        yawOffset: 0,
        wiggleAmp: 0.06,
      });
    })
    .catch((err) => console.warn('[CoralReef] turtle warning:', err));

  createCachedOceanHeroMesh('octopus', 3.2, 'center')
    .then((grp) => {
      if (!grp || isDisposed()) return;
      faunaGroup.add(grp);
      registerHotspot(grp, {
        id: 'ocean-reef-octopus',
        title: 'Ośmiornica rafowa (Octopus cyanea)',
        subtitle: 'Mistrz kamuflażu i inteligencji bezkręgowców',
        details:
          'Znakomicie przystosowana do polowania między koralowcami — potrafi w ułamku sekundy zmieniać barwę oraz fakturę skóry dzięki chromatoforom.',
        worldPos: [11, 3.8, -8],
        wikipediaTitle: 'Ośmiornice',
      });
      swimmers.push({
        obj: grp,
        centerX: 10,
        centerZ: -8,
        radiusX: 5.5,
        radiusZ: 4.5,
        baseY: 3.8,
        bobAmp: 0.65,
        speed: 0.22,
        phase: 0.4,
        dir: 1,
        yawOffset: 0,
        wiggleAmp: 0.12,
      });
    })
    .catch((err) => console.warn('[CoralReef] octopus warning:', err));

  createCachedOceanHeroMesh('whale', 18.0, 'center')
    .then((grp) => {
      if (!grp || isDisposed()) return;
      faunaGroup.add(grp);
      registerHotspot(grp, {
        id: 'ocean-reef-whale',
        title: 'Humbak / Długopłetwiec oceaniczny',
        subtitle: 'Sezonowa migracja wzdłuż Wielkiej Rafy Koralowej',
        details:
          'Każdej zimy południowej (czerwiec–listopad) tysiące humbaków przypływają z wód Antarktyki w ciepłe, osłonięte laguny Wielkiej Rafy Koralowej.',
        worldPos: [0, 20, -24],
        wikipediaTitle: 'Długopłetwiec_oceaniczny',
      });
      swimmers.push({
        obj: grp,
        centerX: 0,
        centerZ: -18,
        radiusX: 34,
        radiusZ: 24,
        baseY: 19.5,
        bobAmp: 1.4,
        speed: 0.1,
        phase: 2.2,
        dir: 1,
        yawOffset: Math.PI / 2,
        wiggleAmp: 0.04,
      });
    })
    .catch((err) => console.warn('[CoralReef] whale warning:', err));

  setLiveHud({
    phaseLabel: 'Nurkowanie nad Wielką Rafą Koralową',
    metric1Label: 'Głębokość',
    metric1Val: '14 m',
    metric2Label: 'Temperatura wody',
    metric2Val: '26.4°C',
    metric3Label: 'Widoczność',
    metric3Val: '32 m',
  });

  // Pre-alokowane obiekty pomocnicze (ZERO alokacji w pętli animate!)
  const dummy = new THREE.Object3D();
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();

  return (dt, elapsed) => {
    waterDomeUniforms.uTime.value = elapsed;
    sunShaftUniforms.uTime.value = elapsed;

    for (let i = 0; i < mixers.length; i++) {
      mixers[i].update(dt);
    }

    // Płynny ruch wszystkich gatunków (zawsze bezpiecznie nad dnem y >= 3.0 i poza kamerą)
    for (let i = 0; i < swimmers.length; i++) {
      const s = swimmers[i];
      const ang = s.phase + elapsed * s.speed * s.dir;
      const nx = s.centerX + Math.cos(ang) * s.radiusX;
      const nz = s.centerZ + Math.sin(ang) * s.radiusZ;
      const ny = s.baseY + Math.sin(elapsed * 1.4 + s.phase) * s.bobAmp;
      const vx = -Math.sin(ang) * s.radiusX * s.dir;
      const vz = Math.cos(ang) * s.radiusZ * s.dir;
      s.obj.position.set(nx, ny, nz);
      s.obj.rotation.set(
        Math.sin(elapsed * 1.6 + s.phase) * 0.05,
        Math.atan2(vx, vz) + s.yawOffset,
        Math.sin(elapsed * 2.4 + s.phase) * s.wiggleAmp
      );
    }

    // Ławica InstancedMesh Blowfish
    if (blowfishInst) {
      for (let i = 0; i < blowfishCount; i++) {
        const b = blowfishSpecs[i];
        const ang = b.phase + elapsed * b.speed;
        const bx = Math.cos(ang) * b.r;
        const bz = Math.sin(ang) * b.r - 3;
        const by = b.y + Math.sin(elapsed * 1.8 + b.phase) * 0.65;
        dummy.position.set(bx, by, bz);
        dummy.rotation.set(0, -ang, Math.sin(elapsed * 2.5 + i) * 0.08);
        dummy.scale.setScalar(b.sc);
        dummy.updateMatrix();
        blowfishInst.setMatrixAt(i, dummy.matrix);
      }
      blowfishInst.instanceMatrix.needsUpdate = true;
    }

    // Delikatny dryf planktonu ku powierzchni
    const pAttr = planktonGeo.attributes.position as THREE.BufferAttribute;
    const arr = pAttr.array as Float32Array;
    for (let i = 0; i < planktonCount; i++) {
      const idx = i * 3;
      let py = arr[idx + 1] + planktonSpeeds[i] * dt * 0.85;
      if (py > 32) py = 1.5;
      arr[idx + 1] = py;
    }
    pAttr.needsUpdate = true;

    const camMode = getCamPreset();
    const orb = getOrbit();
    if (camMode === 'school') {
      const a = 0.55 + orb.yaw;
      const d = Math.max(14, 24 + orb.distOffset * 0.4);
      camPos.set(Math.sin(a) * d, Math.max(3.8, 8.6 + orb.pitch * 6), Math.cos(a) * d - 2);
      camTarget.set(0, 6.2, -3);
    } else if (camMode === 'diver') {
      camPos.set(-14 + orb.yaw * 14, Math.max(3.2, 5.8 + orb.pitch * 5), 22 + orb.distOffset * 0.35);
      if (turtleObj) {
        camTarget.set(turtleObj.position.x * 0.45, Math.max(4.0, turtleObj.position.y * 0.7), turtleObj.position.z * 0.45 - 2);
      } else {
        camTarget.set(0, 5.5, -3);
      }
    } else {
      const a = 0.28 + orb.yaw;
      const d = Math.max(20, 34 + orb.distOffset * 0.45);
      camPos.set(Math.sin(a) * d, Math.max(4.5, 11.2 + orb.pitch * 10), Math.cos(a) * d + 2);
      camTarget.set(0, 5.2, -4);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  };
}

/**
 * 2. RÓW MARIAŃSKI / GŁĘBINY OCEANU (Challenger Deep — 10 935 m)
 * - Bardzo ciemny granat/czerń, gęsta mgła głębinowa FogExp2, zero jasnego nieba i zero koralowców z płytkiej rafy
 * - 100% lokalne modele głębinowe .glb: Żabnica (Angler Fish), Meduzy (InstancedMesh), Kałamarnice olbrzymie (Squid),
 *   Ośmiornice (Octopus), Żeglarz portugalski (Portuguese Man of War), Wieloryb głębinowy (Whale) + bazaltowe skały (.glb)
 * - ZERO prymitywów udających ryby, meduzy czy łódź podwodną!
 * - Bioluminescencyjne światła punktowe + delikatny reflektor skanujący z kamery badawczej
 */
export function buildDeepSeaScene(ctx: SceneBuilderContext): (dt: number, elapsed: number) => void {
  const { scene, camera, registerHotspot, setLiveHud, getCamPreset, getOrbit, isDisposed } = ctx;

  // Bardzo ciemny, głęboki granat/czerń i gęsta mgła głębinowa
  scene.background = new THREE.Color(0x01040b);
  scene.fog = new THREE.FogExp2(0x01050e, 0.0155);

  // Minimalne światło głębinowe + reflektor eksploracyjny sprzężony z kamerą
  scene.add(new THREE.AmbientLight(0x081629, 0.72));
  const abyssRim = new THREE.DirectionalLight(0x164e63, 0.65);
  abyssRim.position.set(-20, 60, 15);
  scene.add(abyssRim);

  const cameraSpotLight = new THREE.PointLight(0x9be7ff, 5.2, 68, 1.3);
  scene.add(cameraSpotLight);

  // Bioluminescencyjne światła punktowe (lampa żabnicy + poświata meduz + żar szczeliny hydrotermalnej)
  const anglerLureLight = new THREE.PointLight(0x38f8ff, 4.5, 28, 1.5);
  scene.add(anglerLureLight);

  const jellyGlowLight = new THREE.PointLight(0xa855f7, 3.4, 38, 1.4);
  jellyGlowLight.position.set(10, 14, -4);
  scene.add(jellyGlowLight);

  const hydrothermalGlow = new THREE.PointLight(0xff5a1f, 3.8, 36, 1.4);
  hydrothermalGlow.position.set(-9, 5.5, -10);
  scene.add(hydrothermalGlow);

  // Rzeźbione bazaltowe dno Rowu Mariańskiego (płaski kanał w centrum y = 0, strome ściany kanionu po bokach)
  const trenchGeo = new THREE.PlaneGeometry(280, 280, 44, 44);
  const fPos = trenchGeo.attributes.position;
  for (let i = 0; i < fPos.count; i++) {
    const x = fPos.getX(i);
    const yPlane = fPos.getY(i);
    const zWorld = -yPlane;
    const absX = Math.abs(x);
    let wall = 0;
    if (absX > 22) {
      wall = Math.pow(absX - 22, 1.18) * 0.62;
    }
    const crag =
      absX > 16
        ? Math.sin(x * 0.14) * Math.cos(zWorld * 0.12) * 2.8 + Math.sin((x + zWorld) * 0.22) * 1.1
        : Math.sin(x * 0.18) * Math.cos(zWorld * 0.16) * 0.35;
    fPos.setZ(i, wall + crag);
  }
  trenchGeo.computeVertexNormals();
  const basaltTex = createAbyssalBasaltTexture();
  const trenchFloor = new THREE.Mesh(
    trenchGeo,
    new THREE.MeshStandardMaterial({
      map: basaltTex,
      color: 0x263449,
      roughness: 0.94,
      metalness: 0.08,
    })
  );
  trenchFloor.rotation.x = -Math.PI / 2;
  scene.add(trenchFloor);

  // Naturalne bazaltowe skały szczeliny hydrotermalnej z lokalnego /models/nature/Rocks.glb (ZERO walców!)
  const basaltRocks: NatureInstancePlacement[] = [
    { packKey: 'rocks', variantIndex: 0, x: -11, y: -0.2, z: -10, rotY: 0.4, heightMeters: 6.5, widthRatio: 1.2 },
    { packKey: 'rocks', variantIndex: 2, x: -7, y: -0.2, z: -13, rotY: 1.9, heightMeters: 5.2, widthRatio: 1.3 },
    { packKey: 'rocks', variantIndex: 4, x: -14, y: -0.2, z: -6, rotY: 2.6, heightMeters: 4.6, widthRatio: 1.25 },
    { packKey: 'rocks', variantIndex: 1, x: 14, y: -0.2, z: -12, rotY: 0.9, heightMeters: 5.8, widthRatio: 1.3 },
    { packKey: 'rocks', variantIndex: 3, x: 18, y: -0.2, z: -3, rotY: 2.1, heightMeters: 4.8, widthRatio: 1.2 },
    { packKey: 'rocks', variantIndex: 0, x: -18, y: -0.2, z: 6, rotY: 1.3, heightMeters: 4.2, widthRatio: 1.25 },
  ];
  const ventRockGroup = new THREE.Group();
  scene.add(ventRockGroup);
  buildCachedNatureInstancedMeshes(basaltRocks, 12)
    .then(({ meshes }) => {
      if (isDisposed()) {
        meshes.forEach((m) => m.dispose());
        return;
      }
      meshes.forEach((m) => {
        // Ciemny bazalt + subtelny ciepły poblask od szczeliny hydrotermalnej
        const rawMat = Array.isArray(m.material) ? m.material[0] : m.material;
        const darkBasalt = rawMat.clone();
        darkBasalt.userData.__sharedCacheAsset = false;
        if (darkBasalt instanceof THREE.MeshStandardMaterial) {
          darkBasalt.color.setHex(0x1f2937);
          darkBasalt.emissive.setHex(0x431407);
          darkBasalt.emissiveIntensity = 0.25;
          darkBasalt.roughness = 0.92;
        }
        m.material = darkBasalt;
        ventRockGroup.add(m);
      });
      registerHotspot(ventRockGroup, {
        id: 'abyss-hydrothermal-fissure',
        title: 'Szczelina Hydrotermalna Rowu Mariańskiego',
        subtitle: 'Głębokość 10 935 m · Temperatura wyziewów > 380°C',
        details:
          'Wyloty gorącej, bogatej w minerały wody geotermalnej na bazaltowym dnie strefy hadalnej utrzymują unikalne ekosystemy chemosyntetyzujące bez dostępu światła słonecznego.',
        worldPos: [-9, 4, -10],
        wikipediaTitle: 'Rów_Mariański',
      });
    })
    .catch((err) => console.warn('[DeepSea] basalt rocks warning:', err));

  // Śnieg morski (marine snow) + unoszący się mineralny pył hydrotermalny w 1 THREE.Points (zero sfer/dodekaedrów!)
  const snowCount = 320;
  const snowPos = new Float32Array(snowCount * 3);
  const snowVel = new Float32Array(snowCount);
  for (let i = 0; i < snowCount; i++) {
    const isPlume = i < 70;
    snowPos[i * 3] = isPlume ? -9 + (hash01(i + 1) - 0.5) * 8 : (hash01(i + 2) - 0.5) * 90;
    snowPos[i * 3 + 1] = isPlume ? 1.5 + hash01(i + 7) * 20 : 1.0 + hash01(i + 13) * 34;
    snowPos[i * 3 + 2] = isPlume ? -10 + (hash01(i + 19) - 0.5) * 8 : (hash01(i + 23) - 0.5) * 90;
    snowVel[i] = isPlume ? 1.8 + hash01(i + 31) * 1.4 : -(0.22 + hash01(i + 37) * 0.32);
  }
  const snowGeo = new THREE.BufferGeometry();
  snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
  const snowTex = createSoftParticleTexture('rgba(165,243,252,0.75)', 'rgba(14,116,144,0.0)');
  const marineSnow = new THREE.Points(
    snowGeo,
    new THREE.PointsMaterial({
      map: snowTex,
      size: 0.42,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(marineSnow);

  // KONTENER NA LOKALNE STWORZENIA GŁĘBINOWE .GLB Z public/models/ocean/
  const abyssFaunaGroup = new THREE.Group();
  scene.add(abyssFaunaGroup);

  const swimmers: OrbitSwimmerEntry[] = [];
  let heroAnglerObj: THREE.Object3D | null = null;

  // 1) ŻABNICA GŁĘBINOWA (Angler Fish by Anonymous - 85n5_RiSeSf.glb × 3) z bioluminescencją!
  const anglerInfo: ExplorerHotspotInfo = {
    id: 'abyss-anglerfish',
    title: 'Żabnica Głębinowa (Melanocetus johnsonii)',
    subtitle: 'Strefa batypelagiczna i abisalna · Bioluminescencyjna przynęta',
    details:
      'Kultowy drapieżnik głębin oceanicznych wykorzystujący świetlny wabik (esca) zamieszkały przez symbiotyczne bakterie bioluminescencyjne do przyciągania ofiar w absolutnych ciemnościach.',
    worldPos: [0, 10, 0],
    wikipediaTitle: 'Żabnicokształtne',
  };
  const anglerConfigs = [
    { cx: 0, cz: -3, rx: 11.5, rz: 8.5, y: 10.2, speed: 0.22, phase: 0.4, dir: 1, sz: 4.8 },
    { cx: -6, cz: -10, rx: 14.0, rz: 10.0, y: 14.2, speed: 0.18, phase: 2.5, dir: -1, sz: 3.9 },
    { cx: 8, cz: -6, rx: 13.0, rz: 9.5, y: 7.2, speed: 0.2, phase: 4.3, dir: 1, sz: 3.6 },
  ];
  anglerConfigs.forEach((cfg, idx) => {
    createCachedOceanHeroMesh('anglerFish', cfg.sz, 'center', {
      emissiveHex: 0x0e7490,
      emissiveIntensity: 0.32,
    })
      .then((grp) => {
        if (!grp || isDisposed()) return;
        if (idx === 0) heroAnglerObj = grp;
        abyssFaunaGroup.add(grp);
        registerHotspot(grp, anglerInfo);
        swimmers.push({
          obj: grp,
          centerX: cfg.cx,
          centerZ: cfg.cz,
          radiusX: cfg.rx,
          radiusZ: cfg.rz,
          baseY: cfg.y,
          bobAmp: 0.9,
          speed: cfg.speed,
          phase: cfg.phase,
          dir: cfg.dir,
          yawOffset: Math.PI / 2,
          wiggleAmp: 0.08,
        });
      })
      .catch((err) => console.warn('[DeepSea] anglerFish warning:', err));
  });

  // 2) RÓJ BIOLUMINESCENCYJNYCH MEDUZ GŁĘBINOWYCH (Jellyfish by Poly by Google - dA5osnS0Rzj.glb w InstancedMesh!)
  let jellyfishInst: THREE.InstancedMesh | null = null;
  const jellyCount = 14;
  const jellySpecs: { r: number; y: number; speed: number; phase: number; sc: number }[] = [];
  for (let i = 0; i < jellyCount; i++) {
    jellySpecs.push({
      r: 8.5 + (i % 5) * 4.8,
      y: 6.5 + (i % 6) * 2.8,
      speed: 0.07 + (i % 3) * 0.025,
      phase: (i / jellyCount) * Math.PI * 2,
      sc: 2.3 + (i % 3) * 0.75,
    });
  }
  loadOceanStaticAsset('jellyfish', 'center')
    .then((asset) => {
      if (isDisposed() || asset.parts.length === 0) return;
      const part = asset.parts[0];
      const bioMat = part.material.clone();
      bioMat.userData.__sharedCacheAsset = false;
      if (bioMat instanceof THREE.MeshStandardMaterial) {
        bioMat.emissive = new THREE.Color(0x38bdf8);
        bioMat.emissiveIntensity = 0.65;
        bioMat.transparent = true;
        bioMat.opacity = 0.84;
        bioMat.side = THREE.DoubleSide;
        bioMat.needsUpdate = true;
      }
      jellyfishInst = new THREE.InstancedMesh(part.geometry, bioMat, jellyCount);
      const bioPalette = [
        new THREE.Color('#22d3ee'),
        new THREE.Color('#c084fc'),
        new THREE.Color('#34d399'),
        new THREE.Color('#f472b6'),
      ];
      for (let i = 0; i < jellyCount; i++) {
        jellyfishInst.setColorAt(i, bioPalette[i % bioPalette.length]);
      }
      if (jellyfishInst.instanceColor) jellyfishInst.instanceColor.needsUpdate = true;
      abyssFaunaGroup.add(jellyfishInst);
      registerHotspot(jellyfishInst, {
        id: 'abyss-jellyfish',
        title: 'Meduzy Bioluminescencyjne Strefy Hadalnej',
        subtitle: 'Ciśnienie > 1 080 atmosfer · 0% światła słonecznego',
        details:
          'Głębinowe meduzy i żebropławy wytwarzają zimne światło chemiczne (lucyferyna) służące do komunikacji, kamuflażu i odstraszania drapieżników w Głębi Challengera.',
        worldPos: [10, 14, -4],
        wikipediaTitle: 'Meduza',
      });
    })
    .catch((err) => console.warn('[DeepSea] jellyfish InstancedMesh warning:', err));

  // 3) KAŁAMARNICA OLBRZYMIA (Squid by Poly by Google - aOY1Ae28E9k.glb × 3)
  const squidInfo: ExplorerHotspotInfo = {
    id: 'abyss-giant-squid',
    title: 'Kałamarnica Olbrzymia (Architeuthis dux)',
    subtitle: 'Tajemniczy głowonóg głębin oceanu · Oczy średnicy 25 cm',
    details:
      'Jeden z największych bezkręgowców na Ziemi, polujący w mrocznych głębinach oceanów. Ogromne oczy pozwalają mu wykrywać najsłabsze rozbłyski bioluminescencji.',
    worldPos: [-12, 12, -8],
    wikipediaTitle: 'Kałamarnica_olbrzymia',
  };
  [
    { cx: -6, cz: -8, rx: 16, rz: 12, y: 12.5, speed: 0.19, phase: 1.1, dir: -1, sz: 8.8 },
    { cx: 10, cz: -12, rx: 15, rz: 11, y: 16.5, speed: 0.16, phase: 3.6, dir: 1, sz: 7.4 },
    { cx: 0, cz: -14, rx: 19, rz: 14, y: 8.8, speed: 0.15, phase: 5.0, dir: -1, sz: 6.8 },
  ].forEach((cfg) => {
    createCachedOceanHeroMesh('squid', cfg.sz, 'center', {
      emissiveHex: 0x7c2d12,
      emissiveIntensity: 0.28,
    })
      .then((grp) => {
        if (!grp || isDisposed()) return;
        abyssFaunaGroup.add(grp);
        registerHotspot(grp, squidInfo);
        swimmers.push({
          obj: grp,
          centerX: cfg.cx,
          centerZ: cfg.cz,
          radiusX: cfg.rx,
          radiusZ: cfg.rz,
          baseY: cfg.y,
          bobAmp: 1.1,
          speed: cfg.speed,
          phase: cfg.phase,
          dir: cfg.dir,
          yawOffset: 0,
          wiggleAmp: 0.06,
        });
      })
      .catch((err) => console.warn('[DeepSea] squid warning:', err));
  });

  // 4) OŚMIORNICA GŁĘBINOWA (Octopus by jeremy - 6KQsV8qo5E0.glb × 2) przy szczelinie hydrotermalnej
  const abyssOctoInfo: ExplorerHotspotInfo = {
    id: 'abyss-octopus',
    title: 'Ośmiornica Głębinowa (Grimpoteuthis / Dumbo)',
    subtitle: 'Przystosowana do ekstremalnego ciśnienia hydrostatycznego',
    details:
      'Głębinowe ośmiornice przemierzają bazaltowe dno oceanu w poszukiwaniu wieloszczetów i skorupiaków żyjących w pobliżu źródeł geotermalnych.',
    worldPos: [-6, 5.5, -8],
    wikipediaTitle: 'Ośmiornice',
  };
  [
    { cx: -6, cz: -7, rx: 5.5, rz: 4.5, y: 5.2, speed: 0.18, phase: 0.6, dir: 1, sz: 3.4 },
    { cx: 11, cz: -9, rx: 6.0, rz: 4.8, y: 5.8, speed: 0.15, phase: 3.1, dir: -1, sz: 3.0 },
  ].forEach((cfg) => {
    createCachedOceanHeroMesh('octopus', cfg.sz, 'center', {
      emissiveHex: 0x312e81,
      emissiveIntensity: 0.36,
    })
      .then((grp) => {
        if (!grp || isDisposed()) return;
        abyssFaunaGroup.add(grp);
        registerHotspot(grp, abyssOctoInfo);
        swimmers.push({
          obj: grp,
          centerX: cfg.cx,
          centerZ: cfg.cz,
          radiusX: cfg.rx,
          radiusZ: cfg.rz,
          baseY: cfg.y,
          bobAmp: 0.75,
          speed: cfg.speed,
          phase: cfg.phase,
          dir: cfg.dir,
          yawOffset: 0,
          wiggleAmp: 0.1,
        });
      })
      .catch((err) => console.warn('[DeepSea] octopus warning:', err));
  });

  // 5) RURKOPŁAW / ŻEGLARZ PORTUGALSKI (Portuguese Man of War by Anonymous - b8iaC-cquYj.glb × 2)
  createCachedOceanHeroMesh('manOfWar', 4.6, 'center', {
    emissiveHex: 0x7e22ce,
    emissiveIntensity: 0.45,
    transparentOpacity: 0.88,
  })
    .then((grp) => {
      if (!grp || isDisposed()) return;
      abyssFaunaGroup.add(grp);
      registerHotspot(grp, {
        id: 'abyss-man-of-war',
        title: 'Kolonia Rurkopławów / Żeglarz Portugalski',
        subtitle: 'Bioluminescencyjny organizm kolonijny oceanu',
        details:
          'Rurkopławy to fascynujące kolonie wyspecjalizowanych zooidów o długich, półprzezroczystych czułkach dryfujących w toni oceanicznej.',
        worldPos: [12, 16, -2],
        wikipediaTitle: 'Żeglarz_portugalski',
      });
      swimmers.push({
        obj: grp,
        centerX: 11,
        centerZ: -4,
        radiusX: 7.5,
        radiusZ: 6.5,
        baseY: 15.5,
        bobAmp: 1.2,
        speed: 0.08,
        phase: 0.8,
        dir: 1,
        yawOffset: 0,
        wiggleAmp: 0.09,
      });
    })
    .catch((err) => console.warn('[DeepSea] manOfWar warning:', err));

  // 6) KASZALOT / WIELORYB GŁĘBINOWY (Whale by sirkitree - fo1MBzTFRZ3.glb) jako ciemna sylwetka w górnej toni
  createCachedOceanHeroMesh('whale', 20.0, 'center', {
    colorTintHex: 0x475569,
    emissiveHex: 0x0c4a6e,
    emissiveIntensity: 0.16,
  })
    .then((grp) => {
      if (!grp || isDisposed()) return;
      abyssFaunaGroup.add(grp);
      registerHotspot(grp, {
        id: 'abyss-sperm-whale',
        title: 'Kaszalot Spermacetowy (Physeter macrocephalus)',
        subtitle: 'Rekordzista nurkowania ssaków (> 2 200 m głębokości)',
        details:
          'Największy zębowiec świata, schodzący w mroczne głębiny oceanu w poszukiwaniu kałamarnic olbrzymich i posługujący się potężną echolokacją.',
        worldPos: [0, 24, -22],
        wikipediaTitle: 'Kaszalot_spermacetowy',
      });
      swimmers.push({
        obj: grp,
        centerX: 0,
        centerZ: -16,
        radiusX: 28,
        radiusZ: 20,
        baseY: 23.0,
        bobAmp: 1.4,
        speed: 0.085,
        phase: 2.0,
        dir: 1,
        yawOffset: Math.PI / 2,
        wiggleAmp: 0.03,
      });
    })
    .catch((err) => console.warn('[DeepSea] whale warning:', err));

  setLiveHud({
    phaseLabel: 'Eksploracja Głębi Challengera',
    metric1Label: 'Głębokość',
    metric1Val: '10 928 m',
    metric2Label: 'Ciśnienie',
    metric2Val: '1 086 bar',
    metric3Label: 'Temperatura',
    metric3Val: '1.8°C',
  });

  // Pre-alokowane zmienne (ZERO alokacji w pętli animate!)
  const dummy = new THREE.Object3D();
  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  let hudAccum = 0;

  return (dt, elapsed) => {
    // Ruch wszystkich stworzeń głębinowych
    for (let i = 0; i < swimmers.length; i++) {
      const s = swimmers[i];
      const ang = s.phase + elapsed * s.speed * s.dir;
      const nx = s.centerX + Math.cos(ang) * s.radiusX;
      const nz = s.centerZ + Math.sin(ang) * s.radiusZ;
      const ny = s.baseY + Math.sin(elapsed * 1.15 + s.phase) * s.bobAmp;
      const vx = -Math.sin(ang) * s.radiusX * s.dir;
      const vz = Math.cos(ang) * s.radiusZ * s.dir;
      s.obj.position.set(nx, ny, nz);
      s.obj.rotation.set(
        Math.sin(elapsed * 1.2 + s.phase) * 0.05,
        Math.atan2(vx, vz) + s.yawOffset,
        Math.sin(elapsed * 2.0 + s.phase) * s.wiggleAmp
      );
    }

    // Bioluminescencyjna lampa żabnicy podąża za głównym osobnikiem i subtelnie pulsuje
    if (heroAnglerObj) {
      anglerLureLight.position.set(
        heroAnglerObj.position.x,
        heroAnglerObj.position.y + 1.2,
        heroAnglerObj.position.z
      );
    } else {
      anglerLureLight.position.set(0, 11, -3);
    }
    anglerLureLight.intensity = 3.8 + Math.sin(elapsed * 3.1) * 1.2;
    hydrothermalGlow.intensity = 3.2 + Math.sin(elapsed * 2.4) * 0.9;

    // Pulsowanie bioluminescencyjnych meduz w InstancedMesh
    if (jellyfishInst) {
      for (let i = 0; i < jellyCount; i++) {
        const j = jellySpecs[i];
        const ang = j.phase + elapsed * j.speed;
        const pulse = 0.88 + Math.sin(elapsed * 2.3 + i) * 0.14;
        dummy.position.set(
          Math.cos(ang) * j.r,
          j.y + Math.sin(elapsed * 1.2 + i) * 1.1,
          Math.sin(ang) * j.r - 6
        );
        dummy.rotation.set(Math.sin(elapsed * 0.8 + i) * 0.12, ang, Math.cos(elapsed * 0.7 + i) * 0.1);
        dummy.scale.set(j.sc * pulse, (j.sc / pulse), j.sc * pulse);
        dummy.updateMatrix();
        jellyfishInst.setMatrixAt(i, dummy.matrix);
      }
      jellyfishInst.instanceMatrix.needsUpdate = true;
    }

    // Dryf śniegu morskiego i pióropusza mineralnego bez alokacji
    const spAttr = snowGeo.attributes.position as THREE.BufferAttribute;
    const sArr = spAttr.array as Float32Array;
    for (let i = 0; i < snowCount; i++) {
      const idx = i * 3;
      let py = sArr[idx + 1] + snowVel[i] * dt;
      if (snowVel[i] > 0 && py > 24) py = 1.5;
      else if (snowVel[i] < 0 && py < 1.0) py = 33.0;
      sArr[idx + 1] = py;
    }
    spAttr.needsUpdate = true;

    const camMode = getCamPreset();
    const orb = getOrbit();
    if (camMode === 'vent') {
      camPos.set(14 + orb.yaw * 14, Math.max(4.5, 10.5 + orb.pitch * 8), 14 + orb.distOffset * 0.35);
      camTarget.set(-6, 5.8, -9);
    } else if (camMode === 'viewport') {
      const driftX = Math.sin(elapsed * 0.18) * 6.5;
      const driftY = 10.8 + Math.sin(elapsed * 0.35) * 1.4;
      camPos.set(driftX, Math.max(4.5, driftY + orb.pitch * 5), 22 + orb.distOffset * 0.3);
      camTarget.set(driftX * 0.3 + orb.yaw * 12, driftY - 1.2 + orb.pitch * 6, -8);
    } else {
      const a = 0.22 + orb.yaw;
      const d = Math.max(18, 30 + orb.distOffset * 0.45);
      camPos.set(Math.sin(a) * d, Math.max(5.5, 12.2 + orb.pitch * 10), Math.cos(a) * d + 2);
      camTarget.set(0, 9.5, -5);
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);
    cameraSpotLight.position.copy(camPos);

    hudAccum += dt;
    if (hudAccum > 0.25) {
      hudAccum = 0;
      const depth = Math.round(10935 - camPos.y * 0.9);
      setLiveHud({
        phaseLabel: 'Skanowanie dna Rowu Mariańskiego',
        metric1Label: 'Głębokość',
        metric1Val: `${depth.toLocaleString('pl-PL')} m`,
        metric2Label: 'Ciśnienie',
        metric2Val: `${Math.round(depth * 0.0994)} bar`,
        metric3Label: 'Temperatura',
        metric3Val: '1.8°C',
      });
    }
  };
}
