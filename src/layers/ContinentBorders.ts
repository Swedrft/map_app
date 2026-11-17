import mapboxgl from 'mapbox-gl';
import {
  CONTINENTS_DATA,
  ContinentId,
  ContinentInfo,
  SubRegionInfo,
} from '../config/continentsData';
import { registerLandMaskFromCountriesGeoJSON } from '../services/weatherOceanService';

const WORLD_REGIONS_SOURCE_ID = 'terravision-world-regions-source';
const US_STATES_SOURCE_ID = 'terravision-us-states-source';

const REGION_CLICK_FILL_LAYER = 'terravision-region-click-fill';
const CONTINENT_OUTLINE_AMBIENT_LAYER = 'terravision-continent-outline-ambient';
const CONTINENT_HOVER_COASTLINE_LAYER = 'terravision-continent-hover-coastline';
const CONTINENT_SELECTED_GLOW_LAYER = 'terravision-continent-selected-glow';
const CONTINENT_SELECTED_COASTLINE_LAYER = 'terravision-continent-selected-coastline';

const SUBREGION_SELECTED_FILL_LAYER = 'terravision-subregion-selected-fill';
const SUBREGION_SELECTED_LINE_LAYER = 'terravision-subregion-selected-line';

const US_STATES_FILL_LAYER = 'terravision-us-states-fill';
const US_STATES_LINE_LAYER = 'terravision-us-states-line';
const US_STATES_HOVER_LINE_LAYER = 'terravision-us-states-hover-line';

const ADMIN_COUNTRY_LINE_LAYER = 'terravision-admin0-line';
const ADMIN_STATE_LINE_LAYER = 'terravision-admin1-state-line';

/**
 * Słownik tłumaczeń angielskich nazw państw/wysp z Natural Earth na polskie tytuły Wikipedii
 */
