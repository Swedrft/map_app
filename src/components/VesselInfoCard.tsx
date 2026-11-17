import React from 'react';
import { X, Ship, Anchor, Users } from 'lucide-react';
import { MaritimeVessel } from '../services/maritimeRadarService';

interface VesselInfoCardProps {
  vessel: MaritimeVessel | null;
  onClose: () => void;
  onOpenDeckWalkthrough?: (vessel: MaritimeVessel) => void;
}

export const VesselInfoCard: React.FC<VesselInfoCardProps> = ({
  vessel,
  onClose,
  onOpenDeckWalkthrough,
}) => {
  if (!vessel) return null;

  const progressPercent = Math.round(vessel.progress * 100);
  const occupancyPercent = Math.round(
    (vessel.passengerCount / Math.max(1, vessel.passengerCapacity)) * 100
  );

  return (
    <aside className="pointer-events-auto w-[410px] max-w-[calc(100vw-32px)] max-h-full flex flex-col bg-[#0f0f1c]/95 border border-[#d5d3d4]/20 rounded-[24px] overflow-hidden shrink-0 ml-auto">
      {/* Nagłówek karty statku AIS w stylu Hyer × Dala */}
      <div className="p-5 border-b border-[#d5d3d4]/15 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#38bdf8]">
              AIS TRANSPONDER · MMSI {vessel.mmsi} · {vessel.imo}
            </div>
            <h2 className="mt-1 text-[28px] font-bold tracking-[-0.04em] text-white leading-tight">
              {vessel.name}
              <span className="text-[#ffb829]">.</span>
            </h2>
            <div className="mt-1.5 text-xs font-light text-[#bdbdbd]">
              Klasa jednostki: <strong className="font-semibold text-white">{vessel.vesselModel}</strong>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Zamknij kartę statku"
            className="w-8 h-8 rounded-full bg-[#000d10] border border-[#d5d3d4]/20 flex items-center justify-center text-[#9a9a9a] hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
        {/* Trasa Morska Port Wyjścia -> Port Docelowy */}
        <div className="p-4 bg-[#151623] rounded-2xl border border-[#d5d3d4]/15 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex-1">
              <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
                Port wyjścia (Skąd)
              </div>
              <div className="mt-0.5 text-sm font-bold text-white leading-snug">
                {vessel.originPort}
              </div>
            </div>

            <Ship className="w-5 h-5 text-[#38bdf8] shrink-0" />

            <div className="flex-1 text-right">
              <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
                Port docelowy (Dokąd)
              </div>
              <div className="mt-0.5 text-sm font-bold text-[#ffb829] leading-snug">
                {vessel.destinationPort}
              </div>
            </div>
          </div>

          <div>
            <div className="w-full h-1.5 bg-[#000d10] rounded-full overflow-hidden">
              <div
                style={{ width: `${progressPercent}%` }}
                className="h-full bg-[#38bdf8]"
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono text-[#9a9a9a]">
              <span>Postęp szlaku: {progressPercent}%</span>
              <span>Kurs AIS: {Math.round(vessel.heading)}°</span>
            </div>
          </div>
        </div>

        {/* Wyróżniona Karta Załogi / Pasażerów i Ładunku (Hyer Clay Ember 0px Card) */}
        <div className="bg-[#bc7155] text-white p-5 rounded-none">
          <div className="flex items-center justify-between">
            <span className="text-[11px] uppercase tracking-[0.04em] font-semibold text-white/85">
              Pokład, Załoga &amp; Manifest Ładunkowy
            </span>
            <Users className="w-4 h-4 text-white" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-[30px] font-bold tracking-[-0.03em] leading-none">
              {vessel.passengerCount.toLocaleString('pl-PL')}
            </span>
            <span className="text-xs font-light text-white/85">
              / {vessel.passengerCapacity.toLocaleString('pl-PL')} osób na pokładzie ({occupancyPercent}%)
            </span>
          </div>
          <div className="mt-2.5 text-xs font-medium text-white/95 bg-black/20 px-3 py-2">
            {vessel.cargoSummary}
          </div>
          <div className="mt-3 pt-3 border-t border-white/25 grid grid-cols-2 gap-2 text-xs">
            <div>
              <span className="text-white/75 font-light block">Armator / Operator:</span>
              <strong className="font-bold">{vessel.operator}</strong>
            </div>
            <div>
              <span className="text-white/75 font-light block">Bandera &amp; Typ:</span>
              <strong className="font-bold">
                {vessel.flag} · {vessel.vesselType}
              </strong>
            </div>
          </div>
        </div>

        {/* Telemetria Nawigacyjna AIS */}
        <div className="grid grid-cols-2 gap-4">
          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Prędkość morska (SOG)
            </div>
            <div className="mt-1 text-base font-bold text-white font-mono">
              {vessel.speedKnots.toFixed(1)} kn
            </div>
            <div className="text-xs font-light text-[#38bdf8]">
              {vessel.speedKmh} km/h
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Wymiary kadłuba &amp; zanurzenie
            </div>
            <div className="mt-1 text-base font-bold text-white font-mono">
              LOA {vessel.lengthMeters} m
            </div>
            <div className="text-xs font-light text-[#ffb829]">
              Zanurzenie: {vessel.draughtMeters.toFixed(1)} m
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Pozycja GPS / AIS
            </div>
            <div className="mt-1 text-xs font-bold text-white font-mono">
              {vessel.lat.toFixed(4)}° N, {vessel.lng.toFixed(4)}° E
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Status nawigacyjny
            </div>
            <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#10b981]">
              <Anchor className="w-3.5 h-3.5" />
              W drodze na silniku
            </div>
          </div>
        </div>

        {onOpenDeckWalkthrough && (
          <button
            type="button"
            onClick={() => onOpenDeckWalkthrough(vessel)}
            className="w-full py-3 px-5 rounded-full bg-gradient-to-r from-[#0284c7] to-[#8052ff] hover:brightness-110 text-white text-xs uppercase tracking-[0.04em] font-semibold transition-all flex items-center justify-center gap-2"
          >
            <Ship className="w-4 h-4 text-[#ffb829]" />
            <span>Otwórz Rejs &amp; Widok Statku 3D</span>
          </button>
        )}
      </div>
    </aside>
  );
};
