export type RailTrainCategory = 'high-speed' | 'regional' | 'freight';

export interface RailCorridorDef {
  id: string;
  name: string;
  operator: string;
  category: RailTrainCategory;
  categoryLabel: string;
  maxSpeedKmh: number;
  countryFlag: string;
  colorHex: string;
  /** Kolejne punkty trasy [lng, lat] */
  waypoints: [number, number][];
  /** Liczba składów symulowanych na tej linii */
  trainCount: number;
  /** Klucz zestawu modeli .glb z public/models/rail/Models/GLB format/ */
  consistPreset: 'bullet' | 'double' | 'city' | 'alpine' | 'freight';
}

export interface RailStationDef {
  id: string;
  name: string;
  city: string;
  country: string;
  flag: string;
  lng: number;
  lat: number;
  bearingDeg: number;
  tracksCount: number;
  annualPassengers: string;
  openedYear: string;
  connectedLines: string[];
  wikipediaTitle: string;
  fallbackSummary: string;
}

export interface ActiveRailTrain {
  id: string;
  trainNumber: string;
  corridorId: string;
  corridorName: string;
  operator: string;
  category: RailTrainCategory;
  categoryLabel: string;
  countryFlag: string;
  speedKmh: number;
  consistPreset: RailCorridorDef['consistPreset'];
  progress: number;
  direction: 1 | -1;
  lng: number;
  lat: number;
  headingDeg: number;
  dataSourceNote: string;
}