const COUNTRY_PL_TRANSLATIONS: Record<string, { plName: string; wikiTitle: string; flag: string; wildlife?: string }> = {
  Poland: { plName: 'Polska', wikiTitle: 'Polska', flag: '🇵🇱', wildlife: 'Żubr europejski, Bielik, Ryś, Bocian biały' },
  Germany: { plName: 'Niemcy', wikiTitle: 'Niemcy', flag: '🇩🇪', wildlife: 'Jeleń szlachetny, Bielik, Żbik europejski' },
  France: { plName: 'Francja', wikiTitle: 'Francja', flag: '🇫🇷', wildlife: 'Koziorożec alpejski, Flaming różowy (Camargue), Świstak' },
  'United Kingdom': { plName: 'Wielka Brytania', wikiTitle: 'Wielka_Brytania', flag: '🇬🇧', wildlife: 'Maskonur atlantycki, Jeleń szkocki, Foka szara' },
  Italy: { plName: 'Włochy', wikiTitle: 'Włochy', flag: '🇮🇹', wildlife: 'Wilk apeniński, Kozica alpejska, Niedźwiedź brunatny' },
  Spain: { plName: 'Hiszpania', wikiTitle: 'Hiszpania', flag: '🇪🇸', wildlife: 'Ryś iberyjski, Orzeł cesarski, Koziorożec pirenejski' },
  Portugal: { plName: 'Portugalia', wikiTitle: 'Portugalia', flag: '🇵🇹', wildlife: 'Ryś iberyjski, Delfin butlonosy' },
  Norway: { plName: 'Norwegia', wikiTitle: 'Norwegia', flag: '🇳🇴', wildlife: 'Łoś, Renifer, Wół piżmowy, Orka' },
  Sweden: { plName: 'Szwecja', wikiTitle: 'Szwecja', flag: '🇸🇪', wildlife: 'Łoś euroazjatycki, Rosomak, Ryś' },
  Finland: { plName: 'Finlandia', wikiTitle: 'Finlandia', flag: '🇫🇮', wildlife: 'Niedźwiedź brunatny, Nerpa sajmańska, Renifer' },
  Iceland: { plName: 'Islandia', wikiTitle: 'Islandia', flag: '🇮🇸', wildlife: 'Maskonur atlantycki, Lis polarny, Humbak' },
  Greenland: { plName: 'Grenlandia', wikiTitle: 'Grenlandia', flag: '🇬🇱', wildlife: 'Niedźwiedź polarny, Narwal, Wół piżmowy, Białucha' },
  Antarctica: { plName: 'Antarktyda', wikiTitle: 'Antarktyda', flag: '🇦🇶', wildlife: 'Pingwin cesarski, Lampart morski, Płetwal błękitny, Albatros' },
  'United States of America': { plName: 'Stany Zjednoczone (USA)', wikiTitle: 'Stany_Zjednoczone', flag: '🇺🇸', wildlife: 'Bizon amerykański, Bielik amerykański, Niedźwiedź grizzly' },
  Canada: { plName: 'Kanada', wikiTitle: 'Kanada', flag: '🇨🇦', wildlife: 'Bóbr kanadyjski, Niedźwiedź polarny, Łoś, Karibu' },
  Mexico: { plName: 'Meksyk', wikiTitle: 'Meksyk', flag: '🇲🇽', wildlife: 'Jaguar, Aksolotl meksykański, Kwezal, Motyl monarcha' },
  Cuba: { plName: 'Kuba', wikiTitle: 'Kuba', flag: '🇨🇺', wildlife: 'Koliber hawański (najmniejszy ptak świata), Krokodyl kubański' },
  Brazil: { plName: 'Brazylia', wikiTitle: 'Brazylia', flag: '🇧🇷', wildlife: 'Jaguar, Ara hiacyntowa, Tukany, Delfin amazoński' },
  Argentina: { plName: 'Argentyna', wikiTitle: 'Argentyna', flag: '🇦🇷', wildlife: 'Kondor wielki, Puma, Gwanako, Pingwin magellański' },
  Peru: { plName: 'Peru', wikiTitle: 'Peru', flag: '🇵🇪', wildlife: 'Wikunia andyjska, Kondor wielki, Niedźwiedź andyjski' },
  Chile: { plName: 'Chile', wikiTitle: 'Chile', flag: '🇨🇱', wildlife: 'Puma andyjska, Flaming andyjski, Huemul' },
  Colombia: { plName: 'Kolumbia', wikiTitle: 'Kolumbia', flag: '🇨🇴', wildlife: 'Największa liczba gatunków ptaków na Ziemi (ponad 1 900)' },
  Egypt: { plName: 'Egipt', wikiTitle: 'Egipt', flag: '🇪🇬', wildlife: 'Krokodyl nilowy, Fenek pustynny, Gazela dorkas' },
  'United Republic of Tanzania': { plName: 'Tanzania', wikiTitle: 'Tanzania', flag: '🇹🇿', wildlife: 'Wielka Piątka (Lew, Słoń, Lampart, Bawół, Nosorożec), Żyrafa' },
  Kenya: { plName: 'Kenia', wikiTitle: 'Kenia', flag: '🇰🇪', wildlife: 'Gepard, Lew afrykański, Słoń, Flaming mały' },
  Madagascar: { plName: 'Madagaskar', wikiTitle: 'Madagaskar', flag: '🇲🇬', wildlife: 'Lemur katta, Indris, Fossa, Kameleon olbrzymi' },
  'South Africa': { plName: 'Republika Południowej Afryki', wikiTitle: 'Południowa_Afryka', flag: '🇿🇦', wildlife: 'Wielka Piątka, Żarłacz biały, Pingwin przylądkowy' },
  Morocco: { plName: 'Maroko', wikiTitle: 'Maroko', flag: '🇲🇦', wildlife: 'Makak berberyjski, Fenek pustynny' },
  China: { plName: 'Chiny', wikiTitle: 'Chiny', flag: '🇨🇳', wildlife: 'Panda wielka, Irbis śnieżny, Małpa złota, Aligator chiński' },
  Japan: { plName: 'Japonia', wikiTitle: 'Japonia', flag: '🇯🇵', wildlife: 'Makak japoński, Żuraw mandżurski, Salamandra olbrzymia' },
  India: { plName: 'Indie', wikiTitle: 'Indie', flag: '🇮🇳', wildlife: 'Tygrys bengalski, Słoń indyjski, Nosorożec pancerny, Paw indyjski' },
  Indonesia: { plName: 'Indonezja', wikiTitle: 'Indonezja', flag: '🇮🇩', wildlife: 'Orangutan, Waran z Komodo, Tygrys sumatrzański' },
  Australia: { plName: 'Australia', wikiTitle: 'Australia', flag: '🇦🇺', wildlife: 'Kangur rudy, Koala, Dziobak, Kolczatka, Kazuar' },
  'New Zealand': { plName: 'Nowa Zelandia', wikiTitle: 'Nowa_Zelandia', flag: '🇳🇿', wildlife: 'Ptak Kiwi, Kakapo, Kea, Hatteria (Tuatara)' },
  Ukraine: { plName: 'Ukraina', wikiTitle: 'Ukraina', flag: '🇺🇦', wildlife: 'Żubr, Bielik, Suseł perełkowany' },
  Greece: { plName: 'Grecja', wikiTitle: 'Grecja', flag: '🇬🇷', wildlife: 'Żółw karetta, Mniszka śródziemnomorska' },
  Switzerland: { plName: 'Szwajcaria', wikiTitle: 'Szwajcaria', flag: '🇨🇭', wildlife: 'Koziorożec alpejski, Świstak, Orzeł przedni' },
  Turkey: { plName: 'Turcja', wikiTitle: 'Turcja', flag: '🇹🇷', wildlife: 'Żółw morski Caretta, Flaming, Ibis grzywiasty' },
};

/**
 * Przypisuje dowolne państwo/wyspę z Natural Earth do odpowiedniego kontynentu lub regionu polarnego
 */
function classifyFeatureContinent(
  isoA3: string,
  englishName: string,
  centroidLng: number,
  centroidLat: number
): ContinentId {
  const upperIso = isoA3.toUpperCase();
  const lowerName = englishName.toLowerCase();

  if (upperIso === 'ATA' || lowerName.includes('antarctica') || centroidLat < -60) {
    return 'antarctica';
  }
  if (
    upperIso === 'GRL' ||
    upperIso === 'SJM' ||
    lowerName.includes('greenland') ||
    lowerName.includes('svalbard') ||
    centroidLat > 71
  ) {
    return 'arctic';
  }

  for (const c of CONTINENTS_DATA) {
    if (c.countryIsoCodes?.includes(upperIso)) {
      return c.id;
    }
  }

  // Klasyfikacja geograficzna po współrzędnych dla pozostałych wysp i państw świata
  if (centroidLng < -30) {
    return centroidLat >= 7.0 ? 'north-america' : 'south-america';
  }
  if (centroidLat > 35 && centroidLng >= -30 && centroidLng <= 42) {
    return 'europe';
  }
  if (centroidLat <= 37 && centroidLng >= -25 && centroidLng <= 53) {
    return 'africa';
  }
  if (centroidLat < -10 && centroidLng > 110) {
    return 'oceania';
  }
  return 'asia';
}

