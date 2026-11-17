import * as THREE from 'three';

/**
 * Scala kilka prymitywów BufferGeometry (z transformacjami) w jedną lekką geometrię
 * dla THREE.InstancedMesh (1 draw call zamiast kilkudziesięciu).
 */
export function mergeSimpleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    if (!g.attributes.normal) g.computeVertexNormals();
    totalVerts += g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  let offset = 0;

  for (const g of nonIndexed) {
    const pos = g.attributes.position.array as Float32Array;
    const norm = g.attributes.normal.array as Float32Array;
    positions.set(pos, offset * 3);
    normals.set(norm, offset * 3);
    offset += g.attributes.position.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return merged;
}

function createDetailedGiraffeGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Tułów pochylony lekko ku tyłowi
  const body = new THREE.BoxGeometry(1.0, 1.15, 2.2);
  body.rotateX(-0.14);
  body.translate(0, 2.55, 0);
  parts.push(body);
  // 4 smukłe nogi
  for (const [lx, lz] of [
    [-0.36, 0.78],
    [0.36, 0.78],
    [-0.36, -0.78],
    [0.36, -0.78],
  ]) {
    const leg = new THREE.CylinderGeometry(0.11, 0.09, 2.5, 5);
    leg.translate(lx, 1.25, lz);
    parts.push(leg);
  }
  // Długa, lekko pochylona szyja
  const neck = new THREE.CylinderGeometry(0.18, 0.34, 2.75, 6);
  neck.rotateX(0.18);
  neck.translate(0, 4.15, 1.05);
  parts.push(neck);
  // Głowa z pyskiem i rogami (ossikony)
  const head = new THREE.BoxGeometry(0.36, 0.34, 0.85);
  head.translate(0, 5.45, 1.48);
  parts.push(head);
  for (const ox of [-0.1, 0.1]) {
    const horn = new THREE.CylinderGeometry(0.03, 0.04, 0.35, 4);
    horn.translate(ox, 5.75, 1.22);
    parts.push(horn);
  }
  return mergeSimpleGeometries(parts);
}

function createDetailedBisonGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Potężny kłąb (przód żubra)
  const hump = new THREE.DodecahedronGeometry(1.15, 0);
  hump.scale(0.95, 1.05, 1.15);
  hump.translate(0, 1.75, 0.65);
  parts.push(hump);
  // Zad
  const rear = new THREE.BoxGeometry(1.4, 1.2, 1.6);
  rear.translate(0, 1.45, -0.65);
  parts.push(rear);
  // 4 masywne nogi
  for (const [lx, lz] of [
    [-0.48, 0.9],
    [0.48, 0.9],
    [-0.45, -1.0],
    [0.45, -1.0],
  ]) {
    const leg = new THREE.CylinderGeometry(0.18, 0.14, 1.2, 5);
    leg.translate(lx, 0.6, lz);
    parts.push(leg);
  }
  // Nisko osadzona głowa i zakrzywione rogi
  const head = new THREE.BoxGeometry(0.82, 0.78, 0.88);
  head.translate(0, 1.38, 1.68);
  parts.push(head);
  for (const sx of [-1, 1]) {
    const horn = new THREE.ConeGeometry(0.09, 0.55, 5);
    horn.rotateZ(-sx * 0.9);
    horn.translate(sx * 0.52, 1.82, 1.65);
    parts.push(horn);
  }
  return mergeSimpleGeometries(parts);
}

function createPalmCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const crownCore = new THREE.DodecahedronGeometry(1.5, 0);
  crownCore.translate(0, 8.8, 0);
  parts.push(crownCore);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const frond = new THREE.BoxGeometry(1.3, 0.24, 6.2);
    frond.rotateX(0.36);
    frond.translate(0, 8.4, 3.0);
    frond.rotateY(a);
    parts.push(frond);
  }
  return mergeSimpleGeometries(parts);
}

function createDetailedDubaiVillaGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const groundFloor = new THREE.BoxGeometry(10.0, 5.2, 8.6);
  groundFloor.translate(0, 1.0, 0); // Sięga -1.6 m w grunt
  parts.push(groundFloor);
  const upperFloor = new THREE.BoxGeometry(7.6, 3.4, 6.4);
  upperFloor.translate(-0.6, 5.2, -0.4);
  parts.push(upperFloor);
  const roofOverhang = new THREE.BoxGeometry(8.8, 0.55, 7.6);
  roofOverhang.translate(-0.6, 7.1, -0.4);
  parts.push(roofOverhang);
  const hipRoof = new THREE.ConeGeometry(4.6, 2.2, 4);
  hipRoof.rotateY(Math.PI / 4);
  hipRoof.translate(-0.6, 8.45, -0.4);
  parts.push(hipRoof);
  return mergeSimpleGeometries(parts);
}

export interface GroundedPlacement {
  lx: number;
  lz: number;
  baseY: number;
  rotY: number;
  rotX?: number;
  rotZ?: number;
  sx: number;
  sy: number;
  sz: number;
}

export interface TerrainGroundedInstanced {
  mesh: THREE.InstancedMesh;
  placements: GroundedPlacement[];
}

export interface TerrainGroundedObject {
  obj: THREE.Object3D;
  lx: number;
  lz: number;
  baseY: number;
}

export interface PulsingBiomeElement {
  mesh: THREE.Object3D;
  baseY: number;
  ampY: number;
  baseScale: number;
  ampScale: number;
  speed: number;
}

export interface BuiltBiomeResult {
  group: THREE.Group;
  shimmerMeshes: THREE.Mesh[];
  pulsingElements: PulsingBiomeElement[];
  groundedInstanced: TerrainGroundedInstanced[];
  groundedObjects: TerrainGroundedObject[];
}

export const PARK_LANDMARK_IDS = new Set([
  'yellowstone-park',
  'grand-canyon',
  'serengeti-park',
  'bialowieza-park',
  'banff-park',
  'great-barrier-reef',
  'svalbard-vault',
  'ilulissat-greenland',
  'iqaluit-nunavut',
  'arctowski-station',
  'versailles-gardens',
  'kenrokuen-garden',
  'arashiyama-bamboo',
  'fushimi-inari-kyoto',
  'gardens-by-the-bay',
  'palm-jumeirah',
]);

