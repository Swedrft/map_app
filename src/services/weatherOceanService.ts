/**
 * Globalny Serwis Meteorologiczny & Oceanograficzny TerraVision 3D:
 * - Fizyczna symulacja wektorowa globalnych stref wiatrów (Pasaty, Wiatry Zachodnie, Fale Rossby'ego, Układy Baryczne)
 * - 12 głównych prądów oceanicznych (Prąd Zatokowy / Golfstrom, Kuro Siwo, Prąd Humboldta, Agulhas, Dryf Wiatrów Zachodnich itd.)
 * - Rasteryzacja maski lądów / oceanów 360×180 (oparta o rzeczywiste kontury Natural Earth + niezawodny model bazowy)
 * - Model termiczny powierzchni wody i powietrza (-30°C do +45°C) + Live Open-Meteo Forecast & Marine API
 */

export interface WindSample {
  uMs: number; // składowa wschodnia (m/s)
  vMs: number; // składowa północna (m/s)
  speedMs: number;
  speedKmh: number;
  directionDeg: number; // kierunek meteorologiczny (skąd wieje wiatr, 0°=N, 90°=E, 270°=W)
  cardinal: string;
  synopticSystemName: string;
}

export interface OceanCurrentSample {
  uMs: number;
  vMs: number;
  speedMs: number;
  speedKnots: number;
  directionDeg: number; // kierunek przepływu wody (dokąd płynie nurt)
  cardinal: string;
  currentName: string;
  thermalAnomalyC: number;
}

export interface NamedOceanCurrentStreamline {
  id: string;
  name: string;
  temperatureType: 'warm' | 'cold';
  speedMs: number;
  description: string;
  coordinates: [number, number][];
}

export interface WeatherOceanPointTelemetry {
  lng: number;
  lat: number;
  isOcean: boolean;
  regionLabel: string;
  airTempC: number;
  apparentTempC: number;
  waterTempC: number | null;
  windSpeedMs: number;
  windSpeedKmh: number;
  windDirectionDeg: number;
  windCardinal: string;
  beaufortScale: number;
  beaufortLabel: string;
  pressureHpa: number;
  humidityPct: number;
  currentSpeedMs: number | null;
  currentSpeedKnots: number | null;
  currentDirectionDeg: number | null;
  currentCardinal: string | null;
  currentName: string;
  waveHeightM: number | null;
  sourceLabel: 'Open-Meteo Live + Model Wektorowy' | 'Globalny Model Wektorowy 3D';
  isLiveLoading: boolean;
}

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function degreesToCardinal(deg: number): string {
  const dirs = [
    'N',
    'NNE',
    'NE',
    'ENE',
    'E',
    'ESE',
    'SE',
    'SSE',
    'S',
    'SSW',
    'SW',
    'WSW',
    'W',
    'WNW',
    'NW',
    'NNW',
  ];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 22.5) % 16];
}

function speedToBeaufort(ms: number): { scale: number; label: string } {
  if (ms < 0.5) return { scale: 0, label: 'Cisza' };
  if (ms < 1.6) return { scale: 1, label: 'Powiew' };
  if (ms < 3.4) return { scale: 2, label: 'Słaby wiatr' };
  if (ms < 5.5) return { scale: 3, label: 'Łagodny wiatr' };
  if (ms < 8.0) return { scale: 4, label: 'Umiarkowany wiatr' };
  if (ms < 10.8) return { scale: 5, label: 'Dość silny wiatr' };
  if (ms < 13.9) return { scale: 6, label: 'Silny wiatr' };
  if (ms < 17.2) return { scale: 7, label: 'Bardzo silny wiatr' };
  if (ms < 20.8) return { scale: 8, label: 'Wichura' };
  if (ms < 24.5) return { scale: 9, label: 'Silna wichura' };
  if (ms < 28.5) return { scale: 10, label: 'Sztorm' };
  if (ms < 32.7) return { scale: 11, label: 'Gwałtowny sztorm' };
  return { scale: 12, label: 'Huragan' };
}

// ================================
// 1. MASKA LĄDÓW I OCEANÓW (360 × 180)
// ================================
const GRID_W = 360;
const GRID_H = 180;
const landMaskGrid = new Uint8Array(GRID_W * GRID_H);
let landmaskVersion = 0;

/**
 * Bazowy aproksymacyjny model kontynentów (natychmiastowy start przy t = 0 ms, przed załadowaniem GeoJSON)
 */
function fallbackAnalyticalIsLand(lng: number, lat: number): boolean {
  if (lat < -68) return true; // Antarktyda
  // Ameryka Północna
  if (lng >= -166 && lng <= -54 && lat >= 25 && lat <= 70) {
    if (lng >= -126 && lng <= -75 && lat >= 31 && lat <= 62) return true;
    if (lng >= -106 && lng <= -82 && lat >= 19 && lat <= 32) return true;
    if (lng >= -162 && lng <= -126 && lat >= 58 && lat <= 69) return true;
    if (lng >= -82 && lng <= -66 && lat >= 41 && lat <= 55) return true;
  }
  // Grenlandia
  if (lng >= -56 && lng <= -18 && lat >= 61 && lat <= 82) return true;
  // Ameryka Południowa
  if (lng >= -79 && lng <= -36 && lat >= -53 && lat <= 11) {
    const maxW = lat > -15 ? -36 : -54;
    const minW = lat > -18 ? -79 : -74;
    if (lng >= minW && lng <= maxW) return true;
  }
  // Europa + Eurazja + Afryka
  if (lng >= -9 && lng <= 58 && lat >= 37 && lat <= 70) {
    if (lat >= 46 || lng >= 12) return true;
    if (lng >= -9 && lng <= 4 && lat >= 37 && lat <= 43) return true; // Półwysep Iberyjski
  }
  // Afryka
  if (lng >= -16 && lng <= 49 && lat >= -34 && lat <= 36) {
    if (lat >= 6 && lng >= -15 && lng <= 42) return true;
    if (lat < 6 && lat >= -34 && lng >= 12 && lng <= 40) return true;
  }
  // Azja
  if (lng >= 42 && lng <= 140 && lat >= 12 && lat <= 72) {
    if (lng >= 52 && lng <= 135 && lat >= 22 && lat <= 68) return true;
    if (lng >= 72 && lng <= 86 && lat >= 9 && lat <= 26) return true; // Indie
    if (lng >= 98 && lng <= 108 && lat >= 8 && lat <= 24) return true; // Indochiny
  }
  // Australia
  if (lng >= 114 && lng <= 152 && lat >= -37 && lat <= -12) return true;
  return false;
}