export const WORLD_RAIL_CORRIDORS: RailCorridorDef[] = [
  {
    id: 'shinkansen-tokaido',
    name: 'Tōkaidō Shinkansen (Tokio ↔ Kioto ↔ Osaka)',
    operator: 'JR Central',
    category: 'high-speed',
    categoryLabel: 'Kolej Dużych Prędkości (Shinkansen)',
    maxSpeedKmh: 285,
    countryFlag: '🇯🇵',
    colorHex: '#22d3ee',
    consistPreset: 'bullet',
    trainCount: 4,
    waypoints: [
      [139.7671, 35.6812], // Tokyo Station
      [139.6176, 35.5074], // Shin-Yokohama
      [139.1558, 35.2562], // Odawara
      [138.3891, 34.9717], // Shizuoka
      [137.7347, 34.7037], // Hamamatsu
      [136.8815, 35.1709], // Nagoya
      [136.2896, 35.3145], // Maibara
      [135.7588, 34.9858], // Kyoto Station
      [135.5003, 34.7335], // Shin-Osaka
    ],
  },
  {
    id: 'tgv-paris-lyon',
    name: 'LGV Sud-Est — TGV (Paryż ↔ Lyon ↔ Marsylia)',
    operator: 'SNCF Voyageurs',
    category: 'high-speed',
    categoryLabel: 'Kolej Dużych Prędkości (TGV)',
    maxSpeedKmh: 320,
    countryFlag: '🇫🇷',
    colorHex: '#e879f9',
    consistPreset: 'bullet',
    trainCount: 3,
    waypoints: [
      [2.3744, 48.8443], // Paris Gare de Lyon
      [3.3821, 47.9712], // Yonne LGV
      [4.4218, 46.7834], // Le Creusot TGV
      [4.8594, 45.7606], // Lyon Part-Dieu
      [4.9781, 44.9918], // Valence TGV
      [4.7859, 43.9217], // Avignon TGV
      [5.3806, 43.3027], // Marseille Saint-Charles
    ],
  },
  {
    id: 'eurostar-london-paris',
    name: 'Eurostar High Speed 1 (Londyn ↔ Eurotunel ↔ Paryż)',
    operator: 'Eurostar',
    category: 'high-speed',
    categoryLabel: 'Kolej Dużych Prędkości (Eurostar)',
    maxSpeedKmh: 300,
    countryFlag: '🇬🇧',
    colorHex: '#38bdf8',
    consistPreset: 'bullet',
    trainCount: 3,
    waypoints: [
      [-0.1261, 51.5319], // London St Pancras
      [0.8755, 51.1434], // Ashford
      [1.1586, 51.0968], // Folkestone Eurotunnel
      [1.8115, 50.9317], // Calais-Fréthun
      [2.8058, 50.2896], // Arras LGV
      [2.3553, 48.8809], // Paris Gare du Nord
    ],
  },
  {
    id: 'pkp-eip-cmk',
    name: 'PKP Intercity EIP Pendolino (Gdańsk ↔ Warszawa ↔ Kraków)',
    operator: 'PKP Intercity',
    category: 'high-speed',
    categoryLabel: 'Ekspres InterCity Premium (EIP)',
    maxSpeedKmh: 200,
    countryFlag: '🇵🇱',
    colorHex: '#f43f5e',
    consistPreset: 'bullet',
    trainCount: 3,
    waypoints: [
      [18.6439, 54.3563], // Gdańsk Główny
      [19.0294, 54.0358], // Malbork
      [19.5653, 53.5964], // Iława
      [20.6924, 52.4328], // Modlin
      [21.0033, 52.2288], // Warszawa Centralna
      [20.4706, 51.8253], // CMK Idzikowice
      [19.9927, 50.8185], // CMK Włoszczowa
      [19.9476, 50.0686], // Kraków Główny
    ],
  },
  {
    id: 'db-ice-north-south',
    name: 'Deutsche Bahn ICE (Berlin ↔ Frankfurt ↔ Monachium)',
    operator: 'Deutsche Bahn',
    category: 'high-speed',
    categoryLabel: 'Intercity-Express (ICE)',
    maxSpeedKmh: 250,
    countryFlag: '🇩🇪',
    colorHex: '#a855f7',
    consistPreset: 'double',
    trainCount: 3,
    waypoints: [
      [13.3694, 52.5251], // Berlin Hbf
      [12.3821, 51.3455], // Leipzig Hbf
      [11.0385, 50.9725], // Erfurt Hbf
      [8.6638, 50.1072], // Frankfurt Hbf
      [9.9355, 49.8018], // Würzburg
      [11.0829, 49.4457], // Nürnberg
      [11.5580, 48.1402], // München Hbf
    ],
  },
  {
    id: 'amtrak-acela-nec',
    name: 'Amtrak Acela Northeast Corridor (Nowy Jork ↔ Waszyngton)',
    operator: 'Amtrak',
    category: 'regional',
    categoryLabel: 'Ekspres Regionalny (Acela)',
    maxSpeedKmh: 240,
    countryFlag: '🇺🇸',
    colorHex: '#14b8a6',
    consistPreset: 'city',
    trainCount: 2,
    waypoints: [
      [-73.9935, 40.7506], // New York Penn Station
      [-74.1642, 40.7347], // Newark Penn
      [-75.1819, 39.9557], // Philadelphia 30th St
      [-76.6156, 39.3074], // Baltimore Penn
      [-77.0063, 38.8971], // Washington Union Station
    ],
  },
  {
    id: 'eurasia-freight-corridor',
    name: 'Magistrala Towarowa E20 (Berlin ↔ Poznań ↔ Warszawa)',
    operator: 'PKP Cargo / DB Cargo',
    category: 'freight',
    categoryLabel: 'Kolej Towarowa Intermodalna',
    maxSpeedKmh: 100,
    countryFlag: '🇪🇺',
    colorHex: '#10b981',
    consistPreset: 'freight',
    trainCount: 2,
    waypoints: [
      [13.4345, 52.5105], // Berlin Ostbahnhof
      [14.5501, 52.3412], // Frankfurt (Oder)
      [16.9125, 52.4021], // Poznań Główny
      [18.2528, 52.2305], // Konin
      [19.3652, 52.2314], // Kutno
      [21.0033, 52.2288], // Warszawa Centralna
    ],
  },
  {
    id: 'glacier-express-swiss',
    name: 'Glacier Express — Kolej Alpejska (Zurych ↔ Chur ↔ Zermatt)',
    operator: 'RhB / MGB',
    category: 'regional',
    categoryLabel: 'Kolej Górska / Regionalna',
    maxSpeedKmh: 85,
    countryFlag: '🇨🇭',
    colorHex: '#fb7185',
    consistPreset: 'alpine',
    trainCount: 2,
    waypoints: [
      [8.5402, 47.3779], // Zürich HB
      [9.5285, 46.8531], // Chur
      [8.8548, 46.7056], // Disentis
      [8.5945, 46.6368], // Andermatt
      [7.9881, 46.3194], // Brig
      [7.7486, 46.0244], // Zermatt
    ],
  },
];

