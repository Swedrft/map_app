import mapboxgl from 'mapbox-gl';

export interface LodClusterableEntry {
  id: string;
  lng: number;
  lat: number;
  el: HTMLElement;
  priority: number;
  minZoom: number;
  enabled: boolean;
}

export interface LodTierSpec {
  priority: number;
  minZoom: number;
}

const TOP_ANCHOR_WONDERS = new Set([
  'great-wall',
  'colosseum',
  'taj-mahal',
  'christ-redeemer',
  'great-pyramid',
  'machu-picchu',
  'chichen-itza',
]);

const SECONDARY_WONDERS = new Set(['petra-treasury']);

const GLOBAL_ANCHORS = new Set([
  'eiffel-tower',
  'statue-of-liberty',
  'burj-khalifa',
  'palm-jumeirah',
  'sydney-opera',
  'golden-gate',
  'parthenon-athens',
  'notre-dame-paris',
  'tower-of-babel',
]);

const REGIONAL_LANDMARKS = new Set([
  'big-ben',
  'palace-of-culture',
  'louvre-museum',
  'yellowstone-park',
  'serengeti-park',
  'grand-canyon',
  'sagrada-familia',
  'great-barrier-reef',
  'svalbard-vault',
  'ilulissat-greenland',
  'iqaluit-nunavut',
  'arctowski-station',
  'versailles-gardens',
  'kenrokuen-garden',
  'gardens-by-the-bay',
  'fushimi-inari-kyoto',
  'kiyomizu-pagoda-kyoto',
  'sensoji-pagoda-tokyo',
  'arashiyama-bamboo',
]);

const CONTINENTAL_NATURE = new Set([
  'peak-everest',
  'peak-denali',
  'peak-fuji',
  'lake-baikal',
  'peak-kilimanjaro',
  'peak-aconcagua',
]);

const REGIONAL_NATURE = new Set([
  'peak-mont-blanc',
  'peak-matterhorn',
  'peak-rysy',
  'lake-geneva',
  'range-tatras-carpathians',
  'park-plitvice-aquatic',
  'park-tatrzanski-aquatic',
]);

/**
 * Określa wagę (priorytet) oraz minimalny zoom dla zabytków, muzeów i cudów świata
 * w celu redukcji natłoku na widoku globalnym i kontynentalnym.
 */
export function getLandmarkLodSpec(id: string): LodTierSpec {
  if (TOP_ANCHOR_WONDERS.has(id)) {
    return { priority: 102, minZoom: 1.4 };
  }
  if (SECONDARY_WONDERS.has(id)) {
    return { priority: 92, minZoom: 2.2 };
  }
  if (GLOBAL_ANCHORS.has(id)) {
    return { priority: 88, minZoom: 2.0 };
  }
  if (REGIONAL_LANDMARKS.has(id)) {
    return { priority: 64, minZoom: 4.8 };
  }
  return { priority: 42, minZoom: 6.5 };
}

/**
 * Określa wagę (priorytet) oraz minimalny zoom dla szczytów, jezior i parków narodowych 3D.
 */
export function getNatureLodSpec(id: string): LodTierSpec {
  if (CONTINENTAL_NATURE.has(id)) {
    return { priority: 86, minZoom: 2.4 };
  }
  if (REGIONAL_NATURE.has(id)) {
    return { priority: 62, minZoom: 5.0 };
  }
  return { priority: 40, minZoom: 7.2 };
}

function getBoxPaddingForZoom(zoom: number): { padX: number; padY: number } {
  if (zoom < 4.5) return { padX: 28, padY: 18 };
  if (zoom < 7.5) return { padX: 18, padY: 12 };
  if (zoom < 11.5) return { padX: 10, padY: 6 };
  return { padX: 4, padY: 3 };
}

const lastVisibilityCache = new WeakMap<HTMLElement, boolean>();
const measuredSizeCache = new WeakMap<HTMLElement, { w: number; h: number }>();

function setMarkerBadgeVisibility(el: HTMLElement, visible: boolean): void {
  if (lastVisibilityCache.get(el) === visible) return;
  lastVisibilityCache.set(el, visible);
  // Nie nadpisujemy el.style.opacity ani el.style.pointerEvents — Mapbox GL v3 nadpisuje je przy horyzoncie globu!
  el.style.visibility = visible ? 'visible' : 'hidden';
  const inner = el.firstElementChild as HTMLElement | null;
  if (inner) {
    inner.style.opacity = visible ? '1' : '0';
    inner.style.pointerEvents = visible ? 'auto' : 'none';
  }
}

interface AcceptedScreenBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const unifiedRegistry = new Map<
  string,
  { entries: LodClusterableEntry[]; activeId: string | null }
>();

let pendingMap: mapboxgl.Map | null = null;
let rafId: number | null = null;
let lastRunTime = 0;

