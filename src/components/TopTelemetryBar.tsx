import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  Search,
  Mountain,
  Waves,
  Trees,
  Globe2,
  Wind,
  PlaneLanding,
  Anchor,
  Compass,
  Plane,
  Ship,
  Snowflake,
  TrainFront,
  Sparkles,
  Castle,
  Landmark,
  BookOpen,
} from 'lucide-react';
import { SceneExplorerTarget } from './SceneExplorerMode';
import { CameraPreset, QUICK_TELEPORT_PRESETS, StudioMode } from '../config/constants';
import { RailStationDef, WORLD_RAIL_STATIONS } from '../config/railwaysData';
import {
  LANDMARKS_DATA,
  LandmarkData,
  getLandmarkModelStatus,
} from '../config/landmarksData';
import {
  ALL_NATURE_GEOGRAPHY_DATA,
  NatureGeographyItem,
} from '../config/natureGeographyData';
import {
  CONTINENTS_DATA,
  ContinentId,
} from '../config/continentsData';
import {
  WORLD_AIRPORTS_CATALOG,
  WORLD_SEAPORTS_CATALOG,
  WorldAirportItem,
  WorldSeaportItem,
} from '../config/airportsSeaportsData';

export interface TelemetryData {
  fps: number;
  zoom: number;
  pitch: number;
  bearing: number;
  altitudeKm: number;
  activeVehicles: number;
  activeFlights: number;
  activeVessels: number;
  flightFeedSource: 'opensky-live' | 'hybrid-simulated';
}

interface TopTelemetryBarProps {
  telemetry: TelemetryData;
  utcMinutes: number;
  isRealTime: boolean;
  studioMode: StudioMode;
  onChangeStudioMode: (mode: StudioMode) => void;
  activePresetId: string;
  onSelectPreset: (preset: CameraPreset) => void;
  onSelectLandmarkQuick: (landmark: LandmarkData | NatureGeographyItem) => void;
  onSelectContinentQuick: (continentId: ContinentId) => void;
  onSelectAirportQuick: (airport: WorldAirportItem) => void;
  onSelectSeaportQuick: (seaport: WorldSeaportItem) => void;
  onSelectRailStationQuick: (station: RailStationDef) => void;
  onOpenSceneExplorer: (target: SceneExplorerTarget) => void;
}

