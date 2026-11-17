import React, { useEffect, useState } from 'react';
import { X, ExternalLink, Loader2, Mountain, Waves, Trees, Compass } from 'lucide-react';
import {
  LANDMARKS_DATA,
  LandmarkData,
  getLandmarkModelStatus,
} from '../config/landmarksData';
import { PlaceMiniPoll } from './PlaceMiniPoll';
import { SceneExplorerTarget } from './SceneExplorerMode';
import {
  ALL_NATURE_GEOGRAPHY_DATA,
  NatureGeographyItem,
} from '../config/natureGeographyData';
import {
  EnrichedLandmarkWikiData,
  fetchLandmarkWikipediaSummary,
} from '../services/wikipediaService';

interface LandmarkModalProps {
  landmark: LandmarkData | NatureGeographyItem | null;
  onClose: () => void;
  onSelectLandmark: (landmark: LandmarkData | NatureGeographyItem) => void;
  onEnterSceneExplorer?: (target: SceneExplorerTarget) => void;
}

export const LandmarkModal: React.FC<LandmarkModalProps> = ({
  landmark,
  onClose,
  onSelectLandmark,
  onEnterSceneExplorer,
}) => {
  const [wikiData, setWikiData] = useState<EnrichedLandmarkWikiData | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!landmark) {
      setWikiData(null);
      return;
    }

    let cancelled = false;
    setIsLoading(true);

    fetchLandmarkWikipediaSummary(landmark).then((result) => {
      if (!cancelled) {
        setWikiData(result);
        setIsLoading(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [landmark]);

  if (!landmark) return null;

  const natureItem = 'natureKind' in landmark ? (landmark as NatureGeographyItem) : null;
  const modelStatus = natureItem ? 'procedural-biome' : getLandmarkModelStatus(landmark);

  const modelBadgeText = natureItem
    ? 'Makieta Natury 3D'
    : modelStatus === 'glb-verified'
      ? 'Model 3D GLB Aktywny'
      : modelStatus === 'procedural-biome'
        ? 'Biom / Makieta 3D Aktywna'
        : 'Fallback: Holograficzny Pin 3D';

  const modelBadgeClass = natureItem
    ? 'bg-[#10b981]/85 text-white'
    : modelStatus === 'glb-verified'
      ? 'bg-[#8052ff]/90 text-white'
      : modelStatus === 'procedural-biome'
        ? 'bg-[#10b981]/85 text-white'
        : 'bg-[#f59e0b]/90 text-[#0f172a]';

  const pollConfig = natureItem
    ? {
        promptQuestion: 'Co najbardziej przyciąga Cię w tym obiekcie przyrodniczym?',
        options: [
          { id: 'relief', label: 'Rzeźba terenu, skala i widok panoramiczny' },
          { id: 'ecosystem', label: 'Unikalny ekosystem i bioróżnorodność' },
          { id: 'expedition', label: 'Cel na wyprawę lub trekking na żywo' },
        ],
      }
    : landmark.category === 'Zamek / Pałac'
      ? {
          promptQuestion: 'Co najbardziej fascynuje Cię w tej twierdzy lub pałacu?',
          options: [
            { id: 'fortress', label: 'Architektura obronna, wieże i komnaty królewskie' },
            { id: 'history', label: 'Historia dynastii, legendy i skarby' },
            { id: 'visit-castle', label: 'Chcę zwiedzić ten zamek na żywo' },
          ],
        }
      : landmark.category === 'Ogród Świata'
      ? {
          promptQuestion: 'Który element tego ogrodu zachwyca najbardziej?',
          options: [
            { id: 'layout', label: 'Kompozycja krajobrazowa i osie widokowe' },
            { id: 'botany', label: 'Roślinność, woda i detale botaniczne' },
            { id: 'visit-garden', label: 'Chętnie odwiedzę ten ogród osobiście' },
          ],
        }
      : landmark.category === 'Formacja / Wyspa'
        ? {
            promptQuestion: 'Co robi tu największe wrażenie inżynieryjne?',
            options: [
              { id: 'hydro', label: 'Skala inżynierii morskiej i kształt archipelagu' },
              { id: 'urban', label: 'Układ urbanistyczny, kolejka i hotele' },
              { id: 'visit-dubai', label: 'Chcę zobaczyć panoramę z lotu ptaka na żywo' },
            ],
          }
        : landmark.category === 'Park Narodowy / Natura'
          ? {
              promptQuestion: 'Co najmocniej definiuje charakter tego parku?',
              options: [
                { id: 'wildlife', label: 'Dzika fauna i unikalne gatunki chronione' },
                { id: 'landscape', label: 'Krajobraz geologiczny i zbiorniki wodne' },
                { id: 'visit-park', label: 'Marzenie podróżnicze do odwiedzenia' },
              ],
            }
          : {
              promptQuestion: 'Co robi tu największe wrażenie?',
              options: [
                { id: 'architecture', label: 'Imponująca architektura, historia i skala' },
                { id: 'night-view', label: 'Świetna ekspozycja w widoku 3D i nocy' },
                { id: 'visit-bucket', label: 'Chcę odwiedzić to miejsce na żywo' },
              ],
            };

  const relatedItems: (LandmarkData | NatureGeographyItem)[] = natureItem
    ? ALL_NATURE_GEOGRAPHY_DATA.filter((n) => n.natureKind === natureItem.natureKind)
    : LANDMARKS_DATA.filter((l) => l.category === landmark.category);

  const badgeSubtitle = natureItem
    ? natureItem.natureKind === 'peak' || natureItem.natureKind === 'mountain-range'
      ? 'SZCZYTY I PASMA GÓRSKIE 3D'
      : natureItem.natureKind === 'lake'
        ? 'HYDROGRAFIA: JEZIORA I STAWY 3D'
        : 'CHRONIONY EKOSYSTEM WODNO-PARKOWY 3D'
    : landmark.category;

  return (
    <aside className="pointer-events-auto w-[420px] max-w-[calc(100vw-32px)] h-full max-h-full flex flex-col bg-[#0f0f1c]/95 border border-[#d5d3d4]/20 rounded-[24px] overflow-hidden shrink-0 ml-auto">
      {/* Nagłówek zabytku / szczytu górskiego / jeziora / parku narodowego */}
      <div className="p-5 border-b border-[#d5d3d4]/15 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
              {badgeSubtitle} · {landmark.city}, {landmark.country} {landmark.flag}
            </div>
            <h2 className="mt-1 text-[28px] font-normal tracking-[-0.04em] text-white leading-tight">
              {wikiData?.title || landmark.name}
              <span className="text-[#ffb829]">.</span>
            </h2>
            <div className="mt-1 text-[11px] font-light text-[#9a9a9a]">
              {landmark.unescoStatus}
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Zamknij kartę obiektu"
            className="w-8 h-8 rounded-full bg-[#000d10] border border-[#d5d3d4]/20 flex items-center justify-center text-[#9a9a9a] hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Pigułki przełączania obiektów z tej samej kategorii */}
        <div className="mt-3.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {relatedItems.map((lm) => {
            const active = lm.id === landmark.id;
            const isNat = 'natureKind' in lm;
            return (
              <button
                key={lm.id}
                onClick={() => onSelectLandmark(lm)}
                className={`px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.03em] font-semibold whitespace-nowrap transition-colors flex items-center gap-1.5 ${active
                    ? 'bg-[#8052ff] text-white'
                    : 'bg-transparent text-[#9a9a9a] border border-[#d5d3d4]/20 hover:text-white'
                  }`}
              >
                {isNat ? (
                  (lm as NatureGeographyItem).natureKind === 'peak' ||
                    (lm as NatureGeographyItem).natureKind === 'mountain-range' ? (
                    <Mountain className="w-3 h-3 text-[#38bdf8]" />
                  ) : (lm as NatureGeographyItem).natureKind === 'lake' ? (
                    <Waves className="w-3 h-3 text-[#38bdf8]" />
                  ) : (
                    <Trees className="w-3 h-3 text-[#10b981]" />
                  )
                ) : (
                  <span>{lm.badgeIcon}</span>
                )}
                <span>{lm.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Przewijana zawartość encyklopedyczno-orograficzna */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
        {/* Zdjęcie z polskiego REST API Wikipedii (Apple-style w-full h-48 object-cover rounded-xl z cieniem) */}
        <div className="relative w-full rounded-xl overflow-hidden bg-[#060914] border border-white/15 shadow-[0_14px_34px_rgba(0,0,0,0.78)] min-h-[192px] flex items-center justify-center">
          {isLoading ? (
            <div className="flex flex-col items-center gap-2 py-12 text-[#ffb829]">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span className="text-xs font-light">Ładowanie z pl.wikipedia.org...</span>
            </div>
          ) : wikiData?.highResImageUrl || wikiData?.imageUrl ? (
            <div className="relative w-full h-48 overflow-hidden rounded-xl">
              <img
                src={wikiData.highResImageUrl || wikiData.imageUrl || ''}
                alt={landmark.name}
                className="w-full h-48 object-cover object-center rounded-xl shadow-lg transition-transform duration-500 hover:scale-[1.02]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-transparent" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[10px] uppercase tracking-[0.04em]">
                <span className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-white/95 font-semibold shadow-md">
                  pl.wikipedia.org REST v1
                </span>
                <span
                  className={`px-2.5 py-1 rounded-full backdrop-blur-md border border-white/20 font-semibold shadow-md ${modelBadgeClass}`}
                >
                  {modelBadgeText}
                </span>
              </div>
            </div>
          ) : (
            <div className="p-6 text-center text-xs font-light text-[#8e8e95]">
              Znacznik 3D — {landmark.name}
            </div>
          )}
        </div>

        {/* Siatka parametrów (Wysokość n.p.m. / Wybitność / Pasmo lub Głębokość / Powierzchnia) */}
        <div className="grid grid-cols-3 gap-3">
          <div className="pt-2 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              {natureItem
                ? natureItem.natureKind === 'peak' || natureItem.natureKind === 'mountain-range'
                  ? 'Wysokość n.p.m.'
                  : 'Parametr Wodny'
                : 'Skala / Wymiar'}
            </div>
            <div className="mt-0.5 text-xs font-bold text-white">
              {landmark.realHeightMeters}
            </div>
          </div>

          <div className="pt-2 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              {natureItem?.prominenceMeters
                ? 'Wybitność (MDW)'
                : natureItem?.waterDepthMeters
                  ? 'Głębokość maks.'
                  : 'Chronologia'}
            </div>
            <div className="mt-0.5 text-xs font-bold text-white">
              {natureItem?.prominenceMeters ||
                natureItem?.waterDepthMeters ||
                landmark.yearBuilt}
            </div>
          </div>

          <div className="pt-2 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] text-[#8e8e95]">
              Współrzędne
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-[#ffb829]">
              {landmark.lat.toFixed(2)}°, {landmark.lng.toFixed(2)}°
            </div>
          </div>
        </div>

        {/* Dodatkowa karta Pasmo Górskie / Powierzchnia Akwenu dla obiektów natury */}
        {natureItem && (natureItem.mountainRangeName || natureItem.waterSurfaceArea) && (
          <div className="p-3.5 rounded-xl bg-[#151623] border border-[#38bdf8]/25 grid grid-cols-1 gap-1.5">
            {natureItem.mountainRangeName && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8e8e95] uppercase text-[10px] tracking-[0.04em]">
                  Pasmo górskie / Region:
                </span>
                <strong className="text-[#38bdf8] font-semibold text-right">
                  {natureItem.mountainRangeName}
                </strong>
              </div>
            )}
            {natureItem.waterSurfaceArea && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8e8e95] uppercase text-[10px] tracking-[0.04em]">
                  Akwen / Zlewnia wodna:
                </span>
                <strong className="text-[#10b981] font-semibold text-right">
                  {natureItem.waterSurfaceArea}
                </strong>
              </div>
            )}
          </div>
        )}

        {/* Opis encyklopedyczny (Dala light-weight body copy) */}
        <div className="pt-3 border-t border-[#d5d3d4]/25 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.04em]">
            <span className="font-semibold text-[#ffb829]">Kompendium Wiedzy (Wikipedia PL)</span>
            <span className="text-[#8e8e95] truncate max-w-[175px]">{landmark.architecturalStyle}</span>
          </div>
          <p className="text-[14px] font-light text-[#bdbdbd] leading-[1.61]">
            {wikiData?.extract || landmark.fallbackSummary}
          </p>
        </div>

        {/* Wyróżniona Karta Orografii / Hydrologii / Architektury w kolorze Clay Ember (#bc7155, 0px radius) */}
        <div className="bg-[#bc7155] text-white p-5 rounded-none space-y-2.5">
          <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-white/85">
            {landmark.category === 'Park Narodowy / Natura'
              ? 'Orografia, Hydrologia i Struktura Ekosystemu'
              : landmark.category === 'Zamek / Pałac'
                ? 'Fortyfikacje, Architektura Rezydencjonalna i Układ Zamku'
                : landmark.category === 'Ogród Świata'
                  ? 'Kompozycja Ogrodowa, Botanika i Układ Przestrzenny'
                  : landmark.category === 'Formacja / Wyspa'
                    ? 'Inżynieria Morska i Układ Przestrzenny'
                    : 'Inżynieria, Konstrukcja i Materiały'}
          </div>
          <p className="text-xs font-light text-white leading-[1.6]">
            {landmark.architectureOrEcologyDetails}
          </p>
        </div>

        {/* Fauna / Przyroda lub Zbiory Muzealne */}
        <div className="pt-3 border-t border-[#d5d3d4]/25 space-y-2">
          <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
            {landmark.category === 'Park Narodowy / Natura'
              ? 'Fauna, Flora Piętrowa i Bioróżnorodność'
              : landmark.category === 'Zamek / Pałac'
                ? 'Skarby, Komnaty Królewskie i Otoczenie'
                : landmark.category === 'Ogród Świata'
                  ? 'Kolekcje Botaniczne, Woda i Rzeźba Krajobrazowa'
                  : landmark.category === 'Formacja / Wyspa'
                    ? 'Infrastruktura, Laguna i Atrakcje Archipelagu'
                    : landmark.category === 'Muzeum'
                      ? 'Najważniejsze Dzieła i Kolekcje'
                      : 'Detale Architektoniczne i Otoczenie Przyrodnicze'}
          </div>
          <p className="text-[13px] font-light text-white leading-[1.6]">
            {landmark.wildlifeOrCollections}
          </p>
        </div>

        {/* Kluczowe Fakty Historyczne i Naukowe */}
        <div className="pt-3 border-t border-[#d5d3d4]/25 space-y-2.5">
          <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
            Fakty Historyczne &amp; Naukowe
          </div>
          <ul className="space-y-2 text-[13px] font-light text-[#bdbdbd] leading-[1.6]">
            {landmark.historicalFacts.map((fact, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#ffb829] font-bold">·</span>
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        </div>

        {!natureItem && landmark.modelAttribution && (
          <div className="px-3 py-2 rounded-xl bg-white/[0.03] border border-white/10 text-[10.5px] text-[#94a3b8] leading-snug">
            Model 3D: <span className="text-[#e2e8f0]">{landmark.modelAttribution}</span>
          </div>
        )}

        {!natureItem && modelStatus !== 'glb-verified' && landmark.fallbackReason && (
          <div
            className={`px-3 py-2.5 rounded-xl border text-[11px] leading-relaxed ${
              modelStatus === 'holographic-pin-fallback'
                ? 'bg-[#f59e0b]/10 border-[#f59e0b]/35 text-[#fde68a]'
                : 'bg-[#10b981]/10 border-[#10b981]/30 text-[#a7f3d0]'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-1 text-[10px] uppercase tracking-[0.04em] font-semibold">
              <span>
                {modelStatus === 'holographic-pin-fallback'
                  ? 'Tryb Fallback (brak zweryfikowanego pliku .glb)'
                  : 'Dedykowany Biom / Makieta Proceduralna 3D'}
              </span>
              {landmark.wikidataQid && (
                <span className="font-mono opacity-80">{landmark.wikidataQid}</span>
              )}
            </div>
            <p className="text-white/85 font-light">{landmark.fallbackReason}</p>
          </div>
        )}

        {onEnterSceneExplorer &&
          (landmark.id === 'great-barrier-reef' ||
            landmark.id === 'serengeti-park' ||
            landmark.id === 'lake-baikal' ||
            landmark.id === 'kenrokuen-garden' ||
            landmark.id === 'arashiyama-bamboo' ||
            landmark.id === 'fushimi-inari-kyoto' ||
            landmark.id === 'kiyomizu-pagoda-kyoto' ||
            landmark.id === 'versailles-gardens' ||
            landmark.id === 'gardens-by-the-bay' ||
            landmark.id === 'bialowieza-park' ||
            landmark.id === 'yellowstone-park' ||
            landmark.id === 'banff-park' ||
            landmark.id === 'park-tatrzanski-aquatic' ||
            landmark.id === 'park-plitvice-aquatic' ||
            landmark.id === 'park-wigierski-aquatic' ||
            landmark.id === 'svalbard-vault' ||
            landmark.id === 'ilulissat-greenland' ||
            landmark.id === 'iqaluit-nunavut' ||
            landmark.id === 'arctowski-station') && (
            <button
              type="button"
              onClick={() => {
                if (landmark.id === 'great-barrier-reef') {
                  onEnterSceneExplorer({ mode: 'coral-reef' });
                } else if (landmark.id === 'serengeti-park') {
                  onEnterSceneExplorer({ mode: 'savanna' });
                } else if (landmark.id === 'lake-baikal') {
                  onEnterSceneExplorer({ mode: 'deep-sea' });
                } else if (
                  landmark.id === 'kenrokuen-garden' ||
                  landmark.id === 'arashiyama-bamboo' ||
                  landmark.id === 'fushimi-inari-kyoto' ||
                  landmark.id === 'kiyomizu-pagoda-kyoto'
                ) {
                  onEnterSceneExplorer({
                    mode: 'garden-park',
                    theme: 'japanese-garden',
                    placeName: landmark.name,
                  });
                } else if (landmark.id === 'versailles-gardens' || landmark.id === 'gardens-by-the-bay') {
                  onEnterSceneExplorer({
                    mode: 'garden-park',
                    theme: 'royal-garden',
                    placeName: landmark.name,
                  });
                } else if (
                  landmark.id === 'svalbard-vault' ||
                  landmark.id === 'ilulissat-greenland' ||
                  landmark.id === 'iqaluit-nunavut'
                ) {
                  onEnterSceneExplorer({
                    mode: 'polar-station',
                    region: 'arctic',
                    placeName: landmark.name,
                  });
                } else if (landmark.id === 'arctowski-station') {
                  onEnterSceneExplorer({
                    mode: 'polar-station',
                    region: 'antarctica',
                    placeName: landmark.name,
                  });
                } else {
                  onEnterSceneExplorer({
                    mode: 'garden-park',
                    theme: 'national-park',
                    placeName: landmark.name,
                  });
                }
              }}
              className="w-full py-3 px-4 rounded-full bg-gradient-to-r from-[#0284c7] to-[#8052ff] hover:brightness-110 text-white text-xs uppercase tracking-[0.04em] font-semibold transition-all flex items-center justify-center gap-2 shadow-lg"
            >
              <Compass className="w-4 h-4 text-[#ffb829]" />
              <span>
                {landmark.id === 'great-barrier-reef'
                  ? 'Zanurkuj w Rafie Koralowej 3D (SceneExplorer)'
                  : landmark.id === 'serengeti-park'
                    ? 'Wejdź na Sawannę 3D — Klikalne Zwierzęta'
                    : landmark.id === 'lake-baikal'
                      ? 'Eksploracja Głębin Oceanu — Rów Mariański 3D'
                      : landmark.id === 'kenrokuen-garden' ||
                          landmark.id === 'arashiyama-bamboo' ||
                          landmark.id === 'fushimi-inari-kyoto' ||
                          landmark.id === 'kiyomizu-pagoda-kyoto'
                        ? 'Wejdź do Ogrodu Japońskiego 3D (SceneExplorer)'
                        : landmark.id === 'versailles-gardens' || landmark.id === 'gardens-by-the-bay'
                          ? 'Spacer po Ogrodzie Królewskim 3D (SceneExplorer)'
                          : landmark.id === 'svalbard-vault' ||
                              landmark.id === 'ilulissat-greenland' ||
                              landmark.id === 'iqaluit-nunavut'
                            ? 'Wejdź do Strefy Arktycznej 3D — Igloo & Husky'
                            : landmark.id === 'arctowski-station'
                              ? 'Wejdź do Stacji Arctowskiego 3D (Antarktyda)'
                              : 'Wejdź do Parku Narodowego / Puszczy 3D (SceneExplorer)'}
              </span>
            </button>
          )}

        <PlaceMiniPoll
          placeId={landmark.id}
          placeName={landmark.name}
          promptQuestion={pollConfig.promptQuestion}
          options={pollConfig.options}
        />

        <a
          href={
            wikiData?.articleUrl ||
            `https://pl.wikipedia.org/wiki/${encodeURIComponent(landmark.wikipediaTitle)}`
          }
          target="_blank"
          rel="noopener noreferrer"
          className="w-full py-3 px-4 rounded-full bg-[#8052ff] hover:bg-[#6e3df0] text-white text-xs uppercase tracking-[0.04em] font-semibold transition-colors flex items-center justify-center gap-2"
        >
          <span>Otwórz pełny artykuł w polskiej Wikipedii</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
    </aside>
  );
};