function addInstancedForestClusters(
  group: THREE.Group,
  groundedInstanced: TerrainGroundedInstanced[],
  specs: {
    coniferCoords: { lx: number; lz: number; scale: number }[];
    deciduousCoords?: { lx: number; lz: number; scale: number }[];
    coniferPalette?: string[];
    deciduousPalette?: string[];
    flatAcacia?: boolean;
    palmMode?: boolean;
  }
): void {
  const {
    coniferCoords,
    deciduousCoords = [],
    coniferPalette = ['#047857', '#065f46', '#0d9488'],
    deciduousPalette = ['#15803d', '#22c55e', '#84cc16', '#ca8a04'],
    flatAcacia = false,
    palmMode = false,
  } = specs;

  const trunkMat = new THREE.MeshStandardMaterial({
    color: flatAcacia ? 0x78350f : 0x5c3a21,
    roughness: 0.9,
  });

  if (coniferCoords.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.5, 0.76, 7.0, 6);
    trunkGeo.translate(0, 1.9, 0); // Sięga od y = -1.6 do +5.4 (nigdy nie lewituje na stoku!)
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, coniferCoords.length);
    const crownGeo = new THREE.ConeGeometry(4.3, 15.5, 7);
    crownGeo.translate(0, 11.2, 0);
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.72,
      flatShading: true,
      emissive: 0x064e3b,
      emissiveIntensity: 0.24,
    });
    const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, coniferCoords.length);

    const placements: GroundedPlacement[] = [];
    const dummy = new THREE.Object3D();
    const palette = coniferPalette.map((c) => new THREE.Color(c));

    coniferCoords.forEach((pt, idx) => {
      const p: GroundedPlacement = {
        lx: pt.lx,
        lz: pt.lz,
        baseY: 0,
        rotY: idx * 1.17,
        sx: pt.scale,
        sy: pt.scale,
        sz: pt.scale,
      };
      placements.push(p);
      dummy.position.set(p.lx, p.baseY, p.lz);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(idx, dummy.matrix);
      crownMesh.setMatrixAt(idx, dummy.matrix);
      crownMesh.setColorAt(idx, palette[idx % palette.length]);
    });
    trunkMesh.instanceMatrix.needsUpdate = true;
    crownMesh.instanceMatrix.needsUpdate = true;
    if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;

    trunkMesh.userData.__isPrimitiveFlora = true;
    crownMesh.userData.__isPrimitiveFlora = true;
    group.add(trunkMesh, crownMesh);
    groundedInstanced.push({ mesh: trunkMesh, placements });
    groundedInstanced.push({ mesh: crownMesh, placements });
  }

  if (deciduousCoords.length > 0) {
    const trunkGeo = palmMode
      ? new THREE.CylinderGeometry(0.32, 0.56, 10.6, 7)
      : flatAcacia
        ? new THREE.CylinderGeometry(0.42, 0.68, 9.8, 6)
        : new THREE.CylinderGeometry(0.65, 0.98, 7.0, 6);
    trunkGeo.translate(0, palmMode ? 3.7 : flatAcacia ? 3.3 : 1.9, 0); // Wpuszczone -1.6 m w teren DEM
    const trunkMesh = new THREE.InstancedMesh(trunkGeo, trunkMat, deciduousCoords.length);

    let crownGeo: THREE.BufferGeometry;
    if (palmMode) {
      crownGeo = createPalmCanopyGeometry();
    } else if (flatAcacia) {
      const lower = new THREE.CylinderGeometry(8.5, 4.6, 1.8, 9);
      lower.translate(0, 8.8, 0);
      const upper = new THREE.CylinderGeometry(5.6, 7.2, 1.4, 9);
      upper.translate(0, 10.2, 0);
      crownGeo = mergeSimpleGeometries([lower, upper]);
    } else {
      const mainLobe = new THREE.DodecahedronGeometry(4.8, 1);
      mainLobe.translate(0, 9.3, 0);
      const sideLobe = new THREE.DodecahedronGeometry(3.2, 1);
      sideLobe.translate(2.1, 8.4, 1.2);
      crownGeo = mergeSimpleGeometries([mainLobe, sideLobe]);
    }
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.68,
      flatShading: true,
      emissive: 0x14532d,
      emissiveIntensity: 0.22,
    });
    const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, deciduousCoords.length);

    const placements: GroundedPlacement[] = [];
    const dummy = new THREE.Object3D();
    const palette = deciduousPalette.map((c) => new THREE.Color(c));

    deciduousCoords.forEach((pt, idx) => {
      const p: GroundedPlacement = {
        lx: pt.lx,
        lz: pt.lz,
        baseY: 0,
        rotY: idx * 0.93,
        sx: pt.scale,
        sy: pt.scale,
        sz: pt.scale,
      };
      placements.push(p);
      dummy.position.set(p.lx, p.baseY, p.lz);
      dummy.rotation.set(0, p.rotY, 0);
      dummy.scale.set(p.sx, p.sy, p.sz);
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(idx, dummy.matrix);
      crownMesh.setMatrixAt(idx, dummy.matrix);
      crownMesh.setColorAt(idx, palette[idx % palette.length]);
    });
    trunkMesh.instanceMatrix.needsUpdate = true;
    crownMesh.instanceMatrix.needsUpdate = true;
    if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;

    trunkMesh.userData.__isPrimitiveFlora = true;
    crownMesh.userData.__isPrimitiveFlora = true;
    group.add(trunkMesh, crownMesh);
    groundedInstanced.push({ mesh: trunkMesh, placements });
    groundedInstanced.push({ mesh: crownMesh, placements });
  }
}

/**
 * 1. Park Narodowy Yellowstone:
 * Wielobarwne gorące źródło Grand Prismatic Spring + drewniana kładka + aktywny gejzer Old Faithful + las sosnowy
 */
function buildYellowstoneBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const pulsingElements: PulsingBiomeElement[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  const basin = new THREE.Group();
  // Głęboki cokół trawertynowy wpuszczony -10m w stok DEM, aby niecka nigdy nie lewitowała
  const travertineMound = new THREE.Mesh(
    new THREE.CylinderGeometry(28.5, 34, 12, 40),
    new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.92, flatShading: true })
  );
  travertineMound.position.y = -5.1;
  basin.add(travertineMound);

  // Kompaktowe, tęczowe pierścienie bakteryjne Grand Prismatic Spring (promień 28 m)
  const bands = [
    { inner: 0, outer: 11, color: 0x0369a1, y: 1.15, emissive: 0x0284c7 },
    { inner: 10.6, outer: 15.5, color: 0x06b6d4, y: 1.1, emissive: 0x0891b2 },
    { inner: 15.1, outer: 19.5, color: 0x22c55e, y: 1.05, emissive: 0x15803d },
    { inner: 19.1, outer: 23.5, color: 0xfacc15, y: 1.0, emissive: 0xca8a04 },
    { inner: 23.1, outer: 28.0, color: 0xea580c, y: 0.95, emissive: 0x9a3412 },
  ];
  for (const b of bands) {
    const geo =
      b.inner === 0 ? new THREE.CircleGeometry(b.outer, 40) : new THREE.RingGeometry(b.inner, b.outer, 40);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: b.color,
        emissive: b.emissive,
        emissiveIntensity: 0.48,
        roughness: 0.35,
        side: THREE.DoubleSide,
      })
    );
    mesh.position.y = b.y;
    basin.add(mesh);
  }

  // Połysk powierzchni wody geotermalnej
  const prismShimmerGeo = new THREE.CircleGeometry(14.5, 32);
  prismShimmerGeo.rotateX(-Math.PI / 2);
  const prismShimmer = new THREE.Mesh(
    prismShimmerGeo,
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35, depthWrite: false })
  );
  prismShimmer.position.y = 1.3;
  basin.add(prismShimmer);
  shimmerMeshes.push(prismShimmer);
  group.add(basin);
  groundedObjects.push({ obj: basin, lx: 0, lz: 0, baseY: 0 });

  // Kompaktowe segmenty kładki obserwacyjnej z palami kotwiczącymi
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 });
  for (const [bx, bz] of [
    [34, -8],
    [38, 12],
  ] as [number, number][]) {
    const bwSeg = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.7, 18), woodMat);
    deck.position.y = 1.1;
    bwSeg.add(deck);
    for (const pz of [-6.5, 6.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 6, 6), woodMat);
      post.position.set(0, -1.8, pz);
      bwSeg.add(post);
    }
    bwSeg.rotation.y = 0.25;
    bwSeg.position.set(bx, 0, bz);
    group.add(bwSeg);
    groundedObjects.push({ obj: bwSeg, lx: bx, lz: bz, baseY: 0 });
  }

  // Gejzer Old Faithful: stożek trawertynowy (wpuszczony -3m) + aktywna kolumna pary
  const geyserGroup = new THREE.Group();
  const sinterCone = new THREE.Mesh(
    new THREE.ConeGeometry(11, 10.5, 10),
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85, flatShading: true })
  );
  sinterCone.position.y = 2.0;
  geyserGroup.add(sinterCone);

  const steamPlume = new THREE.Mesh(
    new THREE.ConeGeometry(9.5, 42, 12),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.42, depthWrite: false })
  );
  steamPlume.rotation.x = Math.PI;
  steamPlume.position.y = 26;
  geyserGroup.add(steamPlume);
  pulsingElements.push({
    mesh: steamPlume,
    baseY: 26,
    ampY: 5.5,
    baseScale: 1.0,
    ampScale: 0.22,
    speed: 0.0028,
  });

  geyserGroup.position.set(-68, 0, 48);
  group.add(geyserGroup);
  groundedObjects.push({ obj: geyserGroup, lx: -68, lz: 48, baseY: 0 });

  // Las sosen wydmowych (Lodgepole pines) wokół niecki
  const conifers: { lx: number; lz: number; scale: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + (i % 3) * 0.14;
    const r = 74 + (i % 5) * 14;
    conifers.push({
      lx: Math.cos(a) * r,
      lz: Math.sin(a) * r,
      scale: 0.85 + (i % 4) * 0.16,
    });
  }
  addInstancedForestClusters(group, groundedInstanced, {
    coniferCoords: conifers,
    coniferPalette: ['#065f46', '#047857', '#115e59', '#15803d'],
  });

  return { group, shimmerMeshes, pulsingElements, groundedInstanced, groundedObjects };
}

