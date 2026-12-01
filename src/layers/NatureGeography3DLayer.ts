import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import {
  acquireSharedMapboxRenderer,
  releaseSharedMapboxRenderer,
  requestSafeMapRepaint,
} from '../utils/sharedMapboxRenderer';
import {
  ALL_NATURE_GEOGRAPHY_DATA,
  AQUATIC_PARKS_DATA,
  LAKES_AND_PONDS_DATA,
  MOUNTAIN_PEAKS_DATA,
  NatureGeographyItem,
} from '../config/natureGeographyData';
import { LANDMARKS_DATA } from '../config/landmarksData';
import {
  buildParkLandmarkBiome,
  GroundedPlacement,
  PARK_LANDMARK_IDS,
  PulsingBiomeElement,
  TerrainGroundedInstanced,
  TerrainGroundedObject,
} from './NatureBiomesBuilder';
import {
  buildGlbFloraForMapPark,
  GLB_ENHANCED_PARK_IDS,
} from './NatureGlbParkPopulator';
import {
  updateUnifiedMarkerClustering,
  getNatureLodSpec,
  LodClusterableEntry,
} from '../utils/lodClustering';

export const NATURE_GEOGRAPHY_3D_LAYER_ID = 'terravision-nature-geography-3d-layer';

const DEM_SOURCE_ID = 'terravision-mapbox-dem-terrain';

const APPLE_WATER_FILL_LAYER_ID = 'terravision-apple-water-fill';
const APPLE_WATER_SHIMMER_LAYER_ID = 'terravision-apple-water-shimmer';
const APPLE_WATER_SHORELINE_LAYER_ID = 'terravision-apple-water-shoreline';
const APPLE_WATERWAY_GLOW_LAYER_ID = 'terravision-apple-waterway-glow';

const VECTOR_PEAKS_LABEL_LAYER_ID = 'terravision-vector-mountain-peaks-labels';
const MOUNTAIN_RIDGES_SOURCE_ID = 'terravision-mountain-ridges-source';
const MOUNTAIN_RIDGES_GLOW_LAYER_ID = 'terravision-mountain-ridges-glow';
const MOUNTAIN_RIDGES_CORE_LAYER_ID = 'terravision-mountain-ridges-core';

const AQUATIC_PARKS_SOURCE_ID = 'terravision-aquatic-parks-source';
const AQUATIC_PARKS_HALO_LAYER_ID = 'terravision-aquatic-parks-halo';
const AQUATIC_PARKS_RING_LAYER_ID = 'terravision-aquatic-parks-ring';
const VECTOR_PARKS_FILL_LAYER_ID = 'terravision-vector-parks-fill';
const VECTOR_PARKS_OUTLINE_LAYER_ID = 'terravision-vector-parks-outline';

interface NatureSceneEntry {
  id: string;
  lng: number;
  lat: number;
  natureKind: NatureGeographyItem['natureKind'];
  elevationMetersNum: number;
  group: THREE.Group;
  shimmerMeshes: THREE.Mesh[];
  pulsingElements: PulsingBiomeElement[];
  groundedInstanced: TerrainGroundedInstanced[];
  baseGroundedInstancedCount: number;
  groundedObjects: TerrainGroundedObject[];
  glbFloraGroup: THREE.Group;
  glbFloraState: 'idle' | 'loading' | 'loaded';
  primitiveFloraMeshes: THREE.Object3D[];
  mercatorOrigin: mapboxgl.MercatorCoordinate;
  meterScale: number;
  terrainBaked: boolean;
  bakedZoomBoost: number;
  bakedCenterElev: number;
}

/**
 * Buduje subtelny, terenowy znak wysokościowy (triangulacyjny kopczyk / znacznik wierzchołkowy)
 * zakotwiczony w rzeczywistej rzeźbie DEM — bez sztucznych, wielkich stożków zasłaniających prawdziwe góry 3D.
 */
function buildLowPolyPeak3DMesh(_item: NatureGeographyItem): {
  group: THREE.Group;
  shimmerMeshes: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];

  // Niski kamienny cokół triangulacyjny wpuszczony -4m w stok, żeby nigdy nie lewitował na ostrej grani
  const cairnBase = new THREE.Mesh(
    new THREE.CylinderGeometry(1.6, 3.2, 6.2, 6),
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.85,
      flatShading: true,
    })
  );
  cairnBase.position.y = -0.9;
  group.add(cairnBase);

  const summitPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 10.5, 10),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      metalness: 0.5,
      roughness: 0.25,
    })
  );
  summitPole.position.y = 6.8;
  group.add(summitPole);

  const summitBeaconOrb = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.4, 0),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
  );
  summitBeaconOrb.position.y = 12.6;
  group.add(summitBeaconOrb);
  shimmerMeshes.push(summitBeaconOrb);

  return { group, shimmerMeshes };
}

/**
 * Jeziora i stawy (Morskie Oko, Śniardwy, Genewskie, Bajkał) korzystają z rzeczywistej,
 * dopasowanej do linii brzegowej i terenu DEM warstwy wodnej Mapbox (APPLE_WATER_*),
 * bez sztucznego, płaskiego okrągłego dysku placeholderowego wcinającego się w zbocza.
 */
function buildLakeWaterShimmer3DMesh(_item: NatureGeographyItem): {
  group: THREE.Group;
  shimmerMeshes: THREE.Mesh[];
} {
  return { group: new THREE.Group(), shimmerMeshes: [] };
}

/**
 * ZADANIE 3 (zróżnicowane kompozycje parkowe zakotwiczone punktowo na rzeczywistym terenie DEM):
 * Zero wielkich, płaskich, sztywnych płyt/dysków lewitujących nad zboczami!
 * Każdy element (drzewa, głazy, kładki, pomosty) próbkuje własną wysokość DEM i jest wpuszczony poniżej gruntu.
 * - park-tatrzanski-aquatic: granitowe głazy morenowe, bór świerkowo-limbowy (85% iglastych) i górski pomost
 * - park-plitvice-aquatic: bloki trawertynowe, segmenty kładki dopasowane do stoku i bukowo-jodłowa puszcza (65% liściastych)
 * - park-wigierski-aquatic: mszyste kępy torfowe, bór sosnowo-brzozowy o białych pniach brzóz i segmentowy pomost
 */
