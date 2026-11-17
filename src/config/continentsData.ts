export type ContinentId =
  | 'north-america'
  | 'europe'
  | 'asia'
  | 'south-america'
  | 'africa'
  | 'oceania'
  | 'antarctica'
  | 'arctic';

export interface SubRegionInfo {
  id: string;
  name: string;
  englishName: string;
  code: string;
  category: 'Państwo' | 'Stan USA' | 'Prowincja Kanady' | 'Wyspa / Archipelag' | 'Region Polarny';
  capital: string;
  population: string;
  areaKm2: string;
  center: [number, number];
  zoom: number;
  flag: string;
  wikipediaTitle?: string;
  wildlife?: string;
  geographyNote?: string;
}

export interface ContinentInfo {
  id: ContinentId;
  name: string;
  englishName: string;
  emoji: string;
  tagline: string;
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
  bbox: [[number, number], [number, number]];
  areaKm2: string;
  population: string;
  countriesCountLabel: string;
  gdpNominal: string;
  highestPeak: {
    name: string;
    elevation: string;
    location: string;
  };
  largestMetropolis: {
    name: string;
    population: string;
  };
  climateAndBiomes: string;
  iconicWildlife: {
    name: string;
    habitat: string;
    description: string;
  }[];
  accentColor: string;
  funFacts: string[];
  subRegions: SubRegionInfo[];
  countryIsoCodes: string[];
}

