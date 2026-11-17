export interface MaritimeVessel {
  id: string;
  mmsi: string;
  imo: string;
  name: string;
  operator: string;
  flag: string;
  vesselType:
  | 'Kontenerowiec ULCV'
  | 'Wycieczkowiec (Cruise)'
  | 'Gazowiec LNG / Tankowiec'
  | 'Prom Pasażerski (Ro-Pax)'
  | 'Żaglowiec / Jednostka Badawcza';
  vesselModel: string;
  originPort: string;
  destinationPort: string;
  lng: number;
  lat: number;
  heading: number;
  speedKnots: number;
  speedKmh: number;
  lengthMeters: number;
  draughtMeters: number;
  passengerCount: number;
  passengerCapacity: number;
  cargoSummary: string;
  corridorIndex: number;
  progress: number;
  direction: 1 | -1;
  isHarborLocal: boolean;
  laneFactor: number;
  currentLaneOffset: number;
  speedFactor: number;
  wakeCoordinates: [number, number][];
  routeCoordinates: [number, number][];
}

interface MaritimeCorridorDef {
  originPort: string;
  destinationPort: string;
  waypoints: [number, number][]; // [lng, lat] wyłącznie na wodach morskich, cieśninach i zatokach!
  /** Bezpieczna półszerokość toru TSS (w stopniach) w poszczególnych punktach trasy */
  halfWidthsDeg?: number[];
  isHarborLocal?: boolean;
  vessels: {
    name: string;
    operator: string;
    flag: string;
    vesselType: MaritimeVessel['vesselType'];
    vesselModel: string;
    lengthMeters: number;
    draughtMeters: number;
    speedKnots: number;
    passengerCapacity: number;
    cargoSummary: string;
  }[];
}

/**
 * 22 autentyczne korytarze morskie (globalne szlaki oceaniczne + lokalne zatoki przy zabytkach 3D)
 * Wszystkie punkty tras (waypoints) prowadzą wyłącznie po otwartych wodach, cieśninach i torach wodnych.
 */
