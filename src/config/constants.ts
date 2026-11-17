import { MAPBOX_ACCESS_TOKEN } from '../config';

export { MAPBOX_ACCESS_TOKEN };

export const MAPBOX_STYLE_URL = 'mapbox://styles/mapbox/dark-v11';

export const ROAD_COLOR_PALETTE = {
  motorway: '#FFD700',      // Autostrady (Królewski Złoty)
  trunk: '#FF8C00',         // Drogi krajowe / główne (Ciepły Bursztyn / Pomarańcz)
  primary: '#FF8C00',       // Drogi główne (Ciepły Bursztyn / Pomarańcz)
  secondary: '#00B4D8',     // Drogi lokalne / zbiorcze (Stonowany Cyjan)
  tertiary: '#00B4D8',      // Drogi trzeciorzędne (Stonowany Cyjan)
  street: '#FFFFFF',        // Zwykłe ulice miejskie (Biały półprzezroczysty)
  casing: '#000d10',        // Deep Ink fundament 3D
};

export interface CameraPreset {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  duration?: number;
  actionType?: 'globe' | 'continent' | 'street' | 'landmark' | 'flights' | 'nature' | 'airport' | 'seaport' | 'rail';
  targetId?: string;
}

export const QUICK_TELEPORT_PRESETS: CameraPreset[] = [
  {
    id: 'globe-space',
    label: 'Widok Planety',
    shortLabel: 'Planeta 3D',
    icon: 'Globe',
    description: 'Pełny widok Ziemi z oświetleniem orbitalnym, konstelacją miast, ruchem lotniczym i morskim',
    center: [-35.0, 28.0],
    zoom: 1.95,
    pitch: 15,
    bearing: 0,
    duration: 2400,
    actionType: 'globe',
  },
  {
    id: 'airport-changi-sin',
    label: 'Lotnisko Singapur-Changi 3D',
    shortLabel: 'Changi SIN',
    icon: 'PlaneLanding',
    description: 'Pasy startowe 02L/20R & 02C/20C z oświetleniem ALS i animacją lądowania w SceneExplorerMode',
    center: [103.9915, 1.3644],
    zoom: 13.6,
    pitch: 58,
    bearing: -8,
    duration: 2400,
    actionType: 'airport',
    targetId: 'airport-sin',
  },
  {
    id: 'seaport-gdansk-hub',
    label: 'Port Gdańsk Baltic Hub 3D',
    shortLabel: 'Port Gdańsk',
    icon: 'Anchor',
    description: 'Nabrzeża głębokowodne, boje torowe i statki AIS na szlaku Gdańsk ↔ Rotterdam',
    center: [18.716, 54.395],
    zoom: 13.2,
    pitch: 56,
    bearing: 24,
    duration: 2400,
    actionType: 'seaport',
    targetId: 'seaport-gdansk',
  },
  {
    id: 'shinkansen-tokyo-rail',
    label: 'Shinkansen — Tokio 3D',
    shortLabel: 'Shinkansen',
    icon: 'TrainFront',
    description: 'Dworzec Tokijski, tory 3D (InstancedMesh) oraz szybkie pociągi Shinkansen z lokalnych modeli .glb',
    center: [139.7671, 35.6812],
    zoom: 16.0,
    pitch: 62,
    bearing: 45,
    duration: 2400,
    actionType: 'rail',
    targetId: 'station-tokyo',
  },
  {
    id: 'warsaw-central-rail',
    label: 'Kolej 3D — Warszawa Centralna',
    shortLabel: 'Kolej WAW',
    icon: 'TrainFront',
    description: 'Magistrala CMK Pendolino EIP i E20: tory 3D, dworzec Warszawa Centralna i lokalne pociągi .glb',
    center: [21.0033, 52.2288],
    zoom: 16.0,
    pitch: 62,
    bearing: 115,
    duration: 2400,
    actionType: 'rail',
    targetId: 'station-warszawa-centralna',
  },
  {
    id: 'dubai-palm-jumeirah',
    label: 'Dubaj — Palm Jumeirah 3D',
    shortLabel: 'Palm Jumeirah',
    icon: 'Landmark',
    description: 'Sztuczny archipelag Palm Jumeirah w Dubaju — pień z kolejką Monorail, 16 liści z willami, falochron i Atlantis 3D',
    center: [55.1375, 25.1124],
    zoom: 14.3,
    pitch: 60,
    bearing: 16,
    duration: 2500,
    actionType: 'landmark',
    targetId: 'palm-jumeirah',
  },
  {
    id: 'versailles-gardens-preset',
    label: 'Ogrody Wersalu 3D',
    shortLabel: 'Wersal 3D',
    icon: 'Trees',
    description: 'Barokowe partery geometryczne, Wielki Kanał i fontanna Basenu Apollina zaprojektowane przez André Le Nôtre’a',
    center: [2.1155, 48.8049],
    zoom: 15.6,
    pitch: 60,
    bearing: -62,
    duration: 2500,
    actionType: 'landmark',
    targetId: 'versailles-gardens',
  },
  {
    id: 'tatras-rysy-morskie-oko',
    label: 'Tatry 3D — Rysy i Morskie Oko',
    shortLabel: 'Tatry 3D',
    icon: 'Mountain',
    description: 'Szczyt Rysy (2 499 m n.p.m.), jezioro Morskie Oko (1 395 m n.p.m.) oraz Tatrzański Park Narodowy ze stawem 3D i pomostem',
    center: [20.0706, 49.1974],
    zoom: 14.8,
    pitch: 64,
    bearing: 165,
    duration: 2500,
    actionType: 'nature',
    targetId: 'lake-morskie-oko',
  },
  {
    id: 'aquatic-park-tatry',
    label: 'Ekosystem Parku ze Stawem 3D',
    shortLabel: 'Park i Staw 3D',
    icon: 'Trees',
    description: 'Inteligentny Park Narodowy ze zbiornikiem wodnym 3D, drewnianym pomostem i mieszanymi drzewami iglasto-liściastymi',
    center: [20.0450, 49.2130],
    zoom: 15.8,
    pitch: 64,
    bearing: 24,
    duration: 2500,
    actionType: 'nature',
    targetId: 'park-tatrzanski-aquatic',
  },
  {
    id: 'mont-blanc-alps',
    label: 'Mont Blanc i Alpy 3D',
    shortLabel: 'Mont Blanc 3D',
    icon: 'Mountain',
    description: 'Masyw Mont Blanc (4 808 m n.p.m.) — ostra grań 3D ze śniegiem na wierzchołku i rzeźbą terenu DEM',
    center: [6.8652, 45.8326],
    zoom: 14.5,
    pitch: 64,
    bearing: 32,
    duration: 2500,
    actionType: 'nature',
    targetId: 'peak-mont-blanc',
  },
  {
    id: 'statue-of-liberty-preset',
    label: 'Statua Wolności i Zatoka NY 3D',
    shortLabel: 'Statua Wolności',
    icon: 'Landmark',
    description: 'Holograficzny Pin 3D Statuy Wolności na Liberty Island + ruch statków w Zatoce Nowojorskiej',
    center: [-74.0445, 40.6892],
    zoom: 16.4,
    pitch: 63,
    bearing: 26,
    duration: 2500,
    actionType: 'landmark',
    targetId: 'statue-of-liberty',
  },
  {
    id: 'maritime-corridors',
    label: 'Szlaki Morskie AIS 3D',
    shortLabel: 'Szlaki Morskie',
    icon: 'Ship',
    description: 'Globalny ruch morski AIS ze śladami kilwateru w Cieśninie Gibraltarskiej, Kanale La Manche i Morzu Śródziemnym',
    center: [-4.5, 36.2],
    zoom: 4.6,
    pitch: 45,
    bearing: 12,
    duration: 2400,
    actionType: 'flights',
  },
  {
    id: 'north-america',
    label: 'Ameryka Północna',
    shortLabel: 'Ameryka Płn.',
    icon: 'Map',
    description: 'Rzeczywisty obrys wybrzeży, stany USA, fauna i klastry metropolii 3D',
    center: [-97.5, 38.5],
    zoom: 3.55,
    pitch: 50,
    bearing: -5,
    duration: 2400,
    actionType: 'continent',
    targetId: 'north-america',
  },
  {
    id: 'europe-continent',
    label: 'Europa 3D',
    shortLabel: 'Europa',
    icon: 'Compass',
    description: 'Interaktywne państwa i wyspy Europy, fauna oraz zagęszczenie metropolii 3D',
    center: [14.5, 50.0],
    zoom: 4.1,
    pitch: 50,
    bearing: 4,
    duration: 2400,
    actionType: 'continent',
    targetId: 'europe',
  },
  {
    id: 'nyc-traffic',
    label: 'Nowy Jork — Manhattan 3D',
    shortLabel: 'Manhattan 3D',
    icon: 'Building2',
    description: 'Midtown Manhattan — Pełna zabudowa wieżowców 3D, siatka ulic i symulacja ruchu',
    center: [-73.9855, 40.7580],
    zoom: 15.8,
    pitch: 64,
    bearing: 29,
    duration: 2600,
    actionType: 'street',
  },
  {
    id: 'warsaw-traffic',
    label: 'Warszawa — Centrum 3D',
    shortLabel: 'Warszawa 3D',
    icon: 'Car',
    description: 'Śródmieście Warszawy — Sieć arterii, symulacja ruchu 3D i znacznik PKiN',
    center: [21.0085, 52.2308],
    zoom: 16.2,
    pitch: 64,
    bearing: -28,
    duration: 2600,
    actionType: 'street',
  },
  {
    id: 'cairo-africa-traffic',
    label: 'Kair — Afryka 3D',
    shortLabel: 'Afryka / Kair 3D',
    icon: 'Car',
    description: 'Centrum Kairu i mosty nad Nilem — pełna sieć arterii i płynny ruch aut w Afryce',
    center: [31.2357, 30.0444],
    zoom: 16.0,
    pitch: 62,
    bearing: 18,
    duration: 2600,
    actionType: 'street',
  },
  {
    id: 'golden-gate-bridge',
    label: 'Golden Gate Bridge 3D',
    shortLabel: 'Golden Gate',
    icon: 'Landmark',
    description: 'Cieśnina Golden Gate w San Francisco z ruchem aut na pomoście i statkami pod mostem',
    center: [-122.4783, 37.8199],
    zoom: 16.1,
    pitch: 64,
    bearing: 38,
    duration: 2600,
    actionType: 'landmark',
    targetId: 'golden-gate',
  },
  {
    id: 'eiffel-landmark',
    label: 'Wieża Eiffla 3D',
    shortLabel: 'Wieża Eiffla',
    icon: 'Landmark',
    description: 'Holograficzny Pin 3D Wieży Eiffla nad Sekwaną z kompendium z polskiej Wikipedii',
    center: [2.2945, 48.8584],
    zoom: 16.4,
    pitch: 63,
    bearing: 35,
    duration: 2600,
    actionType: 'landmark',
    targetId: 'eiffel-tower',
  },
  {
    id: 'atlantic-flights',
    label: 'Korytarze Lotnicze 3D',
    shortLabel: 'Korytarze Lotnicze',
    icon: 'Plane',
    description: 'Płynny ruch lotniczy ze smugami radarowymi pomiędzy głównymi hubami świata',
    center: [-22.0, 49.0],
    zoom: 3.3,
    pitch: 44,
    bearing: -12,
    duration: 2400,
    actionType: 'flights',
  },
];

export type StudioMode = 'standard' | 'weather-ocean';

export interface LayerVisibilityState {
  mountainsPeaks: boolean;
  lakesWaters: boolean;
  parksEcosystems: boolean;
  goldenRoads: boolean;
  streetTraffic: boolean;
  pedestrians: boolean;
  liveFlights: boolean;
  liveMaritime: boolean;
  airports: boolean;
  seaports: boolean;
  railways: boolean;
  railStations: boolean;
  landmarks3D: boolean;
  proceduralCities: boolean;
  dayNightCycle: boolean;
  continentBorders: boolean;
  buildings3D: boolean;
  autoRotateGlobe: boolean;
}

export const DEFAULT_LAYERS_STATE: LayerVisibilityState = {
  mountainsPeaks: true,
  lakesWaters: true,
  parksEcosystems: true,
  goldenRoads: true,
  streetTraffic: true,
  pedestrians: true,
  liveFlights: true,
  liveMaritime: true,
  airports: true,
  seaports: true,
  railways: true,
  railStations: true,
  landmarks3D: true,
  proceduralCities: true,
  dayNightCycle: true,
  continentBorders: true,
  buildings3D: true,
  autoRotateGlobe: false,
};
