import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import {
  CameraPreset,
  DEFAULT_LAYERS_STATE,
  LayerVisibilityState,
  MAPBOX_ACCESS_TOKEN,
  MAPBOX_STYLE_URL,
  StudioMode,
} from './config/constants';
import {
  CONTINENTS_DATA,
  ContinentId,
  ContinentInfo,
  SubRegionInfo,
} from './config/continentsData';
import { LANDMARKS_DATA, LandmarkData } from './config/landmarksData';
import {
  ALL_NATURE_GEOGRAPHY_DATA,
  NatureGeographyItem,
} from './config/natureGeographyData';
import { DayNightTerminatorManager } from './layers/DayNightTerminator';
import { GoldenRoadsLayerManager } from './layers/GoldenRoadsLayer';
import { ContinentBordersManager } from './layers/ContinentBorders';
import { ProceduralCities3DManager } from './layers/ProceduralCities3D';
import { StreetTraffic3DLayer, STREET_TRAFFIC_LAYER_ID } from './layers/StreetTraffic3D';
import { LiveFlights3DManager } from './layers/LiveFlights3D';
import { LiveMaritime3DLayer } from './layers/LiveMaritime3D';
import { Landmarks3DLayerManager } from './layers/Landmarks3DLayer';
import { NatureGeography3DLayerManager } from './layers/NatureGeography3DLayer';
import {
  WeatherLayerSubVisibility,
  WeatherOcean3DLayer,
} from './layers/WeatherOcean3DLayer';
import { AirportsSeaportsLayerManager } from './layers/AirportsSeaportsLayer';
import { Railways3DLayerManager } from './layers/Railways3DLayer';
import {
  ActiveRailTrain,
  RailStationDef,
  WORLD_RAIL_STATIONS,
} from './config/railwaysData';
import {
  WORLD_AIRPORTS_CATALOG,
  WORLD_SEAPORTS_CATALOG,
  WorldAirportItem,
  WorldSeaportItem,
} from './config/airportsSeaportsData';
import { FlightRecord } from './services/flightRadarService';
import { MaritimeVessel } from './services/maritimeRadarService';
import {
  probeWeatherAndOceanPoint,
  WeatherOceanPointTelemetry,
} from './services/weatherOceanService';
import { TelemetryData, TopTelemetryBar } from './components/TopTelemetryBar';
import { ControlDock } from './components/ControlDock';
import { ContinentPanel } from './components/ContinentPanel';
import { LandmarkModal } from './components/LandmarkModal';
import { FlightInfoCard } from './components/FlightInfoCard';
import { VesselInfoCard } from './components/VesselInfoCard';
import { WeatherPointCard } from './components/WeatherPointCard';
import { WeatherLegendHud } from './components/WeatherLegendHud';
import { PortAirportModal } from './components/PortAirportModal';
import { RailStationCard } from './components/RailStationCard';
import type { SceneExplorerTarget } from './components/SceneExplorerMode';

const LazySceneExplorerMode = lazy(() =>
  import('./components/SceneExplorerMode').then((mod) => ({ default: mod.SceneExplorerMode }))
);

mapboxgl.accessToken = MAPBOX_ACCESS_TOKEN;

function getCurrentUtcMinutes(): number {
  const now = new Date();
  return now.getUTCHours() * 60 + now.getUTCMinutes() + now.getUTCSeconds() / 60;
}

function buildDateFromUtcMinutes(totalMinutes: number): Date {
  const now = new Date();
  const normalized = ((totalMinutes % 1440) + 1440) % 1440;
  const hours = Math.floor(normalized / 60);
  const minutes = Math.floor(normalized % 60);
  const seconds = Math.floor((normalized * 60) % 60);
  return new Date(
    Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate(),
      hours,
      minutes,
      seconds
    )
  );
}

