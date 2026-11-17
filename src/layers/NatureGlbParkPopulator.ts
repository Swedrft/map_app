import {
  buildCachedNatureInstancedMeshes,
  NatureInstancePlacement,
  NaturePackKey,
} from '../utils/natureGlbCache';
import {
  buildCachedPolarInstancedMeshes,
  PolarInstancePlacement,
} from '../utils/polarGlbCache';
import type { TerrainGroundedInstanced } from './NatureBiomesBuilder';
import type * as THREE from 'three';

/**
 * Identyfikatory ogrodów, parków i stacji polarnych, które przy dużym zbliżeniu na mapie (zoom >= 14.0)
 * ładują zróżnicowane, współdzielone InstancedMesh z public/models/nature/*.glb oraz public/models/polar/*.glb.
 */
export const GLB_ENHANCED_PARK_IDS = new Set([
  'kenrokuen-garden',
  'arashiyama-bamboo',
  'fushimi-inari-kyoto',
  'versailles-gardens',
  'gardens-by-the-bay',
  'bialowieza-park',
  'yellowstone-park',
  'banff-park',
  'grand-canyon',
  'serengeti-park',
  'park-tatrzanski-aquatic',
  'park-plitvice-aquatic',
  'park-wigierski-aquatic',
  'palm-jumeirah',
  'svalbard-vault',
  'ilulissat-greenland',
  'iqaluit-nunavut',
  'arctowski-station',
]);

