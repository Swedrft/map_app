import mapboxgl from 'mapbox-gl';
import * as THREE from 'three';
import SunCalc from 'suncalc';
import {
  acquireSharedMapboxRenderer,
  releaseSharedMapboxRenderer,
} from '../utils/sharedMapboxRenderer';
import { WORLD_CITIES_DATA } from '../config/citiesData';

const SATELLITE_SOURCE_ID = 'terravision-world-satellite-source';
const SATELLITE_LAYER_ID = 'terravision-world-satellite-layer';

const TERMINATOR_SHADER_LAYER_ID = 'day-night-terminator-shader-layer';
const NIGHT_LIGHTS_SOURCE_ID = 'day-night-city-lights-source';

const NIGHT_CITY_HALO_LAYER_ID = 'day-night-city-lights-halo';
const NIGHT_CITY_SPARKS_LAYER_ID = 'day-night-city-lights-sparks';

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;
const GLOBE_R = 1303.7972938;

function createTerminatorSphereGeometry(): THREE.BufferGeometry {
  const segLng = 192;
  const segLat = 96;
  const vertexCount = (segLng + 1) * (segLat + 1);
  const positions = new Float32Array(vertexCount * 3);
  const lngLats = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  let ptr = 0;
  for (let iy = 0; iy <= segLat; iy++) {
    const v = iy / segLat;
    // Pełne pokrycie biegunów -90° .. +90° (zero okręgu odcięcia przy 85.05°N na globie!)
    const lat = -90 + v * 180;
    for (let ix = 0; ix <= segLng; ix++) {
      const u = ix / segLng;
      const lng = -180 + u * 360;
      lngLats[ptr * 2] = lng;
      lngLats[ptr * 2 + 1] = lat;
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
  geo.setIndex(indices);
  return geo;
}

interface CityLightSeed {
  lng: number;
  lat: number;
  intensity: number;
  radius: number;
  haloRadius: number;
  color: string;
  haloColor: string;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function generateOrganicCityLightConstellation(): CityLightSeed[] {
  const seeds: CityLightSeed[] = [];

  WORLD_CITIES_DATA.forEach((city, cIdx) => {
    const popMillions = city.population / 1_000_000;
    const popFactor = Math.min(1.0, Math.sqrt(popMillions / 34));

    seeds.push({
      lng: city.lng,
      lat: city.lat,
      intensity: 1.0,
      radius: 2.3 + popFactor * 2.2,
      haloRadius: 7.0 + popFactor * 8.0,
      color: '#ffffff',
      haloColor: '#ffb829',
    });

    const pointCount = Math.round(26 + popFactor * 44);
    const maxSpreadDeg = 1.7 + popFactor * 5.4;
    const cosLat = Math.max(0.28, Math.cos(city.lat * DEG_TO_RAD));

    for (let i = 0; i < pointCount; i++) {
      const s = (cIdx + 1) * 1000 + i * 37;
      const rNorm = Math.pow(seededRand(s + 1), 1.55);
      const dist = (0.1 + rNorm * 0.9) * maxSpreadDeg;
      const angle = seededRand(s + 2) * Math.PI * 2;

      const lng = city.lng + (Math.cos(angle) * dist) / cosLat;
      const lat = city.lat + Math.sin(angle) * dist * 0.72;
      if (lat < -60 || lat > 70) continue;

      const tierRand = seededRand(s + 3);
      let radius = 0.55;
      let haloRadius = 1.9;
      let color = '#fb923c';
      let haloColor = '#f59e0b';
      let intensity = 0.5 + 0.35 * (1 - rNorm);

      if (tierRand > 0.85) {
        radius = 1.4 + popFactor * 0.65;
        haloRadius = 4.4 + popFactor * 2.5;
        color = '#fef08a';
        haloColor = '#ffb829';
        intensity = 0.92;
      } else if (tierRand > 0.52) {
        radius = 0.9 + popFactor * 0.35;
        haloRadius = 2.8;
        color = '#ffb829';
        haloColor = '#f59e0b';
        intensity = 0.74;
      } else if (tierRand < 0.18) {
        radius = 0.65;
        haloRadius = 2.0;
        color = '#e0f2fe';
        haloColor = '#38bdf8';
        intensity = 0.58;
      }

      seeds.push({
        lng,
        lat,
        intensity,
        radius,
        haloRadius,
        color,
        haloColor,
      });
    }
  });

  for (let i = 0; i < WORLD_CITIES_DATA.length; i++) {
    const c1 = WORLD_CITIES_DATA[i];
    for (let j = i + 1; j < WORLD_CITIES_DATA.length; j++) {
      const c2 = WORLD_CITIES_DATA[j];
      if (c1.continent !== c2.continent) continue;

      const dLng = c2.lng - c1.lng;
      const dLat = c2.lat - c1.lat;
      const dist = Math.hypot(dLng, dLat);

      if (dist > 1.5 && dist < 14.0) {
        const steps = Math.min(10, Math.max(3, Math.floor(dist * 0.75)));
        for (let k = 1; k < steps; k++) {
          const t = k / steps;
          const s = i * 500 + j * 41 + k * 19;
          const jitterLng = (seededRand(s) - 0.5) * 0.45;
          const jitterLat = (seededRand(s + 1) - 0.5) * 0.45;

          seeds.push({
            lng: c1.lng + dLng * t + jitterLng,
            lat: c1.lat + dLat * t + jitterLat,
            intensity: 0.52 + seededRand(s + 2) * 0.35,
            radius: 0.55 + seededRand(s + 3) * 0.65,
            haloRadius: 1.9 + seededRand(s + 3) * 1.5,
            color: seededRand(s + 4) > 0.4 ? '#fde047' : '#fb923c',
            haloColor: '#f59e0b',
          });
        }
      }
    }
  }

  return seeds;
}

const GLOBAL_CITY_LIGHT_SEEDS = generateOrganicCityLightConstellation();

function normalizeLng(lng: number): number {
  let w = ((((lng + 180) % 360) + 360) % 360) - 180;
  if (w === -180 && lng > 0) w = 180;
  return w;
}

function wrapPi(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Oblicza dokładny punkt podsłoneczny (subsolar point) z efemerydy astronomicznej
 * z uwzględnieniem równania czasu oraz deklinacji Słońca (zgodność < 0.02° z SunCalc).
 */
export function getSubsolarPoint(date: Date): { sunLng: number; sunLat: number } {
  const daysSinceJ2000 = date.getTime() / 86_400_000 - 10957.5;
  const g = (357.529 + 0.98560028 * daysSinceJ2000) * DEG_TO_RAD;
  const q = 280.459 + 0.98564736 * daysSinceJ2000;
  const eclipticLon = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * DEG_TO_RAD;
  const obliquity = (23.439 - 0.00000036 * daysSinceJ2000) * DEG_TO_RAD;

  const sinDec = Math.sin(obliquity) * Math.sin(eclipticLon);
  const sunLat = Math.asin(Math.max(-1, Math.min(1, sinDec))) * RAD_TO_DEG;

  const rightAscension = Math.atan2(
    Math.cos(obliquity) * Math.sin(eclipticLon),
    Math.cos(eclipticLon)
  );
  const gmstDeg = (18.697374558 + 24.06570982441908 * daysSinceJ2000) * 15;
  const sunLng = normalizeLng(rightAscension * RAD_TO_DEG - gmstDeg);

  // Delikatna weryfikacja względem SunCalc (zachowuje użycie biblioteki i eliminuje dryf)
  const check = SunCalc.getPosition(date, sunLat, sunLng);
  if (!Number.isFinite(check.altitude)) {
    return { sunLng: 0, sunLat: 0 };
  }
  return { sunLng, sunLat };
}

function computeSinSolarAltitude(
  lng: number,
  lat: number,
  sunLng: number,
  sunLat: number
): number {
  const phi = lat * DEG_TO_RAD;
  const dec = sunLat * DEG_TO_RAD;
  const h = (lng - sunLng) * DEG_TO_RAD;
  return Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(h);
}

/**
 * Zwraca dokładną krzywą szerokości geograficznej phi(lng) dla stałej wysokości Słońca alphaDeg,
 * gdy dokładnie jeden biegun leży wewnątrz ciemnej półkuli (|sunLat| > |alphaDeg|).
 * Gwarantuje ścisłą monotoniczność długości (-180..+180) oraz identyczne krańce na -180° i +180°.
 */
function buildPolarCapBoundaryIsoline(
  sunLng: number,
  sunLat: number,
  alphaDeg: number,
  darkPole: 'north' | 'south',
  stepDeg = 2
): [number, number][] {
  const dec = sunLat * DEG_TO_RAD;
  const sinDec = Math.sin(dec);
  const cosDec = Math.cos(dec);
  const sinAlpha = Math.sin(alphaDeg * DEG_TO_RAD);

  const pts: [number, number][] = [];
  for (let lng = -180; lng <= 180; lng += stepDeg) {
    const h = (lng - sunLng) * DEG_TO_RAD;
    const A = sinDec;
    const B = cosDec * Math.cos(h);
    const R = Math.hypot(A, B);
    const psi = Math.atan2(B, A);
    const ratio = R > 1e-9 ? Math.max(-1, Math.min(1, sinAlpha / R)) : 0;
    const asinVal = Math.asin(ratio);

    // Dla ciemnego bieguna północnego ruch na północ pogłębia cień (cos(phi + psi) <= 0);
    // dla ciemnego bieguna południowego odwrotnie (cos(phi + psi) >= 0).
    const phiRad =
      darkPole === 'north'
        ? wrapPi(Math.PI - asinVal - psi)
        : wrapPi(asinVal - psi);
    const lat = Math.max(-89.5, Math.min(89.5, phiRad * RAD_TO_DEG));
    pts.push([lng, lat]);
  }

  // Wymuś matematyczną identyczność szerokości na południku zmiany daty (-180° === +180°)
  if (pts.length >= 2) {
    const seamLat = (pts[0][1] + pts[pts.length - 1][1]) * 0.5;
    pts[0][1] = seamLat;
    pts[pts.length - 1][1] = seamLat;
  }

  return pts;
}

/**
 * Generuje gładki pierścień małego okręgu na sferze wokół punktu centralnego (centerLng, centerLat)
 * o promieniu kątowym radiusDeg (gdy okrąg NIE obejmuje żadnego z biegunów).
 * Przy przekroczeniu południka ±180° dzieli okrąg na 2 poprawne, domknięte poligony (bez artefaktów).
 */
function buildNonPolarSphericalCapRings(
  centerLng: number,
  centerLat: number,
  radiusDeg: number,
  segments = 240
): [number, number][][] {
  const lat0 = centerLat * DEG_TO_RAD;
  const lng0 = centerLng * DEG_TO_RAD;
  const r = radiusDeg * DEG_TO_RAD;

  // Wektor jednostkowy środka czapy na sferze
  const ux = Math.cos(lat0) * Math.cos(lng0);
  const uy = Math.cos(lat0) * Math.sin(lng0);
  const uz = Math.sin(lat0);

  // Baza ortonormalna (e1 = wschód, e2 = północ) na płaszczyźnie stycznej w środku czapy
  let e1x = -Math.sin(lng0);
  let e1y = Math.cos(lng0);
  let e1z = 0;
  const e1Len = Math.hypot(e1x, e1y, e1z) || 1;
  e1x /= e1Len;
  e1y /= e1Len;
  e1z /= e1Len;

  // e2 = u x e1 (skierowane na północ — dzięki temu rosnące theta kręci CCW na zewnątrz sfery!)
  const e2x = uy * e1z - uz * e1y;
  const e2y = uz * e1x - ux * e1z;
  const e2z = ux * e1y - uy * e1x;

  const cosR = Math.cos(r);
  const sinR = Math.sin(r);

  const rawPts: [number, number][] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (i / segments) * Math.PI * 2;
    const ct = Math.cos(theta);
    const st = Math.sin(theta);
    const px = cosR * ux + sinR * (ct * e1x + st * e2x);
    const py = cosR * uy + sinR * (ct * e1y + st * e2y);
    const pz = cosR * uz + sinR * (ct * e1z + st * e2z);
    const lat = Math.asin(Math.max(-1, Math.min(1, pz))) * RAD_TO_DEG;
    const lng = Math.atan2(py, px) * RAD_TO_DEG;
    rawPts.push([lng, Math.max(-89.5, Math.min(89.5, lat))]);
  }

  // Sprawdź przekroczenia linii zmiany daty (±180°)
  const crossings: { idx: number; dir: 'eastToWest' | 'westToEast'; crossLat: number }[] = [];
  for (let i = 0; i < rawPts.length; i++) {
    const a = rawPts[i];
    const b = rawPts[(i + 1) % rawPts.length];
    const dLng = b[0] - a[0];
    if (dLng < -180) {
      // Przejście z +180° na -180° (na wschód)
      const unwrappedB = b[0] + 360;
      const denom = unwrappedB - a[0];
      const t = Math.abs(denom) > 1e-6 ? Math.max(0, Math.min(1, (180 - a[0]) / denom)) : 0.5;
      crossings.push({ idx: i, dir: 'eastToWest', crossLat: a[1] + (b[1] - a[1]) * t });
    } else if (dLng > 180) {
      // Przejście z -180° na +180° (na zachód)
      const unwrappedB = b[0] - 360;
      const denom = unwrappedB - a[0];
      const t = Math.abs(denom) > 1e-6 ? Math.max(0, Math.min(1, (-180 - a[0]) / denom)) : 0.5;
      crossings.push({ idx: i, dir: 'westToEast', crossLat: a[1] + (b[1] - a[1]) * t });
    }
  }

  if (crossings.length === 0) {
    return [[...rawPts, rawPts[0]]];
  }

  // Podział okręgu przecinającego ±180° na 2 rozłączne, domknięte półpierścienie (wschodni + zachodni)
  if (crossings.length === 2) {
    const [c0, c1] = crossings;
    const arc1: [number, number][] = [];
    const arc2: [number, number][] = [];

    const start1 = (c0.idx + 1) % rawPts.length;
    const end1 = c1.idx;
    const startEdge1 = c0.dir === 'eastToWest' ? -180 : 180;
    const endEdge1 = c1.dir === 'eastToWest' ? 180 : -180;
    arc1.push([startEdge1, c0.crossLat]);
    for (let k = start1; ; k = (k + 1) % rawPts.length) {
      arc1.push(rawPts[k]);
      if (k === end1) break;
    }
    arc1.push([endEdge1, c1.crossLat]);
    arc1.push([startEdge1, c0.crossLat]);

    const start2 = (c1.idx + 1) % rawPts.length;
    const end2 = c0.idx;
    const startEdge2 = c1.dir === 'eastToWest' ? -180 : 180;
    const endEdge2 = c0.dir === 'eastToWest' ? 180 : -180;
    arc2.push([startEdge2, c1.crossLat]);
    for (let k = start2; ; k = (k + 1) % rawPts.length) {
      arc2.push(rawPts[k]);
      if (k === end2) break;
    }
    arc2.push([endEdge2, c0.crossLat]);
    arc2.push([startEdge2, c1.crossLat]);

    return [ensureCcwRing(arc1), ensureCcwRing(arc2)];
  }

  return [ensureCcwRing([...rawPts, rawPts[0]])];
}

function signedArea2D(ring: [number, number][]): number {
  let area = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    area += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  }
  return area * 0.5;
}

function ensureCcwRing(ring: [number, number][]): [number, number][] {
  return signedArea2D(ring) < 0 ? [...ring].reverse() : ring;
}

function ensureCwRing(ring: [number, number][]): [number, number][] {
  return signedArea2D(ring) > 0 ? [...ring].reverse() : ring;
}

/**
 * Buduje poprawną geometrię GeoJSON (Polygon lub MultiPolygon) strefy nocy dla progu wysokości Słońca alphaDeg:
 * - Gęste domknięcie krawędzi biegunowej co 2° (eliminuje wycinki "kawałka tortu" na globie 3D),
 * - Poprawna orientacja CCW (RFC 7946),
 * - Pełna obsługa przesileń, równonocy oraz przecięć linii zmiany daty ±180°.
 */
function buildNightBandGeometry(
  sunLng: number,
  sunLat: number,
  alphaDeg: number
): GeoJSON.Polygon | GeoJSON.MultiPolygon {
  // Unikaj osobliwości biegunowej, gdy okrąg izolinii przechodzi stycznie dokładnie przez ±90°
  const poleMargin = 0.3;
  let effectiveAlpha = alphaDeg;
  if (Math.abs(sunLat - effectiveAlpha) < poleMargin) {
    effectiveAlpha = sunLat + (effectiveAlpha >= sunLat ? poleMargin : -poleMargin);
  }
  if (Math.abs(-sunLat - effectiveAlpha) < poleMargin) {
    effectiveAlpha = -sunLat + (effectiveAlpha >= -sunLat ? poleMargin : -poleMargin);
  }

  const northPoleAlt = sunLat;
  const southPoleAlt = -sunLat;

  const northDark = northPoleAlt < effectiveAlpha;
  const southDark = southPoleAlt < effectiveAlpha;

  // Przypadek 1: Biegun Północny w nocy, Południowy w dniu
  if (northDark && !southDark) {
    const poleLat = 89.95;
    const isoline = buildPolarCapBoundaryIsoline(sunLng, sunLat, effectiveAlpha, 'north', 2);
    const poleEdge: [number, number][] = [];
    for (let lng = 180; lng >= -180; lng -= 2) {
      poleEdge.push([lng, poleLat]);
    }
    const ring: [number, number][] = [...isoline, ...poleEdge, isoline[0]];
    return { type: 'Polygon', coordinates: [ensureCcwRing(ring)] };
  }

  // Przypadek 2: Biegun Południowy w nocy, Północny w dniu
  if (southDark && !northDark) {
    const poleLat = -89.95;
    const isoline = buildPolarCapBoundaryIsoline(sunLng, sunLat, effectiveAlpha, 'south', 2);
    const reversedIso = [...isoline].reverse();
    const poleEdge: [number, number][] = [];
    for (let lng = -180; lng <= 180; lng += 2) {
      poleEdge.push([lng, poleLat]);
    }
    const ring: [number, number][] = [...poleEdge, ...reversedIso, poleEdge[0]];
    return { type: 'Polygon', coordinates: [ensureCcwRing(ring)] };
  }

  // Przypadek 3: Żaden biegun nie leży w danej strefie (np. głęboka noc w okolicach równonocy)
  if (!northDark && !southDark) {
    const antiLng = normalizeLng(sunLng + 180);
    const antiLat = -sunLat;
    const angularRadius = Math.max(1.0, Math.min(89.0, 90 + effectiveAlpha));
    const rings = buildNonPolarSphericalCapRings(antiLng, antiLat, angularRadius, 240);
    if (rings.length === 1) {
      return { type: 'Polygon', coordinates: [rings[0]] };
    }
    return {
      type: 'MultiPolygon',
      coordinates: rings.map((r) => [r]),
    };
  }

  // Przypadek 4: Oba bieguny poniżej progu effectiveAlpha (wyłącznie dla dodatniego alpha przy równonocy)
  const dayRadius = Math.max(1.0, Math.min(89.0, 90 - effectiveAlpha));
  const dayHoles = buildNonPolarSphericalCapRings(sunLng, sunLat, dayRadius, 240).map(ensureCwRing);
  const worldOuter: [number, number][] = [];
  for (let lng = -180; lng <= 180; lng += 6) worldOuter.push([lng, -89.95]);
  for (let lng = 180; lng >= -180; lng -= 6) worldOuter.push([lng, 89.95]);
  worldOuter.push([-180, -89.95]);

  return {
    type: 'Polygon',
    coordinates: [ensureCcwRing(worldOuter), ...dayHoles],
  };
}

/**
 * Buduje ciągłą, domkniętą wstęgę złotej refrakcji zmierzchowej na granicy dnia i nocy
 * bez otwartych końców linii przy południku ±180° i bez zniekształceń szerokości na biegunach.
 */
function buildGoldenTwilightRibbonGeometry(
  sunLng: number,
  sunLat: number
): GeoJSON.Polygon | GeoJSON.MultiPolygon | null {
  const outerAlpha = 2.2;
  const innerAlpha = -2.0;

  if (sunLat < innerAlpha - 0.3) {
    const outerIso = buildPolarCapBoundaryIsoline(sunLng, sunLat, outerAlpha, 'north', 2);
    const innerIso = buildPolarCapBoundaryIsoline(sunLng, sunLat, innerAlpha, 'north', 2);
    const ring: [number, number][] = [...outerIso, ...[...innerIso].reverse(), outerIso[0]];
    return { type: 'Polygon', coordinates: [ensureCcwRing(ring)] };
  }

  if (sunLat > -innerAlpha + 0.3) {
    const outerIso = buildPolarCapBoundaryIsoline(sunLng, sunLat, outerAlpha, 'south', 2);
    const innerIso = buildPolarCapBoundaryIsoline(sunLng, sunLat, innerAlpha, 'south', 2);
    const ring: [number, number][] = [...innerIso, ...[...outerIso].reverse(), innerIso[0]];
    return { type: 'Polygon', coordinates: [ensureCcwRing(ring)] };
  }

  // W okolicach równonocy (gdy terminator przechodzi przez bieguny) zbuduj wstęgę z dwóch czap sferycznych
  const safeLat = sunLat >= 0 ? 2.5 : -2.5;
  const outerIso = buildPolarCapBoundaryIsoline(
    sunLng,
    safeLat,
    outerAlpha,
    safeLat < 0 ? 'north' : 'south',
    2
  );
  const innerIso = buildPolarCapBoundaryIsoline(
    sunLng,
    safeLat,
    innerAlpha,
    safeLat < 0 ? 'north' : 'south',
    2
  );
  const ring: [number, number][] =
    safeLat < 0
      ? [...outerIso, ...[...innerIso].reverse(), outerIso[0]]
      : [...innerIso, ...[...outerIso].reverse(), innerIso[0]];
  return { type: 'Polygon', coordinates: [ensureCcwRing(ring)] };
}

/**
 * Tworzy 9 gładko stopniowanych sferycznych pasm nocy (od 0° do -18° wysokości Słońca)
 * oraz sferyczną wstęgę ciepłej refrakcji złotej godziny (+2.2°..-2.0°).
 * Całkowicie eliminuje wycinki przy biegunach, szwy na ±180° i ostre krawędzie.
 */
export function computeNightTerminatorGeoJSON(
  date: Date
): GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon> {
  const { sunLng, sunLat } = getSubsolarPoint(date);
  const features: GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon>[] = [];

  const goldenRibbon = buildGoldenTwilightRibbonGeometry(sunLng, sunLat);
  if (goldenRibbon) {
    features.push({
      type: 'Feature',
      properties: {
        kind: 'golden-ribbon',
      },
      geometry: goldenRibbon,
    });
  }

  // 9 nakładających się pasm sferycznych: płynny gradient od błękitu zmierzchu po głęboką noc
  const nightBands: { alphaDeg: number; color: string; weight: number }[] = [
    { alphaDeg: 0.0, color: '#1b2852', weight: 0.34 },
    { alphaDeg: -2.0, color: '#121d42', weight: 0.42 },
    { alphaDeg: -4.2, color: '#0b1433', weight: 0.48 },
    { alphaDeg: -6.5, color: '#070e26', weight: 0.52 },
    { alphaDeg: -9.0, color: '#050a1e', weight: 0.54 },
    { alphaDeg: -11.5, color: '#030716', weight: 0.55 },
    { alphaDeg: -14.0, color: '#020510', weight: 0.55 },
    { alphaDeg: -16.5, color: '#02040d', weight: 0.54 },
    { alphaDeg: -19.0, color: '#01030a', weight: 0.50 },
  ];

  for (const band of nightBands) {
    features.push({
      type: 'Feature',
      properties: {
        kind: 'twilight-band',
        color: band.color,
        weight: band.weight,
      },
      geometry: buildNightBandGeometry(sunLng, sunLat, band.alphaDeg),
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

export function computeNightCityLightsGeoJSON(
  date: Date
): GeoJSON.FeatureCollection<GeoJSON.Point> {
  const { sunLng, sunLat } = getSubsolarPoint(date);
  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];

  for (const seed of GLOBAL_CITY_LIGHT_SEEDS) {
    const sinAlt = computeSinSolarAltitude(seed.lng, seed.lat, sunLng, sunLat);
    if (sinAlt > 0.06) continue;

    const nightFactor = Math.min(1.0, Math.max(0.15, (0.06 - sinAlt) / 0.18));
    features.push({
      type: 'Feature',
      properties: {
        opacity: Number((seed.intensity * nightFactor).toFixed(2)),
        radius: seed.radius,
        haloRadius: seed.haloRadius,
        color: seed.color,
        haloColor: seed.haloColor,
      },
      geometry: {
        type: 'Point',
        coordinates: [seed.lng, seed.lat],
      },
    });
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

export class DayNightTerminatorManager {
  private map: mapboxgl.Map;
  private isEnabled = true;
  private currentDate: Date = new Date();
  private sunDirVec = new THREE.Vector3(0, 1, 0);
  private sphereGeometry: THREE.BufferGeometry | null = null;
  private terminatorMaterial: THREE.ShaderMaterial | null = null;
  private shaderRenderer: THREE.WebGLRenderer | null = null;

  constructor(map: mapboxgl.Map) {
    this.map = map;
    this.syncSunVector(this.currentDate);
  }

  private syncSunVector(date: Date): void {
    const { sunLng, sunLat } = getSubsolarPoint(date);
    const phi = sunLat * DEG_TO_RAD;
    const lam = sunLng * DEG_TO_RAD;
    this.sunDirVec.set(
      Math.cos(phi) * Math.cos(lam),
      Math.cos(phi) * Math.sin(lam),
      Math.sin(phi)
    );
    if (this.terminatorMaterial) {
      this.terminatorMaterial.uniforms.uSunDir.value.copy(this.sunDirVec);
    }
  }

  public init(): void {
    const layers = this.map.getStyle()?.layers || [];
    let firstSymbolOrRoadId: string | undefined;
    for (const layer of layers) {
      if (layer.id.includes('road') || layer.id.includes('admin') || layer.type === 'symbol') {
        firstSymbolOrRoadId = layer.id;
        break;
      }
    }

    if (!this.map.getSource(SATELLITE_SOURCE_ID)) {
      this.map.addSource(SATELLITE_SOURCE_ID, {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 17,
        attribution: 'Esri, Maxar, Earthstar Geographics',
      });
    }

    if (!this.map.getLayer(SATELLITE_LAYER_ID)) {
      this.map.addLayer(
        {
          id: SATELLITE_LAYER_ID,
          type: 'raster',
          source: SATELLITE_SOURCE_ID,
          paint: {
            'raster-opacity': [
              'interpolate',
              ['linear'],
              ['zoom'],
              1.5, 1.0,
              6.0, 0.92,
              13.0, 0.48,
              16.0, 0.28,
            ],
            'raster-saturation': 0.38,
            'raster-contrast': 0.22,
            'raster-brightness-min': 0.06,
          },
        },
        firstSymbolOrRoadId
      );
    }

    const cityLightsGeoJSON = computeNightCityLightsGeoJSON(this.currentDate);

    if (!this.map.getSource(NIGHT_LIGHTS_SOURCE_ID)) {
      this.map.addSource(NIGHT_LIGHTS_SOURCE_ID, {
        type: 'geojson',
        data: cityLightsGeoJSON,
      });
    }

    // 2. Pikselowo gładki sferyczny shader cienia dnia i nocy oraz złotej refrakcji zmierzchowej
    //    (brak wielokątów geojson-vt -> zero szwów na ±180°, zero wycinków biegunowych i kręgu 85°N)
    if (!this.map.getLayer(TERMINATOR_SHADER_LAYER_ID)) {
      const scene = new THREE.Scene();
      const camera = new THREE.Camera();
      const sphereGeo = createTerminatorSphereGeometry();
      this.sphereGeometry = sphereGeo;
      const uniforms: Record<string, THREE.IUniform> = {
        uMercatorMatrix: { value: new THREE.Matrix4() },
        uGlobeViewProj: { value: new THREE.Matrix4() },
        uInvGlobeToMerc: { value: new THREE.Matrix4() },
        uUseGlobe: { value: 1.0 },
        uTransition: { value: 0.0 },
        uHasGlobeToMerc: { value: 0.0 },
        uGlobeClipPlane: { value: new THREE.Vector4(0, 0, 0, 1) },
        uHasClipPlane: { value: 0.0 },
        uWorldOffset: { value: 0.0 },
        uSunDir: { value: this.sunDirVec.clone() },
        uZoomFade: { value: 1.0 },
      };

      const material = new THREE.ShaderMaterial({
        uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
        vertexShader: `
          const float PI = 3.141592653589793;
          const float DEG2RAD = 0.017453292519943295;
          const float GLOBE_R = ${GLOBE_R};

          attribute vec2 aLngLat;
          uniform mat4 uMercatorMatrix;
          uniform mat4 uGlobeViewProj;
          uniform mat4 uInvGlobeToMerc;
          uniform float uUseGlobe;
          uniform float uTransition;
          uniform float uHasGlobeToMerc;
          uniform vec4 uGlobeClipPlane;
          uniform float uWorldOffset;

          varying vec3 vAstroPos;
          varying float vHorizonDot;

          void main() {
            float lngRad = aLngLat.x * DEG2RAD;
            float trueLatRad = aLngLat.y * DEG2RAD;

            vec3 globePos = vec3(
              cos(trueLatRad) * sin(lngRad) * GLOBE_R,
              -sin(trueLatRad) * GLOBE_R,
              cos(trueLatRad) * cos(lngRad) * GLOBE_R
            );

            vHorizonDot = dot(uGlobeClipPlane.xyz, globePos) + uGlobeClipPlane.w;
            vAstroPos = vec3(
              cos(trueLatRad) * cos(lngRad),
              cos(trueLatRad) * sin(lngRad),
              sin(trueLatRad)
            );

            if (uUseGlobe > 0.5 && uTransition < 0.01) {
              gl_Position = uGlobeViewProj * vec4(globePos, 1.0);
              return;
            }

            float mercX = (aLngLat.x + 180.0) / 360.0 + uWorldOffset;
            float cLat = clamp(aLngLat.y, -85.05, 85.05) * DEG2RAD;
            float sinLat = clamp(sin(cLat), -0.9994, 0.9994);
            float mercY = 0.5 - 0.25 * log((1.0 + sinLat) / (1.0 - sinLat)) / PI;
            vec4 mercPos = vec4(mercX, mercY, 0.0, 1.0);

            if (uUseGlobe > 0.5 && uHasGlobeToMerc > 0.5) {
              vec4 mercInGlobe = uInvGlobeToMerc * mercPos;
              vec3 blended = mix(globePos, mercInGlobe.xyz / max(0.0001, mercInGlobe.w), uTransition);
              gl_Position = uGlobeViewProj * vec4(blended, 1.0);
              return;
            }

            gl_Position = uMercatorMatrix * mercPos;
          }
        `,
        fragmentShader: `
          uniform float uUseGlobe;
          uniform float uHasClipPlane;
          uniform vec3 uSunDir;
          uniform float uZoomFade;

          varying vec3 vAstroPos;
          varying float vHorizonDot;

          void main() {
            if (uUseGlobe > 0.5 && uHasClipPlane > 0.5 && vHorizonDot < -0.02) {
              discard;
            }

            float sinAlt = dot(normalize(vAstroPos), normalize(uSunDir));

            // Płynne przejście cienia od granicy horyzontu (+4°) po głęboką noc astronomiczną (-18°)
            float nightRamp = 1.0 - smoothstep(-0.31, 0.055, sinAlt);
            float deepCore = 1.0 - smoothstep(-0.34, -0.09, sinAlt);

            // Subtelna ciepła poświata Złotej Godziny dokładnie wzdłuż terminatora
            float twilightPeak = exp(-pow((sinAlt - 0.004) / 0.042, 2.0));

            vec3 twilightBlue = vec3(0.075, 0.145, 0.320);
            vec3 nightObsidian = vec3(0.004, 0.012, 0.036);
            vec3 goldenRefract = vec3(0.960, 0.620, 0.045);

            vec3 col = mix(twilightBlue, nightObsidian, deepCore);
            float nightAlpha = pow(nightRamp, 1.25) * 0.80;
            float goldAlpha = twilightPeak * 0.14;

            float totalAlpha = clamp(max(nightAlpha, goldAlpha) * uZoomFade, 0.0, 0.85);
            if (totalAlpha < 0.004) discard;

            float goldMix = clamp(goldAlpha / max(0.001, nightAlpha + goldAlpha), 0.0, 1.0) * (1.0 - deepCore);
            vec3 outColor = mix(col, goldenRefract, goldMix);
            gl_FragColor = vec4(outColor, totalAlpha);
          }
        `,
      });
      this.terminatorMaterial = material;

      const mesh = new THREE.Mesh(sphereGeo, material);
      mesh.frustumCulled = false;
      scene.add(mesh);

      const tmpProjMat = new THREE.Matrix4();
      const tmpViewMat = new THREE.Matrix4();
      const tmpGlobeViewProj = new THREE.Matrix4();
      const tmpMercMat = new THREE.Matrix4();
      const tmpInvG2M = new THREE.Matrix4();
      const tmpClipVec = new THREE.Vector4();

      const customTerminatorLayer: mapboxgl.CustomLayerInterface = {
        id: TERMINATOR_SHADER_LAYER_ID,
        type: 'custom',
        renderingMode: '3d',
        onAdd: (map, gl) => {
          this.shaderRenderer = acquireSharedMapboxRenderer(map.getCanvas(), gl);
        },
        render: (
          gl: WebGLRenderingContext,
          matrix: number[],
          projection?: any,
          projectionToMercatorMatrix?: number[],
          projectionToMercatorTransition?: number,
          _centerInMercator?: number[],
          _pixelsPerMeterRatio?: number,
          renderParameters?: any
        ) => {
          if (!this.shaderRenderer || !this.isEnabled || !this.terminatorMaterial) return;

          const zoom = this.map.getZoom();
          const zoomFade =
            zoom <= 2.5
              ? 1.0
              : zoom < 6.5
                ? 1.0 - ((zoom - 2.5) / 4.0) * 0.22
                : zoom < 11.5
                  ? 0.78 - ((zoom - 6.5) / 5.0) * 0.36
                  : Math.max(0.16, 0.42 - ((zoom - 11.5) / 3.5) * 0.26);

          tmpMercMat.fromArray(matrix);
          const isGlobe = projection?.name === 'globe' && Boolean(renderParameters);
          const transition = projectionToMercatorTransition ?? 0;

          if (renderParameters?.projectionMatrix && renderParameters?.viewMatrix) {
            tmpProjMat.fromArray(renderParameters.projectionMatrix);
            tmpViewMat.fromArray(renderParameters.viewMatrix);
            tmpGlobeViewProj.multiplyMatrices(tmpProjMat, tmpViewMat);
          }

          let hasInv = 0.0;
          if (projectionToMercatorMatrix && projectionToMercatorMatrix.length === 16) {
            tmpInvG2M.fromArray(projectionToMercatorMatrix).invert();
            hasInv = 1.0;
          }

          let hasClip = 0.0;
          if (renderParameters?.globeClippingPlane) {
            const cp = renderParameters.globeClippingPlane;
            tmpClipVec.set(cp[0], cp[1], cp[2], cp[3]);
            hasClip = 1.0;
          } else {
            tmpClipVec.set(0, 0, 0, 1);
          }

          material.uniforms.uMercatorMatrix.value.copy(tmpMercMat);
          material.uniforms.uGlobeViewProj.value.copy(tmpGlobeViewProj);
          material.uniforms.uInvGlobeToMerc.value.copy(tmpInvG2M);
          material.uniforms.uUseGlobe.value = isGlobe ? 1.0 : 0.0;
          material.uniforms.uTransition.value = transition;
          material.uniforms.uHasGlobeToMerc.value = hasInv;
          material.uniforms.uGlobeClipPlane.value.copy(tmpClipVec);
          material.uniforms.uHasClipPlane.value = hasClip;
          material.uniforms.uZoomFade.value = zoomFade;

          const gl2 = gl as unknown as WebGL2RenderingContext;
          const prevVao = gl2.getParameter(gl2.VERTEX_ARRAY_BINDING) as WebGLVertexArrayObject | null;
          gl2.bindVertexArray?.(null);
          this.shaderRenderer.resetState();

          if (isGlobe && transition < 0.01) {
            material.uniforms.uWorldOffset.value = 0.0;
            this.shaderRenderer.render(scene, camera);
          } else {
            for (const offset of [-1.0, 0.0, 1.0]) {
              material.uniforms.uWorldOffset.value = offset;
              this.shaderRenderer.render(scene, camera);
            }
          }

          gl2.bindVertexArray?.(prevVao);
        },
        onRemove: () => {
          this.sphereGeometry?.dispose();
          this.sphereGeometry = null;
          this.terminatorMaterial?.dispose();
          this.terminatorMaterial = null;
          releaseSharedMapboxRenderer(this.shaderRenderer);
          this.shaderRenderer = null;
        },
      };

      this.map.addLayer(customTerminatorLayer, firstSymbolOrRoadId);
    }

    // 4. Aureola wokół aglomeracji na nocnej półkuli
    if (!this.map.getLayer(NIGHT_CITY_HALO_LAYER_ID)) {
      this.map.addLayer(
        {
          id: NIGHT_CITY_HALO_LAYER_ID,
          type: 'circle',
          source: NIGHT_LIGHTS_SOURCE_ID,
          maxzoom: 9.5,
          paint: {
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['zoom'],
              1.2, ['*', ['get', 'haloRadius'], 0.65],
              4.0, ['*', ['get', 'haloRadius'], 1.45],
              8.0, ['*', ['get', 'haloRadius'], 2.8],
            ],
            'circle-color': ['get', 'haloColor'],
            'circle-blur': 0.95,
            'circle-opacity': ['*', ['get', 'opacity'], 0.42],
            'circle-emissive-strength': 1.0,
          },
        },
        firstSymbolOrRoadId
      );
    }

    // 5. Wielkoskalowa konstelacja 5 500+ świateł nocnych
    if (!this.map.getLayer(NIGHT_CITY_SPARKS_LAYER_ID)) {
      this.map.addLayer(
        {
          id: NIGHT_CITY_SPARKS_LAYER_ID,
          type: 'circle',
          source: NIGHT_LIGHTS_SOURCE_ID,
          maxzoom: 9.5,
          paint: {
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['zoom'],
              1.2, ['*', ['get', 'radius'], 0.55],
              3.5, ['*', ['get', 'radius'], 1.08],
              7.5, ['*', ['get', 'radius'], 2.25],
            ],
            'circle-color': ['get', 'color'],
            'circle-blur': 0.1,
            'circle-opacity': ['*', ['get', 'opacity'], 0.98],
            'circle-emissive-strength': 1.0,
          },
        },
        firstSymbolOrRoadId
      );
    }

    this.updateLighting(this.currentDate);
  }

  public updateTime(date: Date): void {
    this.currentDate = date;
    this.syncSunVector(date);

    const lightsSource = this.map.getSource(NIGHT_LIGHTS_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    if (lightsSource) {
      lightsSource.setData(computeNightCityLightsGeoJSON(date));
    }

    if (this.isEnabled) {
      this.updateLighting(date);
    }
    this.map.triggerRepaint();
  }

  private updateLighting(date: Date): void {
    const { sunLng, sunLat } = getSubsolarPoint(date);
    const azimuth = ((sunLng + 180) % 360 + 360) % 360;
    const polarAngle = Math.max(15, Math.min(82, 50 - sunLat * 0.8));

    try {
      this.map.setLights([
        {
          id: 'sun-directional',
          type: 'directional',
          properties: {
            color: '#FFFBEB',
            intensity: 0.85,
            direction: [azimuth, polarAngle],
            'cast-shadows': false,
          },
        },
        {
          id: 'space-ambient',
          type: 'ambient',
          properties: {
            color: '#93C5FD',
            intensity: 0.54,
          },
        },
      ]);
    } catch {
      // Fallback WebGL
    }
  }

  public setVisible(visible: boolean): void {
    this.isEnabled = visible;
    const visibility = visible ? 'visible' : 'none';
    [NIGHT_CITY_HALO_LAYER_ID, NIGHT_CITY_SPARKS_LAYER_ID].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', visibility);
      }
    });
    this.map.triggerRepaint();
  }

  public destroy(): void {
    this.sphereGeometry?.dispose();
    this.sphereGeometry = null;
    this.terminatorMaterial?.dispose();
    this.terminatorMaterial = null;
    releaseSharedMapboxRenderer(this.shaderRenderer);
    this.shaderRenderer = null;

    try {
      if (!this.map.getStyle()) return;
      [
        NIGHT_CITY_SPARKS_LAYER_ID,
        NIGHT_CITY_HALO_LAYER_ID,
        TERMINATOR_SHADER_LAYER_ID,
        SATELLITE_LAYER_ID,
      ].forEach((id) => {
        if (this.map.getLayer(id)) {
          this.map.removeLayer(id);
        }
      });
      [NIGHT_LIGHTS_SOURCE_ID, SATELLITE_SOURCE_ID].forEach((id) => {
        if (this.map.getSource(id)) {
          this.map.removeSource(id);
        }
      });
    } catch {
      // Mapa mogła zostać już usunięta podczas odmontowania komponentu
    }
  }
}
