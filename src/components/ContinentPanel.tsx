import React, { useEffect, useMemo, useState } from 'react';
import { X, Search, ChevronRight, ExternalLink, Loader2 } from 'lucide-react';
import {
  CONTINENTS_DATA,
  ContinentId,
  ContinentInfo,
  SubRegionInfo,
} from '../config/continentsData';

interface ContinentPanelProps {
  continent: ContinentInfo | null;
  activeSubRegion: SubRegionInfo | null;
  hoveredSubRegion: SubRegionInfo | null;
  onClose: () => void;
  onSelectContinent: (continentId: ContinentId) => void;
  onFlyToSubRegion: (subRegion: SubRegionInfo) => void;
}

interface SubRegionWikiSummary {
  title: string;
  extract: string;
  imageUrl: string | null;
  articleUrl: string;
}

export const ContinentPanel: React.FC<ContinentPanelProps> = ({
  continent,
  activeSubRegion,
  hoveredSubRegion,
  onClose,
  onSelectContinent,
  onFlyToSubRegion,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [subWiki, setSubWiki] = useState<SubRegionWikiSummary | null>(null);
  const [isSubWikiLoading, setIsSubWikiLoading] = useState(false);

  // Pobieraj na żywo z polskiej Wikipedii opis i zdjęcie dla dowolnego klikniętego państwa, stanu USA, wyspy lub regionu polarnego!
  useEffect(() => {
    if (!activeSubRegion) {
      setSubWiki(null);
      return;
    }

    let cancelled = false;
    setIsSubWikiLoading(true);
    const wikiTitle =
      activeSubRegion.wikipediaTitle || activeSubRegion.name.replace(/\s+\(.*\)/, '').replace(/\s+/g, '_');

    fetch(
      `https://pl.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`
    )
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (cancelled) return;
        setSubWiki({
          title: data.title || activeSubRegion.name,
          extract: data.extract || '',
          imageUrl: data.thumbnail?.source || data.originalimage?.source || null,
          articleUrl:
            data.content_urls?.desktop?.page ||
            `https://pl.wikipedia.org/wiki/${encodeURIComponent(wikiTitle)}`,
        });
        setIsSubWikiLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setSubWiki(null);
        setIsSubWikiLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeSubRegion]);

  const filteredSubRegions = useMemo(() => {
    if (!continent) return [];
    const q = searchQuery.trim().toLowerCase();
    return continent.subRegions.filter((s) => {
      const matchesCategory = categoryFilter === 'ALL' || s.category === categoryFilter;
      const matchesQuery =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.englishName.toLowerCase().includes(q) ||
        s.capital.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [continent, searchQuery, categoryFilter]);

  if (!continent) return null;

  return (
    <aside className="pointer-events-auto w-[410px] max-w-[calc(100vw-32px)] h-full max-h-full flex flex-col bg-[#0f0f1c]/95 border border-[#d5d3d4]/20 rounded-[24px] overflow-hidden shrink-0">
      {/* Górny nagłówek w stylu Dala / Hyer */}
      <div className="p-5 border-b border-[#d5d3d4]/15 shrink-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
              Atlas Geopolityki, Biomów i Fauny · 3D
            </div>
            <h2 className="mt-1 text-[30px] font-normal tracking-[-0.04em] text-white leading-none">
              {continent.name}
              <span className="text-[#ffb829]">.</span>
            </h2>
          </div>

          <button
            onClick={onClose}
            aria-label="Zamknij panel kontynentu"
            className="w-8 h-8 rounded-full bg-[#000d10] border border-[#d5d3d4]/20 flex items-center justify-center text-[#9a9a9a] hover:text-white transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="mt-2 text-[13px] font-light text-[#bdbdbd] leading-[1.5]">
          {continent.tagline}
        </p>

        {/* Pigułki przełączania 8 makroregionów (w tym Arktyka i Antarktyda) */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {CONTINENTS_DATA.map((c) => {
            const active = c.id === continent.id;
            return (
              <button
                key={c.id}
                onClick={() => {
                  setCategoryFilter('ALL');
                  onSelectContinent(c.id);
                }}
                className={`px-3 py-1 rounded-full text-[10px] uppercase tracking-[0.03em] font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#8052ff] text-white'
                    : 'bg-transparent text-[#9a9a9a] border border-[#d5d3d4]/20 hover:text-white'
                }`}
              >
                {c.emoji} {c.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Przewijana treść redakcyjna */}
      <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
        {/* Aktywny wskaźnik hovera z mapy */}
        {hoveredSubRegion && (
          <div className="p-3 bg-[#151623] border-l-2 border-[#ffb829] flex items-center justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
                Wskazany na mapie ({hoveredSubRegion.category}) — Kliknij po pełne dane
              </div>
              <div className="text-sm font-bold text-white">
                {hoveredSubRegion.flag} {hoveredSubRegion.name}
              </div>
              {hoveredSubRegion.wildlife && (
                <div className="text-[11px] font-light text-[#bdbdbd]">
                  Fauna: {hoveredSubRegion.wildlife}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Karta szczegółowa klikniętego na mapie Państwa / Stanu USA / Wyspy / Regionu Polarnego (Live Wikipedia PL) */}
        {activeSubRegion && (
          <div className="p-4 rounded-2xl bg-[#151623] border border-[#8052ff]/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
                Wybrany Region · {activeSubRegion.category}
              </span>
              <span className="text-base">{activeSubRegion.flag}</span>
            </div>

            <div className="text-lg font-bold text-white leading-tight">
              {subWiki?.title || activeSubRegion.name}
            </div>

            {isSubWikiLoading ? (
              <div className="flex items-center gap-2 text-xs text-[#ffb829] py-2">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Pobieranie informacji z pl.wikipedia.org...</span>
              </div>
            ) : (
              <>
                {subWiki?.imageUrl && (
                  <img
                    src={subWiki.imageUrl}
                    alt={activeSubRegion.name}
                    className="w-full h-36 object-cover rounded-xl border border-white/10"
                  />
                )}
                {subWiki?.extract && (
                  <p className="text-xs font-light text-[#bdbdbd] leading-[1.6]">
                    {subWiki.extract}
                  </p>
                )}
              </>
            )}

            {activeSubRegion.wildlife && (
              <div className="pt-2 border-t border-white/10 text-xs">
                <span className="text-[#ffb829] font-semibold">Fauna i zwierzęta: </span>
                <span className="text-white font-light">{activeSubRegion.wildlife}</span>
              </div>
            )}

            {subWiki?.articleUrl && (
              <a
                href={subWiki.articleUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#ffb829] hover:underline"
              >
                <span>Pełny artykuł o regionie w polskiej Wikipedii</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {/* Wyróżniony blok Clay Ember (#bc7155, 0px radius — wzorzec Hyer Featured Clay Card) */}
        <div className="bg-[#bc7155] text-white p-5 rounded-none">
          <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-white/80">
            Skala Geograficzna i Demografia
          </div>
          <div className="mt-2 grid grid-cols-2 gap-4">
            <div>
              <div className="text-[22px] font-bold tracking-[-0.03em] leading-tight">
                {continent.population}
              </div>
              <div className="mt-0.5 text-xs font-light text-white/85">Populacja</div>
            </div>
            <div>
              <div className="text-[22px] font-bold tracking-[-0.03em] leading-tight">
                {continent.areaKm2}
              </div>
              <div className="mt-0.5 text-xs font-light text-white/85">Powierzchnia</div>
            </div>
          </div>
          <div className="mt-3 pt-3 border-t border-white/25 flex items-center justify-between text-xs">
            <span className="font-light text-white/90">Gospodarka / Status:</span>
            <span className="font-bold">{continent.gdpNominal}</span>
          </div>
        </div>

        {/* Fauna i Zwierzęta Charakterystyczne (Nowa sekcja!) */}
        <div className="pt-3 border-t border-[#d5d3d4]/25 space-y-3">
          <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
            🦁 Świat Zwierząt (Fauna) i Bioróżnorodność
          </div>
          <div className="space-y-2.5">
            {continent.iconicWildlife.map((animal, idx) => (
              <div
                key={idx}
                className="p-3 rounded-2xl bg-[#151623] border border-[#d5d3d4]/15 space-y-1"
              >
                <div className="text-xs font-bold text-white">{animal.name}</div>
                <div className="text-[10px] uppercase tracking-[0.03em] text-[#ffb829]">
                  Siedlisko: {animal.habitat}
                </div>
                <p className="text-xs font-light text-[#bdbdbd] leading-[1.5]">
                  {animal.description}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Klimat i Biomy */}
        <div className="pt-3 border-t border-[#d5d3d4]/25 space-y-1.5">
          <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
            🌍 Klimat, Ekosystemy i Biomy
          </div>
          <p className="text-[13px] font-light text-[#bdbdbd] leading-[1.6]">
            {continent.climateAndBiomes}
          </p>
        </div>

        {/* Siatka Feature Block z liniami podziału 1px #d5d3d4 */}
        <div className="grid grid-cols-2 gap-4">
          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] font-semibold text-[#9a9a9a]">
              Najwyższy szczyt
            </div>
            <div className="mt-1 text-sm font-bold text-white leading-snug">
              {continent.highestPeak.name}
            </div>
            <div className="text-xs font-light text-[#ffb829]">
              {continent.highestPeak.elevation}
            </div>
            <div className="text-[11px] font-light text-[#8e8e95]">
              {continent.highestPeak.location}
            </div>
          </div>

          <div className="pt-2.5 border-t border-[#d5d3d4]/25">
            <div className="text-[10px] uppercase tracking-[0.04em] font-semibold text-[#9a9a9a]">
              Główny ośrodek / Baza
            </div>
            <div className="mt-1 text-sm font-bold text-white leading-snug">
              {continent.largestMetropolis.name}
            </div>
            <div className="text-xs font-light text-[#bdbdbd]">
              {continent.largestMetropolis.population}
            </div>
          </div>
        </div>

        {/* Ciekawostki i fakty o kontynencie */}
        <div className="pt-3 border-t border-[#d5d3d4]/25 space-y-2.5">
          <div className="text-[11px] uppercase tracking-[0.04em] font-semibold text-[#ffb829]">
            Kluczowe Fakty Geograficzne
          </div>
          <ul className="space-y-2 text-[13px] font-light text-[#bdbdbd] leading-[1.6]">
            {continent.funFacts.map((fact, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#ffb829] font-bold">·</span>
                <span>{fact}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Wyszukiwarka Państw, Wysp i Stanów USA */}
        <div className="pt-3 border-t border-[#d5d3d4]/25 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-[0.04em] font-semibold text-white">
              Państwa, Stany i Wyspy ({filteredSubRegions.length})
            </span>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#8e8e95] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="continent-subregion-search"
              name="continent-subregion-search"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Szukaj państwa, wyspy, stanu USA..."
              className="w-full pl-9 pr-3.5 py-2 rounded-full bg-[#000d10] border border-[#d5d3d4]/25 text-xs text-white placeholder-[#8e8e95] focus:outline-none focus:border-[#8052ff]"
            />
          </div>

          <div className="space-y-1.5">
            {filteredSubRegions.map((sub) => (
              <button
                key={sub.id}
                onClick={() => onFlyToSubRegion(sub)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#151623] hover:bg-[#000d10] border border-[#d5d3d4]/15 hover:border-[#ffb829]/60 transition-colors flex items-center justify-between text-left group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-base shrink-0">{sub.flag}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white truncate">
                        {sub.name}
                      </span>
                      <span className="text-[9px] uppercase tracking-[0.03em] text-[#ffb829]">
                        {sub.category}
                      </span>
                    </div>
                    <div className="text-[11px] font-light text-[#8e8e95] truncate">
                      {sub.capital} · {sub.population}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8e8e95] group-hover:text-[#ffb829] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
};
