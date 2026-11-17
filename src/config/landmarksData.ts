export type LandmarkCategory =
  | 'Cud Świata'
  | 'Architektura'
  | 'Zamek / Pałac'
  | 'Muzeum'
  | 'Park Narodowy / Natura'
  | 'Ogród Świata'
  | 'Formacja / Wyspa';

export type LandmarkModelStatus =
  | 'glb-verified'
  | 'procedural-biome'
  | 'holographic-pin-fallback';

export type LandmarkModelType =
  | 'eiffel-tower'
  | 'great-wall'
  | 'palace-of-culture'
  | 'statue-of-liberty'
  | 'colosseum'
  | 'burj-khalifa'
  | 'sydney-opera'
  | 'great-pyramid'
  | 'taj-mahal'
  | 'christ-redeemer'
  | 'big-ben'
  | 'golden-gate'
  | 'machu-picchu'
  | 'petra-treasury'
  | 'chichen-itza'
  | 'sagrada-familia'
  | 'louvre-museum'
  | 'guggenheim-nyc'
  | 'british-museum'
  | 'guggenheim-bilbao'
  | 'wawel-castle'
  | 'malbork-castle'
  | 'ksiaz-castle'
  | 'moszna-castle'
  | 'neuschwanstein-castle'
  | 'himeji-castle'
  | 'edinburgh-castle'
  | 'alhambra-granada'
  | 'mont-saint-michel'
  | 'prague-castle'
  | 'yellowstone-park'
  | 'grand-canyon'
  | 'serengeti-park'
  | 'bialowieza-park'
  | 'banff-park'
  | 'great-barrier-reef'
  | 'svalbard-vault'
  | 'ilulissat-greenland'
  | 'iqaluit-nunavut'
  | 'arctowski-station'
  | 'versailles-gardens'
  | 'kenrokuen-garden'
  | 'gardens-by-the-bay'
  | 'palm-jumeirah'
  | 'parthenon-athens'
  | 'notre-dame-paris'
  | 'tower-of-babel'
  | 'fushimi-inari-kyoto'
  | 'kiyomizu-pagoda-kyoto'
  | 'sensoji-pagoda-tokyo'
  | 'arashiyama-bamboo';

export interface LandmarkData {
  id: LandmarkModelType;
  name: string;
  category: LandmarkCategory;
  city: string;
  country: string;
  flag: string;
  wikipediaTitle: string;
  wikidataQid?: string;
  lng: number;
  lat: number;
  realHeightMeters: string;
  yearBuilt: string;
  architecturalStyle: string;
  unescoStatus: string;
  badgeIcon: string;
  primaryColor: string;
  accentColor: string;
  glbUrl?: string;
  extraGlbUrls?: string[];
  glbHeadingDeg?: number;
  glbIsPreOriented?: boolean;
  glbScale?: number;
  /** Docelowa wysokość modelu w metrach dla automatycznej normalizacji Box3 (osadzenie podstawy na y = 0) */
  glbTargetHeightMeters?: number;
  focusZoom?: number;
  /** Przybliżona wysokość n.p.m. szczytu/płaskowyżu używana zanim załadują się kafelki DEM (np. Corcovado 701 m, Machu Picchu 2430 m) */
  fallbackElevationMeters?: number;
  modelAttribution?: string;
  /** Jawny status modelu 3D w audycie (glb-verified / procedural-biome / holographic-pin-fallback) */
  modelStatus?: LandmarkModelStatus;
  /** Powód użycia fallbacku lub opis dedykowanej makiety proceduralnej */
  fallbackReason?: string;
  fallbackSummary: string;
  architectureOrEcologyDetails: string;
  wildlifeOrCollections: string;
  historicalFacts: string[];
}

export function getLandmarkModelStatus(
  item: Pick<LandmarkData, 'glbUrl' | 'modelStatus'>
): LandmarkModelStatus {
  if (item.modelStatus) return item.modelStatus;
  return item.glbUrl ? 'glb-verified' : 'holographic-pin-fallback';
}