function computeGeometryCentroid(geom: GeoJSON.Geometry): [number, number] {
  let ring: number[][] = [];
  if (geom.type === 'Polygon') {
    ring = geom.coordinates[0] || [];
  } else if (geom.type === 'MultiPolygon') {
    // Wybierz najdłuższy pierścień (główny ląd)
    let maxLen = 0;
    for (const poly of geom.coordinates) {
      if (poly[0] && poly[0].length > maxLen) {
        maxLen = poly[0].length;
        ring = poly[0];
      }
    }
  }
  if (ring.length === 0) return [0, 0];
  let sumLng = 0;
  let sumLat = 0;
  for (const pt of ring) {
    sumLng += pt[0];
    sumLat += pt[1];
  }
  return [sumLng / ring.length, sumLat / ring.length];
}

export class ContinentBordersManager {
  private map: mapboxgl.Map;
  private selectedContinentId: ContinentId | null = null;
  private hoveredContinentId: string | null = null;
  private hoveredSubRegionId: string | null = null;
  private hoveredUsStateName: string | null = null;
  private onContinentSelect: (continent: ContinentInfo) => void;
  private onSubRegionSelect?: (subRegion: SubRegionInfo, parentContinent: ContinentInfo) => void;
  private onSubRegionHover?: (subRegion: SubRegionInfo | null) => void;
  private isVisible = true;
  private interactionEnabled = true;
  private isDestroyed = false;
  private fetchAbortController: AbortController | null = null;
  private onRegionMouseMoveHandler: ((e: mapboxgl.MapLayerMouseEvent) => void) | null = null;
  private onRegionMouseLeaveHandler: (() => void) | null = null;
  private onStatesMouseMoveHandler: ((e: mapboxgl.MapLayerMouseEvent) => void) | null = null;
  private onStatesMouseLeaveHandler: (() => void) | null = null;
  private onRegionClickHandler: ((e: mapboxgl.MapLayerMouseEvent) => void) | null = null;

  constructor(
    map: mapboxgl.Map,
    onContinentSelect: (continent: ContinentInfo) => void,
    onSubRegionHover?: (subRegion: SubRegionInfo | null) => void,
    onSubRegionSelect?: (subRegion: SubRegionInfo, parentContinent: ContinentInfo) => void
  ) {
    this.map = map;
    this.onContinentSelect = onContinentSelect;
    this.onSubRegionHover = onSubRegionHover;
    this.onSubRegionSelect = onSubRegionSelect;
  }

  public init(): void {
    if (!this.map.getSource(WORLD_REGIONS_SOURCE_ID)) {
      this.map.addSource(WORLD_REGIONS_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    if (!this.map.getSource(US_STATES_SOURCE_ID)) {
      this.map.addSource(US_STATES_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    // 1. Niewidoczna warstwa klikalna obejmująca wszystkie państwa, wyspy, Arktykę i Antarktydę
    if (!this.map.getLayer(REGION_CLICK_FILL_LAYER)) {
      this.map.addLayer({
        id: REGION_CLICK_FILL_LAYER,
        type: 'fill',
        source: WORLD_REGIONS_SOURCE_ID,
        maxzoom: 10.0,
        paint: {
          'fill-color': '#ffb829',
          'fill-opacity': 0.01,
        },
      });
    }

    // 1B. Subtelny obrys linii brzegowej całych kontynentów w stylu Apple Maps (bez wewnętrznych granic państw na zoom < 5)
    if (!this.map.getLayer(CONTINENT_OUTLINE_AMBIENT_LAYER)) {
      this.map.addLayer({
        id: CONTINENT_OUTLINE_AMBIENT_LAYER,
        type: 'line',
        source: 'composite',
        'source-layer': 'water',
        minzoom: 1.2,
        maxzoom: 10.5,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#E2E8F0',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.2, 0.85,
            5.0, 1.0,
            10.0, 0.65,
          ],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            1.2, 0.18,
            5.0, 0.15,
            9.5, 0.06,
          ],
          'line-emissive-strength': 0.2,
        },
      });
    }

    // 2. Cienki, ciągły (nieprzerywany) obrys rzeczywistego wybrzeża kontynentu na hoverze
    if (!this.map.getLayer(CONTINENT_HOVER_COASTLINE_LAYER)) {
      this.map.addLayer({
        id: CONTINENT_HOVER_COASTLINE_LAYER,
        type: 'line',
        source: WORLD_REGIONS_SOURCE_ID,
        filter: ['==', ['get', 'continentId'], ''],
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#ffb829',
          'line-width': 1.1,
          'line-opacity': 0.85,
          'line-emissive-strength': 1.0,
        },
      });
    }

    // 3. Smukła poświata wybrzeża wybranego kontynentu (przylegająca dokładnie do linii brzegowej, bez sztucznych wielokątów!)
    if (!this.map.getLayer(CONTINENT_SELECTED_GLOW_LAYER)) {
      this.map.addLayer({
        id: CONTINENT_SELECTED_GLOW_LAYER,
        type: 'line',
        source: WORLD_REGIONS_SOURCE_ID,
        filter: ['==', ['get', 'continentId'], ''],
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#ffb829',
          'line-width': 4.5,
          'line-blur': 3.5,
          'line-opacity': 0.65,
          'line-emissive-strength': 1.0,
        },
      });
    }