const MARITIME_CORRIDORS: MaritimeCorridorDef[] = [
  // 1. Lokalny Akwen: Zatoka Nowojorska (Upper New York Bay — wokół Statuy Wolności i Manhattanu)
  {
    originPort: 'Nowy Jork — Whitehall Terminal (USNYC)',
    destinationPort: 'St. George Staten Island / Port Newark',
    isHarborLocal: true,
    waypoints: [
      [-74.0135, 40.6995],
      [-74.0265, 40.6940],
      [-74.0365, 40.6865], // na wschód od Liberty Island (w bezpiecznej odległości na głębokim torze wodnym)
      [-74.0485, 40.6775],
      [-74.0610, 40.6610],
      [-74.0715, 40.6445],
    ],
    halfWidthsDeg: [0.0016, 0.0020, 0.0024, 0.0026, 0.0026, 0.0020],
    vessels: [
      {
        name: 'MV Spirit of America',
        operator: 'Staten Island Ferry · NYC DOT',
        flag: 'USA 🇺🇸',
        vesselType: 'Prom Pasażerski (Ro-Pax)',
        vesselModel: 'Ollis-class Double-Ended Ferry (98 m)',
        lengthMeters: 98,
        draughtMeters: 4.9,
        speedKnots: 16.5,
        passengerCapacity: 4500,
        cargoSummary: 'Prom pasażerski Upper NY Bay (widok na Statuę Wolności)',
      },
      {
        name: 'MV John F. Kennedy',
        operator: 'Staten Island Ferry · NYC DOT',
        flag: 'USA 🇺🇸',
        vesselType: 'Prom Pasażerski (Ro-Pax)',
        vesselModel: 'Kennedy-class Harbor Ferry (94 m)',
        lengthMeters: 94,
        draughtMeters: 4.6,
        speedKnots: 16.0,
        passengerCapacity: 3500,
        cargoSummary: 'Rejs wahadłowy Manhattan ↔ Staten Island',
      },
      {
        name: 'Miss Liberty II',
        operator: 'Statue City Cruises · NY Harbor',
        flag: 'USA 🇺🇸',
        vesselType: 'Prom Pasażerski (Ro-Pax)',
        vesselModel: 'Battery Park Harbor Excursion Cruiser',
        lengthMeters: 64,
        draughtMeters: 3.2,
        speedKnots: 14.5,
        passengerCapacity: 600,
        cargoSummary: 'Rejs turystyczny wokół Liberty Island i Ellis Island',
      },
    ],
  },
  // 2. Lokalny Akwen: Rzeka Hudson i Zachodni Tor Wodny Manhattanu (obok Liberty Island i Midtown)
  {
    originPort: 'Manhattan Cruise Terminal (Pier 88)',
    destinationPort: 'Verrazzano Narrows / Atlantyk',
    isHarborLocal: true,
    waypoints: [
      [-74.0035, 40.7650],
      [-74.0155, 40.7350],
      [-74.0235, 40.7060],
      [-74.0285, 40.6880],
      [-74.0385, 40.6710],
      [-74.0485, 40.6150],
    ],
    halfWidthsDeg: [0.0012, 0.0014, 0.0014, 0.0015, 0.0016, 0.0018],
    vessels: [
      {
        name: 'RMS Queen Mary 2',
        operator: 'Cunard Line · Carnival UK',
        flag: 'Wielka Brytania 🇬🇧',
        vesselType: 'Wycieczkowiec (Cruise)',
        vesselModel: 'Transatlantic Ocean Liner (345 m)',
        lengthMeters: 345,
        draughtMeters: 10.3,
        speedKnots: 24.5,
        passengerCapacity: 2695,
        cargoSummary: 'Flagowy liniowiec transatlantycki (Southampton ↔ Nowy Jork)',
      },
      {
        name: 'CMA CGM Marco Polo',
        operator: 'CMA CGM Group',
        flag: 'Francja 🇫🇷',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Explorer-class Container Ship (396 m)',
        lengthMeters: 396,
        draughtMeters: 16.0,
        speedKnots: 21.0,
        passengerCapacity: 34,
        cargoSummary: '16 020 TEU · Kontenery przemysłowe i elektronika',
      },
    ],
  },
  // 3. Lokalny Akwen: Cieśnina Golden Gate (przepływ bezpośrednio pod mostem Golden Gate Bridge!)
  {
    originPort: 'Port of Oakland / Pier 27 (USOAK)',
    destinationPort: 'Ocean Spokojny / Szlak Transpacyficzny',
    isHarborLocal: true,
    waypoints: [
      [-122.3820, 37.8160],
      [-122.4150, 37.8165],
      [-122.4550, 37.8180],
      [-122.4783, 37.8199], // bezpośrednio pod głównym przęsłem Golden Gate Bridge!
      [-122.5120, 37.8160],
      [-122.5650, 37.8050],
    ],
    halfWidthsDeg: [0.0020, 0.0022, 0.0020, 0.0016, 0.0022, 0.0028],
    vessels: [
      {
        name: 'ONE Innovation',
        operator: 'Ocean Network Express (ONE)',
        flag: 'Japonia 🇯🇵',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Megamax-24 Ultra Large Container Vessel (400 m)',
        lengthMeters: 400,
        draughtMeters: 16.5,
        speedKnots: 21.5,
        passengerCapacity: 32,
        cargoSummary: '24 136 TEU · Przejście pod przęsłem Golden Gate Bridge',
      },
      {
        name: 'Golden Gate Ferry Marin',
        operator: 'Golden Gate Bridge Highway & Transit',
        flag: 'USA 🇺🇸',
        vesselType: 'Prom Pasażerski (Ro-Pax)',
        vesselModel: 'High-Speed Aluminum Catamaran (72 m)',
        lengthMeters: 72,
        draughtMeters: 3.4,
        speedKnots: 26.0,
        passengerCapacity: 750,
        cargoSummary: 'Szybki katamaran pasażerski San Francisco ↔ Sausalito',
      },
      {
        name: 'Ruby Princess',
        operator: 'Princess Cruises',
        flag: 'Bermudy 🇧🇲',
        vesselType: 'Wycieczkowiec (Cruise)',
        vesselModel: 'Crown-class Cruise Ship (290 m)',
        lengthMeters: 290,
        draughtMeters: 8.5,
        speedKnots: 20.5,
        passengerCapacity: 3080,
        cargoSummary: 'Rejs pacyficzny z Pier 27 San Francisco przez cieśninę Golden Gate',
      },
    ],
  },
  // 4. Lokalny Akwen: Port Jackson (Sydney Harbour — przed Operą w Sydney)
  {
    originPort: 'Circular Quay (Sydney Opera House)',
    destinationPort: 'Manly Wharf / Tasman Sea',
    isHarborLocal: true,
    waypoints: [
      [151.2175, -33.8548],
      [151.2245, -33.8515], // wody zatoki przed Operą w Sydney
      [151.2420, -33.8450],
      [151.2680, -33.8380],
      [151.2845, -33.8280], // środek cieśniny Port Jackson między North & South Head
      [151.3060, -33.8180], // wyjście na Morze Tasmana
    ],
    halfWidthsDeg: [0.0007, 0.0009, 0.0012, 0.0014, 0.0015, 0.0020],
    vessels: [
      {
        name: 'MV Collaroy',
        operator: 'Sydney Ferries · Transdev',
        flag: 'Australia 🇦🇺',
        vesselType: 'Prom Pasażerski (Ro-Pax)',
        vesselModel: 'Freshwater-class Double-Ended Ferry (70 m)',
        lengthMeters: 70,
        draughtMeters: 3.5,
        speedKnots: 15.5,
        passengerCapacity: 1100,
        cargoSummary: 'Kultowy zielono-złoty prom Circular Quay ↔ Manly',
      },
      {
        name: 'Ovation of the Seas',
        operator: 'Royal Caribbean International',
        flag: 'Bahamy 🇧🇸',
        vesselType: 'Wycieczkowiec (Cruise)',
        vesselModel: 'Quantum-class Cruise Liner (348 m)',
        lengthMeters: 348,
        draughtMeters: 8.8,
        speedKnots: 21.0,
        passengerCapacity: 4905,
        cargoSummary: 'Wycieczkowiec pełnomorski w porcie Sydney Harbour',
      },
    ],
  },
  // 5. Szlak Bałtycki: Port Gdańsk / Gdynia ↔ Cieśnina Sund ↔ Morze Północne ↔ Rotterdam
  {
    originPort: 'Port Gdańsk Baltic Hub (PLGDN)',
    destinationPort: 'Port Rotterdam Maasvlakte (NLRTM)',
    waypoints: [
      [18.7200, 54.4400], // Zatoka Gdańska
      [18.8500, 54.8200], // na północ od Helu
      [17.5000, 55.1000], // otwarty Bałtyk na północ od Łeby
      [15.5000, 55.4400], // na północ od Bornholmu
      [14.5000, 55.4000],
      [13.7000, 55.1200],
      [12.7500, 55.2200], // na południe od Falsterbo
      [12.6600, 55.6500], // Cieśnina Sund (oś toru wodnego)
      [12.6400, 56.0400], // na wysokości Helsingør
      [12.1500, 56.4500], // wyjście na Kattegat
      [11.5500, 57.5500], // Kattegat wschodni
      [10.8000, 57.8800], // obejście przylądka Skagen
      [8.1500, 57.7500],  // Skagerrak
      [4.2000, 54.4000],  // otwarte Morze Północne (offshore)
      [3.4000, 52.8000],  // na zachód od Wysp Fryzyjskich / Texel
      [3.8500, 52.0500],  // wejście do Rotterdamu
    ],
    halfWidthsDeg: [0.06, 0.08, 0.14, 0.09, 0.08, 0.08, 0.04, 0.015, 0.015, 0.08, 0.12, 0.08, 0.16, 0.22, 0.14, 0.08],
    vessels: [
      {
        name: 'STS Dar Młodzieży',
        operator: 'Uniwersytet Morski w Gdyni',
        flag: 'Polska 🇵🇱',
        vesselType: 'Żaglowiec / Jednostka Badawcza',
        vesselModel: 'Trzymasztowa Fregata Szkolna B-95 (109 m)',
        lengthMeters: 109,
        draughtMeters: 6.6,
        speedKnots: 14.5,
        passengerCapacity: 196,
        cargoSummary: 'Polska biała fregata szkolna w rejsie po Bałtyku i Morzu Północnym',
      },
      {
        name: 'Maersk Mc-Kinney Møller',
        operator: 'Maersk Line · A.P. Moller',
        flag: 'Dania 🇩🇰',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Maersk Triple-E Class (399 m)',
        lengthMeters: 399,
        draughtMeters: 16.0,
        speedKnots: 22.5,
        passengerCapacity: 34,
        cargoSummary: '18 270 TEU · Serwis oceaniczny AE10 do Baltic Hub Gdańsk',
      },
      {
        name: 'Stena Spirit',
        operator: 'Stena Line Scandinavia',
        flag: 'Szwecja 🇸🇪',
        vesselType: 'Prom Pasażerski (Ro-Pax)',
        vesselModel: 'Jumbo Ro-Pax Baltic Ferry (176 m)',
        lengthMeters: 176,
        draughtMeters: 6.7,
        speedKnots: 20.5,
        passengerCapacity: 1700,
        cargoSummary: 'Prom pasażersko-samochodowy Gdynia ↔ Karlskrona',
      },
    ],
  },
  // 6. Szlak Kanał La Manche – Zatoka Biskajska – Cieśnina Gibraltarska
  {
    originPort: 'Port Rotterdam / Antwerpia (BEANR)',
    destinationPort: 'Algeciras / Cieśnina Gibraltarska (ESALG)',
    waypoints: [
      [3.5000, 51.8000],
      [1.3500, 50.9500], // Cieśnina Kaletańska (Dover)
      [-2.5000, 49.8000], // Kanał La Manche
      [-5.6000, 48.6000], // Ouessant / Brest
      [-9.8000, 43.5000], // Przylądek Finisterre
      [-9.8500, 38.6000], // na zachód od Lizbony
      [-9.4000, 36.8500], // obejście Przylądka św. Wincentego (Algarve)
      [-6.5000, 35.9200], // podejście do Gibraltaru
      [-5.3500, 35.9600], // Cieśnina Gibraltarska
    ],
    halfWidthsDeg: [0.08, 0.035, 0.14, 0.18, 0.22, 0.20, 0.14, 0.10, 0.025],
    vessels: [
      {
        name: 'MSC Loreto',
        operator: 'MSC Mediterranean Shipping Co.',
        flag: 'Liberia 🇱🇷',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'MSC Loreto-class Megamax (399.9 m)',
        lengthMeters: 400,
        draughtMeters: 17.0,
        speedKnots: 22.0,
        passengerCapacity: 36,
        cargoSummary: '24 346 TEU · Jeden z największych kontenerowców świata',
      },
      {
        name: 'HMM Algeciras',
        operator: 'HMM (Hyundai Merchant Marine)',
        flag: 'Panama 🇵🇦',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Algeciras-class 24K ULCV (400 m)',
        lengthMeters: 400,
        draughtMeters: 16.5,
        speedKnots: 22.2,
        passengerCapacity: 32,
        cargoSummary: '23 964 TEU · Główny szlak handlowy Europa ↔ Azja',
      },
    ],
  },
  // 7. Szlak Morze Śródziemne – Kanał Sueski – Morze Czerwone
  {
    originPort: 'Cieśnina Gibraltarska / Walencja (ESVLC)',
    destinationPort: 'Kanał Sueski / Bab al-Mandab (EGPSD)',
    waypoints: [
      [-5.2000, 35.9600], // Gibraltar
      [3.5000, 37.8000],  // na północ od Algieru
      [10.8000, 37.9000], // na północ od Tunezji (Bizerte)
      [11.6500, 37.3500], // Cieśnina Sycylijska
      [14.8000, 36.3500], // na południe od Sycylii
      [18.5000, 35.8000], // Morze Jońskie
      [26.5000, 34.2000], // na południe od Krety
      [31.9500, 31.8500], // podejście do Delty Nilu (z dala od wybrzeża)
      [32.3200, 31.3000], // Port Said (wejście do Kanału Sueskiego)
      [32.3200, 30.8000], // Kanał Sueski Płn.
      [32.3800, 30.3300], // Wielkie Jezioro Gorzkie
      [32.5600, 29.9200], // Suez
      [32.5800, 29.7200], // wyjście na Zatokę Sueską
      [33.1800, 28.4500], // Zatoka Sueska (oś akwenu — bez przecinania Synaju)
      [34.2000, 27.3000], // Cieśnina Tiran / Szarm el-Szejk
      [36.0000, 24.5000], // Morze Czerwone Północne
      [38.5000, 20.5000], // Morze Czerwone Środkowe (Dżudda)
      [43.3000, 12.6500], // Cieśnina Bab al-Mandab
    ],
    halfWidthsDeg: [0.018, 0.24, 0.08, 0.08, 0.14, 0.26, 0.22, 0.12, 0.012, 0.0015, 0.002, 0.010, 0.015, 0.04, 0.06, 0.18, 0.20, 0.04],
    vessels: [
      {
        name: 'Ever Ace',
        operator: 'Evergreen Marine Corp.',
        flag: 'Panama 🇵🇦',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Evergreen A-class Container Ship (400 m)',
        lengthMeters: 400,
        draughtMeters: 16.5,
        speedKnots: 22.6,
        passengerCapacity: 34,
        cargoSummary: '23 992 TEU · Konwój tranzytowy przez Kanał Sueski',
      },
      {
        name: 'Al Nuaman LNG',
        operator: 'Nakilat · QatarEnergy',
        flag: 'Katar 🇶🇦',
        vesselType: 'Gazowiec LNG / Tankowiec',
        vesselModel: 'Q-Flex Membrane LNG Carrier (315 m)',
        lengthMeters: 315,
        draughtMeters: 12.5,
        speedKnots: 19.5,
        passengerCapacity: 40,
        cargoSummary: '210 000 m³ skroplonego gazu ziemnego LNG (-162°C)',
      },
    ],
  },
  // 8. Szlak Ocean Indyjski – Cieśnina Malakka – Singapur – Morze Południowochińskie – Szanghaj
  {
    originPort: 'Zatoka Adeńska / Dubaj Jebel Ali (AEJEA)',
    destinationPort: 'Singapur (SGSIN) → Port Szanghaj (CNSHA)',
    waypoints: [
      [45.0000, 12.2000], // Zatoka Adeńska
      [58.0000, 14.5000], // Morze Arabskie
      [79.5000, 5.4000],  // na południe od Sri Lanki (Galle)
      [81.6000, 5.5500],  // na południe od wsch. Sri Lanki
      [95.2000, 6.6500],  // wejście do Cieśniny Malakka (na północ od Pulau Weh)
      [98.9000, 5.2000],  // północna Cieśnina Malakka (oś morza z dala od Sumatry)
      [100.8000, 2.7500], // środkowa Cieśnina Malakka
      [102.4000, 1.8500], // południowa Cieśnina Malakka
      [103.5800, 1.1500], // wejście do Cieśniny Singapurskiej
      [104.2500, 1.2200], // wyjście z Cieśniny Singapurskiej (między Malezją a Bintanem)
      [105.6000, 2.8000], // Morze Południowochińskie płd.
      [109.5000, 8.5000], // Morze Południowochińskie
      [115.5000, 18.0000], // na południe od Hongkongu
      [119.5000, 24.2000], // Cieśnina Tajwańska
      [122.4000, 30.8000], // Port Szanghaj (Yangshan Deepwater Port)
    ],
    halfWidthsDeg: [0.10, 0.30, 0.14, 0.14, 0.12, 0.08, 0.04, 0.025, 0.012, 0.015, 0.16, 0.26, 0.26, 0.12, 0.07],
    vessels: [
      {
        name: 'OOCL Spain',
        operator: 'Orient Overseas Container Line',
        flag: 'Hongkong 🇭🇰',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'OOCL 24K Megamax Class (399.9 m)',
        lengthMeters: 400,
        draughtMeters: 16.5,
        speedKnots: 22.5,
        passengerCapacity: 35,
        cargoSummary: '24 188 TEU · Cieśnina Malakka → Yangshan Szanghaj',
      },
      {
        name: 'TI Europe',
        operator: 'Euronav Tankers',
        flag: 'Belgia 🇧🇪',
        vesselType: 'Gazowiec LNG / Tankowiec',
        vesselModel: 'TI-class Supertanker ULCC (380 m)',
        lengthMeters: 380,
        draughtMeters: 24.5,
        speedKnots: 16.5,
        passengerCapacity: 38,
        cargoSummary: '441 893 DWT (3,1 mln baryłek ropy naftowej)',
      },
    ],
  },
  // 9. Szlak Transatlantycki Północny: Kanał La Manche ↔ Nowy Jork / Wschodnie Wybrzeże USA
  {
    originPort: 'Southampton / Bremerhaven (GBSOU)',
    destinationPort: 'Port of New York & New Jersey (USNYC)',
    waypoints: [
      [-5.5000, 49.5000], // wyjście z Kanału La Manche
      [-18.0000, 49.0000],
      [-32.0000, 46.8000], // Północny Atlantyk
      [-46.0000, 43.2000], // na południe od Nowej Fundlandii
      [-60.0000, 41.2000],
      [-70.0000, 40.3000], // na południe od Nantucket
      [-73.8500, 40.4800], // podejście Ambrose Channel (Nowy Jork)
    ],
    halfWidthsDeg: [0.14, 0.34, 0.42, 0.38, 0.32, 0.16, 0.04],
    vessels: [
      {
        name: 'Icon of the Seas',
        operator: 'Royal Caribbean International',
        flag: 'Bahamy 🇧🇸',
        vesselType: 'Wycieczkowiec (Cruise)',
        vesselModel: 'Icon-class LNG Mega Cruise Ship (365 m)',
        lengthMeters: 365,
        draughtMeters: 9.3,
        speedKnots: 22.0,
        passengerCapacity: 7600,
        cargoSummary: 'Największy statek pasażerski świata (20 pokładów)',
      },
      {
        name: 'Hapag-Lloyd Berlin Express',
        operator: 'Hapag-Lloyd AG',
        flag: 'Niemcy 🇩🇪',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Hamburg Express Dual-Fuel LNG Class (400 m)',
        lengthMeters: 400,
        draughtMeters: 16.0,
        speedKnots: 22.0,
        passengerCapacity: 32,
        cargoSummary: '23 660 TEU · Ekspres transatlantycki Europa ↔ USA',
      },
    ],
  },
  // 10. Szlak Transpacyficzny Północny: Tokio / Jokohama ↔ Los Angeles / Long Beach (ciągły przez 180°)
  {
    originPort: 'Port Tokio / Jokohama (JPYOK)',
    destinationPort: 'Port of Los Angeles / Long Beach (USLAX)',
    waypoints: [
      [140.2000, 35.1000], // wyjście z Zatoki Tokijskiej
      [155.0000, 38.5000],
      [175.0000, 42.0000], // Północny Pacyfik (ciągła długość geogr. przez antypołudnik 180°)
      [195.0000, 42.5000], // odpowiada 165°W
      [215.0000, 39.5000], // odpowiada 145°W
      [232.0000, 35.8000], // odpowiada 128°W
      [241.7000, 33.6800], // San Pedro Bay (Port of Los Angeles, 118.3°W)
    ],
    halfWidthsDeg: [0.09, 0.32, 0.42, 0.42, 0.38, 0.24, 0.06],
    vessels: [
      {
        name: 'COSCO Shipping Universe',
        operator: 'COSCO Shipping Lines',
        flag: 'Chiny 🇨🇳',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Universe-class 21K Container Ship (400 m)',
        lengthMeters: 400,
        draughtMeters: 16.0,
        speedKnots: 22.0,
        passengerCapacity: 34,
        cargoSummary: '21 237 TEU · Magistrala transpacyficzna Azja ↔ Kalifornia',
      },
      {
        name: 'Matson Daniel K. Inouye',
        operator: 'Matson Navigation Co.',
        flag: 'USA 🇺🇸',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Aloha-class LNG Container Ship (260 m)',
        lengthMeters: 260,
        draughtMeters: 11.5,
        speedKnots: 23.5,
        passengerCapacity: 28,
        cargoSummary: '3 600 TEU · Szybki serwis pacyficzny',
      },
    ],
  },
  // 11. Szlak Kanału Panamskiego: Morze Karaibskie ↔ Kanał Panamski ↔ Pacyfik Południowy
  {
    originPort: 'Miami / Kingston (USMIA)',
    destinationPort: 'Kanał Panamski → Callao / Valparaíso (PECLL)',
    waypoints: [
      [-79.7500, 25.8000], // Prąd Zatokowy (Miami offshore)
      [-79.3500, 27.2000],
      [-77.5000, 27.6500], // na północ od Wielkiego Abaco (Bahamy)
      [-73.2000, 22.8000], // głębokie wody na wschód od Bahamów
      [-73.9200, 21.1000], // Cieśnina Inagua (na zachód od Great Inagua)
      [-73.7500, 20.1000], // Cieśnina Zawietrzna (środek między Kubą a Haiti)
      [-76.0000, 16.5000], // Morze Karaibskie
      [-79.9000, 9.4500],  // Colón (wejście atlantyckie do Kanału Panamskiego)
      [-79.8200, 9.1500],  // Jezioro Gatún (Kanał Panamski)
      [-79.5500, 8.9200],  // Balboa (wyjście pacyficzne z Kanału Panamskiego)
      [-79.4000, 8.4000],  // Zatoka Panamska
      [-79.6000, 6.9000],  // na południowy wschód od Półwyspu Azuero
      [-81.5000, 4.0000],
      [-82.3000, -4.5000], // na zachód od wybrzeża Ekwadoru i Peru
      [-81.8000, -6.5000], // otwarty Pacyfik na zachód od Punta Pariñas
      [-77.4500, -12.0500], // Callao / Lima (Peru)
    ],
    halfWidthsDeg: [0.06, 0.06, 0.14, 0.10, 0.04, 0.06, 0.20, 0.012, 0.0018, 0.012, 0.06, 0.10, 0.22, 0.24, 0.16, 0.08],
    vessels: [
      {
        name: 'Neopanamax Valparaíso Express',
        operator: 'Hapag-Lloyd South America',
        flag: 'Chile 🇨🇱',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Neopanamax-class Container Vessel (333 m)',
        lengthMeters: 333,
        draughtMeters: 15.2,
        speedKnots: 21.0,
        passengerCapacity: 30,
        cargoSummary: '10 589 TEU · Maksymalny wymiar śluz Agua Clara (Kanał Panamski)',
      },
      {
        name: 'Norwegian Encore',
        operator: 'Norwegian Cruise Line',
        flag: 'Bahamy 🇧🇸',
        vesselType: 'Wycieczkowiec (Cruise)',
        vesselModel: 'Breakaway Plus-class Cruise Liner (333 m)',
        lengthMeters: 333,
        draughtMeters: 8.7,
        speedKnots: 21.5,
        passengerCapacity: 3998,
        cargoSummary: 'Rejs karaibsko-pacyficzny przez nowe śluzy Kanału Panamskiego',
      },
    ],
  },
  // 12. Szlak Przylądka Dobrej Nadziei: Atlantyk Południowy ↔ Kapsztad ↔ Ocean Indyjski
  {
    originPort: 'Port Santos (BRSSZ) / Atlantyk Południowy',
    destinationPort: 'Kapsztad (ZACPT) → Port Louis / Singapur',
    waypoints: [
      [-45.8000, -24.2000], // Santos (Brazylia)
      [-20.0000, -30.0000], // Atlantyk Południowy
      [10.0000, -33.8000],
      [18.1000, -34.6500],  // Przylądek Dobrej Nadziei (RPA offshore)
      [20.1000, -35.2500],  // Przylądek Igielny (offshore)
      [26.0000, -34.6000],  // wybrzeże Algoa / East London offshore
      [32.0000, -31.8000],  // na wschód od Durbanu
      [46.5000, -26.2000],  // na południe od Madagaskaru
      [57.6000, -20.2000],  // Mauritius (Ocean Indyjski)
    ],
    halfWidthsDeg: [0.10, 0.30, 0.22, 0.06, 0.06, 0.10, 0.14, 0.12, 0.08],
    vessels: [
      {
        name: 'Berge Stahl II',
        operator: 'Berge Bulk Maritime',
        flag: 'Wyspa Man 🇮🇲',
        vesselType: 'Gazowiec LNG / Tankowiec',
        vesselModel: 'Valemax Ultra Large Ore Carrier (362 m)',
        lengthMeters: 362,
        draughtMeters: 23.0,
        speedKnots: 15.5,
        passengerCapacity: 32,
        cargoSummary: '400 000 DWT · Transport rudy żelaza z Brazylii wokół Przylądka Dobrej Nadziei',
      },
    ],
  },
  // 13. Szlak Polarny Północny i Południowy: Morze Norweskie → Svalbard oraz Cieśnina Drake'a → Antarktyda
  {
    originPort: 'Tromsø (NOTOS) → Morze Barentsa',
    destinationPort: 'Longyearbyen (Svalbard, 78°N)',
    waypoints: [
      [18.9200, 69.7200], // Tromsø
      [18.1000, 70.6000], // wyjście na otwarte Morze Norweskie
      [17.8000, 72.8000],
      [16.8000, 74.8000], // koło Wyspy Niedźwiedziej
      [12.8000, 77.9500], // otwarte wody na zachód od Spitsbergenu
      [13.5000, 78.1800], // wejście do zatoki Isfjorden
      [14.8000, 78.2600], // oś fiordu Isfjorden
      [15.5500, 78.2400], // Adventfjorden / Longyearbyen Svalbard
    ],
    halfWidthsDeg: [0.02, 0.08, 0.14, 0.14, 0.10, 0.04, 0.02, 0.012],
    vessels: [
      {
        name: 'RV Polarstern',
        operator: 'Alfred Wegener Institute (AWI)',
        flag: 'Niemcy 🇩🇪',
        vesselType: 'Żaglowiec / Jednostka Badawcza',
        vesselModel: 'Heavy Polar Research Icebreaker (118 m)',
        lengthMeters: 118,
        draughtMeters: 11.2,
        speedKnots: 15.0,
        passengerCapacity: 114,
        cargoSummary: 'Lodołamacz badawczy ekspedycji arktycznych i antarktycznych',
      },
      {
        name: 'MS Fridtjof Nansen',
        operator: 'HX Hurtigruten Expeditions',
        flag: 'Norwegia 🇳🇴',
        vesselType: 'Wycieczkowiec (Cruise)',
        vesselModel: 'PC6 Hybrid-Electric Polar Expedition Ship (140 m)',
        lengthMeters: 140,
        draughtMeters: 5.3,
        speedKnots: 15.5,
        passengerCapacity: 530,
        cargoSummary: 'Hybrydowy statek ekspedycyjny klasy lodowej PC6 (Svalbard)',
      },
    ],
  },
  // 14. Szlak Antarktyczny: Ushuaia → Cieśnina Drake'a → Wyspa Króla Jerzego (Stacja Arctowskiego)
  {
    originPort: 'Ushuaia — Ziemia Ognista (ARUSH)',
    destinationPort: 'Zatoka Admiralicji — Stacja Arctowskiego (Antarktyda)',
    waypoints: [
      [-67.2000, -55.1000], // Kanał Beagle (wschód)
      [-66.4000, -55.5000], // wyjście za archipelag Ziemi Ognistej
      [-64.5000, -57.8000], // Cieśnina Drake'a
      [-61.5000, -60.2000],
      [-58.4000, -62.2200], // Zatoka Admiralicji (King George Island)
    ],
    halfWidthsDeg: [0.012, 0.06, 0.18, 0.18, 0.04],
    vessels: [
      {
        name: 'RRS Sir David Attenborough',
        operator: 'British Antarctic Survey / PAN',
        flag: 'Wielka Brytania 🇬🇧',
        vesselType: 'Żaglowiec / Jednostka Badawcza',
        vesselModel: 'Polar Class 4 Research & Supply Vessel (129 m)',
        lengthMeters: 129,
        draughtMeters: 7.0,
        speedKnots: 14.5,
        passengerCapacity: 90,
        cargoSummary: 'Zaopatrzenie i badania oceanograficzne na Szetlandach Południowych',
      },
    ],
  },
  // 15. Szlak Wschodnioazjatycki: Hongkong ↔ Szanghaj / Morze Wschodniochińskie ↔ Pusan ↔ Tokio
  {
    originPort: 'Port Hongkong / Shenzhen (HKHKG)',
    destinationPort: 'Pusan (KRPUS) → Zatoka Tokijska (JPTYO)',
    waypoints: [
      [114.6000, 21.8000],
      [120.2000, 24.4000],
      [124.8000, 30.2000],
      [129.0500, 34.5000], // Cieśnina Koreańska Zachodnia (Pusan)
      [127.8000, 32.8000], // Morze Wschodniochińskie (na zachód od Wysp Gotō)
      [129.2000, 31.3000], // otwarte wody na zachód od Kiusiu
      [130.8500, 30.9200], // Cieśnina Ōsumi (między Cape Sata a Tanegashimą)
      [132.4000, 31.1500], // otwarty Pacyfik na wschód od Kiusiu
      [135.8000, 32.8000], // na południe od Półwyspu Kii (Shionomisaki)
      [139.9000, 35.0000],
    ],
    halfWidthsDeg: [0.08, 0.12, 0.18, 0.06, 0.08, 0.08, 0.035, 0.10, 0.12, 0.06],
    vessels: [
      {
        name: 'HMM Garam',
        operator: 'HMM Co. Ltd.',
        flag: 'Korea Płd. 🇰🇷',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: '24K Megamax Express Vessel (400 m)',
        lengthMeters: 400,
        draughtMeters: 16.5,
        speedKnots: 22.4,
        passengerCapacity: 32,
        cargoSummary: 'Magistrala Półwysep Koreański ↔ Japonia ↔ Delty Rzeki Perłowej',
      },
      {
        name: 'MSC Gülsün',
        operator: 'MSC Mediterranean Shipping Co.',
        flag: 'Panama 🇵🇦',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Gülsün-class 23K Container Ship (400 m)',
        lengthMeters: 400,
        draughtMeters: 16.0,
        speedKnots: 22.0,
        passengerCapacity: 36,
        cargoSummary: '23 756 TEU · Kontenery wysokotechnologiczne',
      },
    ],
  },
  // 16. Zatoka Meksykańska i Karaiby: Houston ↔ Cieśnina Florydzka ↔ San Juan
  {
    originPort: 'Port of Houston / Zatoka Meksykańska (USHOU)',
    destinationPort: 'Cieśnina Florydzka → San Juan (PRSJU)',
    waypoints: [
      [-94.4000, 29.0000],
      [-89.0000, 27.5000],
      [-83.5000, 24.2000],
      [-80.1000, 24.4500], // Cieśnina Florydzka (środek nurtu na południe od Keys)
      [-79.4500, 25.8000], // Kanał Bimini (między Florydą a Bahamami)
      [-79.2000, 27.4000],
      [-76.0000, 27.5000], // otwarty Atlantyk na północ od Bahamów
      [-70.5000, 22.8000], // Atlantyk na północ od Turks i Caicos
      [-66.0000, 19.1000],
    ],
    halfWidthsDeg: [0.08, 0.22, 0.14, 0.06, 0.05, 0.06, 0.14, 0.14, 0.10],
    vessels: [
      {
        name: 'Symphony of the Seas',
        operator: 'Royal Caribbean International',
        flag: 'Bahamy 🇧🇸',
        vesselType: 'Wycieczkowiec (Cruise)',
        vesselModel: 'Oasis-class Cruise Liner (361 m)',
        lengthMeters: 361,
        draughtMeters: 9.3,
        speedKnots: 22.0,
        passengerCapacity: 6680,
        cargoSummary: 'Rejs karaibski Miami ↔ Wyspy Dziewicze',
      },
      {
        name: 'Cheniere Sabine LNG',
        operator: 'Cheniere Maritime Fleet',
        flag: 'USA 🇺🇸',
        vesselType: 'Gazowiec LNG / Tankowiec',
        vesselModel: 'ME-GI Membrane LNG Carrier (295 m)',
        lengthMeters: 295,
        draughtMeters: 11.8,
        speedKnots: 19.5,
        passengerCapacity: 34,
        cargoSummary: '174 000 m³ skroplonego gazu LNG z Zatoki Meksykańskiej',
      },
    ],
  },
  // 17. Atlantyk Południowy: Rio de Janeiro ↔ Buenos Aires ↔ Przylądek Horn
  {
    originPort: 'Rio de Janeiro / Santos (BRRIO)',
    destinationPort: 'La Plata ↔ Cieśnina Magellana (ARBUE)',
    waypoints: [
      [-42.8000, -23.1500],
      [-46.1000, -24.4000],
      [-47.8000, -27.5000], // na wschód od Florianópolis
      [-49.2000, -30.5000], // szelf brazylijski (offshore)
      [-53.2000, -35.2000],
      [-63.2000, -45.5000],
      [-66.5000, -55.3000],
    ],
    halfWidthsDeg: [0.08, 0.12, 0.14, 0.14, 0.22, 0.24, 0.10],
    vessels: [
      {
        name: 'Santos Express II',
        operator: 'Maersk South America',
        flag: 'Dania 🇩🇰',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'Samba-class Reefer Container Ship (300 m)',
        lengthMeters: 300,
        draughtMeters: 13.5,
        speedKnots: 21.0,
        passengerCapacity: 30,
        cargoSummary: '9 600 TEU · Żywność chłodnicza i surowce Atlantyku Południowego',
      },
    ],
  },
  // 18. Zachodnie Wybrzeże Ameryk: Vancouver ↔ San Francisco ↔ Los Angeles ↔ Panama
  {
    originPort: 'Port of Vancouver / Seattle (CAVAN)',
    destinationPort: 'Manzanillo → Balboa / Panama (PABLB)',
    waypoints: [
      [-125.6000, 48.3500],
      [-125.2000, 41.0000],
      [-123.6000, 37.5000],
      [-121.4000, 34.2000], // na zachód od Point Conception
      [-120.4000, 33.3000], // poza Wyspami Normandzkimi (San Nicolas)
      [-118.8000, 32.4000],
      [-116.2000, 27.8000], // na zachód od Półwyspu Kalifornijskiego
      [-111.6000, 22.5000], // na południe od Cabo San Lucas
      [-105.5000, 18.6000],
      [-96.5000, 14.5000],  // Zatoka Tehuantepec offshore
      [-85.2000, 7.6000],   // na południowy zachód od Półwyspu Osa (Kostaryka)
      [-80.5000, 6.7500],   // na południe od Półwyspu Azuero (Panama)
      [-79.5500, 8.3500],   // wejście do Zatoki Panamskiej
    ],
    halfWidthsDeg: [0.08, 0.18, 0.14, 0.12, 0.10, 0.12, 0.20, 0.20, 0.22, 0.24, 0.14, 0.12, 0.05],
    vessels: [
      {
        name: 'Norwegian Bliss',
        operator: 'Norwegian Cruise Line',
        flag: 'Bahamy 🇧🇸',
        vesselType: 'Wycieczkowiec (Cruise)',
        vesselModel: 'Breakaway Plus Alaska Liner (333 m)',
        lengthMeters: 333,
        draughtMeters: 8.7,
        speedKnots: 21.5,
        passengerCapacity: 4004,
        cargoSummary: 'Rejs wzdłuż pacyficznego wybrzeża Ameryki Północnej i Środkowej',
      },
      {
        name: 'Ever Fortune Pacific',
        operator: 'Evergreen Marine Americas',
        flag: 'Tajwan 🇹🇼',
        vesselType: 'Kontenerowiec ULCV',
        vesselModel: 'F-class Container Vessel (334 m)',
        lengthMeters: 334,
        draughtMeters: 15.0,
        speedKnots: 22.0,
        passengerCapacity: 32,
        cargoSummary: '12 100 TEU · Połączenie portów Pacyfiku Północnoamerykańskiego',
      },
    ],
  },
];

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

