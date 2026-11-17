import React, { useEffect, useState } from 'react';
import { X, TrainFront, ExternalLink, Loader2, MapPin, Gauge, Radio } from 'lucide-react';
import { ActiveRailTrain, RailStationDef } from '../config/railwaysData';
import { fetchTopicWikipediaSummary, SimpleWikiSummary } from '../services/wikipediaService';

interface RailStationCardProps {
  station: RailStationDef | null;
  train: ActiveRailTrain | null;
  onClose: () => void;
  onFocusStation?: (station: RailStationDef) => void;
}

export const RailStationCard: React.FC<RailStationCardProps> = ({
  station,
  train,
  onClose,
  onFocusStation,
}) => {
  const [wiki, setWiki] = useState<SimpleWikiSummary | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!station) {
      setWiki(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetchTopicWikipediaSummary(station.wikipediaTitle, station.name, station.fallbackSummary)
      .then((res) => {
        if (!cancelled) {
          setWiki(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setWiki(null);
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [station]);

  if (!station && !train) return null;

  return (
    <aside className="pointer-events-auto w-[400px] max-w-[calc(100vw-32px)] max-h-full flex flex-col bg-[#0f0f1c]/95 border border-[#22d3ee]/35 rounded-[24px] overflow-hidden shrink-0 ml-auto">
      <div className="p-5 border-b border-white/15 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[10.5px] uppercase tracking-[0.05em] font-semibold text-[#22d3ee] flex items-center gap-1.5">
              <TrainFront className="w-3.5 h-3.5" />
              <span>
                {station
                  ? `DWORZEC KOLEJOWY 3D · ${station.country.toUpperCase()} ${station.flag}`
                  : `POCIĄG 3D · ${train!.operator.toUpperCase()} ${train!.countryFlag}`}
              </span>
            </div>
            <h2 className="mt-1 text-[24px] font-bold tracking-[-0.03em] text-white leading-tight">
              {station ? station.name : train!.trainNumber}
              <span className="text-[#22d3ee]">.</span>
            </h2>
            <div className="mt-1 text-xs text-[#94a3b8]">
              {station ? `${station.city} · Otwarty ${station.openedYear}` : train!.corridorName}
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Zamknij kartę kolejową"
            className="w-8 h-8 rounded-full bg-[#000d10] border border-white/20 flex items-center justify-center text-[#9a9a9a] hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-4">
        {/* Wyraźne oznaczenie źródła danych: sieć mapowa vs symulacja ruchu */}
        <div className="px-3 py-2 rounded-xl bg-[#22d3ee]/10 border border-[#22d3ee]/30 text-[11px] text-[#a5f3fc] flex items-start gap-2">
          <Radio className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#22d3ee]" />
          <span>
            <strong className="text-white">Dane sieci:</strong> geografia linii OSM / Mapbox ·{' '}
            <strong className="text-white">Ruch pociągów:</strong> symulacja rozkładowa 3D (lokalne modele `.glb`).
          </span>
        </div>

        {station ? (
          <>
            <div className="relative w-full rounded-xl overflow-hidden bg-[#060914] border border-white/15 min-h-[160px] flex items-center justify-center">
              {loading ? (
                <div className="flex flex-col items-center gap-2 py-10 text-[#22d3ee]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-xs">Ładowanie z pl.wikipedia.org...</span>
                </div>
              ) : wiki?.imageUrl ? (
                <img
                  src={wiki.imageUrl}
                  alt={station.name}
                  className="w-full h-44 object-cover"
                />
              ) : (
                <div className="p-6 text-center text-xs text-[#94a3b8]">
                  Dworzec Kolejowy 3D — {station.name}
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="pt-2 border-t border-white/15">
                <div className="text-[10px] uppercase text-[#8e8e95]">Perony / Tory</div>
                <div className="text-xs font-bold text-white mt-0.5">{station.tracksCount} torów</div>
              </div>
              <div className="pt-2 border-t border-white/15">
                <div className="text-[10px] uppercase text-[#8e8e95]">Pasażerowie</div>
                <div className="text-xs font-bold text-[#22d3ee] mt-0.5">{station.annualPassengers}</div>
              </div>
              <div className="pt-2 border-t border-white/15">
                <div className="text-[10px] uppercase text-[#8e8e95]">Pozycja</div>
                <div className="text-[11px] font-mono text-[#ffb829] mt-0.5">
                  {station.lat.toFixed(2)}°, {station.lng.toFixed(2)}°
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10.5px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
                Kompendium Wiedzy (Wikipedia PL)
              </div>
              <p className="text-[13.5px] font-light text-[#cbd5e1] leading-relaxed">
                {wiki?.extract || station.fallbackSummary}
              </p>
            </div>

            <div className="space-y-1.5 pt-2 border-t border-white/15">
              <div className="text-[10.5px] uppercase tracking-[0.04em] font-semibold text-[#22d3ee]">
                Obsługiwane Linie Kolejowe
              </div>
              <div className="flex flex-wrap gap-1.5">
                {station.connectedLines.map((line) => (
                  <span
                    key={line}
                    className="px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/15 text-[11px] text-white"
                  >
                    {line}
                  </span>
                ))}
              </div>
            </div>

            {onFocusStation && (
              <button
                type="button"
                onClick={() => onFocusStation(station)}
                className="w-full py-2.5 px-4 rounded-full bg-gradient-to-r from-[#0891b2] to-[#8052ff] hover:brightness-110 text-white text-xs uppercase tracking-[0.04em] font-semibold flex items-center justify-center gap-2"
              >
                <MapPin className="w-4 h-4" />
                <span>Zbliż na Tory 3D i Dworzec (Zoom 16)</span>
              </button>
            )}

            <a
              href={
                wiki?.articleUrl ||
                `https://pl.wikipedia.org/wiki/${encodeURIComponent(station.wikipediaTitle)}`
              }
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2.5 px-4 rounded-full bg-[#151623] hover:bg-[#1e2235] border border-white/20 text-white text-xs uppercase tracking-[0.04em] font-semibold flex items-center justify-center gap-2"
            >
              <span>Pełny artykuł w Wikipedii PL</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </>
        ) : (
          train && (
            <>
              <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-[#151623] border border-white/15">
                <div>
                  <div className="text-[10px] uppercase text-[#8e8e95] flex items-center gap-1">
                    <Gauge className="w-3 h-3 text-[#22d3ee]" /> Prędkość trasy
                  </div>
                  <div className="text-lg font-mono font-bold text-white mt-0.5">
                    {train.speedKmh} km/h
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#8e8e95]">Kategoria składu</div>
                  <div className="text-xs font-semibold text-[#e879f9] mt-1">{train.categoryLabel}</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#8e8e95]">Kurs geograficzny</div>
                  <div className="text-xs font-mono text-[#ffb829] mt-0.5">{Math.round(train.headingDeg)}°</div>
                </div>
                <div>
                  <div className="text-[10px] uppercase text-[#8e8e95]">Postęp trasy</div>
                  <div className="text-xs font-mono text-white mt-0.5">{Math.round(train.progress * 100)}%</div>
                </div>
              </div>
              <p className="text-xs text-[#cbd5e1] leading-relaxed">
                Skład kolejowy złożony z lokalnych modeli <code className="text-[#22d3ee]">.glb</code> z pakietu{' '}
                <code className="text-[#22d3ee]">public/models/rail/</code>, poruszający się po korytarzu{' '}
                <strong className="text-white">{train.corridorName}</strong>.
              </p>
            </>
          )
        )}
      </div>
    </aside>
  );
};