function buildAquaticParkEcosystem3DMesh(item: NatureGeographyItem): {
  group: THREE.Group;
  shimmerMeshes: THREE.Mesh[];
  groundedInstanced: TerrainGroundedInstanced[];
  groundedObjects: TerrainGroundedObject[];
} {
  const group = new THREE.Group();
  const shimmerMeshes: THREE.Mesh[] = [];
  const groundedInstanced: TerrainGroundedInstanced[] = [];
  const groundedObjects: TerrainGroundedObject[] = [];

  const isPlitvice = item.id === 'park-plitvice-aquatic';
  const isWigry = item.id === 'park-wigierski-aquatic';
  const innerClearR = isPlitvice ? 22 : isWigry ? 26 : 24;

  const woodMat = new THREE.MeshStandardMaterial({
    color: isPlitvice ? 0xb45309 : 0x78350f,
    roughness: 0.78,
    metalness: 0.08,
  });

  // Segmenty kładki / pomostu zakotwiczone indywidualnie na zboczu DEM (z palami wpuszczonymi -3.5m w grunt)
  const buildBoardwalkSegment = (lx: number, lz: number, len: number, rotY: number) => {
    const seg = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, len), woodMat);
    deck.position.y = 0.85;
    seg.add(deck);
    for (const pz of [-len * 0.36, len * 0.36]) {
      for (const px of [-1.2, 1.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.6, 6), woodMat);
        post.position.set(px, -1.4, pz);
        seg.add(post);
      }
    }
    seg.rotation.y = rotY;
    seg.position.set(lx, 0, lz);
    group.add(seg);
    groundedObjects.push({ obj: seg, lx, lz, baseY: 0 });
  };

  if (isPlitvice) {
    // Zakotwiczone na zboczu progi trawertynowe + 3 krótkie segmenty zygzakowatej kładki
    const rockGeo = new THREE.DodecahedronGeometry(3.8, 0);
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0xd6d3d1,
      roughness: 0.85,
      flatShading: true,
    });
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, 18);
    const rockPlacements: GroundedPlacement[] = [];
    const rDummy = new THREE.Object3D();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const dist = innerClearR + 4 + (i % 3) * 8;
      const sc = 0.75 + (i % 4) * 0.28;
      const p: GroundedPlacement = {
        lx: Math.cos(a) * dist,
        lz: Math.sin(a) * dist,
        baseY: -0.6,
        rotY: i * 0.9,
        sx: sc * 1.25,
        sy: sc * 0.6,
        sz: sc,
      };
      rockPlacements.push(p);
      rDummy.position.set(p.lx, p.baseY, p.lz);
      rDummy.rotation.set(0, p.rotY, 0);
      rDummy.scale.set(p.sx, p.sy, p.sz);
      rDummy.updateMatrix();
      rockMesh.setMatrixAt(i, rDummy.matrix);
    }
    rockMesh.instanceMatrix.needsUpdate = true;
    rockMesh.userData.__isPrimitiveFlora = true;
    group.add(rockMesh);
    groundedInstanced.push({ mesh: rockMesh, placements: rockPlacements });

    buildBoardwalkSegment(-14, -10, 14, 0.55);
    buildBoardwalkSegment(0, 2, 14, -0.35);
    buildBoardwalkSegment(13, 14, 14, 0.45);
  } else if (isWigry) {
    // Mszyste kępy torfowe + segmentowa kładka przy brzegu Jeziora Wigry (zero płaskiej płyty)
    const mossGeo = new THREE.DodecahedronGeometry(3.4, 1);
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x65a30d,
      roughness: 0.92,
      flatShading: true,
    });
    const mossMesh = new THREE.InstancedMesh(mossGeo, mossMat, 16);
    const mossPlacements: GroundedPlacement[] = [];
    const mDummy = new THREE.Object3D();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const dist = innerClearR + 6 + (i % 4) * 7;
      const sc = 0.8 + (i % 3) * 0.3;
      const p: GroundedPlacement = {
        lx: Math.cos(a) * dist,
        lz: Math.sin(a) * dist,
        baseY: -0.9,
        rotY: i * 1.3,
        sx: sc * 1.4,
        sy: sc * 0.45,
        sz: sc * 1.1,
      };
      mossPlacements.push(p);
      mDummy.position.set(p.lx, p.baseY, p.lz);
      mDummy.rotation.set(0, p.rotY, 0);
      mDummy.scale.set(p.sx, p.sy, p.sz);
      mDummy.updateMatrix();
      mossMesh.setMatrixAt(i, mDummy.matrix);
    }
    mossMesh.instanceMatrix.needsUpdate = true;
    mossMesh.userData.__isPrimitiveFlora = true;
    group.add(mossMesh);
    groundedInstanced.push({ mesh: mossMesh, placements: mossPlacements });

    buildBoardwalkSegment(12, 14, 15, 0.72);
    buildBoardwalkSegment(22, 24, 14, 0.42);
  } else {
    // Tatrzański PN: indywidualnie uziemione granitowe głazy morenowe + krótki górski pomost (zero lewitującego dysku!)
    const graniteGeo = new THREE.DodecahedronGeometry(3.2, 0);
    const graniteMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.9,
      flatShading: true,
    });
    const boulderMesh = new THREE.InstancedMesh(graniteGeo, graniteMat, 20);
    const boulderPlacements: GroundedPlacement[] = [];
    const bDummy = new THREE.Object3D();
    for (let b = 0; b < 20; b++) {
      const a = (b / 20) * Math.PI * 2;
      const dist = innerClearR + 4 + (b % 4) * 6.5;
      const sc = 0.75 + (b % 3) * 0.35;
      const p: GroundedPlacement = {
        lx: Math.cos(a) * dist,
        lz: Math.sin(a) * dist,
        baseY: -0.7,
        rotY: b * 0.85,
        sx: sc * 1.25,
        sy: sc * 0.65,
        sz: sc * 0.95,
      };
      boulderPlacements.push(p);
      bDummy.position.set(p.lx, p.baseY, p.lz);
      bDummy.rotation.set(0, p.rotY, 0);
      bDummy.scale.set(p.sx, p.sy, p.sz);
      bDummy.updateMatrix();
      boulderMesh.setMatrixAt(b, bDummy.matrix);
    }
    boulderMesh.instanceMatrix.needsUpdate = true;
    boulderMesh.userData.__isPrimitiveFlora = true;
    group.add(boulderMesh);
    groundedInstanced.push({ mesh: boulderMesh, placements: boulderPlacements });

    buildBoardwalkSegment(0, innerClearR - 2, 13, 0);
  }

  // Zróżnicowany skład drzewostanu wg regionu (pnie wpuszczone -1.6 m w zbocze, by nigdy nie wisiały nad stokiem)
  const coniferCount = isPlitvice ? 32 : isWigry ? 48 : 84;
  const deciduousCount = isPlitvice ? 72 : isWigry ? 52 : 16;
  const totalTrees = coniferCount + deciduousCount;

  const trunkGeo = new THREE.CylinderGeometry(0.55, 0.78, 7.2, 7);
  trunkGeo.translate(0, 2.0, 0); // Sięga od y = -1.6 do y = +5.6
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.9,
  });
  const trunksInstanced = new THREE.InstancedMesh(trunkGeo, trunkMat, totalTrees);

  const coniferGeo = new THREE.ConeGeometry(4.0, 15.0, 7);
  coniferGeo.translate(0, 11.0, 0);
  const coniferMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.72,
    flatShading: true,
    emissive: 0x064e3b,
    emissiveIntensity: 0.24,
  });
  const conifersInstanced = new THREE.InstancedMesh(coniferGeo, coniferMat, coniferCount);

  const deciduousGeo = new THREE.DodecahedronGeometry(4.8, 1);
  deciduousGeo.translate(0, 9.2, 0);
  const deciduousMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.65,
    flatShading: true,
    emissive: 0x065f46,
    emissiveIntensity: 0.2,
  });
  const deciduousInstanced = new THREE.InstancedMesh(
    deciduousGeo,
    deciduousMat,
    deciduousCount
  );

  const dummy = new THREE.Object3D();
  const barkBrown = new THREE.Color('#5c3a21');
  const birchWhite = new THREE.Color('#e2e8f0');
  const coniferColors = isPlitvice
    ? [new THREE.Color('#047857'), new THREE.Color('#0d9488')]
    : [new THREE.Color('#064e3b'), new THREE.Color('#065f46'), new THREE.Color('#047857')];
  const deciduousColors = isPlitvice
    ? [new THREE.Color('#22c55e'), new THREE.Color('#84cc16'), new THREE.Color('#eab308'), new THREE.Color('#f97316')]
    : isWigry
      ? [new THREE.Color('#4ade80'), new THREE.Color('#a3e635'), new THREE.Color('#facc15')]
      : [new THREE.Color('#15803d'), new THREE.Color('#65a30d')];

  const trunkPlacements: GroundedPlacement[] = [];
  const coniferPlacements: GroundedPlacement[] = [];
  const deciduousPlacements: GroundedPlacement[] = [];

  let trunkIdx = 0;
  let coniferIdx = 0;
  let decIdx = 0;

  for (let i = 0; i < coniferCount; i++) {
    const angle = (i / coniferCount) * Math.PI * 2 + (i % 3) * 0.14;
    if (!isPlitvice && Math.abs(angle - Math.PI / 2) < 0.22) continue;

    const dist = innerClearR + 12 + (i % 5) * 11.5;
    const scale = (isPlitvice ? 0.78 : 0.88) + ((i * 7) % 10) * 0.045;
    const p: GroundedPlacement = {
      lx: Math.cos(angle) * dist,
      lz: Math.sin(angle) * dist,
      baseY: 0,
      rotY: i * 1.1,
      sx: scale,
      sy: scale,
      sz: scale,
    };
    coniferPlacements.push(p);
    trunkPlacements.push(p);

    dummy.position.set(p.lx, p.baseY, p.lz);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();

    conifersInstanced.setMatrixAt(coniferIdx, dummy.matrix);
    conifersInstanced.setColorAt(coniferIdx, coniferColors[coniferIdx % coniferColors.length]);
    coniferIdx++;
    trunksInstanced.setMatrixAt(trunkIdx, dummy.matrix);
    trunksInstanced.setColorAt(trunkIdx, barkBrown);
    trunkIdx++;
  }

  for (let j = 0; j < deciduousCount; j++) {
    const angle = ((j + 0.5) / deciduousCount) * Math.PI * 2;
    if (!isPlitvice && Math.abs(angle - Math.PI / 2) < 0.22) continue;

    const dist = innerClearR + 10 + (j % 4) * 12.5;
    const scale = 0.8 + ((j * 5) % 9) * 0.055;
    const p: GroundedPlacement = {
      lx: Math.cos(angle) * dist,
      lz: Math.sin(angle) * dist,
      baseY: 0,
      rotY: j * 0.8,
      sx: scale,
      sy: scale,
      sz: scale,
    };
    deciduousPlacements.push(p);
    trunkPlacements.push(p);

    dummy.position.set(p.lx, p.baseY, p.lz);
    dummy.rotation.set(0, p.rotY, 0);
    dummy.scale.set(p.sx, p.sy, p.sz);
    dummy.updateMatrix();

    deciduousInstanced.setMatrixAt(decIdx, dummy.matrix);
    deciduousInstanced.setColorAt(decIdx, deciduousColors[decIdx % deciduousColors.length]);
    decIdx++;
    trunksInstanced.setMatrixAt(trunkIdx, dummy.matrix);
    trunksInstanced.setColorAt(trunkIdx, isWigry ? birchWhite : barkBrown);
    trunkIdx++;
  }

  trunksInstanced.count = trunkIdx;
  conifersInstanced.count = coniferIdx;
  deciduousInstanced.count = decIdx;
  trunksInstanced.instanceMatrix.needsUpdate = true;
  if (trunksInstanced.instanceColor) trunksInstanced.instanceColor.needsUpdate = true;
  conifersInstanced.instanceMatrix.needsUpdate = true;
  if (conifersInstanced.instanceColor) conifersInstanced.instanceColor.needsUpdate = true;
  deciduousInstanced.instanceMatrix.needsUpdate = true;
  if (deciduousInstanced.instanceColor) deciduousInstanced.instanceColor.needsUpdate = true;

  trunksInstanced.userData.__isPrimitiveFlora = true;
  conifersInstanced.userData.__isPrimitiveFlora = true;
  deciduousInstanced.userData.__isPrimitiveFlora = true;
  group.add(trunksInstanced);
  group.add(conifersInstanced);
  group.add(deciduousInstanced);

  groundedInstanced.push(
    { mesh: trunksInstanced, placements: trunkPlacements },
    { mesh: conifersInstanced, placements: coniferPlacements },
    { mesh: deciduousInstanced, placements: deciduousPlacements }
  );

  return {
    group,
    shimmerMeshes,
    groundedInstanced,
    groundedObjects,
  };
}