function initBaseLandMask(): void {
  for (let y = 0; y < GRID_H; y++) {
    const lat = y - 89.5;
    for (let x = 0; x < GRID_W; x++) {
      const lng = x - 179.5;
      landMaskGrid[y * GRID_W + x] = fallbackAnalyticalIsLand(lng, lat) ? 1 : 0;
    }
  }
  landmaskVersion++;
}

initBaseLandMask();

function pointInRing(lng: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    if (Math.abs(xi - xj) > 180) continue; // zabezpieczenie przed południkiem 180°
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

const onLandMaskUpdatedListeners: (() => void)[] = [];

export function onLandMaskUpdated(cb: () => void): () => void {
  onLandMaskUpdatedListeners.push(cb);
  return () => {
    const idx = onLandMaskUpdatedListeners.indexOf(cb);
    if (idx >= 0) onLandMaskUpdatedListeners.splice(idx, 1);
  };
}

/**
 * Przebudowuje dokładną maskę ląd/ocean 360×180 na podstawie załadowanych konturów Natural Earth z ContinentBorders.ts
 */
export function registerLandMaskFromCountriesGeoJSON(
  features: GeoJSON.Feature[]
): void {
  if (!features || features.length === 0) return;

  const newMask = new Uint8Array(GRID_W * GRID_H);
  const polyBBoxes: {
    ring: number[][];
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }[] = [];

  const collectRing = (ring: number[][]) => {
    if (!ring || ring.length < 3) return;
    let minX = 180;
    let maxX = -180;
    let minY = 90;
    let maxY = -90;
    for (let i = 0; i < ring.length; i++) {
      const x = ring[i][0];
      const y = ring[i][1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    if (maxX - minX > 180) return;
    polyBBoxes.push({ ring, minX, maxX, minY, maxY });
  };

  for (const feat of features) {
    const geom = feat.geometry;
    if (!geom) continue;
    if (geom.type === 'Polygon') {
      collectRing(geom.coordinates[0]);
    } else if (geom.type === 'MultiPolygon') {
      for (const poly of geom.coordinates) {
        collectRing(poly[0]);
      }
    }
  }

  for (const p of polyBBoxes) {
    const x0 = Math.max(0, Math.floor(p.minX + 180));
    const x1 = Math.min(GRID_W - 1, Math.ceil(p.maxX + 180));
    const y0 = Math.max(0, Math.floor(p.minY + 90));
    const y1 = Math.min(GRID_H - 1, Math.ceil(p.maxY + 90));

    for (let y = y0; y <= y1; y++) {
      const lat = y - 89.5;
      for (let x = x0; x <= x1; x++) {
        if (newMask[y * GRID_W + x] === 1) continue;
        const lng = x - 179.5;
        if (pointInRing(lng, lat, p.ring)) {
          newMask[y * GRID_W + x] = 1;
        }
      }
    }
  }

  landMaskGrid.set(newMask);
  landmaskVersion++;
  precomputeOceanVectorGrid();
  for (const cb of onLandMaskUpdatedListeners) {
    cb();
  }
}

export function getLandMaskValue(lng: number, lat: number): number {
  const normLng = (((lng + 180) % 360) + 360) % 360;
  const clampedLat = Math.max(-89.4, Math.min(89.4, lat));
  const x = Math.min(GRID_W - 1, Math.max(0, Math.floor(normLng)));
  const y = Math.min(GRID_H - 1, Math.max(0, Math.floor(clampedLat + 90)));
  return landMaskGrid[y * GRID_W + x];
}

export function isOceanAt(lng: number, lat: number): boolean {
  return getLandMaskValue(lng, lat) === 0;
}

// ================================
// 2. GŁÓWNE NURTY OCEANICZNE (FLOW STREAMLINES)
// ================================
export const MAJOR_OCEAN_CURRENT_STREAMLINES: NamedOceanCurrentStreamline[] = [
  {
    id: 'gulf-stream',
    name: 'Prąd Zatokowy (Golfstrom)',
    temperatureType: 'warm',
    speedMs: 2.25,
    description:
      'Potężny ciepły prąd powierzchniowy niosący ciepłe wody z Zatoki Meksykańskiej ku wybrzeżom Europy (+7°C anomalii termicznej).',
    coordinates: [
      [-85.0, 24.5],
      [-79.8, 25.8],
      [-79.2, 29.5],
      [-75.5, 34.8],
      [-68.0, 38.2],
      [-56.0, 41.0],
      [-43.0, 44.5],
      [-28.0, 49.5],
      [-12.0, 54.5],
      [2.0, 61.5],
      [12.0, 68.0],
    ],
  },
  {
    id: 'labrador-current',
    name: 'Prąd Labradorski',
    temperatureType: 'cold',
    speedMs: 0.95,
    description:
      'Zimny prąd płynący z Morza Baffina wzdłuż wybrzeży Labradoru i Nowej Fundlandii ku strefie zderzenia z Golfstromem.',
    coordinates: [
      [-62.0, 64.0],
      [-58.0, 58.0],
      [-53.5, 51.0],
      [-49.5, 44.5],
      [-53.0, 40.5],
    ],
  },
  {
    id: 'canary-current',
    name: 'Prąd Kanaryjski',
    temperatureType: 'cold',
    speedMs: 0.72,
    description:
      'Chłodne odgałęzienie wiru północnoatlantyckiego spływające na południe wzdłuż Półwyspu Iberyjskiego i Afryki Zachodniej.',
    coordinates: [
      [-12.0, 43.0],
      [-13.5, 36.0],
      [-16.5, 28.0],
      [-21.0, 20.0],
      [-32.0, 15.0],
      [-48.0, 14.5],
    ],
  },
  {
    id: 'north-equatorial-atlantic',
    name: 'Prąd Północnorównikowy (Atlantyk)',
    temperatureType: 'warm',
    speedMs: 0.88,
    description: 'Stały pasatowy nurt popychający nagrzane wody z wybrzeży Afryki do Morza Karaibskiego.',
    coordinates: [
      [-24.0, 14.0],
      [-38.0, 14.5],
      [-54.0, 15.0],
      [-68.0, 16.5],
      [-80.0, 20.5],
    ],
  },
  {
    id: 'brazil-current',
    name: 'Prąd Brazylijski',
    temperatureType: 'warm',
    speedMs: 1.05,
    description: 'Ciepły zachodni prąd brzegowy Południowego Atlantyku płynący na południe wzdłuż wybrzeża Brazylii.',
    coordinates: [
      [-33.0, -8.0],
      [-36.5, -16.0],
      [-41.0, -24.0],
      [-48.5, -32.0],
      [-52.0, -40.0],
    ],
  },
  {
    id: 'benguela-current',
    name: 'Prąd Benguelski',
    temperatureType: 'cold',
    speedMs: 0.78,
    description: 'Zimny nurt bogaty w upwelling substancji odżywczych wzdłuż wybrzeży RPA, Namibii i Angoli.',
    coordinates: [
      [15.0, -34.0],
      [13.0, -25.0],
      [11.0, -16.0],
      [4.0, -8.0],
      [-14.0, -6.0],
    ],
  },
  {
    id: 'kuroshio-current',
    name: 'Prąd Kuro Siwo (Kuroshio)',
    temperatureType: 'warm',
    speedMs: 2.15,
    description:
      'Pacyficzny odpowiednik Golfstromu — ciemnoniebieski, szybki ciepły nurt wzdłuż Tajwanu i Japonii.',
    coordinates: [
      [123.0, 18.0],
      [122.5, 24.0],
      [129.0, 29.5],
      [136.5, 33.0],
      [143.0, 36.0],
      [158.0, 39.5],
      [178.0, 40.5],
    ],
  },
  {
    id: 'california-current',
    name: 'Prąd Kalifornijski',
    temperatureType: 'cold',
    speedMs: 0.68,
    description: 'Zimny nurt północnopacyficzny płynący wzdłuż wybrzeży Kalifornii i Półwyspu Kalifornijskiego.',
    coordinates: [
      [-129.0, 46.0],
      [-126.0, 39.0],
      [-123.5, 33.5],
      [-118.0, 26.0],
      [-114.0, 19.0],
      [-128.0, 15.0],
    ],
  },
  {
    id: 'humboldt-current',
    name: 'Prąd Peruwiański (Humboldta)',
    temperatureType: 'cold',
    speedMs: 0.85,
    description: 'Najbardziej produktywny biologicznie zimny prąd świata płynący z Antarktydy wzdłuż Chile i Peru.',
    coordinates: [
      [-76.0, -42.0],
      [-74.0, -32.0],
      [-72.5, -21.0],
      [-78.5, -12.0],
      [-83.5, -4.0],
      [-98.0, -1.5],
    ],
  },
  {
    id: 'agulhas-current',
    name: 'Prąd Agulhas (Igielny)',
    temperatureType: 'warm',
    speedMs: 2.05,
    description: 'Jeden z najsilniejszych prądów brzegowych świata spływający z Kanału Mozambickiego na południe Afryki.',
    coordinates: [
      [42.0, -14.0],
      [38.0, -23.0],
      [31.5, -30.0],
      [25.5, -34.8],
      [19.5, -36.5],
    ],
  },
  {
    id: 'east-australian-current',
    name: 'Prąd Wschodnioaustralijski (EAC)',
    temperatureType: 'warm',
    speedMs: 1.35,
    description: 'Ciepły nurt Morza Koralowego i Tasmana kierujący się wzdłuż wschodniego wybrzeża Australii.',
    coordinates: [
      [152.0, -14.0],
      [154.5, -22.0],
      [154.0, -29.0],
      [151.8, -35.0],
      [149.5, -41.0],
    ],
  },
  {
    id: 'antarctic-circumpolar',
    name: 'Dryf Wiatrów Zachodnich (ACC)',
    temperatureType: 'cold',
    speedMs: 1.32,
    description: 'Największy objętościowo prąd morski Ziemi okrążający bez przeszkód cały kontynent Antarktydy.',
    coordinates: [
      [-175.0, -54.0],
      [-110.0, -55.0],
      [-62.0, -57.5],
      [-10.0, -53.0],
      [45.0, -51.5],
      [110.0, -53.5],
      [175.0, -54.0],
    ],
  },
];

// ================================
// 3. SIATKA PRĄDÓW OCEANICZNYCH (360 × 180)
// ================================
const oceanUGrid = new Float32Array(GRID_W * GRID_H);
const oceanVGrid = new Float32Array(GRID_W * GRID_H);
const oceanAnomalyGrid = new Float32Array(GRID_W * GRID_H);
const oceanCurrentNameGrid = new Int16Array(GRID_W * GRID_H);

function computeRawOceanCurrentAt(lng: number, lat: number): {
  u: number;
  v: number;
  anomalyC: number;
  nameIdx: number;
} {
  // Bazowe wiry oceaniczne napędzane pasatami i wiatrami zachodnimi
  let u = 0;
  let v = 0;
  let anomalyC = 0;
  let nameIdx = -1;

  const absLat = Math.abs(lat);
  if (absLat < 16) {
    // Prądy równikowe ze wschodu na zachód (poza wąskim przeciwnurtem 4-8°N)
    if (lat > 4.0 && lat < 8.5) {
      u = 0.35;
      v = 0.02;
    } else {
      u = -0.45 * Math.cos((absLat / 18) * (Math.PI * 0.5));
      v = -Math.sin(lat * DEG_TO_RAD) * 0.08;
    }
  } else if (absLat >= 46 && absLat <= 64 && lat < 0) {
    // Dryf Wiatrów Zachodnich wokół Antarktydy
    u = 1.15;
    v = 0.05 * Math.sin(lng * 3 * DEG_TO_RAD);
    nameIdx = MAJOR_OCEAN_CURRENT_STREAMLINES.length - 1;
    anomalyC = -1.8;
  } else if (absLat <= 52) {
    // Cyklony / wiry subtropikalne (północna: zgodny z ruchem wskazówek, południowa: przeciwny)
    const dir = lat >= 0 ? 1 : -1;
    const gyreFactor = Math.sin(((absLat - 16) / 36) * Math.PI);
    u = gyreFactor * 0.35 * dir * Math.cos(((absLat - 34) / 18) * (Math.PI / 2));
    v = -0.05 * Math.sin(lng * 2 * DEG_TO_RAD);
  } else {
    // Wiry subpolarne
    u = -0.25;
    v = 0.08 * Math.cos(lng * 2 * DEG_TO_RAD);
  }

  // Wpływ 12 głównych korytarzy prądów oceanicznych (Gaussowskie pasma wpływu)
  let bestWeight = 0.0;
  for (let cIdx = 0; cIdx < MAJOR_OCEAN_CURRENT_STREAMLINES.length; cIdx++) {
    const corr = MAJOR_OCEAN_CURRENT_STREAMLINES[cIdx];
    const pts = corr.coordinates;

    let minDist = Infinity;
    let tangentX = 0;
    let tangentY = 0;

    for (let s = 0; s < pts.length - 1; s++) {
      const x1 = pts[s][0];
      const y1 = pts[s][1];
      const x2 = pts[s + 1][0];
      const y2 = pts[s + 1][1];
      if (Math.abs(x2 - x1) > 90) continue;

      const dx = x2 - x1;
      const dy = y2 - y1;
      const segLenSq = dx * dx + dy * dy;
      if (segLenSq < 1e-6) continue;

      const t = Math.max(
        0,
        Math.min(1, ((lng - x1) * dx + (lat - y1) * dy) / segLenSq)
      );
      const projX = x1 + t * dx;
      const projY = y1 + t * dy;
      const d = Math.hypot((lng - projX) * Math.cos(lat * DEG_TO_RAD), lat - projY);

      if (d < minDist) {
        minDist = d;
        const len = Math.sqrt(segLenSq);
        tangentX = dx / len;
        tangentY = dy / len;
      }
    }

    if (minDist < 7.5) {
      const weight = Math.exp(-(minDist * minDist) / 11.5);
      const speedContribution = corr.speedMs * weight;
      u = u * (1 - weight * 0.78) + tangentX * speedContribution;
      v = v * (1 - weight * 0.78) + tangentY * speedContribution;

      const tempBoost = corr.temperatureType === 'warm' ? 5.8 : -4.2;
      anomalyC += tempBoost * weight;

      if (weight > bestWeight && weight > 0.25) {
        bestWeight = weight;
        nameIdx = cIdx;
      }
    }
  }

  return { u, v, anomalyC, nameIdx };
}

function precomputeOceanVectorGrid(): void {
  for (let y = 0; y < GRID_H; y++) {
    const lat = y - 89.5;
    for (let x = 0; x < GRID_W; x++) {
      const idx = y * GRID_W + x;
      if (landMaskGrid[idx] === 1) {
        oceanUGrid[idx] = 0;
        oceanVGrid[idx] = 0;
        oceanAnomalyGrid[idx] = 0;
        oceanCurrentNameGrid[idx] = -1;
        continue;
      }
      const lng = x - 179.5;
      const raw = computeRawOceanCurrentAt(lng, lat);
      oceanUGrid[idx] = raw.u;
      oceanVGrid[idx] = raw.v;
      oceanAnomalyGrid[idx] = raw.anomalyC;
      oceanCurrentNameGrid[idx] = raw.nameIdx;
    }
  }
}

precomputeOceanVectorGrid();

export function sampleOceanCurrentVector(lng: number, lat: number): OceanCurrentSample {
  if (!isOceanAt(lng, lat)) {
    return {
      uMs: 0,
      vMs: 0,
      speedMs: 0,
      speedKnots: 0,
      directionDeg: 0,
      cardinal: '—',
      currentName: 'Brak prądu morskiego (obszar lądowy)',
      thermalAnomalyC: 0,
    };
  }

  const normLng = (((lng + 180) % 360) + 360) % 360;
  const clampedLat = Math.max(-89.4, Math.min(89.4, lat));
  const fx = normLng;
  const fy = clampedLat + 90;
  const x0 = Math.min(GRID_W - 1, Math.floor(fx));
  const y0 = Math.min(GRID_H - 1, Math.floor(fy));
  const x1 = (x0 + 1) % GRID_W;
  const y1 = Math.min(GRID_H - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;

  const i00 = y0 * GRID_W + x0;
  const i10 = y0 * GRID_W + x1;
  const i01 = y1 * GRID_W + x0;
  const i11 = y1 * GRID_W + x1;

  const u =
    (oceanUGrid[i00] * (1 - tx) + oceanUGrid[i10] * tx) * (1 - ty) +
    (oceanUGrid[i01] * (1 - tx) + oceanUGrid[i11] * tx) * ty;
  const v =
    (oceanVGrid[i00] * (1 - tx) + oceanVGrid[i10] * tx) * (1 - ty) +
    (oceanVGrid[i01] * (1 - tx) + oceanVGrid[i11] * tx) * ty;
  const anomalyC =
    (oceanAnomalyGrid[i00] * (1 - tx) + oceanAnomalyGrid[i10] * tx) * (1 - ty) +
    (oceanAnomalyGrid[i01] * (1 - tx) + oceanAnomalyGrid[i11] * tx) * ty;

  const speedMs = Math.hypot(u, v);
  const directionDeg = (Math.atan2(u, v) * RAD_TO_DEG + 360) % 360;
  const nameIdx = oceanCurrentNameGrid[i00];
  const currentName =
    nameIdx >= 0
      ? MAJOR_OCEAN_CURRENT_STREAMLINES[nameIdx].name
      : Math.abs(lat) < 16
      ? 'Płynięcie Pasatowe (Nurt Równikowy)'
      : 'Cyrkulacja Oceaniczna (Prąd Dryfowy)';

  return {
    uMs: u,
    vMs: v,
    speedMs,
    speedKnots: speedMs * 1.94384,
    directionDeg,
    cardinal: degreesToCardinal(directionDeg),
    currentName,
    thermalAnomalyC: anomalyC,
  };
}

// ================================
// 4. GLOBALNE POLE WIATRÓW (ATMOSFERA + UKŁADY BARYCZNE)
// ================================
interface SynopticVortex {
  lng: number;
  lat: number;
  strength: number; // dodatnie = niż (cyklon półkula N przeciwnie do zegara), ujemne = wyż
  radiusDeg: number;
  name: string;
}

const SYNOPTIC_VORTICES: SynopticVortex[] = [
  { lng: -32, lat: 60, strength: 16.5, radiusDeg: 18, name: 'Niż Islandzki (Atlantyk Płn.)' },
  { lng: -30, lat: 34, strength: -11.5, radiusDeg: 20, name: 'Wyż Azorski' },
  { lng: -168, lat: 53, strength: 17.0, radiusDeg: 20, name: 'Niż Aleucki (Pacyfik Płn.)' },
  { lng: -142, lat: 33, strength: -11.0, radiusDeg: 18, name: 'Wyż Północnopacyficzny' },
  { lng: 22, lat: 52, strength: 9.5, radiusDeg: 14, name: 'Prąd Strumieniowy Europy Środkowej' },
  { lng: 48, lat: -52, strength: -18.5, radiusDeg: 22, name: 'Ryczące Czterdziestki (Ocean Południowy)' },
  { lng: 74, lat: 14, strength: 10.5, radiusDeg: 16, name: 'Cyrkulacja Monsunowa (Ocean Indyjski)' },
  { lng: -70, lat: 21, strength: 12.5, radiusDeg: 12, name: 'Pasat Karaibski' },
];

export function sampleWindVector(
  lng: number,
  lat: number,
  timeSeconds = 0
): WindSample {
  const absLat = Math.abs(lat);
  const latRad = lat * DEG_TO_RAD;
  const lngRad = lng * DEG_TO_RAD;

  // Fale planetarne Rossby'ego falujące nad umiarkowanymi szerokościami
  const rossbyWave =
    Math.sin(3 * lngRad - timeSeconds * 0.04) * 5.2 +
    Math.cos(5 * lngRad + timeSeconds * 0.025) * 2.6;

  let u = 0;
  let v = 0;

  if (absLat < 29) {
    // Pasaty (Trade Winds: ze wschodu na zachód + zbieżność ku ITCZ)
    const beltStrength = Math.sin((Math.max(2, absLat) / 29) * Math.PI);
    u = -(6.5 + beltStrength * 6.2);
    v = -Math.sign(lat || 1) * (1.8 + beltStrength * 2.4) + Math.sin(2 * lngRad) * 1.4;
  } else if (absLat <= 64) {
    // Przeważające Wiatry Zachodnie + Prąd Strumieniowy (Jet Stream ~45°–55°)
    const westerliesPeak = Math.sin(((absLat - 29) / 35) * Math.PI);
    u = 7.5 + westerliesPeak * 12.8;
    v = rossbyWave * (0.65 + 0.5 * westerliesPeak);
  } else {
    // Polarne Wiatry Wschodnie (Polar Easterlies)
    const polarPeak = Math.sin(((absLat - 64) / 26) * Math.PI);
    u = -(5.5 + polarPeak * 6.8);
    v = Math.sign(lat || 1) * -3.5 + Math.cos(3 * lngRad) * 2.4;
  }

  let dominantSystem =
    absLat < 28
      ? 'Strefa Pasatów'
      : absLat <= 64
      ? 'Wiatry Zachodnie (Fale Rossby’ego)'
      : 'Wiatry Polarne';

  let bestVortexWeight = 0.35;

  for (let i = 0; i < SYNOPTIC_VORTICES.length; i++) {
    const vx = SYNOPTIC_VORTICES[i];
    let dLng = lng - vx.lng;
    if (dLng > 180) dLng -= 360;
    if (dLng < -180) dLng += 360;
    const dLat = lat - vx.lat;

    const scaledDist = Math.hypot(dLng * Math.cos(latRad * 0.65), dLat);
    if (scaledDist < vx.radiusDeg * 1.9 && scaledDist > 0.25) {
      const influence = Math.exp(-(scaledDist * scaledDist) / (vx.radiusDeg * vx.radiusDeg));
      const hemiSign = vx.lat >= 0 ? 1 : -1;
      const tangFactor = (vx.strength * hemiSign * influence) / Math.max(2.5, scaledDist * 0.25);

      const nx = dLng / scaledDist;
      const ny = dLat / scaledDist;
      // Ruch rotacyjny + delikatna konwergencja do środka niżu
      u += -ny * tangFactor - nx * vx.strength * 0.12 * influence;
      v += nx * tangFactor - ny * vx.strength * 0.12 * influence;

      if (influence > bestVortexWeight) {
        bestVortexWeight = influence;
        dominantSystem = vx.name;
      }
    }
  }

  const speedMs = Math.min(34, Math.hypot(u, v));
  // Meteorologiczny kierunek wiatru: skąd wieje (zatem przeciwny do wektora przepływu u, v)
  const directionDeg = (Math.atan2(-u, -v) * RAD_TO_DEG + 360) % 360;

  return {
    uMs: u,
    vMs: v,
    speedMs,
    speedKmh: Math.round(speedMs * 3.6),
    directionDeg,
    cardinal: degreesToCardinal(directionDeg),
    synopticSystemName: dominantSystem,
  };
}

// ================================
// 5. TEMPERATURA WODY I POWIETRZA (-30°C .. +45°C) & TEKSTURA HEATMAPY GPU
// ================================
export function sampleThermalAt(
  lng: number,
  lat: number,
  isOcean: boolean,
  date: Date = new Date()
): {
  airTempC: number;
  waterTempC: number | null;
  pressureHpa: number;
  humidityPct: number;
} {
  const absLat = Math.abs(lat);
  const utcHours =
    date.getUTCHours() + date.getUTCMinutes() / 60;
  const localSolarHour = (((utcHours + lng / 15) % 24) + 24) % 24;
  // Maksimum dobowe o 14:00 czasu słonecznego, minimum o 04:00
  const diurnalWave = Math.cos(((localSolarHour - 14) / 24) * Math.PI * 2);

  // Podstawowy profil szerokościowy temperatury (jesień/późna jesień półkuli N, wiosna/lato na S w listopadzie)
  const dayOfYear = Math.floor(
    (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 0)) / 86400000
  );
  const seasonShift = -18 * Math.cos(((dayOfYear + 10) / 365) * Math.PI * 2); // ~ -15° przesunięcie termiczne równika w XI (na S)
  const thermalLat = Math.abs(lat - seasonShift * 0.38);

  let airTempC: number;
  let waterTempC: number | null = null;

  const oceanCurrent = isOcean ? sampleOceanCurrentVector(lng, lat) : null;
  const oceanWarmthAnomaly = oceanCurrent ? oceanCurrent.thermalAnomalyC : 0;

  if (isOcean) {
    // Oceany mają wysoką bezwładność termiczną (zakres -1.8°C .. +31.5°C)
    const sstBase = 29.8 * Math.pow(Math.max(0, Math.cos((thermalLat / 92) * (Math.PI * 0.5))), 1.45) - 2.2;
    waterTempC = Math.max(-1.8, Math.min(33.5, sstBase + oceanWarmthAnomaly * 0.72));
    airTempC = Math.max(
      -26,
      Math.min(35, waterTempC + diurnalWave * 0.9 - (absLat > 65 ? 5.5 : 0.6))
    );
  } else {
    // Lądy osiągają skrajne ekstrema: Sahara/Płw. Arabski/Australia do +44°C, Arktyka/Antarktyda do -30°C
    const baseLand =
      35.5 * Math.pow(Math.max(0, Math.cos((thermalLat / 88) * (Math.PI * 0.5))), 1.55) -
      14.5 +
      (lat > 12 && lat < 33 && lng > -14 && lng < 58 ? 8.5 : 0) + // Pas Pustyni Sahara / Arabia
      (lat < -15 && lat > -32 && lng > 118 && lng < 146 ? 7.5 : 0) + // Wnętrze Australii
      (lat < -65 ? -16.0 : 0); // Płaskowyż Antarktydy

    const oceanNeighborWarming =
      lat > 44 && lat < 70 && lng > -10 && lng < 24 ? 5.2 : 0; // Wpływ Golfstromu na Europę
    airTempC = Math.max(
      -30,
      Math.min(45, baseLand + diurnalWave * 4.8 + oceanNeighborWarming)
    );
  }

  const pressureHpa = Math.round(
    1013 +
      Math.sin((absLat - 28) * 3 * DEG_TO_RAD) * 9 -
      (absLat > 55 && absLat < 66 ? 12 : 0)
  );
  const humidityPct = Math.round(
    isOcean
      ? 72 + Math.cos(absLat * 2 * DEG_TO_RAD) * 14
      : lat > 14 && lat < 32 && lng > -15 && lng < 60
      ? 22
      : 58 + Math.sin(lng * 3 * DEG_TO_RAD) * 15
  );

  return {
    airTempC: Number(airTempC.toFixed(1)),
    waterTempC: waterTempC !== null ? Number(waterTempC.toFixed(1)) : null,
    pressureHpa,
    humidityPct: Math.max(12, Math.min(98, humidityPct)),
  };
}

/**
 * Buduje teksturę RGBA 360×180 dla GPU Thermal Heatmap Shadera:
 * R = Znormalizowana Temperatura Powierzchni (-30°C .. +45°C -> 0..255)
 * G = Znormalizowana Temperatura Wody (SST -2°C .. +34°C -> 0..255)
 * B = Siła prądu morskiego (0 .. 2.4 m/s -> 0..255)
 * A = Maska Lądu/Oceanu (0 = ocean, 255 = ląd)
 */
export function buildWeatherHeatmapTextureData(date: Date): Uint8Array<ArrayBuffer> {
  const data = new Uint8Array(new ArrayBuffer(GRID_W * GRID_H * 4));

  for (let y = 0; y < GRID_H; y++) {
    const lat = y - 89.5;
    for (let x = 0; x < GRID_W; x++) {
      const idx = y * GRID_W + x;
      const lng = x - 179.5;
      const isLand = landMaskGrid[idx] === 1;
      const isOcean = !isLand;

      const thermal = sampleThermalAt(lng, lat, isOcean, date);
      const displayTemp = isOcean && thermal.waterTempC !== null ? thermal.waterTempC : thermal.airTempC;

      const tempNorm = Math.max(0, Math.min(1, (displayTemp - -30) / 75));
      const sstNorm =
        thermal.waterTempC !== null
          ? Math.max(0, Math.min(1, (thermal.waterTempC - -2) / 36))
          : 0;
      const currSpeed = isOcean
        ? Math.hypot(oceanUGrid[idx], oceanVGrid[idx])
        : 0;
      const currNorm = Math.max(0, Math.min(1, currSpeed / 2.4));

      const p = idx * 4;
      data[p] = Math.round(tempNorm * 255);
      data[p + 1] = Math.round(sstNorm * 255);
      data[p + 2] = Math.round(currNorm * 255);
      data[p + 3] = isLand ? 255 : 0;
    }
  }

  return data;
}

export function getLandMaskVersion(): number {
  return landmaskVersion;
}

export function identifyRegionOrOceanLabel(lng: number, lat: number, isOcean: boolean): string {
  if (!isOcean) {
    if (lat < -60) return 'Antarktyda · Lądolód Polarny';
    if (lat > 66) return 'Strefa Arktyczna / Daleka Północ';
    if (lng >= -168 && lng <= -52 && lat >= 12) return 'Ameryka Północna · Kontynent';
    if (lng >= -82 && lng <= -34 && lat < 12) return 'Ameryka Południowa · Kontynent';
    if (lng >= -12 && lng <= 45 && lat >= 36) return 'Europa · Obszar Kontynentalny';
    if (lng >= -18 && lng <= 52 && lat < 36) return 'Afryka · Kontynent';
    if (lng >= 110 && lng <= 180 && lat < -10) return 'Australia i Oceania';
    return 'Azja / Eurazja · Ląd';
  }

  if (lat > 68) return 'Ocean Arktyczny · Basen Polarny';
  if (lat < -52) return 'Ocean Południowy · Dryf Wiatrów Zachodnich';

  if (lng >= -98 && lng <= -7 && lat >= 18 && lat <= 68) {
    if (lng >= -78 && lng <= -42 && lat >= 28 && lat <= 45) {
      return 'Atlantyk Północny · Korytarz Golfstromu';
    }
    return 'Ocean Atlantycki Północny';
  }
  if (lng >= -7 && lng <= 36 && lat >= 30 && lat <= 46) return 'Morze Śródziemne';
  if (lng >= 9 && lng <= 30 && lat >= 53 && lat <= 66) return 'Morze Bałtyckie';
  if (lng >= -70 && lng <= 19 && lat >= -52 && lat < 18) return 'Ocean Atlantycki Południowy';
  if (lng >= 20 && lng <= 115 && lat >= -52 && lat <= 28) return 'Ocean Indyjski';
  return lat >= 0 ? 'Ocean Spokojny (Pacyfik Północny)' : 'Ocean Spokojny (Pacyfik Południowy)';
}

/**
 * Zwraca pełne dane pogodowe i oceanograficzne dla dowolnego klikniętego punktu na Ziemi
 * (natychmiastowy wynik z modelu fizycznego + asynchroniczne dociągnięcie danych z Open-Meteo API & Marine API).
 */
export function probeWeatherAndOceanPoint(
  lng: number,
  lat: number,
  date: Date,
  onEnriched: (updated: WeatherOceanPointTelemetry) => void
): WeatherOceanPointTelemetry {
  const isOcean = isOceanAt(lng, lat);
  const wind = sampleWindVector(lng, lat, performance.now() / 1000);
  const thermal = sampleThermalAt(lng, lat, isOcean, date);
  const current = isOcean ? sampleOceanCurrentVector(lng, lat) : null;
  const beaufort = speedToBeaufort(wind.speedMs);

  const initial: WeatherOceanPointTelemetry = {
    lng,
    lat,
    isOcean,
    regionLabel: identifyRegionOrOceanLabel(lng, lat, isOcean),
    airTempC: thermal.airTempC,
    apparentTempC: Number(
      (thermal.airTempC - Math.min(8, wind.speedMs * 0.25)).toFixed(1)
    ),
    waterTempC: thermal.waterTempC,
    windSpeedMs: Number(wind.speedMs.toFixed(1)),
    windSpeedKmh: wind.speedKmh,
    windDirectionDeg: Math.round(wind.directionDeg),
    windCardinal: wind.cardinal,
    beaufortScale: beaufort.scale,
    beaufortLabel: beaufort.label,
    pressureHpa: thermal.pressureHpa,
    humidityPct: thermal.humidityPct,
    currentSpeedMs: current ? Number(current.speedMs.toFixed(2)) : null,
    currentSpeedKnots: current ? Number(current.speedKnots.toFixed(2)) : null,
    currentDirectionDeg: current ? Math.round(current.directionDeg) : null,
    currentCardinal: current ? current.cardinal : null,
    currentName: current
      ? current.currentName
      : 'Brak prądu morskiego (punkt śródlądowy)',
    waveHeightM: isOcean
      ? Number(Math.max(0.3, Math.min(7.5, wind.speedMs * 0.16)).toFixed(1))
      : null,
    sourceLabel: 'Globalny Model Wektorowy 3D',
    isLiveLoading: true,
  };

  // Asynchroniczne wzbogacenie z bezkluczowego API Open-Meteo Forecast + Marine API
  const fetchLive = async () => {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3800);

      const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=temperature_2m,apparent_temperature,relative_humidity_2m,pressure_msl,wind_speed_10m,wind_direction_10m&wind_speed_unit=ms`;
      const marineUrl = `https://marine-api.open-meteo.com/v1/marine?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&current=wave_height,ocean_current_velocity,ocean_current_direction,sea_surface_temperature`;

      const [fRes, mRes] = await Promise.allSettled([
        fetch(forecastUrl, { signal: controller.signal }),
        isOcean
          ? fetch(marineUrl, { signal: controller.signal })
          : Promise.resolve(null),
      ]);
      window.clearTimeout(timer);

      const enriched: WeatherOceanPointTelemetry = {
        ...initial,
        isLiveLoading: false,
      };

      if (fRes.status === 'fulfilled' && fRes.value && fRes.value.ok) {
        const fJson = await fRes.value.json();
        const cur = fJson?.current;
        if (cur) {
          if (typeof cur.temperature_2m === 'number') {
            enriched.airTempC = Number(cur.temperature_2m.toFixed(1));
          }
          if (typeof cur.apparent_temperature === 'number') {
            enriched.apparentTempC = Number(cur.apparent_temperature.toFixed(1));
          }
          if (typeof cur.relative_humidity_2m === 'number') {
            enriched.humidityPct = Math.round(cur.relative_humidity_2m);
          }
          if (typeof cur.pressure_msl === 'number') {
            enriched.pressureHpa = Math.round(cur.pressure_msl);
          }
          if (typeof cur.wind_speed_10m === 'number') {
            enriched.windSpeedMs = Number(cur.wind_speed_10m.toFixed(1));
            enriched.windSpeedKmh = Math.round(cur.wind_speed_10m * 3.6);
            const liveBft = speedToBeaufort(cur.wind_speed_10m);
            enriched.beaufortScale = liveBft.scale;
            enriched.beaufortLabel = liveBft.label;
          }
          if (typeof cur.wind_direction_10m === 'number') {
            enriched.windDirectionDeg = Math.round(cur.wind_direction_10m);
            enriched.windCardinal = degreesToCardinal(cur.wind_direction_10m);
          }
          enriched.sourceLabel = 'Open-Meteo Live + Model Wektorowy';
        }
      }

      if (mRes.status === 'fulfilled' && mRes.value && mRes.value.ok) {
        const mJson = await mRes.value.json();
        const mCur = mJson?.current;
        if (mCur) {
          if (typeof mCur.sea_surface_temperature === 'number') {
            enriched.waterTempC = Number(mCur.sea_surface_temperature.toFixed(1));
          }
          if (typeof mCur.wave_height === 'number') {
            enriched.waveHeightM = Number(mCur.wave_height.toFixed(1));
          }
          if (typeof mCur.ocean_current_velocity === 'number') {
            // Open-Meteo zwraca ocean_current_velocity w km/h -> przelicz na m/s i węzły
            const apiCurrentMs = Math.max(
              mCur.ocean_current_velocity / 3.6,
              (enriched.currentSpeedMs ?? 0) * 0.65
            );
            enriched.currentSpeedMs = Number(apiCurrentMs.toFixed(2));
            enriched.currentSpeedKnots = Number((apiCurrentMs * 1.94384).toFixed(2));
          }
          if (typeof mCur.ocean_current_direction === 'number') {
            enriched.currentDirectionDeg = Math.round(mCur.ocean_current_direction);
            enriched.currentCardinal = degreesToCardinal(mCur.ocean_current_direction);
          }
          enriched.sourceLabel = 'Open-Meteo Live + Model Wektorowy';
        }
      }

      onEnriched(enriched);
    } catch {
      onEnriched({
        ...initial,
        isLiveLoading: false,
      });
    }
  };

  fetchLive();
  return initial;
}