/**
 * 2. Wielki Kanion Kolorado:
 * Warstwowe czerwono-ochrowe formacje skalne (buttes/temples), rzeka Kolorado w dole i sosny na krawędzi
 */
function buildGrandCanyonBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  const strataMat1 = new THREE.MeshStandardMaterial({
    color: 0x9a3412,
    roughness: 0.85,
    flatShading: true,
    emissive: 0x431407,
    emissiveIntensity: 0.2,
  });
  const strataMat2 = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.8,
    flatShading: true,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    roughness: 0.78,
    flatShading: true,
  });

  const temples = [
    { lx: -45, lz: -35, rBottom: 38, h: 46 },
    { lx: 52, lz: 28, rBottom: 42, h: 52 },
    { lx: 22, lz: -64, rBottom: 30, h: 38 },
    { lx: -68, lz: 48, rBottom: 34, h: 42 },
  ];

  for (const t of temples) {
    const mesa = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(t.rBottom * 0.72, t.rBottom * 1.15, t.h * 0.55 + 14, 7),
      strataMat1
    );
    base.position.y = t.h * 0.275 - 7;
    mesa.add(base);

    const mid = new THREE.Mesh(
      new THREE.CylinderGeometry(t.rBottom * 0.45, t.rBottom * 0.7, t.h * 0.3, 7),
      strataMat2
    );
    mid.position.y = t.h * 0.7;
    mesa.add(mid);

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(t.rBottom * 0.34, t.rBottom * 0.44, t.h * 0.16, 7),
      capMat
    );
    cap.position.y = t.h * 0.92;
    mesa.add(cap);

    mesa.position.set(t.lx, 0, t.lz);
    group.add(mesa);
    groundedObjects.push({ obj: mesa, lx: t.lx, lz: t.lz, baseY: 0 });
  }

  // Krawędziowe sosny Pinyon & Juniper (prawdziwą Rzekę Kolorado rysuje mapa Mapbox w dnie kanionu)
  const pines: { lx: number; lz: number; scale: number }[] = [];
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    const r = 82 + (i % 4) * 15;
    pines.push({ lx: Math.cos(a) * r, lz: Math.sin(a) * r, scale: 0.68 + (i % 3) * 0.14 });
  }
  addInstancedForestClusters(group, groundedInstanced, {
    coniferCoords: pines,
    coniferPalette: ['#3f6212', '#4d7c0f', '#065f46'],
  });

  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced, groundedObjects };
}

/**
 * 3. Serengeti:
 * Płaskokoronowe akacje parasolowe, granitowe ostańce (kopjes), wodopój i sylwetki żyraf / zebr
 */
function buildSerengetiBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  // Kompaktowy wodopój sawannowy wpuszczony -5m w grunt (nigdy nie lewituje na stoku)
  const waterholeGroup = new THREE.Group();
  const bankSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(20, 23, 6.5, 32),
    new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, flatShading: true })
  );
  bankSkirt.position.y = -2.8;
  waterholeGroup.add(bankSkirt);
  const waterhole = new THREE.Mesh(
    new THREE.CylinderGeometry(18, 17, 1.2, 32),
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      roughness: 0.15,
      metalness: 0.85,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.38,
    })
  );
  waterhole.position.y = 0.35;
  waterholeGroup.add(waterhole);
  group.add(waterholeGroup);
  shimmerMeshes.push(waterhole);
  groundedObjects.push({ obj: waterholeGroup, lx: 0, lz: 0, baseY: 0 });

  // Granitowe ostańce kopjes
  const graniteMat = new THREE.MeshStandardMaterial({
    color: 0x78716c,
    roughness: 0.88,
    flatShading: true,
  });
  for (const k of [
    { lx: 64, lz: -42, s: 18 },
    { lx: -58, lz: 52, s: 22 },
    { lx: -72, lz: -32, s: 14 },
  ]) {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(k.s, 0), graniteMat);
    rock.scale.set(1.25, 0.72, 1.0);
    rock.position.set(k.lx, k.s * 0.3, k.lz);
    rock.userData.__isPrimitiveFlora = true;
    group.add(rock);
    groundedObjects.push({ obj: rock, lx: k.lx, lz: k.lz, baseY: k.s * 0.3 });
  }

  // Płaskie akacje sawannowe
  const acacias: { lx: number; lz: number; scale: number }[] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + (i % 5) * 0.1;
    const r = 46 + (i % 6) * 16;
    acacias.push({ lx: Math.cos(a) * r, lz: Math.sin(a) * r, scale: 0.8 + (i % 4) * 0.16 });
  }
  addInstancedForestClusters(group, groundedInstanced, {
    coniferCoords: [],
    deciduousCoords: acacias,
    deciduousPalette: ['#65a30d', '#84cc16', '#4d7c0f', '#a3e635'],
    flatAcacia: true,
  });

  // Szczegółowe wieloczęściowe żyrafy nad wodopojem (scalona geometria = 1 draw call!)
  const giraffeGeo = createDetailedGiraffeGeometry();
  const giraffeMesh = new THREE.InstancedMesh(
    giraffeGeo,
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.68, flatShading: true }),
    10
  );
  const giraffePlacements: GroundedPlacement[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 10; i++) {
    const a = 0.4 + i * 0.52;
    const r = 38 + (i % 3) * 7;
    const p: GroundedPlacement = {
      lx: Math.cos(a) * r,
      lz: Math.sin(a) * r,
      baseY: 0,
      rotY: a + Math.PI / 2,
      sx: 1,
      sy: 1,
      sz: 1,
    };
    giraffePlacements.push(p);
    dummy.position.set(p.lx, p.baseY, p.lz);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.updateMatrix();
    giraffeMesh.setMatrixAt(i, dummy.matrix);
  }
  giraffeMesh.instanceMatrix.needsUpdate = true;
  group.add(giraffeMesh);
  groundedInstanced.push({ mesh: giraffeMesh, placements: giraffePlacements });

  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced, groundedObjects };
}

/**
 * 4. Białowieski Park Narodowy:
 * Pierwotny bór mieszany (stare dęby + wysokie świerki), drewniana kładka i stado żubrów na polanie
 */
function buildBialowiezaBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  // 3 krótkie, indywidualnie uziemione segmenty kładki edukacyjnej „Żebra Żubra” (zero płaskich płyt/dysków!)
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  for (const [wx, wz, rot] of [
    [-16, -18, 0.52],
    [0, 0, 0.52],
    [16, 18, 0.52],
  ] as [number, number, number][]) {
    const seg = new THREE.Group();
    const plank = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.65, 16), woodMat);
    plank.position.y = 0.9;
    seg.add(plank);
    for (const pz of [-5.5, 5.5]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.8, 6), woodMat);
      post.position.set(0, -1.5, pz);
      seg.add(post);
    }
    seg.rotation.y = rot;
    seg.position.set(wx, 0, wz);
    group.add(seg);
    groundedObjects.push({ obj: seg, lx: wx, lz: wz, baseY: 0 });
  }

  const conifers: { lx: number; lz: number; scale: number }[] = [];
  const oaks: { lx: number; lz: number; scale: number }[] = [];
  for (let i = 0; i < 110; i++) {
    const a = (i * 2.39996) % (Math.PI * 2); // Złoty kąt Fibonacciego = naturalna puszcza!
    const r = 24 + Math.sqrt(i / 110) * 98;
    const lx = Math.cos(a) * r;
    const lz = Math.sin(a) * r;
    const scale = 0.9 + (i % 5) * 0.14;
    if (i % 2 === 0) {
      conifers.push({ lx, lz, scale: scale * 1.15 });
    } else {
      oaks.push({ lx, lz, scale });
    }
  }
  addInstancedForestClusters(group, groundedInstanced, {
    coniferCoords: conifers,
    deciduousCoords: oaks,
    coniferPalette: ['#064e3b', '#047857', '#065f46'],
    deciduousPalette: ['#15803d', '#16a34a', '#4d7c0f', '#ca8a04'],
  });

  // Szczegółowe stado Żubrów Europejskich (kłąb, głowa, rogi, nogi w 1 InstancedMesh = 1 draw call)
  const bisonGeo = createDetailedBisonGeometry();
  const bisonMesh = new THREE.InstancedMesh(
    bisonGeo,
    new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.88, flatShading: true }),
    12
  );
  const bisonPlacements: GroundedPlacement[] = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = 10 + (i % 3) * 4.5;
    const p: GroundedPlacement = {
      lx: Math.cos(a) * r,
      lz: Math.sin(a) * r,
      baseY: 0,
      rotY: a + 1.1,
      sx: 1.0,
      sy: 1.0,
      sz: 1.0,
    };
    bisonPlacements.push(p);
    dummy.position.set(p.lx, p.baseY, p.lz);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.updateMatrix();
    bisonMesh.setMatrixAt(i, dummy.matrix);
  }
  bisonMesh.instanceMatrix.needsUpdate = true;
  group.add(bisonMesh);
  groundedInstanced.push({ mesh: bisonMesh, placements: bisonPlacements });

  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced, groundedObjects };
}

/**
 * 5. Park Narodowy Banff (Lake Louise):
 * Turkusowe jezioro lodowcowe, drewniana przystań z czerwonymi kajakami oraz alpejskie świerki Engelmanna
 */
function buildBanffBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  // Drewniana przystań z palami (wpuszczonymi -4m w brzeg) i czerwone kanadyjskie kajaki na prawdziwym Lake Louise
  const dockGroup = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
  const dock = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.9, 18), woodMat);
  dock.position.y = 1.2;
  dockGroup.add(dock);
  for (const pz of [-6.5, 0, 6.5]) {
    for (const px of [-2.4, 2.4]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 5.8, 6), woodMat);
      pile.position.set(px, -1.6, pz);
      dockGroup.add(pile);
    }
  }

  const canoeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.45 });
  for (const cx of [-4.2, 4.2, 8.2]) {
    const canoe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.8, 4.8), canoeMat);
    canoe.position.set(cx, 1.35, -2);
    dockGroup.add(canoe);
  }

  dockGroup.position.set(0, 0, 32);
  group.add(dockGroup);
  groundedObjects.push({ obj: dockGroup, lx: 0, lz: 32, baseY: 0 });

  // Gęsty bór subalpejski wokół jeziora (świerki + złote modrzewie)
  const spruces: { lx: number; lz: number; scale: number }[] = [];
  for (let i = 0; i < 76; i++) {
    const a = (i / 76) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.25) continue;
    const rx = (76 + (i % 4) * 14) * 1.25;
    const rz = (76 + (i % 4) * 14) * 0.88;
    spruces.push({ lx: Math.cos(a) * rx, lz: Math.sin(a) * rz, scale: 0.85 + (i % 4) * 0.16 });
  }
  addInstancedForestClusters(group, groundedInstanced, {
    coniferCoords: spruces,
    coniferPalette: ['#047857', '#065f46', '#0f766e', '#eab308'],
  });

  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced, groundedObjects };
}

/**
 * 6. Wielka Rafa Koralowa:
 * Piaszczysta wyspa-atoll, lazurowa laguna oraz barwne skupiska koralowców stołowych i rogorożnych
 */
function buildBarrierReefBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  const atoll = new THREE.Group();
  // Lazurowy pierścień płytkiej laguny
  const lagoonGeo = new THREE.RingGeometry(24, 92, 64);
  lagoonGeo.rotateX(-Math.PI / 2);
  const lagoon = new THREE.Mesh(
    lagoonGeo,
    new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  lagoon.position.y = 1.2;
  atoll.add(lagoon);
  shimmerMeshes.push(lagoon);

  // Koralowa piaszczysta łacha w środku
  const cay = new THREE.Mesh(
    new THREE.CylinderGeometry(24, 29, 2.2, 32),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.9 })
  );
  cay.position.y = 1.1;
  atoll.add(cay);

  // Skupiska wielobarwnych koralowców w 2 wywołaniach InstancedMesh (zamiast 60 osobnych draw-calls)
  const coralColors = [0xfb7185, 0xf97316, 0xa855f7, 0x2dd4bf, 0xfacc15, 0xec4899].map(
    (c) => new THREE.Color(c)
  );
  const tableGeo = new THREE.CylinderGeometry(4.2, 1.4, 2.6, 8);
  const boulderGeo = new THREE.DodecahedronGeometry(3.2, 0);
  const coralMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x1e293b,
    emissiveIntensity: 0.35,
    roughness: 0.5,
    flatShading: true,
  });
  const tableInst = new THREE.InstancedMesh(tableGeo, coralMat, 30);
  const boulderInst = new THREE.InstancedMesh(boulderGeo, coralMat, 30);
  const cDummy = new THREE.Object3D();
  let tIdx = 0;
  let bIdx = 0;
  for (let i = 0; i < 60; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = 32 + (i % 7) * 8.2;
    const sc = 0.8 + (i % 4) * 0.25;
    cDummy.position.set(Math.cos(a) * r, 2.0, Math.sin(a) * r);
    cDummy.rotation.set(0, a, 0);
    cDummy.scale.setScalar(sc);
    cDummy.updateMatrix();
    const col = coralColors[i % coralColors.length];
    if (i % 2 === 0) {
      tableInst.setMatrixAt(tIdx, cDummy.matrix);
      tableInst.setColorAt(tIdx, col);
      tIdx++;
    } else {
      boulderInst.setMatrixAt(bIdx, cDummy.matrix);
      boulderInst.setColorAt(bIdx, col);
      bIdx++;
    }
  }
  tableInst.instanceMatrix.needsUpdate = true;
  if (tableInst.instanceColor) tableInst.instanceColor.needsUpdate = true;
  boulderInst.instanceMatrix.needsUpdate = true;
  if (boulderInst.instanceColor) boulderInst.instanceColor.needsUpdate = true;
  atoll.add(tableInst, boulderInst);

  group.add(atoll);
  groundedObjects.push({ obj: atoll, lx: 0, lz: 0, baseY: 0 });
  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced: [], groundedObjects };
}