function normalizeLng(lng: number): number {
  let wrapped = ((((lng + 180) % 360) + 360) % 360) - 180;
  if (wrapped === -180 && lng > 0) wrapped = 180;
  return wrapped;
}

function wrapDeltaLng(delta: number): number {
  let d = delta;
  if (d > 180) d -= 360;
  else if (d < -180) d += 360;
  return d;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

interface CorridorMetrics {
  segLengths: number[];
  segUnitDirs: [number, number][];
  vertexTangents: [number, number][];
  halfWidths: number[];
  totalArcDeg: number;
}

function buildCorridorMetrics(corridor: MaritimeCorridorDef): CorridorMetrics {
  const pts = corridor.waypoints;
  const n = pts.length;
  const segLengths: number[] = [];
  const segUnitDirs: [number, number][] = [];
  let totalArcDeg = 0;

  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midLat = (p0[1] + p1[1]) * 0.5;
    const cosLat = Math.max(0.25, Math.cos(midLat * DEG_TO_RAD));
    const dx = (p1[0] - p0[0]) * cosLat;
    const dy = p1[1] - p0[1];
    const len = Math.hypot(dx, dy);
    segLengths.push(len);
    totalArcDeg += len;
    if (len > 1e-7) {
      segUnitDirs.push([dx / len, dy / len]);
    } else {
      segUnitDirs.push([0, 1]);
    }
  }

  // Gładkie styczne na wierzchołkach zakrętów, by pasy TSS płynnie okrążały przylądki bez przeskoków
  const vertexTangents: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    let tx = 0;
    let ty = 0;
    if (i > 0) {
      tx += segUnitDirs[i - 1][0];
      ty += segUnitDirs[i - 1][1];
    }
    if (i < n - 1) {
      tx += segUnitDirs[i][0];
      ty += segUnitDirs[i][1];
    }
    const mag = Math.hypot(tx, ty);
    if (mag > 1e-6) {
      vertexTangents.push([tx / mag, ty / mag]);
    } else if (i < segUnitDirs.length) {
      vertexTangents.push(segUnitDirs[i]);
    } else {
      vertexTangents.push([0, 1]);
    }
  }

  const defaultW = corridor.isHarborLocal ? 0.0011 : 0.14;
  const halfWidths: number[] = [];
  for (let i = 0; i < n; i++) {
    halfWidths.push(corridor.halfWidthsDeg?.[i] ?? defaultW);
  }

  return {
    segLengths,
    segUnitDirs,
    vertexTangents,
    halfWidths,
    totalArcDeg: Math.max(1e-4, totalArcDeg),
  };
}

