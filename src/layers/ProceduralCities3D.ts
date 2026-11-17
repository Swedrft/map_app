import mapboxgl from 'mapbox-gl';
import gsap from 'gsap';
import { WORLD_CITIES_DATA, WorldCityData } from '../config/citiesData';
import { ContinentId } from '../config/continentsData';

const CITIES_BUILDINGS_SOURCE_ID = 'terravision-procedural-cities-source';
const CITIES_BEACONS_SOURCE_ID = 'terravision-procedural-beacons-source';

const CITIES_EXTRUSION_LAYER_ID = 'terravision-procedural-cities-extrusion';
const CITIES_BEACONS_GLOW_LAYER_ID = 'terravision-procedural-beacons-glow';
const CITIES_LABELS_LAYER_ID = 'terravision-procedural-cities-labels';

function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function createTowerFootprint(
  centerLng: number,
  centerLat: number,
  halfWidthDeg: number,
  halfDepthDeg: number
): [number, number][] {
  return [
    [centerLng - halfWidthDeg, centerLat - halfDepthDeg],
    [centerLng + halfWidthDeg, centerLat - halfDepthDeg],
    [centerLng + halfWidthDeg, centerLat + halfDepthDeg],
    [centerLng - halfWidthDeg, centerLat + halfDepthDeg],
    [centerLng - halfWidthDeg, centerLat - halfDepthDeg],
  ];
}

export function buildProceduralCitiesGeoJSON(
  activeContinent: ContinentId | null
): {
  buildings: GeoJSON.FeatureCollection<GeoJSON.Polygon>;
  beacons: GeoJSON.FeatureCollection<GeoJSON.Point>;
} {
  const buildingFeatures: GeoJSON.Feature<GeoJSON.Polygon>[] = [];
  const beaconFeatures: GeoJSON.Feature<GeoJSON.Point>[] = [];

  const citiesToRender: WorldCityData[] = activeContinent
    ? WORLD_CITIES_DATA.filter((c) => c.continent === activeContinent)
    : WORLD_CITIES_DATA;

  citiesToRender.forEach((city, cityIdx) => {
    const popMillions = city.population / 1_000_000;
    const popFactor = Math.min(1.0, Math.sqrt(popMillions / 37.4));

    const towerCount = Math.round(14 + popFactor * 30);
    const spreadRadiusDeg = 0.12 + popFactor * 0.24;
    const maxClusterHeight = 14000 + popFactor * 52000;

    const cosLat = Math.max(0.25, Math.cos((city.lat * Math.PI) / 180));

    for (let i = 0; i < towerCount; i++) {
      const seed = (cityIdx + 1) * 1000 + i * 17;
      const isCoreTower = i === 0;

      const radialFraction = isCoreTower ? 0 : Math.pow(seededRandom(seed + 1), 0.78);
      const angle = seededRandom(seed + 2) * Math.PI * 2;

      const distDeg = radialFraction * spreadRadiusDeg;
      const towerLng = city.lng + (Math.cos(angle) * distDeg) / cosLat;
      const towerLat = city.lat + Math.sin(angle) * distDeg;

      const heightProfile = isCoreTower
        ? 1.0
        : Math.max(0.18, (1 - radialFraction * 0.78) * (0.55 + 0.45 * seededRandom(seed + 3)));
      const targetHeight = Math.round(maxClusterHeight * heightProfile);

      const baseHalfSize =
        (isCoreTower ? 0.032 : 0.018 + seededRandom(seed + 4) * 0.014) *
        (0.75 + popFactor * 0.42);
      const halfW = baseHalfSize / cosLat;
      const halfD = baseHalfSize;

      let color = '#15846e'; // Deep Verdant
      if (isCoreTower || heightProfile > 0.78) {
        color = '#ffb829'; // Saffron Spark (Złote wieżowce centralne)
      } else if (heightProfile > 0.52) {
        color = '#8052ff'; // Electric Iris
      } else if (heightProfile > 0.32) {
        color = '#bc7155'; // Clay Ember
      }

      buildingFeatures.push({
        type: 'Feature',
        properties: {
          cityId: city.id,
          cityName: city.name,
          country: city.country,
          continent: city.continent,
          population: city.population,
          targetHeight,
          color,
          isCoreTower,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [createTowerFootprint(towerLng, towerLat, halfW, halfD)],
        },
      });
    }

    beaconFeatures.push({
      type: 'Feature',
      properties: {
        cityId: city.id,
        name: city.name,
        country: city.country,
        populationLabel: `${(city.population / 1_000_000).toFixed(1)}M`,
        population: city.population,
        popFactor,
      },
      geometry: {
        type: 'Point',
        coordinates: [city.lng, city.lat],
      },
    });
  });

  return {
    buildings: {
      type: 'FeatureCollection',
      features: buildingFeatures,
    },
    beacons: {
      type: 'FeatureCollection',
      features: beaconFeatures,
    },
  };
}

