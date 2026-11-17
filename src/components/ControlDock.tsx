import React from 'react';
import {
  Mountain,
  Waves,
  Trees,
  Route,
  Car,
  Footprints,
  Plane,
  PlaneLanding,
  Ship,
  Anchor,
  TrainFront,
  Building,
  MapPin,
  Building2,
  Globe2,
  Sun,
  Orbit,
} from 'lucide-react';
import { LayerVisibilityState } from '../config/constants';
import { formatUtcMinutesToHHMM } from './TopTelemetryBar';

interface ControlDockProps {
  layers: LayerVisibilityState;
  onToggleLayer: (key: keyof LayerVisibilityState) => void;
  utcMinutes: number;
  isRealTime: boolean;
  onChangeUtcMinutes: (minutes: number) => void;
  onResetRealTime: () => void;
}

interface ToggleDef {
  key: keyof LayerVisibilityState;
  label: string;
  icon: React.ReactNode;
  accentColor: string;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  layers,
  onToggleLayer,
  utcMinutes,
  isRealTime,
  onChangeUtcMinutes,
  onResetRealTime,
}) => {
  const transportItems: ToggleDef[] = [
    { key: 'goldenRoads', label: 'Arterie', icon: <Route className="w-3 h-3" />, accentColor: 'text-[#ffb829]' },
    { key: 'streetTraffic', label: 'Auta 3D', icon: <Car className="w-3 h-3" />, accentColor: 'text-[#ffb829]' },
    { key: 'pedestrians', label: 'Piesi 3D', icon: <Footprints className="w-3 h-3" />, accentColor: 'text-[#10b981]' },
    { key: 'liveFlights', label: 'Loty', icon: <Plane className="w-3 h-3" />, accentColor: 'text-[#8052ff]' },
    { key: 'airports', label: 'Lotniska', icon: <PlaneLanding className="w-3 h-3" />, accentColor: 'text-[#c4b5fd]' },
    { key: 'liveMaritime', label: 'Statki', icon: <Ship className="w-3 h-3" />, accentColor: 'text-[#38bdf8]' },
    { key: 'seaports', label: 'Porty', icon: <Anchor className="w-3 h-3" />, accentColor: 'text-[#67e8f9]' },
    { key: 'railways', label: 'Koleje', icon: <TrainFront className="w-3 h-3" />, accentColor: 'text-[#22d3ee]' },
    { key: 'railStations', label: 'Dworce', icon: <Building className="w-3 h-3" />, accentColor: 'text-[#e879f9]' },
  ];

  const natureItems: ToggleDef[] = [
    { key: 'mountainsPeaks', label: 'Szczyty', icon: <Mountain className="w-3 h-3" />, accentColor: 'text-[#38bdf8]' },
    { key: 'lakesWaters', label: 'Jeziora', icon: <Waves className="w-3 h-3" />, accentColor: 'text-[#0ea5e9]' },
    { key: 'parksEcosystems', label: 'Parki', icon: <Trees className="w-3 h-3" />, accentColor: 'text-[#10b981]' },
  ];

  const worldItems: ToggleDef[] = [
    { key: 'landmarks3D', label: 'Makiety 3D', icon: <MapPin className="w-3 h-3" />, accentColor: 'text-[#ffb829]' },
    { key: 'proceduralCities', label: 'Metropolie', icon: <Building2 className="w-3 h-3" />, accentColor: 'text-[#8052ff]' },
    { key: 'continentBorders', label: 'Granice', icon: <Globe2 className="w-3 h-3" />, accentColor: 'text-[#ffb829]' },
    { key: 'dayNightCycle', label: 'Słońce', icon: <Sun className="w-3 h-3" />, accentColor: 'text-[#ffb829]' },
    { key: 'autoRotateGlobe', label: 'Orbita', icon: <Orbit className="w-3 h-3" />, accentColor: 'text-[#8052ff]' },
  ];

  const renderGroup = (groupLabel: string, items: ToggleDef[]) => (
    <div className="flex flex-wrap items-center gap-1 px-2 py-1 rounded-xl bg-white/[0.03] border border-white/10">
      <span className="text-[9px] uppercase tracking-[0.06em] font-semibold text-[#64748b] px-1 hidden sm:inline">
        {groupLabel}
      </span>
      {items.map((item) => {
        const active = layers[item.key];
        return (
          <button
            key={item.key}
            onClick={() => onToggleLayer(item.key)}
            aria-pressed={active}
            className={`px-2 py-0.5 rounded-full text-[10px] uppercase tracking-[0.02em] font-semibold whitespace-nowrap transition-colors flex items-center gap-1 shrink-0 ${
              active
                ? 'bg-white text-[#000d10]'
                : 'bg-transparent text-[#8e8e95] border border-white/15 hover:text-white hover:border-white/40'
            }`}
          >
            <span className={active ? 'text-[#8052ff]' : item.accentColor}>{item.icon}</span>
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <footer className="w-full shrink-0 pointer-events-auto flex flex-col 2xl:flex-row items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-[#000d10]/94 backdrop-blur-xl border border-[#d5d3d4]/20">
      {/* Lewa strona: Czas UTC / LIVE + Kompaktowa legenda arterii */}
      <div className="flex flex-wrap items-center gap-3 w-full 2xl:w-auto justify-between 2xl:justify-start shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-[10.5px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
            Oświetlenie
          </span>
          <span className="font-mono text-xs font-semibold text-white min-w-[66px]">
            {formatUtcMinutesToHHMM(utcMinutes)}
          </span>
          <input
            id="utc-solar-slider"
            name="utc-solar-slider"
            type="range"
            min={0}
            max={1439}
            value={Math.round(utcMinutes)}
            onChange={(e) => onChangeUtcMinutes(Number(e.target.value))}
            aria-label="Suwak czasu słonecznego UTC"
            className="w-28 sm:w-36 h-1.5 rounded-full appearance-none cursor-pointer bg-[#151623] accent-[#8052ff]"
          />
          <button
            onClick={onResetRealTime}
            className={`px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-[0.04em] font-semibold transition-colors ${
              isRealTime
                ? 'bg-[#8052ff] text-white'
                : 'border border-white/25 text-[#9a9a9a] hover:text-white'
            }`}
          >
            Live
          </button>
        </div>

        <div className="hidden xl:flex items-center gap-2 pl-2.5 border-l border-[#d5d3d4]/15 text-[9.5px] uppercase tracking-[0.03em] text-[#9a9a9a]">
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-[#FFD700] inline-block" /> Autostrady
          </span>
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-[#FF8C00] inline-block" /> Krajowe
          </span>
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-[#00B4D8] inline-block" /> Regionalne
          </span>
          <span className="flex items-center gap-1">
            <i className="w-1.5 h-1.5 rounded-full bg-white/60 inline-block" /> Ulice
          </span>
          <span className="flex items-center gap-1 text-[#67e8f9]">
            <i className="w-1.5 h-1.5 rounded-full bg-[#22d3ee] inline-block" /> Koleje
          </span>
        </div>
      </div>

      {/* Prawa strona: Pogrupowane kategorie warstw bez tłoku */}
      <div className="flex flex-wrap items-center justify-center 2xl:justify-end gap-1.5 w-full 2xl:w-auto">
        {renderGroup('Ruch', transportItems)}
        {renderGroup('Natura', natureItems)}
        {renderGroup('Świat 3D', worldItems)}
      </div>
    </footer>
  );
};