function runUnifiedClusteringNow(map: mapboxgl.Map): void {
  lastRunTime = performance.now();
  const zoom = map.getZoom();
  const center = map.getCenter();
  const toRad = Math.PI / 180;
  const cLat = center.lat * toRad;
  const cLng = center.lng * toRad;
  const { padX, padY } = getBoxPaddingForZoom(zoom);

  const visibleCandidates: {
    entry: LodClusterableEntry;
    screenX: number;
    screenY: number;
    width: number;
    height: number;
    effectivePriority: number;
  }[] = [];

  for (const group of unifiedRegistry.values()) {
    for (const entry of group.entries) {
      if (!entry.enabled) {
        setMarkerBadgeVisibility(entry.el, false);
        continue;
      }

      const isSelected = group.activeId !== null && entry.id === group.activeId;

      // Przy dużym zbliżeniu na wybranym obiekcie (karta szczegółów jest już otwarta obok) ukrywamy
      // środkową kapsułkę HTML, aby nie zasłaniała oglądanego modelu 3D ani krajobrazu.
      if (isSelected && zoom >= 14.6) {
        setMarkerBadgeVisibility(entry.el, false);
        continue;
      }

      if (zoom < 5.5) {
        const lLat = entry.lat * toRad;
        const lLng = entry.lng * toRad;
        const cosAngle =
          Math.sin(cLat) * Math.sin(lLat) +
          Math.cos(cLat) * Math.cos(lLat) * Math.cos(lLng - cLng);
        if (cosAngle <= 0.21) {
          setMarkerBadgeVisibility(entry.el, false);
          continue;
        }
      }

      if (!isSelected && zoom < entry.minZoom) {
        setMarkerBadgeVisibility(entry.el, false);
        continue;
      }

      const projected = map.project([entry.lng, entry.lat]);
      let cachedSize = measuredSizeCache.get(entry.el);
      if (!cachedSize) {
        const w = entry.el.offsetWidth > 20 ? entry.el.offsetWidth : 185;
        const h = entry.el.offsetHeight > 12 ? entry.el.offsetHeight : 32;
        if (entry.el.offsetWidth > 20) {
          cachedSize = { w, h };
          measuredSizeCache.set(entry.el, cachedSize);
        } else {
          cachedSize = { w, h };
        }
      }

      visibleCandidates.push({
        entry,
        screenX: projected.x,
        screenY: projected.y,
        width: cachedSize.w,
        height: cachedSize.h,
        effectivePriority: isSelected ? 1000 : entry.priority,
      });
    }
  }

  visibleCandidates.sort((a, b) => b.effectivePriority - a.effectivePriority);

  const acceptedBoxes: AcceptedScreenBox[] = [];

  for (const cand of visibleCandidates) {
    const isSelected = cand.effectivePriority >= 1000;
    const halfW = cand.width * 0.5 + padX;
    const box: AcceptedScreenBox = {
      left: cand.screenX - halfW,
      right: cand.screenX + halfW,
      top: cand.screenY - 10 - cand.height - padY,
      bottom: cand.screenY - 10 + padY,
    };

    let collides = false;
    if (!isSelected) {
      for (let i = 0; i < acceptedBoxes.length; i++) {
        const prev = acceptedBoxes[i];
        if (
          box.left < prev.right &&
          box.right > prev.left &&
          box.top < prev.bottom &&
          box.bottom > prev.top
        ) {
          collides = true;
          break;
        }
      }
    }

    if (collides) {
      setMarkerBadgeVisibility(cand.entry.el, false);
    } else {
      acceptedBoxes.push(box);
      setMarkerBadgeVisibility(cand.entry.el, true);
    }
  }
}

/**
 * Rejestruje grupę znaczników i przeprowadza skonsolidowane klastrowanie AABB
 * (maksymalnie 1 przebieg na klatkę rAF bez wymuszania synchronicznych reflow DOM).
 */
export function updateUnifiedMarkerClustering(
  groupKey: 'landmarks' | 'nature' | 'airports' | 'seaports' | 'rail-stations',
  map: mapboxgl.Map,
  entries: LodClusterableEntry[],
  activeId: string | null
): void {
  const prev = unifiedRegistry.get(groupKey);
  const activeChanged = !prev || prev.activeId !== activeId || prev.entries.length !== entries.length;
  unifiedRegistry.set(groupKey, { entries, activeId });
  pendingMap = map;

  if (activeChanged) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    runUnifiedClusteringNow(map);
    return;
  }

  if (rafId !== null) return;
  const elapsed = performance.now() - lastRunTime;
  if (elapsed < 45 && map.isMoving()) {
    rafId = requestAnimationFrame(() => {
      rafId = null;
      if (pendingMap) runUnifiedClusteringNow(pendingMap);
    });
    return;
  }

  rafId = requestAnimationFrame(() => {
    rafId = null;
    if (pendingMap) runUnifiedClusteringNow(pendingMap);
  });
}
