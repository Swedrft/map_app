export const MAPBOX_ACCESS_TOKEN =
  import.meta.env.VITE_MAPBOX_ACCESS_TOKEN || '';

export const APP_CONFIG = {
  name: 'TerraVision.',
  subtitle: 'Apple Maps Globe & 3D World Studio',
  version: '4.1.0-HyerDala',
  mapboxToken: MAPBOX_ACCESS_TOKEN,
  styleUrl: 'mapbox://styles/mapbox/dark-v11',
  wikipediaApiBase: 'https://pl.wikipedia.org/api/rest_v1/page/summary/',
  openSkyApiUrl: 'https://opensky-network.org/api/states/all',
};