const CORRIDOR_METRICS: CorridorMetrics[] = MARITIME_CORRIDORS.map(buildCorridorMetrics);

interface CorridorSample {
  rawLng: number;
  lat: number;
  heading: number;
  fx: number;
  fy: number;
  rx: number;
  ry: number;
  localHalfWidth: number;
}

export function getCorridorTotalArcDeg(corridorIndex: number): number {
  return CORRIDOR_METRICS[corridorIndex]?.totalArcDeg ?? 1;
}

export function sampleCorridorPoint(
  corridorIndex: number,
  tNorm: number,
  direction: 1 | -1,
  laneFactor: number,
  overrideLaneOffset?: number
): { lng: number; lat: number; fx: number; fy: number } {
  const s = sampleCorridorAtT(corridorIndex, tNorm, direction, laneFactor, overrideLaneOffset);
  return {
    lng: normalizeLng(s.rawLng),
    lat: s.lat,
    fx: s.fx,
    fy: s.fy,
  };
}

/**
 * Próbkuje punkt na gładko zakrzywionym pasie ruchu morskiego TSS (Traffic Separation Scheme),
 * umieszczając każdy statek po jego prawej burcie (zasada COLREG Rule 10).
 */
function sampleCorridorAtT(
  corridorIndex: number,
  tNorm: number,
  direction: 1 | -1,
  laneFactor: number,
  overrideLaneOffset?: number
): CorridorSample {
  const corridor = MARITIME_CORRIDORS[corridorIndex];
  const metrics = CORRIDOR_METRICS[corridorIndex];
  const pts = corridor.waypoints;
  const segCount = metrics.segLengths.length;

  const clampedT = clamp(tNorm, 0, 1);
  const targetArc = clampedT * metrics.totalArcDeg;

  let accum = 0;
  let segIdx = segCount - 1;
  let localT = 1;
  for (let i = 0; i < segCount; i++) {
    const sLen = metrics.segLengths[i];
    if (accum + sLen >= targetArc || i === segCount - 1) {
      segIdx = i;
      localT = sLen > 1e-6 ? clamp((targetArc - accum) / sLen, 0, 1) : 0;
      break;
    }
    accum += sLen;
  }

  const p0 = pts[segIdx];
  const p1 = pts[segIdx + 1];
  const centerLng = p0[0] + (p1[0] - p0[0]) * localT;
  const centerLat = p0[1] + (p1[1] - p0[1]) * localT;

  const tA = metrics.vertexTangents[segIdx];
  const tB = metrics.vertexTangents[segIdx + 1];
  let tx = tA[0] + (tB[0] - tA[0]) * localT;
  let ty = tA[1] + (tB[1] - tA[1]) * localT;
  const tMag = Math.hypot(tx, ty) || 1;
  tx = (tx / tMag) * direction;
  ty = (ty / tMag) * direction;

  // Wektor na prawą burtę (starboard) względem kierunku płynięcia statku:
  // statki o przeciwnych kursach automatycznie płyną równoległymi, rozdzielonymi torami!
  const rx = ty;
  const ry = -tx;

  const hw0 = metrics.halfWidths[segIdx];
  const hw1 = metrics.halfWidths[segIdx + 1];
  const localHalfWidth = hw0 + (hw1 - hw0) * localT;

  const offsetMag =
    overrideLaneOffset !== undefined ? overrideLaneOffset : localHalfWidth * laneFactor;
  const cosLat = Math.max(0.25, Math.cos(centerLat * DEG_TO_RAD));

  const rawLng = centerLng + (rx * offsetMag) / cosLat;
  const lat = centerLat + ry * offsetMag;
  const heading = (Math.atan2(tx, ty) * RAD_TO_DEG + 360) % 360;

  return {
    rawLng,
    lat,
    heading,
    fx: tx,
    fy: ty,
    rx,
    ry,
    localHalfWidth,
  };
}