export const LANDMARKS_DATA: LandmarkData[] = [
  // ======================== I. 7 CUDÓW ŚWIATA (8 obiektów) ========================
  {
    id: 'great-wall',
    name: 'Wielki Mur Chiński',
    category: 'Cud Świata',
    city: 'Badaling (Pekin)',
    country: 'Chiny',
    flag: '🇨🇳',
    wikipediaTitle: 'Wielki_Mur_Chiński',
    wikidataQid: 'Q12501',
    lng: 116.0168,
    lat: 40.3542,
    realHeightMeters: '8–14 m (dł. 21 196 km)',
    yearBuilt: 'III w. p.n.e. – XVII w. n.e.',
    architecturalStyle: 'Fortyfikacja imperialna dynastii Ming',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1987)',
    badgeIcon: '🏯',
    primaryColor: '#C2B280',
    accentColor: '#F59E0B',
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lekkiego, zweryfikowanego pliku .glb dla górskiego odcinka Badaling (Q12501) w repozytoriach OfflinedLandmarks3D i alexwohlbruck/landmarks — aktywny estetyczny Holograficzny Pin 3D.',
    fallbackSummary:
      'Wielki Mur Chiński – największy w historii ludzkości system fortyfikacji obronnych ciągnący się wzdłuż górskich grzbietów północnych Chin na łącznej długości 21 196 kilometrów.',
    architectureOrEcologyDetails:
      'Odcinki górskie z czasów dynastii Ming wzniesiono z ciosanych bloków granitowych i wypalanej cegły łączonej zaprawą wapienno-ryżową, z basztami sygnałowymi rozmieszczonymi co 300–500 metrów.',
    wildlifeOrCollections:
      'Otoczenie górskie: Leopard amurski, Gorale chińskie, Bażant złocisty oraz lasy sosnowo-dębowe pasma Jundu Shan.',
    historicalFacts: [
      'Pierwsze odcinki połączył w jeden system obronny pierwszy cesarz Chin Qin Shi Huang ok. 220 r. p.n.e.',
      'Przy budowie i utrzymaniu muru na przestrzeni wieków pracowało łącznie ponad milion żołnierzy, rzemieślników i chłopów.',
      'Wieże strażnicze przekazywały wiadomości o zagrożeniu na odległość setek kilometrów za pomocą sygnałów dymnych w dzień i ogniowych w nocy.',
    ],
  },
  {
    id: 'colosseum',
    name: 'Koloseum (Amfiteatr Flawiuszów)',
    category: 'Cud Świata',
    city: 'Rzym',
    country: 'Włochy',
    flag: '🇮🇹',
    wikipediaTitle: 'Koloseum',
    lng: 12.492325,
    lat: 41.890245,
    realHeightMeters: '48,5 m (188 × 156 m)',
    yearBuilt: '70–80 n.e.',
    architecturalStyle: 'Inżynieria Starożytnego Rzymu',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1980)',
    badgeIcon: '🏟️',
    primaryColor: '#D6B88A',
    accentColor: '#F59E0B',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q10285/model.glb',
    glbHeadingDeg: 19.7,
    focusZoom: 16.3,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Koloseum, właściwie Amfiteatr Flawiuszów – monumentalny eliptyczny amfiteatr w sercu Rzymu, wzniesiony przez cesarzy Wespazjana i Tytusa, mogący pomieścić do 80 000 widzów.',
    architectureOrEcologyDetails:
      'Zewnętrzna czterokondygnacyjna fasada z trawertynu z Tivoli prezentuje spiętrzenie porządków architektonicznych: doryckiego, jońskiego i korynckiego, z 80 arkadowymi wejściami (vomitoria).',
    wildlifeOrCollections:
      'Pod drewnianą areną znajduje się Hypogeum — dwupoziomowy labirynt korytarzy, klatek i 80 wind linowych podnoszących dekoracje na arenę.',
    historicalFacts: [
      'System 80 ponumerowanych bram pozwalał na ewakuację całego amfiteatru w mniej niż 15 minut.',
      'Nad widownią rozpinano gigantyczny płócienny dach (velarium) obsługiwany przez oddział 1 000 marynarzy rzymskiej floty z Misenum.',
      'Do budowy zużyto ponad 100 000 m³ bloków trawertynu spajanych przez 300 ton żelaznych klamer.',
    ],
  },
  {
    id: 'taj-mahal',
    name: 'Tadż Mahal',
    category: 'Cud Świata',
    city: 'Agra',
    country: 'Indie',
    flag: '🇮🇳',
    wikipediaTitle: 'Tadż_Mahal',
    lng: 78.0420898,
    lat: 27.175009,
    realHeightMeters: '73 m',
    yearBuilt: '1632–1653',
    architecturalStyle: 'Architektura Wielkich Mogołów',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1983)',
    badgeIcon: '🕌',
    primaryColor: '#FFFDF7',
    accentColor: '#FDE047',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q9141/model.glb',
    glbHeadingDeg: 179.9,
    focusZoom: 15.8,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Tadż Mahal – marmurowe mauzoleum w Agrze nad rzeką Jamuną, wzniesione przez cesarza Szahdżahana na pamiątkę ukochanej żony Mumtaz Mahal.',
    architectureOrEcologyDetails:
      'Zbudowane z polerowanego białego marmuru z Makrany inkrustowanego 28 rodzajami kamieni szlachetnych i półszlachetnych (technika pietra dura: lapis lazuli, jadeit, turkus, agat).',
    wildlifeOrCollections:
      'Ogrody Charbagh z geometrycznymi kanałami wodnymi, drzewami cyprysowymi oraz ptactwem wodnym doliny rzeki Jamuny.',
    historicalFacts: [
      'Cztery narożne minarety o wysokości 40 m są delikatnie odchylone na zewnątrz, aby w razie trzęsienia ziemi nie runęły na główną kopułę.',
      'W zależności od kąta padania promieni słonecznych marmur przybiera odcień różowy o świcie, śnieżnobiały w południe i złocisty o zachodzie słońca.',
      'W budowie uczestniczyło 20 000 artystów i rzemieślników pod kierunkiem architekta Ustada Ahmada Lahauriego.',
    ],
  },
  {
    id: 'christ-redeemer',
    name: 'Chrystus Odkupiciel',
    category: 'Cud Świata',
    city: 'Rio de Janeiro',
    country: 'Brazylia',
    flag: '🇧🇷',
    wikipediaTitle: 'Statua_Chrystusa_Zbawiciela_w_Rio_de_Janeiro',
    lng: -43.2104631,
    lat: -22.9519171,
    realHeightMeters: '38 m (na szczycie Corcovado 710 m)',
    yearBuilt: '1922–1931',
    architecturalStyle: 'Art Déco / Żelbet i steatyt',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (2012)',
    badgeIcon: '✝️',
    primaryColor: '#E2E8F0',
    accentColor: '#38BDF8',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q79961/model.glb',
    glbHeadingDeg: 80.9,
    focusZoom: 16.6,
    fallbackElevationMeters: 701,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Statua Chrystusa Zbawiciela (Cristo Redentor) – monumentalny posąg o wysokości 38 m górujący nad zatoką Guanabara ze szczytu granitowej góry Corcovado (710 m n.p.m.) w Parku Narodowym Tijuca.',
    architectureOrEcologyDetails:
      'Konstrukcję żelbetową zaprojektował Heitor da Silva Costa, rzeźbę stworzył Paul Landowski (rzeźbiarz polskiego pochodzenia), a zewnętrzną powłokę pokryto milionami trójkątnych płytek z szarego steatytu.',
    wildlifeOrCollections:
      'Otoczony przez Park Narodowy Tijuca — największy miejski las deszczowy świata, zamieszkany przez tukany, kapucynki, leniwce i motyle Morpho.',
    historicalFacts: [
      'Rozpiętość ramion posągu wynosi 28 metrów, a cała konstrukcja waży 1 145 ton.',
      'Paul Landowski, twórca rzeźby głowy i dłoni posągu, był synem polskiego powstańca styczniowego Edwarda Landowskiego.',
      'Posąg jest odporny na wiatry huraganowe do 250 km/h oraz częste wyładowania atmosferyczne.',
    ],
  },
  {
    id: 'machu-picchu',
    name: 'Machu Picchu',
    category: 'Cud Świata',
    city: 'Cusco (Andy)',
    country: 'Peru',
    flag: '🇵🇪',
    wikipediaTitle: 'Machu_Picchu',
    lng: -72.5451661,
    lat: -13.1631723,
    realHeightMeters: '2 430 m n.p.m.',
    yearBuilt: 'ok. 1450–1460',
    architecturalStyle: 'Klasyczna architektura Inków',
    unescoStatus: 'Dziedzictwo Kulturowo-Przyrodnicze UNESCO (1983)',
    badgeIcon: '🏔️',
    primaryColor: '#84CC16',
    accentColor: '#FACC15',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q676203/model.glb',
    glbHeadingDeg: 157.2,
    focusZoom: 15.8,
    fallbackElevationMeters: 2430,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Machu Picchu – najlepiej zachowane miasto Inków, położone na przełęczy pomiędzy szczytami Huayna Picchu i Machu Picchu w peruwiańskich Andach, nad doliną rzeki Urubamba.',
    architectureOrEcologyDetails:
      'Zbudowane z poligonalnych bloków białego granitu dopasowanych bez użycia zaprawy (technika ashlar) z precyzją uniemożliwiającą wsunięcie ostrza noża, wraz z ponad 700 tarasami rolniczymi.',
    wildlifeOrCollections:
      'Fauna andyjska: Lamy, Alpaki, Niedźwiedź andyjski (okularowy), Kondor wielki oraz ponad 400 gatunków storczyków.',
    historicalFacts: [
      'Miasto powstało za panowania inkaskiego władcy Pachacuteca w połowie XV wieku i nigdy nie zostało odnalezione przez hiszpańskich konkwistadorów.',
      'W 1911 roku stanowisko zaprezentował światu amerykański badacz Hiram Bingham z Uniwersytetu Yale.',
      'Kamień Intihuatana („miejsce, gdzie przywiązuje się Słońce”) służył kapłanom Inków jako precyzyjny zegar astronomiczny wyznaczający przesilenia.',
    ],
  },
  {
    id: 'petra-treasury',
    name: 'Petra (Skarbiec Faraona)',
    category: 'Cud Świata',
    city: 'Wadi Musa',
    country: 'Jordania',
    flag: '🇯🇴',
    wikipediaTitle: 'Petra_(Jordania)',
    wikidataQid: 'Q5788',
    lng: 35.4517,
    lat: 30.3222,
    realHeightMeters: '39,5 m (fasada Al-Chazna)',
    yearBuilt: 'III w. p.n.e. – I w. n.e.',
    architecturalStyle: 'Architektura Nabatejska / Hellenistyczna',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1985)',
    badgeIcon: '🏜️',
    primaryColor: '#E07A5F',
    accentColor: '#F4A261',
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Obiekt na fallbacku Holograficznego Pinu 3D do czasu kalibracji azymutu i wysokości skalnej ściany wąwozu (kandydat .glb dostępny w repozytorium alexwohlbruck/landmarks: petra-al-khazneh.glb).',
    fallbackSummary:
      'Petra – wykute w różowym piaskowcu skalne miasto Nabatejczyków w południowo-zachodniej Jordanii, słynące z monumentalnej fasady Al-Chazna (Skarbca Faraona) u wylotu wąwozu As-Sik.',
    architectureOrEcologyDetails:
      'Monumentalne grobowce i świątynie rzeźbiono w litej skale od góry ku dołowi, łącząc korynckie kapitele, tympanony i tolosy ze wschodnimi motywami nabatejskimi.',
    wildlifeOrCollections:
      'Ekosystem pustynny Wadi Araba: Koziorożec nubijski, Góralka syryjska, Orzeł stepowy i różowe formacje piaskowca paleozoicznego.',
    historicalFacts: [
      'Nabatejczycy stworzyli w Petrze zaawansowany system zapór, cystern i ceramicznych rurociągów wodnych, który zamienił pustynny wąwóz w zieloną oazę.',
      'Do miasta prowadzi wąwóz As-Sik o długości 1,2 km i pionowych ścianach skalnych wznoszących się na 80 metrów.',
      'Dla świata zachodniego Petrę odkrył ponownie w 1812 roku szwajcarski podróżnik Johann Ludwig Burckhardt.',
    ],
  },
  {
    id: 'chichen-itza',
    name: 'Chichén Itzá (Kukulkan)',
    category: 'Cud Świata',
    city: 'Jukatan',
    country: 'Meksyk',
    flag: '🇲🇽',
    wikipediaTitle: 'Chichén_Itzá',
    wikidataQid: 'Q44381',
    lng: -88.5678,
    lat: 20.6843,
    realHeightMeters: '30 m (Piramida El Castillo)',
    yearBuilt: 'VI–XII w. n.e.',
    architecturalStyle: 'Architektura Majów i Tolteków',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1988)',
    badgeIcon: '🏛️',
    primaryColor: '#D6CFC2',
    accentColor: '#F59E0B',
    glbUrl: '/models/culture/Temple of Life by Duncan Anderson - 6-KN5cFcQD_.glb',
    glbTargetHeightMeters: 30,
    glbHeadingDeg: 18,
    focusZoom: 16.4,
    modelStatus: 'glb-verified',
    modelAttribution: 'Lokalny model 3D · Temple of Life (Duncan Anderson / Poly)',
    fallbackSummary:
      'Chichén Itzá – prekolumbijskie miasto założone przez Majów na półwyspie Jukatan, z dominującą dziewięciostopniową Piramidą Kukulkana (El Castillo) będącą kamiennym kalendarzem solarnym.',
    architectureOrEcologyDetails:
      'Każda z czterech ścian piramidy posiada 91 stopni schodów; łącznie z platformą górnej świątyni daje to dokładnie 365 stopni — tyle, ile dni liczy rok słoneczny (Haab).',
    wildlifeOrCollections:
      'Otoczona przez las tropikalny Jukatanu i święte studnie krasowe (cenotes), zamieszkana przez jaguary, legwany czarne i kwezale.',
    historicalFacts: [
      'Podczas równonocy wiosennej i jesiennej cień narożników piramidy układa się na balustradzie schodów w kształt pełznącej postaci Pierzastego Węża (Kukulkana).',
      'Kompleks obejmuje również największe w Mezoameryce boisko do rytualnej gry w piłkę (ulama) o wymiarach 168 × 70 metrów.',
      'Klaśnięcie w dłonie przed schodami piramidy wywołuje echo akustyczne przypominające głos świętego ptaka kwezala.',
    ],
  },
  {
    id: 'great-pyramid',
    name: 'Piramida Cheopsa w Gizie',
    category: 'Cud Świata',
    city: 'Giza (Kair)',
    country: 'Egipt',
    flag: '🇪🇬',
    wikipediaTitle: 'Piramida_Cheopsa',
    lng: 31.1342125,
    lat: 29.9791687,
    realHeightMeters: '138,8 m (pierwotnie 146,6 m)',
    yearBuilt: 'ok. 2560 p.n.e.',
    architecturalStyle: 'Stare Państwo Starożytnego Egiptu',
    unescoStatus: 'Honorowy Cud Starożytnego Świata · UNESCO (1979)',
    badgeIcon: '🔺',
    primaryColor: '#E2C07D',
    accentColor: '#FFD700',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q37200/model.glb',
    glbHeadingDeg: 0.0,
    focusZoom: 15.2,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Piramida Cheopsa (Wielka Piramida) – największa z piramid na płaskowyżu w Gizie, wzniesiona ok. 2560 r. p.n.e. jako grobowiec faraona Chufu, jedyny zachowany obiekt spośród antycznych Siedmiu Cudów Świata.',
    architectureOrEcologyDetails:
      'Zbudowana z ok. 2,3 miliona bloków wapiennych i granitowych o łącznej masie ponad 6 milionów ton. Ściany boczne zorientowano względem czterech stron świata z dokładnością do 4 minut kątowych.',
    wildlifeOrCollections:
      'Kompleks obejmuje również Piramidę Chefrena, Piramidę Mykerinosa, Wielkiego Sfinksa oraz muzeum słonecznej barki faraona Chufu.',
    historicalFacts: [
      'Przez ponad 3 800 lat Piramida Cheopsa pozostawała najwyższą budowlą wzniesioną przez człowieka na Ziemi.',
      'Pierwotnie cała piramida była pokryta gładkimi, wypolerowanymi płytami białego wapienia z Tury, które odbijały światło słoneczne niczym lustro.',
      'Komora Królewska we wnętrzu piramidy została zbudowana z monolitycznych bloków czerwonego granitu sprowadzonych z Asuanu (oddalonego o 800 km).',
    ],
  },

  // ======================== II. IKONY ARCHITEKTURY I INŻYNIERII (8 obiektów) ========================
  {
    id: 'eiffel-tower',
    name: 'Wieża Eiffla',
    category: 'Architektura',
    city: 'Paryż',
    country: 'Francja',
    flag: '🇫🇷',
    wikipediaTitle: 'Wieża_Eiffla',
    lng: 2.2944962,
    lat: 48.8582621,
    realHeightMeters: '330 m (z anteną)',
    yearBuilt: '1887–1889',
    architecturalStyle: 'Inżynieria żelazna XIX w. (Gustave Eiffel)',
    unescoStatus: 'Nabrzeża Sekwany w Paryżu · UNESCO (1991)',
    badgeIcon: '🗼',
    primaryColor: '#D4AF37',
    accentColor: '#FFD700',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q243/model.glb',
    glbHeadingDeg: 314.2,
    focusZoom: 16.0,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Wieża Eiffla – ażurowa wieża kratownicowa z kutego żelaza w Paryżu nad Sekwaną, wzniesiona na Wystawę Światową w 1889 roku według projektu biura konstrukcyjnego Gustave’a Eiffla.',
    architectureOrEcologyDetails:
      'Składa się z 18 038 precyzyjnie znitowanych części z żelaza pudlarskiego połączonych za pomocą 2,5 miliona nitów. Paraboliczny profil krawędzi minimalizuje moment zginający od parcia wiatru.',
    wildlifeOrCollections:
      'Na fryzie poniżej pierwszego piętra wygrawerowano złotymi literami nazwiska 72 wielkich francuskich uczonych, inżynierów i matematyków.',
    historicalFacts: [
      'Od 1889 do 1930 roku (do wybudowania Chrysler Building w Nowym Jorku) Wieża Eiffla była najwyższą budowlą na świecie.',
      'Metalowa konstrukcja waży 7 300 ton (całkowita masa z fundamentami to ok. 10 100 ton) i jest malowana co 7 lat przy użyciu 60 ton farby.',
      'Pod wpływem letnich upałów rozszerzalność cieplna żelaza sprawia, że wieża staje się wyższa nawet o 15–18 centymetrów.',
    ],
  },
  {
    id: 'palace-of-culture',
    name: 'Pałac Kultury i Nauki',
    category: 'Architektura',
    city: 'Warszawa',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Pałac_Kultury_i_Nauki',
    wikidataQid: 'Q170667',
    lng: 21.0061,
    lat: 52.2318,
    realHeightMeters: '237 m (42 piętra)',
    yearBuilt: '1952–1955',
    architecturalStyle: 'Socrealizm / Polski Historyzm i Art Déco',
    unescoStatus: 'Zabytek architektury w rejestrze zabytków (2007)',
    badgeIcon: '🏛️',
    primaryColor: '#E5DCCB',
    accentColor: '#FFD700',
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak modelu .glb dla PKiN (Q170667) w OfflinedLandmarks3D i alexwohlbruck/landmarks — wyświetlany czysty Holograficzny Pin 3D nad bryłą Mapbox 3D bez prymitywnych pudełek.',
    fallbackSummary:
      'Pałac Kultury i Nauki (PKiN) – monumentalny wysokościowiec w centrum Warszawy przy placu Defilad 1, mieszczący teatry, muzea, kina, uczelnie wyższe oraz słynny taras widokowy na 30. piętrze.',
    architectureOrEcologyDetails:
      'Projekt Lwa Rudniewa łączy sylwetkę amerykańskich wieżowców Art Déco z polskimi detalami renesansowymi (attyki wzorowane na Sukiennicach w Krakowie i kamienicach Kazimierza Dolnego).',
    wildlifeOrCollections:
      'We wnętrzach mieszczą się 3 288 pomieszczenia, w tym Muzeum Ewolucji PAN (ze szkieletami dinozaurów z pustyni Gobi), Narodowe Muzeum Techniki oraz 4 teatry. Na wieży gniazdują sokoły wędrowne.',
    historicalFacts: [
      'W noc sylwestrową 2000 roku na 42. piętrze odsłonięto cztery tarcze Zegara Milenijnego o średnicy 6,3 metra każda.',
      'Elewację obłożono jasnymi płytkami ceramicznymi wyprodukowanymi w zakładach na Uralu oraz polskim piaskowcem i granitem.',
      'Taras widokowy na 30. piętrze (na wysokości 114 m) odwiedziło od otwarcia w 1955 roku ponad 25 milionów osób.',
    ],
  },
  {
    id: 'statue-of-liberty',
    name: 'Statua Wolności',
    category: 'Architektura',
    city: 'Nowy Jork',
    country: 'USA',
    flag: '🇺🇸',
    wikipediaTitle: 'Statua_Wolności',
    lng: -74.0445321,
    lat: 40.689253,
    realHeightMeters: '93 m (posąg 46 m + cokół 47 m)',
    yearBuilt: '1886',
    architecturalStyle: 'Neoklasycyzm / Konstrukcja stalowo-miedziana',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1984)',
    badgeIcon: '🗽',
    primaryColor: '#4E9A84',
    accentColor: '#FFD700',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q9202/model.glb',
    glbHeadingDeg: 146.9,
    focusZoom: 16.6,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Statua Wolności (Wolność Opromieniająca Świat) – neoklasycystyczny posąg na wyspie Liberty Island u wejścia do portu w Nowym Jorku, dar narodu francuskiego upamiętniający deklarację niepodległości USA.',
    architectureOrEcologyDetails:
      'Zewnętrzne poszycie wykonano z 300 młotkowanych arkuszy miedzi o grubości zaledwie 2,4 mm, zawieszonych na elastycznym stalowym pylonie kratownicowym zaprojektowanym przez Gustave’a Eiffla.',
    wildlifeOrCollections:
      'W lewej dłoni posąg trzyma tablicę z datą 4 lipca 1776 (JULY IV MDCCLXXVI), a u jego stóp leżą zerwane kajdany symbolizujące zniesienie niewolnictwa.',
    historicalFacts: [
      'Zielonkawa barwa posągu to naturalna patyna (zasadowy węglan miedzi), która powstała w wyniku utleniania miedzi przez morskie powietrze i chroni metal przed korozją.',
      'Siedem promieni w koronie Statuy Wolności symbolizuje siedem kontynentów oraz siedem mórz świata.',
      'W 1986 roku z okazji stulecia posągu płomień pochodni pokryto płatkami 24-karatowego złota.',
    ],
  },
  {
    id: 'burj-khalifa',
    name: 'Burj Khalifa',
    category: 'Architektura',
    city: 'Dubaj',
    country: 'Zjednoczone Emiraty Arabskie',
    flag: '🇦🇪',
    wikipediaTitle: 'Burdż_Chalifa',
    lng: 55.2741555,
    lat: 25.1972201,
    realHeightMeters: '828 m (163 piętra)',
    yearBuilt: '2004–2010',
    architecturalStyle: 'Neofuturyzm / System Bundled-Tube (Adrian Smith)',
    unescoStatus: 'Rekord Guinnessa — Najwyższa Budowla Świata',
    badgeIcon: '🏙️',
    primaryColor: '#93C5FD',
    accentColor: '#38BDF8',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q12495/model.glb',
    glbHeadingDeg: 185.7,
    focusZoom: 15.6,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Burdż Chalifa (Burj Khalifa) – najwyższy w historii wieżowiec świata o wysokości 828 metrów, stanowiący centralny punkt dzielnicy Downtown Dubai.',
    architectureOrEcologyDetails:
      'Rzut budynku na planie litery Y inspirowany pustynnym kwiatem Hymenocallis opiera się na heksagonalnym rdzeniu podpartym trzema spiralnie uskakiwanymi skrzydłami, które rozbijają wiry wiatrowe.',
    wildlifeOrCollections:
      'Elewację pokrywa 26 000 ręcznie ciętych, odbijających promieniowanie podczerwone paneli szklanych oraz stal nierdzewna.',
    historicalFacts: [
      'W budynku działa 57 wind dwupokładowych poruszających się z prędkością do 10 m/s (36 km/h).',
      'Różnica temperatury powietrza pomiędzy podstawą wieżowca a szczytem iglicy na wysokości 828 m wynosi średnio aż 6°C.',
      'Wierzchołek Burj Khalifa jest widoczny przy bezchmurnej pogodzie z odległości 95 kilometrów.',
    ],
  },
  {
    id: 'sydney-opera',
    name: 'Opera w Sydney',
    category: 'Architektura',
    city: 'Sydney',
    country: 'Australia',
    flag: '🇦🇺',
    wikipediaTitle: 'Opera_w_Sydney',
    lng: 151.2151244,
    lat: -33.8571126,
    realHeightMeters: '65 m (dł. 183 m)',
    yearBuilt: '1959–1973',
    architecturalStyle: 'Ekspresjonizm strukturalny (Jørn Utzon)',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (2007)',
    badgeIcon: '⛵',
    primaryColor: '#F8FAFC',
    accentColor: '#38BDF8',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q45178/model.glb',
    glbHeadingDeg: 193.3,
    focusZoom: 16.2,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Opera w Sydney – ikoniczny gmach teatralno-koncertowy na przylądku Bennelong Point w zatoce Port Jackson, słynący z dachów w kształcie rozpiętych białych żagli.',
    architectureOrEcologyDetails:
      'Wszystkie łupiny dachowe zostały wycięte z geometrii jednej kuli o promieniu 75,2 m, co umożliwiło prefabrykację 2 194 żelbetowych żeber i pokrycie ich 1 056 006 szwedzkimi płytkami ceramicznymi.',
    wildlifeOrCollections:
      'Morskie otoczenie zatoki Sydney Harbour: Delfiny butlonose, Pingwiny małe, Pelikany australijskie oraz widok na most Sydney Harbour Bridge.',
    historicalFacts: [
      'System klimatyzacji Opery w Sydney wykorzystuje wodę morską pompowaną bezpośrednio z zatoki Port Jackson do chłodzenia i ogrzewania wnętrz.',
      'W Głównej Sali Koncertowej znajdują się największe na świecie mechaniczne organy piszczałkowe liczące 10 154 piszczałki.',
      'Duński architekt Jørn Utzon został w 2003 roku uhonorowany za ten projekt prestiżową Nagrodą Pritzkera.',
    ],
  },
  {
    id: 'big-ben',
    name: 'Big Ben (Elizabeth Tower)',
    category: 'Architektura',
    city: 'Londyn',
    country: 'Wielka Brytania',
    flag: '🇬🇧',
    wikipediaTitle: 'Big_Ben',
    lng: -0.1245759,
    lat: 51.4993173,
    realHeightMeters: '96,3 m',
    yearBuilt: '1843–1859',
    architecturalStyle: 'Neogotyk wiktoriański (Augustus Pugin)',
    unescoStatus: 'Pałac Westminsterski · UNESCO (1987)',
    badgeIcon: '🕰️',
    primaryColor: '#D4B982',
    accentColor: '#FFD700',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q62408/model.glb',
    glbHeadingDeg: 97.1,
    focusZoom: 16.0,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Big Ben (oficjalnie Elizabeth Tower) – neogotycka wieża zegarowa Pałacu Westminsterskiego nad Tamizą w Londynie, symbol brytyjskiego parlamentaryzmu.',
    architectureOrEcologyDetails:
      'Każda z czterech żeliwnych tarcz zegarowych ma 7 metrów średnicy i jest wypełniona 312 kawałkami mlecznego szkła opalowego. Wskazówka minutowa wykonana z miedzi mierzy 4,2 metra.',
    wildlifeOrCollections:
      'Wewnątrz wieży zawieszony jest główny dzwon Great Bell (Big Ben) o masie 13,7 tony, wybijający dźwięk E, oraz cztery mniejsze dzwony kwadransowe.',
    historicalFacts: [
      'Tradycyjna regulacja dokładności chodu mechanizmu zegarowego odbywa się poprzez kładzenie na wahadle starych brytyjskich monet jednopensowych.',
      'Pod każdym z czterech cyferblatów widnieje złocona łacińska inskrypcja: DOMINE SALVAM FAC REGINAM NOSTRAM VICTORIAM PRIMAM.',
      'Ponad dzwonnicą świeci Latarnia Ayrtona (Ayrton Light), która zapala się zawsze, gdy po zmroku obraduje brytyjski Parlament.',
    ],
  },
  {
    id: 'golden-gate',
    name: 'Golden Gate Bridge',
    category: 'Architektura',
    city: 'San Francisco',
    country: 'USA',
    flag: '🇺🇸',
    wikipediaTitle: 'Golden_Gate_Bridge',
    lng: -122.4785624,
    lat: 37.8197586,
    realHeightMeters: '227,4 m (pylony), dł. 2 737 m',
    yearBuilt: '1933–1937',
    architecturalStyle: 'Art Déco / Inżynieria Mostów Wiszących (Joseph Strauss)',
    unescoStatus: 'Cud Współczesnej Inżynierii Lądowej ASCE',
    badgeIcon: '🌉',
    primaryColor: '#F04E37',
    accentColor: '#FF8C00',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q44440/model.glb',
    glbHeadingDeg: 354.7,
    glbScale: 1.0,
    focusZoom: 14.9,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Golden Gate Bridge – sześciopasmowy most wiszący przerzucony nad cieśniną Golden Gate, łączący półwysep San Francisco z hrabstwem Marin w Kalifornii.',
    architectureOrEcologyDetails:
      'Dwa stalowe pylony o wysokości 227,4 m podtrzymują dwie główne liny nośne o średnicy 92,4 cm każda; każda z lin składa się z 27 572 splecionych drutów stalowych o łącznej długości 129 000 km.',
    wildlifeOrCollections:
      'Przez most przebiega droga US Route 101 (po której w naszej symulacji 3D poruszają się samochody!). W wodach cieśniny pływają lwy morskie, foki pospolite i humbaki.',
    historicalFacts: [
      'Charakterystyczny kolor International Orange został wybrany przez architekta Irvinga Morrowa, aby most był widoczny dla statków w gęstej mgle Pacyfiku.',
      'Przęsło główne między pylonami ma rozpiętość 1 280 metrów i wznosi się 67 metrów nad lustrem wody podczas przypływu.',
      'Podczas budowy po raz pierwszy zastosowano podwieszaną pod całym mostem siatkę bezpieczeństwa, która uratowała życie 19 robotnikom (tzw. Halfway to Hell Club).',
    ],
  },
  {
    id: 'sagrada-familia',
    name: 'Sagrada Família',
    category: 'Architektura',
    city: 'Barcelona',
    country: 'Hiszpania',
    flag: '🇪🇸',
    wikipediaTitle: 'Sagrada_Família',
    lng: 2.1743496,
    lat: 41.4035891,
    realHeightMeters: '172,5 m (Wieża Jezusa Chrystusa)',
    yearBuilt: 'od 1882 r.',
    architecturalStyle: 'Modernizm kataloński / Bionika (Antoni Gaudí)',
    unescoStatus: 'Dzieła Antoniego Gaudiego · UNESCO (2005)',
    badgeIcon: '⛪',
    primaryColor: '#D6C7B2',
    accentColor: '#F59E0B',
    glbUrl: 'https://raw.githubusercontent.com/Aruvaro-Chulvi/OfflinedLandmarks3D/main/models/Q48435/model.glb',
    glbHeadingDeg: 134.0,
    focusZoom: 16.3,
    modelAttribution: 'Álvaro C. Chulvi · Offlined Landmarks 3D (CC BY 4.0)',
    fallbackSummary:
      'Sagrada Família – monumentalna bazylika mniejsza w Barcelonie zaprojektowana przez Antoniego Gaudiego, łącząca strukturę gotycką z organicznymi formami inspirowanymi przyrodą.',
    architectureOrEcologyDetails:
      'Projekt obejmuje 18 wrzecionowatych wież symbolizujących 12 Apostołów, 4 Ewangelistów, Maryję Pannę oraz centralną, 172,5-metrową wieżę Jezusa Chrystusa. Wnętrze wspierają rozgałęzione kolumny przypominające las drzew.',
    wildlifeOrCollections:
      'Fasady Narodzenia, Męki i Chwały zdobią setki kamiennych rzeźb flory i fauny śródziemnomorskiej (żółwie morskie, kameleony, ślimaki, ptaki i cyprysy).',
    historicalFacts: [
      'Antoni Gaudí poświęcił budowie Sagrada Família ostatnie 43 lata swojego życia i został pochowany w krypcie pod bazyliką w 1926 roku.',
      'Wysokość 172,5 m została wybrana przez Gaudiego celowo tak, aby budowla była o pół metra niższa od pobliskiego wzgórza Montjuïc — architekt uważał, że dzieło człowieka nie powinno przewyższać dzieła Boga.',
      'Do projektowania sklepień hiperboloidalnych Gaudí wykorzystywał odwrócone modele sznurkowo-ciężarkowe wyznaczające idealne krzywe łańcuchowe.',
    ],
  },

  // ======================== III. ŚWIATOWE MUZEA I KULTURA (5 obiektów) ========================
  {
    id: 'louvre-museum',
    name: 'Muzeum w Luwrze (Piramida)',
    category: 'Muzeum',
    city: 'Paryż',
    country: 'Francja',
    flag: '🇫🇷',
    wikipediaTitle: 'Luwr',
    lng: 2.3358525,
    lat: 48.8610126,
    realHeightMeters: '21,6 m (Szklana Piramida)',
    yearBuilt: 'XII w. / Piramida 1989',
    architecturalStyle: 'Renesans francuski + Modernizm (I.M. Pei)',
    unescoStatus: 'Najczęściej odwiedzane muzeum sztuki na świecie',
    badgeIcon: '🖼️',
    primaryColor: '#E2E8F0',
    accentColor: '#38BDF8',
    glbUrl: 'https://open-landmarks.benmaps.fr/models/louvre/459ff43ecc44befc85cdc55f8396e21e443e9ca34eccf503032a3083d48cfe65/detail.glb',
    extraGlbUrls: [
      'https://open-landmarks.benmaps.fr/models/louvre-pyramid/262f616c5f7128d0c5b2833e61c3b8e42fefc910cab9bac9748710059049ffc8/detail.glb',
    ],
    glbIsPreOriented: true,
    focusZoom: 15.6,
    modelAttribution: 'OpenLandmarks · © OpenStreetMap contributors (ODbL)',
    fallbackSummary:
      'Muzeum w Luwrze (Musée du Louvre) – dawny pałac królewski w Paryżu i największe muzeum sztuki na świecie, z ikoniczną szklano-stalową Piramidą na dziedzińcu Cour Napoléon.',
    architectureOrEcologyDetails:
      'Piramida zaprojektowana przez Ieoh Ming Peia ma proporcje wzorowane na Piramidzie Cheopsa (podstawa 35,4 m, wysokość 21,6 m) i składa się z 603 romboidalnych oraz 70 trójkątnych tafli ultra-przezroczystego szkła.',
    wildlifeOrCollections:
      'Zbiory liczą ponad 380 000 dzieł sztuki, w tym: „Mona Lisę” Leonarda da Vinci, „Nike z Samotraki”, „Wenus z Milo” oraz Kodeks Hammurabiego.',
    historicalFacts: [
      'Luwr powstał pod koniec XII wieku jako średniowieczna twierdza obronna króla Filipa II Augusta, której relikty są eksponowane w podziemiach muzeum.',
      'Gdyby zwiedzający poświęcił zaledwie 30 sekund na obejrzenie każdego z 35 000 eksponatów wystawionych w galeriach, zwiedzanie zajęłoby mu ponad 100 dni bez snu.',
      'Główną szklaną piramidę otaczają trzy mniejsze piramidki doświetlające podziemny hol oraz baseny fontannowe.',
    ],
  },
  {
    id: 'guggenheim-nyc',
    name: 'Muzeum Guggenheima (NYC)',
    category: 'Muzeum',
    city: 'Nowy Jork (Manhattan)',
    country: 'USA',
    flag: '🇺🇸',
    wikipediaTitle: 'Muzeum_Guggenheima_w_Nowym_Jorku',
    lng: -73.958925,
    lat: 40.7829932,
    realHeightMeters: '28 m (Rotunda)',
    yearBuilt: '1956–1959',
    architecturalStyle: 'Architektura organiczna (Frank Lloyd Wright)',
    unescoStatus: 'Architektura XX w. Franka Lloyda Wrighta · UNESCO (2019)',
    badgeIcon: '🌀',
    primaryColor: '#F8FAFC',
    accentColor: '#FFB829',
    glbUrl: 'https://raw.githubusercontent.com/alexwohlbruck/landmarks/main/models/guggenheim-museum.glb',
    glbIsPreOriented: true,
    focusZoom: 17.0,
    modelAttribution: 'alexwohlbruck/landmarks (CC0 1.0)',
    fallbackSummary:
      'Muzeum Solomona R. Guggenheima – słynne muzeum sztuki współczesnej przy Piątej Alei na Manhattanie (naprzeciw Central Parku), zaprojektowane przez Franka Lloyda Wrighta w formie białej, rozszerzającej się ku górze spirali.',
    architectureOrEcologyDetails:
      'Wnętrze budynku tworzy jedna ciągła, spiralna rampa wystawowa o długości 430 metrów i nachyleniu 3°, wznosząca się przez 6 poziomów aż do 28-metrowego szklanego świetlika kopuły.',
    wildlifeOrCollections:
      'Kolekcja arcydzieł modernizmu: Wassily Kandinsky, Pablo Picasso, Piet Mondrian, Paul Klee, Constantin Brâncuși oraz bezpośrednie sąsiedztwo ekosystemu Central Parku.',
    historicalFacts: [
      'Koncepcja zwiedzania zakłada wjazd windą na sam szczyt rotundy i spokojne schodzenie w dół po spiralnej rampie wzdłuż ekspozycji.',
      'Frank Lloyd Wright wykonał ponad 700 szkiców i 6 kompletnych zestawów rysunków roboczych na przestrzeni 16 lat pracy nad budynkiem.',
      'Cylindryczna bryła muzeum stanowi celowy, organiczny kontrast dla prostopadłościennej siatki wieżowców Manhattanu.',
    ],
  },
  {
    id: 'british-museum',
    name: 'British Museum',
    category: 'Muzeum',
    city: 'Londyn',
    country: 'Wielka Brytania',
    flag: '🇬🇧',
    wikipediaTitle: 'Muzeum_Brytyjskie',
    lng: -0.127114,
    lat: 51.519371,
    realHeightMeters: '34 m',
    yearBuilt: '1753 (gmach 1823–1852)',
    architecturalStyle: 'Neoklasycyzm (Robert Smirke) + Kopuła Normana Fostera',
    unescoStatus: 'Najstarsze narodowe muzeum publiczne świata',
    badgeIcon: '🏺',
    primaryColor: '#E2D9C8',
    accentColor: '#38BDF8',
    glbUrl: 'https://raw.githubusercontent.com/alexwohlbruck/landmarks/main/models/london-british-museum.glb',
    glbIsPreOriented: true,
    focusZoom: 16.0,
    modelAttribution: 'alexwohlbruck/landmarks (CC0 1.0)',
    fallbackSummary:
      'Muzeum Brytyjskie (British Museum) w Londynie – jedno z największych na świecie muzeów historii starożytnej i kultury, z monumentalną kolumnadą jońską oraz zadaszonym dziedzińcem Great Court.',
    architectureOrEcologyDetails:
      'Fasada południowa posiada 44 kolumny w porządku jońskim wzorowane na świątyni Ateny w Priene. W 2000 roku dziedziniec przykryto stalowo-szklanym dachem projektu Normana Fostera złożonym z 3 312 unikalnych trójkątów szklanych.',
    wildlifeOrCollections:
      'Zbiory obejmują ponad 8 milionów obiektów: Kamień z Rosetty (klucz do odczytania hieroglifów), Marmury Elgina z Partenonu, mumie egipskie oraz Skarb z Sutton Hoo.',
    historicalFacts: [
      'Muzeum zostało założone w 1753 roku na bazie kolekcji przyrodnika i lekarza sir Hansa Sloane’a jako pierwsza na świecie instytucja otwarta bezpłatnie dla „wszystkich ciekawych i studiujących”.',
      'W centrum dziedzińca znajduje się słynna okrągła Czytelnia (Reading Room) z kopułą o średnicy 42,6 metra.',
      'Kamień z Rosetty, zawierający ten sam dekret w trzech pismach (hieroglificznym, demotycznym i greckim), umożliwił Jean-François Champollionowi złamanie szyfru egipskich hieroglifów w 1822 r.',
    ],
  },
  {
    id: 'guggenheim-bilbao',
    name: 'Muzeum Guggenheima w Bilbao',
    category: 'Muzeum',
    city: 'Bilbao (Kraj Basków)',
    country: 'Hiszpania',
    flag: '🇪🇸',
    wikipediaTitle: 'Muzeum_Guggenheima_w_Bilbao',
    wikidataQid: 'Q179199',
    lng: -2.9340,
    lat: 43.2687,
    realHeightMeters: '50 m (atrium)',
    yearBuilt: '1993–1997',
    architecturalStyle: 'Dekonstruktywizm (Frank Gehry)',
    unescoStatus: 'Ikona architektury współczesnej („Efekt Bilbao”)',
    badgeIcon: '✨',
    primaryColor: '#CBD5E1',
    accentColor: '#F59E0B',
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lekkiego pliku .glb z tytanową geometrią Franka Gehry’ego (Q179199) w zweryfikowanych katalogach — aktywny Holograficzny Pin 3D.',
    fallbackSummary:
      'Muzeum Guggenheima w Bilbao – muzeum sztuki współczesnej nad rzeką Nervión w Kraju Basków, słynące z falujących, organicznych brył pokrytych łuskami z tytanu.',
    architectureOrEcologyDetails:
      'Zaprojektowane przez Franka Gehry’ego przy użyciu oprogramowania lotniczego CATIA. Zewnętrzną powłokę tworzy 33 000 płyt z czystego tytanu o grubości zaledwie 0,38 mm, wapień z Grenady oraz zakrzywione ściany kurtynowe ze szkła.',
    wildlifeOrCollections:
      'Przed wejściem stoi 12-metrowa rzeźba „Puppy” Jeffa Koonsa pokryta żywymi kwiatami, a od strony rzeki — gigantyczny pająk „Maman” Louise Bourgeois. Wewnątrz monumentalna instalacja „Kwestia czasu” Richarda Serry.',
    historicalFacts: [
      'Otwarcie muzeum w 1997 roku zrewitalizowało postindustrialne Bilbao i dało początek pojęciu „efektu Bilbao” w światowej urbanistyce.',
      'Dynamiczna sylwetka budynku nawiązuje do kadłubów statków w dawnych stoczniach Bilbao oraz łusek ryb.',
      'Tytanowe płyty zmieniają swój kolor od srebrzystego błękitu w pochmurne dni po płomienne złoto podczas zachodu słońca.',
    ],
  },
  // ======================== III-B. ZAMKI I PAŁACE POLSKI I ŚWIATA (10 obiektów) ========================
  {
    id: 'wawel-castle',
    name: 'Zamek Królewski na Wawelu',
    category: 'Zamek / Pałac',
    city: 'Kraków',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Zamek_Królewski_na_Wawelu',
    wikidataQid: 'Q52095',
    lng: 19.9354,
    lat: 50.0540,
    realHeightMeters: '228 m n.p.m. (Wzgórze Wawelskie)',
    yearBuilt: 'XI–XVI w. (Renesans 1504–1536)',
    architecturalStyle: 'Renesans włoski i polski / Gotyk / Barok',
    unescoStatus: 'Historyczne Centrum Krakowa · Pierwsza Lista UNESCO (1978)',
    badgeIcon: '👑',
    primaryColor: '#E2D5C1',
    accentColor: '#EF4444',
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak dedykowanego lokalnego pliku .glb dla Wzgórza Wawelskiego — aktywny czysty znacznik na mapie 3D Mapbox.',
    fallbackSummary:
      'Zamek Królewski na Wawelu – historyczna rezydencja królów Polski i jedno z najważniejszych muzeów w kraju, wznoszące się na wapiennym wzgórzu nad zakolem Wisły w Krakowie wraz z Katedrą Wawelską.',
    architectureOrEcologyDetails:
      'Perła architektury renesansowej w Europie Środkowej z trójkondygnacyjnym dziedzińcem arkadowym, Katedrą ze Złotą Kopułą Kaplicy Zygmuntowskiej (Bartolomeo Berrecci), Wieżą Zygmuntowską oraz ceglanymi basztami obronnymi (Sandomierską i Senatorską).',
    wildlifeOrCollections:
      'Królewska kolekcja 138 arrasów Zygmunta Augusta, Szczerbiec (miecz koronacyjny królów Polski), Dzwon Zygmunt z 1520 r., Smocza Jama w krasowym wapieniu jurajskim oraz łabędzie nad Wisłą.',
    historicalFacts: [
      'W 1978 roku Wawel wraz ze Starym Miastem w Krakowie został wpisany na absolutnie pierwszą w historii Listę Światowego Dziedzictwa UNESCO (śród pierwszych 12 obiektów na Ziemi).',
      'Kaplica Zygmuntowska (1519–1533) została nazwana przez historyków sztuki „perłą renesansu z tej strony Alp”.',
      'W Skarbcu Koronnym przechowywany jest Szczerbiec — jedyne zachowane insygnium koronacyjne dynastii Piastów, użyte po raz pierwszy w 1320 r. podczas koronacji Władysława Łokietka.',
    ],
  },
  {
    id: 'malbork-castle',
    name: 'Zamek w Malborku',
    category: 'Zamek / Pałac',
    city: 'Malbork (Pomorze)',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Zamek_w_Malborku',
    wikidataQid: 'Q157636',
    lng: 19.0281,
    lat: 54.0397,
    realHeightMeters: '66 m (wieża główna · 21 ha)',
    yearBuilt: '1274–1406',
    architecturalStyle: 'Gotyk ceglany (zamek krzyżacki)',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1997)',
    badgeIcon: '🏰',
    primaryColor: '#B45309',
    accentColor: '#F59E0B',
    focusZoom: 16.0,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lokalnego modelu .glb Zamku w Malborku — czysty znacznik na mapie 3D nad Nogatem.',
    fallbackSummary:
      'Zamek w Malborku – największy pod względem powierzchni zamek na świecie (21 hektarów) i arcydzieło ceglanej architektury obronnej gotyku, wzniesiony przez zakon krzyżacki nad rzeką Nogat.',
    architectureOrEcologyDetails:
      'Trzyczęściowa warownia złożona z Zamku Wysokiego (klasztornego), Zamku Średniego z Pałacem Wielkich Mistrzów i Wielkim Refektarzem oraz rozległego Zamku Niskiego (Przedzamcza) otoczonego podwójnym pierścieniem murów i fos.',
    wildlifeOrCollections:
      'Muzeum Zamkowe w Malborku słynie z jednej z najcenniejszych na świecie kolekcji wyrobów z bursztynu bałtyckiego, średniowiecznego uzbrojenia, kafli piecowych oraz detali architektonicznych.',
    historicalFacts: [
      'Do budowy potężnego kompleksu użyto według szacunków ponad 30 milionów ręcznie formowanych i wypalanych cegieł.',
      'Od 1309 do 1457 roku Malbork był stolicą państwa zakonu krzyżackiego, a po wojnie trzynastoletniej stał się jedną z rezydencji królów Polski.',
      'W 1997 roku warownia została wpisana na Listę Światowego Dziedzictwa UNESCO jako najwybitniejszy przykład średniowiecznego zamku ceglanego.',
    ],
  },
  {
    id: 'ksiaz-castle',
    name: 'Zamek Książ',
    category: 'Zamek / Pałac',
    city: 'Wałbrzych (Dolny Śląsk)',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Zamek_Książ',
    wikidataQid: 'Q696827',
    lng: 16.2917,
    lat: 50.8422,
    realHeightMeters: '47 m (wieża · 395 m n.p.m.)',
    yearBuilt: '1288–1292 (przebudowy XVI–XX w.)',
    architecturalStyle: 'Barok / Renesans / Neorenesans',
    unescoStatus: 'Książański Park Krajobrazowy · Pomnik Historii',
    badgeIcon: '🏰',
    primaryColor: '#E11D48',
    accentColor: '#F59E0B',
    focusZoom: 16.0,
    fallbackElevationMeters: 395,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lokalnego pliku .glb dla Zamku Książ — czysty znacznik nad przełomem Pełcznicy.',
    fallbackSummary:
      'Zamek Książ w Wałbrzychu – trzeci co do wielkości zamek w Polsce, malowniczo usytuowany na stromym cyplu skalnym nad przełomem rzeki Pełcznicy na terenie Książańskiego Parku Krajobrazowego.',
    architectureOrEcologyDetails:
      'Monumentalny kompleks liczący ponad 400 pomieszczeń, otoczony 12 tarasami ogrodowymi z fontannami i zabytkową Palmiarnią; pod zamkiem wykuto w litej skale tajemnicze podziemia kompleksu „Riese”.',
    wildlifeOrCollections:
      'Słynna barokowa Sala Maksymiliana, apartamenty księżnej Daisy von Pless, podziemna trasa turystyczna na głębokości 50 m oraz stado ogierów w zabytkowych stajniach.',
    historicalFacts: [
      'Zamek został wybudowany w latach 1288–1292 przez księcia świdnicko-jaworskiego Bolka I Surowego jako „Klucz do Śląska”.',
      'Przez ponad 400 lat (1509–1941) Książ należał do potężnego rodu Hochbergów, który przekształcił warownię w jedną z najwspanialszych rezydencji Europy.',
      'Podczas II wojny światowej w 1943 r. pod zamkiem wydrążono sieć żelbetowych korytarzy w ramach tajnego projektu Riese.',
    ],
  },
  {
    id: 'moszna-castle',
    name: 'Zamek w Mosznej',
    category: 'Zamek / Pałac',
    city: 'Moszna (Opolszczyzna)',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Pałac_w_Mosznej',
    wikidataQid: 'Q639841',
    lng: 17.7678,
    lat: 50.4408,
    realHeightMeters: '99 wież i 365 pomieszczeń',
    yearBuilt: 'XVII w. (eklektyzm 1896–1914)',
    architecturalStyle: 'Eklektyzm · Neogotyk · Neorenesans · Barok',
    unescoStatus: 'Zabytkowa rezydencja pałacowo-parkowa Polski',
    badgeIcon: '🏰',
    primaryColor: '#D97706',
    accentColor: '#FDE047',
    focusZoom: 16.2,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lokalnego pliku .glb dla Zamku w Mosznej — czysty znacznik nad pałacem i parkiem.',
    fallbackSummary:
      'Pałac (Zamek) w Mosznej – jedna z najbardziej rozpoznawalnych i bajkowych rezydencji w Polsce, słynąca z 99 wież i wieżyczek, 365 pomieszczeń oraz ponad 200-hektarowego parku z azaliami i rododendronami.',
    architectureOrEcologyDetails:
      'Unikalne połączenie trzech stylów: środkowe skrzydło jest barokowe, wschodnie wzniesiono w stylu neogotyckim z oranżerią, a zachodnie otrzymało bogate zdobienia neorenesansowe.',
    wildlifeOrCollections:
      'Zabytkowa oranżeria z egzotyczną roślinnością, kaplica pałacowa, dawny gabinet hrabiego von Tiele-Wincklera oraz aleja starych lip i dębów ze stawami parkowymi.',
    historicalFacts: [
      'Liczba 99 wież i 365 pomieszczeń miała symbolizować dni w roku oraz ogrom majątku śląskiego rodu przemysłowców Tiele-Wincklerów.',
      'Posiadanie 100 wież wymagało dawniej utrzymywania na własny koszt garnizonu wojskowego — dlatego hrabia Franz Hubert poprzestał na 99.',
      'Wiosną park wokół zamku zamienia się w barwne morze kwitnących stuletnich rododendronów i azalii.',
    ],
  },
  {
    id: 'neuschwanstein-castle',
    name: 'Zamek Neuschwanstein',
    category: 'Zamek / Pałac',
    city: 'Schwangau (Bawaria)',
    country: 'Niemcy',
    flag: '🇩🇪',
    wikipediaTitle: 'Neuschwanstein',
    wikidataQid: 'Q4152',
    lng: 10.7498,
    lat: 47.5576,
    realHeightMeters: '65 m (wieża · 940 m n.p.m.)',
    yearBuilt: '1869–1886',
    architecturalStyle: 'Historyzm · Neoromanizm · Neogotyk',
    unescoStatus: 'Ikona Bawarii i Alp Bawarskich',
    badgeIcon: '🏰',
    primaryColor: '#F8FAFC',
    accentColor: '#38BDF8',
    focusZoom: 16.0,
    fallbackElevationMeters: 940,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lokalnego pliku .glb dla Zamku Neuschwanstein — czysty znacznik na alpejskiej skale.',
    fallbackSummary:
      'Zamek Neuschwanstein – najsłynniejszy bajkowy zamek świata, wzniesiony na skalistym grzbiecie w Alpach Bawarskich z inicjatywy króla Ludwika II Bawarskiego jako idealistyczna wizja średniowiecznego zamku rycerskiego.',
    architectureOrEcologyDetails:
      'Białe wapienne mury, smukłe błękitne dachy wież i most Marienbrücke przerzucony nad wąwozem Pöllat tworzą najbardziej rozpoznawalną sylwetkę zamkową na świecie. Wnętrza wyposażono jak na XIX w. ultranowocześnie (centralne ogrzewanie i telefony).',
    wildlifeOrCollections:
      'Dwupiętrowa Sala Tronowa inspirowana sztuką bizantyjską, Sala Śpiewaków z freskami z oper Richarda Wagnera (Lohengrin, Parsifal) oraz sztuczna grota skalna wewnątrz pałacu.',
    historicalFacts: [
      'Sylwetka Neuschwanstein była bezpośrednią inspiracją dla zamku Śpiącej Królewny w Disneylandzie oraz słynnego logo wytwórni Walt Disney Pictures.',
      'Król Ludwik II spędził w niedokończonym zamku zaledwie 172 dni przed swoją tajemniczą śmiercią w 1886 roku.',
      'Zamek odwiedza rocznie ok. 1,4 miliona turystów z całego świata, co czyni go jedną z najpopularniejszych atrakcji Europy.',
    ],
  },
  {
    id: 'himeji-castle',
    name: 'Zamek Himeji',
    category: 'Zamek / Pałac',
    city: 'Himeji (Hyōgo)',
    country: 'Japonia',
    flag: '🇯🇵',
    wikipediaTitle: 'Zamek_Himeji',
    wikidataQid: 'Q188796',
    lng: 134.6939,
    lat: 34.8394,
    realHeightMeters: '46,4 m (donżon Tenshukaku)',
    yearBuilt: '1333 (obecny kompleks 1601–1609)',
    architecturalStyle: 'Tradycyjna japońska architektura zamkowa (Okres Edo)',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1993) · Skarb Narodowy Japonii',
    badgeIcon: '🏯',
    primaryColor: '#F8FAFC',
    accentColor: '#F472B6',
    focusZoom: 16.2,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak dedykowanego pliku .glb dla Zamku Himeji — czysty znacznik na wzgórzu Himeyama.',
    fallbackSummary:
      'Zamek Himeji (Shirasagi-jō — „Zamek Białej Czapli”) – najwspanialszy i najlepiej zachowany oryginalny drewniany zamek feudalnej Japonii, słynący z olśniewającej białej tynkowanej fasady i kaskadowych dachów.',
    architectureOrEcologyDetails:
      'Kompleks 83 budynków z sześciokondygnacyjnym donżonem wspartym na dwóch monumentalnych filarach z cyprysu japońskiego oraz spiralnym labiryntem bram, fos i otworów strzelniczych.',
    wildlifeOrCollections:
      'Wiosną zamek otacza ponad 1 000 kwitnących drzew wiśni sakura; w murach zachowano autentyczne zbrojownie, tajne korytarze i oryginalną studnię z legendy o Okiku.',
    historicalFacts: [
      'Zamek Himeji nigdy nie został zdobyty ani zniszczony — przetrwał nawet bombardowania z 1945 r. (bomba zapalająca na dachu nie wybuchła) oraz wielkie trzęsienie ziemi w Kobe w 1995 r.',
      'Biały ognioodporny tynk shikkui nadał zamkowi poetycką nazwę „Zamek Białej Czapli”, przypominającej ptaka wzbijającego się do lotu.',
      'W 1993 roku Himeji stał się jednym z pierwszych dwóch japońskich obiektów wpisanych na Listę Światowego Dziedzictwa UNESCO.',
    ],
  },
  {
    id: 'edinburgh-castle',
    name: 'Zamek w Edynburgu',
    category: 'Zamek / Pałac',
    city: 'Edynburg (Szkocja)',
    country: 'Wielka Brytania',
    flag: '🇬🇧',
    wikipediaTitle: 'Zamek_w_Edynburgu',
    wikidataQid: 'Q212065',
    lng: -3.1999,
    lat: 55.9486,
    realHeightMeters: '130 m n.p.m. (Wzgórze Castle Rock)',
    yearBuilt: 'XII–XVI w.',
    architecturalStyle: 'Średniowieczna twierdza szkocka i renesans',
    unescoStatus: 'Stare i Nowe Miasto Edynburga · UNESCO (1995)',
    badgeIcon: '🏰',
    primaryColor: '#94A3B8',
    accentColor: '#38BDF8',
    focusZoom: 16.0,
    fallbackElevationMeters: 130,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lokalnego pliku .glb dla Zamku w Edynburgu — czysty znacznik na bazaltowej skale Castle Rock.',
    fallbackSummary:
      'Zamek w Edynburgu – potężna szkocka twierdza królewska dominująca nad panoramą stolicy Szkocji ze szczytu wygasłego czopu wulkanicznego Castle Rock, na początku słynnej Royal Mile.',
    architectureOrEcologyDetails:
      'Wzniesiony na niemal pionowych klifach bazaltowych z XII-wieczną Kaplicą św. Małgorzaty (najstarszy budynek Edynburga), Wielką Salą króla Jakuba IV oraz potężną baterią artyleryjską Half Moon Battery.',
    wildlifeOrCollections:
      'Królewskie klejnoty Szkocji (Honours of Scotland), legendarny Kamień Przeznaczenia (Stone of Scone), średniowieczna kolubryna Mons Meg oraz codzienna salwa z działa One O’Clock Gun.',
    historicalFacts: [
      'Zamek w Edynburgu należy do najczęściej obleganych twierdz w historii Wielkiej Brytanii — w ciągu tysiąca lat przetrwał co najmniej 26 oblężeń.',
      'Codziennie (poza niedzielami) o godzinie 13:00 z murów zamku rozlega się wystrzał z działa One O’Clock Gun, który od 1861 r. pomagał statkom w porcie Leith regulować chronometry.',
      'Na esplanadzie przed zamkiem co roku w sierpniu odbywa się słynny festiwal orkiestr wojskowych Royal Edinburgh Military Tattoo.',
    ],
  },
  {
    id: 'alhambra-granada',
    name: 'Alhambra',
    category: 'Zamek / Pałac',
    city: 'Grenada (Andaluzja)',
    country: 'Hiszpania',
    flag: '🇪🇸',
    wikipediaTitle: 'Alhambra',
    wikidataQid: 'Q47476',
    lng: -3.5881,
    lat: 37.1761,
    realHeightMeters: '740 m n.p.m. (Wzgórze Sabika)',
    yearBuilt: '1238–1358 (dynastia Nasrydów)',
    architecturalStyle: 'Architektura mauretańska / islamska (Nasrydzi)',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1984)',
    badgeIcon: '🕌',
    primaryColor: '#EA580C',
    accentColor: '#F59E0B',
    focusZoom: 16.0,
    fallbackElevationMeters: 740,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lokalnego pliku .glb dla Alhambry — czysty znacznik na wzgórzu Sabika u stóp Sierra Nevada.',
    fallbackSummary:
      'Alhambra w Grenadzie – arcydzieło architektury mauretańskiej i ufortyfikowany zespół pałacowy emirów z dynastii Nasrydów, położony na wzgórzu Sabika na tle ośnieżonych szczytów Sierra Nevada.',
    architectureOrEcologyDetails:
      'Twierdza Alcazaba, misternie zdobione Pałace Nasrydów ze słynnym Dziedzińcem Lwów (124 marmurowe kolumny i fontanna) oraz letnie tarasowe ogrody Generalife z kanałami wodnymi i cyprysami.',
    wildlifeOrCollections:
      'Koronkowe sklepienia mukarnasowe (stalaktytowe), kolorowe mozaiki geometryczne azulejos, arabska kaligrafia w stiuku oraz kaskady wodne zasilane średniowiecznym akweduktem z rzeki Darro.',
    historicalFacts: [
      'Nazwa Alhambra pochodzi od arabskiego Al-Qal’a al-Hamra („Czerwony Zamek”) — od barwy gliny i kamienia murów rozświetlanych zachodzącym słońcem.',
      'W 1492 roku po kapitulacji Grenady w Alhambrze królowa Izabela Kastylijska i Ferdynand Aragoński podpisali dokumenty finansujące wyprawę Krzysztofa Kolumba.',
      'Symetria geometrycznych mozaik Alhambry zawiera wszystkie 17 matematycznych grup symetrii płaszczyzny (tzw. grup tapetowych), czym fascynował się grafik M.C. Escher.',
    ],
  },
  {
    id: 'mont-saint-michel',
    name: 'Mont-Saint-Michel',
    category: 'Zamek / Pałac',
    city: 'Normandia',
    country: 'Francja',
    flag: '🇫🇷',
    wikipediaTitle: 'Mont-Saint-Michel',
    wikidataQid: 'Q20905',
    lng: -1.5115,
    lat: 48.6361,
    realHeightMeters: '157 m (iglica ze św. Michałem)',
    yearBuilt: 'VIII–XVI w. (opactwo gotyckie „La Merveille”)',
    architecturalStyle: 'Architektura romańska i gotyk normandzki',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1979)',
    badgeIcon: '🏰',
    primaryColor: '#CBD5E1',
    accentColor: '#38BDF8',
    focusZoom: 16.0,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lokalnego pliku .glb dla Mont-Saint-Michel — czysty znacznik na skalistej wyspie pływowej.',
    fallbackSummary:
      'Mont-Saint-Michel – średniowieczne ufortyfikowane opactwo i miasteczko na granitowej wyspie pływowej u wybrzeży Normandii, słynące z jednych z największych pływów morskich w Europie.',
    architectureOrEcologyDetails:
      'Piramidalny układ urbanistyczny zwieńczony gotyckim opactwem benedyktyńskim i pozłacanym posągiem Archanioła Michała na wysokości 157 m nad zatoką; otoczone murami bastionowymi i średniowieczną uliczką Grande Rue.',
    wildlifeOrCollections:
      'Rozległa zatoka Mont-Saint-Michel z różnicą poziomów wody sięgającą 14 metrów podczas pływów syzygijnych, kolonie ptactwa morskiego oraz słynne słonorośla (prés-salés).',
    historicalFacts: [
      'Podczas wojny stuletniej Mont-Saint-Michel był jedynym punktem w północnej Francji, którego wojska angielskie nigdy nie zdołały zdobyć — broniły go zarówno mury, jak i gwałtowne przypływy.',
      'W 2014 roku zlikwidowano dawną groblę i oddano lekki most na palach, przywracając wyspiarski charakter Mont-Saint-Michel podczas wysokich przypływów.',
      'Początki sanktuarium sięgają 708 roku, kiedy biskup Avranches św. Aubert wzniósł na skale pierwszą kaplicę.',
    ],
  },
  {
    id: 'prague-castle',
    name: 'Zamek Praski',
    category: 'Zamek / Pałac',
    city: 'Praga (Hradczany)',
    country: 'Czechy',
    flag: '🇨🇿',
    wikipediaTitle: 'Zamek_Praski',
    wikidataQid: 'Q193369',
    lng: 14.4005,
    lat: 50.0909,
    realHeightMeters: '96,5 m (wieża Katedry św. Wita · 7 ha)',
    yearBuilt: 'ok. 880 r. – XVIII w.',
    architecturalStyle: 'Gotyk / Renesans / Barok / Klasycyzm',
    unescoStatus: 'Historyczne Centrum Pragi · UNESCO (1992)',
    badgeIcon: '👑',
    primaryColor: '#E2D5C1',
    accentColor: '#F59E0B',
    focusZoom: 16.0,
    modelStatus: 'holographic-pin-fallback',
    fallbackReason:
      'Brak lokalnego pliku .glb dla Zamku Praskiego — czysty znacznik na wzgórzu Hradczany.',
    fallbackSummary:
      'Zamek Praski (Pražský hrad) na Hradczanach – według Księgi Rekordów Guinnessa największy starożytny kompleks zamkowy na świecie (ok. 70 000 m²), historyczna siedziba królów Czech, cesarzy rzymskich i prezydentów Republiki Czeskiej.',
    architectureOrEcologyDetails:
      'Monumentalny zespół trzech dziedzińców, Starego Pałacu Królewskiego z późnogotycką Salą Władysławowską, gotyckiej Katedry św. Wita, romańskiej Bazyliki św. Jerzego oraz malowniczej Złotej Uliczki.',
    wildlifeOrCollections:
      'Czeskie klejnoty koronacyjne (Korona św. Wacława), królewskie ogrody południowe i Ogród Królewski z renesansowym Belwederem oraz widokiem na Wełtawę i Most Karola.',
    historicalFacts: [
      'Zamek Praski pełni nieprzerwanie funkcję siedziby władców Czech od ponad 1 100 lat — założył go około 880 r. książę Borzywoj I z dynastii Przemyślidów.',
      'Gotycka Sala Władysławowska (62 × 16 m) była tak ogromna, że w średniowieczu odbywały się w niej konne turnieje rycerskie.',
      'W małym domku nr 22 przy Złotej Uliczce na terenie zamku mieszkał i tworzył w latach 1916–1917 pisarz Franz Kafka.',
    ],
  },

  // ======================== IV. PARKI NARODOWE, PRZYRODA I STREFY POLARNE (8 obiektów) ========================
  {
    id: 'yellowstone-park',
    name: 'Park Narodowy Yellowstone',
    category: 'Park Narodowy / Natura',
    city: 'Wyoming / Montana',
    country: 'USA',
    flag: '🇺🇸',
    wikipediaTitle: 'Park_Narodowy_Yellowstone',
    lng: -110.8281,
    lat: 44.4605,
    realHeightMeters: '2 400 m n.p.m. (Kaldera)',
    yearBuilt: '1872 (Najstarszy park narodowy świata)',
    architecturalStyle: 'Superwulkaniczna kaldera geotermalna i tajga Gór Skalistych',
    unescoStatus: 'Rezerwat Biosfery i Lista UNESCO (1978)',
    badgeIcon: '⛲',
    primaryColor: '#10B981',
    accentColor: '#38BDF8',
    modelStatus: 'procedural-biome',
    fallbackReason: 'Dedykowany biom 3D: niecka Grand Prismatic Spring, kładka, gejzer Old Faithful i bór sosnowy.',
    fallbackSummary:
      'Park Narodowy Yellowstone – najstarszy park narodowy na świecie (założony 1 marca 1872 r.), położony na obszarze kaldery superwulkanu w Górach Skalistych, skupiający ponad 10 000 obiektów geotermalnych.',
    architectureOrEcologyDetails:
      'Obejmuje słynny gejzer Old Faithful (wyrzucający wrzącą wodę na wysokość do 56 m co ok. 90 minut), wielobarwne gorące źródło Grand Prismatic Spring (zabarwione przez bakterie termofilne), kanion rzeki Yellowstone oraz jezioro górskie.',
    wildlifeOrCollections:
      'Fauna: Największe dzikie stado Bizonów amerykańskich (ok. 5 000 osobników), Niedźwiedzie grizzly, Niedźwiedzie czarne (baribale), Wilki szare, Wapiti, Łosie oraz Bieliki amerykańskie.',
    historicalFacts: [
      'W Yellowstone znajduje się ponad 500 aktywnych gejzerów — więcej niż w całej reszcie świata łącznie.',
      'Reintrodukcja wilka szarego w Yellowstone w 1995 roku wywołała słynną kaskadę troficzną, która przywróciła równowagę biologiczną dolin rzecznych i roślinności.',
      'Gorące źródło Grand Prismatic Spring ma średnicę 110 metrów i głębokość 50 metrów, a jego tęczowe barwy tworzą maty sinic i archeonów żyjących w wodzie o temp. 70–85°C.',
    ],
  },
  {
    id: 'grand-canyon',
    name: 'Wielki Kanion Kolorado',
    category: 'Park Narodowy / Natura',
    city: 'Arizona',
    country: 'USA',
    flag: '🇺🇸',
    wikipediaTitle: 'Wielki_Kanion_Kolorado',
    lng: -112.1129,
    lat: 36.0544,
    realHeightMeters: '1 857 m głębokości (dł. 446 km)',
    yearBuilt: 'Erozja od 5–6 mln lat (skały 1,8 mld lat)',
    architecturalStyle: 'Geologiczny przekrój stratygraficzny Płaskowyżu Kolorado',
    unescoStatus: 'Lista Światowego Dziedzictwa Przyrodniczego UNESCO (1979)',
    badgeIcon: '🏜️',
    primaryColor: '#C2410C',
    accentColor: '#F59E0B',
    modelStatus: 'procedural-biome',
    fallbackReason: 'Dedykowany biom 3D: warstwowe ostańce skalne, wstęga rzeki Kolorado i sosny krawędziowe.',
    fallbackSummary:
      'Wielki Kanion Kolorado (Grand Canyon) – gigantyczny przełom rzeki Kolorado w stanie Arizona o długości 446 km, szerokości do 29 km i głębokości sięgającej 1 857 metrów.',
    architectureOrEcologyDetails:
      'Ściany kanionu odsłaniają niemal 2 miliardy lat historii geologicznej Ziemi — od prekambryjskich łupków Vishnu na dnie wąwozu po permskie wapienie Kaibab na górnej krawędzi.',
    wildlifeOrCollections:
      'Fauna: Kondor kalifornijski (jeden z najrzadszych ptaków świata), Puma płowa, Owca kanadyjska (gruboroga), Grzechotnik wielkokanionowy oraz Wiewiórka Kaibab.',
    historicalFacts: [
      'Różnica wysokości między dnem kanionu a Północną Krawędzią (North Rim) sprawia, że występują tu aż cztery strefy klimatyczne — od pustyni Sonora po borealny las świerkowy.',
      'Przez miliony lat rzeka Kolorado wyniosła z kanionu ponad 4 000 kilometrów sześciennych skał osadowych.',
      'Na dnie bocznego kanionu Havasu wciąż mieszka rdzenne plemię Havasupai („Ludzie Niebiesko-Zielonej Wody”).',
    ],
  },
  {
    id: 'serengeti-park',
    name: 'Serengeti i Kilimandżaro',
    category: 'Park Narodowy / Natura',
    city: 'Arusza / Mara',
    country: 'Tanzania',
    flag: '🇹🇿',
    wikipediaTitle: 'Park_Narodowy_Serengeti',
    lng: 34.8333,
    lat: -2.3333,
    realHeightMeters: '5 895 m n.p.m. (Szczyt Kibo)',
    yearBuilt: 'Park Narodowy od 1951 r.',
    architecturalStyle: 'Ekosystem sawanny afrykańskiej i stratowulkan Kilimandżaro',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1981)',
    badgeIcon: '🦁',
    primaryColor: '#84CC16',
    accentColor: '#FACC15',
    modelStatus: 'procedural-biome',
    fallbackReason: 'Dedykowany biom 3D: akacje parasolowe, ostańce kopjes, wodopój i stado sawannowe.',
    fallbackSummary:
      'Park Narodowy Serengeti – jeden z najsłynniejszych obszarów chronionych na Ziemi (14 763 km²), obejmujący bezkresne trawiaste równiny Tanzanii, na których odbywa się Wielka Migracja milionów ssaków.',
    architectureOrEcologyDetails:
      'Krajobraz tworzą trawiaste równiny wulkaniczne z granitowymi ostańcami skalnymi (kopjes), lasy galeriowe nad rzekami Mara i Grumeti oraz górujący na wschodzie ośnieżony masyw Kilimandżaro.',
    wildlifeOrCollections:
      'Fauna: 1,5 mln Antylop gnu, 300 000 Zebr, 4 000 Lwów afrykańskich, 1 000 Lampartów, Gepardy, Słonie afrykańskie, Czarne nosorożce, Hipopotamy i Krokodyle nilowe.',
    historicalFacts: [
      'Nazwa Serengeti pochodzi od masajskiego słowa „Siringet”, oznaczającego „miejsce, gdzie ziemia biegnie w nieskończoność”.',
      'Coroczna Wielka Migracja pokonuje pętlę o długości ponad 800 kilometrów pomiędzy południowym Serengeti a kenijskim rezerwatem Masai Mara.',
      'W sąsiednim wąwozie Olduvai odkryto jedne z najstarszych na świecie szczątków wczesnych hominidów liczące niemal 2 miliony lat.',
    ],
  },
  {
    id: 'bialowieza-park',
    name: 'Białowieski Park Narodowy',
    category: 'Park Narodowy / Natura',
    city: 'Białowieża (Podlasie)',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Białowieski_Park_Narodowy',
    lng: 23.8485,
    lat: 52.7228,
    realHeightMeters: '170 m n.p.m. (Drzewa do 52 m wys.)',
    yearBuilt: '1921 (Rezerwat) / 1932 (Park Narodowy)',
    architecturalStyle: 'Ostatni pierwotny las nizinny Europy',
    unescoStatus: 'Obiekt Przyrodniczy Światowego Dziedzictwa UNESCO (1979)',
    badgeIcon: '🦬',
    primaryColor: '#15803D',
    accentColor: '#84CC16',
    modelStatus: 'procedural-biome',
    fallbackReason: 'Dedykowany biom 3D: wielopiętrowy grąd dębowo-świerkowy, rozlewisko Narewki, kładka i stado żubrów.',
    fallbackSummary:
      'Białowieski Park Narodowy – jeden z najstarszych parków narodowych w Europie, chroniący najlepiej zachowany fragment Puszczy Białowieskiej — ostatniego lasu pierwotnego na Niżu Europejskim oraz światową stolicę żubra.',
    architectureOrEcologyDetails:
      'Wielopiętrowy grąd subkontynentalny i bór mieszany z wiekowymi dębami szypułkowymi (osiągającymi wiek 400–500 lat i obwód ponad 7 m), świerkami o wysokości ponad 50 m, lipami i jesionami.',
    wildlifeOrCollections:
      'Fauna: Ponad 800 wolno żyjących Żubrów europejskich (Bison bonasus), Ryś euroazjatycki, Wilk szary, Łoś, Bobry, Sóweczka, Dzięcioł trójpalczasty oraz ponad 12 000 gatunków bezkręgowców.',
    historicalFacts: [
      'W 1929 roku w Białowieży rozpoczęto historyczny program restytucji żubra z zaledwie kilku osobników zachowanych w ogrodach zoologicznych, ratując gatunek przed całkowitym wyginięciem.',
      'Białowieski Park Narodowy jest jedynym polskim obiektem przyrodniczym wpisanym na Listę Światowego Dziedzictwa UNESCO.',
      'Od XV wieku Puszcza Białowieska była chroniona jako królewskie łowisko polskich królów z dynastii Jagiellonów.',
    ],
  },
  {
    id: 'banff-park',
    name: 'Park Narodowy Banff (Lake Louise)',
    category: 'Park Narodowy / Natura',
    city: 'Alberta (Góry Skaliste)',
    country: 'Kanada',
    flag: '🇨🇦',
    wikipediaTitle: 'Park_Narodowy_Banff',
    lng: -116.1773,
    lat: 51.4254,
    realHeightMeters: '3 618 m n.p.m. (Mount Forbes)',
    yearBuilt: '1885 (Najstarszy park narodowy Kanady)',
    architecturalStyle: 'Polodowcowy krajobraz alpejski Kanadyjskich Gór Skalistych',
    unescoStatus: 'Parki Kanadyjskich Gór Skalistych · UNESCO (1984)',
    badgeIcon: '🏔️',
    primaryColor: '#06B6D4',
    accentColor: '#38BDF8',
    modelStatus: 'procedural-biome',
    fallbackReason: 'Dedykowany biom 3D: turkusowe jezioro lodowcowe Lake Louise, przystań z kajakami i bór subalpejski.',
    fallbackSummary:
      'Park Narodowy Banff – najstarszy park narodowy Kanady położony w Górach Skalistych prowincji Alberta, słynący ze szmaragdowo-turkusowych jezior polodowcowych Lake Louise i Moraine Lake.',
    architectureOrEcologyDetails:
      'Intensywny turkusowy kolor wód jezior Lake Louise i Moraine wynika z obecności tzw. mączki lodowcowej — mikroskopijnych drobinek skalnych zawieszonych w wodzie topniejących lodowców Victoria i Lefroy.',
    wildlifeOrCollections:
      'Fauna: Niedźwiedź grizzly, Baribal, Kozioł śnieżny, Owca kanadyjska, Karibu, Puma, Rosomak oraz świerki Engelmanna i modrzewie subalpejskie.',
    historicalFacts: [
      'Nad autostradą Trans-Canada Highway w parku Banff wybudowano najbardziej zaawansowany na świecie system 44 zielonych wiaduktów i ekoduktów dla migracji niedźwiedzi, wilków i łosi.',
      'Park obejmuje ponad 1 000 lodowców górskich zasilających rzeki uchodzące do trzech różnych oceanów (Atlantyckiego, Arktycznego i Spokojnego).',
      'Został utworzony w 1885 roku wokół odkrytych w jaskini gorących źródeł siarkowych Cave and Basin.',
    ],
  },
  {
    id: 'great-barrier-reef',
    name: 'Wielka Rafa Koralowa',
    category: 'Park Narodowy / Natura',
    city: 'Morze Koralowe (Queensland)',
    country: 'Australia',
    flag: '🇦🇺',
    wikipediaTitle: 'Wielka_Rafa_Koralowa',
    lng: 147.6992,
    lat: -18.2871,
    realHeightMeters: 'Długość 2 300 km (344 400 km²)',
    yearBuilt: 'Wiek struktury: ok. 500 000 lat',
    architecturalStyle: 'Największy na Ziemi ekosystem raf koralowych',
    unescoStatus: 'Lista Światowego Dziedzictwa Przyrodniczego UNESCO (1981)',
    badgeIcon: '🪸',
    primaryColor: '#0EA5E9',
    accentColor: '#2DD4BF',
    modelStatus: 'procedural-biome',
    fallbackReason: 'Dedykowany biom 3D: lazurowa laguna, łacha koralowa i barwne skupiska koralowców stołowych.',
    fallbackSummary:
      'Wielka Rafa Koralowa (Great Barrier Reef) – największa na świecie rafa koralowa położona w Morzu Koralowym u wybrzeży Queenslandu w Australii, złożona z ponad 2 900 pojedynczych raf i 900 wysp.',
    architectureOrEcologyDetails:
      'Największa na naszej planecie konstrukcja zbudowana przez organizmy żywe (miliardy polipów koralowców twardych z grupy Scleractinia wydzielających szkielety z węglanu wapnia).',
    wildlifeOrCollections:
      'Fauna morska: 1 500 gatunków ryb koralowych (błazenki, ustniczki, wargacze), 400 gatunków koralowców, 6 gatunków żółwi morskich, Diugonie, Manty, Rekiny rafowe i Humbaki.',
    historicalFacts: [
      'Wielka Rafa Koralowa jest tak rozległa (344 400 km² — powierzchnia większa od całej Polski!), że jest wyraźnie widoczna z orbity okołoziemskiej.',
      'Na jej terenie znajduje się słynna Rafa w Kształcie Serca (Heart Reef) w archipelagu Whitsundays.',
      'Raz w roku, podczas pełni księżyca pod koniec wiosny, na całej rafie dochodzi do synchronicznego tarła miliardów koralowców przypominającego podwodną zamieć śnieżną.',
    ],
  },
  {
    id: 'svalbard-vault',
    name: 'Globalny Bank Nasion Svalbard',
    category: 'Park Narodowy / Natura',
    city: 'Longyearbyen (Spitsbergen)',
    country: 'Arktyka (Norwegia)',
    flag: '🇳🇴',
    wikipediaTitle: 'Globalny_Bank_Nasion',
    lng: 15.4914,
    lat: 78.2356,
    realHeightMeters: '130 m n.p.m. (120 m w głąb skały)',
    yearBuilt: '2006–2008',
    architecturalStyle: 'Podziemny skarbiec arktyczny w wiecznej zmarzlinie',
    unescoStatus: 'Światowa Arka Bioróżnorodności Rolniczej (78°N)',
    badgeIcon: '❄️',
    primaryColor: '#38BDF8',
    accentColor: '#00E5FF',
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Dedykowany biom arktyczny 3D: betonowy portal Banku Nasion + lokalne modele .glb igloo (public/models/polar/) i głazy przy zbliżeniu.',
    fallbackSummary:
      'Globalny Bank Nasion na Svalbardzie (Svalbard Global Seed Vault) – wykuty 120 metrów w głąb arktycznej góry Platåberget na wyspie Spitsbergen skarbiec przechowujący duplikaty nasion roślin uprawnych z całego świata.',
    architectureOrEcologyDetails:
      'Z zewnątrz z ośnieżonego zbocza wystaje jedynie betonowy, klinowaty portal wejściowy z instalacją świetlną „Perpetual Repercussion” ze stali i pryzmatów odbijających światło zorzy polarnej.',
    wildlifeOrCollections:
      'Przechowuje ponad 1,25 miliona próbek nasion w temperaturze -18°C. Otoczenie Arktyki: arktyczne schronienia igloo, psy zaprzęgowe, niedźwiedzie polarne, lisy polarne i renifery spitsbergeńskie.',
    historicalFacts: [
      'Położenie na wysokości 130 m n.p.m. gwarantuje, że skarbiec pozostanie suchy nawet w przypadku całkowitego stopnienia czap lodowych Grenlandii i Antarktydy.',
      'Naturalna wieczna zmarzlina (permafrost) wokół komór utrzymuje temperaturę poniżej -4°C nawet w razie całkowitej awarii zasilania elektrycznego.',
      'Archipelag Svalbard leży zaledwie 1 300 kilometrów od Bieguna Północnego.',
    ],
  },
  {
    id: 'ilulissat-greenland',
    name: 'Fiord Lodowy Ilulissat (Grenlandia)',
    category: 'Park Narodowy / Natura',
    city: 'Ilulissat (Zatoka Disko)',
    country: 'Arktyka (Grenlandia)',
    flag: '🇬🇱',
    wikipediaTitle: 'Ilulissat_Icefjord',
    lng: -51.0986,
    lat: 69.2198,
    realHeightMeters: 'Czoło lodowca Sermeq Kujalleq (~80 m)',
    yearBuilt: 'Lista UNESCO od 2004 r.',
    architecturalStyle: 'Arktyczny fiord lodowcowy i osada polarna z igloo',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (69°N)',
    badgeIcon: '🧊',
    primaryColor: '#38BDF8',
    accentColor: '#7DD3FC',
    focusZoom: 15.0,
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Arktyczna strefa polarna 3D: lokalne modele .glb igloo (public/models/polar/) i głazy przy fiordzie lodowym (LOD zoom >= 14).',
    fallbackSummary:
      'Fiord Lodowy Ilulissat w zachodniej Grenlandii — ujście jednego z najszybszych i najbardziej produktywnych lodowców świata (Sermeq Kujalleq), produkującego ponad 35 km³ gór lodowych rocznie.',
    architectureOrEcologyDetails:
      'Arktyczny krajobraz tundry i wiecznej zmarzliny z tradycyjnymi schronieniami śnieżnymi igloo oraz bazami wypraw polarnych nad Zatoką Disko.',
    wildlifeOrCollections:
      'Fauna Arktyki: Psy zaprzęgowe grenlandzkie, niedźwiedzie polarne, lisy arktyczne, foki obrączkowane, narwale i humbaki.',
    historicalFacts: [
      'Góra lodowa, z którą w 1912 roku zderzył się RMS Titanic, najprawdopodobniej oderwała się właśnie od lodowca Sermeq Kujalleq w fiordzie Ilulissat.',
      'W Ilulissat na jednego mieszkańca przypada niemal tyle samo psów zaprzęgowych co ludzi.',
      'Położenie 250 km za kołem podbiegunowym sprawia, że od końca maja do końca lipca trwa tu dzień polarny.',
    ],
  },
  {
    id: 'iqaluit-nunavut',
    name: 'Iqaluit — Arktyczna Osada Inuitów',
    category: 'Park Narodowy / Natura',
    city: 'Ziemia Baffina (Nunavut)',
    country: 'Arktyka (Kanada)',
    flag: '🇨🇦',
    wikipediaTitle: 'Iqaluit',
    lng: -68.5170,
    lat: 63.7467,
    realHeightMeters: 'Zatoka Frobishera · Arktyka Kanadyjska',
    yearBuilt: 'Stolica terytorium Nunavut (1999)',
    architecturalStyle: 'Arktyczna osada polarna i tradycyjne igloo Inuitów',
    unescoStatus: 'Stolica Arktycznej Kanady (63°N)',
    badgeIcon: '🏔️',
    primaryColor: '#60A5FA',
    accentColor: '#BAE6FD',
    focusZoom: 15.0,
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Arktyczna osada 3D: wioska lokalnych modeli .glb igloo (public/models/polar/) i tundrowe głazy na Ziemi Baffina (LOD zoom >= 14).',
    fallbackSummary:
      'Iqaluit — stolica kanadyjskiego terytorium Nunavut położona na południowym wybrzeżu Ziemi Baffina nad Zatoką Frobishera, centrum kultury Inuitów i arktycznych wypraw polarnych.',
    architectureOrEcologyDetails:
      'Tradycyjne inuickie igloo budowane ze sprasowanych bloków śniegu wycinanych nożem pana zapewniają w środku temperaturę nawet o 40°C wyższą niż mróz na zewnątrz.',
    wildlifeOrCollections:
      'Fauna Arktyki Kanadyjskiej: Niedźwiedzie polarne, karibu, psy zaprzęgowe, woły piżmowe, białuchy i morsy.',
    historicalFacts: [
      'Nazwa „Iqaluit” w języku inuktitut oznacza „miejsce wielu ryb”.',
      'Zimą w Zatoce Frobishera występują jedne z największych pływów morskich na świecie (różnica poziomów sięga 11 metrów).',
      'Do Iqaluit nie prowadzi żadna droga lądowa z reszty Kanady — cały transport odbywa się drogą lotniczą lub latem statkami.',
    ],
  },
  {
    id: 'arctowski-station',
    name: 'Stacja Polarna im. H. Arctowskiego',
    category: 'Park Narodowy / Natura',
    city: 'Wyspa Króla Jerzego',
    country: 'Antarktyda (Polska PAN)',
    flag: '🇵🇱',
    wikipediaTitle: 'Polska_Stacja_Antarktyczna_im._Henryka_Arctowskiego',
    lng: -58.4722,
    lat: -62.1597,
    realHeightMeters: 'Zatoka Admiralicji (Antarktyka)',
    yearBuilt: '1977',
    architecturalStyle: 'Całoroczna stacja naukowo-badawcza PAN i latarnia morska',
    unescoStatus: 'Szczególnie Chroniony Obszar Antarktyki ASPA 128',
    badgeIcon: '🐧',
    primaryColor: '#F8FAFC',
    accentColor: '#EF4444',
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Dedykowany biom antarktyczny 3D: budynek główny „Samolot”, moduły PAN, latarnia Point Thomas i bazaltowe wybrzeże .glb (bez igloo i bez zwierząt arktycznych).',
    fallbackSummary:
      'Polska Stacja Antarktyczna im. Henryka Arctowskiego – całoroczna jednostka badawcza Polskiej Akademii Nauk położona nad Zatoką Admiralicji na Wyspie Króla Jerzego w archipelagu Szetlandów Południowych.',
    architectureOrEcologyDetails:
      'Kompleks obejmuje budynek główny („Samolot”), laboratoria biologiczne, meteorologiczne i oceanograficzne oraz charakterystyczną biało-czerwoną latarnię morską na przylądku Point Thomas.',
    wildlifeOrCollections:
      'Fauna Antarktyki w bezpośrednim sąsiedztwie stacji: Kolonie 3 gatunków pingwinów (białobrewy, Adeli, maskowy), Słonie morskie, Lamparty morskie, Uchatki antarktyczne i Humbaki.',
    historicalFacts: [
      'Stacja została uruchomiona 26 lutego 1977 roku pod kierownictwem prof. Stanisława Rakusy-Suszczewskiego i prowadzi nieprzerwany monitoring ekosystemu Antarktyki od blisko pół wieku.',
      'Patronem stacji jest Henryk Arctowski — wybitny polski geofizyk i polarnik, uczestnik historycznej wyprawy antarktycznej na statku „Belgica” w latach 1897–1899.',
      'Tuż obok stacji znajduje się ASPA 128 — specjalny rezerwat chroniący lęgowiska pingwinów i kolonie płetwonogich.',
    ],
  },

  // ======================== V. SŁYNNE OGRODY ŚWIATA (3 obiekty — kompozycje ogrodowe) ========================
  {
    id: 'versailles-gardens',
    name: 'Ogrody Wersalu',
    category: 'Ogród Świata',
    city: 'Wersal (Paryż)',
    country: 'Francja',
    flag: '🇫🇷',
    wikipediaTitle: 'Pałac_wersalski',
    wikidataQid: 'Q11386',
    lng: 2.1155,
    lat: 48.8049,
    realHeightMeters: 'Powierzchnia 800 ha · 50 fontann i Grand Canal',
    yearBuilt: '1661–1700 (André Le Nôtre)',
    architecturalStyle: 'Barokowy ogród francuski (geometryczne partery i osie wodne)',
    unescoStatus: 'Pałac i Park w Wersalu · Lista UNESCO (1979)',
    badgeIcon: '🌷',
    primaryColor: '#10B981',
    accentColor: '#FACC15',
    focusZoom: 15.6,
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Dedykowana kompozycja ogrodowa 3D: symetryczne partery bukszpanowe, żwirowe osie, Wielki Kanał, Basen Apollina z fontanną i szpalery cisów.',
    fallbackSummary:
      'Ogrody Wersalu – arcydzieło barokowej architektury krajobrazu stworzone przez André Le Nôtre’a dla króla Ludwika XIV, wyznaczające światowy wzorzec geometrycznego ogrodu francuskiego.',
    architectureOrEcologyDetails:
      'Rygorystyczna kompozycja osiowa obejmuje symetryczne partery bukszpanowe (parterres de broderie), strzyżone szpalery cisów, 35 km podziemnych akweduktów zasilających ponad 600 wodotrysków oraz krzyżowy Wielki Kanał (1,67 km).',
    wildlifeOrCollections:
      'Ponad 200 000 drzew, 210 000 sadzonych co roku kwiatów sezonowych, pomarańczarnia z tysiącami drzewek cytrusowych oraz rzeźby z brązu i marmuru (Fontanna Latony i Apollina).',
    historicalFacts: [
      'Podczas spektakli Grandes Eaux Musicales fontanny Wersalu działają przy użyciu XVII-wiecznego grawitacyjnego systemu zbiorników wodnych.',
      'Wzdłuż Grand Canal król Ludwik XIV urządzał inscenizacje bitew morskich z udziałem miniaturowych galeonów i gondoli sprowadzonych z Wenecji.',
      'Symetryczny plan ogrodów stał się bezpośrednią inspiracją dla projektów urbanistycznych Waszyngtonu i Petersburga.',
    ],
  },
  {
    id: 'kenrokuen-garden',
    name: 'Ogród Kenroku-en',
    category: 'Ogród Świata',
    city: 'Kanazawa (Ishikawa)',
    country: 'Japonia',
    flag: '🇯🇵',
    wikipediaTitle: 'Kenroku-en',
    wikidataQid: 'Q868829',
    lng: 136.6626,
    lat: 36.5621,
    realHeightMeters: '11,4 ha · Staw Kasumiga-ike i 8 750 drzew',
    yearBuilt: '1676–1822 (Klan Maeda)',
    architecturalStyle: 'Tradycyjny japoński ogród spacerowo-stawowy (Chisen-kaiyushiki)',
    unescoStatus: 'Jeden z Trzech Wielkich Ogrodów Japonii (Nihon Sanmeien)',
    badgeIcon: '🌸',
    primaryColor: '#F472B6',
    accentColor: '#34D399',
    focusZoom: 16.0,
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Dedykowana kompozycja ogrodu japońskiego 3D: staw Kasumiga-ike, czerwony mostek łukowy, latarnia Kotojitoro, kwitnące wiśnie sakura i klony.',
    fallbackSummary:
      'Kenroku-en („Ogród Sześciu Zalet”) w Kanazawie – jeden z trzech najsłynniejszych tradycyjnych ogrodów krajobrazowych Japonii, łączący harmonię wody, kamiennych latarni, mostków, wiśni sakura i sosen.',
    architectureOrEcologyDetails:
      'Zaprojektowany zgodnie z chińsko-japońską teorią krajobrazu łączącą 6 cech idealnego ogrodu: przestronność, zaciszność, kunszt, sędziwość, obfitość wody i dalekie panoramy. Centralny staw Kasumiga-ike zasila zabytkowy kanał Tatsumi z 1632 r.',
    wildlifeOrCollections:
      '8 750 drzew reprezentujących 183 gatunki: słynne sosny Karasaki, wiosenne wiśnie Somei-Yoshino, jesienne klony palmowe (momiji), karpie koi w stawach i najstarsza fontanna grawitacyjna Japonii.',
    historicalFacts: [
      'Zimą korony sędziwych sosen chronione są przed ciężkim śniegiem znad Morza Japońskiego za pomocą stożkowych wiązań ze słomianych lin zwanych yukizuri.',
      'Symbol ogrodu — dwunożna kamienna latarnia Kotojitoro — przypomina kształtem mostek (kotoji) na strunach tradycyjnego instrumentu koto.',
      'Ogród pozostawał prywatną rezydencją klanu Maeda aż do otwarcia dla publiczności w 1874 roku.',
    ],
  },
  {
    id: 'gardens-by-the-bay',
    name: 'Gardens by the Bay (Supertree Grove)',
    category: 'Ogród Świata',
    city: 'Singapur (Marina Bay)',
    country: 'Singapur',
    flag: '🇸🇬',
    wikipediaTitle: 'Gardens_by_the_Bay',
    wikidataQid: 'Q28419',
    lng: 103.8636,
    lat: 1.2816,
    realHeightMeters: '101 ha · Superdrzewa do 50 m wys. i 2 biokopuły',
    yearBuilt: '2007–2012 (Grant Associates / WilkinsonEyre)',
    architecturalStyle: 'Futurystyczny ogród wertykalny i bioklimatyczne szklarnie',
    unescoStatus: 'Ikona zrównoważonej architektury „Miasta w Ogrodzie”',
    badgeIcon: '🌺',
    primaryColor: '#A855F7',
    accentColor: '#22D3EE',
    focusZoom: 15.8,
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Dedykowana makieta botaniczna 3D: gaj 12 świetlnych Superdrzew, podniebna kładka OCBC Skyway i 2 szklane biokopuły Flower Dome & Cloud Forest.',
    fallbackSummary:
      'Gardens by the Bay – futurystyczny park botaniczny o powierzchni 101 ha w sercu Singapuru, znany z 50-metrowych wertykalnych ogrodów Supertree Grove oraz największej bezkolumnowej szklarni świata Flower Dome.',
    architectureOrEcologyDetails:
      '18 żelbetowo-stalowych „Superdrzew” porośniętych 162 900 roślinami tropikalnymi (orchidee, bromelie, paprocie) zbiera deszczówkę, wytwarza energię słoneczną i wentyluje pobliskie szklane kopuły Flower Dome oraz Cloud Forest z 35-metrowym wodospadem.',
    wildlifeOrCollections:
      'Ponad 1,5 miliona roślin ze wszystkich kontynentów (poza Antarktydą), w tym tysiącletnie drzewa oliwne, baobaby, górski las mglisty i storczyki tropikalne.',
    historicalFacts: [
      'Podniebny chodnik OCBC Skyway o długości 128 metrów wisi na wysokości 22 metrów pomiędzy koronami najwyższych Superdrzew.',
      'Każdego wieczoru w gaju Supertree Grove odbywa się spektakl świetlno-muzyczny Garden Rhapsody.',
      'Szklarnia Flower Dome trafiła do Księgi Rekordów Guinnessa jako największa szklarnia na świecie (1,28 ha pod pojedynczą powłoką bez słupów wewnętrznych).',
    ],
  },

  // ======================== VI. UNIKALNE FORMACJE I WYSPY (Dubaj — Palm Jumeirah) ========================
  {
    id: 'palm-jumeirah',
    name: 'Dubaj — Wyspa Palmowa (Palm Jumeirah)',
    category: 'Formacja / Wyspa',
    city: 'Dubaj',
    country: 'Zjednoczone Emiraty Arabskie',
    flag: '🇦🇪',
    wikipediaTitle: 'Palm_Jumeirah',
    wikidataQid: 'Q207980',
    lng: 55.1375,
    lat: 25.1124,
    realHeightMeters: 'Średnica 5 km · 16 liści i falochron 11 km',
    yearBuilt: '2001–2007 (Nakheel Properties)',
    architecturalStyle: 'Sztuczny archipelag inżynieryjny w kształcie palmy daktylowej',
    unescoStatus: 'Ikona inżynierii morskiej Zatoki Perskiej',
    badgeIcon: '🌴',
    primaryColor: '#22D3EE',
    accentColor: '#FFB829',
    focusZoom: 14.3,
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Dedykowana makieta przestrzenna 3D: pień z linią Monorail, 16 symetrycznych liści palmowych z willami, turkusowa laguna, 11-km falochron półksiężycowy i brama Atlantis.',
    fallbackSummary:
      'Palm Jumeirah – najsłynniejsza ze sztucznych wysp palmowych w Dubaju nad Zatoką Perską, zaprojektowana w rozpoznawalnym z kosmosu układzie pnia (Trunk), 16 symetrycznych liści (Fronds) oraz otaczającego ją 11-kilometrowego falochronu w kształcie półksiężyca.',
    architectureOrEcologyDetails:
      'Zbudowana bez użycia betonu zbrojeniowego w fundamencie — usypana z 94 milionów m³ piasku wydobytego z dna Zatoki Perskiej (metodą rainbowing) oraz 7 milionów ton głazów skalnych tworzących zewnętrzny falochron z otworami cyrkulacyjnymi dla stałej wymiany wód morskich.',
    wildlifeOrCollections:
      '56 km nowej linii brzegowej z piaszczystymi plażami, sztuczne rafy wzdłuż kamiennego falochronu (siedlisko ryb rafowych i żółwi morskich), linia kolejki jednoszynowej Palm Monorail i resort Atlantis The Palm na koronie półksiężyca.',
    historicalFacts: [
      'Wyspa zwiększyła długość linii brzegowej Dubaju o ponad 78 kilometrów i jest wyraźnie widoczna z Międzynarodowej Stacji Kosmicznej (ISS).',
      'Kształt liści i pnia wyznaczano z dokładnością do centymetrów dzięki technologii satelitarnej DGPS sterującej pogłębiarkami morskimi.',
      'Półksiężycowy falochron łączy się z końcem pnia podwodnym sześciopasmowym tunelem drogowym oraz estakadą kolejki Palm Monorail.',
    ],
  },

  // ======================== VII. NOWE ZABYTKI ŚWIATA I KULTURA AZJI (LOKALNE .GLB) ========================
  {
    id: 'parthenon-athens',
    name: 'Partenon (Akropol Ateński)',
    category: 'Cud Świata',
    city: 'Ateny',
    country: 'Grecja',
    flag: '🇬🇷',
    wikipediaTitle: 'Partenon',
    wikidataQid: 'Q10288',
    lng: 23.7267,
    lat: 37.9715,
    realHeightMeters: '13,7 m (69,5 × 30,9 m)',
    yearBuilt: '447–432 p.n.e.',
    architecturalStyle: 'Porządek dorycki / Klasyczna architektura grecka',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1987)',
    badgeIcon: '🏛️',
    primaryColor: '#F5F0E6',
    accentColor: '#FFB829',
    glbUrl: '/models/landmarks/Greek Temple by Alexandre Thomas (Ashtom) - cdMQnl19MB9 (1).glb',
    glbTargetHeightMeters: 15,
    glbHeadingDeg: 104,
    focusZoom: 16.6,
    fallbackElevationMeters: 150,
    modelStatus: 'glb-verified',
    modelAttribution: 'Lokalny model 3D · Greek Temple (Alexandre Thomas / Poly)',
    fallbackSummary:
      'Partenon – starożytna dorycka świątynia poświęcona bogini Atenie Partenos, wzniesiona na szczycie ateńskiego Akropolu z marmuru pentelickiego według projektu Iktinosa i Kallikratesa pod kierunkiem Fidiasza.',
    architectureOrEcologyDetails:
      'Zastosowano wyrafinowane korekty optyczne (entaza kolumn, lekkie wygięcie stylobatu ku górze i nachylenie kolumn do wewnątrz), dzięki którym budowla wydaje się ludzkiemu oku idealnie prosta.',
    wildlifeOrCollections:
      'Dawniej świątynię zdobił monumentalny fryz panatenajski, 92 metopy oraz 12-metrowy chryzelefantynowy posąg Ateny Partenos ze złota i kości słoniowej.',
    historicalFacts: [
      'Świątynia liczy 8 kolumn doryckich od frontu i 17 wzdłuż boków (oktostyl peripteros).',
      'Przez ponad 2 400 lat Partenon służył kolejno jako świątynia grecka, skarbiec, kościół bizantyjski i meczet.',
      'Wznosi się na wapiennej skale Akropolu na wysokości ok. 150 m n.p.m. nad centrum Aten.',
    ],
  },
  {
    id: 'notre-dame-paris',
    name: 'Katedra Notre-Dame w Paryżu',
    category: 'Architektura',
    city: 'Paryż',
    country: 'Francja',
    flag: '🇫🇷',
    wikipediaTitle: 'Katedra_Notre-Dame_w_Paryżu',
    wikidataQid: 'Q2981',
    lng: 2.3499,
    lat: 48.8530,
    realHeightMeters: '69 m (wieże) · 96 m (iglica)',
    yearBuilt: '1163–1345 (odbudowa 2019–2024)',
    architecturalStyle: 'Gotyk francuski (wczesny i dojrzały)',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1991)',
    badgeIcon: '⛪',
    primaryColor: '#E7E0D2',
    accentColor: '#FFB829',
    glbUrl: '/models/landmarks/Notre+Dame+de+Paris.glb',
    glbTargetHeightMeters: 72,
    glbHeadingDeg: 115,
    focusZoom: 16.4,
    modelStatus: 'glb-verified',
    modelAttribution: 'Lokalny model 3D · Notre-Dame de Paris (.glb)',
    fallbackSummary:
      'Katedra Notre-Dame w Paryżu – arcydzieło średniowiecznej architektury gotyckiej na wyspie Île de la Cité nad Sekwaną, słynące z trzech rozet witrażowych, przypór łękowych i dwuwieżowej fasady zachodniej.',
    architectureOrEcologyDetails:
      'Zastosowanie zewnętrznych łuków oporowych pozwoliło odciążyć mury nawy głównej (wysokość sklepienia 33 m) i wypełnić ściany wielkimi witrażami o średnicy ponad 13 metrów.',
    wildlifeOrCollections:
      'W katedrze znajdują się słynne wielkie organy Cavaillé-Coll (8 000 piszczałek), skarbce relikwii oraz zrekonstruowana dębowa więźba dachowa zwana „Lasem” (La Forêt).',
    historicalFacts: [
      'Budowa katedry trwała blisko 182 lata — rozpoczęto ją w 1163 roku za biskupa Maurice’a de Sully.',
      'Przed fasadą zachodnią wmurowany jest punkt zero dróg Francji (Point Zéro des routes de France).',
      'Po pożarze w kwietniu 2019 roku katedrę wiernie odrestaurowano i uroczyście otwarto w grudniu 2024 roku.',
    ],
  },
  {
    id: 'tower-of-babel',
    name: 'Wieża Babel (Ziggurat Etemenanki)',
    category: 'Cud Świata',
    city: 'Babilon',
    country: 'Irak',
    flag: '🇮🇶',
    wikipediaTitle: 'Wieża_Babel',
    wikidataQid: 'Q41213',
    lng: 44.4209,
    lat: 32.5363,
    realHeightMeters: '91 m (7 tarasów · podstawa 91 × 91 m)',
    yearBuilt: 'VI w. p.n.e. (Nabuchodonozor II)',
    architecturalStyle: 'Architektura mezopotamska / Ziggurat schodkowy',
    unescoStatus: 'Babilon — Lista Światowego Dziedzictwa UNESCO (2019)',
    badgeIcon: '🏺',
    primaryColor: '#D4A373',
    accentColor: '#F59E0B',
    glbUrl: '/models/landmarks/Tower of babel by Thomas de Rivaz - 0MmIbleQag8.glb',
    glbTargetHeightMeters: 85,
    glbHeadingDeg: 0,
    focusZoom: 15.8,
    modelStatus: 'glb-verified',
    modelAttribution: 'Lokalny model 3D · Tower of Babel (Thomas de Rivaz / Poly)',
    fallbackSummary:
      'Wieża Babel – legendarna budowla starożytnego Babilonu nad Eufratem, utożsamiana przez archeologów z wielkim siedmiokondygnacyjnym zigguratem Etemenanki („Dom Fundamentu Nieba i Ziemi”) poświęconym bogu Mardukowi.',
    architectureOrEcologyDetails:
      'Rdzeń z cegły suszonej otoczony był grubym płaszczem z wypalanej cegły łączonej asfaltem (bitumem), a najwyższą świątynię zdobiły szkliwione na niebiesko cegły lapis lazuli.',
    wildlifeOrCollections:
      'Ruiny fundamentów Etemenanki leżą w sercu starożytnego Babilonu w pobliżu Bramy Isztar i Drogi Procesyjnej.',
    historicalFacts: [
      'Tabliczka z Esagili (229 p.n.e.) podaje wymiary podstawy zigguratu jako 91 × 91 m oraz wysokość równą ok. 91 m.',
      'Aleksander Wielki nakazał rozbiórkę ruin zigguratu, planując jego odbudowę — projekt przerwała jego przedwczesna śmierć w Babilonie w 323 r. p.n.e.',
      'Historia Wieży Babel stała się jednym z najsłynniejszych motywów architektury i malarstwa (m.in. Pietera Bruegla Starszego).',
    ],
  },
  {
    id: 'fushimi-inari-kyoto',
    name: 'Fushimi Inari-taisha (Bramy Torii)',
    category: 'Architektura',
    city: 'Kioto',
    country: 'Japonia',
    flag: '🇯🇵',
    wikipediaTitle: 'Fushimi_Inari-taisha',
    wikidataQid: 'Q714732',
    lng: 135.7727,
    lat: 34.9671,
    realHeightMeters: '12 m (szlak 4 km · ok. 10 000 bram Torii)',
    yearBuilt: '711 n.e.',
    architecturalStyle: 'Tradycyjna architektura shintō (Senbon Torii)',
    unescoStatus: 'Główny chram bóstwa Inari w Japonii',
    badgeIcon: '⛩️',
    primaryColor: '#DC2626',
    accentColor: '#F97316',
    glbUrl: '/models/culture/Japanese Torii by Jacques Fourie - cXyQGUwmlA5.glb',
    glbTargetHeightMeters: 14,
    glbHeadingDeg: 90,
    focusZoom: 16.4,
    modelStatus: 'glb-verified',
    modelAttribution: 'Lokalny model 3D · Japanese Torii (Jacques Fourie / Poly)',
    fallbackSummary:
      'Fushimi Inari-taisha – najsłynniejszy chram shintō w Kioto, znany z malowniczych tuneli tysięcy cynobrowych bram torii (Senbon Torii) wijących się przez zalesione zbocza świętej góry Inari.',
    architectureOrEcologyDetails:
      'Bramy torii wyznaczają symboliczne przejście ze świata świeckiego do sacrum. Przy zbliżeniu na mapie generowany jest szpaler bram torii (InstancedMesh) w otoczeniu klonów i bambusa.',
    wildlifeOrCollections:
      'Chram strzeżony jest przez kamienne posągi lisów kitsune — boskich posłańców Inari, trzymających w pysku klucz do spichlerza ryżu lub klejnot.',
    historicalFacts: [
      'Każda z około 10 000 bram torii została ufundowana przez japońskie rodziny lub przedsiębiorstwa jako dar dziękczynny.',
      'Intensywny kolor cynobrowy (shuiro) tradycyjnie symbolizuje ochronę przed złymi mocami i siłę życia.',
      'Pełna pętla szlaku przez górę Inari (233 m n.p.m.) ma długość ok. 4 km.',
    ],
  },
  {
    id: 'kiyomizu-pagoda-kyoto',
    name: 'Pagoda Yasaka (Hōkan-ji) w Kioto',
    category: 'Architektura',
    city: 'Kioto',
    country: 'Japonia',
    flag: '🇯🇵',
    wikipediaTitle: 'Kioto',
    wikidataQid: 'Q11555110',
    lng: 135.7793,
    lat: 34.9985,
    realHeightMeters: '46 m (5 kondygnacji)',
    yearBuilt: '592 n.e. (odbudowa 1440)',
    architecturalStyle: 'Tradycyjna japońska pagoda drewniana (Gojū-no-tō)',
    unescoStatus: 'Historyczna dzielnica Higashiyama · Kioto',
    badgeIcon: '🏯',
    primaryColor: '#B91C1C',
    accentColor: '#F59E0B',
    glbUrl: '/models/culture/Pagoda by Poly by Google - 1zS7ucaAd4J.glb',
    glbTargetHeightMeters: 46,
    glbHeadingDeg: 0,
    focusZoom: 16.5,
    modelStatus: 'glb-verified',
    modelAttribution: 'Lokalny model 3D · Pagoda (Poly by Google)',
    fallbackSummary:
      'Pagoda Yasaka (świątynia Hōkan-ji) – pięciokondygnacyjna drewniana pagoda dominująca nad tradycyjnymi uliczkami dzielnicy Higashiyama w Kioto, będąca jednym z najbardziej rozpoznawalnych symboli dawnej stolicy Japonii.',
    architectureOrEcologyDetails:
      'Wielopiętrowa konstrukcja ciesielska oparta na centralnym elastycznym słupie shinbashira tłumi drgania sejsmiczne, dzięki czemu japońskie pagody przetrwały setki silnych trzęsień ziemi.',
    wildlifeOrCollections:
      'Otoczona tradycyjną zabudową machiya, ogrodami klonowymi i szlakiem prowadzącym wprost do słynnej świątyni Kiyomizu-dera.',
    historicalFacts: [
      'Obecna drewniana struktura o wysokości 46 m pochodzi z 1440 roku (okres Muromachi).',
      'Jest jedną z nielicznych pagód w Japonii, do których dolnych pięter zwiedzający mogą wejść i obejrzeć konstrukcję centralnego filaru.',
      'W Kioto znajduje się 17 obiektów wpisanych wspólnie na listę światowego dziedzictwa UNESCO.',
    ],
  },
  {
    id: 'sensoji-pagoda-tokyo',
    name: 'Świątynia Sensō-ji (Pagoda w Asakusie)',
    category: 'Architektura',
    city: 'Tokio',
    country: 'Japonia',
    flag: '🇯🇵',
    wikipediaTitle: 'Sensō-ji',
    wikidataQid: 'Q215763',
    lng: 139.7967,
    lat: 35.7148,
    realHeightMeters: '53,3 m (5 kondygnacji)',
    yearBuilt: '645 n.e. (pagoda odbudowana 1973)',
    architecturalStyle: 'Buddyjska architektura okresu Edo (Gojū-no-tō)',
    unescoStatus: 'Najstarsza świątynia buddyjska Tokio (Asakusa)',
    badgeIcon: '🏯',
    primaryColor: '#DC2626',
    accentColor: '#FACC15',
    glbUrl: '/models/culture/Pagoda by Poly by Google - d1M5ncMBUDi.glb',
    glbTargetHeightMeters: 53,
    glbHeadingDeg: 0,
    focusZoom: 16.4,
    modelStatus: 'glb-verified',
    modelAttribution: 'Lokalny model 3D · Pagoda (Poly by Google)',
    fallbackSummary:
      'Sensō-ji – najstarsza i najliczniej odwiedzana świątynia buddyjska w Tokio (dzielnica Asakusa), której monumentalna pięciokondygnacyjna pagoda o wysokości 53 m góruje nad aleją handlową Nakamise i bramą Kaminarimon.',
    architectureOrEcologyDetails:
      'Pięć kondygnacji pagody symbolizuje pięć żywiołów buddyjskiej kosmologii: ziemię, wodę, ogień, wiatr i niebo (pustkę).',
    wildlifeOrCollections:
      'Na najwyższym piętrze pagody przechowywane są relikwie Buddy podarowane świątyni przez Sri Lankę.',
    historicalFacts: [
      'Świątynię odwiedza ponad 30 milionów pielgrzymów i turystów rocznie.',
      'Brama Kaminarimon zdobiona jest gigantycznym czerwonym lampionem chōchin o wadze 700 kg.',
      'Pięciokondygnacyjna pagoda Sensō-ji jest drugą najwyższą pagodą w Japonii.',
    ],
  },
  {
    id: 'arashiyama-bamboo',
    name: 'Las Bambusowy Arashiyama (Kioto)',
    category: 'Ogród Świata',
    city: 'Kioto',
    country: 'Japonia',
    flag: '🇯🇵',
    wikipediaTitle: 'Arashiyama',
    wikidataQid: 'Q626252',
    lng: 135.6713,
    lat: 35.0170,
    realHeightMeters: 'Tyczki bambusa Mōsō do 20 m wysokości',
    yearBuilt: 'Historyczny gaj cesarski (okres Heian)',
    architecturalStyle: 'Naturalny gaj bambusowy z bramą Torii i alejką kontemplacyjną',
    unescoStatus: '100 Krajobrazów Dźwiękowych Japonii (Ministerstwo Środowiska)',
    badgeIcon: '🎋',
    primaryColor: '#16A34A',
    accentColor: '#86EFAC',
    focusZoom: 15.6,
    modelStatus: 'procedural-biome',
    fallbackReason:
      'Gaj bambusowy 3D z lokalnego modelu Bamboo (.glb, InstancedMesh), bramą Torii (.glb) oraz klonami japońskimi ładowany przy zbliżeniu zoom >= 14.',
    fallbackSummary:
      'Las Bambusowy Arashiyama (Sagano) – słynny zagajnik strzelistych bambusów Mōsō w zachodniej części Kioto, ceniony za niezwykłe światło przesączające się przez zielone tyczki oraz kojący szelest wiatru.',
    architectureOrEcologyDetails:
      'Przy zbliżeniu na mapie renderowany jest gęsty gaj bambusowy przez InstancedMesh z lokalnego modelu Bamboo (.glb) wzdłuż krętej alejki spacerowej obok świątyni Tenryū-ji.',
    wildlifeOrCollections:
      'Bambus Mōsō (Phyllostachys edulis) potrafi przyrastać nawet o kilkadziesiąt centymetrów na dobę wiosną, tworząc zwartą zieloną katedrę.',
    historicalFacts: [
      'Szelest tyczek bambusowych w Arashiyamie został wpisany na oficjalną listę „100 Krajobrazów Dźwiękowych Japonii”.',
      'W pobliżu gaju znajduje się zabytkowy most Togetsukyō nad rzeką Katsura oraz świątynia zen Tenryū-ji (UNESCO).',
      'Bambus z Sagano od wieków wykorzystywany jest przez rzemieślników z Kioto do wyrobu koszy, parawanów i przyborów do ceremonii herbaty.',
    ],
  },
];