export class NatureGeography3DLayerManager implements mapboxgl.CustomLayerInterface {
  public id = NATURE_GEOGRAPHY_3D_LAYER_ID;
  public type: 'custom' = 'custom';
  public renderingMode: '3d' = '3d';

  private map: mapboxgl.Map;
  private renderer: THREE.WebGLRenderer | null = null;
  private camera: THREE.Camera;
  private entries: NatureSceneEntry[] = [];
  private htmlMarkers: {
    marker: mapboxgl.Marker;
    item: NatureGeographyItem;
    el: HTMLElement;
    priority: number;
    minZoom: number;
  }[] = [];
  private activeNatureItemId: string | null = null;

  private onSelectNatureItem: (item: NatureGeographyItem) => void;

  private showMountains = true;
  private showLakes = true;
  private showParks = true;
  private markersSuppressed = false;

  private shimmerTimerId: number | null = null;
  private isTerrainActive = false;
  private isDestroyed = false;
  private scratchBaseProjMat = new THREE.Matrix4();
  private scratchModelMat = new THREE.Matrix4();
  private scratchRotXMat = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  private scratchScaleVec = new THREE.Vector3();
  private scratchDummy = new THREE.Object3D();
  private onZoomSyncHandler: (() => void) | null = null;
  private onMoveHorizonHandler: (() => void) | null = null;
  private onZoomHorizonHandler: (() => void) | null = null;
  private onMoveEndParksHandler: (() => void) | null = null;
  private onVectorPeakClickHandler: ((e: mapboxgl.MapLayerMouseEvent) => void) | null = null;
  private onVectorPeakEnterHandler: (() => void) | null = null;
  private onVectorPeakLeaveHandler: (() => void) | null = null;

  constructor(
    map: mapboxgl.Map,
    onSelectNatureItem: (item: NatureGeographyItem) => void
  ) {
    this.map = map;
    this.onSelectNatureItem = onSelectNatureItem;
    this.camera = new THREE.Camera();
  }