/**
 * Buduje wielopunktowy, płynnie zanikający ślad kilwateru za rufą statku [ogon -> rufa].
 * Kolejność wierzchołków zapewnia mapowanie line-progress: 0.0 (całkowicie zanikły koniec) -> 1.0 (blask przy rufie).
 */
function buildWakePolyline(
  corridorIndex: number,
  progress: number,
  direction: 1 | -1,
  laneFactor: number,
  effectiveLaneOffset: number,
  speedRatio: number,
  currentWrappedLng: number,
  currentRawLng: number,
  currentLat: number
): [number, number][] {
  const corridor = MARITIME_CORRIDORS[corridorIndex];
  const metrics = CORRIDOR_METRICS[corridorIndex];

  // Długość śladu wyrażona w stopniach łuku (płynnie skracana przy hamowaniu)
  const baseArcDeg = corridor.isHarborLocal ? 0.0052 : 1.75;
  const scaledArcDeg = baseArcDeg * (0.28 + 0.72 * clamp(speedRatio, 0, 1));
  const wakeSpanT = Math.min(0.22, scaledArcDeg / metrics.totalArcDeg);
  const steps = 16;

  // Dopasowanie przesunięcia długości geograficznej dla szlaków przekraczających 180° (np. Pacyfik)
  const wrapShift = currentWrappedLng - currentRawLng;
  const points: [number, number][] = [];

  for (let s = steps; s >= 1; s--) {
    const frac = s / steps;
    const backT = clamp(progress - direction * frac * wakeSpanT, 0.005, 0.995);
    const pt = sampleCorridorAtT(
      corridorIndex,
      backT,
      direction,
      laneFactor,
      effectiveLaneOffset
    );
    const wLng = pt.rawLng + wrapShift;
    const wLat = pt.lat;
    const prev = points[points.length - 1];
    if (!prev || Math.hypot(wLng - prev[0], wLat - prev[1]) > 1e-6) {
      points.push([wLng, wLat]);
    }
  }

  // Dokładny punkt rufy jako końcowy wierzchołek (line-progress = 1.0)
  const last = points[points.length - 1];
  if (!last || Math.hypot(currentWrappedLng - last[0], currentLat - last[1]) > 1e-6) {
    points.push([currentWrappedLng, currentLat]);
  }

  // Bezpiecznik geometryczny dla Mapbox LineString (minimum 2 różne punkty)
  if (points.length < 2) {
    points.unshift([currentWrappedLng - 0.0001, currentLat - 0.0001]);
  }

  return points;
}