export class ProceduralCities3DManager {
  private map: mapboxgl.Map;
  private isVisible = true;
  private isDestroyed = false;
  private activeContinent: ContinentId | null = null;
  private growthState = { progress: 1 };
  private beaconPulseFrame: number | null = null;

  constructor(map: mapboxgl.Map) {
    this.map = map;
  }

  public init(): void {
    const { buildings, beacons } = buildProceduralCitiesGeoJSON(this.activeContinent);

    if (!this.map.getSource(CITIES_BUILDINGS_SOURCE_ID)) {
      this.map.addSource(CITIES_BUILDINGS_SOURCE_ID, {
        type: 'geojson',
        data: buildings,
      });
    }

    if (!this.map.getSource(CITIES_BEACONS_SOURCE_ID)) {
      this.map.addSource(CITIES_BEACONS_SOURCE_ID, {
        type: 'geojson',
        data: beacons,
      });
    }

    // Warstwa klastrów wieżowców 3D
    if (!this.map.getLayer(CITIES_EXTRUSION_LAYER_ID)) {
      this.map.addLayer({
        id: CITIES_EXTRUSION_LAYER_ID,
        type: 'fill-extrusion',
        source: CITIES_BUILDINGS_SOURCE_ID,
        minzoom: 1.6,
        maxzoom: 8.5,
        paint: {
          'fill-extrusion-color': ['get', 'color'],
          'fill-extrusion-height': ['*', ['get', 'targetHeight'], 1],
          'fill-extrusion-base': 0,
          'fill-extrusion-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.6, 0.85,
            6.2, 0.72,
            8.5, 0.0,
          ],
          'fill-extrusion-vertical-gradient': true,
        },
      });
    }