/**
 * 7. Globalny Bank Nasion Svalbard:
 * Klinowaty betonowy portal wystający z arktycznego zbocza + pryzmatyczna iluminacja zorzowa na froncie
 */
function buildSvalbardVaultBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  const vault = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.72,
    metalness: 0.15,
    flatShading: true,
  });

  // Wykuty korytarz wnikający w górę Platåberget + fundament wpuszczony -5m w zbocze
  const tunnelPortal = new THREE.Mesh(new THREE.BoxGeometry(16, 17, 54), concreteMat);
  tunnelPortal.position.set(0, 5.0, -10);
  tunnelPortal.rotation.x = -0.18;
  vault.add(tunnelPortal);

  // Charakterystyczny trójkątny/klinowaty portal frontowy z oświetleniem „Perpetual Repercussion”
  const frontWedge = new THREE.Mesh(
    new THREE.BoxGeometry(17.2, 15.5, 4.5),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.25,
      metalness: 0.85,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
    })
  );
  frontWedge.position.set(0, 11.5, 17);
  vault.add(frontWedge);

  const auroraGlass = new THREE.Mesh(
    new THREE.BoxGeometry(15.6, 10.5, 1.2),
    new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.82,
    })
  );
  auroraGlass.position.set(0, 13.5, 19.4);
  vault.add(auroraGlass);
  shimmerMeshes.push(auroraGlass);

  // Arktyczne zaspy śnieżne i głazy wokół portalu
  const snowMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.45,
    emissive: 0xbae6fd,
    emissiveIntensity: 0.22,
    flatShading: true,
  });
  for (const d of [
    { x: -24, z: 8, r: 16 },
    { x: 26, z: -4, r: 19 },
    { x: -18, z: -28, r: 22 },
  ]) {
    const drift = new THREE.Mesh(new THREE.DodecahedronGeometry(d.r, 1), snowMat);
    drift.scale.set(1.2, 0.5, 1.0);
    drift.position.set(d.x, d.r * 0.2, d.z);
    vault.add(drift);
  }

  group.add(vault);
  groundedObjects.push({ obj: vault, lx: 0, lz: 0, baseY: 0 });
  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced: [], groundedObjects };
}

/**
 * 8. Polska Stacja Antarktyczna im. Henryka Arctowskiego:
 * Główny budynek "Samolot", moduły laboratoryjne, latarnia Point Thomas i kolonia pingwinów
 */
function buildArctowskiStationBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  // Główny budynek "Samolot" (charakterystyczny żółto-złoty pawilon badawczy na fundamencie wpuszczonym -4m)
  const mainBuilding = new THREE.Group();
  const hallFoundation = new THREE.Mesh(
    new THREE.BoxGeometry(33.2, 5.0, 13.2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
  );
  hallFoundation.position.y = -1.5;
  mainBuilding.add(hallFoundation);
  const hall = new THREE.Mesh(
    new THREE.BoxGeometry(34, 8.5, 14),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.55, metalness: 0.2 })
  );
  hall.position.y = 5.2;
  mainBuilding.add(hall);
  // Panoramiczny pas okien obserwacyjnych i maszt radiowy stacji polarnej
  const windowBand = new THREE.Mesh(
    new THREE.BoxGeometry(34.4, 2.2, 14.3),
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.5,
      roughness: 0.15,
      metalness: 0.85,
    })
  );
  windowBand.position.y = 6.2;
  mainBuilding.add(windowBand);
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(35.2, 1.2, 15.2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
  );
  roof.position.y = 9.8;
  mainBuilding.add(roof);
  const antennaMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.3, 12, 6),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7 })
  );
  antennaMast.position.set(11, 15.8, 0);
  mainBuilding.add(antennaMast);
  group.add(mainBuilding);
  groundedObjects.push({ obj: mainBuilding, lx: 0, lz: 0, baseY: 0 });

  // Pomarańczowo-czerwone kontenery badawcze (z podmurówką -4m) + biało-czerwona latarnia Point Thomas
  const labModule = new THREE.Mesh(
    new THREE.BoxGeometry(18, 10.2, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 })
  );
  labModule.position.set(-32, 1.1, 18);
  group.add(labModule);
  groundedObjects.push({ obj: labModule, lx: -32, lz: 18, baseY: 1.1 });

  const lighthouse = new THREE.Group();
  const lhBase = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 3.2, 9, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
  );
  lhBase.position.y = 4.5;
  lighthouse.add(lhBase);
  const lhStripe = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.6, 4.5, 12),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 })
  );
  lhStripe.position.y = 11.2;
  lighthouse.add(lhStripe);
  const lhBeacon = new THREE.Mesh(
    new THREE.SphereGeometry(2.3, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  lhBeacon.position.y = 14.8;
  lighthouse.add(lhBeacon);
  shimmerMeshes.push(lhBeacon);

  lighthouse.position.set(38, 0, -22);
  group.add(lighthouse);
  groundedObjects.push({ obj: lighthouse, lx: 38, lz: -22, baseY: 0 });

  // Zero prymitywów udających pingwiny i zero igloo na Antarktydzie!
  // Przy dużym zbliżeniu (zoom >= 14) NatureGlbParkPopulator dokłada bazaltowe skały wybrzeża Zatoki Admiralicji (.glb).
  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced, groundedObjects };
}

/**
 * 9. Ogrody Wersalu (Barokowy ogród francuski):
 * Symetryczne partery bukszpanowe, żwirowe osie krzyżowe, Wielki Kanał, Basen Apollina z fontanną i szpalery cisów
 */
function buildVersaillesGardensBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const pulsingElements: PulsingBiomeElement[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  const apolloFountain = new THREE.Group();

  // Kompaktowy Basen Apollina na głębokim cokole wapiennym (-5m), bez wielkiej płaskiej płyty zasłaniającej mapę Wersalu
  const basinPlinth = new THREE.Mesh(
    new THREE.CylinderGeometry(18.5, 20.5, 6.2, 40),
    new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.75 })
  );
  basinPlinth.position.y = -2.2;
  apolloFountain.add(basinPlinth);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.08,
    metalness: 0.85,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.48,
  });
  const apolloBasin = new THREE.Mesh(new THREE.CylinderGeometry(17.2, 16.5, 0.9, 40), waterMat);
  apolloBasin.position.y = 0.85;
  apolloFountain.add(apolloBasin);

  const basinRim = new THREE.Mesh(
    new THREE.TorusGeometry(17.6, 0.85, 10, 48),
    new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.65 })
  );
  basinRim.rotation.x = Math.PI / 2;
  basinRim.position.y = 1.35;
  apolloFountain.add(basinRim);

  const basinShimmerGeo = new THREE.CircleGeometry(16.2, 36);
  basinShimmerGeo.rotateX(-Math.PI / 2);
  const basinShimmer = new THREE.Mesh(
    basinShimmerGeo,
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.42, depthWrite: false })
  );
  basinShimmer.position.y = 1.36;
  apolloFountain.add(basinShimmer);
  shimmerMeshes.push(basinShimmer);

  // Wielopoziomowa barokowa misa fontanny i złoty rydwan Apollina + pulsujący pióropusz wody
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.5 });
  const tier1 = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 5.4, 2.2, 20), marbleMat);
  tier1.position.y = 2.0;
  apolloFountain.add(tier1);
  const tier2 = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 3.0, 2.0, 16), marbleMat);
  tier2.position.y = 4.0;
  apolloFountain.add(tier2);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });
  const statue = new THREE.Mesh(new THREE.ConeGeometry(2.6, 5.5, 8), goldMat);
  statue.position.y = 7.4;
  apolloFountain.add(statue);
  const sunHalo = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.28, 8, 24), goldMat);
  sunHalo.position.y = 8.4;
  apolloFountain.add(sunHalo);

  const fountainJet = new THREE.Mesh(
    new THREE.ConeGeometry(4.4, 17, 12),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.5, depthWrite: false })
  );
  fountainJet.rotation.x = Math.PI;
  fountainJet.position.y = 11.2;
  apolloFountain.add(fountainJet);
  pulsingElements.push({
    mesh: fountainJet,
    baseY: 11.2,
    ampY: 2.2,
    baseScale: 1.0,
    ampScale: 0.16,
    speed: 0.0042,
  });

  group.add(apolloFountain);
  groundedObjects.push({ obj: apolloFountain, lx: 0, lz: 0, baseY: 0 });

  // Indywidualnie uziemione strzyżone żywopłoty bukszpanowe (parterres de broderie) w 1 InstancedMesh (wpuszczone -1.2m)
  const hedgeGeo = new THREE.BoxGeometry(1, 3.2, 1);
  hedgeGeo.translate(0, 0.4, 0);
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  const hedgeInst = new THREE.InstancedMesh(hedgeGeo, hedgeMat, 48);
  const hedgePlacements: GroundedPlacement[] = [];
  const dummy = new THREE.Object3D();
  const cDark = new THREE.Color('#065f46');
  const cGold = new THREE.Color('#eab308');
  let hIdx = 0;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * 44;
      const cz = sz * 44;
      for (const offset of [-24, 24]) {
        const p1: GroundedPlacement = { lx: cx, lz: cz + offset, baseY: 0.9, rotY: 0, sx: 50, sy: 1, sz: 3.4 };
        hedgePlacements.push(p1);
        dummy.position.set(p1.lx, p1.baseY, p1.lz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(p1.sx, p1.sy, p1.sz);
        dummy.updateMatrix();
        hedgeInst.setMatrixAt(hIdx, dummy.matrix);
        hedgeInst.setColorAt(hIdx++, cDark);

        const p2: GroundedPlacement = { lx: cx + offset, lz: cz, baseY: 0.9, rotY: 0, sx: 3.4, sy: 1, sz: 50 };
        hedgePlacements.push(p2);
        dummy.position.set(p2.lx, p2.baseY, p2.lz);
        dummy.scale.set(p2.sx, p2.sy, p2.sz);
        dummy.updateMatrix();
        hedgeInst.setMatrixAt(hIdx, dummy.matrix);
        hedgeInst.setColorAt(hIdx++, cDark);
      }
      // Złota rabata kwiatowa w centrum każdej kwatery
      const pf: GroundedPlacement = { lx: cx, lz: cz, baseY: 0.9, rotY: Math.PI / 4, sx: 14, sy: 0.7, sz: 14 };
      hedgePlacements.push(pf);
      dummy.position.set(pf.lx, pf.baseY, pf.lz);
      dummy.rotation.set(0, pf.rotY, 0);
      dummy.scale.set(pf.sx, pf.sy, pf.sz);
      dummy.updateMatrix();
      hedgeInst.setMatrixAt(hIdx, dummy.matrix);
      hedgeInst.setColorAt(hIdx++, cGold);
    }
  }
  hedgeInst.count = hIdx;
  hedgeInst.instanceMatrix.needsUpdate = true;
  if (hedgeInst.instanceColor) hedgeInst.instanceColor.needsUpdate = true;
  hedgeInst.userData.__isPrimitiveFlora = true;
  group.add(hedgeInst);
  groundedInstanced.push({ mesh: hedgeInst, placements: hedgePlacements });

  // Równe szpalery strzyżonych stożków cisowych wzdłuż głównych alei
  const topiaries: { lx: number; lz: number; scale: number }[] = [];
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) <= 1) continue;
    topiaries.push({ lx: i * 18, lz: -14, scale: 0.62 });
    topiaries.push({ lx: i * 18, lz: 14, scale: 0.62 });
    topiaries.push({ lx: -14, lz: i * 18, scale: 0.62 });
    topiaries.push({ lx: 14, lz: i * 18, scale: 0.62 });
  }
  addInstancedForestClusters(group, groundedInstanced, {
    coniferCoords: topiaries,
    coniferPalette: ['#047857', '#065f46', '#15803d'],
  });

  return { group, shimmerMeshes, pulsingElements, groundedInstanced, groundedObjects };
}

/**
 * 10. Ogród Kenroku-en (Kanazawa, Japonia):
 * Staw Kasumiga-ike z wysepką, łukowy czerwony mostek, kamienna latarnia Kotojitoro, sakury i klony japońskie
 */
function buildKenrokuenGardenBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  // Indywidualnie uziemiony czerwony mostek łukowy Taiko-bashi i kamienna latarnia Kotojitoro (zero płaskiej płyty!)
  const bridgeGroup = new THREE.Group();
  const bridgeMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.55,
    emissive: 0x7f1d1d,
    emissiveIntensity: 0.25,
  });
  const bridgeArch = new THREE.Mesh(new THREE.TorusGeometry(11, 1.4, 8, 24, Math.PI), bridgeMat);
  bridgeArch.position.y = -0.8;
  bridgeGroup.add(bridgeArch);
  bridgeGroup.rotation.y = 0.5;
  bridgeGroup.position.set(16, 0, 12);
  group.add(bridgeGroup);
  groundedObjects.push({ obj: bridgeGroup, lx: 16, lz: 12, baseY: 0 });

  // Ikoniczna dwunożna kamienna latarnia Kotojitoro zakotwiczona na brzegu stawu Kasumiga-ike
  const lanternGroup = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.85 });
  const lanternLeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 8.5, 8), stoneMat);
  lanternLeg1.position.set(-1.3, 2.2, 0);
  lanternLeg1.rotation.z = 0.2;
  lanternGroup.add(lanternLeg1);
  const lanternLeg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.85, 8.5, 8), stoneMat);
  lanternLeg2.position.set(1.3, 2.2, 0);
  lanternLeg2.rotation.z = -0.2;
  lanternGroup.add(lanternLeg2);
  const lanternTop = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.8, 6), stoneMat);
  lanternTop.position.set(0, 8.2, 0);
  lanternGroup.add(lanternTop);
  const lanternGlow = new THREE.Mesh(
    new THREE.SphereGeometry(1.3, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  lanternGlow.position.set(0, 6.4, 0);
  lanternGroup.add(lanternGlow);
  shimmerMeshes.push(lanternGlow);

  lanternGroup.position.set(22, 0, -16);
  group.add(lanternGroup);
  groundedObjects.push({ obj: lanternGroup, lx: 22, lz: -16, baseY: 0 });

  // Kamienna wyspa Horai-jima z głazami (uziemiona punktowo, zastępowana przez Rocks.glb przy zbliżeniu)
  const island = new THREE.Mesh(
    new THREE.DodecahedronGeometry(9.5, 1),
    new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9, flatShading: true })
  );
  island.scale.set(1.3, 0.45, 0.95);
  island.position.set(-10, 0.4, -4);
  island.userData.__isPrimitiveFlora = true;
  group.add(island);
  groundedObjects.push({ obj: island, lx: -10, lz: -4, baseY: 0.4 });

  // Kwitnące wiśnie Sakura (różowe korony) + czerwone klony japońskie Momiji + sosny Karasaki
  const sakurasAndMaples: { lx: number; lz: number; scale: number }[] = [];
  const pines: { lx: number; lz: number; scale: number }[] = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + (i % 4) * 0.08;
    const r = 52 + (i % 5) * 9.5;
    const lx = Math.cos(a) * r;
    const lz = Math.sin(a) * r;
    if (i % 3 === 0) {
      pines.push({ lx, lz, scale: 0.78 + (i % 3) * 0.14 });
    } else {
      sakurasAndMaples.push({ lx, lz, scale: 0.82 + (i % 4) * 0.15 });
    }
  }
  addInstancedForestClusters(group, groundedInstanced, {
    coniferCoords: pines,
    deciduousCoords: sakurasAndMaples,
    coniferPalette: ['#065f46', '#115e59'],
    deciduousPalette: ['#f472b6', '#fbcfe8', '#ec4899', '#dc2626', '#fb7185'],
  });

  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced, groundedObjects };
}

