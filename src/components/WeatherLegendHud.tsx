import React from 'react';
import { Flame, Wind, Waves, MousePointerClick } from 'lucide-react';
import { WeatherLayerSubVisibility } from '../layers/WeatherOcean3DLayer';

interface WeatherLegendHudProps {
  subVisibility: WeatherLayerSubVisibility;
  onToggleSubLayer: (key: keyof WeatherLayerSubVisibility) => void;
  onFocusWeatherRegion: (lng: number, lat: number, zoom: number, probePoint?: boolean) => void;
}

export const WeatherLegendHud: React.FC<WeatherLegendHudProps> = ({
  subVisibility,
  onToggleSubLayer,
  onFocusWeatherRegion,
}) => {
  return (
    <div className="pointer-events-auto self-end w-[355px] max-w-[calc(100vw-32px)] bg-[#060914]/88 backdrop-blur-2xl border border-white/15 rounded-[22px] p-4 space-y-3.5 shadow-[0_18px_45px_rgba(0,0,0,0.75)] shrink-0">
      {/* Nagłówek Weather & Ocean Studio */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-[10px] uppercase tracking-[0.05em] font-semibold text-[#38bdf8]">
            Weather &amp; Ocean Studio
          </div>
          <div className="text-xs font-bold text-white">
            Atmosfera, Prądy Morskie &amp; Pole Termiczne
          </div>
        </div>
        <span className="px-2 py-0.5 rounded-full bg-[#10b981]/20 border border-[#10b981]/40 text-[9.5px] uppercase tracking-[0.04em] font-semibold text-[#34d399]">
          3D Live
        </span>
      </div>

      {/* Skala Termiczna od -30°C do +45°C */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.04em] text-[#9a9a9a]">
          <span>Skala Temperatury Powietrza i Oceanów</span>
          <span className="font-mono text-white">-30°C → +45°C</span>
        </div>
        <div
          className="h-2.5 w-full rounded-full border border-white/20"
          style={{
            background:
              'linear-gradient(90deg, #0f172a 0%, #7dd3fc 18%, #06b6d4 35%, #10b981 54%, #facc15 72%, #f97316 86%, #dc2626 100%)',
          }}
        />
        <div className="flex items-center justify-between text-[10px] font-mono text-[#bdbdbd]">
          <span>-30°</span>
          <span>-10°</span>
          <span>0°</span>
          <span>+15°</span>
          <span>+30°</span>
          <span className="text-[#fb7185]">+45°C</span>
        </div>
      </div>

      {/* Niezależne przełączniki warstw pogodowych */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          onClick={() => onToggleSubLayer('heatmap')}
          className={`px-2 py-1.5 rounded-xl text-[10px] font-semibold flex flex-col items-center gap-1 transition-colors border ${
            subVisibility.heatmap
              ? 'bg-[#bc7155]/25 border-[#ffb829]/60 text-white'
              : 'bg-[#151623]/70 border-white/10 text-[#8e8e95] hover:text-white'
          }`}
        >
          <Flame className="w-3.5 h-3.5 text-[#ffb829]" />
          <span>Termika</span>
        </button>

        <button
          onClick={() => onToggleSubLayer('windParticles')}
          className={`px-2 py-1.5 rounded-xl text-[10px] font-semibold flex flex-col items-center gap-1 transition-colors border ${
            subVisibility.windParticles
              ? 'bg-[#8052ff]/25 border-[#8052ff]/70 text-white'
              : 'bg-[#151623]/70 border-white/10 text-[#8e8e95] hover:text-white'
          }`}
        >
          <Wind className="w-3.5 h-3.5 text-[#e0f2fe]" />
          <span>Wiatr 3D</span>
        </button>

        <button
          onClick={() => onToggleSubLayer('oceanCurrents')}
          className={`px-2 py-1.5 rounded-xl text-[10px] font-semibold flex flex-col items-center gap-1 transition-colors border ${
            subVisibility.oceanCurrents
              ? 'bg-[#0284c7]/30 border-[#38bdf8]/70 text-white'
              : 'bg-[#151623]/70 border-white/10 text-[#8e8e95] hover:text-white'
          }`}
        >
          <Waves className="w-3.5 h-3.5 text-[#22d3ee]" />
          <span>Nurty Wód</span>
        </button>
      </div>

      {/* Szybkie strefy meteorologiczne i oceanograficzne */}
      <div className="pt-2 border-t border-white/10 space-y-1.5">
        <div className="text-[9.5px] uppercase tracking-[0.04em] text-[#8e8e95]">
          Szybki podgląd prądów i układów barycznych:
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'Golfstrom (Atlantyk)', lng: -56.0, lat: 41.0, zoom: 3.1 },
            { label: 'Niż Islandzki', lng: -32.0, lat: 59.5, zoom: 3.2 },
            { label: 'Kuro Siwo (Japonia)', lng: 136.5, lat: 33.0, zoom: 3.2 },
            { label: 'Polska i Europa', lng: 19.0, lat: 52.0, zoom: 3.8 },
          ].map((preset) => (
            <button
              key={preset.label}
              onClick={() => onFocusWeatherRegion(preset.lng, preset.lat, preset.zoom, true)}
              className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-[#38bdf8]/25 border border-white/15 hover:border-[#38bdf8]/60 text-[10px] font-medium text-white transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* Instrukcja sondy punktowej */}
      <div className="flex items-center gap-2 text-[10.5px] font-light text-[#7dd3fc] pt-1">
        <MousePointerClick className="w-3.5 h-3.5 shrink-0" />
        <span>Kliknij dowolny punkt oceanu lub lądu po dane Live Open-Meteo</span>
      </div>
    </div>
  );
};