/** Deterministyczny pseudo-losowy generator, aby układ był powtarzalny i naturalny */
function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function getPlacementsForParkId(parkId: string): {
  placements: NatureInstancePlacement[];
  maxInstances: number;
} {
  const list: NatureInstancePlacement[] = [];

  if (parkId === 'arashiyama-bamboo') {
    // LAS BAMBUSOWY ARASHIYAMA (Kioto): gęsty gaj bambusowy (.glb InstancedMesh) wzdłuż alejki + brama Torii + klony i skały
    // Brama Torii przy wejściu do gaju
    list.push({
      packKey: 'toriiGate',
      variantIndex: 0,
      x: 0,
      y: -0.1,
      z: 36,
      rotY: 0,
      heightMeters: 10.5,
    });
    // Gęste szpalery wysokiego bambusa po obu stronach ścieżki kontemplacyjnej
    for (let i = 0; i < 56; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const row = Math.floor(i / 2);
      const z = -66 + row * 4.6 + (hash01(i + 5) - 0.5) * 1.8;
      const x = side * (6.5 + (row % 4) * 5.2 + hash01(i + 13) * 4.5);
      list.push({
        packKey: 'bamboo',
        variantIndex: 0,
        x,
        y: -0.2,
        z,
        rotY: hash01(i + 23) * Math.PI * 2,
        heightMeters: 16.5 + hash01(i + 31) * 5.5,
      });
    }
    // Akcenty klonów Momiji i kamieni zen wzdłuż ścieżki
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      list.push({
        packKey: i % 3 === 0 ? 'rocks' : 'mapleTrees',
        variantIndex: i % 5,
        x: side * (26 + (i % 3) * 7),
        y: -0.2,
        z: -50 + i * 9.5,
        rotY: i * 1.1,
        heightMeters: i % 3 === 0 ? 3.0 : 12.5,
      });
    }
    return { placements: list, maxInstances: 72 };
  }

  if (parkId === 'fushimi-inari-kyoto') {
    // FUSHIMI INARI-TAISHA (Kioto): słynny tunel cynobrowych bram Senbon Torii (InstancedMesh) + klony i bambusy na zboczu!
    for (let i = 0; i < 14; i++) {
      const z = -42 + i * 6.4;
      const curveX = Math.sin(i * 0.28) * 6.5;
      list.push({
        packKey: 'toriiGate',
        variantIndex: 0,
        x: curveX,
        y: -0.15,
        z,
        rotY: Math.cos(i * 0.28) * 0.24,
        heightMeters: 9.2,
      });
    }
    // Otaczający święty zagajnik klonów i bambusa
    for (let i = 0; i < 30; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const z = -54 + i * 3.8;
      const x = side * (16 + (i % 4) * 6.5);
      list.push({
        packKey: i % 3 === 0 ? 'bamboo' : i % 2 === 0 ? 'mapleTrees' : 'pineTrees',
        variantIndex: i % 5,
        x,
        y: -0.2,
        z,
        rotY: hash01(i + 19) * Math.PI * 2,
        heightMeters: i % 3 === 0 ? 15.5 : 13.0,
      });
    }
    return { placements: list, maxInstances: 48 };
  }

  if (parkId === 'kenrokuen-garden') {
    // OGRÓD JAPOŃSKI KENROKU-EN: asymetryczne klony Momiji, sosny Karasaki, bambusy, drzewo ozdobne, kamienie zen, krzewy i kwiaty
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + hash01(i + 3) * 0.22;
      const r = 46 + (i % 4) * 12 + hash01(i + 11) * 7;
      list.push({
        packKey: i % 6 === 0 ? 'bamboo' : i % 5 === 0 ? 'ornamentalTree' : i % 3 === 0 ? 'pineTrees' : 'mapleTrees',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.2,
        z: Math.sin(a) * r,
        rotY: hash01(i + 21) * Math.PI * 2,
        heightMeters: i % 6 === 0 ? 16.5 : i % 3 === 0 ? 15.5 + (i % 3) * 2.2 : 12.5 + (i % 4) * 1.8,
      });
    }
    // Skały zen wokół stawu i wyspy Horai-jima
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + 0.3;
      const r = i < 4 ? 14 + i * 3 : 32 + (i % 3) * 6;
      list.push({
        packKey: 'rocks',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.35,
        z: Math.sin(a) * r,
        rotY: i * 1.1,
        heightMeters: 3.2 + (i % 3) * 1.4,
        widthRatio: 1.25,
      });
    }
    // Krzewy ozdobne i kwiaty wzdłuż brzegów i alejek
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + 0.12;
      const r = 34 + (i % 3) * 9;
      const packKey: NaturePackKey = i % 3 === 0 ? 'flowers' : i % 2 === 0 ? 'flowerBushes' : 'bushes';
      list.push({
        packKey,
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.1,
        z: Math.sin(a) * r,
        rotY: i * 0.85,
        heightMeters: packKey === 'flowers' ? 2.2 + (i % 2) * 0.6 : 3.4 + (i % 3) * 0.8,
      });
    }
    return { placements: list, maxInstances: 62 };
  }

  if (parkId === 'versailles-gardens') {
    // OGRÓD KRÓLEWSKI / EUROPEJSKI (WERSAL): ściśle symetryczne alejki, równe szpalery drzew, krzewów i kwiatów!
    // Symetryczne szpalery drzew wzdłuż głównych osi N-S i E-W
    for (const step of [-72, -54, -36, 36, 54, 72]) {
      for (const side of [-16, 16]) {
        list.push({
          packKey: 'trees',
          variantIndex: Math.abs(step) % 5,
          x: step,
          y: -0.15,
          z: side,
          rotY: 0,
          heightMeters: 12.8,
        });
        list.push({
          packKey: 'trees',
          variantIndex: (Math.abs(step) + 2) % 5,
          x: side,
          y: -0.15,
          z: step,
          rotY: Math.PI / 2,
          heightMeters: 12.8,
        });
      }
    }
    // Równe kwatery parterów z krzewów i kwiatów w 4 symetrycznych narożnikach wokół Basenu Apollina
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        for (let r = 0; r < 4; r++) {
          const cx = sx * (30 + r * 12);
          const cz = sz * (30 + r * 12);
          list.push({
            packKey: r % 2 === 0 ? 'bushes' : 'flowerBushes',
            variantIndex: r % 3,
            x: cx,
            y: -0.08,
            z: cz,
            rotY: 0,
            heightMeters: 3.4,
            widthRatio: 1.25,
          });
          list.push({
            packKey: 'flowers',
            variantIndex: (r + 1) % 5,
            x: cx - sx * 5.5,
            y: -0.05,
            z: cz,
            rotY: 0,
            heightMeters: 2.3,
          });
        }
        // Symetryczne narożne klomby bukszpanowo-kwiatowe wzdłuż osi głównej
        list.push({
          packKey: 'bushes',
          variantIndex: 1,
          x: sx * 24,
          y: -0.08,
          z: sz * 48,
          rotY: 0,
          heightMeters: 3.2,
          widthRatio: 1.2,
        });
        list.push({
          packKey: 'flowerBushes',
          variantIndex: 2,
          x: sx * 48,
          y: -0.08,
          z: sz * 24,
          rotY: 0,
          heightMeters: 3.1,
          widthRatio: 1.2,
        });
      }
    }
    return { placements: list, maxInstances: 88 };
  }

  if (parkId === 'gardens-by-the-bay') {
    // OGRÓD TROPIKALNY (GARDENS BY THE BAY): palmy, kwitnące krzewy i rabaty wokół Superdrzew i biokopuł
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 54 + (i % 3) * 14;
      list.push({
        packKey: 'palmTrees',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.15,
        z: Math.sin(a) * r,
        rotY: a,
        heightMeters: 13.5 + (i % 3) * 2.0,
      });
    }
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2 + 0.1;
      const r = 32 + (i % 4) * 11;
      const packKey: NaturePackKey = i % 2 === 0 ? 'flowerBushes' : i % 3 === 0 ? 'flowers' : 'bushes';
      list.push({
        packKey,
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.08,
        z: Math.sin(a) * r,
        rotY: i * 0.7,
        heightMeters: packKey === 'flowers' ? 2.4 : 3.6,
      });
    }
    return { placements: list, maxInstances: 56 };
  }

  if (parkId === 'palm-jumeirah') {
    // DUBAJ (PALM JUMEIRAH): równe szpalery prawdziwych palm i kwitnących krzewów wzdłuż pnia
    for (const side of [-1, 1]) {
      for (let i = -5; i <= 5; i++) {
        const lz = i * 24;
        list.push({
          packKey: 'palmTrees',
          variantIndex: Math.abs(i) % 5,
          x: side * 14,
          y: -0.15,
          z: lz + 6,
          rotY: side > 0 ? 0.4 : -2.6,
          heightMeters: 13.0 + (Math.abs(i) % 3) * 1.4,
        });
        list.push({
          packKey: 'palmTrees',
          variantIndex: (Math.abs(i) + 2) % 5,
          x: side * 38,
          y: -0.15,
          z: lz - 5,
          rotY: side > 0 ? 1.8 : -1.1,
          heightMeters: 12.2 + (Math.abs(i) % 2) * 1.6,
        });
        if (i % 2 === 0) {
          list.push({
            packKey: 'flowerBushes',
            variantIndex: Math.abs(i) % 3,
            x: side * 18,
            y: -0.08,
            z: lz - 2,
            rotY: i,
            heightMeters: 2.8,
          });
        }
      }
    }
    return { placements: list, maxInstances: 56 };
  }

  if (parkId === 'grand-canyon') {
    // WIELKI KANION KOLORADO (strefa półpustynna): suche drzewa, skały kanionu i kępy suchej trawy
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + hash01(i + 9) * 0.3;
      const r = 42 + (i % 3) * 16;
      list.push({
        packKey: i % 2 === 0 ? 'deadTrees' : 'deadTreesExtra',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.2,
        z: Math.sin(a) * r,
        rotY: hash01(i + 15) * Math.PI * 2,
        heightMeters: 9.5 + (i % 3) * 1.8,
      });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.25;
      const r = 28 + (i % 4) * 14;
      list.push({
        packKey: 'rocks',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.4,
        z: Math.sin(a) * r,
        rotY: i * 1.1,
        heightMeters: 4.5 + (i % 3) * 2.0,
        widthRatio: 1.4,
      });
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + hash01(i + 33) * 0.2;
      const r = 26 + hash01(i + 41) * 38;
      list.push({
        packKey: 'grass',
        variantIndex: i % 2,
        x: Math.cos(a) * r,
        y: -0.05,
        z: Math.sin(a) * r,
        rotY: i * 1.3,
        heightMeters: 1.9 + (i % 2) * 0.5,
      });
    }
    return { placements: list, maxInstances: 48 };
  }

  if (parkId === 'serengeti-park') {
    // SAWANNA SERENGETI: wyłącznie suche drzewa sawannowe (Dead Trees), kilka palm przy samej oazie, skały kopje i sucha trawa — bez europejskich lip!
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + hash01(i + 5) * 0.28;
      const r = 38 + hash01(i + 17) * 34;
      const packKey: NaturePackKey =
        i % 5 === 0 ? 'palmTrees' : i % 2 === 0 ? 'deadTrees' : 'deadTreesExtra';
      list.push({
        packKey,
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.2,
        z: Math.sin(a) * r,
        rotY: hash01(i + 31) * Math.PI * 2,
        heightMeters: packKey === 'palmTrees' ? 12.8 : 11.5 + (i % 3) * 1.6,
      });
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.4;
      const r = 24 + (i % 3) * 14;
      list.push({
        packKey: 'rocks',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.35,
        z: Math.sin(a) * r,
        rotY: i * 0.9,
        heightMeters: 4.0 + (i % 3) * 1.8,
        widthRatio: 1.35,
      });
    }
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2 + hash01(i + 41) * 0.2;
      const r = 18 + hash01(i + 53) * 44;
      list.push({
        packKey: 'grass',
        variantIndex: i % 2,
        x: Math.cos(a) * r,
        y: -0.05,
        z: Math.sin(a) * r,
        rotY: i * 1.3,
        heightMeters: 2.2 + (i % 3) * 0.7,
      });
    }
    return { placements: list, maxInstances: 54 };
  }

  if (parkId === 'bialowieza-park') {
    // PUSZCZA BIAŁOWIESKA: naturalne, nieregularne skupiska dębów/brzóz/świerków, powalone pnie, skały i polana
    for (let i = 0; i < 38; i++) {
      const cluster = i % 5;
      const baseAngle = (cluster / 5) * Math.PI * 2 + 0.35;
      const a = baseAngle + (hash01(i + 7) - 0.5) * 0.85;
      const r = 34 + hash01(i + 19) * 42;
      const packKey: NaturePackKey =
        i % 3 === 0 ? 'pineTrees' : i % 3 === 1 ? 'birchTrees' : 'trees';
      list.push({
        packKey,
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.25,
        z: Math.sin(a) * r,
        rotY: hash01(i + 29) * Math.PI * 2,
        heightMeters: 15.0 + hash01(i + 37) * 6.5,
      });
    }
    // Powalone i suche pnie puszczy pierwotnej
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.5;
      const r = 24 + (i % 3) * 14;
      const isFallen = i % 2 === 0;
      list.push({
        packKey: i % 2 === 0 ? 'deadTrees' : 'deadTreesExtra',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: isFallen ? 0.8 : -0.2,
        z: Math.sin(a) * r,
        rotY: i * 1.2,
        rotZ: isFallen ? Math.PI * 0.46 : 0,
        heightMeters: isFallen ? 12.5 : 13.5,
      });
    }
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 22 + (i % 4) * 12;
      list.push({
        packKey: i % 3 === 0 ? 'rocks' : 'grass',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: i % 3 === 0 ? -0.3 : -0.05,
        z: Math.sin(a) * r,
        rotY: i * 1.1,
        heightMeters: i % 3 === 0 ? 3.2 : 2.1,
      });
    }
    return { placements: list, maxInstances: 68 };
  }

  // PARKI NARODOWE I LASY GÓRSKIE / WODNE (Yellowstone, Banff, Tatry, Plitvice, Wigry)
  const isYellowstone = parkId === 'yellowstone-park';
  const isBanff = parkId === 'banff-park';
  const isPlitvice = parkId === 'park-plitvice-aquatic';
  const isWigry = parkId === 'park-wigierski-aquatic';

  const treeCount = 38;
  for (let i = 0; i < treeCount; i++) {
    const cluster = i % 6;
    const baseA = (cluster / 6) * Math.PI * 2;
    const a = baseA + (hash01(i + 13) - 0.5) * 0.72;
    const r = (isYellowstone ? 44 : 32) + hash01(i + 23) * 40;
    let packKey: NaturePackKey = 'pineTrees';
    if (isPlitvice) {
      packKey = i % 3 === 0 ? 'pineTrees' : i % 3 === 1 ? 'mapleTrees' : 'trees';
    } else if (isWigry) {
      packKey = i % 2 === 0 ? 'birchTrees' : 'pineTrees';
    } else if (isBanff) {
      packKey = i % 4 === 0 ? 'birchTrees' : 'pineTrees';
    } else if (isYellowstone) {
      packKey = i % 6 === 0 ? 'deadTrees' : 'pineTrees';
    } else {
      // Tatry
      packKey = i % 5 === 0 ? 'birchTrees' : 'pineTrees';
    }

    list.push({
      packKey,
      variantIndex: i % 5,
      x: Math.cos(a) * r,
      y: -0.35,
      z: Math.sin(a) * r,
      rotY: hash01(i + 47) * Math.PI * 2,
      heightMeters: 14.5 + hash01(i + 61) * 6.0,
    });
  }

  // Skały + kępy trawy / krzewy w nieregularnych grupach
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + hash01(i + 71) * 0.25;
    const r = 24 + (i % 4) * 11;
    const packKey: NaturePackKey =
      i % 3 === 0 ? 'rocks' : isPlitvice ? 'bushes' : 'grass';
    list.push({
      packKey,
      variantIndex: i % 5,
      x: Math.cos(a) * r,
      y: packKey === 'rocks' ? -0.4 : -0.08,
      z: Math.sin(a) * r,
      rotY: i * 0.9,
      heightMeters: packKey === 'rocks' ? 3.8 + (i % 3) * 1.4 : 2.6 + (i % 2) * 0.8,
      widthRatio: packKey === 'rocks' ? 1.25 : 1.0,
    });
  }

  return { placements: list, maxInstances: 62 };
}