function normalizedDistanceDeg(
  lngA: number,
  latA: number,
  lngB: number,
  latB: number
): { dx: number; dy: number; dist: number; cosLat: number } {
  const cosLat = Math.max(0.25, Math.cos(((latA + latB) * 0.5) * DEG_TO_RAD));
  const dx = wrapDeltaLng(lngB - lngA) * cosLat;
  const dy = latB - latA;
  return { dx, dy, dist: Math.hypot(dx, dy), cosLat };
}

function getSeparationThresholds(
  isHarborA: boolean,
  isHarborB: boolean,
  localHalfWidthA: number
): { hardSep: number; softSep: number } {
  if (isHarborA || isHarborB) {
    return { hardSep: 0.0048, softSep: 0.0115 };
  }
  if (localHalfWidthA < 0.015) {
    return { hardSep: 0.42, softSep: 0.90 };
  }
  return { hardSep: 0.48, softSep: 1.25 };
}

let cachedFleet: MaritimeVessel[] | null = null;

/**
 * Tworzy bezkolizyjną flotę jednostek morskich AIS (oddzielone pasy TSS w zatokach i na oceanach)
 */
export function getInitialMaritimeFleet(targetCount = 156): MaritimeVessel[] {
  if (cachedFleet) return cachedFleet;

  // Rozdzielamy flotę: kameralna liczba realistycznych promów/statków w 4 małych zatokach,
  // a reszta równomiernie rozłożona na 14 rozległych szlakach oceanicznych.
  const corridorSlots: number[] = MARITIME_CORRIDORS.map((c) =>
    c.isHarborLocal ? c.vessels.length : 0
  );
  const oceanIndices = MARITIME_CORRIDORS.map((c, idx) =>
    c.isHarborLocal ? -1 : idx
  ).filter((idx) => idx >= 0);

  const harborTotal = corridorSlots.reduce((a, b) => a + b, 0);
  const remainingOcean = Math.max(oceanIndices.length, targetCount - harborTotal);

  for (let n = 0; n < remainingOcean; n++) {
    const corrIdx = oceanIndices[n % oceanIndices.length];
    corridorSlots[corrIdx]++;
  }

  const fleet: MaritimeVessel[] = [];
  let globalIdx = 0;

  for (let corrIdx = 0; corrIdx < MARITIME_CORRIDORS.length; corrIdx++) {
    const corridor = MARITIME_CORRIDORS[corrIdx];
    const count = corridorSlots[corrIdx];
    const dirCounts = { forward: 0, backward: 0 };
    for (let k = 0; k < count; k++) {
      if (k % 2 === 0) dirCounts.forward++;
      else dirCounts.backward++;
    }
    let fIdx = 0;
    let bIdx = 0;

    for (let k = 0; k < count; k++) {
      const direction: 1 | -1 = k % 2 === 0 ? 1 : -1;
      const laneTotal = direction === 1 ? dirCounts.forward : dirCounts.backward;
      const laneSlot = direction === 1 ? fIdx++ : bIdx++;

      // Równomierne rozmieszczenie na każdym pasie + unikanie nakładania na starcie
      let progress =
        0.10 + ((laneSlot + 0.5) / Math.max(1, laneTotal)) * 0.80;
      const laneFactor = corridor.isHarborLocal
        ? 0.85
        : laneSlot % 2 === 0
          ? 0.58
          : 0.92;

      const minDistToFleet = (candLng: number, candLat: number): number => {
        let closest = Infinity;
        for (let m = 0; m < fleet.length; m++) {
          const existing = fleet[m];
          if (Boolean(corridor.isHarborLocal) !== existing.isHarborLocal) continue;
          const { dist } = normalizedDistanceDeg(
            candLng,
            candLat,
            existing.lng,
            existing.lat
          );
          if (dist < closest) closest = dist;
        }
        return closest;
      };

      const hasCanalConflictAtT = (candT: number, halfW: number): boolean => {
        if (corridor.isHarborLocal || halfW >= 0.025) return false;
        for (let m = 0; m < fleet.length; m++) {
          const existing = fleet[m];
          if (existing.corridorIndex !== corrIdx || existing.direction === direction) {
            continue;
          }
          const eSample = sampleCorridorAtT(
            corrIdx,
            existing.progress,
            existing.direction,
            existing.laneFactor
          );
          if (eSample.localHalfWidth < 0.025 && Math.abs(existing.progress - candT) < 0.25) {
            return true;
          }
        }
        return false;
      };

      // Poszukiwanie maksymalnie bezkolizyjnego punktu startowego (eliminuje spiętrzenia przy t=0)
      let bestProgress = progress;
      let bestSample = sampleCorridorAtT(corrIdx, bestProgress, direction, laneFactor);
      let bestWrappedLng = normalizeLng(bestSample.rawLng);
      let bestMinDist = -1;

      const candidates = [progress];
      for (let s = 0; s < 28; s++) {
        candidates.push(0.06 + (s / 27) * 0.88);
      }
      for (const candT of candidates) {
        const s = sampleCorridorAtT(corrIdx, candT, direction, laneFactor);
        const wLng = normalizeLng(s.rawLng);
        const { hardSep } = getSeparationThresholds(
          Boolean(corridor.isHarborLocal),
          Boolean(corridor.isHarborLocal),
          s.localHalfWidth
        );
        const minDist = minDistToFleet(wLng, s.lat);
        const canalClash = hasCanalConflictAtT(candT, s.localHalfWidth);
        if (!canalClash && minDist >= hardSep * 1.25) {
          bestProgress = candT;
          bestSample = s;
          bestWrappedLng = wLng;
          bestMinDist = minDist;
          break;
        }
        const score = canalClash ? minDist * 0.25 : minDist;
        if (score > bestMinDist) {
          bestMinDist = score;
          bestProgress = candT;
          bestSample = s;
          bestWrappedLng = wLng;
        }
      }

      progress = bestProgress;
      const sampled = bestSample;
      const wrappedLng = bestWrappedLng;

      const vTemplate = corridor.vessels[k % corridor.vessels.length];
      const initialOffset = sampled.localHalfWidth * laneFactor;
      const wakeCoordinates = buildWakePolyline(
        corrIdx,
        progress,
        direction,
        laneFactor,
        initialOffset,
        1.0,
        wrappedLng,
        sampled.rawLng,
        sampled.lat
      );

      const mmsiNum = 211000000 + ((globalIdx * 48271) % 580000000);
      const imoNum = 9400000 + ((globalIdx * 17389) % 550000);
      const fillRatio = 0.78 + ((globalIdx * 11) % 20) / 100;
      const passengerCount = Math.max(
        18,
        Math.round(vTemplate.passengerCapacity * fillRatio)
      );

      const cycleIdx = Math.floor(k / corridor.vessels.length);
      const shipSuffix =
        cycleIdx === 0 ? '' : ` ${['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'][cycleIdx % 7]}`;

      fleet.push({
        id: `MAR-${globalIdx}-${mmsiNum}`,
        mmsi: String(mmsiNum),
        imo: `IMO ${imoNum}`,
        name: `${vTemplate.name}${shipSuffix}`,
        operator: vTemplate.operator,
        flag: vTemplate.flag,
        vesselType: vTemplate.vesselType,
        vesselModel: vTemplate.vesselModel,
        originPort: direction === 1 ? corridor.originPort : corridor.destinationPort,
        destinationPort: direction === 1 ? corridor.destinationPort : corridor.originPort,
        lng: wrappedLng,
        lat: sampled.lat,
        heading: sampled.heading,
        speedKnots: vTemplate.speedKnots,
        speedKmh: Math.round(vTemplate.speedKnots * 1.852),
        lengthMeters: vTemplate.lengthMeters,
        draughtMeters: vTemplate.draughtMeters,
        passengerCount,
        passengerCapacity: vTemplate.passengerCapacity,
        cargoSummary: vTemplate.cargoSummary,
        corridorIndex: corrIdx,
        progress,
        direction,
        isHarborLocal: Boolean(corridor.isHarborLocal),
        laneFactor,
        currentLaneOffset: initialOffset,
        speedFactor: 1.0,
        wakeCoordinates,
        routeCoordinates:
          direction === 1
            ? corridor.waypoints
            : [...corridor.waypoints].reverse(),
      });

      globalIdx++;
    }
  }

  cachedFleet = fleet;
  return fleet;
}