/**
 * 11. Gardens by the Bay (Singapur):
 * Gaj 12 futurystycznych Superdrzew (Supertree Grove) z neonowymi koronami, kładką OCBC Skyway i 2 kopułami szklarni
 */
function buildGardensByTheBayBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const pulsingElements: PulsingBiomeElement[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  // Dwie ikoniczne szklane biokopuły: Flower Dome & Cloud Forest zakotwiczone osobno w terenie (zero płaskiej płyty!)
  const domeGlassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    roughness: 0.15,
    metalness: 0.65,
    transparent: true,
    opacity: 0.78,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
  });
  const domeBaseMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });

  const flowerGroup = new THREE.Group();
  const flowerBase = new THREE.Mesh(new THREE.CylinderGeometry(26, 27, 4.5, 24), domeBaseMat);
  flowerBase.scale.set(1.45, 1, 0.85);
  flowerBase.position.y = -2.0;
  flowerGroup.add(flowerBase);
  const flowerDome = new THREE.Mesh(new THREE.SphereGeometry(26, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeGlassMat);
  flowerDome.scale.set(1.45, 0.62, 0.85);
  flowerDome.position.y = 0.2;
  flowerGroup.add(flowerDome);
  flowerGroup.position.set(-54, 0, -36);
  group.add(flowerGroup);
  groundedObjects.push({ obj: flowerGroup, lx: -54, lz: -36, baseY: 0 });

  const cloudGroup = new THREE.Group();
  const cloudBase = new THREE.Mesh(new THREE.CylinderGeometry(20, 21, 4.5, 24), domeBaseMat);
  cloudBase.scale.set(1.15, 1, 0.85);
  cloudBase.position.y = -2.0;
  cloudGroup.add(cloudBase);
  const cloudForest = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeGlassMat);
  cloudForest.scale.set(1.15, 0.95, 0.85);
  cloudForest.position.y = 0.2;
  cloudGroup.add(cloudForest);
  cloudGroup.position.set(-14, 0, -56);
  group.add(cloudGroup);
  groundedObjects.push({ obj: cloudGroup, lx: -14, lz: -56, baseY: 0 });

  // Podniebna kładka OCBC Skyway łącząca korony Superdrzew
  const skyway = new THREE.Mesh(
    new THREE.TorusGeometry(32, 1.35, 8, 48),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.5,
      roughness: 0.3,
    })
  );
  skyway.rotation.x = Math.PI / 2;
  skyway.position.set(22, 22, 14);
  group.add(skyway);
  groundedObjects.push({ obj: skyway, lx: 22, lz: 14, baseY: 22 });

  // 12 futurystycznych Superdrzew w InstancedMesh (pnie + fioletowo-cyjanowe korony świetlne)
  const treeCoords: { lx: number; lz: number; h: number }[] = [
    { lx: 22, lz: 14, h: 48 }, // Centralne najwyższe Superdrzewo (50 m)
    { lx: 50, lz: 12, h: 36 },
    { lx: 38, lz: 40, h: 34 },
    { lx: 8, lz: 42, h: 38 },
    { lx: -10, lz: 22, h: 32 },
    { lx: -4, lz: -8, h: 34 },
    { lx: 24, lz: -18, h: 36 },
    { lx: 48, lz: -12, h: 30 },
    { lx: 68, lz: 26, h: 28 },
    { lx: 62, lz: -28, h: 28 },
    { lx: -24, lz: 44, h: 26 },
    { lx: 26, lz: 62, h: 28 },
  ];

  const trunkGeo = new THREE.CylinderGeometry(2.6, 5.2, 1, 10);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    roughness: 0.65,
    emissive: 0x065f46,
    emissiveIntensity: 0.35,
  });
  const stTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);

  const canopyGeo = new THREE.CylinderGeometry(12.5, 2.8, 5.5, 12);
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.25,
    emissive: 0x9333ea,
    emissiveIntensity: 0.72,
  });
  const stCanopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCoords.length);

  const trunkPlacements: GroundedPlacement[] = [];
  const canopyPlacements: GroundedPlacement[] = [];
  const dummy = new THREE.Object3D();
  const neonPalette = [new THREE.Color('#c084fc'), new THREE.Color('#38bdf8'), new THREE.Color('#f472b6')];

  treeCoords.forEach((t, idx) => {
    const tp: GroundedPlacement = { lx: t.lx, lz: t.lz, baseY: 0, rotY: idx * 0.5, sx: 1, sy: t.h, sz: 1 };
    trunkPlacements.push(tp);
    dummy.position.set(tp.lx, tp.baseY, tp.lz);
    dummy.rotation.set(0, tp.rotY, 0);
    dummy.scale.set(tp.sx, tp.sy, tp.sz);
    dummy.updateMatrix();
    stTrunks.setMatrixAt(idx, dummy.matrix);

    const cp: GroundedPlacement = {
      lx: t.lx,
      lz: t.lz,
      baseY: t.h - 2.2,
      rotY: idx * 0.5,
      sx: t.h / 36,
      sy: 1,
      sz: t.h / 36,
    };
    canopyPlacements.push(cp);
    dummy.position.set(cp.lx, cp.baseY, cp.lz);
    dummy.scale.set(cp.sx, cp.sy, cp.sz);
    dummy.updateMatrix();
    stCanopies.setMatrixAt(idx, dummy.matrix);
    stCanopies.setColorAt(idx, neonPalette[idx % neonPalette.length]);
  });

  stTrunks.instanceMatrix.needsUpdate = true;
  stCanopies.instanceMatrix.needsUpdate = true;
  if (stCanopies.instanceColor) stCanopies.instanceColor.needsUpdate = true;
  group.add(stTrunks, stCanopies);
  groundedInstanced.push({ mesh: stTrunks, placements: trunkPlacements });
  groundedInstanced.push({ mesh: stCanopies, placements: canopyPlacements });

  // Centralny pierścień świetlny Garden Rhapsody
  const rhapsodyRing = new THREE.Mesh(
    new THREE.TorusGeometry(14, 0.7, 8, 36),
    new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
  );
  rhapsodyRing.rotation.x = Math.PI / 2;
  rhapsodyRing.position.set(22, 48, 14);
  group.add(rhapsodyRing);
  pulsingElements.push({
    mesh: rhapsodyRing,
    baseY: 48,
    ampY: 1.8,
    baseScale: 1.0,
    ampScale: 0.14,
    speed: 0.0036,
  });

  return { group, shimmerMeshes, pulsingElements, groundedInstanced, groundedObjects };
}

