import React from 'react';
import {
  X,
  Wind,
  Waves,
  Thermometer,
  Compass,
  Navigation,
  Droplets,
  Gauge,
  Loader2,
} from 'lucide-react';
import { WeatherOceanPointTelemetry } from '../services/weatherOceanService';

interface WeatherPointCardProps {
  telemetry: WeatherOceanPointTelemetry | null;
  onClose: () => void;
}

function formatTempColor(tempC: number): string {
  if (tempC <= -10) return 'text-[#bae6fd]';
  if (tempC <= 2) return 'text-[#38bdf8]';
  if (tempC <= 18) return 'text-[#34d399]';
  if (tempC <= 28) return 'text-[#ffb829]';
  return 'text-[#fb7185]';
}

export const WeatherPointCard: React.FC<WeatherPointCardProps> = ({
  telemetry,
  onClose,
}) => {
  if (!telemetry) return null;

  const latLabel = `${Math.abs(telemetry.lat).toFixed(2)}° ${telemetry.lat >= 0 ? 'N' : 'S'}`;
  const lngLabel = `${Math.abs(telemetry.lng).toFixed(2)}° ${telemetry.lng >= 0 ? 'E' : 'W'}`;

  // Obrót strzałki pokazującej dokąd wieje wiatr (kierunek meteorologiczny to SKĄD wieje, więc przepływ to +180°)
  const windFlowRotation = (telemetry.windDirectionDeg + 180) % 360;

  return (
    <aside className="pointer-events-auto w-[415px] max-w-[calc(100vw-32px)] max-h-full flex flex-col bg-[#0f0f1c]/95 border border-[#38bdf8]/25 rounded-[24px] overflow-hidden shrink-0 ml-auto shadow-[0_20px_50px_rgba(0,0,0,0.75)]">
      {/* Nagłówek sondy meteorologicznej / oceanograficznej */}
      <div className="p-5 border-b border-[#d5d3d4]/15 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.04em] font-semibold">
              <span
                className={`px-2 py-0.5 rounded-full ${
                  telemetry.isOcean
                    ? 'bg-[#0284c7]/25 text-[#38bdf8] border border-[#38bdf8]/40'
                    : 'bg-[#bc7155]/25 text-[#ffb829] border border-[#ffb829]/40'
                }`}
              >
                {telemetry.isOcean ? 'AKWEN MORSKI / OCEAN' : 'OBSZAR KONTYNENTALNY'}
              </span>
              {telemetry.isLiveLoading && (
                <span className="flex items-center gap-1 text-[#7dd3fc]">
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Live API...
                </span>
              )}
            </div>

            <h2 className="mt-2 text-[22px] font-bold tracking-[-0.03em] text-white leading-tight">
              {telemetry.regionLabel}
              <span className="text-[#38bdf8]">.</span>
            </h2>

            <div className="mt-1 flex items-center gap-2 text-xs font-mono text-[#ffb829]">
              <span>
                {latLabel}, {lngLabel}
              </span>
              <span className="text-[#d5d3d4]/30">·</span>
              <span className="text-[#9a9a9a] font-sans text-[11px]">
                {telemetry.sourceLabel}
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Zamknij kartę pogodowo-oceaniczną"
            className="w-8 h-8 rounded-full bg-[#000d10] border border-[#d5d3d4]/20 flex items-center justify-center text-[#9a9a9a] hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Treść karty punktowej */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
        {/* Karta Termiczna: Temperatura Wody i Powietrza (styl Hyer Clay Ember / Ocean Cyan) */}
        <div
          className={`p-5 rounded-2xl text-white border ${
            telemetry.isOcean
              ? 'bg-gradient-to-br from-[#082f49] via-[#0c4a6e] to-[#0f172a] border-[#38bdf8]/35'
              : 'bg-[#bc7155] border-white/15'
          }`}
        >
          <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.04em] font-semibold text-white/85">
            <span>Profil Termiczny Punktu</span>
            <Thermometer className="w-4 h-4" />
          </div>

          <div className="mt-3 grid grid-cols-2 gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.04em] text-white/75">
                Temp. Powietrza (2m)
              </div>
              <div
                className={`mt-1 text-[34px] font-bold tracking-[-0.04em] leading-none ${
                  telemetry.isOcean ? formatTempColor(telemetry.airTempC) : 'text-white'
                }`}
              >
                {telemetry.airTempC > 0 ? `+${telemetry.airTempC}` : telemetry.airTempC}°C
              </div>
              <div className="mt-1 text-[11px] font-light text-white/80">
                Odczuwalna: {telemetry.apparentTempC > 0 ? `+${telemetry.apparentTempC}` : telemetry.apparentTempC}°C
              </div>
            </div>

            <div className="border-l border-white/20 pl-4">
              <div className="text-[10px] uppercase tracking-[0.04em] text-white/75">
                {telemetry.waterTempC !== null ? 'Temp. Wody (SST)' : 'Strefa Lądowa'}
              </div>
              {telemetry.waterTempC !== null ? (
                <>
                  <div className="mt-1 text-[34px] font-bold tracking-[-0.04em] leading-none text-[#7dd3fc]">
                    {telemetry.waterTempC > 0 ? `+${telemetry.waterTempC}` : telemetry.waterTempC}°C
                  </div>
                  <div className="mt-1 text-[11px] font-light text-[#bae6fd]">
                    Powierzchnia morza
                  </div>
                </>
              ) : (
                <>
                  <div className="mt-1 text-base font-bold text-white leading-snug">
                    Brak akwenu w punkcie
                  </div>
                  <div className="mt-1 text-[11px] font-light text-white/80">
                    Pomiar kontynentalny
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Sekcja Atmosfery: Prędkość i Kierunek Wiatru z kompasem wektorowym */}
        <div className="p-4 rounded-2xl bg-[#151623] border border-[#d5d3d4]/15 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
              <Wind className="w-4 h-4" />
              <span>Dynamika Wiatru (10 m n.p.m.)</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-mono text-white">
              {telemetry.beaufortScale} Bft · {telemetry.beaufortLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-[28px] font-bold tracking-[-0.03em] text-white font-mono">
                  {telemetry.windSpeedMs.toFixed(1)} m/s
                </span>
                <span className="text-xs font-semibold text-[#ffb829]">
                  {telemetry.windCardinal} ({telemetry.windDirectionDeg}°)
                </span>
              </div>
              <div className="text-xs font-light text-[#9a9a9a]">
                Prędkość w porywach ok. {telemetry.windSpeedKmh} km/h · Wieje z kierunku{' '}
                <strong className="text-white">{telemetry.windCardinal}</strong>
              </div>
            </div>

            {/* Róża kompasu wektora wiatru */}
            <div className="w-12 h-12 rounded-full bg-[#000d10] border border-[#d5d3d4]/25 flex items-center justify-center shrink-0 relative">
              <span className="absolute top-0.5 text-[7px] font-mono text-[#8e8e95]">N</span>
              <div
                style={{ transform: `rotate(${windFlowRotation}deg)` }}
                className="transition-transform duration-300"
              >
                <Navigation className="w-5 h-5 text-[#ffb829] fill-[#ffb829]/30" />
              </div>
            </div>
          </div>
        </div>

        {/* Sekcja Hydrosfery: Siła i Kierunek Prądu Morskiego + Wysokość Fali */}
        <div className="p-4 rounded-2xl bg-[#151623] border border-[#38bdf8]/25 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.04em] font-semibold text-[#38bdf8]">
              <Waves className="w-4 h-4" />
              <span>Nurty Wodne i Prądy Morskie</span>
            </div>
            {telemetry.waveHeightM !== null && (
              <span className="px-2 py-0.5 rounded-full bg-[#0284c7]/25 border border-[#38bdf8]/35 text-[10px] font-mono text-[#7dd3fc]">
                Fala: {telemetry.waveHeightM} m
              </span>
            )}
          </div>

          {telemetry.isOcean && telemetry.currentSpeedMs !== null ? (
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-[#7dd3fc]">
                  {telemetry.currentName}
                </div>
                <div className="flex items-baseline gap-2">
                  <span className="text-[26px] font-bold tracking-[-0.03em] text-white font-mono">
                    {telemetry.currentSpeedMs.toFixed(2)} m/s
                  </span>
                  <span className="text-xs font-semibold text-[#38bdf8]">
                    ({telemetry.currentSpeedKnots?.toFixed(2)} kn)
                  </span>
                </div>
                <div className="text-xs font-light text-[#9a9a9a]">
                  Kierunek przepływu nurtu:{' '}
                  <strong className="text-white">
                    {telemetry.currentCardinal} ({telemetry.currentDirectionDeg}°)
                  </strong>
                </div>
              </div>

              <div className="w-12 h-12 rounded-full bg-[#000d10] border border-[#38bdf8]/40 flex items-center justify-center shrink-0">
                <div
                  style={{ transform: `rotate(${telemetry.currentDirectionDeg ?? 0}deg)` }}
                  className="transition-transform duration-300"
                >
                  <Compass className="w-5 h-5 text-[#22d3ee]" />
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs font-light text-[#9a9a9a]">
              Punkt znajduje się na obszarze lądowym kontynentu — prąd oceaniczny nie występuje.
              Kliknij w dowolny ocean lub morze, aby zbadać Prąd Zatokowy, Kuro Siwo lub lokalne falowanie.
            </div>
          )}
        </div>

        {/* Parametry uzupełniające: Ciśnienie i Wilgotność */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded-xl bg-[#000d10]/80 border border-[#d5d3d4]/15">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              <Gauge className="w-3.5 h-3.5 text-[#ffb829]" />
              <span>Ciśnienie atmosferyczne</span>
            </div>
            <div className="mt-1 text-base font-bold text-white font-mono">
              {telemetry.pressureHpa} hPa
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#000d10]/80 border border-[#d5d3d4]/15">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              <Droplets className="w-3.5 h-3.5 text-[#38bdf8]" />
              <span>Wilgotność względna</span>
            </div>
            <div className="mt-1 text-base font-bold text-white font-mono">
              {telemetry.humidityPct}%
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
