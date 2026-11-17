import mapboxgl from 'mapbox-gl';
import { ROAD_COLOR_PALETTE } from '../config/constants';
import { WORLD_CITIES_DATA } from '../config/citiesData';
import { LANDMARKS_DATA } from '../config/landmarksData';

export const CONTINENTAL_HIGHWAYS_SOURCE_ID = 'terravision-continental-highways-source';
export const CONTINENTAL_HIGHWAYS_GLOW_ID = 'terravision-continental-highways-glow';
export const CONTINENTAL_HIGHWAYS_CORE_ID = 'terravision-continental-highways-core';

export const GOLDEN_ROADS_GLOW_ID = 'terravision-golden-roads-glow';
export const GOLDEN_ROADS_CASING_ID = 'terravision-golden-roads-casing';
export const GOLDEN_ROADS_CORE_ID = 'terravision-golden-roads-core';
export const GOLDEN_ROADS_ARTERIAL_ID = 'terravision-golden-roads-arterial';
export const GOLDEN_ROADS_SECONDARY_ID = 'terravision-golden-roads-secondary';
export const GOLDEN_ROADS_STREETS_ID = 'terravision-golden-roads-streets';
export const BUILDINGS_3D_LAYER_ID = 'terravision-3d-buildings-extrusion';

function buildContinentalGoldenHighwaysGeoJSON(): GeoJSON.FeatureCollection<GeoJSON.LineString> {
  const features: GeoJSON.Feature<GeoJSON.LineString>[] = [];
  const connectedPairs = new Set<string>();

  for (let i = 0; i < WORLD_CITIES_DATA.length; i++) {
    const c1 = WORLD_CITIES_DATA[i];
    const maxDist =
      c1.continent === 'africa' || c1.continent === 'south-america' || c1.continent === 'oceania'
        ? 30.0
        : 18.0;
    const neighbors = WORLD_CITIES_DATA.map((c2, j) => ({
      city: c2,
      idx: j,
      dist: Math.hypot(c2.lng - c1.lng, c2.lat - c1.lat),
    }))
      .filter((n) => n.idx !== i && n.city.continent === c1.continent && n.dist < maxDist)
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 3);

    for (const n of neighbors) {
      const pairKey = [Math.min(i, n.idx), Math.max(i, n.idx)].join('-');
      if (connectedPairs.has(pairKey)) continue;
      connectedPairs.add(pairKey);

      const c2 = n.city;
      const midLng = (c1.lng + c2.lng) / 2;
      const midLat = (c1.lat + c2.lat) / 2;
      const perpX = -(c2.lat - c1.lat) * 0.06;
      const perpY = (c2.lng - c1.lng) * 0.06;

      const coords: [number, number][] = [
        [c1.lng, c1.lat],
        [(c1.lng + midLng) / 2 + perpX * 0.5, (c1.lat + midLat) / 2 + perpY * 0.5],
        [midLng + perpX, midLat + perpY],
        [(midLng + c2.lng) / 2 + perpX * 0.5, (midLat + c2.lat) / 2 + perpY * 0.5],
        [c2.lng, c2.lat],
      ];

      features.push({
        type: 'Feature',
        properties: {
          continent: c1.continent,
        },
        geometry: {
          type: 'LineString',
          coordinates: coords,
        },
      });
    }
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Ścisła hierarchia wizualna klas drogowych:
 * - motorway / motorway_link -> Królewski Złoty (#FFD700) z pełną poświatą
 * - trunk / primary -> Ciepły Bursztyn / Pomarańcz (#FF8C00)
 * - secondary / tertiary -> Stonowany Cyjan (#00B4D8)
 * - street / residential / unclassified -> Subtelny Półprzezroczysty Biały (#FFFFFF, opacity 0.25, bez złotego blasku)
 */
const ROAD_COLOR_EXPRESSION: mapboxgl.ExpressionSpecification = [
  'match',
  ['get', 'class'],
  ['motorway', 'motorway_link'],
  '#FFD700',
  ['trunk', 'trunk_link', 'primary', 'primary_link'],
  '#FF8C00',
  ['secondary', 'secondary_link', 'tertiary', 'tertiary_link'],
  '#00B4D8',
  ['street', 'street_limited', 'residential', 'service', 'unclassified', 'link'],
  '#FFFFFF',
  '#94A3B8',
];

/**
 * Wyklucza surowe bryły OSM (fill-extrusion) w promieniu aktywnych modeli 3D .glb
 * przy użyciu natywnego wyrażenia geodezyjnego Mapbox `distance` (działającego poprawnie
 * dla poligonów `building`, w przeciwieństwie do `within`, które w Mapbox obsługuje tylko punkty/linie).
 */
function buildGlbLandmarksCentersMultiPoints(): {
  largeComplexes: GeoJSON.MultiPoint;
  compactMonuments: GeoJSON.MultiPoint;
} {
  const largeIds = new Set([
    'eiffel-tower',
    'louvre-museum',
    'colosseum',
    'burj-khalifa',
    'sydney-opera',
    'taj-mahal',
    'great-pyramid',
    'sagrada-familia',
    'british-museum',
    'machu-picchu',
  ]);
  const largeCoords: [number, number][] = [];
  const compactCoords: [number, number][] = [];

  for (const lm of LANDMARKS_DATA) {
    if (!lm.glbUrl) continue;
    if (largeIds.has(lm.id)) {
      largeCoords.push([lm.lng, lm.lat]);
    } else {
      compactCoords.push([lm.lng, lm.lat]);
    }
  }

  return {
    largeComplexes: { type: 'MultiPoint', coordinates: largeCoords },
    compactMonuments: { type: 'MultiPoint', coordinates: compactCoords },
  };
}

const GLB_EXCLUSION_CENTERS = buildGlbLandmarksCentersMultiPoints();

const GOLDEN_GATE_SPAN_POLYGON: GeoJSON.Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [-122.4880, 37.8065],
      [-122.4720, 37.8065],
      [-122.4720, 37.8380],
      [-122.4880, 37.8380],
      [-122.4880, 37.8065],
    ],
  ],
};

const VEHICULAR_ROAD_FILTER: mapboxgl.FilterSpecification = [
  'all',
  [
    '!',
    [
      'all',
      ['==', ['get', 'structure'], 'bridge'],
      ['within', GOLDEN_GATE_SPAN_POLYGON],
    ],
  ],
  [
    '!',
    [
      'in',
      ['get', 'class'],
      [
        'literal',
        [
          'path',
          'pedestrian',
          'track',
          'ferry',
          'aerialway',
          'golf',
          'service',
          'construction',
        ],
      ],
    ],
  ],
  [
    '!',
    [
      'in',
      ['get', 'type'],
      [
        'literal',
        [
          'footway',
          'path',
          'steps',
          'pedestrian',
          'pier',
          'corridor',
          'platform',
          'ferry',
          'service',
          'track',
        ],
      ],
    ],
  ],
];

export class GoldenRoadsLayerManager {
  private map: mapboxgl.Map;

  constructor(map: mapboxgl.Map) {
    this.map = map;
  }

  public init(): void {
    // 0. Kontynentalna sieć arterii (subtelne połączenia makro między metropoliami do zoom 6.8)
    if (!this.map.getSource(CONTINENTAL_HIGHWAYS_SOURCE_ID)) {
      this.map.addSource(CONTINENTAL_HIGHWAYS_SOURCE_ID, {
        type: 'geojson',
        data: buildContinentalGoldenHighwaysGeoJSON(),
      });
    }

    if (!this.map.getLayer(CONTINENTAL_HIGHWAYS_GLOW_ID)) {
      this.map.addLayer({
        id: CONTINENTAL_HIGHWAYS_GLOW_ID,
        type: 'line',
        source: CONTINENTAL_HIGHWAYS_SOURCE_ID,
        maxzoom: 6.8,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#ffb829',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            2, 1.6,
            5, 2.8,
            6.8, 3.6,
          ],
          'line-blur': 2.2,
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.5, 0.16,
            4.5, 0.14,
            6.8, 0.0,
          ],
          'line-emissive-strength': 0.35,
        },
      });
    }

    if (!this.map.getLayer(CONTINENTAL_HIGHWAYS_CORE_ID)) {
      this.map.addLayer({
        id: CONTINENTAL_HIGHWAYS_CORE_ID,
        type: 'line',
        source: CONTINENTAL_HIGHWAYS_SOURCE_ID,
        maxzoom: 6.8,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#FFD700',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            2, 0.55,
            5, 0.95,
            6.8, 1.25,
          ],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.5, 0.54,
            4.5, 0.42,
            6.8, 0.0,
          ],
          'line-emissive-strength': 0.65,
        },
      });
    }

    // WARSTWA 1: Złota poświata dedykowana autostradom (motorway) i delikatna dla głównych tras krajowych
    if (!this.map.getLayer(GOLDEN_ROADS_GLOW_ID)) {
      this.map.addLayer({
        id: GOLDEN_ROADS_GLOW_ID,
        type: 'line',
        source: 'composite',
        'source-layer': 'road',
        minzoom: 10.5,
        filter: [
          'all',
          VEHICULAR_ROAD_FILTER,
          [
            'in',
            ['get', 'class'],
            ['literal', ['motorway', 'motorway_link', 'trunk', 'trunk_link']],
          ],
        ],
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': ROAD_COLOR_EXPRESSION,
          'line-emissive-strength': [
            'match',
            ['get', 'class'],
            ['motorway', 'motorway_link'], 1.0,
            0.45,
          ],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            10.5, 0.0,
            12.2, 0.22,
            15.5, 0.34,
          ],
          'line-blur': [
            'interpolate',
            ['linear'],
            ['zoom'],
            10.5, 2.0,
            13.5, 5.0,
            16.5, 9.5,
            18.5, 13.5,
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            10.5, [
              'match',
              ['get', 'class'],
              ['motorway', 'motorway_link'], 4.8,
              3.2,
            ],
            13, [
              'match',
              ['get', 'class'],
              ['motorway', 'motorway_link'], 11.5,
              7.8,
            ],
            16.5, [
              'match',
              ['get', 'class'],
              ['motorway', 'motorway_link'], 28.0,
              18.0,
            ],
            18.5, [
              'match',
              ['get', 'class'],
              ['motorway', 'motorway_link'], 50.0,
              32.0,
            ],
          ],
        },
      });
    }

    // WARSTWA 2: Casing 3D wyłącznie dla arterii i dróg zbiorczych (bez zaciemniania cienkich białych uliczek)
    if (!this.map.getLayer(GOLDEN_ROADS_CASING_ID)) {
      this.map.addLayer({
        id: GOLDEN_ROADS_CASING_ID,
        type: 'line',
        source: 'composite',
        'source-layer': 'road',
        filter: [
          'all',
          VEHICULAR_ROAD_FILTER,
          [
            'in',
            ['get', 'class'],
            [
              'literal',
              [
                'motorway',
                'motorway_link',
                'trunk',
                'trunk_link',
                'primary',
                'primary_link',
                'secondary',
                'secondary_link',
                'tertiary',
                'tertiary_link',
              ],
            ],
          ],
        ],
        minzoom: 12.0,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': ROAD_COLOR_PALETTE.casing,
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12.0, 0.0,
            13.0, 0.85,
            18, 0.92,
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12.0, 0.0,
            13.0, [
              'match',
              ['get', 'class'],
              ['motorway', 'motorway_link'], 5.8,
              ['trunk', 'trunk_link', 'primary', 'primary_link'], 4.4,
              3.2,
            ],
            16.5, [
              'match',
              ['get', 'class'],
              ['motorway', 'motorway_link'], 19.0,
              ['trunk', 'trunk_link', 'primary', 'primary_link'], 14.5,
              10.0,
            ],
            18.5, [
              'match',
              ['get', 'class'],
              ['motorway', 'motorway_link'], 40.0,
              ['trunk', 'trunk_link', 'primary', 'primary_link'], 30.0,
              21.0,
            ],
          ],
        },
      });
    }

    // WARSTWA 3A (LOD 1): Autostrady (motorway, motorway_link) — Królewski Złoty #FFD700 z emisją 1.0
    if (!this.map.getLayer(GOLDEN_ROADS_CORE_ID)) {
      this.map.addLayer({
        id: GOLDEN_ROADS_CORE_ID,
        type: 'line',
        source: 'composite',
        'source-layer': 'road',
        minzoom: 3.5,
        filter: [
          'all',
          VEHICULAR_ROAD_FILTER,
          ['in', ['get', 'class'], ['literal', ['motorway', 'motorway_link']]],
        ],
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#FFD700',
          'line-emissive-strength': 1.0,
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5, 0.0,
            5.0, 0.65,
            9.0, 0.96,
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5, 0.0,
            5.0, 1.05,
            9.0, 2.1,
            13.0, 4.2,
            16.5, 14.5,
            18.5, 30.0,
          ],
        },
      });
    }

    // WARSTWA 3B (LOD 2): Drogi krajowe i główne (trunk, primary) — Ciepły Bursztyn / Pomarańcz #FF8C00
    if (!this.map.getLayer(GOLDEN_ROADS_ARTERIAL_ID)) {
      this.map.addLayer({
        id: GOLDEN_ROADS_ARTERIAL_ID,
        type: 'line',
        source: 'composite',
        'source-layer': 'road',
        minzoom: 6.5,
        filter: [
          'all',
          VEHICULAR_ROAD_FILTER,
          [
            'in',
            ['get', 'class'],
            ['literal', ['trunk', 'trunk_link', 'primary', 'primary_link']],
          ],
        ],
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#FF8C00',
          'line-emissive-strength': [
            'interpolate',
            ['linear'],
            ['zoom'],
            6.5, 0.15,
            10.5, 0.45,
            14.5, 0.68,
          ],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            6.5, 0.0,
            8.0, 0.52,
            11.5, 0.85,
            14.0, 0.92,
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            6.5, 0.0,
            8.5, 1.0,
            12.0, 2.3,
            16.5, 11.2,
            18.5, 22.0,
          ],
        },
      });
    }

    // WARSTWA 3C (LOD 3): Drogi lokalne / zbiorcze (secondary, tertiary) — Stonowany Cyjan #00B4D8, dopiero przy zoom >= 12
    if (!this.map.getLayer(GOLDEN_ROADS_SECONDARY_ID)) {
      this.map.addLayer({
        id: GOLDEN_ROADS_SECONDARY_ID,
        type: 'line',
        source: 'composite',
        'source-layer': 'road',
        minzoom: 12.0,
        filter: [
          'all',
          VEHICULAR_ROAD_FILTER,
          [
            'in',
            ['get', 'class'],
            ['literal', ['secondary', 'secondary_link', 'tertiary', 'tertiary_link']],
          ],
        ],
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#00B4D8',
          'line-emissive-strength': 0.22,
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12.0, 0.0,
            12.6, 0.62,
            15.0, 0.86,
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12.0, 0.0,
            12.6, 1.4,
            15.0, 4.4,
            17.5, 11.5,
          ],
        },
      });
    }

    // WARSTWA 3D (LOD 4): Ulice miejskie i drogi dojazdowe (w tym górskie street_limited jak Estrada do Corcovado)
    if (!this.map.getLayer(GOLDEN_ROADS_STREETS_ID)) {
      this.map.addLayer({
        id: GOLDEN_ROADS_STREETS_ID,
        type: 'line',
        source: 'composite',
        'source-layer': 'road',
        minzoom: 12.0,
        filter: [
          'all',
          VEHICULAR_ROAD_FILTER,
          [
            'in',
            ['get', 'class'],
            ['literal', ['street', 'street_limited', 'residential', 'unclassified', 'link']],
          ],
        ],
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#E2E8F0',
          'line-emissive-strength': 0.15,
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12.0, 0.0,
            12.6, 0.24,
            15.0, 0.45,
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            12.0, 0.0,
            12.6, 0.95,
            15.0, 2.4,
            17.5, 5.8,
          ],
        },
      });
    }

    // Przyciemń drugorzędne drogi stylu bazowego dark-v11 na niskim/średnim zoomie
    this.applyBaseStyleRoadLod();

    // WARSTWA 4: Budynki 3D na całym świecie (Manhattan, Warszawa, Tokio, Paryż itd.)
    // Umieszczona PONAD warstwami fill (dzięki czemu cienie nocy i wypełnienia kontynentów NIGDY nie spłaszczają budynków 3D!)
    // Od minzoom: 13.0 wszystkie budynki i wieżowce wyrastają na pełną wysokość!
    if (!this.map.getLayer(BUILDINGS_3D_LAYER_ID)) {
      this.map.addLayer({
        id: BUILDINGS_3D_LAYER_ID,
        source: 'composite',
        'source-layer': 'building',
        minzoom: 13.0,
        filter: [
          'all',
          ['!=', ['get', 'extrude'], 'false'],
          ['>', ['distance', GLB_EXCLUSION_CENTERS.largeComplexes], 145],
          ['>', ['distance', GLB_EXCLUSION_CENTERS.compactMonuments], 75],
        ],
        type: 'fill-extrusion',
        paint: {
          'fill-extrusion-color': [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'height'], 15],
            0, '#131624',
            35, '#1e2438',
            90, '#2b3552',
            180, '#3b496e',
            300, '#64748b',
          ],
          'fill-extrusion-height': [
            'interpolate',
            ['linear'],
            ['zoom'],
            13.0, 0,
            13.8, ['coalesce', ['get', 'height'], 18],
          ],
          'fill-extrusion-base': [
            'interpolate',
            ['linear'],
            ['zoom'],
            13.0, 0,
            13.8, ['coalesce', ['get', 'min_height'], 0],
          ],
          'fill-extrusion-opacity': 0.82,
          'fill-extrusion-vertical-gradient': true,
        },
      });
    }
  }

  private applyBaseStyleRoadLod(): void {
    try {
      const styleLayers = this.map.getStyle()?.layers || [];
      for (const layer of styleLayers) {
        if (layer.id.startsWith('terravision-') || layer.type !== 'line') continue;
        if (layer.id.includes('road') || layer.id.includes('bridge') || layer.id.includes('tunnel')) {
          const isMinor =
            layer.id.includes('street') ||
            layer.id.includes('secondary') ||
            layer.id.includes('minor') ||
            layer.id.includes('service') ||
            layer.id.includes('path');
          if (isMinor) {
            this.map.setLayerZoomRange(layer.id, 12.0, 24);
          }
        }
      }
    } catch {
      // Ignoruj warstwy stylów bazowych niedostępne przy starcie
    }
  }

  public setRoadsVisible(visible: boolean): void {
    const visibility = visible ? 'visible' : 'none';
    [
      CONTINENTAL_HIGHWAYS_GLOW_ID,
      CONTINENTAL_HIGHWAYS_CORE_ID,
      GOLDEN_ROADS_GLOW_ID,
      GOLDEN_ROADS_CASING_ID,
      GOLDEN_ROADS_CORE_ID,
      GOLDEN_ROADS_ARTERIAL_ID,
      GOLDEN_ROADS_SECONDARY_ID,
      GOLDEN_ROADS_STREETS_ID,
    ].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', visibility);
      }
    });
  }

  public setBuildingsVisible(visible: boolean): void {
    const visibility = visible ? 'visible' : 'none';
    if (this.map.getLayer(BUILDINGS_3D_LAYER_ID)) {
      this.map.setLayoutProperty(BUILDINGS_3D_LAYER_ID, 'visibility', visibility);
    }
  }

  public destroy(): void {
    try {
      if (!this.map.getStyle()) return;
      [
        BUILDINGS_3D_LAYER_ID,
        GOLDEN_ROADS_STREETS_ID,
        GOLDEN_ROADS_SECONDARY_ID,
        GOLDEN_ROADS_ARTERIAL_ID,
        GOLDEN_ROADS_CORE_ID,
        GOLDEN_ROADS_CASING_ID,
        GOLDEN_ROADS_GLOW_ID,
        CONTINENTAL_HIGHWAYS_CORE_ID,
        CONTINENTAL_HIGHWAYS_GLOW_ID,
      ].forEach((id) => {
        if (this.map.getLayer(id)) {
          this.map.removeLayer(id);
        }
      });
      if (this.map.getSource(CONTINENTAL_HIGHWAYS_SOURCE_ID)) {
        this.map.removeSource(CONTINENTAL_HIGHWAYS_SOURCE_ID);
      }
    } catch {
      // Mapa mogła zostać usunięta
    }
  }
}
