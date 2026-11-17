import React from 'react';
import { X, Users, Plane, Compass } from 'lucide-react';
import { FlightRecord } from '../services/flightRadarService';

interface FlightInfoCardProps {
  flight: FlightRecord | null;
  isFollowing: boolean;
  onClose: () => void;
  onToggleFollow: (flight: FlightRecord) => void;
  onOpenCockpit?: (flight: FlightRecord) => void;
}

export const FlightInfoCard: React.FC<FlightInfoCardProps> = ({
  flight,
  isFollowing,
  onClose,
  onToggleFollow,
  onOpenCockpit,
}) => {
  if (!flight) return null;

  const altitudeMeters = Math.round(flight.baroAltitude);
  const altitudeFeet = Math.round(flight.baroAltitude * 3.28084);
  const speedKmh = Math.round(flight.velocityMs * 3.6);
  const progressPercent = Math.round(flight.progress * 100);
  const occupancyPercent = Math.round(
    (flight.passengerCount / Math.max(1, flight.passengerCapacity)) * 100
  );

  return (
    <aside className="pointer-events-auto w-[400px] max-w-[calc(100vw-32px)] max-h-full flex flex-col bg-[#0f0f1c]/95 border border-[#d5d3d4]/20 rounded-[24px] overflow-hidden shrink-0 ml-auto">
      {/* Nagłówek karty lotu w stylu Hyer Aviation */}
      <div className="p-5 border-b border-[#d5d3d4]/15 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
              {flight.airlineName} · ICAO {flight.icao24.toUpperCase()}
            </div>
            <h2 className="mt-1 text-[34px] font-bold tracking-[-0.04em] text-white leading-none">
              {flight.callsign}
              <span className="text-[#ffb829]">.</span>
            </h2>
            <div className="mt-1.5 text-xs font-light text-[#bdbdbd]">
              Model maszyny: <strong className="font-semibold text-white">{flight.aircraftModel}</strong>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Zamknij kartę samolotu"
            className="w-8 h-8 rounded-full bg-[#000d10] border border-[#d5d3d4]/20 flex items-center justify-center text-[#9a9a9a] hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
        {/* Trasa Skąd -> Dokąd (Hyer Aviation Route Display) */}
        <div className="p-4 bg-[#151623] rounded-2xl border border-[#d5d3d4]/15">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
                Wylot (Skąd)
              </div>
              <div className="text-[28px] font-bold tracking-[-0.03em] text-white leading-tight">
                {flight.originHub.code}
              </div>
              <div className="text-xs font-semibold text-[#ffb829]">
                {flight.originHub.city}
              </div>
              <div className="text-[11px] font-light text-[#8e8e95]">
                {flight.originHub.name}
              </div>
            </div>

            <div className="flex-1 px-4 flex flex-col items-center">
              <Plane className="w-4 h-4 text-white mb-1.5" />
              <div className="w-full h-1 bg-[#000d10] rounded-full overflow-hidden">
                <div
                  style={{ width: `${progressPercent}%` }}
                  className="h-full bg-[#ffb829]"
                />
              </div>
              <div className="mt-1 text-[10px] font-mono text-[#9a9a9a]">
                {progressPercent}% trasy · {Math.round(flight.trueTrack)}°
              </div>
            </div>

            <div className="text-right">
              <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
                Przylot (Dokąd)
              </div>
              <div className="text-[28px] font-bold tracking-[-0.03em] text-white leading-tight">
                {flight.destinationHub.code}
              </div>
              <div className="text-xs font-semibold text-[#ffb829]">
                {flight.destinationHub.city}
              </div>
              <div className="text-[11px] font-light text-[#8e8e95]">
                {flight.destinationHub.name}
              </div>
            </div>
          </div>
        </div>

        {/* Wyróżniona Karta Pasażerów i Linii Lotniczej w kolorze Clay Ember (#bc7155, 0px radius — Hyer Featured Clay Card) */}
        <div className="bg-[#bc7155] text-white p-5 rounded-none">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-[0.04em] font-semibold text-white/85">
              Pokład &amp; Liczba Pasażerów
            </span>
            <Users className="w-4 h-4 text-white" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[32px] font-bold tracking-[-0.03em] leading-none">
              {flight.passengerCount}
            </span>
            <span className="text-sm font-light text-white/85">
              / {flight.passengerCapacity} pasażerów ({occupancyPercent}% miejsc)
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-white/25 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-white/75 font-light block">Linia lotnicza:</span>
              <strong className="font-bold">{flight.airlineName}</strong>
            </div>
            <div>
              <span className="text-white/75 font-light block">Model samolotu:</span>
              <strong className="font-bold">{flight.aircraftModel}</strong>
            </div>
          </div>
        </div>

        {/* Telemetria lotu w siatce Hyer Feature Block (1px #d5d3d4 hairlines) */}
        <div className="grid grid-cols-2 gap-4">
          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Pułap przelotowy
            </div>
            <div className="mt-1 text-base font-bold text-white font-mono">
              {altitudeMeters.toLocaleString('pl-PL')} m
            </div>
            <div className="text-xs font-light text-[#ffb829]">
              {altitudeFeet.toLocaleString('pl-PL')} ft
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Prędkość przelotowa
            </div>
            <div className="mt-1 text-base font-bold text-white font-mono">
              {speedKmh} km/h
            </div>
            <div className="text-xs font-light text-[#bdbdbd]">
              Mach {(speedKmh / 1062).toFixed(2)}
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Kraj rejestracji
            </div>
            <div className="mt-1 text-xs font-bold text-white">
              {flight.originCountry}
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Wznoszenie / Opadanie
            </div>
            <div className="mt-1 text-xs font-bold text-white font-mono">
              {flight.verticalRate >= 0 ? '+' : ''}
              {flight.verticalRate.toFixed(1)} m/s
            </div>
          </div>
        </div>

        {/* Przycisk akcji głównej (Dala Electric Iris #8052ff Full Pill) */}
        <div className="space-y-2.5">
          <button
            onClick={() => onToggleFollow(flight)}
            className={`w-full py-3.5 px-5 rounded-full text-xs uppercase tracking-[0.04em] font-semibold transition-colors ${
              isFollowing
                ? 'bg-[#ffb829] text-[#000d10]'
                : 'bg-[#8052ff] hover:bg-[#6e3df0] text-white'
            }`}
          >
            {isFollowing
              ? 'Zatrzymaj śledzenie (Widok z kokpitu aktywny)'
              : 'Śledź na globie / Follow Plane'}
          </button>

          {onOpenCockpit && (
            <button
              type="button"
              onClick={() => onOpenCockpit(flight)}
              className="w-full py-3 px-5 rounded-full bg-[#151623] hover:bg-[#1e2235] border border-[#38bdf8]/45 text-white text-xs uppercase tracking-[0.04em] font-semibold transition-colors flex items-center justify-center gap-2"
            >
              <Compass className="w-4 h-4 text-[#38bdf8]" />
              <span>Wejdź do Kokpitu 3D &amp; Schematu Maszyny</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