  public init(): void {
    // 0. Trójwymiarowa rzeźba terenu DEM (mapbox-dem) dla realistycznego wypiętrzenia Tatr, Alp i Himalajów
    try {
      if (!this.map.getSource(DEM_SOURCE_ID)) {
        this.map.addSource(DEM_SOURCE_ID, {
          type: 'raster-dem',
          url: 'mapbox://mapbox.mapbox-terrain-dem-v1',
          tileSize: 512,
          maxzoom: 14,
        });
      }
      this.syncTerrainByZoom();
      this.onZoomSyncHandler = () => this.syncTerrainByZoom();
      this.map.on('zoom', this.onZoomSyncHandler);
    } catch {
      // Fallback
    }

    // 1. ZADANIE 2: Warstwa Wodna w stylu Apple Maps (source-layer: 'water' oraz 'waterway')
    this.initAppleWaterLayers();

    // 2. ZADANIE 1: Szczyty i Pasma Górskie (wektorowe szczyty Mapbox + linie grzbietów pasm górskich)
    this.initMountainVectorLayers();

    // 3. ZADANIE 3: Inteligentne Parki Narodowe ze Stawami (przecięcia z wodą + niebiesko-zielona poświata ekosystemów)
    this.initIntelligentAquaticParksLayers();

    // 4. Makiety 3D w Three.js:
    // A) 16 obiektów z NatureGeographyData (Szczyty, Jeziora, Ekosystemy Wodne)
    const addSceneLighting = (grp: THREE.Group) => {
      grp.add(new THREE.AmbientLight(0xffffff, 1.85));
      const sunLight = new THREE.DirectionalLight(0xfffbeb, 2.4);
      sunLight.position.set(120, 260, 140);
      grp.add(sunLight);
      const skyLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
      skyLight.position.set(-110, 180, -110);
      grp.add(skyLight);
    };

    const collectPrimitiveFlora = (root: THREE.Group): THREE.Object3D[] => {
      const list: THREE.Object3D[] = [];
      root.traverse((obj) => {
        if (obj.userData?.__isPrimitiveFlora) {
          list.push(obj);
        }
      });
      return list;
    };

    const natureEntries: NatureSceneEntry[] = ALL_NATURE_GEOGRAPHY_DATA.map((item) => {
      let builtGroup: THREE.Group;
      let shimmerMeshes: THREE.Mesh[];
      let groundedInstanced: TerrainGroundedInstanced[] = [];
      let groundedObjects: TerrainGroundedObject[] = [];

      if (item.natureKind === 'peak' || item.natureKind === 'mountain-range') {
        const res = buildLowPolyPeak3DMesh(item);
        builtGroup = res.group;
        shimmerMeshes = res.shimmerMeshes;
      } else if (item.natureKind === 'lake') {
        const res = buildLakeWaterShimmer3DMesh(item);
        builtGroup = res.group;
        shimmerMeshes = res.shimmerMeshes;
      } else {
        const res = buildAquaticParkEcosystem3DMesh(item);
        builtGroup = res.group;
        shimmerMeshes = res.shimmerMeshes;
        groundedInstanced = res.groundedInstanced;
        groundedObjects = res.groundedObjects;
      }

      const glbFloraGroup = new THREE.Group();
      glbFloraGroup.visible = false;
      builtGroup.add(glbFloraGroup);

      addSceneLighting(builtGroup);
      const mercatorOrigin = mapboxgl.MercatorCoordinate.fromLngLat([item.lng, item.lat], 0);

      return {
        id: item.id,
        lng: item.lng,
        lat: item.lat,
        natureKind: item.natureKind,
        elevationMetersNum: item.elevationMetersNum,
        group: builtGroup,
        shimmerMeshes,
        pulsingElements: [],
        groundedInstanced,
        baseGroundedInstancedCount: groundedInstanced.length,
        groundedObjects,
        glbFloraGroup,
        glbFloraState: 'idle',
        primitiveFloraMeshes: collectPrimitiveFlora(builtGroup),
        mercatorOrigin,
        meterScale: mercatorOrigin.meterInMercatorCoordinateUnits(),
        terrainBaked: false,
        bakedZoomBoost: 1,
        bakedCenterElev: 0,
      };
    });

    // B) Parki Narodowe, Ogrody Świata i Formacje z LANDMARKS_DATA
    const biomeEntries: NatureSceneEntry[] = LANDMARKS_DATA.filter((lm) =>
      PARK_LANDMARK_IDS.has(lm.id)
    )
      .map((lm): NatureSceneEntry | null => {
        const biome = buildParkLandmarkBiome(lm.id);
        if (!biome) return null;
        const glbFloraGroup = new THREE.Group();
        glbFloraGroup.visible = false;
        biome.group.add(glbFloraGroup);
        addSceneLighting(biome.group);
        const mercatorOrigin = mapboxgl.MercatorCoordinate.fromLngLat([lm.lng, lm.lat], 0);
        return {
          id: String(lm.id),
          lng: lm.lng,
          lat: lm.lat,
          natureKind: 'aquatic-park',
          elevationMetersNum: 0,
          group: biome.group,
          shimmerMeshes: biome.shimmerMeshes,
          pulsingElements: biome.pulsingElements,
          groundedInstanced: biome.groundedInstanced,
          baseGroundedInstancedCount: biome.groundedInstanced.length,
          groundedObjects: biome.groundedObjects,
          glbFloraGroup,
          glbFloraState: 'idle',
          primitiveFloraMeshes: collectPrimitiveFlora(biome.group),
          mercatorOrigin,
          meterScale: mercatorOrigin.meterInMercatorCoordinateUnits(),
          terrainBaked: false,
          bakedZoomBoost: 1,
          bakedCenterElev: 0,
        };
      })
      .filter((e): e is NatureSceneEntry => e !== null);

    this.entries = [...natureEntries, ...biomeEntries];

    this.createNatureGlassmorphismMarkers();

    if (!this.map.getLayer(NATURE_GEOGRAPHY_3D_LAYER_ID)) {
      this.map.addLayer(this);
    }

    this.onMoveHorizonHandler = () => {
      this.updateMarkerHorizonVisibility();
    };
    this.onZoomHorizonHandler = () => {
      this.updateMarkerHorizonVisibility();
    };
    this.onMoveEndParksHandler = () => {
      this.analyzeVisibleParkWaterIntersections();
    };

    this.map.on('move', this.onMoveHorizonHandler);
    this.map.on('zoom', this.onZoomHorizonHandler);
    this.updateMarkerHorizonVisibility();

    // Dynamiczna analiza przecięć geometrii parków z warstwami wodnymi po załadowaniu kafelków
    this.map.on('moveend', this.onMoveEndParksHandler);

    // Karta Wikipedii i telemetria wysokości n.p.m. po kliknięciu dowolnego wektorowego szczytu na mapie
    if (this.map.getLayer(VECTOR_PEAKS_LABEL_LAYER_ID)) {
      this.onVectorPeakEnterHandler = () => {
        this.map.getCanvas().style.cursor = 'pointer';
      };
      this.onVectorPeakLeaveHandler = () => {
        this.map.getCanvas().style.cursor = '';
      };
      this.onVectorPeakClickHandler = (e: mapboxgl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        const rawName = String(feat.properties?.name || feat.properties?.name_en || '').trim();
        if (!rawName) return;
        const elevVal = Number(feat.properties?.elevation_m);
        const hasElev = Number.isFinite(elevVal) && elevVal > 0;
        const lng = e.lngLat.lng;
        const lat = e.lngLat.lat;

        // Jeśli istnieje już szczegółowy kuratorowany wpis o tej samej nazwie/lokalizacji, użyj go
        const existingCurated = ALL_NATURE_GEOGRAPHY_DATA.find(
          (item) =>
            (item.natureKind === 'peak' || item.natureKind === 'mountain-range') &&
            Math.hypot(item.lng - lng, item.lat - lat) < 0.04
        );
        if (existingCurated) {
          this.focusNatureItem(existingCurated);
          return;
        }

        const wikiSlug = rawName.replace(/\s+/g, '_');
        const dynamicPeakItem: NatureGeographyItem = {
          id: `vec-peak-${wikiSlug}-${lng.toFixed(2)}`,
          natureKind: 'peak',
          name: rawName,
          category: 'Park Narodowy / Natura',
          city: 'Pasmo Górskie (Mapbox Terrain)',
          country: 'Szczyt Górski',
          flag: '⛰️',
          wikipediaTitle: wikiSlug,
          lng,
          lat,
          elevationMetersNum: hasElev ? Math.round(elevVal) : 0,
          realHeightMeters: hasElev ? `${Math.round(elevVal)} m n.p.m.` : 'Szczyt górski',
          yearBuilt: 'Orogeneza geologiczna',
          architecturalStyle: 'Szczyt / masyw górski na mapie 3D DEM',
          unescoStatus: 'Obiekt orograficzny',
          badgeIcon: 'Mountain',
          primaryColor: '#475569',
          accentColor: '#38bdf8',
          fallbackSummary: `${rawName}${hasElev ? ` (${Math.round(elevVal)} m n.p.m.)` : ''} — szczyt górski rozpoznany na mapie wysokościowej 3D TerraVision.`,
          architectureOrEcologyDetails: hasElev
            ? `Wysokość wierzchołka wynosi ${Math.round(elevVal)} m n.p.m. względem modelu numerycznego terenu (DEM).`
            : 'Wierzchołek w paśmie górskim na numerycznym modelu rzeźby terenu 3D.',
          wildlifeOrCollections: 'Piętra roślinności alpejskiej i górskiej.',
          historicalFacts: [
            `Współrzędne geograficzne szczytu: ${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E.`,
          ],
        };
        this.onSelectNatureItem(dynamicPeakItem);
      };
      this.map.on('mouseenter', VECTOR_PEAKS_LABEL_LAYER_ID, this.onVectorPeakEnterHandler);
      this.map.on('mouseleave', VECTOR_PEAKS_LABEL_LAYER_ID, this.onVectorPeakLeaveHandler);
      this.map.on('click', VECTOR_PEAKS_LABEL_LAYER_ID, this.onVectorPeakClickHandler);
    }

    this.updateMarkerHorizonVisibility();
  }

  /**
   * ZADANIE 2: Wykorzystuje warstwę wodną Mapbox (source-layer: 'water' oraz 'waterway'):
   * głęboki cyjanowo-granatowy odcień, animowany połysk oraz czyste wektorowe brzegi kontrastujące z lądem.
   */
  private initAppleWaterLayers(): void {
    const layers = this.map.getStyle()?.layers || [];
    let beforeRoadOrSymbolId: string | undefined;
    for (const l of layers) {
      if (l.id.includes('road') || l.type === 'symbol') {
        beforeRoadOrSymbolId = l.id;
        break;
      }
    }

    // Głęboka cyjanowo-granatowa tafla wód śródlądowych, jezior i mórz (od zoomu 4.5 w górę)
    if (!this.map.getLayer(APPLE_WATER_FILL_LAYER_ID)) {
      this.map.addLayer(
        {
          id: APPLE_WATER_FILL_LAYER_ID,
          type: 'fill',
          source: 'composite',
          'source-layer': 'water',
          minzoom: 4.5,
          paint: {
            'fill-color': [
              'interpolate',
              ['linear'],
              ['zoom'],
              4.5, '#061a2e',
              9.0, '#082b49',
              13.0, '#0a3d62',
              16.0, '#0c4a6e',
            ],
            'fill-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              4.5, 0.45,
              9.0, 0.78,
              14.0, 0.9,
            ],
          },
        },
        beforeRoadOrSymbolId
      );
    }

    // Pulsująca warstwa połysku światła na zbiornikach wodnych
    if (!this.map.getLayer(APPLE_WATER_SHIMMER_LAYER_ID)) {
      this.map.addLayer(
        {
          id: APPLE_WATER_SHIMMER_LAYER_ID,
          type: 'fill',
          source: 'composite',
          'source-layer': 'water',
          minzoom: 6.5,
          paint: {
            'fill-color': '#38bdf8',
            'fill-opacity': 0.14,
          },
        },
        beforeRoadOrSymbolId
      );
    }