/**
 * Zaawansowana symulacja ruchu morskiego z aktywnym systemem antykolizyjnym COLREG:
 * - automatyczne ustępowanie statkowi przed dziobem lub na prawej burcie (brak zatorów),
 * - zachowanie rozdzielonych torów TSS wokół zakrętów i przylądków,
 * - płynne wygaszanie kilwateru w ślad za zmienną prędkością jednostki.
 */
export function advanceMaritimeFleet(
  fleet: MaritimeVessel[],
  dtSeconds: number,
  skipWakeRebuild = false
): MaritimeVessel[] {
  const n = fleet.length;
  const curSamples = new Array<CorridorSample>(n);
  for (let i = 0; i < n; i++) {
    const v = fleet[i];
    curSamples[i] = sampleCorridorAtT(
      v.corridorIndex,
      v.progress,
      v.direction,
      v.laneFactor,
      v.currentLaneOffset
    );
  }

  for (let i = 0; i < n; i++) {
    const vessel = fleet[i];
    const corridor = MARITIME_CORRIDORS[vessel.corridorIndex];
    const metrics = CORRIDOR_METRICS[vessel.corridorIndex];
    if (!corridor || !metrics) continue;

    // Płynniejszy, zbliżony rytm rejsu w obrębie jednego szlaku ogranicza zbędne wyprzedzanie
    const effectiveKnots = vessel.isHarborLocal
      ? 16.5
      : 19.5 + (vessel.speedKnots - 19.5) * 0.25;
    const visualDegPerSec = vessel.isHarborLocal
      ? 0.0020 * (effectiveKnots / 16.5)
      : 0.140 * (effectiveKnots / 20);
    const rateT = visualDegPerSec / metrics.totalArcDeg;

    const mySample = curSamples[i];
    let targetSpeedFactor = 1.0;

    // 1. Przewidywanie wejścia wyłącznie do bardzo wąskich kanałów śluzowych (Suez / Panama < 0.015°)
    const lookaheadT = clamp(
      vessel.progress + vessel.direction * rateT * 10.0,
      0.04,
      0.96
    );
    const aheadSample = sampleCorridorAtT(
      vessel.corridorIndex,
      lookaheadT,
      vessel.direction,
      vessel.laneFactor
    );
    const approachingSingleFileCanal =
      !vessel.isHarborLocal &&
      mySample.localHalfWidth >= 0.015 &&
      aheadSample.localHalfWidth < 0.015;

    // 2. Ocena odległości i reguł ustępowania COLREG
    const blockingSet = new Set<number>();

    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const other = fleet[j];

      if (vessel.isHarborLocal !== other.isHarborLocal && !vessel.isHarborLocal) {
        continue;
      }

      const otherSample = curSamples[j];

      // Oczekiwanie na redzie jedynie przed jednokierunkowymi śluzami Kanału Sueskiego / Panamskiego
      if (
        approachingSingleFileCanal &&
        other.corridorIndex === vessel.corridorIndex &&
        other.direction !== vessel.direction &&
        otherSample.localHalfWidth < 0.018
      ) {
        targetSpeedFactor = 0.0;
        blockingSet.add(j);
        continue;
      }

      const { dx, dy, dist } = normalizedDistanceDeg(
        vessel.lng,
        vessel.lat,
        other.lng,
        other.lat
      );
      const { hardSep, softSep } = getSeparationThresholds(
        vessel.isHarborLocal,
        other.isHarborLocal,
        Math.min(mySample.localHalfWidth, otherSample.localHalfWidth)
      );

      if (dist >= softSep) continue;

      const invDist = dist > 1e-6 ? 1 / dist : 1;
      const ux = dx * invDist;
      const uy = dy * invDist;
      const myFwd = ux * mySample.fx + uy * mySample.fy;
      const myStbd = ux * mySample.rx + uy * mySample.ry;
      const otherFwdTowardMe = -(ux * otherSample.fx + uy * otherSample.fy);
      const otherStbdTowardMe = -(ux * otherSample.rx + uy * otherSample.ry);

      // Jednostka za naszą rufą nigdy nas nie zatrzymuje
      if (myFwd < -0.15) continue;

      // Statki płynące na tym samym akwenie w przeciwnych kierunkach mają rozdzielone równoległe pasy TSS:
      // mijają się bezpiecznie po burtach na wszystkich dwutorowych wodach (z wyjątkiem 1-nitkowych kanałów Suez/Panama)
      const lateralGap = Math.abs(vessel.currentLaneOffset) + Math.abs(other.currentLaneOffset);
      const isSeparatedOppositePass =
        other.corridorIndex === vessel.corridorIndex &&
        other.direction !== vessel.direction &&
        (vessel.isHarborLocal ? lateralGap >= 0.0022 : lateralGap >= 0.038);

      if (isSeparatedOppositePass) {
        continue;
      }

      // Asymetryczne pierwszeństwo COLREG: nigdy nie zatrzymuje obu krzyżujących się jednostek naraz
      const isOvertaking = myFwd > 0.25 && otherFwdTowardMe < 0.20;
      const isCrossingOrHead = myFwd >= -0.05 && otherFwdTowardMe >= -0.05;
      let iShouldYield = false;

      if (isOvertaking) {
        iShouldYield = true;
      } else if (isCrossingOrHead) {
        if (myStbd > 0.12 && otherStbdTowardMe <= 0.12) {
          iShouldYield = true;
        } else if (otherStbdTowardMe > 0.12 && myStbd <= 0.12) {
          iShouldYield = false;
        } else {
          iShouldYield = i > j;
        }
      } else if (myFwd > 0.05 && dist <= hardSep) {
        iShouldYield = i > j || other.speedFactor < 0.2;
      }

      if (iShouldYield) {
        blockingSet.add(j);
        const proximityFactor = clamp(
          (dist - hardSep) / Math.max(1e-5, softSep - hardSep),
          0,
          1
        );
        targetSpeedFactor = Math.min(targetSpeedFactor, proximityFactor);
      }
    }

    const accelBlend =
      targetSpeedFactor < vessel.speedFactor
        ? Math.min(1, dtSeconds * 8.0)
        : Math.min(1, dtSeconds * 3.0);
    vessel.speedFactor =
      vessel.speedFactor + (targetSpeedFactor - vessel.speedFactor) * accelBlend;

    // 3. Przeliczenie postępu na szlaku
    let nextProgress =
      vessel.progress + vessel.direction * rateT * vessel.speedFactor * dtSeconds;
    let nextDirection = vessel.direction;

    if (nextProgress >= 0.96) {
      nextProgress = 0.96;
      nextDirection = -1;
      const tmp = vessel.originPort;
      vessel.originPort = vessel.destinationPort;
      vessel.destinationPort = tmp;
      vessel.routeCoordinates = [...corridor.waypoints].reverse();
    } else if (nextProgress <= 0.04) {
      nextProgress = 0.04;
      nextDirection = 1;
      const tmp = vessel.originPort;
      vessel.originPort = vessel.destinationPort;
      vessel.destinationPort = tmp;
      vessel.routeCoordinates = corridor.waypoints;
    }

    const centerSample = sampleCorridorAtT(
      vessel.corridorIndex,
      nextProgress,
      nextDirection,
      vessel.laneFactor
    );
    const desiredOffset = centerSample.localHalfWidth * vessel.laneFactor;
    const nextOffset =
      vessel.currentLaneOffset +
      (desiredOffset - vessel.currentLaneOffset) * Math.min(1, dtSeconds * 2.2);

    const finalSample = sampleCorridorAtT(
      vessel.corridorIndex,
      nextProgress,
      nextDirection,
      vessel.laneFactor,
      nextOffset
    );
    const wrappedLng = normalizeLng(finalSample.rawLng);

    // 4. Twarda weryfikacja antykolizyjna (chroni również przed wjechaniem w stojący statek na skrzyżowaniu)
    let positionBlocked = false;
    for (let j = 0; j < fleet.length; j++) {
      if (i === j) continue;
      const other = fleet[j];
      if (vessel.isHarborLocal !== other.isHarborLocal && !vessel.isHarborLocal) {
        continue;
      }

      const lateralGap =
        Math.abs(vessel.currentLaneOffset) + Math.abs(other.currentLaneOffset);
      const isSeparatedOppositePass =
        other.corridorIndex === vessel.corridorIndex &&
        other.direction !== vessel.direction &&
        (vessel.isHarborLocal ? lateralGap >= 0.0022 : lateralGap >= 0.038);
      if (isSeparatedOppositePass) continue;

      const curDistInfo = normalizedDistanceDeg(
        vessel.lng,
        vessel.lat,
        other.lng,
        other.lat
      );
      const nextDist = normalizedDistanceDeg(
        wrappedLng,
        finalSample.lat,
        other.lng,
        other.lat
      ).dist;
      const { hardSep } = getSeparationThresholds(
        vessel.isHarborLocal,
        other.isHarborLocal,
        finalSample.localHalfWidth
      );

      if (nextDist < hardSep && nextDist < curDistInfo.dist) {
        if (blockingSet.has(j) || nextDist < hardSep * 0.90) {
          positionBlocked = true;
          break;
        }
      }
    }

    if (positionBlocked) {
      vessel.speedFactor = 0;
      if (!skipWakeRebuild) {
        vessel.wakeCoordinates = buildWakePolyline(
          vessel.corridorIndex,
          vessel.progress,
          vessel.direction,
          vessel.laneFactor,
          vessel.currentLaneOffset,
          vessel.speedFactor,
          vessel.lng,
          mySample.rawLng,
          vessel.lat
        );
      }
      continue;
    }

    vessel.progress = nextProgress;
    vessel.direction = nextDirection;
    vessel.currentLaneOffset = nextOffset;
    vessel.lng = wrappedLng;
    vessel.lat = finalSample.lat;
    vessel.heading = finalSample.heading;
    if (!skipWakeRebuild) {
      vessel.wakeCoordinates = buildWakePolyline(
        vessel.corridorIndex,
        nextProgress,
        nextDirection,
        vessel.laneFactor,
        nextOffset,
        vessel.speedFactor,
        wrappedLng,
        finalSample.rawLng,
        finalSample.lat
      );
    }
  }

  return fleet;
}