export const WORLD_RAIL_STATIONS: RailStationDef[] = [
  {
    id: 'station-tokyo',
    name: 'Dworzec Tokijski (Tokyo Station)',
    city: 'Tokio',
    country: 'Japonia',
    flag: '🇯🇵',
    lng: 139.7671,
    lat: 35.6812,
    bearingDeg: 10,
    tracksCount: 28,
    annualPassengers: '460 mln pasażerów / rok',
    openedYear: '1914',
    connectedLines: ['Tōkaidō Shinkansen', 'Tōhoku Shinkansen', 'Yamanote Line'],
    wikipediaTitle: 'Dworzec_Tokijski',
    fallbackSummary:
      'Dworzec Tokijski (Tōkyō-eki) – główny węzeł sieci kolei dużych prędkości Shinkansen w dzielnicy Chiyoda w Tokio, rozpoznawalny po historycznej fasadzie z czerwonej cegły zaprojektowanej przez Kingo Tatsuno.',
  },
  {
    id: 'station-kyoto',
    name: 'Dworzec Kioto (Kyoto Station)',
    city: 'Kioto',
    country: 'Japonia',
    flag: '🇯🇵',
    lng: 135.7588,
    lat: 34.9858,
    bearingDeg: 90,
    tracksCount: 30,
    annualPassengers: '235 mln pasażerów / rok',
    openedYear: '1877 (nowy gmach 1997)',
    connectedLines: ['Tōkaidō Shinkansen', 'JR Nara Line', 'San-in Main Line'],
    wikipediaTitle: 'Kioto',
    fallbackSummary:
      'Kyoto Station – jeden z największych i najbardziej futurystycznych dworców kolejowych Japonii, zaprojektowany przez Hiroshiego Harę, obsługujący pociągi Tōkaidō Shinkansen oraz połączenia do Arashiyamy i Fushimi Inari.',
  },
  {
    id: 'station-warszawa-centralna',
    name: 'Warszawa Centralna',
    city: 'Warszawa',
    country: 'Polska',
    flag: '🇵🇱',
    lng: 21.0033,
    lat: 52.2288,
    bearingDeg: 82,
    tracksCount: 8,
    annualPassengers: '19,8 mln pasażerów / rok',
    openedYear: '1975',
    connectedLines: ['PKP Intercity EIP (CMK)', 'Magistrala E20 Berlin–Warszawa', 'Koleje Mazowieckie'],
    wikipediaTitle: 'Warszawa_Centralna',
    fallbackSummary:
      'Warszawa Centralna im. Stanisława Moniuszki – główny podziemny dworzec kolejowy w centrum Warszawy zaprojektowany przez Arseniusza Romanowicza i Piotra Szymaniaka, obsługujący składy Pendolino EIP oraz międzynarodowe pociągi EuroCity.',
  },
  {
    id: 'station-krakow-glowny',
    name: 'Kraków Główny',
    city: 'Kraków',
    country: 'Polska',
    flag: '🇵🇱',
    lng: 19.9476,
    lat: 50.0686,
    bearingDeg: 18,
    tracksCount: 10,
    annualPassengers: '23,4 mln pasażerów / rok',
    openedYear: '1847 (nowy terminal 2014)',
    connectedLines: ['PKP Intercity EIP (CMK)', 'Koleje Małopolskie', 'EuroCity'],
    wikipediaTitle: 'Kraków_Główny',
    fallbackSummary:
      'Kraków Główny – największy podziemny dworzec kolejowy w Polsce, łączący historyczny XIX-wieczny budynek dworca z nowoczesną halą pod peronami dla pociągów dalekobieżnych i regionalnych.',
  },
  {
    id: 'station-paris-gare-de-lyon',
    name: 'Paryż Gare de Lyon',
    city: 'Paryż',
    country: 'Francja',
    flag: '🇫🇷',
    lng: 2.3744,
    lat: 48.8443,
    bearingDeg: 142,
    tracksCount: 32,
    annualPassengers: '110 mln pasażerów / rok',
    openedYear: '1849 (wieża zegarowa 1900)',
    connectedLines: ['TGV Sud-Est', 'TGV Lyria (Szwajcaria)', 'RER A / D'],
    wikipediaTitle: 'Gare_de_Lyon',
    fallbackSummary:
      'Paris-Gare-de-Lyon – monumentalny dworzec czołowy w XII dzielnicy Paryża z 67-metrową wieżą zegarową i restauracją Le Train Bleu, stanowiący główną bramę dla pociągów dużych prędkości TGV jadących na południe Francji i do Alp.',
  },
  {
    id: 'station-paris-gare-du-nord',
    name: 'Paryż Gare du Nord',
    city: 'Paryż',
    country: 'Francja',
    flag: '🇫🇷',
    lng: 2.3553,
    lat: 48.8809,
    bearingDeg: 15,
    tracksCount: 32,
    annualPassengers: '226 mln pasażerów / rok',
    openedYear: '1846 (obecny gmach 1864)',
    connectedLines: ['Eurostar (Londyn)', 'Thalys / Eurostar (Bruksela)', 'TGV Nord'],
    wikipediaTitle: 'Gare_du_Nord',
    fallbackSummary:
      'Gare du Nord – najbardziej ruchliwy dworzec kolejowy w Europie pod względem liczby pasażerów, obsługujący połączenia międzynarodowe Eurostar przez Eurotunel do Londynu oraz sieci TGV do Belgii, Holandii i Niemiec.',
  },
  {
    id: 'station-london-st-pancras',
    name: 'London St Pancras International',
    city: 'Londyn',
    country: 'Wielka Brytania',
    flag: '🇬🇧',
    lng: -0.1261,
    lat: 51.5319,
    bearingDeg: 168,
    tracksCount: 15,
    annualPassengers: '35 mln pasażerów / rok',
    openedYear: '1868 (modernizacja HS1 2007)',
    connectedLines: ['Eurostar HS1', 'East Midlands Railway', 'Thameslink'],
    wikipediaTitle: 'St_Pancras_railway_station',
    fallbackSummary:
      'St Pancras International – słynny wiktoriański dworzec neogotycki w Londynie z gigantyczną żelazno-szklaną halą peronową Barlowa (rozpiętość 73 m), stanowiący brytyjski terminal pociągów Eurostar.',
  },
  {
    id: 'station-berlin-hbf',
    name: 'Berlin Hauptbahnhof',
    city: 'Berlin',
    country: 'Niemcy',
    flag: '🇩🇪',
    lng: 13.3694,
    lat: 52.5251,
    bearingDeg: 78,
    tracksCount: 14,
    annualPassengers: '120 mln pasażerów / rok',
    openedYear: '2006',
    connectedLines: ['Deutsche Bahn ICE', 'Berlin–Warszawa-Express', 'S-Bahn Berlin'],
    wikipediaTitle: 'Berlin_Hauptbahnhof',
    fallbackSummary:
      'Berlin Hauptbahnhof – największy wielopoziomowy dworzec krzyżowy w Europie, zaprojektowany przez Meinharda von Gerkana z przeszklonym dachem o długości 321 m i torami na dwóch prostopadłych poziomach.',
  },
  {
    id: 'station-nyc-grand-central',
    name: 'Grand Central / Penn Corridor (Nowy Jork)',
    city: 'Nowy Jork',
    country: 'USA',
    flag: '🇺🇸',
    lng: -73.9935,
    lat: 40.7506,
    bearingDeg: 62,
    tracksCount: 21,
    annualPassengers: '215 mln pasażerów / rok',
    openedYear: '1910 (Moynihan Train Hall 2021)',
    connectedLines: ['Amtrak Acela', 'Northeast Regional', 'LIRR / NJ Transit'],
    wikipediaTitle: 'Pennsylvania_Station_(Nowy_Jork)',
    fallbackSummary:
      'New York Penn Station (wraz z nową halą Moynihan Train Hall) – najbardziej ruchliwy węzeł kolejowy półkuli zachodniej na Manhattanie, główny punkt startowy szybkich pociągów Amtrak Acela.',
  },
  {
    id: 'station-zurich-hb',
    name: 'Zürich Hauptbahnhof',
    city: 'Zurych',
    country: 'Szwajcaria',
    flag: '🇨🇭',
    lng: 8.5402,
    lat: 47.3779,
    bearingDeg: 72,
    tracksCount: 26,
    annualPassengers: '170 mln pasażerów / rok',
    openedYear: '1847',
    connectedLines: ['SBB InterCity', 'TGV Lyria', 'Połączenie alpejskie do Chur / Glacier Express'],
    wikipediaTitle: 'Zürich_Hauptbahnhof',
    fallbackSummary:
      'Zürich Hauptbahnhof – centralny dworzec kolejowy Szwajcarii obsługujący niemal 3 000 pociągów dziennie i łączący sieci kolei dużych prędkości Europy Zachodniej ze słynnymi szwajcarskimi kolejami alpejskimi.',
  },
];