    // Czysty, wektorowy brzeg jezior i stawów wyraźnie kontrastujący z lądem (np. Morskie Oko, Jezioro Genewskie)
    if (!this.map.getLayer(APPLE_WATER_SHORELINE_LAYER_ID)) {
      this.map.addLayer(
        {
          id: APPLE_WATER_SHORELINE_LAYER_ID,
          type: 'line',
          source: 'composite',
          'source-layer': 'water',
          minzoom: 6.5,
          paint: {
            'line-color': '#38bdf8',
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6.5, 0.8,
              11.0, 1.5,
              15.0, 2.4,
            ],
            'line-opacity': 0.82,
            'line-emissive-strength': 1.0,
          },
        },
        beforeRoadOrSymbolId
      );
    }

    // Rzeki i potoki górskie (source-layer: 'waterway')
    if (!this.map.getLayer(APPLE_WATERWAY_GLOW_LAYER_ID)) {
      this.map.addLayer(
        {
          id: APPLE_WATERWAY_GLOW_LAYER_ID,
          type: 'line',
          source: 'composite',
          'source-layer': 'waterway',
          minzoom: 6.5,
          layout: {
            'line-cap': 'round',
            'line-join': 'round',
          },
          paint: {
            'line-color': '#38bdf8',
            'line-width': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6.5, 1.0,
              11.0, 2.2,
              15.0, 4.2,
            ],
            'line-opacity': 0.85,
            'line-emissive-strength': 1.0,
          },
        },
        beforeRoadOrSymbolId
      );
    }

    // Delikatna animacja połysku wody (pulsating opacity)
    if (this.shimmerTimerId === null) {
      this.shimmerTimerId = window.setInterval(() => {
        if (this.isDestroyed || !this.showLakes || this.map.isMoving() || this.map.getZoom() < 6.5) return;
        const pulse = 0.1 + (Math.sin(performance.now() * 0.0022) + 1) * 0.06;
        if (this.map.getStyle() && this.map.getLayer(APPLE_WATER_SHIMMER_LAYER_ID)) {
          this.map.setPaintProperty(
            APPLE_WATER_SHIMMER_LAYER_ID,
            'fill-opacity',
            Number(pulse.toFixed(3))
          );
        }
      }, 240);
    }
  }

  /**
   * ZADANIE 1: Integruje wektorowe szczyty górskie Mapbox oraz linie grzbietów głównych pasm górskich.
   */
  private initMountainVectorLayers(): void {
    const ridgeFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = MOUNTAIN_PEAKS_DATA.filter(
      (item) => item.ridgeCoordinates && item.ridgeCoordinates.length >= 2
    ).map((item) => ({
      type: 'Feature',
      properties: {
        id: item.id,
        name: item.name,
      },
      geometry: {
        type: 'LineString',
        coordinates: item.ridgeCoordinates!,
      },
    }));

    // Dodaj również główne łańcuchy górskie świata (Alpy, Himalaje, Andy, Góry Skaliste)
    const worldRanges: { name: string; coords: [number, number][] }[] = [
      {
        name: 'Łuk Alp (Mont Blanc – Matterhorn – Grossglockner)',
        coords: [
          [6.2, 45.2],
          [6.86, 45.83],
          [7.66, 45.98],
          [9.9, 46.4],
          [12.7, 47.07],
        ],
      },
      {
        name: 'Łańcuch Himalajów Wysokich (Annapurna – Everest – Kanczendzonga)',
        coords: [
          [83.82, 28.59],
          [85.6, 28.2],
          [86.92, 27.99],
          [88.14, 27.7],
        ],
      },
      {
        name: 'Kordyliera Andów (Aconcagua – Huascarán)',
        coords: [
          [-77.6, -9.1],
          [-72.5, -13.16],
          [-68.5, -21.0],
          [-70.01, -32.65],
        ],
      },
    ];

    for (const wr of worldRanges) {
      ridgeFeatures.push({
        type: 'Feature',
        properties: { name: wr.name },
        geometry: {
          type: 'LineString',
          coordinates: wr.coords,
        },
      });
    }

    if (!this.map.getSource(MOUNTAIN_RIDGES_SOURCE_ID)) {
      this.map.addSource(MOUNTAIN_RIDGES_SOURCE_ID, {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: ridgeFeatures,
        },
      });
    }

    if (!this.map.getLayer(MOUNTAIN_RIDGES_GLOW_LAYER_ID)) {
      this.map.addLayer({
        id: MOUNTAIN_RIDGES_GLOW_LAYER_ID,
        type: 'line',
        source: MOUNTAIN_RIDGES_SOURCE_ID,
        minzoom: 3.5,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#38bdf8',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5, 2.5,
            6, 5.5,
            11, 10.0,
          ],
          'line-blur': 3.5,
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5, 0.0,
            5.5, 0.28,
            9.5, 0.42,
          ],
          'line-emissive-strength': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5, 0.22,
            8.5, 0.65,
          ],
        },
      });
    }

    if (!this.map.getLayer(MOUNTAIN_RIDGES_CORE_LAYER_ID)) {
      this.map.addLayer({
        id: MOUNTAIN_RIDGES_CORE_LAYER_ID,
        type: 'line',
        source: MOUNTAIN_RIDGES_SOURCE_ID,
        minzoom: 3.5,
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
        paint: {
          'line-color': '#e0f2fe',
          'line-width': 1.4,
          'line-dasharray': [2, 2],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5, 0.0,
            5.5, 0.6,
            9.5, 0.85,
          ],
          'line-emissive-strength': 0.55,
        },
      });
    }

    // Wektorowe etykiety szczytów z kafelków Mapbox (natural_label / mountain_peak)
    try {
      const styleLayers = this.map.getStyle()?.layers || [];
      const hasNaturalLabel = styleLayers.some(
        (l) => (l as any)['source-layer'] === 'natural_label'
      );
      if (hasNaturalLabel && !this.map.getLayer(VECTOR_PEAKS_LABEL_LAYER_ID)) {
        this.map.addLayer({
          id: VECTOR_PEAKS_LABEL_LAYER_ID,
          type: 'symbol',
          source: 'composite',
          'source-layer': 'natural_label',
          minzoom: 9.0,
          filter: [
            'any',
            ['==', ['get', 'class'], 'peak'],
            ['==', ['get', 'class'], 'volcano'],
            ['==', ['get', 'maki'], 'mountain'],
            ['==', ['get', 'maki'], 'volcano'],
            ['has', 'elevation_m'],
          ],
          layout: {
            'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'elevation_m'], 0]],
            'text-allow-overlap': false,
            'text-field': [
              'case',
              ['has', 'elevation_m'],
              [
                'concat',
                '▲ ',
                ['get', 'name'],
                ' (',
                ['to-string', ['get', 'elevation_m']],
                ' m n.p.m.)',
              ],
              ['concat', '▲ ', ['get', 'name']],
            ],
            'text-size': [
              'interpolate',
              ['linear'],
              ['zoom'],
              7, 10.5,
              12, 12.5,
              15, 14.0,
            ],
            'text-offset': [0, 0.8],
            'text-anchor': 'top',
          },
          paint: {
            'text-color': '#e0f2fe',
            'text-halo-color': '#060914',
            'text-halo-width': 2.0,
          },
        });
      }
    } catch {
      // Fallback
    }
  }

  /**
   * ZADANIE 3: Inteligentne Parki Narodowe ze Stawami — wyróżnienie niebiesko-zieloną poświatą
   * oraz dynamiczne sprawdzanie przecięć geometrii parków (landuse: park / national_park) z wodą (water).
   */
  private initIntelligentAquaticParksLayers(): void {
    const layers = this.map.getStyle()?.layers || [];
    let beforeRoadId: string | undefined;
    for (const l of layers) {
      if (l.id.includes('road') || l.type === 'symbol') {
        beforeRoadId = l.id;
        break;
      }
    }

    // Podświetlenie wektorowych obszarów parkowych i rezerwatów przyrody (landuse: park, national_park, wood)
    if (!this.map.getLayer(VECTOR_PARKS_FILL_LAYER_ID)) {
      this.map.addLayer(
        {
          id: VECTOR_PARKS_FILL_LAYER_ID,
          type: 'fill',
          source: 'composite',
          'source-layer': 'landuse',
          minzoom: 6.0,
          filter: [
            'in',
            ['get', 'class'],
            ['literal', ['park', 'national_park', 'wood', 'scrub', 'grass']],
          ],
          paint: {
            'fill-color': '#065f46',
            'fill-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              6, 0.18,
              11, 0.28,
              15, 0.35,
            ],
          },
        },
        beforeRoadId
      );
    }

    if (!this.map.getLayer(VECTOR_PARKS_OUTLINE_LAYER_ID)) {
      this.map.addLayer(
        {
          id: VECTOR_PARKS_OUTLINE_LAYER_ID,
          type: 'line',
          source: 'composite',
          'source-layer': 'landuse',
          minzoom: 8.0,
          filter: [
            'in',
            ['get', 'class'],
            ['literal', ['park', 'national_park']],
          ],
          paint: {
            'line-color': '#10b981',
            'line-width': 1.3,
            'line-opacity': 0.52,
            'line-emissive-strength': 0.48,
          },
        },
        beforeRoadId
      );
    }

    if (!this.map.getSource(AQUATIC_PARKS_SOURCE_ID)) {
      this.map.addSource(AQUATIC_PARKS_SOURCE_ID, {
        type: 'geojson',
        data: this.buildAquaticParksGeoJSON([]),
      });
    }

    // Subtelna niebiesko-zielona poświata (bioluminescent cyan-emerald halo) tylko na widoku krajowym/regionalnym
    if (!this.map.getLayer(AQUATIC_PARKS_HALO_LAYER_ID)) {
      this.map.addLayer(
        {
          id: AQUATIC_PARKS_HALO_LAYER_ID,
          type: 'circle',
          source: AQUATIC_PARKS_SOURCE_ID,
          minzoom: 4.5,
          maxzoom: 12.8,
          paint: {
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['zoom'],
              4.5, 12,
              8.0, 24,
              12.0, 36,
            ],
            'circle-color': '#06b6d4',
            'circle-blur': 0.9,
            'circle-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              4.5, 0.0,
              6.5, 0.28,
              11.0, 0.34,
              12.8, 0.0,
            ],
            'circle-emissive-strength': 0.55,
          },
        },
        beforeRoadId
      );
    }

    if (!this.map.getLayer(AQUATIC_PARKS_RING_LAYER_ID)) {
      this.map.addLayer(
        {
          id: AQUATIC_PARKS_RING_LAYER_ID,
          type: 'circle',
          source: AQUATIC_PARKS_SOURCE_ID,
          minzoom: 4.5,
          maxzoom: 12.8,
          paint: {
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['zoom'],
              4.5, 5,
              8.0, 10,
              12.0, 15,
            ],
            'circle-color': '#10b981',
            'circle-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              4.5, 0.0,
              6.5, 0.25,
              11.0, 0.28,
              12.8, 0.0,
            ],
            'circle-stroke-width': 1.6,
            'circle-stroke-color': '#38bdf8',
            'circle-emissive-strength': 0.55,
          },
        },
        beforeRoadId
      );
    }
  }

  private buildAquaticParksGeoJSON(
    dynamicPoints: [number, number][]
  ): GeoJSON.FeatureCollection<GeoJSON.Point> {
    const features: GeoJSON.Feature<GeoJSON.Point>[] = AQUATIC_PARKS_DATA.map(
      (park) => ({
        type: 'Feature',
        properties: {
          id: park.id,
          name: park.name,
          kind: 'curated-aquatic-park',
        },
        geometry: {
          type: 'Point',
          coordinates: [park.lng, park.lat],
        },
      })
    );

    for (let i = 0; i < dynamicPoints.length; i++) {
      features.push({
        type: 'Feature',
        properties: {
          id: `dyn-aquatic-${i}`,
          name: 'Chroniony Ekosystem Wodno-Parkowy',
          kind: 'detected-intersection',
        },
        geometry: {
          type: 'Point',
          coordinates: dynamicPoints[i],
        },
      });
    }

    return {
      type: 'FeatureCollection',
      features,
    };
  }

  /**
   * Algorytm sprawdzający w czasie rzeczywistym przecięcia geometrii parków (class: park / national_park)
   * z warstwami wodnymi (source-layer: 'water' / 'waterway') w bieżącym widoku mapy.
   */
  private analyzeVisibleParkWaterIntersections(): void {
    if (!this.showParks || this.map.getZoom() < 10.5) return;

    try {
      const parkFeatures = this.map.querySourceFeatures('composite', {
        sourceLayer: 'landuse',
        filter: [
          'in',
          ['get', 'class'],
          ['literal', ['park', 'national_park']],
        ],
      });

      const waterFeatures = this.map.querySourceFeatures('composite', {
        sourceLayer: 'water',
      });

      if (parkFeatures.length === 0 || waterFeatures.length === 0) return;

      const getBBox = (
        geom: GeoJSON.Geometry
      ): [number, number, number, number] | null => {
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        const visitCoords = (coords: any) => {
          if (typeof coords[0] === 'number' && typeof coords[1] === 'number') {
            if (coords[0] < minX) minX = coords[0];
            if (coords[0] > maxX) maxX = coords[0];
            if (coords[1] < minY) minY = coords[1];
            if (coords[1] > maxY) maxY = coords[1];
          } else if (Array.isArray(coords)) {
            for (let i = 0; i < coords.length; i++) visitCoords(coords[i]);
          }
        };

        if ('coordinates' in geom) {
          visitCoords(geom.coordinates);
        }
        return minX < Infinity ? [minX, minY, maxX, maxY] : null;
      };

      const waterBBoxes = waterFeatures
        .slice(0, 60)
        .map((wf) => getBBox(wf.geometry))
        .filter((b): b is [number, number, number, number] => b !== null);

      const intersectedParkCenters: [number, number][] = [];

      for (let i = 0; i < Math.min(40, parkFeatures.length); i++) {
        const pBox = getBBox(parkFeatures[i].geometry);
        if (!pBox) continue;

        const hasWaterOverlap = waterBBoxes.some(
          (wBox) =>
            pBox[0] <= wBox[2] &&
            pBox[2] >= wBox[0] &&
            pBox[1] <= wBox[3] &&
            pBox[3] >= wBox[1]
        );

        if (hasWaterOverlap) {
          const cx = (pBox[0] + pBox[2]) / 2;
          const cy = (pBox[1] + pBox[3]) / 2;
          if (
            !intersectedParkCenters.some(
              (pt) => Math.hypot(pt[0] - cx, pt[1] - cy) < 0.008
            )
          ) {
            intersectedParkCenters.push([cx, cy]);
          }
        }
        if (intersectedParkCenters.length >= 16) break;
      }

      const src = this.map.getSource(AQUATIC_PARKS_SOURCE_ID) as
        | mapboxgl.GeoJSONSource
        | undefined;
      if (src) {
        src.setData(this.buildAquaticParksGeoJSON(intersectedParkCenters));
      }
    } catch {
      // Fallback
    }
  }

  /**
   * Tworzy kapsułki glassmorphism z czystymi ikonami wektorowymi SVG (góra, fale jeziora, chroniony ekosystem wodno-parkowy)
   * oraz wysokością n.p.m. / głębokością.
   */
  private createNatureGlassmorphismMarkers(): void {
    this.htmlMarkers.forEach((m) => m.marker.remove());
    this.htmlMarkers = [];

    const mountainSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m8 3 4 8 5-5 5 15H2L8 3z"/><path d="M4.14 15.08c2.62-1.57 5.24-1.43 7.86.42 2.74 1.94 5.49 2 8.23.19"/></svg>`;
    const lakeSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 6c.6.5 1.2 1 2.5 1C7 7 7 5 9.5 5c2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 12c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/><path d="M2 18c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.6 0 2.4 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1"/></svg>`;
    const aquaticParkSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22v-7l-2-2"/><path d="M17 8v.8A6 6 0 0 1 13.8 20H10A6.5 6.5 0 0 1 7 8a5 5 0 0 1 10 0Z"/><path d="m14 14-2 2"/></svg>`;

    for (const item of ALL_NATURE_GEOGRAPHY_DATA) {
      const el = document.createElement('div');
      el.className = 'landmark-marker-badge group';
      el.setAttribute('data-nature-id', item.id);

      const isPeak =
        item.natureKind === 'peak' || item.natureKind === 'mountain-range';
      const isLake = item.natureKind === 'lake';

      const iconSvg = isPeak
        ? mountainSvg
        : isLake
          ? lakeSvg
          : aquaticParkSvg;

      const borderAccent = isPeak
        ? 'border-[#38bdf8]/40 hover:border-[#38bdf8]'
        : isLake
          ? 'border-[#0ea5e9]/45 hover:border-[#38bdf8]'
          : 'border-[#10b981]/50 hover:border-[#10b981] shadow-[0_0_18px_rgba(16,185,129,0.32)]';

      const subMetric = isPeak
        ? `${item.elevationMetersNum.toLocaleString('pl-PL')} m n.p.m.`
        : isLake
          ? item.waterDepthMeters?.split(' ')[0] + ' głęb.'
          : 'Ekosystem Wodny 3D';

      el.innerHTML = `
        <div class="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#060a15]/95 hover:bg-[#0c152b] border ${borderAccent} shadow-[0_6px_18px_rgba(0,0,0,0.85)] transition-colors duration-150 cursor-pointer">
          <span class="shrink-0 flex items-center justify-center">${iconSvg}</span>
          <span class="text-[11.5px] font-medium text-white group-hover:text-[#38bdf8] whitespace-nowrap transition-colors">${item.name}</span>
          <span class="px-1.5 py-0.5 rounded-full bg-white/10 text-[10px] font-mono text-[#7dd3fc] whitespace-nowrap">${subMetric}</span>
        </div>
      `;

      el.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.focusNatureItem(item);
      });

      const marker = new mapboxgl.Marker({
        element: el,
        anchor: 'bottom',
        offset: [0, -10],
      })
        .setLngLat([item.lng, item.lat])
        .addTo(this.map);

      const lod = getNatureLodSpec(item.id);
      this.htmlMarkers.push({
        marker,
        item,
        el,
        priority: lod.priority,
        minZoom: lod.minZoom,
      });
    }
  }

  private isItemKindEnabled(kind: NatureGeographyItem['natureKind']): boolean {
    if (kind === 'peak' || kind === 'mountain-range') return this.showMountains;
    if (kind === 'lake') return this.showLakes;
    return this.showParks;
  }

  private updateMarkerHorizonVisibility(): void {
    const clusterEntries: LodClusterableEntry[] = this.htmlMarkers.map((m) => {
      const enabled = !this.markersSuppressed && this.isItemKindEnabled(m.item.natureKind);
      m.el.style.display = enabled ? 'block' : 'none';
      return {
        id: m.item.id,
        lng: m.item.lng,
        lat: m.item.lat,
        el: m.el,
        priority: m.priority,
        minZoom: m.minZoom,
        enabled,
      };
    });

    updateUnifiedMarkerClustering('nature', this.map, clusterEntries, this.activeNatureItemId);
  }

  public clearActiveSelection(): void {
    this.activeNatureItemId = null;
    this.updateMarkerHorizonVisibility();
  }

  public focusNatureItem(item: NatureGeographyItem): void {
    this.activeNatureItemId = item.id;
    this.updateMarkerHorizonVisibility();
    this.onSelectNatureItem(item);

    const targetZoom =
      item.natureKind === 'mountain-range'
        ? 10.4
        : item.natureKind === 'peak'
          ? 14.8
          : item.natureKind === 'lake'
            ? 14.6
            : 15.6;

    this.map.flyTo({
      center: [item.lng, item.lat],
      zoom: targetZoom,
      pitch: 64,
      bearing: 24,
      duration: 2400,
      essential: true,
    });
  }

  public onAdd(map: mapboxgl.Map, gl: WebGLRenderingContext): void {
    this.map = map;
    this.renderer = acquireSharedMapboxRenderer(map.getCanvas(), gl);
  }

  private disposeGlbParkFlora(entry: NatureSceneEntry): void {
    if (entry.glbFloraState !== 'loaded') return;
    disposeThreeObjectTree(entry.glbFloraGroup);
    entry.glbFloraGroup.clear();
    entry.glbFloraGroup.visible = false;
    entry.groundedInstanced.length = entry.baseGroundedInstancedCount;
    entry.glbFloraState = 'idle';
    for (let pf = 0; pf < entry.primitiveFloraMeshes.length; pf++) {
      entry.primitiveFloraMeshes[pf].visible = true;
    }
  }

  private ensureGlbParkFloraLoaded(entry: NatureSceneEntry): void {
    if (entry.glbFloraState !== 'idle' || this.isDestroyed) return;
    entry.glbFloraState = 'loading';

    buildGlbFloraForMapPark(entry.id)
      .then((built) => {
        if (this.isDestroyed) {
          built.meshes.forEach((m) => m.dispose());
          return;
        }
        for (const m of built.meshes) {
          entry.glbFloraGroup.add(m);
        }
        entry.groundedInstanced.push(...built.grounded);
        entry.glbFloraState = 'loaded';
        entry.terrainBaked = false;
        this.map.triggerRepaint();
      })
      .catch((err) => {
        console.warn(`[Nature3D] GLB flora load warning for ${entry.id}:`, err);
        entry.glbFloraState = 'idle';
      });
  }

  public render(_gl: WebGLRenderingContext, matrix: number[]): void {
    if (!this.renderer || !this.map) return;

    const zoom = this.map.getZoom();
    const center = this.map.getCenter();

    // Natychmiastowe zwolnienie buforów GPU InstancedMesh (dispose) dla ogrodów/parków opuszczonych przez kamerę
    for (let i = 0; i < this.entries.length; i++) {
      const e = this.entries[i];
      if (
        e.glbFloraState === 'loaded' &&
        (zoom < 13.0 ||
          Math.abs(e.lng - center.lng) > 0.16 ||
          Math.abs(e.lat - center.lat) > 0.16)
      ) {
        this.disposeGlbParkFlora(e);
      }
    }

    if (zoom < 8.0) return;

    const visibleEntries = this.entries.filter(
      (e) =>
        this.isItemKindEnabled(e.natureKind) &&
        Math.abs(e.lng - center.lng) < 0.35 &&
        Math.abs(e.lat - center.lat) < 0.35
    );

    if (visibleEntries.length === 0) return;

    const now = performance.now();
    // Stała skala 1:1 eliminuje kosztowne ponowne próbkowanie DEM w trakcie płynnego flyTo
    const zoomBoost = 1.0;
    const isCameraTransitioning = this.map.isMoving() || this.map.isZooming();
    this.scratchBaseProjMat.fromArray(matrix);

    const gl2 = _gl as unknown as WebGL2RenderingContext;
    const prevVao = gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
    gl2.bindVertexArray?.(null);
    this.renderer.resetState();
    _gl.clear(_gl.DEPTH_BUFFER_BIT);

    const shimmerPulse = 0.28 + (Math.sin(now * 0.0032) + 1) * 0.16;
    const dummy = this.scratchDummy;

    for (const entry of visibleEntries) {
      // LOD / Distance Culling dla lokalnych modeli .glb ogrodów i parków (wyłącznie przy zoom >= 14.0 i w kadrze!)
      if (GLB_ENHANCED_PARK_IDS.has(entry.id)) {
        const isCloseInFrame =
          zoom >= 14.0 &&
          Math.abs(entry.lng - center.lng) < 0.08 &&
          Math.abs(entry.lat - center.lat) < 0.08;

        const isFarAway =
          zoom < 13.0 ||
          Math.abs(entry.lng - center.lng) > 0.16 ||
          Math.abs(entry.lat - center.lat) > 0.16;

        if (isCloseInFrame && entry.glbFloraState === 'idle') {
          this.ensureGlbParkFloraLoaded(entry);
        } else if (isFarAway && entry.glbFloraState === 'loaded') {
          // Pełne zwolnienie buforów GPU InstancedMesh po opuszczeniu ogrodu/parku (współdzielony cache .glb zostaje w pamięci!)
          this.disposeGlbParkFlora(entry);
        }

        const showGlbFlora = isCloseInFrame && entry.glbFloraState === 'loaded';
        entry.glbFloraGroup.visible = showGlbFlora;
        for (let pf = 0; pf < entry.primitiveFloraMeshes.length; pf++) {
          entry.primitiveFloraMeshes[pf].visible = !showGlbFlora;
        }
      }

      for (const sm of entry.shimmerMeshes) {
        sm.rotation.y = now * 0.0008;
        const mat = sm.material as THREE.MeshBasicMaterial;
        if (mat && mat.transparent) {
          mat.opacity = shimmerPulse;
        }
      }

      for (const pe of entry.pulsingElements) {
        const wave = Math.sin(now * pe.speed);
        pe.mesh.position.y = pe.baseY + wave * pe.ampY;
        const sc = pe.baseScale + wave * pe.ampScale;
        pe.mesh.scale.set(sc, sc, sc);
      }

      // W trakcie przelotu kamery (flyTo) używamy zapisanej wysokości DEM zamiast przepytywać teren co klatkę
      let terrainElev: number | null | undefined =
        entry.terrainBaked && isCameraTransitioning ? entry.bakedCenterElev - 1.0 : undefined;
      if (terrainElev === undefined) {
        terrainElev = this.map.queryTerrainElevation(
          [entry.lng, entry.lat],
          { exaggerated: true }
        );
      }
      const validCenterElev =
        typeof terrainElev === 'number' && Number.isFinite(terrainElev) ? terrainElev : null;
      const effectiveAlt =
        validCenterElev !== null
          ? validCenterElev + 1.0
          : this.isTerrainActive &&
              (entry.natureKind === 'peak' || entry.natureKind === 'mountain-range')
            ? entry.elevationMetersNum
            : 0.5;

      const mercOrigin = mapboxgl.MercatorCoordinate.fromLngLat(
        [entry.lng, entry.lat],
        effectiveAlt
      );
      const mScale = mercOrigin.meterInMercatorCoordinateUnits();
      const s = mScale * zoomBoost;

      // Dopasowanie wysokości DEM dla każdego drzewa i obiektu dopiero po ustabilizowaniu flyTo
      if (
        validCenterElev !== null &&
        !isCameraTransitioning &&
        (entry.groundedInstanced.length > 0 || entry.groundedObjects.length > 0) &&
        (!entry.terrainBaked ||
          entry.bakedZoomBoost !== zoomBoost ||
          Math.abs(effectiveAlt - entry.bakedCenterElev) > 0.8)
      ) {
        let allSamplesValid = true;
        const centerElevForSample = validCenterElev;
        const sampleRelY = (lx: number, lz: number): number => {
          const sampleMerc = new mapboxgl.MercatorCoordinate(
            mercOrigin.x + s * lx,
            mercOrigin.y + s * lz,
            0
          );
          const ll = sampleMerc.toLngLat();
          const locElev = this.map.queryTerrainElevation([ll.lng, ll.lat], {
            exaggerated: true,
          });
          if (typeof locElev !== 'number' || !Number.isFinite(locElev)) {
            allSamplesValid = false;
            return 0;
          }
          return (locElev - centerElevForSample) / zoomBoost;
        };

        for (const gi of entry.groundedInstanced) {
          const count = Math.min(gi.mesh.count, gi.placements.length);
          for (let i = 0; i < count; i++) {
            const p = gi.placements[i];
            const relY = sampleRelY(p.lx, p.lz);
            dummy.position.set(p.lx, p.baseY + relY, p.lz);
            dummy.rotation.set(p.rotX ?? 0, p.rotY, p.rotZ ?? 0);
            dummy.scale.set(p.sx, p.sy, p.sz);
            dummy.updateMatrix();
            gi.mesh.setMatrixAt(i, dummy.matrix);
          }
          gi.mesh.instanceMatrix.needsUpdate = true;
        }

        for (const go of entry.groundedObjects) {
          const relY = sampleRelY(go.lx, go.lz);
          go.obj.position.set(go.lx, go.baseY + relY, go.lz);
        }

        if (allSamplesValid) {
          entry.terrainBaked = true;
          entry.bakedZoomBoost = zoomBoost;
          entry.bakedCenterElev = effectiveAlt;
        }
      }

      this.scratchScaleVec.set(s, -s, s);
      this.scratchModelMat
        .makeTranslation(mercOrigin.x, mercOrigin.y, mercOrigin.z)
        .scale(this.scratchScaleVec)
        .multiply(this.scratchRotXMat);

      this.camera.projectionMatrix.copy(this.scratchBaseProjMat).multiply(this.scratchModelMat);
      this.renderer.render(entry.group, this.camera);
    }

    gl2.bindVertexArray?.(prevVao);
    requestSafeMapRepaint(this.map);
  }

  private syncTerrainByZoom(): void {
    const shouldEnable = this.map.getZoom() >= 8.5;
    if (shouldEnable === this.isTerrainActive) return;
    this.isTerrainActive = shouldEnable;
    try {
      if (shouldEnable) {
        // Rzeczywista skala geodezyjna 1:1 (exaggeration: 1.0), aby mosty (Golden Gate), lotniska i budynki GLB łączyły się z terenem bez paralaksy
        this.map.setTerrain({ source: DEM_SOURCE_ID, exaggeration: 1.0 });
      } else {
        this.map.setTerrain(null);
      }
    } catch {
      // Fallback
    }
  }

  public setMountainsVisible(visible: boolean): void {
    this.showMountains = visible;
    const vis = visible ? 'visible' : 'none';
    [
      MOUNTAIN_RIDGES_GLOW_LAYER_ID,
      MOUNTAIN_RIDGES_CORE_LAYER_ID,
      VECTOR_PEAKS_LABEL_LAYER_ID,
    ].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    });
    this.updateMarkerHorizonVisibility();
    this.map.triggerRepaint();
  }

  public setLakesVisible(visible: boolean): void {
    this.showLakes = visible;
    const vis = visible ? 'visible' : 'none';
    [
      APPLE_WATER_FILL_LAYER_ID,
      APPLE_WATER_SHIMMER_LAYER_ID,
      APPLE_WATER_SHORELINE_LAYER_ID,
      APPLE_WATERWAY_GLOW_LAYER_ID,
    ].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    });
    this.updateMarkerHorizonVisibility();
    this.map.triggerRepaint();
  }

  public setParksVisible(visible: boolean): void {
    this.showParks = visible;
    const vis = visible ? 'visible' : 'none';
    [
      VECTOR_PARKS_FILL_LAYER_ID,
      VECTOR_PARKS_OUTLINE_LAYER_ID,
      AQUATIC_PARKS_HALO_LAYER_ID,
      AQUATIC_PARKS_RING_LAYER_ID,
    ].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    });
    this.updateMarkerHorizonVisibility();
    this.map.triggerRepaint();
  }

  public setMarkersSuppressed(suppressed: boolean): void {
    this.markersSuppressed = suppressed;
    const vis = !suppressed && this.showParks ? 'visible' : 'none';
    [AQUATIC_PARKS_HALO_LAYER_ID, AQUATIC_PARKS_RING_LAYER_ID].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', vis);
      }
    });
    const mVis = !suppressed && this.showMountains ? 'visible' : 'none';
    [MOUNTAIN_RIDGES_GLOW_LAYER_ID, MOUNTAIN_RIDGES_CORE_LAYER_ID].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', mVis);
      }
    });
    this.updateMarkerHorizonVisibility();
    this.map.triggerRepaint();
  }

  public destroy(): void {
    this.isDestroyed = true;
    if (this.shimmerTimerId !== null) {
      window.clearInterval(this.shimmerTimerId);
      this.shimmerTimerId = null;
    }

    if (this.onZoomSyncHandler) {
      this.map.off('zoom', this.onZoomSyncHandler);
      this.onZoomSyncHandler = null;
    }
    if (this.onMoveHorizonHandler) {
      this.map.off('move', this.onMoveHorizonHandler);
      this.onMoveHorizonHandler = null;
    }
    if (this.onZoomHorizonHandler) {
      this.map.off('zoom', this.onZoomHorizonHandler);
      this.onZoomHorizonHandler = null;
    }
    if (this.onMoveEndParksHandler) {
      this.map.off('moveend', this.onMoveEndParksHandler);
      this.onMoveEndParksHandler = null;
    }
    if (this.onVectorPeakEnterHandler) {
      this.map.off('mouseenter', VECTOR_PEAKS_LABEL_LAYER_ID, this.onVectorPeakEnterHandler);
      this.onVectorPeakEnterHandler = null;
    }
    if (this.onVectorPeakLeaveHandler) {
      this.map.off('mouseleave', VECTOR_PEAKS_LABEL_LAYER_ID, this.onVectorPeakLeaveHandler);
      this.onVectorPeakLeaveHandler = null;
    }
    if (this.onVectorPeakClickHandler) {
      this.map.off('click', VECTOR_PEAKS_LABEL_LAYER_ID, this.onVectorPeakClickHandler);
      this.onVectorPeakClickHandler = null;
    }

    this.htmlMarkers.forEach((m) => m.marker.remove());
    this.htmlMarkers = [];

    for (const entry of this.entries) {
      disposeThreeObjectTree(entry.group);
    }
    this.entries = [];
    releaseSharedMapboxRenderer(this.renderer);
    this.renderer = null;

    try {
      if (!this.map.getStyle()) return;
      [
        NATURE_GEOGRAPHY_3D_LAYER_ID,
        AQUATIC_PARKS_RING_LAYER_ID,
        AQUATIC_PARKS_HALO_LAYER_ID,
        VECTOR_PARKS_OUTLINE_LAYER_ID,
        VECTOR_PARKS_FILL_LAYER_ID,
        VECTOR_PEAKS_LABEL_LAYER_ID,
        MOUNTAIN_RIDGES_CORE_LAYER_ID,
        MOUNTAIN_RIDGES_GLOW_LAYER_ID,
        APPLE_WATERWAY_GLOW_LAYER_ID,
        APPLE_WATER_SHORELINE_LAYER_ID,
        APPLE_WATER_SHIMMER_LAYER_ID,
        APPLE_WATER_FILL_LAYER_ID,
      ].forEach((id) => {
        if (this.map.getLayer(id)) {
          this.map.removeLayer(id);
        }
      });
      [AQUATIC_PARKS_SOURCE_ID, MOUNTAIN_RIDGES_SOURCE_ID].forEach((id) => {
        if (this.map.getSource(id)) {
          this.map.removeSource(id);
        }
      });
    } catch {
      // Mapa mogła zostać usunięta
    }
  }
}
