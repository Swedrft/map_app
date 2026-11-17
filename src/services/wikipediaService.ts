import { LandmarkData } from '../config/landmarksData';
import { NatureGeographyItem } from '../config/natureGeographyData';

export interface WikipediaSummaryResponse {
  title: string;
  displaytitle?: string;
  description?: string;
  extract: string;
  thumbnail?: {
    source: string;
    width: number;
    height: number;
  };
  originalimage?: {
    source: string;
    width: number;
    height: number;
  };
  coordinates?: {
    lat: number;
    lon: number;
  };
  content_urls?: {
    desktop?: {
      page: string;
    };
    mobile?: {
      page: string;
    };
  };
}

export interface EnrichedLandmarkWikiData {
  title: string;
  description: string;
  extract: string;
  imageUrl: string | null;
  highResImageUrl: string | null;
  articleUrl: string;
  coordinates: {
    lat: number;
    lon: number;
  };
  fetchedFromLiveApi: boolean;
}

const wikiCache = new Map<string, EnrichedLandmarkWikiData>();

export interface SimpleWikiSummary {
  title: string;
  extract: string;
  imageUrl: string | null;
  articleUrl: string;
}

const simpleWikiCache = new Map<string, SimpleWikiSummary>();

/**
 * Pobiera krótkie podsumowanie dowolnego hasła z polskiej Wikipedii REST v1 (z cache w pamięci),
 * używane m.in. po kliknięciu obiektów 3D (igloo, fauna, stacje polarne) w SceneExplorerMode.
 */
export async function fetchTopicWikipediaSummary(
  wikipediaTitle: string,
  fallbackTitle: string,
  fallbackExtract: string
): Promise<SimpleWikiSummary> {
  const cached = simpleWikiCache.get(wikipediaTitle);
  if (cached) return cached;

  const fallbackArticleUrl = `https://pl.wikipedia.org/wiki/${encodeURIComponent(wikipediaTitle)}`;
  try {
    const response = await fetch(
      `https://pl.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikipediaTitle)}`,
      { headers: { Accept: 'application/json; charset=utf-8' } }
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data: WikipediaSummaryResponse = await response.json();
    const res: SimpleWikiSummary = {
      title: data.title || fallbackTitle,
      extract: data.extract || fallbackExtract,
      imageUrl: data.thumbnail?.source || data.originalimage?.source || null,
      articleUrl: data.content_urls?.desktop?.page || fallbackArticleUrl,
    };
    simpleWikiCache.set(wikipediaTitle, res);
    return res;
  } catch {
    const res: SimpleWikiSummary = {
      title: fallbackTitle,
      extract: fallbackExtract,
      imageUrl: null,
      articleUrl: fallbackArticleUrl,
    };
    simpleWikiCache.set(wikipediaTitle, res);
    return res;
  }
}

export async function fetchLandmarkWikipediaSummary(
  landmark: LandmarkData | NatureGeographyItem
): Promise<EnrichedLandmarkWikiData> {
  const cached = wikiCache.get(landmark.wikipediaTitle);
  if (cached) {
    return cached;
  }

  const endpoint = `https://pl.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
    landmark.wikipediaTitle
  )}`;

  try {
    const response = await fetch(endpoint, {
      headers: {
        Accept: 'application/json; charset=utf-8',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data: WikipediaSummaryResponse = await response.json();

    const result: EnrichedLandmarkWikiData = {
      title: data.title || landmark.name,
      description: data.description || `${landmark.architecturalStyle} • ${landmark.city}, ${landmark.country}`,
      extract: data.extract || landmark.fallbackSummary,
      imageUrl: data.thumbnail?.source || data.originalimage?.source || null,
      highResImageUrl: data.originalimage?.source || data.thumbnail?.source || null,
      articleUrl:
        data.content_urls?.desktop?.page ||
        `https://pl.wikipedia.org/wiki/${encodeURIComponent(landmark.wikipediaTitle)}`,
      coordinates: {
        lat: data.coordinates?.lat ?? landmark.lat,
        lon: data.coordinates?.lon ?? landmark.lng,
      },
      fetchedFromLiveApi: true,
    };

    wikiCache.set(landmark.wikipediaTitle, result);
    return result;
  } catch {
    const fallbackResult: EnrichedLandmarkWikiData = {
      title: landmark.name,
      description: `${landmark.architecturalStyle} • ${landmark.city}, ${landmark.country}`,
      extract: landmark.fallbackSummary,
      imageUrl: null,
      highResImageUrl: null,
      articleUrl: `https://pl.wikipedia.org/wiki/${encodeURIComponent(landmark.wikipediaTitle)}`,
      coordinates: {
        lat: landmark.lat,
        lon: landmark.lng,
      },
      fetchedFromLiveApi: false,
    };
    return fallbackResult;
  }
}