    // Pulsujące światła na szczytach klastrów miast (z filtrem LOD wg populacji)
    if (!this.map.getLayer(CITIES_BEACONS_GLOW_LAYER_ID)) {
      this.map.addLayer({
        id: CITIES_BEACONS_GLOW_LAYER_ID,
        type: 'circle',
        source: CITIES_BEACONS_SOURCE_ID,
        minzoom: 1.6,
        maxzoom: 11.5,
        paint: {
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.8, ['+', 2.2, ['*', ['get', 'popFactor'], 3.8]],
            6, ['+', 4.8, ['*', ['get', 'popFactor'], 8.5]],
          ],
          'circle-color': '#ffb829',
          'circle-blur': 0.35,
          'circle-opacity': [
            'step',
            ['zoom'],
            ['case', ['>=', ['get', 'population'], 10000000], 0.85, 0.0],
            3.8,
            ['case', ['>=', ['get', 'population'], 4500000], 0.88, 0.0],
            5.8,
            0.9,
          ],
          'circle-stroke-width': 1.35,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-opacity': [
            'step',
            ['zoom'],
            ['case', ['>=', ['get', 'population'], 10000000], 0.88, 0.0],
            3.8,
            ['case', ['>=', ['get', 'population'], 4500000], 0.9, 0.0],
            5.8,
            0.92,
          ],
          'circle-emissive-strength': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.8, 0.45,
            6.0, 0.85,
          ],
        },
      });
    }

    // Etykiety głównych metropolii 3D z populacją (klastrowanie wg rangi i kolizji)
    if (!this.map.getLayer(CITIES_LABELS_LAYER_ID)) {
      this.map.addLayer({
        id: CITIES_LABELS_LAYER_ID,
        type: 'symbol',
        source: CITIES_BEACONS_SOURCE_ID,
        minzoom: 2.5,
        maxzoom: 10.5,
        layout: {
          'symbol-sort-key': ['-', 0, ['coalesce', ['get', 'population'], 0]],
          'text-allow-overlap': false,
          'text-padding': 6,
          'text-field': [
            'format',
            ['get', 'name'],
            { 'font-scale': 1.0 },
            ' · ',
            { 'font-scale': 0.85 },
            ['get', 'populationLabel'],
            { 'font-scale': 0.82 },
          ],
          'text-size': [
            'interpolate',
            ['linear'],
            ['zoom'],
            2.5, 10,
            6, 12.2,
          ],
          'text-offset': [0, -1.1],
          'text-anchor': 'bottom',
        },
        paint: {
          'text-color': '#ffffff',
          'text-opacity': [
            'step',
            ['zoom'],
            ['case', ['>=', ['get', 'population'], 10000000], 0.94, 0.0],
            3.8,
            ['case', ['>=', ['get', 'population'], 4500000], 0.96, 0.0],
            5.8,
            0.98,
          ],
          'text-halo-color': '#000d10',
          'text-halo-width': 1.8,
        },
      });
    }

    this.startBeaconPulse();
    this.triggerGrowthAnimation(null);
  }

  public triggerGrowthAnimation(continentId: ContinentId | null): void {
    this.activeContinent = continentId;

    const { buildings, beacons } = buildProceduralCitiesGeoJSON(continentId);
    const bSource = this.map.getSource(CITIES_BUILDINGS_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;
    const pSource = this.map.getSource(CITIES_BEACONS_SOURCE_ID) as mapboxgl.GeoJSONSource | undefined;

    if (bSource) bSource.setData(buildings);
    if (pSource) pSource.setData(beacons);

    gsap.killTweensOf(this.growthState);
    this.growthState.progress = 0.01;

    gsap.to(this.growthState, {
      progress: 1.0,
      duration: 1.2,
      ease: 'power3.out',
      onUpdate: () => {
        if (this.isDestroyed) return;
        try {
          if (!this.map.getStyle() || !this.map.getLayer(CITIES_EXTRUSION_LAYER_ID)) return;
          const p = Number(this.growthState.progress.toFixed(3));
          this.map.setPaintProperty(CITIES_EXTRUSION_LAYER_ID, 'fill-extrusion-height', [
            '*',
            ['get', 'targetHeight'],
            p,
          ]);
        } catch {
          // Zabezpieczenie przed wyścigiem przy niszczeniu stylu mapy
        }
      },
    });
  }

  private startBeaconPulse(): void {
    // Statyczna poświata GPU bez narzutu setPaintProperty co klatkę
  }

  public setVisible(visible: boolean): void {
    this.isVisible = visible;
    const visibility = visible ? 'visible' : 'none';
    [CITIES_EXTRUSION_LAYER_ID, CITIES_BEACONS_GLOW_LAYER_ID, CITIES_LABELS_LAYER_ID].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', visibility);
      }
    });
  }

  public destroy(): void {
    this.isDestroyed = true;
    gsap.killTweensOf(this.growthState);
    if (this.beaconPulseFrame !== null) {
      cancelAnimationFrame(this.beaconPulseFrame);
      this.beaconPulseFrame = null;
    }
    try {
      if (!this.map.getStyle()) return;
      [CITIES_LABELS_LAYER_ID, CITIES_BEACONS_GLOW_LAYER_ID, CITIES_EXTRUSION_LAYER_ID].forEach((id) => {
        if (this.map.getLayer(id)) {
          this.map.removeLayer(id);
        }
      });
      [CITIES_BEACONS_SOURCE_ID, CITIES_BUILDINGS_SOURCE_ID].forEach((id) => {
        if (this.map.getSource(id)) {
          this.map.removeSource(id);
        }
      });
    } catch {
      // Mapa mogła zostać usunięta
    }
  }
}