export const CONTINENTS_DATA: ContinentInfo[] = [
  {
    id: 'north-america',
    name: 'Ameryka Północna',
    englishName: 'North America',
    emoji: '🗽',
    tagline: 'Od arktycznej tundry Kanady i Alaski po wielkie metropolie USA, Meksyku i archipelagi Karaibów',
    center: [-97.5, 39.0],
    zoom: 3.45,
    pitch: 48,
    bearing: -5,
    bbox: [
      [-168.0, 7.0],
      [-52.0, 72.0],
    ],
    areaKm2: '24 709 000 km²',
    population: '604,2 mln',
    countriesCountLabel: '23 państwa · 50 stanów USA · 10 prowincji Kanady · Wyspy Karaibskie',
    gdpNominal: '$31,8 bln USD',
    highestPeak: {
      name: 'Denali (Mount McKinley)',
      elevation: '6 190 m n.p.m.',
      location: 'Pasmo Alaska, USA',
    },
    largestMetropolis: {
      name: 'Meksyk (CDMX) / Nowy Jork (NYC)',
      population: '22,3 mln / 20,1 mln',
    },
    climateAndBiomes:
      'Wszystkie strefy klimatyczne Ziemi: tajga borealna, Wielkie Równiny (prerie), pustynie Mojave i Sonora, Kordyliery oraz wilgotne lasy równikowe Ameryki Środkowej.',
    iconicWildlife: [
      {
        name: 'Bizon amerykański (Bison bison)',
        habitat: 'Park Narodowy Yellowstone i Wielkie Równiny',
        description: 'Największy ssak lądowy Ameryki Północnej, symbol ochrony przyrody w USA i Kanadzie.',
      },
      {
        name: 'Niedźwiedź grizzly (Ursus arctos horribilis)',
        habitat: 'Góry Skaliste, Alaska, Kolumbia Brytyjska',
        description: 'Potężny drapieżnik szczytowy zamieszkujący górskie lasy i doliny rzek łososiowych.',
      },
      {
        name: 'Bielik amerykański (Haliaeetus leucocephalus)',
        habitat: 'Wybrzeża, wielkie jeziora i doliny rzeczne',
        description: 'Ptak narodowy USA o rozpiętości skrzydeł przekraczającej 2,3 metra.',
      },
      {
        name: 'Kwezal herbowy i Jaguar amerykański',
        habitat: 'Lasy mgliste Meksyku, Gwatemali i Kostaryki',
        description: 'Klejnoty bioróżnorodności neotropikalnej Ameryki Środkowej.',
      },
    ],
    accentColor: '#ffb829',
    funFacts: [
      'Jezioro Górne (Lake Superior) jest największym słodkowodnym jeziorem na Ziemi pod względem powierzchni (82 100 km²).',
      'Park Narodowy Yellowstone (założony w 1872 r.) jest najstarszym parkiem narodowym na świecie i skupia ponad połowę gejzerów Ziemi.',
      'System autostrad międzystanowych USA (Interstate Highway System) liczy ponad 78 000 km wielopasmowych arterii.',
    ],
    countryIsoCodes: [
      'USA', 'CAN', 'MEX', 'GTM', 'CUB', 'HTI', 'DOM', 'HND', 'NIC', 'SLV', 'CRI', 'PAN', 'JAM', 'BHS', 'BLZ', 'PRI', 'TTO',
    ],
    subRegions: [
      { id: 'us-ny', name: 'Nowy Jork (Stan)', englishName: 'New York', code: 'US-NY', category: 'Stan USA', capital: 'Albany (Metropolia: NYC)', population: '19,6 mln', areaKm2: '141 300 km²', center: [-74.006, 40.7128], zoom: 6.5, flag: '🇺🇸', wikipediaTitle: 'Nowy_Jork_(stan)' },
      { id: 'us-ca', name: 'Kalifornia', englishName: 'California', code: 'US-CA', category: 'Stan USA', capital: 'Sacramento (LA / SF)', population: '38,9 mln', areaKm2: '423 970 km²', center: [-119.4179, 36.7783], zoom: 5.8, flag: '🇺🇸', wikipediaTitle: 'Kalifornia' },
      { id: 'us-tx', name: 'Teksas', englishName: 'Texas', code: 'US-TX', category: 'Stan USA', capital: 'Austin (Houston / Dallas)', population: '30,5 mln', areaKm2: '695 662 km²', center: [-99.9018, 31.9686], zoom: 5.6, flag: '🇺🇸', wikipediaTitle: 'Teksas' },
      { id: 'us-fl', name: 'Floryda', englishName: 'Florida', code: 'US-FL', category: 'Stan USA', capital: 'Tallahassee (Miami)', population: '22,6 mln', areaKm2: '170 312 km²', center: [-81.5158, 27.6648], zoom: 6.2, flag: '🇺🇸', wikipediaTitle: 'Floryda' },
      { id: 'us-il', name: 'Illinois', englishName: 'Illinois', code: 'US-IL', category: 'Stan USA', capital: 'Springfield (Chicago)', population: '12,6 mln', areaKm2: '149 995 km²', center: [-89.3985, 40.6331], zoom: 6.3, flag: '🇺🇸', wikipediaTitle: 'Illinois' },
      { id: 'us-wa', name: 'Waszyngton (Stan)', englishName: 'Washington', code: 'US-WA', category: 'Stan USA', capital: 'Olympia (Seattle)', population: '7,8 mln', areaKm2: '184 661 km²', center: [-120.7401, 47.7511], zoom: 6.3, flag: '🇺🇸', wikipediaTitle: 'Waszyngton_(stan)' },
      { id: 'us-nv', name: 'Nevada', englishName: 'Nevada', code: 'US-NV', category: 'Stan USA', capital: 'Carson City (Las Vegas)', population: '3,2 mln', areaKm2: '286 380 km²', center: [-116.4194, 38.8026], zoom: 6.1, flag: '🇺🇸', wikipediaTitle: 'Nevada' },
      { id: 'us-WY', name: 'Wyoming (Yellowstone)', englishName: 'Wyoming', code: 'US-WY', category: 'Stan USA', capital: 'Cheyenne', population: '0,58 mln', areaKm2: '253 335 km²', center: [-107.2903, 43.076], zoom: 6.2, flag: '🇺🇸', wikipediaTitle: 'Wyoming' },
      { id: 'us-az', name: 'Arizona (Grand Canyon)', englishName: 'Arizona', code: 'US-AZ', category: 'Stan USA', capital: 'Phoenix', population: '7,4 mln', areaKm2: '295 234 km²', center: [-111.0937, 34.0489], zoom: 6.1, flag: '🇺🇸', wikipediaTitle: 'Arizona' },
      { id: 'us-ak', name: 'Alaska', englishName: 'Alaska', code: 'US-AK', category: 'Stan USA', capital: 'Juneau (Anchorage)', population: '0,73 mln', areaKm2: '1 723 337 km²', center: [-152.4044, 64.2008], zoom: 4.5, flag: '🇺🇸', wikipediaTitle: 'Alaska' },
      { id: 'us-hi', name: 'Hawaje (Archipelag)', englishName: 'Hawaii', code: 'US-HI', category: 'Wyspa / Archipelag', capital: 'Honolulu', population: '1,44 mln', areaKm2: '28 311 km²', center: [-157.8583, 21.3069], zoom: 6.8, flag: '🌺', wikipediaTitle: 'Hawaje' },
      { id: 'usa', name: 'Stany Zjednoczone (USA)', englishName: 'United States of America', code: 'USA', category: 'Państwo', capital: 'Waszyngton D.C.', population: '335,9 mln', areaKm2: '9 833 520 km²', center: [-98.5795, 39.8283], zoom: 4.1, flag: '🇺🇸', wikipediaTitle: 'Stany_Zjednoczone' },
      { id: 'can', name: 'Kanada', englishName: 'Canada', code: 'CAN', category: 'Państwo', capital: 'Ottawa', population: '40,5 mln', areaKm2: '9 984 670 km²', center: [-106.3468, 56.1304], zoom: 3.7, flag: '🇨🇦', wikipediaTitle: 'Kanada' },
      { id: 'mex', name: 'Meksyk', englishName: 'Mexico', code: 'MEX', category: 'Państwo', capital: 'Meksyk (CDMX)', population: '129,4 mln', areaKm2: '1 964 375 km²', center: [-102.5528, 23.6345], zoom: 4.8, flag: '🇲🇽', wikipediaTitle: 'Meksyk' },
      { id: 'cub', name: 'Kuba (Wyspa)', englishName: 'Cuba', code: 'CUB', category: 'Wyspa / Archipelag', capital: 'Hawana', population: '11,1 mln', areaKm2: '109 884 km²', center: [-77.7812, 21.5218], zoom: 6.2, flag: '🇨🇺', wikipediaTitle: 'Kuba' },
      { id: 'cri', name: 'Kostaryka', englishName: 'Costa Rica', code: 'CRI', category: 'Państwo', capital: 'San José', population: '5,2 mln', areaKm2: '51 100 km²', center: [-83.7534, 9.7489], zoom: 6.8, flag: '🇨🇷', wikipediaTitle: 'Kostaryka' },
      { id: 'pan', name: 'Panama', englishName: 'Panama', code: 'PAN', category: 'Państwo', capital: 'Panama', population: '4,4 mln', areaKm2: '75 417 km²', center: [-80.7821, 8.538], zoom: 6.8, flag: '🇵🇦', wikipediaTitle: 'Panama' },
    ],
  },
  {
    id: 'europe',
    name: 'Europa',
    englishName: 'Europe',
    emoji: '🇪🇺',
    tagline: 'Kolebka architektury klasycznej, gęstej sieci komunikacyjnej, Alp oraz wysp Atlantyku i Morza Śródziemnego',
    center: [15.2, 50.5],
    zoom: 3.95,
    pitch: 48,
    bearing: 4,
    bbox: [
      [-25.0, 35.0],
      [45.0, 71.5],
    ],
    areaKm2: '10 530 000 km²',
    population: '745,1 mln',
    countriesCountLabel: '46 państw europejskich + Wyspy Brytyjskie, Islandia i Archipelagi Śródziemnomorskie',
    gdpNominal: '$26,4 bln USD',
    highestPeak: {
      name: 'Mont Blanc / Elbrus',
      elevation: '4 808 m / 5 642 m n.p.m.',
      location: 'Alpy (Francja/Włochy) / Kaukaz',
    },
    largestMetropolis: {
      name: 'Stambuł / Londyn / Paryż',
      population: '15,9 mln / 14,4 mln / 11,2 mln',
    },
    climateAndBiomes:
      'Klimat umiarkowany morski i kontynentalny, śródziemnomorska makia na południu, piętra alpejskie w Alpach i Karpatach oraz subarktyczna tundra w Skandynawii i na Islandii.',
    iconicWildlife: [
      {
        name: 'Żubr europejski (Bison bonasus)',
        habitat: 'Puszcza Białowieska (Polska / Białoruś)',
        description: 'Największy ssak lądowy Europy, uratowany od wyginięcia dzięki polskim przyrodnikom.',
      },
      {
        name: 'Ryś euroazjatycki i Wilk szary',
        habitat: 'Karpaty, Puszcza Białowieska, Skandynawia',
        description: 'Kluczowe drapieżniki utrzymujące równowagę ekosystemów leśnych Europy.',
      },
      {
        name: 'Kozica alpejska i Świstak',
        habitat: 'Tatry, Alpy, Pireneje',
        description: 'Gatunki wysokogórskie przystosowane do życia powyżej piętra kosodrzewiny.',
      },
      {
        name: 'Maskonur atlantycki (Fratercula arctica)',
        habitat: 'Klify Islandii, Wysp Owczych, Szkocji i Norwegii',
        description: 'Charakterystyczny ptak morski północnego Atlantyku o barwnym dziobie.',
      },
    ],
    accentColor: '#ffb829',
    funFacts: [
      'Białowieski Park Narodowy chroni ostatni na Niżu Europejskim fragment lasu pierwotnego i największą wolną populację żubra.',
      'Europa posiada najgęstszą na świecie transgraniczną sieć zelektryfikowanych kolei dużych prędkości oraz autostrad.',
      'Islandia leży bezpośrednio na Grzbiecie Śródatlantyckim, na styku płyt tektonicznych Ameryki Północnej i Eurazji.',
    ],
    countryIsoCodes: [
      'POL', 'DEU', 'FRA', 'GBR', 'ITA', 'ESP', 'PRT', 'NLD', 'BEL', 'LUX', 'CHE', 'AUT', 'CZE', 'SVK',
      'HUN', 'ROU', 'BGR', 'GRC', 'HRV', 'SVN', 'SRB', 'BIH', 'MNE', 'ALB', 'MKD', 'NOR', 'SWE', 'FIN',
      'DNK', 'ISL', 'IRL', 'EST', 'LVA', 'LTU', 'UKR', 'BLR', 'MDA', 'CYP', 'MLT',
    ],
    subRegions: [
      { id: 'pol', name: 'Polska', englishName: 'Poland', code: 'POL', category: 'Państwo', capital: 'Warszawa', population: '37,6 mln', areaKm2: '312 696 km²', center: [19.1451, 51.9194], zoom: 6.0, flag: '🇵🇱', wikipediaTitle: 'Polska', wildlife: 'Żubr europejski, Bielik, Ryś, Bocian biały' },
      { id: 'deu', name: 'Niemcy', englishName: 'Germany', code: 'DEU', category: 'Państwo', capital: 'Berlin', population: '84,5 mln', areaKm2: '357 592 km²', center: [10.4515, 51.1657], zoom: 5.9, flag: '🇩🇪', wikipediaTitle: 'Niemcy' },
      { id: 'fra', name: 'Francja', englishName: 'France', code: 'FRA', category: 'Państwo', capital: 'Paryż', population: '68,2 mln', areaKm2: '551 695 km²', center: [2.2137, 46.2276], zoom: 5.7, flag: '🇫🇷', wikipediaTitle: 'Francja' },
      { id: 'gbr', name: 'Wielka Brytania (Wyspa)', englishName: 'United Kingdom', code: 'GBR', category: 'Wyspa / Archipelag', capital: 'Londyn', population: '67,7 mln', areaKm2: '242 495 km²', center: [-2.5, 54.0], zoom: 5.8, flag: '🇬🇧', wikipediaTitle: 'Wielka_Brytania' },
      { id: 'ita', name: 'Włochy', englishName: 'Italy', code: 'ITA', category: 'Państwo', capital: 'Rzym', population: '58,9 mln', areaKm2: '301 340 km²', center: [12.5674, 41.8719], zoom: 5.8, flag: '🇮🇹', wikipediaTitle: 'Włochy' },
      { id: 'esp', name: 'Hiszpania', englishName: 'Spain', code: 'ESP', category: 'Państwo', capital: 'Madryt', population: '48,6 mln', areaKm2: '505 990 km²', center: [-3.7492, 40.4637], zoom: 5.8, flag: '🇪🇸', wikipediaTitle: 'Hiszpania' },
      { id: 'isl', name: 'Islandia (Wyspa)', englishName: 'Iceland', code: 'ISL', category: 'Wyspa / Archipelag', capital: 'Reykjavík', population: '0,39 mln', areaKm2: '103 000 km²', center: [-19.0208, 64.9631], zoom: 6.0, flag: '🇮🇸', wikipediaTitle: 'Islandia', wildlife: 'Maskonur atlantycki, Lis polarny, Wieloryby' },
      { id: 'nor', name: 'Norwegia', englishName: 'Norway', code: 'NOR', category: 'Państwo', capital: 'Oslo', population: '5,5 mln', areaKm2: '385 207 km²', center: [9.5, 61.5], zoom: 5.1, flag: '🇳🇴', wikipediaTitle: 'Norwegia' },
      { id: 'swe', name: 'Szwecja', englishName: 'Sweden', code: 'SWE', category: 'Państwo', capital: 'Sztokholm', population: '10,6 mln', areaKm2: '450 295 km²', center: [16.5, 62.0], zoom: 5.1, flag: '🇸🇪', wikipediaTitle: 'Szwecja' },
      { id: 'che', name: 'Szwajcaria', englishName: 'Switzerland', code: 'CHE', category: 'Państwo', capital: 'Berno (Zurych)', population: '8,9 mln', areaKm2: '41 285 km²', center: [8.2275, 46.8182], zoom: 7.1, flag: '🇨🇭', wikipediaTitle: 'Szwajcaria' },
      { id: 'grc', name: 'Grecja i Archipelag Egejski', englishName: 'Greece', code: 'GRC', category: 'Wyspa / Archipelag', capital: 'Ateny', population: '10,4 mln', areaKm2: '131 957 km²', center: [21.8243, 39.0742], zoom: 6.2, flag: '🇬🇷', wikipediaTitle: 'Grecja' },
      { id: 'ukr', name: 'Ukraina', englishName: 'Ukraine', code: 'UKR', category: 'Państwo', capital: 'Kijów', population: '37,9 mln', areaKm2: '603 628 km²', center: [31.1656, 48.3794], zoom: 5.5, flag: '🇺🇦', wikipediaTitle: 'Ukraina' },
    ],
  },
  {
    id: 'asia',
    name: 'Azja',
    englishName: 'Asia',
    emoji: '🏮',
    tagline: 'Największy kontynent Ziemi — od Himalajów i Pustyni Arabskiej po Archipelag Japoński i Indonezję',
    center: [95.0, 32.0],
    zoom: 3.0,
    pitch: 46,
    bearing: 0,
    bbox: [
      [26.0, -11.0],
      [146.0, 72.0],
    ],
    areaKm2: '44 579 000 km²',
    population: '4,78 mld',
    countriesCountLabel: '49 państw + Archipelag Japoński, Filipiny, Indonezja (17 500 wysp) i Cejlon',
    gdpNominal: '$42,1 bln USD',
    highestPeak: {
      name: 'Mount Everest (Czomolungma)',
      elevation: '8 848,86 m n.p.m.',
      location: 'Himalaje (Nepal / Tybet)',
    },
    largestMetropolis: {
      name: 'Tokio-Jokohama',
      population: '37,4 mln mieszkańców',
    },
    climateAndBiomes:
      'Od syberyjskiej tajgi i stepów Azji Centralnej, przez najwyższe pasmo górskie świata (Himalaje i Karakorum), po lasy monsunowe i równikowe Archipelagu Malajskiego.',
    iconicWildlife: [
      {
        name: 'Panda wielka (Ailuropoda melanoleuca)',
        habitat: 'Górskie lasy bambusowe Syczuanu (Chiny)',
        description: 'Endemiczny gatunek niedźwiedziowatych i globalny symbol ochrony zagrożonych gatunków.',
      },
      {
        name: 'Tygrys bengalski i syberyjski (Panthera tigris)',
        habitat: 'Indie (Sundarbany), Daleki Wschód, Sumatra',
        description: 'Największy drapieżny kot na Ziemi.',
      },
      {
        name: 'Irbis śnieżny (Panthera uncia)',
        habitat: 'Himalaje, Tienszan, Pamir i Ałtaj (powyżej 3 500 m n.p.m.)',
        description: 'Nieuchwytny „duch gór” doskonale przystosowany do mroźnych grani wysokogórskich.',
      },
      {
        name: 'Orangutan borneański i Waran z Komodo',
        habitat: 'Wyspy Borneo, Sumatra i archipelag Komodo (Indonezja)',
        description: 'Unikalne gatunki wyspiarskie Azji Południowo-Wschodniej.',
      },
    ],
    accentColor: '#ffb829',
    funFacts: [
      'Indonezja jest największym państwem wyspiarskim świata — obejmuje ponad 17 508 wysp, w tym Jawę, Sumatrę i Borneo.',
      'W Azji mieszka niemal 60% całej populacji ludzkiej oraz znajduje się 8 z 10 najwyższych wieżowców świata (na czele z Burj Khalifa — 828 m).',
      'Jezioro Bajkał zawiera 22% światowych zasobów płynnej słodkiej wody powierzchniowej i osiąga głębokość 1 642 m.',
    ],
    countryIsoCodes: [
      'CHN', 'IND', 'JPN', 'KOR', 'IDN', 'PHL', 'VNM', 'THA', 'MYS', 'SGP', 'MMR', 'KHM', 'LAO',
      'BGD', 'PAK', 'LKA', 'NPL', 'BTN', 'AFG', 'IRN', 'IRQ', 'SAU', 'ARE', 'QAT', 'KWT', 'OMN',
      'YEM', 'JOR', 'ISR', 'LBN', 'SYR', 'TUR', 'KAZ', 'UZB', 'TKM', 'KGZ', 'TJK', 'MNG', 'TWN',
    ],
    subRegions: [
      { id: 'jpn', name: 'Japonia (Archipelag)', englishName: 'Japan', code: 'JPN', category: 'Wyspa / Archipelag', capital: 'Tokio', population: '124,3 mln', areaKm2: '377 975 km²', center: [138.2529, 36.2048], zoom: 5.5, flag: '🇯🇵', wikipediaTitle: 'Japonia', wildlife: 'Makak japoński (śnieżny), Żuraw mandżurski, Serau' },
      { id: 'chn', name: 'Chiny', englishName: 'China', code: 'CHN', category: 'Państwo', capital: 'Pekin (Szanghaj)', population: '1 410 mln', areaKm2: '9 596 961 km²', center: [104.1954, 35.8617], zoom: 4.1, flag: '🇨🇳', wikipediaTitle: 'Chiny', wildlife: 'Panda wielka, Irbis śnieżny, Małpa złota' },
      { id: 'ind', name: 'Indie', englishName: 'India', code: 'IND', category: 'Państwo', capital: 'Nowe Delhi', population: '1 428 mln', areaKm2: '3 287 263 km²', center: [78.9629, 20.5937], zoom: 4.5, flag: '🇮🇳', wikipediaTitle: 'Indie', wildlife: 'Tygrys bengalski, Słoń indyjski, Nosorożec pancerny' },
      { id: 'idn', name: 'Indonezja (17 500 Wysp)', englishName: 'Indonesia', code: 'IDN', category: 'Wyspa / Archipelag', capital: 'Dżakarta', population: '277,5 mln', areaKm2: '1 904 569 km²', center: [113.9213, -0.7893], zoom: 4.4, flag: '🇮🇩', wikipediaTitle: 'Indonezja', wildlife: 'Orangutan, Waran z Komodo, Tygrys sumatrzański' },
      { id: 'phl', name: 'Filipiny (Archipelag)', englishName: 'Philippines', code: 'PHL', category: 'Wyspa / Archipelag', capital: 'Manila', population: '117,3 mln', areaKm2: '300 000 km²', center: [121.774, 12.8797], zoom: 5.4, flag: '🇵🇭', wikipediaTitle: 'Filipiny' },
      { id: 'are', name: 'Zjednoczone Emiraty Arabskie', englishName: 'United Arab Emirates', code: 'ARE', category: 'Państwo', capital: 'Abu Zabi (Dubaj)', population: '10,2 mln', areaKm2: '83 600 km²', center: [54.3773, 24.4539], zoom: 6.7, flag: '🇦🇪', wikipediaTitle: 'Zjednoczone_Emiraty_Arabskie' },
      { id: 'kor', name: 'Korea Południowa', englishName: 'South Korea', code: 'KOR', category: 'Państwo', capital: 'Seul', population: '51,7 mln', areaKm2: '100 210 km²', center: [127.7669, 35.9078], zoom: 6.5, flag: '🇰🇷', wikipediaTitle: 'Korea_Południowa' },
      { id: 'JOR', name: 'Jordania (Petra)', englishName: 'Jordan', code: 'JOR', category: 'Państwo', capital: 'Amman', population: '11,3 mln', areaKm2: '89 342 km²', center: [36.2384, 30.5852], zoom: 6.5, flag: '🇯🇴', wikipediaTitle: 'Jordania' },
      { id: 'lka', name: 'Sri Lanka (Wyspa Cejlon)', englishName: 'Sri Lanka', code: 'LKA', category: 'Wyspa / Archipelag', capital: 'Kolombo', population: '22,2 mln', areaKm2: '65 610 km²', center: [80.7718, 7.8731], zoom: 6.8, flag: '🇱🇰', wikipediaTitle: 'Sri_Lanka' },
    ],
  },
  {
    id: 'south-america',
    name: 'Ameryka Południowa',
    englishName: 'South America',
    emoji: '⛰️',
    tagline: 'Od Puszczy Amazońskiej i szczytów Andów z Machu Picchu po Patagonię i Wyspy Galapagos',
    center: [-59.0, -19.0],
    zoom: 3.3,
    pitch: 46,
    bearing: 8,
    bbox: [
      [-82.0, -56.0],
      [-34.0, 13.0],
    ],
    areaKm2: '17 840 000 km²',
    population: '439,7 mln',
    countriesCountLabel: '12 państw + Archipelag Galapagos i Ziemia Ognista',
    gdpNominal: '$4,5 bln USD',
    highestPeak: {
      name: 'Aconcagua',
      elevation: '6 961 m n.p.m.',
      location: 'Andy, Argentyna',
    },
    largestMetropolis: {
      name: 'São Paulo / Buenos Aires',
      population: '22,6 mln / 15,5 mln',
    },
    climateAndBiomes:
      'Największy na Ziemi wilgotny las równikowy (Amazonia), wysokogórskie Altiplano w Andach, najsuchsza pustynia świata Atakama, trawiasta Pampa i lodowce Patagonii.',
    iconicWildlife: [
      {
        name: 'Jaguar amerykański (Panthera onca) i Anakonda zielona',
        habitat: 'Dorzecze Amazonki i Pantanal (Brazylia, Peru, Kolumbia)',
        description: 'Szczytowe drapieżniki największego ekosystemu lasu deszczowego na naszej planecie.',
      },
      {
        name: 'Kondor wielki (Vultur gryphus) i Wikunia andyjska',
        habitat: 'Wysokie Andy (Peru, Chile, Boliwia, Argentyna)',
        description: 'Symbol Andów o rozpiętości skrzydeł przekraczającej 3,2 metra.',
      },
      {
        name: 'Żółw słoniowy i Legwan morski z Galapagos',
        habitat: 'Archipelag Galapagos (Ekwador)',
        description: 'Unikalne endemity wyspiarskie, które zainspirowały teorię ewolucji Karola Darwina.',
      },
      {
        name: 'Tukan wielki, Ara hiacyntowa i Leniwiec trójpalczasty',
        habitat: 'Korony drzew Puszczy Amazońskiej',
        description: 'Symbol niezwykłej bioróżnorodności neotropików.',
      },
    ],
    accentColor: '#ffb829',
    funFacts: [
      'Amazonia skupia około 10% wszystkich znanych nauce gatunków zwierząt i roślin występujących na Ziemi.',
      'Starożytne miasto Inków Machu Picchu leży na wysokości 2 090–2 400 m n.p.m. na grzbiecie górskim w peruwiańskich Andach.',
      'Andy to najdłuższy kontynentalny łańcuch górski świata (ponad 7 000 km długości).',
    ],
    countryIsoCodes: [
      'BRA', 'ARG', 'COL', 'PER', 'CHL', 'VEN', 'ECU', 'BOL', 'PRY', 'URY', 'GUY', 'SUR',
    ],
    subRegions: [
      { id: 'bra', name: 'Brazylia', englishName: 'Brazil', code: 'BRA', category: 'Państwo', capital: 'Brasília (São Paulo / Rio)', population: '216,4 mln', areaKm2: '8 515 767 km²', center: [-51.9253, -14.235], zoom: 4.2, flag: '🇧🇷', wikipediaTitle: 'Brazylia' },
      { id: 'arg', name: 'Argentyna', englishName: 'Argentina', code: 'ARG', category: 'Państwo', capital: 'Buenos Aires', population: '46,6 mln', areaKm2: '2 780 400 km²', center: [-63.6167, -38.4161], zoom: 4.4, flag: '🇦🇷', wikipediaTitle: 'Argentyna' },
      { id: 'per', name: 'Peru (Machu Picchu)', englishName: 'Peru', code: 'PER', category: 'Państwo', capital: 'Lima', population: '34,3 mln', areaKm2: '1 285 216 km²', center: [-75.0152, -9.19], zoom: 5.3, flag: '🇵🇪', wikipediaTitle: 'Peru' },
      { id: 'col', name: 'Kolumbia', englishName: 'Colombia', code: 'COL', category: 'Państwo', capital: 'Bogota', population: '52,1 mln', areaKm2: '1 141 748 km²', center: [-74.2973, 4.5709], zoom: 5.5, flag: '🇨🇴', wikipediaTitle: 'Kolumbia' },
      { id: 'chl', name: 'Chile', englishName: 'Chile', code: 'CHL', category: 'Państwo', capital: 'Santiago', population: '19,6 mln', areaKm2: '756 102 km²', center: [-71.543, -35.6751], zoom: 4.8, flag: '🇨🇱', wikipediaTitle: 'Chile' },
      { id: 'galapagos', name: 'Wyspy Galapagos (Archipelag)', englishName: 'Ecuador', code: 'ECU', category: 'Wyspa / Archipelag', capital: 'Puerto Baquerizo Moreno', population: '0,03 mln', areaKm2: '8 010 km²', center: [-90.9656, -0.9538], zoom: 6.8, flag: '🐢', wikipediaTitle: 'Galapagos', wildlife: 'Żółw słoniowy, Legwan morski, Pingwin równikowy' },
    ],
  },
  {
    id: 'africa',
    name: 'Afryka',
    englishName: 'Africa',
    emoji: '🦁',
    tagline: 'Kontynent Wielkiej Migracji w Serengeti, Sahary, Piramid w Gizie oraz wyspy Madagaskar',
    center: [21.0, 2.5],
    zoom: 3.25,
    pitch: 46,
    bearing: 0,
    bbox: [
      [-18.0, -35.0],
      [52.0, 38.0],
    ],
    areaKm2: '30 370 000 km²',
    population: '1,46 mld',
    countriesCountLabel: '54 państwa + Madagaskar, Zanzibar, Seszele i Wyspy Kanaryjskie',
    gdpNominal: '$3,1 bln USD',
    highestPeak: {
      name: 'Kilimandżaro (Uhuru Peak)',
      elevation: '5 895 m n.p.m.',
      location: 'Tanzania',
    },
    largestMetropolis: {
      name: 'Kair / Lagos',
      population: '22,2 mln / 21,3 mln',
    },
    climateAndBiomes:
      'Rozległe sawanny Afryki Wschodniej i Południowej (Serengeti, Masai Mara), największa gorąca pustynia Ziemi (Sahara), lasy deszczowe Kotliny Konga oraz endemiczne ekosystemy Madagaskaru.',
    iconicWildlife: [
      {
        name: 'Wielka Piątka Afryki (Lew, Słoń afrykański, Lampart, Bawół, Nosorożec)',
        habitat: 'Park Narodowy Serengeti (Tanzania), Masai Mara (Kenia), Kruger (RPA)',
        description: 'Najsłynniejszy na świecie zespół wielkich ssaków zamieszkujących afrykańską sawannę.',
      },
      {
        name: 'Goryl górski (Gorilla beringei beringei)',
        habitat: 'Góry Wirunga (Rwanda, Uganda, DR Konga)',
        description: 'Największy żyjący naczelny, zamieszkujący gęste górskie lasy mgliste.',
      },
      {
        name: 'Lemur katta (Lemur catta) i Kameleon olbrzymi',
        habitat: 'Wyspa Madagaskar',
        description: 'Ponad 90% gatunków flory i fauny Madagaskaru to endemity niewystępujące nigdzie indziej na Ziemi.',
      },
      {
        name: 'Żyrafa masajska, Gepard i Zebra stepowa',
        habitat: 'Równiny Afryki Wschodniej',
        description: 'Uczestnicy corocznej Wielkiej Migracji ponad 2 milionów zwierząt kopytnych.',
      },
    ],
    accentColor: '#ffb829',
    funFacts: [
      'Madagaskar (587 041 km²) jest czwartą co do wielkości wyspą świata — oddzielił się od subkontynentu indyjskiego ok. 88 mln lat temu.',
      'W Parku Narodowym Serengeti odbywa się największa na Ziemi lądowa migracja ssaków (ok. 1,5 mln antylop gnu i 300 tys. zebr).',
      'Piramida Cheopsa w Gizie jest jedynym zachowanym do dziś obiektem z antycznej listy Siedmiu Cudów Świata.',
    ],
    countryIsoCodes: [
      'EGY', 'MAR', 'DZA', 'TUN', 'LBY', 'NGA', 'GHA', 'CIV', 'SEN', 'MLI', 'NER', 'TCD', 'SDN',
      'ETH', 'KEN', 'TZA', 'UGA', 'RWA', 'COD', 'COG', 'AGO', 'ZMB', 'ZWE', 'MOZ', 'MDG', 'NAM',
      'BWA', 'ZAF', 'CMR', 'GAB', 'SOM', 'MRT',
    ],
    subRegions: [
      { id: 'egy', name: 'Egipt', englishName: 'Egypt', code: 'EGY', category: 'Państwo', capital: 'Kair', population: '112,7 mln', areaKm2: '1 010 408 km²', center: [30.8025, 26.8206], zoom: 5.5, flag: '🇪🇬', wikipediaTitle: 'Egipt' },
      { id: 'tza', name: 'Tanzania (Serengeti & Kilimandżaro)', englishName: 'United Republic of Tanzania', code: 'TZA', category: 'Państwo', capital: 'Dodoma (Dar es Salaam)', population: '67,4 mln', areaKm2: '947 303 km²', center: [34.8888, -6.369], zoom: 5.6, flag: '🇹🇿', wikipediaTitle: 'Tanzania', wildlife: 'Lew, Słoń afrykański, Żyrafa, Antylopa gnu' },
      { id: 'mdg', name: 'Madagaskar (Wyspa)', englishName: 'Madagascar', code: 'MDG', category: 'Wyspa / Archipelag', capital: 'Antananarywa', population: '30,3 mln', areaKm2: '587 041 km²', center: [46.8691, -18.7669], zoom: 5.4, flag: '🇲🇬', wikipediaTitle: 'Madagaskar', wildlife: 'Lemur katta, Indris, Fossa, Kameleon' },
      { id: 'zaf', name: 'Republika Południowej Afryki', englishName: 'South Africa', code: 'ZAF', category: 'Państwo', capital: 'Pretoria / Kapsztad', population: '60,4 mln', areaKm2: '1 221 037 km²', center: [22.9375, -30.5595], zoom: 5.2, flag: '🇿🇦', wikipediaTitle: 'Południowa_Afryka' },
      { id: 'ken', name: 'Kenia', englishName: 'Kenya', code: 'KEN', category: 'Państwo', capital: 'Nairobi', population: '55,1 mln', areaKm2: '580 367 km²', center: [37.9062, -0.0236], zoom: 5.9, flag: '🇰🇪', wikipediaTitle: 'Kenia' },
      { id: 'mar', name: 'Maroko', englishName: 'Morocco', code: 'MAR', category: 'Państwo', capital: 'Rabat (Casablanca)', population: '37,8 mln', areaKm2: '446 550 km²', center: [-7.0926, 31.7917], zoom: 5.8, flag: '🇲🇦', wikipediaTitle: 'Maroko' },
    ],
  },
  {
    id: 'oceania',
    name: 'Australia i Wyspy Oceanii',
    englishName: 'Oceania',
    emoji: '🦘',
    tagline: 'Kontynent australijski, Wielka Rafa Koralowa, Nowa Zelandia, Tasmania oraz tysiące wysp Pacyfiku',
    center: [138.0, -25.0],
    zoom: 3.45,
    pitch: 46,
    bearing: -8,
    bbox: [
      [112.0, -47.5],
      [179.5, -2.0],
    ],
    areaKm2: '8 525 989 km²',
    population: '45,6 mln',
    countriesCountLabel: '14 państw + Nowa Zelandia, Tasmania, Nowa Gwinea i Archipelagi Pacyfiku',
    gdpNominal: '$2,1 bln USD',
    highestPeak: {
      name: 'Góra Kościuszki / Puncak Jaya',
      elevation: '2 228 m / 4 884 m n.p.m.',
      location: 'Alpy Australijskie / Nowa Gwinea',
    },
    largestMetropolis: {
      name: 'Sydney / Melbourne',
      population: '5,4 mln / 5,2 mln',
    },
    climateAndBiomes:
      'Czerwony interior pustynny (Outback), lasy eukaliptusowe, tropikalne lasy deszczowe Queenslandu, Wielka Rafa Koralowa oraz alpejskie fiordy Nowej Zelandii.',
    iconicWildlife: [
      {
        name: 'Kangur rudy i Koala australijski',
        habitat: 'Australijski Outback i lasy eukaliptusowe wschodniego wybrzeża',
        description: 'Symboliczne torbacze Australii.',
      },
      {
        name: 'Dziobak (Ornithorhynchus anatinus) i Kolczatka',
        habitat: 'Rzeki i strumienie wschodniej Australii oraz Tasmanii',
        description: 'Jedyne na świecie jajorodne ssaki (stekowce).',
      },
      {
        name: 'Kiwi brunatny i Kakapo',
        habitat: 'Wyspy Północna i Południowa Nowej Zelandii',
        description: 'Unikalne nielotne ptaki endemiczne dla archipelagu Nowej Zelandii.',
      },
      {
        name: 'Żółw zielony, Manta i 1 500 gatunków ryb koralowych',
        habitat: 'Wielka Rafa Koralowa (Morze Koralowe)',
        description: 'Największa na Ziemi struktura utworzona przez organizmy żywe, widoczna z kosmosu.',
      },
    ],
    accentColor: '#ffb829',
    funFacts: [
      'Wielka Rafa Koralowa rozciąga się na długości ponad 2 300 km wzdłuż północno-wschodniego wybrzeża Australii.',
      'Najwyższy szczyt kontynentalnej Australii został zdobyty w 1840 r. przez Pawła Edmunda Strzeleckiego i nazwany Górą Kościuszki.',
      'Ponad 80% ssaków, gadów i roślin występujących w Australii to gatunki endemiczne.',
    ],
    countryIsoCodes: ['AUS', 'NZL', 'PNG', 'FJI', 'SLB', 'VUT', 'NCL'],
    subRegions: [
      { id: 'aus', name: 'Australia', englishName: 'Australia', code: 'AUS', category: 'Państwo', capital: 'Canberra (Sydney / Melbourne)', population: '26,8 mln', areaKm2: '7 692 024 km²', center: [133.7751, -25.2744], zoom: 4.3, flag: '🇦🇺', wikipediaTitle: 'Australia', wildlife: 'Kangur rudy, Koala, Dziobak, Diabeł tasmański' },
      { id: 'nzl', name: 'Nowa Zelandia (Archipelag)', englishName: 'New Zealand', code: 'NZL', category: 'Wyspa / Archipelag', capital: 'Wellington (Auckland)', population: '5,2 mln', areaKm2: '268 021 km²', center: [174.886, -40.9006], zoom: 5.5, flag: '🇳🇿', wikipediaTitle: 'Nowa_Zelandia', wildlife: 'Ptak Kiwi, Kakapo, Hatteria (Tuatara)' },
      { id: 'png', name: 'Papua-Nowa Gwinea (Wyspa)', englishName: 'Papua New Guinea', code: 'PNG', category: 'Wyspa / Archipelag', capital: 'Port Moresby', population: '10,1 mln', areaKm2: '462 840 km²', center: [143.9555, -6.315], zoom: 5.6, flag: '🇵🇬', wikipediaTitle: 'Papua-Nowa_Gwinea', wildlife: 'Ptaki rajskie, Kazuar, Drzewiak' },
      { id: 'fji', name: 'Fidżi (330 Wysp Pacyfiku)', englishName: 'Fiji', code: 'FJI', category: 'Wyspa / Archipelag', capital: 'Suva', population: '0,93 mln', areaKm2: '18 274 km²', center: [178.065, -17.7134], zoom: 6.8, flag: '🇫🇯', wikipediaTitle: 'Fidżi' },
    ],
  },
  {
    id: 'arctic',
    name: 'Arktyka i Wyspy Polarne',
    englishName: 'Arctic & Greenland',
    emoji: '🐻‍❄️',
    tagline: 'Ocean Arktyczny, Grenlandia, Svalbard, Ziemia Baffina i królestwo niedźwiedzia polarnego',
    center: [-32.0, 74.0],
    zoom: 3.1,
    pitch: 42,
    bearing: 0,
    bbox: [
      [-175.0, 60.0],
      [175.0, 85.0],
    ],
    areaKm2: '14 056 000 km² (Ocean + Archipelagi)',
    population: 'ok. 4,0 mln (strefa okołobiegunowa)',
    countriesCountLabel: 'Grenlandia · Svalbard · Archipelag Arktyczny · Islandia · Nowa Ziemia',
    gdpNominal: 'Strefa badań naukowych i zasobów polarnych',
    highestPeak: {
      name: 'Góra Gunnbjørna (Grenlandia)',
      elevation: '3 694 m n.p.m.',
      location: 'Góry Watkinsa, Grenlandia',
    },
    largestMetropolis: {
      name: 'Nuuk (Grenlandia) / Longyearbyen (Svalbard)',
      population: '19 800 / 2 500 mieszkańców',
    },
    climateAndBiomes:
      'Klimat polarny i subpolarny: wieloletnia pokrywa lodowa (lądolód grenlandzki o grubości do 3 400 m), pływający pak lodowy, tundra arktyczna oraz zjawisko nocy i dnia polarnego.',
    iconicWildlife: [
      {
        name: 'Niedźwiedź polarny (Ursus maritimus)',
        habitat: 'Pak lodowy Oceanu Arktycznego, Svalbard, Grenlandia, Zatoka Hudsona',
        description: 'Największy drapieżnik lądowy Ziemi, doskonale przystosowany do polowania na lodzie morskim.',
      },
      {
        name: 'Narwal jednozębny (Monodon monoceros) i Białucha',
        habitat: 'Wody wokół Grenlandii, Ziemi Baffina i Svalbardu',
        description: 'Arktyczny waleń wyposażony w spiralny cios osiągający do 3 metrów długości.',
      },
      {
        name: 'Lis polarny (Vulpes lagopus) i Woły piżmowe',
        habitat: 'Tundra Grenlandii, Svalbardu i Kanadyjskiego Archipelagu Arktycznego',
        description: 'Ssaki zdolne przetrwać temperatury spadające poniżej -50°C.',
      },
      {
        name: 'Mors arktyczny (Odobenus rosmarus) i Sowa śnieżna',
        habitat: 'Wybrzeża i kry lodowe Arktyki',
        description: 'Kluczowe gatunki ekosystemu morskiego i lądowego Dalekiej Północy.',
      },
    ],
    accentColor: '#38bdf8',
    funFacts: [
      'Grenlandia (2 166 086 km²) jest największą wyspą na Ziemi niebędącą kontynentem — 81% jej powierzchni pokrywa lądolód.',
      'Na archipelagu Svalbard znajduje się Globalny Bank Nasion (Svalbard Global Seed Vault), przechowujący ponad 1,2 mln próbek nasion z całego świata w wiecznej zmarzlinie.',
      'Zorza polarna (Aurora Borealis) powstaje w jonosferze Arktyki na wysokości 80–300 km nad powierzchnią Ziemi.',
    ],
    countryIsoCodes: ['GRL', 'ISL', 'SJM'],
    subRegions: [
      { id: 'grl', name: 'Grenlandia (Największa Wyspa Ziemi)', englishName: 'Greenland', code: 'GRL', category: 'Wyspa / Archipelag', capital: 'Nuuk', population: '56 800', areaKm2: '2 166 086 km²', center: [-42.6043, 71.7069], zoom: 3.9, flag: '🇬🇱', wikipediaTitle: 'Grenlandia', wildlife: 'Niedźwiedź polarny, Wół piżmowy, Narwal, Lis polarny' },
      { id: 'sjm', name: 'Svalbard / Spitsbergen (Archipelag)', englishName: 'Svalbard', code: 'SJM', category: 'Region Polarny', capital: 'Longyearbyen', population: '2 900', areaKm2: '61 022 km²', center: [16.5, 78.2232], zoom: 5.5, flag: '🇳🇴', wikipediaTitle: 'Svalbard', wildlife: 'Niedźwiedź polarny, Renifer spitsbergeński, Mors' },
      { id: 'baffin', name: 'Ziemia Baffina (Wyspa Arktyczna)', englishName: 'Baffin Island', code: 'CAN', category: 'Wyspa / Archipelag', capital: 'Iqaluit', population: '13 000', areaKm2: '507 451 km²', center: [-70.0, 68.0], zoom: 4.5, flag: '🇨🇦', wikipediaTitle: 'Ziemia_Baffina', wildlife: 'Wilk arktyczny, Sowa śnieżna, Białucha' },
    ],
  },
  {
    id: 'antarctica',
    name: 'Antarktyda',
    englishName: 'Antarctica',
    emoji: '🐧',
    tagline: 'Najzimniejszy, smagany wiatrem kontynent polarny — królestwo pingwinów cesarskich, lodowców szelfowych i stacji badawczych',
    center: [0.0, -76.0],
    zoom: 2.8,
    pitch: 38,
    bearing: 0,
    bbox: [
      [-180.0, -89.0],
      [180.0, -60.0],
    ],
    areaKm2: '14 200 000 km²',
    population: '1 100 – 4 800 naukowców (70 stacji badawczych)',
    countriesCountLabel: 'Terytorium międzynarodowe (Układ Antarktyczny z 1959 r.) · Polska Stacja im. H. Arctowskiego',
    gdpNominal: 'Światowy Rezerwat Nauki i Pokoju',
    highestPeak: {
      name: 'Masyw Vinsona',
      elevation: '4 892 m n.p.m.',
      location: 'Góry Ellswortha, Antarktyda Zachodnia',
    },
    largestMetropolis: {
      name: 'Stacja McMurdo / Stacja Amundsena-Scotta / Stacja Arctowskiego',
      population: 'do 1 200 badaczy latem',
    },
    climateAndBiomes:
      'Najzimniejszy klimat na Ziemi (rekord -89,2°C na stacji Wostok). Lądolód antarktyczny ma średnią grubość 1,9 km i gromadzi ok. 70% światowych zasobów słodkiej wody.',
    iconicWildlife: [
      {
        name: 'Pingwin cesarski (Aptenodytes forsteri) i Pingwin Adeli',
        habitat: 'Wybrzeża Morza Rossa, Morza Weddella i lód szelfowy Antarktydy',
        description: 'Największy gatunek pingwina, jedyny ptak gniazdujący podczas mroźnej zimy antarktycznej.',
      },
      {
        name: 'Płetwal błękitny (Balaenoptera musculus) i Humbak',
        habitat: 'Bogate w kryl wody Oceanu Południowego wokół Antarktydy',
        description: 'Największe zwierzę w całej historii Ziemi (do 30 metrów długości i 180 ton masy).',
      },
      {
        name: 'Lampart morski (Hydrurga leptonyx) i Słoń morski południowy',
        habitat: 'Kry lodowe i wyspy subantarktyczne (Wyspa Króla Jerzego)',
        description: 'Główne drapieżniki płetwonogie wód antarktycznych.',
      },
      {
        name: 'Albatros wędrowny (Diomedea exulans)',
        habitat: 'Ocean Południowy',
        description: 'Ptak o największej na świecie rozpiętości skrzydeł (do 3,5 metra).',
      },
    ],
    accentColor: '#38bdf8',
    funFacts: [
      'Od 1977 roku na Wyspie Króla Jerzego (Szetlandy Południowe) nieprzerwanie działa Polska Stacja Antarktyczna im. Henryka Arctowskiego.',
      'Pod czapą lodową Antarktydy na głębokości 4 000 m znajduje się ponad 400 niezamarzających jezior podlodowcowych, z których największe jest Jezioro Wostok.',
      'Gdyby cały lądolód Antarktydy stopniał, poziom oceanów na świecie podniósłby się o około 58 metrów.',
    ],
    countryIsoCodes: ['ATA', 'ATF', 'SGS'],
    subRegions: [
      { id: 'ata-main', name: 'Antarktyda Wschodnia i Zachodnia', englishName: 'Antarctica', code: 'ATA', category: 'Region Polarny', capital: 'Stacja Amundsena-Scotta (Biegun Płd.)', population: 'ok. 4 500 badaczy', areaKm2: '14 200 000 km²', center: [0.0, -80.0], zoom: 3.2, flag: '🇦🇶', wikipediaTitle: 'Antarktyda', wildlife: 'Pingwin cesarski, Lampart morski, Płetwal błękitny' },
      { id: 'arctowski', name: 'Polska Stacja Antarktyczna im. H. Arctowskiego', englishName: 'King George Island', code: 'ATA', category: 'Wyspa / Archipelag', capital: 'Wyspa Króla Jerzego', population: '16–40 polarników', areaKm2: '1 150 km²', center: [-58.4722, -62.1597], zoom: 7.0, flag: '🇵🇱', wikipediaTitle: 'Polska_Stacja_Antarktyczna_im._Henryka_Arctowskiego', wildlife: 'Pingwin białobrewy, Pingwin maskowy, Słoń morski' },
    ],
  },
];