export function formatUtcMinutesToHHMM(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const hh = Math.floor(normalized / 60);
  const mm = normalized % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} UTC`;
}

/**
 * Normalizuje tekst do wyszukiwania bez rozróżniania wielkości liter i polskich znaków diakrytycznych
 * (np. "ksiaz" -> "Książ", "palac" -> "Pałac", "row marianski" -> "Rów Mariański").
 */
function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/Ł/g, 'l')
    .toLowerCase();
}

type UnifiedCategoryId =
  | 'ALL'
  | 'ZABYTKI'
  | 'ZAMKI'
  | 'NATURA'
  | 'KULTURA'
  | 'TRANSPORT'
  | 'POLAR_OCEAN';

interface UnifiedCatalogItem {
  id: string;
  name: string;
  subtitle: string;
  searchIndex: string;
  category: Exclude<UnifiedCategoryId, 'ALL'>;
  flagOrIcon: React.ReactNode;
  has3DModel: boolean;
  hasScene3D: boolean;
  sceneTarget?: SceneExplorerTarget;
  onSelect: () => void;
}

const POLAR_OR_OCEAN_LANDMARK_IDS = new Set([
  'svalbard-vault',
  'ilulissat-greenland',
  'iqaluit-nunavut',
  'arctowski-station',
  'great-barrier-reef',
]);

const CULTURE_LANDMARK_IDS = new Set([
  'louvre-museum',
  'guggenheim-nyc',
  'british-museum',
  'guggenheim-bilbao',
  'fushimi-inari-kyoto',
  'kiyomizu-pagoda-kyoto',
  'sensoji-pagoda-tokyo',
  'arashiyama-bamboo',
  'sydney-opera',
  'notre-dame-paris',
]);

function getSceneTargetForLandmark(lm: LandmarkData): SceneExplorerTarget | undefined {
  if (lm.id === 'great-barrier-reef') return { mode: 'coral-reef' };
  if (lm.id === 'serengeti-park') return { mode: 'savanna' };
  if (lm.id === 'kenrokuen-garden' || lm.id === 'arashiyama-bamboo') {
    return { mode: 'garden-park', theme: 'japanese-garden', placeName: lm.name };
  }
  if (lm.id === 'versailles-gardens') {
    return { mode: 'garden-park', theme: 'royal-garden', placeName: lm.name };
  }
  if (lm.id === 'bialowieza-park' || lm.id === 'yellowstone-park' || lm.id === 'banff-park') {
    return { mode: 'garden-park', theme: 'national-park', placeName: lm.name };
  }
  if (lm.id === 'svalbard-vault' || lm.id === 'ilulissat-greenland' || lm.id === 'iqaluit-nunavut') {
    return { mode: 'polar-station', region: 'arctic', placeName: lm.name };
  }
  if (lm.id === 'arctowski-station') {
    return { mode: 'polar-station', region: 'antarctica', placeName: lm.name };
  }
  return undefined;
}

function classifyLandmarkCategory(lm: LandmarkData): Exclude<UnifiedCategoryId, 'ALL'> {
  if (lm.category === 'Zamek / Pałac') return 'ZAMKI';
  if (POLAR_OR_OCEAN_LANDMARK_IDS.has(lm.id)) return 'POLAR_OCEAN';
  if (lm.category === 'Muzeum' || CULTURE_LANDMARK_IDS.has(lm.id)) return 'KULTURA';
  if (
    lm.category === 'Park Narodowy / Natura' ||
    lm.category === 'Ogród Świata' ||
    lm.category === 'Formacja / Wyspa'
  ) {
    return 'NATURA';
  }
  return 'ZABYTKI';
}

const CATEGORY_TABS: { id: UnifiedCategoryId; label: string }[] = [
  { id: 'ALL', label: 'Wszystkie' },
  { id: 'ZABYTKI', label: 'Zabytki' },
  { id: 'ZAMKI', label: 'Zamki i Pałace' },
  { id: 'NATURA', label: 'Natura i Ogrody' },
  { id: 'KULTURA', label: 'Kultura' },
  { id: 'TRANSPORT', label: 'Transport' },
  { id: 'POLAR_OCEAN', label: 'Polarne i Ocean' },
];

export const TopTelemetryBar: React.FC<TopTelemetryBarProps> = ({
  telemetry,
  utcMinutes,
  isRealTime,
  studioMode,
  onChangeStudioMode,
  activePresetId,
  onSelectPreset,
  onSelectLandmarkQuick,
  onSelectContinentQuick,
  onSelectAirportQuick,
  onSelectSeaportQuick,
  onSelectRailStationQuick,
  onOpenSceneExplorer,
}) => {
  const scrollNavRef = useRef<HTMLDivElement | null>(null);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [activeCat, setActiveCat] = useState<UnifiedCategoryId>('ALL');
  const [catalogSearch, setCatalogSearch] = useState('');
  const [onlyScene3D, setOnlyScene3D] = useState(false);

  const altitudeLabel =
    telemetry.altitudeKm >= 10
      ? `${telemetry.altitudeKm.toFixed(0)} KM`
      : telemetry.altitudeKm >= 1
      ? `${telemetry.altitudeKm.toFixed(1)} KM`
      : `${Math.round(telemetry.altitudeKm * 1000)} M`;

  const scrollPresets = (direction: 'left' | 'right') => {
    if (!scrollNavRef.current) return;
    scrollNavRef.current.scrollBy({
      left: direction === 'left' ? -280 : 280,
      behavior: 'smooth',
    });
  };

  // Zunifikowana lista wszystkich obiektów na mapie i dedykowanych scen 3D
  const allCatalogItems = useMemo<UnifiedCatalogItem[]>(() => {
    const list: UnifiedCatalogItem[] = [];

    // 1. Bezpośrednie symulatory i sceny głębinowe SceneExplorerMode (które nie mają osobnego pinu lądowego)
    const standaloneScenes: {
      id: string;
      name: string;
      subtitle: string;
      keywords: string;
      category: Exclude<UnifiedCategoryId, 'ALL'>;
      icon: React.ReactNode;
      target: SceneExplorerTarget;
    }[] = [
      {
        id: 'scene-deep-sea',
        name: 'Rów Mariański — Głębia Challengera',
        subtitle: 'Pacyfik · 10 935 m p.p.m. · Scena głębinowa',
        keywords: 'row marianski ocean glebia abysalna zabnica meduzy kalamarnice pacyfik',
        category: 'POLAR_OCEAN',
        icon: <Compass className="w-3.5 h-3.5 text-[#38bdf8]" />,
        target: { mode: 'deep-sea' },
      },
      {
        id: 'scene-cockpit',
        name: 'Kokpit Samolotu & Maszyna 3D',
        subtitle: 'Symulator lotu · Bursztynowe oświetlenie · Kontynenty',
        keywords: 'kokpit samolot lotnictwo fotel kapitana awionika maszyna',
        category: 'TRANSPORT',
        icon: <Plane className="w-3.5 h-3.5 text-[#a855f7]" />,
        target: { mode: 'cockpit' },
      },
      {
        id: 'scene-ship-deck',
        name: 'Rejs Statku Oceanicznego 3D',
        subtitle: 'Mostek kapitański · Dziób i burta · Ocean',
        keywords: 'statek kontenerowiec rejs mostek ocean morze transport',
        category: 'TRANSPORT',
        icon: <Ship className="w-3.5 h-3.5 text-[#38bdf8]" />,
        target: { mode: 'ship-deck' },
      },
    ];

    for (const sc of standaloneScenes) {
      list.push({
        id: sc.id,
        name: sc.name,
        subtitle: sc.subtitle,
        searchIndex: normalizeSearchText(`${sc.name} ${sc.subtitle} ${sc.keywords}`),
        category: sc.category,
        flagOrIcon: sc.icon,
        has3DModel: true,
        hasScene3D: true,
        sceneTarget: sc.target,
        onSelect: () => {
          onOpenSceneExplorer(sc.target);
          setIsCatalogOpen(false);
        },
      });
    }

    // 2. Zabytki, Zamki i Pałace, Kultura, Ogrody, Parki, Polarne & Rafa
    for (const lm of LANDMARKS_DATA) {
      const cat = classifyLandmarkCategory(lm);
      const sceneTarget = getSceneTargetForLandmark(lm);
      const modelStatus = getLandmarkModelStatus(lm);
      const has3D = modelStatus === 'glb-verified' || modelStatus === 'procedural-biome';
      list.push({
        id: `lm-${lm.id}`,
        name: lm.name,
        subtitle: `${lm.city} · ${lm.country}`,
        searchIndex: normalizeSearchText(
          `${lm.name} ${lm.city} ${lm.country} ${lm.category} ${lm.architecturalStyle}`
        ),
        category: cat,
        flagOrIcon: (
          <span className="text-sm leading-none" title={lm.country}>
            {lm.flag}
          </span>
        ),
        has3DModel: has3D,
        hasScene3D: Boolean(sceneTarget),
        sceneTarget,
        onSelect: () => {
          onSelectLandmarkQuick(lm);
          setIsCatalogOpen(false);
        },
      });
    }

    // 3. Warstwy Natury (Szczyty, Pasma Górskie, Jeziora, Parki Wodne)
    for (const item of ALL_NATURE_GEOGRAPHY_DATA) {
      list.push({
        id: `nat-${item.id}`,
        name: item.name,
        subtitle: `${item.city} · ${item.country} · ${item.realHeightMeters}`,
        searchIndex: normalizeSearchText(
          `${item.name} ${item.city} ${item.country} ${item.mountainRangeName || ''} ${item.architecturalStyle}`
        ),
        category: 'NATURA',
        flagOrIcon:
          item.natureKind === 'peak' || item.natureKind === 'mountain-range' ? (
            <Mountain className="w-3.5 h-3.5 text-[#38bdf8]" />
          ) : item.natureKind === 'lake' ? (
            <Waves className="w-3.5 h-3.5 text-[#0ea5e9]" />
          ) : (
            <Trees className="w-3.5 h-3.5 text-[#10b981]" />
          ),
        has3DModel: true,
        hasScene3D: false,
        onSelect: () => {
          onSelectLandmarkQuick(item);
          setIsCatalogOpen(false);
        },
      });
    }

    // 4. Transport — Lotniska Świata (z wejściem do animacji lądowania 3D!)
    for (const ap of WORLD_AIRPORTS_CATALOG) {
      const target: SceneExplorerTarget = { mode: 'airport-landing', airport: ap };
      list.push({
        id: `ap-${ap.id}`,
        name: `${ap.name} (${ap.iata})`,
        subtitle: `${ap.city} · ${ap.country} · ${ap.icao}`,
        searchIndex: normalizeSearchText(
          `${ap.name} ${ap.city} ${ap.country} ${ap.iata} ${ap.icao} lotnisko port lotniczy`
        ),
        category: 'TRANSPORT',
        flagOrIcon: <PlaneLanding className="w-3.5 h-3.5 text-[#c4b5fd]" />,
        has3DModel: true,
        hasScene3D: true,
        sceneTarget: target,
        onSelect: () => {
          onSelectAirportQuick(ap);
          setIsCatalogOpen(false);
        },
      });
    }

    // 5. Transport — Porty Morskie (z wejściem do zatoki i doku 3D!)
    for (const sp of WORLD_SEAPORTS_CATALOG) {
      const target: SceneExplorerTarget = { mode: 'seaport-harbor', seaport: sp };
      list.push({
        id: `sp-${sp.id}`,
        name: `${sp.name} (${sp.locode})`,
        subtitle: `${sp.city} · ${sp.country} · ${sp.seaOrBay}`,
        searchIndex: normalizeSearchText(
          `${sp.name} ${sp.city} ${sp.country} ${sp.locode} ${sp.seaOrBay} port morski`
        ),
        category: 'TRANSPORT',
        flagOrIcon: <Anchor className="w-3.5 h-3.5 text-[#67e8f9]" />,
        has3DModel: true,
        hasScene3D: true,
        sceneTarget: target,
        onSelect: () => {
          onSelectSeaportQuick(sp);
          setIsCatalogOpen(false);
        },
      });
    }

    // 6. Transport — Dworce Kolejowe i KDP 3D
    for (const st of WORLD_RAIL_STATIONS) {
      list.push({
        id: `rail-${st.id}`,
        name: st.name,
        subtitle: `${st.city} · ${st.country} · ${st.connectedLines[0] || 'KDP'}`,
        searchIndex: normalizeSearchText(
          `${st.name} ${st.city} ${st.country} ${st.connectedLines.join(' ')} dworzec kolej pociag`
        ),
        category: 'TRANSPORT',
        flagOrIcon: <TrainFront className="w-3.5 h-3.5 text-[#22d3ee]" />,
        has3DModel: true,
        hasScene3D: false,
        onSelect: () => {
          onSelectRailStationQuick(st);
          setIsCatalogOpen(false);
        },
      });
    }

    // 7. Kontynenty, Arktyka i Antarktyda
    for (const c of CONTINENTS_DATA) {
      const isPolarRegion = c.id === 'arctic' || c.id === 'antarctica';
      const sceneTarget: SceneExplorerTarget | undefined =
        c.id === 'arctic'
          ? { mode: 'polar-station', region: 'arctic', placeName: 'Arktyka — Osada Polarna 3D' }
          : c.id === 'antarctica'
            ? { mode: 'polar-station', region: 'antarctica', placeName: 'Antarktyda — Stacja Arctowskiego' }
            : undefined;
      list.push({
        id: `cont-${c.id}`,
        name: c.name,
        subtitle: `${c.areaKm2} · ${c.tagline}`,
        searchIndex: normalizeSearchText(`${c.name} ${c.tagline} kontynent region`),
        category: isPolarRegion ? 'POLAR_OCEAN' : 'NATURA',
        flagOrIcon: <span className="text-sm leading-none">{c.emoji}</span>,
        has3DModel: false,
        hasScene3D: Boolean(sceneTarget),
        sceneTarget,
        onSelect: () => {
          onSelectContinentQuick(c.id);
          setIsCatalogOpen(false);
        },
      });
    }

    return list;
  }, [
    onOpenSceneExplorer,
    onSelectAirportQuick,
    onSelectContinentQuick,
    onSelectLandmarkQuick,
    onSelectRailStationQuick,
    onSelectSeaportQuick,
  ]);

  const normalizedQuery = useMemo(() => normalizeSearchText(catalogSearch.trim()), [catalogSearch]);

  // Liczniki per kategoria (z uwzględnieniem wyszukiwarki i filtra „Tylko ze sceną 3D”)
  const categoryCounts = useMemo(() => {
    const counts: Record<UnifiedCategoryId, number> = {
      ALL: 0,
      ZABYTKI: 0,
      ZAMKI: 0,
      NATURA: 0,
      KULTURA: 0,
      TRANSPORT: 0,
      POLAR_OCEAN: 0,
    };
    for (const item of allCatalogItems) {
      if (onlyScene3D && !item.hasScene3D) continue;
      if (normalizedQuery && !item.searchIndex.includes(normalizedQuery)) continue;
      counts.ALL++;
      counts[item.category]++;
    }
    return counts;
  }, [allCatalogItems, normalizedQuery, onlyScene3D]);

  const scene3DTotalCount = useMemo(
    () => allCatalogItems.filter((it) => it.hasScene3D).length,
    [allCatalogItems]
  );

  const filteredItems = useMemo(() => {
    return allCatalogItems.filter((item) => {
      if (activeCat !== 'ALL' && item.category !== activeCat) return false;
      if (onlyScene3D && !item.hasScene3D) return false;
      if (normalizedQuery && !item.searchIndex.includes(normalizedQuery)) return false;
      return true;
    });
  }, [allCatalogItems, activeCat, onlyScene3D, normalizedQuery]);

  const renderCategoryMiniIcon = (cat: UnifiedCategoryId) => {
    switch (cat) {
      case 'ZAMKI':
        return <Castle className="w-3 h-3 shrink-0" />;
      case 'ZABYTKI':
        return <Landmark className="w-3 h-3 shrink-0" />;
      case 'NATURA':
        return <Trees className="w-3 h-3 shrink-0" />;
      case 'KULTURA':
        return <BookOpen className="w-3 h-3 shrink-0" />;
      case 'TRANSPORT':
        return <Plane className="w-3 h-3 shrink-0" />;
      case 'POLAR_OCEAN':
        return <Snowflake className="w-3 h-3 shrink-0" />;
      default:
        return null;
    }
  };

  return (
    <div className="relative w-full shrink-0 pointer-events-auto">
      <header className="w-full flex items-center justify-between gap-2.5 px-4 py-2.5 rounded-full bg-[#000d10]/95 border border-[#d5d3d4]/20">
        {/* Lewa sekcja: Przycisk Hamburger Menu (Katalog Miejsc 3D) + Logo TerraVision. */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setIsCatalogOpen((prev) => !prev)}
            aria-label="Otwórz skategoryzowany katalog miejsc 3D"
            className={`h-8 px-3 rounded-full flex items-center gap-2 text-[11px] uppercase tracking-[0.04em] font-semibold transition-colors ${
              isCatalogOpen
                ? 'bg-[#8052ff] text-white'
                : 'bg-[#151623] hover:bg-[#8052ff] text-white border border-[#d5d3d4]/25'
            }`}
          >
            {isCatalogOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
            <span>Katalog 3D ({allCatalogItems.length})</span>
          </button>

          <div className="hidden sm:flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
              style={{
                background: 'linear-gradient(135deg, #8052ff 0%, #15846e 100%)',
              }}
            >
              <svg width="10" height="10" viewBox="0 0 12 12" fill="none">
                <path d="M6 1.5L10.8 10H1.2L6 1.5Z" stroke="#ffffff" strokeWidth="1.5" />
              </svg>
            </div>
            <span className="text-[18px] font-bold tracking-[-0.04em] text-white leading-none">
              TerraVision<span className="text-[#ffb829]">.</span>
            </span>
          </div>
        </div>

        {/* Środkowa sekcja: Pasek Szybkiej Nawigacji z przyciskami strzałek ‹ / › */}
        <div className="flex items-center gap-1 min-w-0 flex-1 max-w-[54vw]">
          <button
            onClick={() => scrollPresets('left')}
            aria-label="Przewiń menu w lewo"
            className="w-7 h-7 rounded-full bg-[#151623] hover:bg-white hover:text-[#000d10] text-white border border-[#d5d3d4]/25 flex items-center justify-center shrink-0 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <nav
            ref={scrollNavRef}
            className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 px-1 flex-1 min-w-0"
          >
            {QUICK_TELEPORT_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  onClick={() => onSelectPreset(preset)}
                  title={preset.description}
                  className={`px-3.5 py-1.5 rounded-full text-[11px] uppercase tracking-[0.025em] font-semibold whitespace-nowrap transition-colors shrink-0 ${
                    isActive
                      ? 'bg-[#8052ff] text-white'
                      : 'bg-transparent text-[#9a9a9a] hover:text-white border border-[#d5d3d4]/20 hover:border-white/50'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={() => scrollPresets('right')}
            aria-label="Przewiń menu w prawo"
            className="w-7 h-7 rounded-full bg-[#151623] hover:bg-white hover:text-[#000d10] text-white border border-[#d5d3d4]/25 flex items-center justify-center shrink-0 transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Prawa sekcja: Minimalistyczna Telemetria */}
        <div className="hidden lg:flex items-center gap-2.5 text-[11px] uppercase tracking-[0.04em] font-mono shrink-0">
          <div className="flex items-center gap-1">
            <span className="text-[#8e8e95]">FPS</span>
            <span className="text-white font-semibold">{telemetry.fps}</span>
          </div>

          <span className="text-[#d5d3d4]/25">/</span>

          <div className="flex items-center gap-1">
            <span className="text-[#8e8e95]">ZOOM</span>
            <span className="text-white font-semibold">{telemetry.zoom.toFixed(1)}</span>
            <span className="text-[#8e8e95]">({altitudeLabel})</span>
          </div>

          <span className="text-[#d5d3d4]/25">/</span>

          {studioMode === 'weather-ocean' ? (
            <>
              <div className="flex items-center gap-1">
                <span className="text-[#8e8e95]">WIATR</span>
                <span className="text-[#fde047] font-semibold">2400</span>
              </div>
              <span className="text-[#d5d3d4]/25">/</span>
              <div className="flex items-center gap-1">
                <span className="text-[#8e8e95]">NURTY</span>
                <span className="text-[#22d3ee] font-semibold">1600</span>
              </div>
              <span className="text-[#d5d3d4]/25">/</span>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1">
                <span className="text-[#8e8e95]">RUCH</span>
                <span className="text-[#ffb829] font-semibold">{telemetry.activeVehicles}</span>
              </div>

              <span className="text-[#d5d3d4]/25">/</span>

              <div className="flex items-center gap-1">
                <span className="text-[#8e8e95]">LOTY</span>
                <span className="text-white font-semibold">{telemetry.activeFlights}</span>
              </div>

              <span className="text-[#d5d3d4]/25">/</span>

              <div className="flex items-center gap-1">
                <span className="text-[#8e8e95]">STATKI</span>
                <span className="text-[#38bdf8] font-semibold">{telemetry.activeVessels}</span>
              </div>

              <span className="text-[#d5d3d4]/25">/</span>
            </>
          )}

          <div className="flex items-center gap-1">
            <span className="text-[#ffb829] font-semibold">
              {formatUtcMinutesToHHMM(utcMinutes)}
            </span>
            {isRealTime && (
              <span className="w-1.5 h-1.5 rounded-full bg-[#8052ff]" title="Czas rzeczywisty" />
            )}
          </div>
        </div>
      </header>

      {/* Przełącznik Trybów Studia 3D: [ Standard / Miasta ] <---> [ Pogoda & Ocean ] */}
      <div className="mt-2 flex justify-center pointer-events-none">
        <div className="pointer-events-auto inline-flex items-center p-1 rounded-full bg-[#060914]/90 backdrop-blur-2xl border border-white/20 shadow-[0_10px_30px_rgba(0,0,0,0.65)]">
          <button
            onClick={() => onChangeStudioMode('standard')}
            aria-pressed={studioMode === 'standard'}
            className={`px-4 py-1.5 rounded-full text-[11px] uppercase tracking-[0.03em] font-semibold flex items-center gap-2 transition-all duration-200 ${
              studioMode === 'standard'
                ? 'bg-[#8052ff] text-white shadow-[0_0_16px_rgba(128,82,255,0.45)]'
                : 'text-[#9a9a9a] hover:text-white'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5" />
            <span>Standard / Miasta</span>
          </button>

          <button
            onClick={() => onChangeStudioMode('weather-ocean')}
            aria-pressed={studioMode === 'weather-ocean'}
            className={`px-4 py-1.5 rounded-full text-[11px] uppercase tracking-[0.03em] font-semibold flex items-center gap-2 transition-all duration-200 ${
              studioMode === 'weather-ocean'
                ? 'bg-gradient-to-r from-[#0284c7] to-[#06b6d4] text-white shadow-[0_0_18px_rgba(34,211,238,0.45)]'
                : 'text-[#9a9a9a] hover:text-[#7dd3fc]'
            }`}
          >
            <Wind className="w-3.5 h-3.5" />
            <span>Pogoda &amp; Ocean (Wiatr i Nurty)</span>
          </button>
        </div>
      </div>

      {/* NOWE, KOMPAKTOWE MENU OBIEKTÓW (zakotwiczone po lewej — nie zasłania środka globu!) */}
      {isCatalogOpen && (
        <aside
          aria-label="Katalog obiektów 3D"
          className="absolute top-14 left-0 w-[470px] max-w-[92vw] max-h-[76vh] flex flex-col bg-[#0c0e1a]/96 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-[0_24px_60px_rgba(0,0,0,0.82)] z-50 overflow-hidden"
        >
          {/* Górny pasek: Wyszukiwarka + szybki toggle "Tylko ze sceną 3D" + zamknięcie */}
          <div className="p-3 border-b border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-[0.05em] text-white">
                  Atlas Obiektów
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white/10 text-[#ffb829]">
                  {filteredItems.length} / {allCatalogItems.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setOnlyScene3D((prev) => !prev)}
                  aria-pressed={onlyScene3D}
                  title="Pokaż wyłącznie miejsca z interaktywną sceną SceneExplorerMode"
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold flex items-center gap-1 transition-colors border ${
                    onlyScene3D
                      ? 'bg-[#ffb829] text-[#0b0d17] border-[#ffb829]'
                      : 'bg-[#151828] text-[#cbd5e1] border-white/15 hover:border-[#ffb829]/60'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>Tylko ze sceną 3D ({scene3DTotalCount})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsCatalogOpen(false)}
                  aria-label="Zamknij katalog"
                  className="w-6 h-6 rounded-full bg-white/5 hover:bg-white/15 text-[#94a3b8] hover:text-white flex items-center justify-center transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Pole wyszukiwania na żywo (bez rozróżniania wielkości liter i polskich znaków) */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="catalog-global-search"
                name="catalog-global-search"
                type="text"
                autoFocus
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Szukaj po nazwie, mieście lub kraju (np. Malbork, Książ, Japonia)..."
                className="w-full pl-8 pr-8 py-1.5 rounded-xl bg-[#050711] border border-white/15 text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#8052ff]"
              />
              {catalogSearch && (
                <button
                  type="button"
                  onClick={() => setCatalogSearch('')}
                  aria-label="Wyczyść wyszukiwanie"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94a3b8] hover:text-white"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Poziomy pasek pigułek kategorii (scrollowalny w jednej linii + liczniki) */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {CATEGORY_TABS.map((tab) => {
                const isActive = activeCat === tab.id;
                const count = categoryCounts[tab.id];
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveCat(tab.id)}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors shrink-0 border ${
                      isActive
                        ? 'bg-[#8052ff] text-white border-[#8052ff]'
                        : 'bg-[#141726] text-[#94a3b8] hover:text-white border-white/10 hover:border-white/30'
                    }`}
                  >
                    {renderCategoryMiniIcon(tab.id)}
                    <span>{tab.label}</span>
                    <span
                      className={`text-[9.5px] font-mono px-1 rounded ${
                        isActive ? 'bg-white/20 text-white' : 'bg-white/5 text-[#cbd5e1]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Kompaktowa, płynnie przewijana lista obiektów */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredItems.length === 0 ? (
              <div className="py-10 px-4 text-center space-y-2">
                <div className="text-xs font-semibold text-white">
                  Brak obiektów pasujących do wybranych filtrów
                </div>
                <div className="text-[11px] text-[#94a3b8]">
                  Spróbuj innej frazy lub przełącz kategorię na „Wszystkie”.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogSearch('');
                    setActiveCat('ALL');
                    setOnlyScene3D(false);
                  }}
                  className="mt-1 px-3 py-1 rounded-full bg-[#8052ff] text-white text-[11px] font-semibold hover:bg-[#6d3df5] transition-colors"
                >
                  Wyczyść filtry
                </button>
              </div>
            ) : (
              filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="group flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#131626]/70 hover:bg-[#1b2038] border border-transparent hover:border-[#8052ff]/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={item.onSelect}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                  >
                    <span className="w-6 h-6 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                      {item.flagOrIcon}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-semibold text-white group-hover:text-[#ffb829] truncate leading-tight transition-colors">
                        {item.name}
                      </div>
                      <div className="text-[10.5px] text-[#94a3b8] truncate leading-tight mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>

                  {/* Kompaktowe oznaczenia: 3D oraz bezpośredni skrót do Sceny */}
                  <div className="flex items-center gap-1 shrink-0">
                    {item.has3DModel && (
                      <span
                        title="Obiekt 3D na mapie"
                        className="px-1.5 py-0.5 rounded bg-[#8052ff]/20 border border-[#8052ff]/40 text-[#c4b5fd] text-[9px] font-mono font-bold uppercase"
                      >
                        3D
                      </span>
                    )}
                    {item.hasScene3D && item.sceneTarget && (
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          onOpenSceneExplorer(item.sceneTarget!);
                          setIsCatalogOpen(false);
                        }}
                        title="Wejdź bezpośrednio do interaktywnej sceny 3D"
                        className="px-1.5 py-0.5 rounded bg-[#ffb829]/20 hover:bg-[#ffb829] border border-[#ffb829]/45 text-[#ffb829] hover:text-[#0b0d17] text-[9px] font-mono font-bold uppercase transition-colors"
                      >
                        Scena
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>
      )}
    </div>
  );
};