    // 4. Precyzyjny, smukły obrys wybrzeża i granic wybranego kontynentu
    if (!this.map.getLayer(CONTINENT_SELECTED_COASTLINE_LAYER)) {
      this.map.addLayer({
        id: CONTINENT_SELECTED_COASTLINE_LAYER,
        type: 'line',
        source: WORLD_REGIONS_SOURCE_ID,
        filter: ['==', ['get', 'continentId'], ''],
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#FFD700',
          'line-width': 1.45,
          'line-opacity': 0.96,
          'line-emissive-strength': 1.0,
        },
      });
    }

    // 5. Podświetlenie klikniętego lub najechanego państwa / wyspy / regionu polarnego
    if (!this.map.getLayer(SUBREGION_SELECTED_FILL_LAYER)) {
      this.map.addLayer({
        id: SUBREGION_SELECTED_FILL_LAYER,
        type: 'fill',
        source: WORLD_REGIONS_SOURCE_ID,
        filter: ['==', ['get', 'id'], ''],
        paint: {
          'fill-color': '#ffb829',
          'fill-opacity': 0.16,
        },
      });
    }

    if (!this.map.getLayer(SUBREGION_SELECTED_LINE_LAYER)) {
      this.map.addLayer({
        id: SUBREGION_SELECTED_LINE_LAYER,
        type: 'line',
        source: WORLD_REGIONS_SOURCE_ID,
        filter: ['==', ['get', 'id'], ''],
        paint: {
          'line-color': '#ffffff',
          'line-width': 2.2,
          'line-opacity': 0.98,
          'line-emissive-strength': 1.0,
        },
      });
    }

    // 6. Interaktywne stany USA (widoczne i klikalne po wybraniu Ameryki Północnej)
    if (!this.map.getLayer(US_STATES_FILL_LAYER)) {
      this.map.addLayer({
        id: US_STATES_FILL_LAYER,
        type: 'fill',
        source: US_STATES_SOURCE_ID,
        minzoom: 2.5,
        maxzoom: 10.0,
        paint: {
          'fill-color': '#ffb829',
          'fill-opacity': 0.01,
        },
      });
    }

    if (!this.map.getLayer(US_STATES_LINE_LAYER)) {
      this.map.addLayer({
        id: US_STATES_LINE_LAYER,
        type: 'line',
        source: US_STATES_SOURCE_ID,
        minzoom: 5.0,
        maxzoom: 10.5,
        paint: {
          'line-color': '#E2E8F0',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            5.0, 0.7,
            10.0, 1.0,
          ],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            5.0, 0.0,
            6.8, 0.14,
            10.5, 0.19,
          ],
          'line-emissive-strength': 0.2,
        },
      });
    }

    if (!this.map.getLayer(US_STATES_HOVER_LINE_LAYER)) {
      this.map.addLayer({
        id: US_STATES_HOVER_LINE_LAYER,
        type: 'line',
        source: US_STATES_SOURCE_ID,
        filter: ['==', ['get', 'name'], ''],
        paint: {
          'line-color': '#ffffff',
          'line-width': 2.2,
          'line-opacity': 0.96,
          'line-emissive-strength': 1.0,
        },
      });
    }

    // 7. Subtelne platynowo-białe granice administracyjne (1px przy niskim zoomie, opacity 0.15–0.20)
    if (!this.map.getLayer(ADMIN_COUNTRY_LINE_LAYER)) {
      this.map.addLayer({
        id: ADMIN_COUNTRY_LINE_LAYER,
        type: 'line',
        source: 'composite',
        'source-layer': 'admin',
        minzoom: 3.5,
        filter: ['all', ['==', ['get', 'admin_level'], 0], ['==', ['get', 'maritime'], 'false']],
        paint: {
          'line-color': '#F1F5F9',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5, 0.75,
            6.0, 1.0,
            12.0, 1.15,
          ],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            3.5, 0.0,
            5.0, 0.12,
            8.0, 0.16,
            12.0, 0.20,
          ],
          'line-emissive-strength': 0.2,
        },
      });
    }

    if (!this.map.getLayer(ADMIN_STATE_LINE_LAYER)) {
      this.map.addLayer({
        id: ADMIN_STATE_LINE_LAYER,
        type: 'line',
        source: 'composite',
        'source-layer': 'admin',
        minzoom: 6.5,
        filter: ['all', ['==', ['get', 'admin_level'], 1], ['==', ['get', 'maritime'], 'false']],
        paint: {
          'line-color': '#CBD5E1',
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            6.5, 0.55,
            12.0, 0.9,
          ],
          'line-opacity': [
            'interpolate',
            ['linear'],
            ['zoom'],
            6.5, 0.0,
            8.5, 0.12,
            12.0, 0.17,
          ],
          'line-emissive-strength': 0.15,
        },
      });
    }

    this.applyBaseStyleBoundaryAndLabelLod();

    this.bindInteractions();
    this.loadRealCoastlinePolygons();
  }

  private async loadRealCoastlinePolygons(): Promise<void> {
    this.fetchAbortController?.abort();
    const abortCtrl = new AbortController();
    this.fetchAbortController = abortCtrl;

    try {
      const [countriesRes, statesRes] = await Promise.allSettled([
        fetch('https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson', {
          signal: abortCtrl.signal,
        }),
        fetch('https://raw.githubusercontent.com/PublicaMundi/MappingAPI/master/data/geojson/us-states.json', {
          signal: abortCtrl.signal,
        }),
      ]);

      if (this.isDestroyed || abortCtrl.signal.aborted || !this.map.getStyle()) return;

      if (countriesRes.status === 'fulfilled' && countriesRes.value.ok) {
        const rawCountries: GeoJSON.FeatureCollection = await countriesRes.value.json();
        const enrichedFeatures: GeoJSON.Feature[] = [];

        rawCountries.features.forEach((feat, idx) => {
          if (!feat.geometry) return;
          const isoA3 = String(
            feat.properties?.ISO_A3 ||
            feat.properties?.['ISO3166-1-Alpha-3'] ||
            `REG-${idx}`
          );
          const engName = String(
            feat.properties?.ADMIN || feat.properties?.name || isoA3
          );
          const [cLng, cLat] = computeGeometryCentroid(feat.geometry);
          const continentId = classifyFeatureContinent(isoA3, engName, cLng, cLat);

          const tr = COUNTRY_PL_TRANSLATIONS[engName];
          const continent = CONTINENTS_DATA.find((c) => c.id === continentId);
          const matchedSub = continent?.subRegions.find(
            (s) =>
              s.code === isoA3 ||
              s.englishName.toLowerCase() === engName.toLowerCase()
          );

          const plName = matchedSub?.name || tr?.plName || engName;
          const wikiTitle =
            matchedSub?.wikipediaTitle ||
            tr?.wikiTitle ||
            plName.replace(/\s+/g, '_');

          enrichedFeatures.push({
            type: 'Feature',
            id: `country-${idx}`,
            properties: {
              id: matchedSub?.id || `country-${isoA3}-${idx}`,
              name: plName,
              englishName: engName,
              code: isoA3,
              continentId,
              category:
                matchedSub?.category ||
                (continentId === 'arctic' || continentId === 'antarctica'
                  ? 'Region Polarny'
                  : 'Państwo'),
              capital: matchedSub?.capital || 'Kliknij po szczegóły Wikipedia',
              population: matchedSub?.population || 'Dane w karcie regionu',
              areaKm2: matchedSub?.areaKm2 || 'Obszar terytorialny',
              flag: matchedSub?.flag || tr?.flag || continent?.emoji || '🌍',
              wikipediaTitle: wikiTitle,
              wildlife:
                matchedSub?.wildlife ||
                tr?.wildlife ||
                continent?.iconicWildlife.map((w) => w.name).join(', ') ||
                '',
              centerLng: cLng,
              centerLat: cLat,
            },
            geometry: feat.geometry,
          });
        });

        const worldSource = this.map.getSource(WORLD_REGIONS_SOURCE_ID) as
          | mapboxgl.GeoJSONSource
          | undefined;
        if (worldSource) {
          worldSource.setData({
            type: 'FeatureCollection',
            features: enrichedFeatures,
          });
        }

        // Zasil maskę ląd/ocean w serwisie Weather & Ocean rzeczywistymi konturami Natural Earth
        registerLandMaskFromCountriesGeoJSON(enrichedFeatures);
      }

      if (statesRes.status === 'fulfilled' && statesRes.value.ok) {
        const rawStates: GeoJSON.FeatureCollection = await statesRes.value.json();
        const northAmerica = CONTINENTS_DATA.find((c) => c.id === 'north-america');

        const stateFeatures: GeoJSON.Feature[] = rawStates.features.map((feat, idx) => {
          const engStateName = String(feat.properties?.name || `State-${idx}`);
          const [cLng, cLat] = feat.geometry
            ? computeGeometryCentroid(feat.geometry)
            : [-98, 39];
          const matchedSub = northAmerica?.subRegions.find(
            (s) => s.englishName.toLowerCase() === engStateName.toLowerCase()
          );

          return {
            type: 'Feature',
            id: `us-state-${idx}`,
            properties: {
              id: matchedSub?.id || `us-${engStateName.toLowerCase().replace(/\s+/g, '-')}`,
              name: matchedSub?.name || `${engStateName} (Stan USA)`,
              englishName: engStateName,
              code: matchedSub?.code || 'US',
              continentId: 'north-america',
              category: 'Stan USA',
              capital: matchedSub?.capital || 'Stan USA',
              population: matchedSub?.population || 'US Census',
              areaKm2: matchedSub?.areaKm2 || 'USA',
              flag: '🇺🇸',
              wikipediaTitle: matchedSub?.wikipediaTitle || engStateName.replace(/\s+/g, '_'),
              centerLng: cLng,
              centerLat: cLat,
            },
            geometry: feat.geometry,
          };
        });

        const statesSource = this.map.getSource(US_STATES_SOURCE_ID) as
          | mapboxgl.GeoJSONSource
          | undefined;
        if (statesSource) {
          statesSource.setData({
            type: 'FeatureCollection',
            features: stateFeatures,
          });
        }
      }
    } catch (e) {
      console.warn('Coastline GeoJSON load warning:', e);
    }
  }

  private bindInteractions(): void {
    // 1. Hover na dowolne państwo, wyspę, Arktykę lub Antarktydę -> podświetla dokładną linię brzegową całego kontynentu + pojedynczy kraj
    this.onRegionMouseMoveHandler = (e) => {
      if (!this.isVisible || !this.interactionEnabled || this.map.getZoom() > 10.0) return;
      const feat = e.features?.[0];
      if (!feat?.properties) return;

      const cid = String(feat.properties.continentId || '');
      const regId = String(feat.properties.id || '');

      this.map.getCanvas().style.cursor = 'pointer';

      if (cid !== this.hoveredContinentId) {
        this.hoveredContinentId = cid;
        if (this.map.getLayer(CONTINENT_HOVER_COASTLINE_LAYER)) {
          this.map.setFilter(CONTINENT_HOVER_COASTLINE_LAYER, [
            '==',
            ['get', 'continentId'],
            cid,
          ]);
        }
      }

      if (regId !== this.hoveredSubRegionId) {
        this.hoveredSubRegionId = regId;
        if (this.map.getLayer(SUBREGION_SELECTED_FILL_LAYER)) {
          this.map.setFilter(SUBREGION_SELECTED_FILL_LAYER, ['==', ['get', 'id'], regId]);
        }
        if (this.map.getLayer(SUBREGION_SELECTED_LINE_LAYER)) {
          this.map.setFilter(SUBREGION_SELECTED_LINE_LAYER, ['==', ['get', 'id'], regId]);
        }

        if (this.onSubRegionHover) {
          this.onSubRegionHover({
            id: regId,
            name: String(feat.properties.name || ''),
            englishName: String(feat.properties.englishName || ''),
            code: String(feat.properties.code || ''),
            category: (feat.properties.category as SubRegionInfo['category']) || 'Państwo',
            capital: String(feat.properties.capital || '—'),
            population: String(feat.properties.population || '—'),
            areaKm2: String(feat.properties.areaKm2 || '—'),
            center: [
              Number(feat.properties.centerLng || e.lngLat.lng),
              Number(feat.properties.centerLat || e.lngLat.lat),
            ],
            zoom: 5.5,
            flag: String(feat.properties.flag || '🌍'),
            wikipediaTitle: String(feat.properties.wikipediaTitle || ''),
            wildlife: String(feat.properties.wildlife || ''),
          });
        }
      }
    };
    this.map.on('mousemove', REGION_CLICK_FILL_LAYER, this.onRegionMouseMoveHandler);

    this.onRegionMouseLeaveHandler = () => {
      this.hoveredContinentId = null;
      this.hoveredSubRegionId = null;
      this.map.getCanvas().style.cursor = '';
      if (this.map.getLayer(CONTINENT_HOVER_COASTLINE_LAYER)) {
        this.map.setFilter(CONTINENT_HOVER_COASTLINE_LAYER, [
          '==',
          ['get', 'continentId'],
          '',
        ]);
      }
      if (this.onSubRegionHover) {
        this.onSubRegionHover(null);
      }
    };
    this.map.on('mouseleave', REGION_CLICK_FILL_LAYER, this.onRegionMouseLeaveHandler);

    // 2. Hover na stan USA (gdy przybliżono Amerykę Północną)
    this.onStatesMouseMoveHandler = (e) => {
      if (!this.isVisible || !this.interactionEnabled || this.map.getZoom() < 3.0 || this.map.getZoom() > 10.0) return;
      const feat = e.features?.[0];
      if (!feat?.properties) return;
      const stateName = String(feat.properties.name || '');
      if (stateName === this.hoveredUsStateName) return;
      this.hoveredUsStateName = stateName;

      if (this.map.getLayer(US_STATES_HOVER_LINE_LAYER)) {
        this.map.setFilter(US_STATES_HOVER_LINE_LAYER, ['==', ['get', 'name'], stateName]);
      }

      if (this.onSubRegionHover) {
        this.onSubRegionHover({
          id: String(feat.properties.id || stateName),
          name: stateName,
          englishName: String(feat.properties.englishName || stateName),
          code: String(feat.properties.code || 'US'),
          category: 'Stan USA',
          capital: String(feat.properties.capital || 'Stan USA'),
          population: String(feat.properties.population || 'US Census'),
          areaKm2: String(feat.properties.areaKm2 || 'USA'),
          center: [e.lngLat.lng, e.lngLat.lat],
          zoom: 6.2,
          flag: '🇺🇸',
          wikipediaTitle: String(feat.properties.wikipediaTitle || stateName),
        });
      }
    };
    this.map.on('mousemove', US_STATES_FILL_LAYER, this.onStatesMouseMoveHandler);

    this.onStatesMouseLeaveHandler = () => {
      this.hoveredUsStateName = null;
      if (this.map.getLayer(US_STATES_HOVER_LINE_LAYER)) {
        this.map.setFilter(US_STATES_HOVER_LINE_LAYER, ['==', ['get', 'name'], '']);
      }
    };
    this.map.on('mouseleave', US_STATES_FILL_LAYER, this.onStatesMouseLeaveHandler);

    // 3. Kliknięcie w dowolny kontynent, państwo, wyspę, stan USA, Arktykę lub Antarktydę
    this.onRegionClickHandler = (e) => {
      if (!this.isVisible || !this.interactionEnabled || this.map.getZoom() > 9.5) return;

      // Sprawdź czy kliknięto w stan USA na wyższym zoomie
      const stateFeatures = this.map.queryRenderedFeatures(e.point, {
        layers: [US_STATES_FILL_LAYER],
      });

      const feat =
        this.map.getZoom() >= 3.3 && stateFeatures.length > 0
          ? stateFeatures[0]
          : e.features?.[0];

      if (!feat?.properties) return;

      const continentId = (feat.properties.continentId as ContinentId) || 'north-america';
      const continent = CONTINENTS_DATA.find((c) => c.id === continentId);
      if (!continent) return;

      const clickedSubRegion: SubRegionInfo = {
        id: String(feat.properties.id || feat.properties.name),
        name: String(feat.properties.name || continent.name),
        englishName: String(feat.properties.englishName || continent.englishName),
        code: String(feat.properties.code || ''),
        category: (feat.properties.category as SubRegionInfo['category']) || 'Państwo',
        capital: String(feat.properties.capital || '—'),
        population: String(feat.properties.population || '—'),
        areaKm2: String(feat.properties.areaKm2 || '—'),
        center: [
          Number(feat.properties.centerLng || e.lngLat.lng),
          Number(feat.properties.centerLat || e.lngLat.lat),
        ],
        zoom: feat.properties.category === 'Stan USA' ? 6.0 : 5.2,
        flag: String(feat.properties.flag || continent.emoji),
        wikipediaTitle: String(feat.properties.wikipediaTitle || feat.properties.name),
        wildlife: String(feat.properties.wildlife || ''),
      };

      const isAlreadyOnThisContinent = this.selectedContinentId === continent.id;
      this.selectContinent(continent.id, !isAlreadyOnThisContinent);
      this.onContinentSelect(continent);

      if (this.onSubRegionSelect) {
        this.onSubRegionSelect(clickedSubRegion, continent);
      }

      // Jeśli kontynent był już wybrany, przybliż płynnie do konkretnego klikniętego państwa/stanu/wyspy
      if (isAlreadyOnThisContinent) {
        this.map.flyTo({
          center: [e.lngLat.lng, e.lngLat.lat],
          zoom: Math.max(this.map.getZoom(), clickedSubRegion.zoom),
          pitch: 50,
          duration: 1800,
          essential: true,
        });
      }
    };
    this.map.on('click', REGION_CLICK_FILL_LAYER, this.onRegionClickHandler);
  }

  public selectContinent(continentId: ContinentId | null, flyTo = true): void {
    this.selectedContinentId = continentId;

    if (!continentId) {
      try {
        this.map.setProjection('globe');
      } catch {
        // Ignoruj
      }
      [
        CONTINENT_SELECTED_GLOW_LAYER,
        CONTINENT_SELECTED_COASTLINE_LAYER,
      ].forEach((id) => {
        if (this.map.getLayer(id)) {
          this.map.setFilter(id, ['==', ['get', 'continentId'], '']);
        }
      });
      [SUBREGION_SELECTED_FILL_LAYER, SUBREGION_SELECTED_LINE_LAYER].forEach((id) => {
        if (this.map.getLayer(id)) {
          this.map.setFilter(id, ['==', ['get', 'id'], '']);
        }
      });
      return;
    }

    const continent = CONTINENTS_DATA.find((c) => c.id === continentId);
    if (!continent) return;

    // Podświetl rzeczywiste wybrzeża i granice wybranego kontynentu (lub Arktyki / Antarktydy)
    if (this.map.getLayer(CONTINENT_SELECTED_GLOW_LAYER)) {
      this.map.setFilter(CONTINENT_SELECTED_GLOW_LAYER, [
        '==',
        ['get', 'continentId'],
        continentId,
      ]);
    }
    if (this.map.getLayer(CONTINENT_SELECTED_COASTLINE_LAYER)) {
      this.map.setFilter(CONTINENT_SELECTED_COASTLINE_LAYER, [
        '==',
        ['get', 'continentId'],
        continentId,
      ]);
    }

    // Dla Arktyki i Antarktydy zachowaj projekcję sferyczną globu, a dla kontynentów lądowych przełącz w płaszczyznę 3D
    try {
      if (continentId === 'arctic' || continentId === 'antarctica') {
        this.map.setProjection('globe');
      } else {
        this.map.setProjection('mercator');
      }
    } catch {
      // Fallback
    }

    if (flyTo) {
      this.map.flyTo({
        center: continent.center,
        zoom: continent.zoom,
        pitch: continent.pitch,
        bearing: continent.bearing,
        duration: 2300,
        essential: true,
      });
    }
  }

  public setInteractionEnabled(enabled: boolean): void {
    this.interactionEnabled = enabled;
    if (!enabled) {
      this.hoveredContinentId = null;
      this.hoveredSubRegionId = null;
      this.hoveredUsStateName = null;
      this.map.getCanvas().style.cursor = 'crosshair';
      if (this.map.getLayer(CONTINENT_HOVER_COASTLINE_LAYER)) {
        this.map.setFilter(CONTINENT_HOVER_COASTLINE_LAYER, ['==', ['get', 'continentId'], '']);
      }
      if (this.map.getLayer(SUBREGION_SELECTED_FILL_LAYER)) {
        this.map.setFilter(SUBREGION_SELECTED_FILL_LAYER, ['==', ['get', 'id'], '']);
      }
      if (this.map.getLayer(SUBREGION_SELECTED_LINE_LAYER)) {
        this.map.setFilter(SUBREGION_SELECTED_LINE_LAYER, ['==', ['get', 'id'], '']);
      }
      if (this.map.getLayer(US_STATES_HOVER_LINE_LAYER)) {
        this.map.setFilter(US_STATES_HOVER_LINE_LAYER, ['==', ['get', 'name'], '']);
      }
    } else {
      this.map.getCanvas().style.cursor = '';
    }
  }

  /**
   * Przyciemnia wbudowane granice administracyjne i drugorzędne etykiety stylu bazowego (dark-v11) na oddaleniu.
   */
  private applyBaseStyleBoundaryAndLabelLod(): void {
    try {
      const styleLayers = this.map.getStyle()?.layers || [];
      for (const layer of styleLayers) {
        if (layer.id.startsWith('terravision-')) continue;

        if (layer.id.startsWith('admin-') && layer.type === 'line') {
          const isState = layer.id.includes('1') || layer.id.includes('state');
          this.map.setPaintProperty(layer.id, 'line-color', isState ? '#CBD5E1' : '#E2E8F0');
          this.map.setPaintProperty(layer.id, 'line-width', [
            'interpolate',
            ['linear'],
            ['zoom'],
            2.0, 0.8,
            6.0, 1.0,
            12.0, isState ? 0.9 : 1.15,
          ]);
          this.map.setPaintProperty(layer.id, 'line-opacity', [
            'interpolate',
            ['linear'],
            ['zoom'],
            2.0, 0.04,
            5.0, isState ? 0.02 : 0.12,
            8.5, isState ? 0.12 : 0.16,
            12.0, isState ? 0.16 : 0.2,
          ]);
        } else if (layer.type === 'symbol') {
          if (layer.id.includes('airport')) {
            this.map.setLayerZoomRange(layer.id, 6.2, 24);
          } else if (layer.id.includes('poi')) {
            this.map.setLayerZoomRange(layer.id, 12.5, 24);
          } else if (layer.id.includes('settlement-minor') || layer.id.includes('subdivision')) {
            this.map.setLayerZoomRange(layer.id, 7.2, 24);
          }
        }
      }
    } catch {
      // Ignoruj warstwy stylów bazowych niedostępne przy starcie
    }
  }

  public setVisible(visible: boolean): void {
    this.isVisible = visible;
    const visibility = visible ? 'visible' : 'none';
    [
      REGION_CLICK_FILL_LAYER,
      CONTINENT_OUTLINE_AMBIENT_LAYER,
      CONTINENT_HOVER_COASTLINE_LAYER,
      CONTINENT_SELECTED_GLOW_LAYER,
      CONTINENT_SELECTED_COASTLINE_LAYER,
      SUBREGION_SELECTED_FILL_LAYER,
      SUBREGION_SELECTED_LINE_LAYER,
      US_STATES_FILL_LAYER,
      US_STATES_LINE_LAYER,
      US_STATES_HOVER_LINE_LAYER,
      ADMIN_COUNTRY_LINE_LAYER,
      ADMIN_STATE_LINE_LAYER,
    ].forEach((id) => {
      if (this.map.getLayer(id)) {
        this.map.setLayoutProperty(id, 'visibility', visibility);
      }
    });
  }

  public destroy(): void {
    this.isDestroyed = true;
    this.fetchAbortController?.abort();
    this.fetchAbortController = null;

    if (this.onRegionMouseMoveHandler) {
      this.map.off('mousemove', REGION_CLICK_FILL_LAYER, this.onRegionMouseMoveHandler);
      this.onRegionMouseMoveHandler = null;
    }
    if (this.onRegionMouseLeaveHandler) {
      this.map.off('mouseleave', REGION_CLICK_FILL_LAYER, this.onRegionMouseLeaveHandler);
      this.onRegionMouseLeaveHandler = null;
    }
    if (this.onStatesMouseMoveHandler) {
      this.map.off('mousemove', US_STATES_FILL_LAYER, this.onStatesMouseMoveHandler);
      this.onStatesMouseMoveHandler = null;
    }
    if (this.onStatesMouseLeaveHandler) {
      this.map.off('mouseleave', US_STATES_FILL_LAYER, this.onStatesMouseLeaveHandler);
      this.onStatesMouseLeaveHandler = null;
    }
    if (this.onRegionClickHandler) {
      this.map.off('click', REGION_CLICK_FILL_LAYER, this.onRegionClickHandler);
      this.onRegionClickHandler = null;
    }

    try {
      if (!this.map.getStyle()) return;
      [
        ADMIN_STATE_LINE_LAYER,
        ADMIN_COUNTRY_LINE_LAYER,
        US_STATES_HOVER_LINE_LAYER,
        US_STATES_LINE_LAYER,
        US_STATES_FILL_LAYER,
        SUBREGION_SELECTED_LINE_LAYER,
        SUBREGION_SELECTED_FILL_LAYER,
        CONTINENT_SELECTED_COASTLINE_LAYER,
        CONTINENT_SELECTED_GLOW_LAYER,
        CONTINENT_HOVER_COASTLINE_LAYER,
        CONTINENT_OUTLINE_AMBIENT_LAYER,
        REGION_CLICK_FILL_LAYER,
      ].forEach((id) => {
        if (this.map.getLayer(id)) {
          this.map.removeLayer(id);
        }
      });
      [US_STATES_SOURCE_ID, WORLD_REGIONS_SOURCE_ID].forEach((id) => {
        if (this.map.getSource(id)) {
          this.map.removeSource(id);
        }
      });
    } catch {
      // Mapa mogła zostać usunięta
    }
  }
}