/**
 * Buduje zróżnicowaną roślinność, skały oraz obiekty polarne (igloo w Arktyce!)
 * z lokalnych plików public/models/nature/*.glb i public/models/polar/*.glb
 * jako współdzielone InstancedMesh z twardym limitem instancji.
 */
export async function buildGlbFloraForMapPark(parkId: string): Promise<{
  meshes: THREE.InstancedMesh[];
  grounded: TerrainGroundedInstanced[];
  usedPacks: string[];
}> {
  // ARKTYKA: Svalbard, Grenlandia (Ilulissat), Północna Kanada (Iqaluit) -> lokalne igloo .glb + arktyczne głazy!
  if (
    parkId === 'svalbard-vault' ||
    parkId === 'ilulissat-greenland' ||
    parkId === 'iqaluit-nunavut'
  ) {
    const iglooPlacements: PolarInstancePlacement[] =
      parkId === 'svalbard-vault'
        ? [
            // Obozowisko arktyczne po bokach i przed portalem Banku Nasion (nie zasłania wejścia!)
            { key: 'iglooDetailed', x: -32, y: 0, z: 24, rotY: 0.65, heightMeters: 5.4 },
            { key: 'iglooClassic', x: -20, y: 0, z: 34, rotY: 1.2, heightMeters: 4.4 },
            { key: 'iglooDetailed', x: 34, y: 0, z: 20, rotY: -0.9, heightMeters: 5.2 },
            { key: 'iglooClassic', x: 24, y: 0, z: 36, rotY: -1.45, heightMeters: 4.2 },
            { key: 'iglooClassic', x: -42, y: 0, z: -8, rotY: 0.3, heightMeters: 4.5 },
          ]
        : parkId === 'ilulissat-greenland'
          ? [
              // Osada polarna nad fiordem lodowym Ilulissat (Grenlandia)
              { key: 'iglooDetailed', x: -14, y: 0, z: 10, rotY: 0.5, heightMeters: 6.2 },
              { key: 'iglooClassic', x: 4, y: 0, z: 18, rotY: -0.4, heightMeters: 5.0 },
              { key: 'iglooDetailed', x: 22, y: 0, z: 6, rotY: -1.1, heightMeters: 5.8 },
              { key: 'iglooClassic', x: -24, y: 0, z: -12, rotY: 0.9, heightMeters: 4.8 },
              { key: 'iglooDetailed', x: 8, y: 0, z: -18, rotY: 2.1, heightMeters: 5.6 },
              { key: 'iglooClassic', x: -4, y: 0, z: -26, rotY: 1.6, heightMeters: 4.6 },
            ]
          : [
              // Wioska igloo Inuitów w Iqaluit (Nunavut, Północna Kanada)
              { key: 'iglooDetailed', x: 0, y: 0, z: 0, rotY: 0.25, heightMeters: 6.4 },
              { key: 'iglooClassic', x: -18, y: 0, z: 12, rotY: 0.85, heightMeters: 5.1 },
              { key: 'iglooDetailed', x: 18, y: 0, z: 14, rotY: -0.75, heightMeters: 5.8 },
              { key: 'iglooClassic', x: -22, y: 0, z: -14, rotY: 1.35, heightMeters: 4.9 },
              { key: 'iglooClassic', x: 16, y: 0, z: -16, rotY: -1.55, heightMeters: 5.0 },
              { key: 'iglooDetailed', x: -4, y: 0, z: -26, rotY: 2.4, heightMeters: 5.6 },
              { key: 'iglooClassic', x: 30, y: 0, z: -2, rotY: -1.1, heightMeters: 4.7 },
            ];

    const rockPlacements: NatureInstancePlacement[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const r = 36 + (i % 4) * 9;
      rockPlacements.push({
        packKey: 'rocks',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.35,
        z: Math.sin(a) * r,
        rotY: i * 1.15,
        heightMeters: 3.4 + (i % 3) * 1.6,
        widthRatio: 1.3,
      });
    }

    // Stado morsów arktycznych (Walrus .glb) na lodowym wybrzeżu (wyłącznie Arktyka!)
    const walrusPlacements: PolarInstancePlacement[] = [
      { key: 'walrus', x: -12, y: 0, z: 38, rotY: 0.4, heightMeters: 1.9 },
      { key: 'walrus', x: -6, y: 0, z: 42, rotY: -0.35, heightMeters: 2.1 },
      { key: 'walrus', x: 8, y: 0, z: 40, rotY: 0.85, heightMeters: 1.85 },
      { key: 'walrus', x: 15, y: 0, z: 36, rotY: -0.9, heightMeters: 2.0 },
      { key: 'walrus', x: 2, y: 0, z: 44, rotY: 0.15, heightMeters: 1.95 },
    ];

    const [polarRes, rocksRes] = await Promise.all([
      buildCachedPolarInstancedMeshes([...iglooPlacements, ...walrusPlacements], 20),
      buildCachedNatureInstancedMeshes(rockPlacements, 20),
    ]);
    return {
      meshes: [...polarRes.meshes, ...rocksRes.meshes],
      grounded: [...polarRes.grounded, ...rocksRes.grounded],
      usedPacks: [...polarRes.usedKeys, ...rocksRes.usedPacks],
    };
  }

  // ANTARKTYDA (Polska Stacja im. H. Arctowskiego): kolonia pingwinów (.glb InstancedMesh) + bazaltowe skały wybrzeża Zatoki Admiralicji — ZERO igloo, ZERO morsów i ZERO niedźwiedzi!
  if (parkId === 'arctowski-station') {
    const penguinPlacements: PolarInstancePlacement[] = [];
    for (let i = 0; i < 28; i++) {
      const cluster = i % 3;
      const baseX = cluster === 0 ? -18 : cluster === 1 ? 14 : 0;
      const baseZ = cluster === 0 ? 18 : cluster === 1 ? 22 : -22;
      const a = (i / 28) * Math.PI * 2 + hash01(i + 7) * 0.5;
      const r = 3.5 + (i % 5) * 2.4;
      penguinPlacements.push({
        key: 'penguin',
        x: baseX + Math.cos(a) * r,
        y: 0,
        z: baseZ + Math.sin(a) * r,
        rotY: hash01(i + 19) * Math.PI * 2,
        heightMeters: 1.25 + (i % 3) * 0.15,
      });
    }

    const rockPlacements: NatureInstancePlacement[] = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + 0.3;
      const r = 28 + (i % 4) * 10;
      rockPlacements.push({
        packKey: 'rocks',
        variantIndex: i % 5,
        x: Math.cos(a) * r,
        y: -0.35,
        z: Math.sin(a) * r,
        rotY: i * 0.95,
        heightMeters: 3.2 + (i % 3) * 1.5,
        widthRatio: 1.35,
      });
    }
    const [penguinsRes, rocksRes] = await Promise.all([
      buildCachedPolarInstancedMeshes(penguinPlacements, 32),
      buildCachedNatureInstancedMeshes(rockPlacements, 24),
    ]);
    return {
      meshes: [...penguinsRes.meshes, ...rocksRes.meshes],
      grounded: [...penguinsRes.grounded, ...rocksRes.grounded],
      usedPacks: [...penguinsRes.usedKeys, ...rocksRes.usedPacks],
    };
  }

  const { placements, maxInstances } = getPlacementsForParkId(parkId);
  return buildCachedNatureInstancedMeshes(placements, maxInstances);
}
