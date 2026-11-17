import React, { useEffect, useState } from 'react';
import {
  X,
  PlaneLanding,
  Anchor,
  ExternalLink,
  Loader2,
  Ship,
  Navigation,
  Compass,
} from 'lucide-react';
import { WorldAirportItem, WorldSeaportItem } from '../config/airportsSeaportsData';
import { MaritimeVessel } from '../services/maritimeRadarService';
import { PlaceMiniPoll } from './PlaceMiniPoll';
import { SceneExplorerTarget } from './SceneExplorerMode';

interface PortAirportModalProps {
  airport: WorldAirportItem | null;
  seaport: WorldSeaportItem | null;
  fleetSnapshot: MaritimeVessel[];
  onClose: () => void;
  onEnterSceneExplorer: (target: SceneExplorerTarget) => void;
  onSelectConnectedVessel: (vessel: MaritimeVessel) => void;
}

interface WikiSummary {
  title: string;
  extract: string;
  imageUrl: string | null;
  articleUrl: string;
}

export const PortAirportModal: React.FC<PortAirportModalProps> = ({
  airport,
  seaport,
  fleetSnapshot,
  onClose,
  onEnterSceneExplorer,
  onSelectConnectedVessel,
}) => {
  const [wiki, setWiki] = useState<WikiSummary | null>(null);
  const [loadingWiki, setLoadingWiki] = useState(false);

  const activeItem = airport ?? seaport;

  useEffect(() => {
    if (!activeItem) {
      setWiki(null);
      return;
    }

    let cancelled = false;
    setLoadingWiki(true);
    const titleSlug = activeItem.wikipediaTitle;
    const fallbackSlug = activeItem.city.split('/')[0].trim().replace(/\s+/g, '_');

    const loadWikiSummary = async () => {
      for (const candidate of [titleSlug, fallbackSlug]) {
        try {
          const res = await fetch(
            `https://pl.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(candidate)}`,
            { headers: { Accept: 'application/json; charset=utf-8' } }
          );
          if (!res.ok) continue;
          const data = await res.json();
          if (cancelled) return;
          setWiki({
            title: data.title || activeItem.name,
            extract: data.extract || activeItem.fallbackSummary,
            imageUrl: data.originalimage?.source || data.thumbnail?.source || null,
            articleUrl:
              data.content_urls?.desktop?.page ||
              `https://pl.wikipedia.org/wiki/${encodeURIComponent(candidate)}`,
          });
          setLoadingWiki(false);
          return;
        } catch {
          // Próba kolejnego hasła
        }
      }
      if (!cancelled) {
        setWiki({
          title: activeItem.name,
          extract: activeItem.fallbackSummary,
          imageUrl: null,
          articleUrl: `https://pl.wikipedia.org/wiki/${encodeURIComponent(fallbackSlug)}`,
        });
        setLoadingWiki(false);
      }
    };

    void loadWikiSummary();

    return () => {
      cancelled = true;
    };
  }, [activeItem]);

  if (!activeItem) return null;

  const isAirport = activeItem.kind === 'airport';

  // Dla portu znajdź statki z naszej floty AIS obsługujące ten port lub pływające w promieniu akwenu
  const connectedVessels = !isAirport
    ? fleetSnapshot
        .filter((v) => {
          const portsStr = `${v.originPort} ${v.destinationPort}`.toLowerCase();
          return (
            seaport!.matchedCorridorKeywords.some((kw) => portsStr.includes(kw.toLowerCase())) ||
            Math.hypot(v.lng - seaport!.lng, v.lat - seaport!.lat) < 4.0
          );
        })
        .slice(0, 6)
    : [];

  return (
    <aside className="pointer-events-auto w-[420px] max-w-[calc(100vw-32px)] h-full max-h-full flex flex-col bg-[#0f0f1c]/95 backdrop-blur-xl border border-[#d5d3d4]/20 rounded-[24px] overflow-hidden shrink-0 ml-auto">
      {/* Nagłówek karty */}
      <div className="p-5 border-b border-[#d5d3d4]/15 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
              {isAirport
                ? `PORT LOTNICZY · ${airport!.iata} / ${airport!.icao}`
                : `PORT MORSKI (${seaport!.portType}) · ${seaport!.locode}`}
            </div>
            <h2 className="mt-1 text-[26px] font-normal tracking-[-0.04em] text-white leading-tight">
              {wiki?.title || activeItem.name}
              <span className="text-[#ffb829]">.</span>
            </h2>
            <div className="mt-1 text-xs font-light text-[#9a9a9a]">
              {activeItem.city}, {activeItem.country} {activeItem.flag}
              {!isAirport && ` · ${seaport!.seaOrBay}`}
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Zamknij kartę portu"
            className="w-8 h-8 rounded-full bg-[#000d10] border border-[#d5d3d4]/20 flex items-center justify-center text-[#9a9a9a] hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Przycisk wejścia do Trybu Eksploratora 3D */}
        <button
          type="button"
          onClick={() =>
            onEnterSceneExplorer(
              isAirport
                ? { mode: 'airport-landing', airport: airport! }
                : { mode: 'seaport-harbor', seaport: seaport! }
            )
          }
          className="mt-3.5 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#8052ff] to-[#6366f1] hover:from-[#8f67ff] hover:to-[#7578f8] text-white text-xs font-semibold uppercase tracking-[0.04em] flex items-center justify-center gap-2 shadow-lg transition-all"
        >
          {isAirport ? (
            <>
              <PlaneLanding className="w-4 h-4 text-[#ffb829]" />
              <span>Wejdź na Pas Startowy (Animacja Lądowania 3D)</span>
            </>
          ) : (
            <>
              <Anchor className="w-4 h-4 text-[#67e8f9]" />
              <span>Wejdź do Portu 3D (Nabrzeże &amp; Tor Podejścia)</span>
            </>
          )}
        </button>
      </div>

      {/* Przewijane szczegóły */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
        {/* Zdjęcie z Wikipedii */}
        <div className="relative w-full rounded-xl overflow-hidden bg-[#060914] border border-white/15 min-h-[172px] flex items-center justify-center">
          {loadingWiki ? (
            <div className="flex flex-col items-center gap-2 py-10 text-[#ffb829]">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-xs font-light">Ładowanie z pl.wikipedia.org...</span>
            </div>
          ) : wiki?.imageUrl ? (
            <div className="relative w-full h-44 overflow-hidden">
              <img
                src={wiki.imageUrl}
                alt={activeItem.name}
                className="w-full h-44 object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <span className="absolute bottom-2.5 left-3 px-2.5 py-0.5 rounded-full bg-black/70 border border-white/15 text-[10px] text-white/95 font-semibold">
                pl.wikipedia.org REST v1
              </span>
            </div>
          ) : (
            <div className="p-5 text-xs text-[#94a3b8]">
              {isAirport ? `${airport!.iata} — ${airport!.name}` : `${seaport!.locode} — ${seaport!.name}`}
            </div>
          )}
        </div>

        {/* Parametry kluczowe */}
        {isAirport ? (
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="pt-2 border-t border-white/15">
              <div className="text-[10px] uppercase text-[#8e8e95]">Elewacja pasa</div>
              <div className="mt-0.5 font-bold text-white">{airport!.elevationMeters} m n.p.m.</div>
            </div>
            <div className="pt-2 border-t border-white/15">
              <div className="text-[10px] uppercase text-[#8e8e95]">Pasy główne</div>
              <div className="mt-0.5 font-bold text-[#ffb829]">{airport!.runways.length} pasy 3D</div>
            </div>
            <div className="pt-2 border-t border-white/15">
              <div className="text-[10px] uppercase text-[#8e8e95]">Ruch roczny</div>
              <div className="mt-0.5 font-bold text-white">{airport!.annualPassengers.replace('ok. ', '')}</div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="pt-2 border-t border-white/15">
              <div className="text-[10px] uppercase text-[#8e8e95]">Zanurzenie</div>
              <div className="mt-0.5 font-bold text-[#38bdf8]">{seaport!.maxDraftMeters.toFixed(1)} m</div>
            </div>
            <div className="pt-2 border-t border-white/15">
              <div className="text-[10px] uppercase text-[#8e8e95]">Nabrzeża</div>
              <div className="mt-0.5 font-bold text-white">{seaport!.berthsCount} kei</div>
            </div>
            <div className="pt-2 border-t border-white/15">
              <div className="text-[10px] uppercase text-[#8e8e95]">Typ portu</div>
              <div className="mt-0.5 font-bold text-[#ffb829]">{seaport!.portType}</div>
            </div>
          </div>
        )}

        {/* Lista pasów startowych LUB powiązane statki AIS */}
        {isAirport ? (
          <div className="p-3.5 rounded-xl bg-[#151623] border border-white/15 space-y-2">
            <div className="text-[10px] uppercase tracking-[0.04em] font-semibold text-[#38bdf8] flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" /> Drogi Startowe i Oświetlenie Nawigacyjne
            </div>
            {airport!.runways.map((rw) => (
              <div
                key={rw.id}
                className="flex items-center justify-between text-xs py-1.5 border-b border-white/10 last:border-0"
              >
                <span className="font-mono font-bold text-white">RWY {rw.designator}</span>
                <span className="text-[#94a3b8]">
                  {rw.lengthMeters.toLocaleString('pl-PL')} × {rw.widthMeters} m · HDG {rw.headingDeg}°
                </span>
              </div>
            ))}
            <p className="text-[11px] text-[#cbd5e1] pt-1">{airport!.terminalsSummary}</p>
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-[#151623] border border-[#06b6d4]/30 space-y-2">
            <div className="text-[10px] uppercase tracking-[0.04em] font-semibold text-[#67e8f9] flex items-center gap-1.5">
              <Ship className="w-3.5 h-3.5" /> Powiązane Statki i Szlaki AIS ({connectedVessels.length})
            </div>
            {connectedVessels.length > 0 ? (
              <div className="space-y-1.5">
                {connectedVessels.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectConnectedVessel(v)}
                    className="w-full text-left px-2.5 py-2 rounded-lg bg-[#0b1220] hover:bg-[#131d33] border border-white/10 hover:border-[#38bdf8]/60 transition-colors flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {v.flag} {v.name}
                      </div>
                      <div className="text-[10px] text-[#94a3b8] truncate">
                        {v.originPort} → {v.destinationPort}
                      </div>
                    </div>
                    <Navigation className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-xs text-[#94a3b8]">
                Główny wolumen: {seaport!.annualVolume}
              </div>
            )}
          </div>
        )}

        {/* Opis encyklopedyczny i ciekawostki */}
        <div className="space-y-2">
          <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
            Kompendium Informacji
          </div>
          <p className="text-xs text-[#d5d3d4] leading-relaxed">
            {wiki?.extract || activeItem.fallbackSummary}
          </p>
          <ul className="space-y-1.5 pt-1">
            {activeItem.highlights.map((h, i) => (
              <li key={i} className="text-[11.5px] text-[#bdbdbd] flex items-start gap-2">
                <span className="text-[#ffb829] mt-0.5">•</span>
                <span>{h}</span>
              </li>
            ))}
          </ul>
          {wiki?.articleUrl && (
            <a
              href={wiki.articleUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-[#38bdf8] hover:underline pt-1"
            >
              <span>Pełny artykuł na pl.wikipedia.org</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        {/* Interaktywna mini-ankieta miejsca */}
        <PlaceMiniPoll
          placeId={activeItem.id}
          placeName={isAirport ? airport!.iata : seaport!.city}
          promptQuestion={
            isAirport
              ? 'Jak oceniasz to lotnisko i jego podejście do lądowania?'
              : 'Jak oceniasz znaczenie tego portu morskiego?'
          }
          options={
            isAirport
              ? [
                  { id: 'runways', label: 'Świetna infrastruktura i oświetlenie pasów' },
                  { id: 'architecture', label: 'Imponujący terminal i architektura' },
                  { id: 'spotter', label: 'Topowe podejście spotterskie' },
                ]
              : [
                  { id: 'scale', label: 'Gigantyczne nabrzeża i przeładunki' },
                  { id: 'routes', label: 'Kluczowe położenie na szlaku morskim' },
                  { id: 'harbor', label: 'Ciekawy akwen i wejście do portu' },
                ]
          }
        />
      </div>
    </aside>
  );
};