/**
 * 12. Dubaj — Wyspa Palmowa (Palm Jumeirah):
 * Prawdziwy 5-kilometrowy obrys wyspy rysuje mapa Mapbox w skali 1:1 — nie nakładamy sztucznej
 * miniaturowej płyty ani fałszywej laguny! Dodajemy elementy architektoniczne w skali 1:1 na osi pnia:
 * estakadę kolejki Palm Monorail, aleję nadmorskich willi i palm oraz złoty pawilon bramy Atlantis.
 */
function buildPalmJumeirahBiome(): BuiltBiomeResult {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  // 1. Estakada kolei Palm Monorail wzdłuż osi pnia (segmenty na filarach wpuszczonych -4m w grunt)
  const monorailMat = new THREE.MeshStandardMaterial({
    color: 0xffb829,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.35,
  });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 });
  for (let z = -120; z <= 120; z += 48) {
    const seg = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 46), monorailMat);
    beam.position.y = 7.2;
    seg.add(beam);
    for (const pz of [-15, 15]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 11.2, 8), pillarMat);
      pillar.position.set(0, 1.6, pz);
      seg.add(pillar);
    }
    seg.position.set(0, 0, z);
    group.add(seg);
    groundedObjects.push({ obj: seg, lx: 0, lz: z, baseY: 0 });
  }

  // 2. Szczegółowa sylwetka resortu Atlantis The Palm (schodkowe wieże, mauretański łuk, 3 turkusowe kopuły, pasy okien)
  const atlantisGroup = new THREE.Group();
  const atlantisMat = new THREE.MeshStandardMaterial({
    color: 0xe6a15c,
    roughness: 0.42,
    metalness: 0.28,
    emissive: 0x92400e,
    emissiveIntensity: 0.28,
  });
  const atlantisWindowMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0xfde68a,
    emissiveIntensity: 0.55,
    roughness: 0.15,
    metalness: 0.8,
  });
  const domeMat = new THREE.MeshStandardMaterial({
    color: 0x14b8a6,
    emissive: 0x0d9488,
    emissiveIntensity: 0.45,
    metalness: 0.45,
    roughness: 0.3,
  });

  for (const sx of [-1, 1]) {
    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(22, 26, 15), atlantisMat);
    towerBase.position.set(sx * 19, 9, 0);
    atlantisGroup.add(towerBase);
    const towerUpper = new THREE.Mesh(new THREE.BoxGeometry(15, 16, 12), atlantisMat);
    towerUpper.position.set(sx * 17, 29, 0);
    atlantisGroup.add(towerUpper);
    const windowStrip = new THREE.Mesh(new THREE.BoxGeometry(15.6, 11, 12.4), atlantisWindowMat);
    windowStrip.position.set(sx * 17, 29, 0);
    atlantisGroup.add(windowStrip);
    const sideDome = new THREE.Mesh(new THREE.SphereGeometry(5.5, 16, 12), domeMat);
    sideDome.scale.set(1, 1.35, 1);
    sideDome.position.set(sx * 17, 40.5, 0);
    atlantisGroup.add(sideDome);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.1, 6, 8), domeMat);
    spire.position.set(sx * 17, 48.5, 0);
    atlantisGroup.add(spire);
  }
  // Centralny łuk Royal Bridge Suite i główna kopuła
  const atlantisBridge = new THREE.Mesh(new THREE.BoxGeometry(24, 9.5, 11.5), atlantisMat);
  atlantisBridge.position.set(0, 29, 0);
  atlantisGroup.add(atlantisBridge);
  const archHighlight = new THREE.Mesh(new THREE.TorusGeometry(9.5, 1.5, 8, 24, Math.PI), atlantisMat);
  archHighlight.position.set(0, 16.5, 0);
  atlantisGroup.add(archHighlight);
  const centralDome = new THREE.Mesh(new THREE.SphereGeometry(6.8, 18, 12), domeMat);
  centralDome.scale.set(1, 1.4, 1);
  centralDome.position.set(0, 38.5, 0);
  atlantisGroup.add(centralDome);

  atlantisGroup.position.set(0, 0, -155);
  group.add(atlantisGroup);
  groundedObjects.push({ obj: atlantisGroup, lx: 0, lz: -155, baseY: 0 });

  // 3. Szczegółowe wielopoziomowe wille nadmorskie wzdłuż bulwaru pnia w jednym InstancedMesh
  const villaCoords: { lx: number; lz: number; rotY: number }[] = [];
  const palmTrees: { lx: number; lz: number; scale: number }[] = [];
  for (const side of [-1, 1]) {
    for (let i = -5; i <= 5; i++) {
      const lz = i * 24;
      villaCoords.push({ lx: side * 26, lz, rotY: side > 0 ? 0 : Math.PI });
      palmTrees.push({ lx: side * 14, lz: lz + 6, scale: 0.78 });
      palmTrees.push({ lx: side * 38, lz: lz - 5, scale: 0.72 });
    }
  }

  const villaGeo = createDetailedDubaiVillaGeometry();
  const villaMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    emissive: 0xffb829,
    emissiveIntensity: 0.16,
    flatShading: true,
  });
  const villasInst = new THREE.InstancedMesh(villaGeo, villaMat, villaCoords.length);
  const villaPlacements: GroundedPlacement[] = [];
  const dummy = new THREE.Object3D();
  villaCoords.forEach((v, idx) => {
    const p: GroundedPlacement = { lx: v.lx, lz: v.lz, baseY: 0, rotY: v.rotY, sx: 1, sy: 1, sz: 1 };
    villaPlacements.push(p);
    dummy.position.set(p.lx, p.baseY, p.lz);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    villasInst.setMatrixAt(idx, dummy.matrix);
  });
  villasInst.instanceMatrix.needsUpdate = true;
  group.add(villasInst);
  groundedInstanced.push({ mesh: villasInst, placements: villaPlacements });

  // 4. Szpalery palm daktylowych z rozłożystymi liśćmi (palmMode: true)
  addInstancedForestClusters(group, groundedInstanced, {
    coniferCoords: [],
    deciduousCoords: palmTrees,
    deciduousPalette: ['#10b981', '#059669', '#22c55e'],
    palmMode: true,
  });

  return { group, shimmerMeshes, pulsingElements: [], groundedInstanced, groundedObjects };
}

export function buildParkLandmarkBiome(landmarkId: string): BuiltBiomeResult | null {
  switch (landmarkId) {
    case 'yellowstone-park':
      return buildYellowstoneBiome();
    case 'grand-canyon':
      return buildGrandCanyonBiome();
    case 'serengeti-park':
      return buildSerengetiBiome();
    case 'bialowieza-park':
      return buildBialowiezaBiome();
    case 'banff-park':
      return buildBanffBiome();
    case 'great-barrier-reef':
      return buildBarrierReefBiome();
    case 'svalbard-vault':
      return buildSvalbardVaultBiome();
    case 'ilulissat-greenland':
    case 'iqaluit-nunavut':
    case 'arashiyama-bamboo':
    case 'fushimi-inari-kyoto':
      return {
        group: new THREE.Group(),
        shimmerMeshes: [],
        pulsingElements: [],
        groundedInstanced: [],
        groundedObjects: [],
      };
    case 'arctowski-station':
      return buildArctowskiStationBiome();
    case 'versailles-gardens':
      return buildVersaillesGardensBiome();
    case 'kenrokuen-garden':
      return buildKenrokuenGardenBiome();
    case 'gardens-by-the-bay':
      return buildGardensByTheBayBiome();
    case 'palm-jumeirah':
      return buildPalmJumeirahBiome();
    default:
      return null;
  }
}