export const App: React.FC = () => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);

  const terminatorManagerRef = useRef<DayNightTerminatorManager | null>(null);
  const goldenRoadsManagerRef = useRef<GoldenRoadsLayerManager | null>(null);
  const continentBordersManagerRef = useRef<ContinentBordersManager | null>(null);
  const proceduralCitiesManagerRef = useRef<ProceduralCities3DManager | null>(null);
  const streetTrafficLayerRef = useRef<StreetTraffic3DLayer | null>(null);
  const liveFlightsManagerRef = useRef<LiveFlights3DManager | null>(null);
  const liveMaritimeManagerRef = useRef<LiveMaritime3DLayer | null>(null);
  const landmarksManagerRef = useRef<Landmarks3DLayerManager | null>(null);
  const natureGeographyManagerRef = useRef<NatureGeography3DLayerManager | null>(null);
  const weatherOceanLayerRef = useRef<WeatherOcean3DLayer | null>(null);
  const airportsSeaportsManagerRef = useRef<AirportsSeaportsLayerManager | null>(null);
  const railwaysManagerRef = useRef<Railways3DLayerManager | null>(null);

  const [studioMode, setStudioMode] = useState<StudioMode>('standard');
  const [layers, setLayers] = useState<LayerVisibilityState>(DEFAULT_LAYERS_STATE);
  const layersRef = useRef<LayerVisibilityState>(DEFAULT_LAYERS_STATE);
  layersRef.current = layers;

  const [weatherSubVis, setWeatherSubVis] = useState<WeatherLayerSubVisibility>({
    heatmap: true,
    windParticles: true,
    oceanCurrents: true,
  });
  const [weatherProbePoint, setWeatherProbePoint] =
    useState<WeatherOceanPointTelemetry | null>(null);

  const [activePresetId, setActivePresetId] = useState<string>('globe-space');
  const [selectedContinent, setSelectedContinent] = useState<ContinentInfo | null>(null);
  const [activeSubRegion, setActiveSubRegion] = useState<SubRegionInfo | null>(null);
  const [hoveredSubRegion, setHoveredSubRegion] = useState<SubRegionInfo | null>(null);
  const [selectedLandmark, setSelectedLandmark] = useState<
    LandmarkData | NatureGeographyItem | null
  >(null);
  const [selectedFlight, setSelectedFlight] = useState<FlightRecord | null>(null);
  const [selectedVessel, setSelectedVessel] = useState<MaritimeVessel | null>(null);
  const [selectedAirport, setSelectedAirport] = useState<WorldAirportItem | null>(null);
  const [selectedSeaport, setSelectedSeaport] = useState<WorldSeaportItem | null>(null);
  const [selectedRailStation, setSelectedRailStation] = useState<RailStationDef | null>(null);
  const [selectedRailTrain, setSelectedRailTrain] = useState<ActiveRailTrain | null>(null);
  const [sceneExplorerTarget, setSceneExplorerTarget] = useState<SceneExplorerTarget | null>(null);
  const [isFollowingFlight, setIsFollowingFlight] = useState<boolean>(false);

  const [utcMinutes, setUtcMinutes] = useState<number>(getCurrentUtcMinutes);
  const utcMinutesRef = useRef<number>(utcMinutes);
  utcMinutesRef.current = utcMinutes;
  const [isRealTime, setIsRealTime] = useState<boolean>(true);

  const [telemetry, setTelemetry] = useState<TelemetryData>({
    fps: 60,
    zoom: 1.95,
    pitch: 15,
    bearing: 0,
    altitudeKm: 4092,
    activeVehicles: 0,
    activeFlights: 250,
    activeVessels: 156,
    flightFeedSource: 'hybrid-simulated',
  });

  const triggerWeatherProbeAt = useCallback((lng: number, lat: number) => {
    const date = buildDateFromUtcMinutes(utcMinutesRef.current);
    weatherOceanLayerRef.current?.placeProbeMarker(lng, lat);
    const initial = probeWeatherAndOceanPoint(lng, lat, date, (enriched) => {
      setWeatherProbePoint((curr) =>
        curr &&
        Math.abs(curr.lng - enriched.lng) < 0.01 &&
        Math.abs(curr.lat - enriched.lat) < 0.01
          ? enriched
          : curr
      );
    });
    setWeatherProbePoint(initial);
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: MAPBOX_STYLE_URL,
      projection: 'globe',
      center: [-35.0, 28.0],
      zoom: 1.95,
      pitch: 15,
      bearing: 0,
      antialias: true,
      maxPitch: 82,
    });

    mapRef.current = map;
    let initialized = false;

    const initAllModules = () => {
      if (initialized) return;
      initialized = true;

      // 1. Atmosfera kosmiczna Apple Maps
      try {
        map.setFog({
          color: '#1e3a8a',
          'high-color': '#38bdf8',
          'horizon-blend': 0.06,
          'space-color': '#000000',
          'star-intensity': 0.85,
        });
      } catch (e) {
        console.warn('Fog setup warning:', e);
      }

      // 2. MODUŁ 1: Cykl Dnia i Nocy (SunCalc Terminator + 26-warstwowa Strefa Zmierzchu + Konstelacja Świateł Nocnych)
      try {
        const terminatorMgr = new DayNightTerminatorManager(map);
        terminatorMgr.init();
        terminatorManagerRef.current = terminatorMgr;
      } catch (e) {
        console.error('DayNightTerminator init error:', e);
      }

      // 3. MODUŁ NATURY: Szczyty i Pasma Górskie 3D, Jeziora i Stawy (Apple Maps Water) oraz Inteligentne Parki z Wodą 3D
      try {
        const natureMgr = new NatureGeography3DLayerManager(map, (natureItem) => {
          landmarksManagerRef.current?.stopOrbit();
          liveFlightsManagerRef.current?.clearSelectionSilent();
          liveMaritimeManagerRef.current?.clearSelectionSilent();
          setSelectedLandmark(natureItem);
          setSelectedFlight(null);
          setSelectedVessel(null);
          setSelectedAirport(null);
          setSelectedSeaport(null);
          setIsFollowingFlight(false);
        });
        natureMgr.init();
        natureGeographyManagerRef.current = natureMgr;
      } catch (e) {
        console.error('NatureGeography3D init error:', e);
      }

      // 4. MODUŁ 2A: Interaktywne Kontynenty, Państwa, Wyspy, Stany USA, Arktyka i Antarktyda
      try {
        const bordersMgr = new ContinentBordersManager(
          map,
          (continent) => {
            setSelectedContinent(continent);
            setSelectedLandmark(null);
            proceduralCitiesManagerRef.current?.triggerGrowthAnimation(continent.id);
          },
          (subRegion) => {
            setHoveredSubRegion(subRegion);
          },
          (clickedSub, parentContinent) => {
            setSelectedContinent(parentContinent);
            setActiveSubRegion(clickedSub);
          }
        );
        bordersMgr.init();
        continentBordersManagerRef.current = bordersMgr;
      } catch (e) {
        console.error('ContinentBorders init error:', e);
      }

      // 5. MODUŁ WEATHER & OCEAN STUDIO: Wiatr 3D, Nurty Morskie & Termiczna Mapa Ciepła (SHADERY Three.js/GLSL)
      try {
        const weatherLayer = new WeatherOcean3DLayer(map, (lng, lat) => {
          triggerWeatherProbeAt(lng, lat);
        });
        weatherLayer.init();
        weatherOceanLayerRef.current = weatherLayer;
      } catch (e) {
        console.error('WeatherOcean3DLayer init error:', e);
      }

      // 6. MODUŁ 3: Sieć Arterii (Wszystkie drogi i ulice) + Budynki 3D na całym świecie
      try {
        const roadsMgr = new GoldenRoadsLayerManager(map);
        roadsMgr.init();
        goldenRoadsManagerRef.current = roadsMgr;
      } catch (e) {
        console.error('GoldenRoadsLayer init error:', e);
      }

      // 7. MODUŁ 2B: Proceduralne Metropolie 3D wg populacji
      try {
        const citiesMgr = new ProceduralCities3DManager(map);
        citiesMgr.init();
        proceduralCitiesManagerRef.current = citiesMgr;
      } catch (e) {
        console.error('ProceduralCities3D init error:', e);
      }

      // 8. MODUŁ 6: Atlas Zabytków 3D (Holograficzne Piny 3D + GLTFLoader/DRACOLoader)
      // Rejestrowany przed warstwą ruchu ulicznego, aby mosty 3D (Golden Gate) tworzyły podłoże głębi dla aut
      try {
        const landmarksMgr = new Landmarks3DLayerManager(map, (landmark) => {
          liveFlightsManagerRef.current?.clearSelectionSilent();
          liveMaritimeManagerRef.current?.clearSelectionSilent();
          setSelectedLandmark(landmark);
          setSelectedFlight(null);
          setSelectedVessel(null);
          setSelectedAirport(null);
          setSelectedSeaport(null);
          setIsFollowingFlight(false);
        });
        landmarksMgr.init();
        landmarksManagerRef.current = landmarksMgr;
      } catch (e) {
        console.error('Landmarks3D init error:', e);
      }

      // 9. MODUŁ 4: Symulacja Ruchu 3D (Three.js InstancedMesh)
      try {
        const trafficLayer = new StreetTraffic3DLayer();
        if (!map.getLayer(STREET_TRAFFIC_LAYER_ID)) {
          map.addLayer(trafficLayer);
        }
        streetTrafficLayerRef.current = trafficLayer;
      } catch (e) {
        console.error('StreetTraffic3D init error:', e);
      }

      // 10. MODUŁ 5A: Szlaki Morskie i Flota Statków AIS 3D
      try {
        const maritimeMgr = new LiveMaritime3DLayer(map, (vessel) => {
          setSelectedVessel(vessel);
          if (vessel) {
            liveFlightsManagerRef.current?.clearSelectionSilent();
            setSelectedLandmark(null);
            setSelectedFlight(null);
            setSelectedAirport(null);
            setSelectedSeaport(null);
            setIsFollowingFlight(false);
            landmarksManagerRef.current?.stopOrbit();
          }
        });
        maritimeMgr.init();
        liveMaritimeManagerRef.current = maritimeMgr;
      } catch (e) {
        console.error('LiveMaritime3D init error:', e);
      }

      // 11. MODUŁ 5B: Korytarze Lotnicze 3D (Strumienie radarowe z gradientem krycia)
      try {
        const flightsMgr = new LiveFlights3DManager(map, (flight) => {
          setSelectedFlight(flight);
          if (flight) {
            liveMaritimeManagerRef.current?.clearSelectionSilent();
            setSelectedLandmark(null);
            setSelectedVessel(null);
            setSelectedAirport(null);
            setSelectedSeaport(null);
            landmarksManagerRef.current?.stopOrbit();
          } else {
            setIsFollowingFlight(false);
          }
        });
        flightsMgr.init();
        liveFlightsManagerRef.current = flightsMgr;
      } catch (e) {
        console.error('LiveFlights3D init error:', e);
      }

      // 12. MODUŁ TRANSPORTU WĘZŁOWEGO: Lotniska (oświetlenie pasów 3D) & Porty Morskie
      try {
        const hubsMgr = new AirportsSeaportsLayerManager(
          map,
          (airport) => {
            landmarksManagerRef.current?.stopOrbit();
            liveFlightsManagerRef.current?.clearSelectionSilent();
            liveMaritimeManagerRef.current?.clearSelectionSilent();
            setSelectedAirport(airport);
            setSelectedSeaport(null);
            setSelectedLandmark(null);
            setSelectedFlight(null);
            setSelectedVessel(null);
            setIsFollowingFlight(false);
          },
          (seaport) => {
            landmarksManagerRef.current?.stopOrbit();
            liveFlightsManagerRef.current?.clearSelectionSilent();
            liveMaritimeManagerRef.current?.clearSelectionSilent();
            setSelectedSeaport(seaport);
            setSelectedAirport(null);
            setSelectedLandmark(null);
            setSelectedFlight(null);
            setSelectedVessel(null);
            setIsFollowingFlight(false);
          }
        );
        hubsMgr.init();
        airportsSeaportsManagerRef.current = hubsMgr;
      } catch (e) {
        console.error('AirportsSeaportsLayer init error:', e);
      }

      // 13. MODUŁ KOLEJOWY 3D: Linie KDP/towarowe, Tory 3D (InstancedMesh LOD >= 15), Lokalne Pociągi .glb i Dworce
      try {
        const railMgr = new Railways3DLayerManager(
          map,
          (station) => {
            landmarksManagerRef.current?.stopOrbit();
            liveFlightsManagerRef.current?.clearSelectionSilent();
            liveMaritimeManagerRef.current?.clearSelectionSilent();
            setSelectedRailStation(station);
            setSelectedRailTrain(null);
            setSelectedAirport(null);
            setSelectedSeaport(null);
            setSelectedLandmark(null);
            setSelectedFlight(null);
            setSelectedVessel(null);
            setIsFollowingFlight(false);
          },
          (train) => {
            landmarksManagerRef.current?.stopOrbit();
            setSelectedRailTrain(train);
            setSelectedRailStation(null);
            setSelectedAirport(null);
            setSelectedSeaport(null);
            setSelectedLandmark(null);
            setSelectedFlight(null);
            setSelectedVessel(null);
            setIsFollowingFlight(false);
          }
        );
        railMgr.init();
        railwaysManagerRef.current = railMgr;
      } catch (e) {
        console.error('Railways3DLayer init error:', e);
      }
    };

    map.on('style.load', initAllModules);
    map.on('load', initAllModules);

    const handleVisibilityChange = () => {
      if (!document.hidden && mapRef.current) {
        mapRef.current.triggerRepaint();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      railwaysManagerRef.current?.destroy();
      airportsSeaportsManagerRef.current?.destroy();
      terminatorManagerRef.current?.destroy();
      goldenRoadsManagerRef.current?.destroy();
      streetTrafficLayerRef.current?.destroy();
      continentBordersManagerRef.current?.destroy();
      proceduralCitiesManagerRef.current?.destroy();
      liveFlightsManagerRef.current?.destroy();
      liveMaritimeManagerRef.current?.destroy();
      landmarksManagerRef.current?.destroy();
      natureGeographyManagerRef.current?.destroy();
      weatherOceanLayerRef.current?.destroy();
      map.remove();
      mapRef.current = null;
    };
  }, [triggerWeatherProbeAt]);

  // Licznik FPS oraz pętla telemetrii kamery
  useEffect(() => {
    if (sceneExplorerTarget) return;
    let frameCount = 0;
    let lastTime = performance.now();
    let rafId: number;

    const updateTelemetryLoop = (now: number) => {
      frameCount++;
      const elapsed = now - lastTime;

      if (elapsed >= 450) {
        const currentFps = Math.min(60, Math.round((frameCount * 1000) / elapsed));
        frameCount = 0;
        lastTime = now;

        const map = mapRef.current;
        if (map) {
          const zoom = map.getZoom();
          const pitch = map.getPitch();
          const bearing = map.getBearing();
          const altitudeKm =
            (40075 * Math.cos((map.getCenter().lat * Math.PI) / 180)) /
            Math.pow(2, zoom + 1.2);

          setTelemetry({
            fps: currentFps,
            zoom,
            pitch,
            bearing,
            altitudeKm,
            activeVehicles: streetTrafficLayerRef.current?.getActiveVehicleCount() ?? 0,
            activeFlights: liveFlightsManagerRef.current?.getFlightCount() ?? 250,
            activeVessels: liveMaritimeManagerRef.current?.getVesselCount() ?? 156,
            flightFeedSource:
              liveFlightsManagerRef.current?.getFeedSource() ?? 'hybrid-simulated',
          });
        }
      }

      rafId = requestAnimationFrame(updateTelemetryLoop);
    };

    rafId = requestAnimationFrame(updateTelemetryLoop);
    return () => cancelAnimationFrame(rafId);
  }, [sceneExplorerTarget]);

  useEffect(() => {
    if (!isRealTime) return;
    const interval = window.setInterval(() => {
      const mins = getCurrentUtcMinutes();
      setUtcMinutes(mins);
      const d = buildDateFromUtcMinutes(mins);
      terminatorManagerRef.current?.updateTime(d);
      weatherOceanLayerRef.current?.updateTime(d);
    }, 10000);
    return () => clearInterval(interval);
  }, [isRealTime]);

  useEffect(() => {
    if (!layers.autoRotateGlobe || sceneExplorerTarget) return;
    let rafId: number;

    const spinGlobe = () => {
      const map = mapRef.current;
      if (map && !map.isMoving() && map.getZoom() < 5.5) {
        const center = map.getCenter();
        center.lng -= 0.08;
        map.setCenter(center);
      }
      rafId = requestAnimationFrame(spinGlobe);
    };

    rafId = requestAnimationFrame(spinGlobe);
    return () => cancelAnimationFrame(rafId);
  }, [layers.autoRotateGlobe, sceneExplorerTarget]);

  const handleSwitchStudioMode = useCallback((nextMode: StudioMode) => {
    setStudioMode(nextMode);
    const map = mapRef.current;
    const currentLayers = layersRef.current;

    if (nextMode === 'weather-ocean') {
      // Przejście do Weather & Ocean Studio:
      // Ukryj drogi, auta, miasta i piny, włącz warstwy termiki, wiatru 3D i nurtów morskich
      landmarksManagerRef.current?.stopOrbit();
      setSelectedContinent(null);
      setActiveSubRegion(null);
      setSelectedLandmark(null);
      setSelectedFlight(null);
      setSelectedVessel(null);
      setIsFollowingFlight(false);

      continentBordersManagerRef.current?.selectContinent(null, false);
      continentBordersManagerRef.current?.setInteractionEnabled(false);
      natureGeographyManagerRef.current?.setMarkersSuppressed(true);
      airportsSeaportsManagerRef.current?.setMarkersSuppressed(true);
      railwaysManagerRef.current?.setMarkersSuppressed(true);
      railwaysManagerRef.current?.setRailwaysVisible(false);

      goldenRoadsManagerRef.current?.setRoadsVisible(false);
      goldenRoadsManagerRef.current?.setBuildingsVisible(false);
      streetTrafficLayerRef.current?.setVisible(false);
      proceduralCitiesManagerRef.current?.setVisible(false);
      landmarksManagerRef.current?.setVisible(false);
      liveFlightsManagerRef.current?.setVisible(false);
      liveMaritimeManagerRef.current?.setVisible(false);

      weatherOceanLayerRef.current?.setModeActive(true);

      if (map) {
        try {
          map.setProjection('globe');
        } catch {
          // Fallback
        }
        if (map.getZoom() > 6.5) {
          map.flyTo({
            center: [-38.0, 34.0],
            zoom: 2.35,
            pitch: 18,
            bearing: 0,
            duration: 1800,
            essential: true,
          });
        }
      }
    } else {
      // Powrót do widoku Standard / Miasta: przywróć warstwy miejskie i drogowe wg konfiguracji
      setWeatherProbePoint(null);
      weatherOceanLayerRef.current?.setModeActive(false);
      continentBordersManagerRef.current?.setInteractionEnabled(true);
      natureGeographyManagerRef.current?.setMarkersSuppressed(false);
      airportsSeaportsManagerRef.current?.setMarkersSuppressed(false);

      goldenRoadsManagerRef.current?.setRoadsVisible(currentLayers.goldenRoads);
      goldenRoadsManagerRef.current?.setBuildingsVisible(currentLayers.buildings3D);
      streetTrafficLayerRef.current?.setVisible(currentLayers.streetTraffic);
      streetTrafficLayerRef.current?.setPedestriansVisible(currentLayers.pedestrians);
      proceduralCitiesManagerRef.current?.setVisible(currentLayers.proceduralCities);
      landmarksManagerRef.current?.setVisible(currentLayers.landmarks3D);
      landmarksManagerRef.current?.setPedestriansVisible(currentLayers.pedestrians);
      liveFlightsManagerRef.current?.setVisible(currentLayers.liveFlights);
      liveMaritimeManagerRef.current?.setVisible(currentLayers.liveMaritime);
      airportsSeaportsManagerRef.current?.setAirportsVisible(currentLayers.airports);
      airportsSeaportsManagerRef.current?.setSeaportsVisible(currentLayers.seaports);
      railwaysManagerRef.current?.setMarkersSuppressed(false);
      railwaysManagerRef.current?.setRailwaysVisible(currentLayers.railways);
      railwaysManagerRef.current?.setStationsVisible(currentLayers.railStations);
    }
  }, []);

  const handleToggleWeatherSubLayer = useCallback(
    (key: keyof WeatherLayerSubVisibility) => {
      setWeatherSubVis((prev) => {
        const next = { ...prev, [key]: !prev[key] };
        weatherOceanLayerRef.current?.setSubVisibility(next);
        return next;
      });
    },
    []
  );

  const handleFocusWeatherRegion = useCallback(
    (lng: number, lat: number, zoom: number, probePoint = false) => {
      const map = mapRef.current;
      if (!map) return;
      map.flyTo({
        center: [lng, lat],
        zoom,
        pitch: 22,
        bearing: 0,
        duration: 1800,
        essential: true,
      });
      if (probePoint) {
        triggerWeatherProbeAt(lng, lat);
      }
    },
    [triggerWeatherProbeAt]
  );

  const handleUtcSliderChange = useCallback((minutes: number) => {
    setIsRealTime(false);
    setUtcMinutes(minutes);
    const d = buildDateFromUtcMinutes(minutes);
    terminatorManagerRef.current?.updateTime(d);
    weatherOceanLayerRef.current?.updateTime(d);
  }, []);

  const handleResetRealTime = useCallback(() => {
    setIsRealTime(true);
    const mins = getCurrentUtcMinutes();
    setUtcMinutes(mins);
    const d = buildDateFromUtcMinutes(mins);
    terminatorManagerRef.current?.updateTime(d);
    weatherOceanLayerRef.current?.updateTime(d);
  }, []);

  const handleToggleLayer = useCallback((key: keyof LayerVisibilityState) => {
    setLayers((prev) => {
      const nextValue = !prev[key];
      const nextState = { ...prev, [key]: nextValue };

      switch (key) {
        case 'mountainsPeaks':
          natureGeographyManagerRef.current?.setMountainsVisible(nextValue);
          break;
        case 'lakesWaters':
          natureGeographyManagerRef.current?.setLakesVisible(nextValue);
          break;
        case 'parksEcosystems':
          natureGeographyManagerRef.current?.setParksVisible(nextValue);
          break;
        case 'goldenRoads':
          goldenRoadsManagerRef.current?.setRoadsVisible(nextValue);
          break;
        case 'buildings3D':
          goldenRoadsManagerRef.current?.setBuildingsVisible(nextValue);
          break;
        case 'streetTraffic':
          streetTrafficLayerRef.current?.setVisible(nextValue);
          break;
        case 'pedestrians':
          streetTrafficLayerRef.current?.setPedestriansVisible(nextValue);
          landmarksManagerRef.current?.setPedestriansVisible(nextValue);
          break;
        case 'liveFlights':
          liveFlightsManagerRef.current?.setVisible(nextValue);
          break;
        case 'liveMaritime':
          liveMaritimeManagerRef.current?.setVisible(nextValue);
          break;
        case 'airports':
          airportsSeaportsManagerRef.current?.setAirportsVisible(nextValue);
          break;
        case 'seaports':
          airportsSeaportsManagerRef.current?.setSeaportsVisible(nextValue);
          break;
        case 'railways':
          railwaysManagerRef.current?.setRailwaysVisible(nextValue);
          break;
        case 'railStations':
          railwaysManagerRef.current?.setStationsVisible(nextValue);
          break;
        case 'landmarks3D':
          landmarksManagerRef.current?.setVisible(nextValue);
          break;
        case 'proceduralCities':
          proceduralCitiesManagerRef.current?.setVisible(nextValue);
          break;
        case 'dayNightCycle':
          terminatorManagerRef.current?.setVisible(nextValue);
          break;
        case 'continentBorders':
          continentBordersManagerRef.current?.setVisible(nextValue);
          break;
      }

      return nextState;
    });
  }, []);

  const handleSelectContinentById = useCallback(
    (continentId: ContinentId) => {
      if (studioMode === 'weather-ocean') {
        handleSwitchStudioMode('standard');
      }
      const continent = CONTINENTS_DATA.find((c) => c.id === continentId);
      if (!continent) return;

      landmarksManagerRef.current?.stopOrbit();
      setSelectedContinent(continent);
      setActiveSubRegion(null);
      setSelectedLandmark(null);
      continentBordersManagerRef.current?.selectContinent(continentId, true);
      proceduralCitiesManagerRef.current?.triggerGrowthAnimation(continentId);
    },
    [studioMode, handleSwitchStudioMode]
  );

  const handleFlyToSubRegion = useCallback((subRegion: SubRegionInfo) => {
    const map = mapRef.current;
    if (!map) return;
    landmarksManagerRef.current?.stopOrbit();
    setActiveSubRegion(subRegion);
    map.flyTo({
      center: subRegion.center,
      zoom: subRegion.zoom,
      pitch: 50,
      bearing: 0,
      duration: 2200,
      essential: true,
    });
  }, []);

  const handleSelectLandmarkOrNature = useCallback(
    (item: LandmarkData | NatureGeographyItem) => {
      if (studioMode === 'weather-ocean') {
        handleSwitchStudioMode('standard');
      }
      setSelectedLandmark(item);
      setSelectedFlight(null);
      setSelectedVessel(null);
      setSelectedAirport(null);
      setSelectedSeaport(null);
      setSelectedRailStation(null);
      setSelectedRailTrain(null);
      setIsFollowingFlight(false);

      if ('natureKind' in item) {
        landmarksManagerRef.current?.stopOrbit();
        natureGeographyManagerRef.current?.focusNatureItem(item);
      } else {
        landmarksManagerRef.current?.focusAndOrbitLandmark(item);
        mapRef.current?.once('moveend', () => {
          streetTrafficLayerRef.current?.extractRoadsFromMap(true);
        });
      }
    },
    [studioMode, handleSwitchStudioMode]
  );

  const handleSelectPreset = useCallback(
    (preset: CameraPreset) => {
      const map = mapRef.current;
      if (!map) return;

      if (studioMode === 'weather-ocean' && preset.actionType !== 'globe') {
        handleSwitchStudioMode('standard');
      }

      setActivePresetId(preset.id);
      landmarksManagerRef.current?.stopOrbit();
      setIsFollowingFlight(false);
      liveFlightsManagerRef.current?.setFollowFlight(null);

      if (preset.actionType === 'continent' && preset.targetId) {
        handleSelectContinentById(preset.targetId as ContinentId);
        return;
      }

      if (preset.actionType === 'nature' && preset.targetId) {
        const natItem = ALL_NATURE_GEOGRAPHY_DATA.find(
          (n) => n.id === preset.targetId
        );
        if (natItem) {
          handleSelectLandmarkOrNature(natItem);
          return;
        }
      }

      if (preset.actionType === 'landmark' && preset.targetId) {
        const landmark = LANDMARKS_DATA.find((l) => l.id === preset.targetId);
        if (landmark) {
          handleSelectLandmarkOrNature(landmark);
          return;
        }
      }

      if (preset.actionType === 'airport' && preset.targetId) {
        const ap = WORLD_AIRPORTS_CATALOG.find((a) => a.id === preset.targetId);
        if (ap) {
          airportsSeaportsManagerRef.current?.focusAirport(ap);
          return;
        }
      }

      if (preset.actionType === 'seaport' && preset.targetId) {
        const sp = WORLD_SEAPORTS_CATALOG.find((s) => s.id === preset.targetId);
        if (sp) {
          airportsSeaportsManagerRef.current?.focusSeaport(sp);
          return;
        }
      }

      if (preset.actionType === 'rail' && preset.targetId) {
        const st = WORLD_RAIL_STATIONS.find((s) => s.id === preset.targetId);
        if (st) {
          railwaysManagerRef.current?.focusStation(st);
          return;
        }
      }

      if (preset.actionType === 'globe') {
        setSelectedContinent(null);
        setActiveSubRegion(null);
        setSelectedLandmark(null);
        setSelectedVessel(null);
        setSelectedAirport(null);
        setSelectedSeaport(null);
        setSelectedRailStation(null);
        setSelectedRailTrain(null);
        continentBordersManagerRef.current?.selectContinent(null, false);
        proceduralCitiesManagerRef.current?.triggerGrowthAnimation(null);
      }

      if (preset.actionType === 'street') {
        setSelectedLandmark(null);
        setSelectedVessel(null);
      }

      map.flyTo({
        center: preset.center,
        zoom: preset.zoom,
        pitch: preset.pitch,
        bearing: preset.bearing,
        duration: preset.duration ?? 2600,
        essential: true,
      });

      if (preset.actionType === 'street') {
        map.once('moveend', () => {
          streetTrafficLayerRef.current?.extractRoadsFromMap(true);
        });
      }
    },
    [studioMode, handleSwitchStudioMode, handleSelectContinentById, handleSelectLandmarkOrNature]
  );

  const handleSelectAirportQuick = useCallback(
    (airport: WorldAirportItem) => {
      if (studioMode === 'weather-ocean') {
        handleSwitchStudioMode('standard');
      }
      airportsSeaportsManagerRef.current?.focusAirport(airport);
    },
    [studioMode, handleSwitchStudioMode]
  );

  const handleSelectSeaportQuick = useCallback(
    (seaport: WorldSeaportItem) => {
      if (studioMode === 'weather-ocean') {
        handleSwitchStudioMode('standard');
      }
      airportsSeaportsManagerRef.current?.focusSeaport(seaport);
    },
    [studioMode, handleSwitchStudioMode]
  );

  const handleSelectRailStationQuick = useCallback(
    (station: RailStationDef) => {
      if (studioMode === 'weather-ocean') {
        handleSwitchStudioMode('standard');
      }
      railwaysManagerRef.current?.focusStation(station);
    },
    [studioMode, handleSwitchStudioMode]
  );

  const handleEnterSceneExplorer = useCallback((target: SceneExplorerTarget) => {
    // Wstrzymaj wszystkie ciężkie warstwy globalne i animacje Mapbox w tle na czas działania SceneExplorerMode
    mapRef.current?.stop();
    landmarksManagerRef.current?.stopOrbit();
    liveFlightsManagerRef.current?.setFollowFlight(null);
    setIsFollowingFlight(false);
    streetTrafficLayerRef.current?.setVisible(false);
    liveFlightsManagerRef.current?.setVisible(false);
    liveMaritimeManagerRef.current?.setVisible(false);
    landmarksManagerRef.current?.setVisible(false);
    proceduralCitiesManagerRef.current?.setVisible(false);
    natureGeographyManagerRef.current?.setMarkersSuppressed(true);
    natureGeographyManagerRef.current?.setParksVisible(false);
    airportsSeaportsManagerRef.current?.setMarkersSuppressed(true);
    railwaysManagerRef.current?.setMarkersSuppressed(true);
    railwaysManagerRef.current?.setRailwaysVisible(false);
    weatherOceanLayerRef.current?.setModeActive(false);
    setSceneExplorerTarget(target);
  }, []);

  const handleCloseSceneExplorer = useCallback(() => {
    setSceneExplorerTarget(null);
    const currentLayers = layersRef.current;
    streetTrafficLayerRef.current?.setVisible(currentLayers.streetTraffic);
    liveFlightsManagerRef.current?.setVisible(currentLayers.liveFlights);
    liveMaritimeManagerRef.current?.setVisible(currentLayers.liveMaritime);
    landmarksManagerRef.current?.setVisible(currentLayers.landmarks3D);
    proceduralCitiesManagerRef.current?.setVisible(currentLayers.proceduralCities);
    natureGeographyManagerRef.current?.setMarkersSuppressed(false);
    natureGeographyManagerRef.current?.setParksVisible(currentLayers.parksEcosystems);
    airportsSeaportsManagerRef.current?.setMarkersSuppressed(false);
    railwaysManagerRef.current?.setMarkersSuppressed(false);
    railwaysManagerRef.current?.setRailwaysVisible(currentLayers.railways);
    railwaysManagerRef.current?.setStationsVisible(currentLayers.railStations);
    if (studioMode === 'weather-ocean') {
      weatherOceanLayerRef.current?.setModeActive(true);
    }
    mapRef.current?.triggerRepaint();
  }, [studioMode]);

  const handleToggleFollowFlight = useCallback(
    (flight: FlightRecord) => {
      const nextFollow = !isFollowingFlight;
      setIsFollowingFlight(nextFollow);
      liveFlightsManagerRef.current?.setFollowFlight(nextFollow ? flight.id : null);
    },
    [isFollowingFlight]
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#000000] select-none">
      <div
        ref={mapContainerRef}
        className="absolute inset-0 w-full h-full"
        id="terravision-globe-canvas"
        style={sceneExplorerTarget ? { visibility: 'hidden', pointerEvents: 'none' } : undefined}
      />

      <div className="fixed inset-0 z-30 flex flex-col justify-between p-3.5 pointer-events-none">
        <TopTelemetryBar
          telemetry={telemetry}
          utcMinutes={utcMinutes}
          isRealTime={isRealTime}
          studioMode={studioMode}
          onChangeStudioMode={handleSwitchStudioMode}
          activePresetId={activePresetId}
          onSelectPreset={handleSelectPreset}
          onSelectLandmarkQuick={handleSelectLandmarkOrNature}
          onSelectContinentQuick={handleSelectContinentById}
          onSelectAirportQuick={handleSelectAirportQuick}
          onSelectSeaportQuick={handleSelectSeaportQuick}
          onSelectRailStationQuick={handleSelectRailStationQuick}
          onOpenSceneExplorer={handleEnterSceneExplorer}
        />

        <div className="flex-1 min-h-0 my-3 flex items-stretch justify-between gap-4 overflow-hidden">
          {studioMode === 'weather-ocean' ? (
            <WeatherLegendHud
              subVisibility={weatherSubVis}
              onToggleSubLayer={handleToggleWeatherSubLayer}
              onFocusWeatherRegion={handleFocusWeatherRegion}
            />
          ) : (
            <ContinentPanel
              continent={selectedContinent}
              activeSubRegion={activeSubRegion}
              hoveredSubRegion={hoveredSubRegion}
              onClose={() => {
                setSelectedContinent(null);
                setActiveSubRegion(null);
                continentBordersManagerRef.current?.selectContinent(null, false);
                proceduralCitiesManagerRef.current?.triggerGrowthAnimation(null);
              }}
              onSelectContinent={handleSelectContinentById}
              onFlyToSubRegion={handleFlyToSubRegion}
            />
          )}

          {studioMode === 'weather-ocean' ? (
            <WeatherPointCard
              telemetry={weatherProbePoint}
              onClose={() => {
                setWeatherProbePoint(null);
                weatherOceanLayerRef.current?.clearProbeMarker();
              }}
            />
          ) : selectedRailStation || selectedRailTrain ? (
            <RailStationCard
              station={selectedRailStation}
              train={selectedRailTrain}
              onClose={() => {
                setSelectedRailStation(null);
                setSelectedRailTrain(null);
                railwaysManagerRef.current?.clearActiveSelection();
              }}
              onFocusStation={(st) => railwaysManagerRef.current?.focusStation(st)}
            />
          ) : selectedAirport || selectedSeaport ? (
            <PortAirportModal
              airport={selectedAirport}
              seaport={selectedSeaport}
              fleetSnapshot={liveMaritimeManagerRef.current?.getVesselsSnapshot() ?? []}
              onClose={() => {
                setSelectedAirport(null);
                setSelectedSeaport(null);
                airportsSeaportsManagerRef.current?.clearActiveSelection();
              }}
              onEnterSceneExplorer={handleEnterSceneExplorer}
              onSelectConnectedVessel={(vessel) => {
                setSelectedAirport(null);
                setSelectedSeaport(null);
                airportsSeaportsManagerRef.current?.clearActiveSelection();
                liveMaritimeManagerRef.current?.selectVessel(vessel);
              }}
            />
          ) : selectedLandmark ? (
            <LandmarkModal
              landmark={selectedLandmark}
              onClose={() => {
                setSelectedLandmark(null);
                landmarksManagerRef.current?.clearActiveSelection();
                natureGeographyManagerRef.current?.clearActiveSelection();
              }}
              onSelectLandmark={handleSelectLandmarkOrNature}
              onEnterSceneExplorer={handleEnterSceneExplorer}
            />
          ) : selectedVessel ? (
            <VesselInfoCard
              vessel={selectedVessel}
              onClose={() => {
                setSelectedVessel(null);
                liveMaritimeManagerRef.current?.selectVessel(null);
              }}
              onOpenDeckWalkthrough={(vessel) =>
                handleEnterSceneExplorer({ mode: 'ship-deck', vessel })
              }
            />
          ) : (
            <FlightInfoCard
              flight={selectedFlight}
              isFollowing={isFollowingFlight}
              onClose={() => {
                setSelectedFlight(null);
                setIsFollowingFlight(false);
                liveFlightsManagerRef.current?.selectFlight(null);
              }}
              onToggleFollow={handleToggleFollowFlight}
              onOpenCockpit={(flight) =>
                handleEnterSceneExplorer({ mode: 'cockpit', flight })
              }
            />
          )}
        </div>

        <ControlDock
          layers={layers}
          onToggleLayer={handleToggleLayer}
          utcMinutes={utcMinutes}
          isRealTime={isRealTime}
          onChangeUtcMinutes={handleUtcSliderChange}
          onResetRealTime={handleResetRealTime}
        />
      </div>

      {sceneExplorerTarget && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[90] bg-[#040711]/95 flex items-center justify-center text-white text-xs font-mono tracking-wider uppercase">
              Ładowanie sceny 3D...
            </div>
          }
        >
          <LazySceneExplorerMode
            target={sceneExplorerTarget}
            onClose={handleCloseSceneExplorer}
          />
        </Suspense>
      )}
    </div>
  );
};

export default App;
