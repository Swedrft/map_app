import { LandmarkData } from './landmarksData';

export type NatureFeatureKind = 'peak' | 'mountain-range' | 'lake' | 'aquatic-park';

export interface NatureGeographyItem extends Omit<LandmarkData, 'id'> {
  id: string;
  natureKind: NatureFeatureKind;
  elevationMetersNum: number;
  prominenceMeters?: string;
  mountainRangeName?: string;
  waterDepthMeters?: string;
  waterSurfaceArea?: string;
  hasWaterEcosystem?: boolean;
  ridgeCoordinates?: [number, number][];
  lakeRadiusMeters?: number;
}

/**
 * 1. SZCZYTY I PASMA GÓRSKIE (Peaks & Mountain Ranges)
 * Zintegrowane z polską Wikipedią (REST API v1) oraz makietami 3D ostrych grani ze śniegiem na wierzchołku.
 */
export const MOUNTAIN_PEAKS_DATA: NatureGeographyItem[] = [
  {
    id: 'peak-rysy' as any,
    natureKind: 'peak',
    name: 'Rysy (Tatry Wysokie)',
    category: 'Park Narodowy / Natura',
    city: 'Tatry Wysokie (Bukowina Tatrzańska)',
    country: 'Polska / Słowacja',
    flag: '🇵🇱',
    wikipediaTitle: 'Rysy',
    lng: 20.0881,
    lat: 49.1795,
    elevationMetersNum: 2499,
    realHeightMeters: '2 499 m n.p.m. (wierzchołek PL) / 2 501 m (SK)',
    prominenceMeters: '163 m (MDW nad Przełęczą pod Rysami)',
    mountainRangeName: 'Tatry Wysokie · Łańcuch Karpat Zachodnich',
    yearBuilt: 'Orogeneza alpejska (miocen)',
    architecturalStyle: 'Granitowa grań polodowcowa (3 wierzchołki)',
    unescoStatus: 'Rezerwat Biosfery UNESCO Tatry (1992)',
    badgeIcon: 'Mountain',
    primaryColor: '#475569',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Rysy – góra położona w Tatrach Wysokich, na granicy polsko-słowackiej. Posiada trzy wierzchołki, z których północno-zachodni (2499 m n.p.m.) jest najwyżej położonym punktem Polski.',
    architectureOrEcologyDetails:
      'Masyw zbudowany jest z odpornych granitów i granodiorytów trzonu krystalicznego Tatr Wysokich. W kotłach polodowcowych u północnych podnóży Rysów leżą dwa słynne jeziora tatrzańskie: Czarny Staw pod Rysami (1583 m n.p.m.) oraz Morskie Oko (1395 m n.p.m.).',
    wildlifeOrCollections:
      'Kozica tatrzańska (Rupicapra rupicapra tatrica), świstak tatrzański (Marmota marmota latirostris), orzeł przedni, pomurnik oraz ponad 500 gatunków roślin naczyniowych piętra alpejskiego i turniowego.',
    historicalFacts: [
      'Pierwszego odnotowanego wejścia dokonali Eduard Blásy i przewodnik Ján Ruman Driečny Starszy 30 lipca 1840 roku, a zimowego Theodor Wundt i Jakob Horvay 10 kwietnia 1884 roku.',
      'Ze szczytu Rysów przy dobrej widoczności można dostrzec ponad 100 szczytów tatrzańskich oraz oddalony o 90 km Kraków.',
      'W 1899 roku szczytem wędrowała Maria Skłodowska-Curie wraz z mężem Pierre’em Curie.',
    ],
  },
  {
    id: 'peak-giewont' as any,
    natureKind: 'peak',
    name: 'Giewont (Śpiący Rycerz)',
    category: 'Park Narodowy / Natura',
    city: 'Zakopane (Tatry Zachodnie)',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Giewont',
    lng: 19.9340,
    lat: 49.2509,
    elevationMetersNum: 1894,
    realHeightMeters: '1 894 m n.p.m. (Wielki Giewont)',
    prominenceMeters: '170 m (MDW nad Przełęczą Kondracką)',
    mountainRangeName: 'Tatry Zachodnie · Karpaty',
    yearBuilt: 'Wapienie i dolomity mezozoiczne',
    architecturalStyle: 'Masyw wapienno-dolomitowy z 600-metrową ścianą północną',
    unescoStatus: 'Tatrzański Park Narodowy · Natura 2000',
    badgeIcon: 'Mountain',
    primaryColor: '#64748b',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Giewont – masyw górski w Tatrach Zachodnich o wysokości 1894 m n.p.m., górujący bezpośrednio nad Zakopanem. Jego sylwetka przypomina leżącego rycerza, a na Wielkim Giewoncie od 1901 roku stoi 15-metrowy żelazny krzyż.',
    architectureOrEcologyDetails:
      'Masyw składa się z Małego Giewontu (1728 m), Wielkiego Giewontu (1894 m) oraz Długiego Giewontu (1867 m), zbudowanych ze sfałdowanych wapieni jurajskich płaszczowiny wierchowej.',
    wildlifeOrCollections:
      'Szarotka alpejska (Leontopodium alpinum), goryczka krótkołodygowa, dębik ośmiopłatkowy, kozica tatrzańska i niedźwiedź brunatny w reglach pod Giewontem.',
    historicalFacts: [
      'Stalowy krzyż na szczycie Wielkiego Giewontu (wysokość 15 m, w tym 2,5 m w skale, waga 1819 kg) został wniesiony przez parafian zakopiańskich w lipcu 1901 roku.',
    ],
  },
  {
    id: 'peak-sniezka' as any,
    natureKind: 'peak',
    name: 'Śnieżka (Karkonosze)',
    category: 'Park Narodowy / Natura',
    city: 'Karpacz (Sudety Zachodnie)',
    country: 'Polska / Czechy',
    flag: '🇵🇱',
    wikipediaTitle: 'Śnieżka',
    lng: 15.7398,
    lat: 50.7360,
    elevationMetersNum: 1603,
    realHeightMeters: '1 603 m n.p.m.',
    prominenceMeters: '1 203 m (najwybitniejszy szczyt Polski i Czech!)',
    mountainRangeName: 'Karkonosze · Sudety Zachodnie',
    yearBuilt: 'Orogeneza waryscyjska (hornfelzy kontaktowe)',
    architecturalStyle: 'Stożek twardzielcowy z gołoborzem hornfelsowym',
    unescoStatus: 'Rezerwat Biosfery UNESCO Karkonosze',
    badgeIcon: 'Mountain',
    primaryColor: '#475569',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Śnieżka (1603 m n.p.m.) – najwyższy szczyt Karkonoszy, Sudetów oraz Czech i województwa dolnośląskiego. Charakteryzuje się wyjątkową wybitnością (MDW 1203 m) oraz surowym mikroklimatem subpolarnym.',
    architectureOrEcologyDetails:
      'Wierzchołek budują niezwykle twarde hornfelsy (skały przeobrażone termicznie), które oparły się wietrzeniu znacznie lepiej niż otaczające granity karkonoskie. Na szczycie znajduje się Wysokogórskie Obserwatorium Meteorologiczne IMGW w kształcie dysków oraz barokowa kaplica św. Wawrzyńca z 1681 roku.',
    wildlifeOrCollections:
      'Roślinność alpejska i subarktyczna, kosodrzewina, malina moroszka (relikt glacjalny), cietrzew i płochacz halny.',
    historicalFacts: [
      'Śnieżka jest jednym z najbardziej wietrznych miejsc w Europie — porywy huraganowego wiatru fenowego przekraczają tu 250 km/h.',
    ],
  },
  {
    id: 'peak-mont-blanc' as any,
    natureKind: 'peak',
    name: 'Mont Blanc (Dach Europy)',
    category: 'Park Narodowy / Natura',
    city: 'Chamonix-Mont-Blanc / Courmayeur',
    country: 'Francja / Włochy',
    flag: '🇫🇷',
    wikipediaTitle: 'Mont_Blanc',
    lng: 6.8652,
    lat: 45.8326,
    elevationMetersNum: 4808,
    realHeightMeters: '4 805,59 m – 4 808,72 m n.p.m.',
    prominenceMeters: '4 695 m (11. najwybitniejszy szczyt Ziemi)',
    mountainRangeName: 'Masyw Mont Blanc · Alpy Zachodnie',
    yearBuilt: 'Orogeneza alpejska (granit protoginowy)',
    architecturalStyle: 'Kopuła lodowcowo-firnowa nad granitowymi iglicami (Aiguilles)',
    unescoStatus: 'Kandydat Światowego Dziedzictwa UNESCO Espace Mont-Blanc',
    badgeIcon: 'Mountain',
    primaryColor: '#334155',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Mont Blanc (Biała Góra, wł. Monte Bianco) – najwyższy szczyt Alp i Europy (poza Kaukazem), nazywany Dachem Europy. Jego wierzchołek pokrywa wieczna czapa firnowo-lodowa o grubości ok. 14–23 metrów.',
    architectureOrEcologyDetails:
      'Z masywu spływają potężne lodowce dolinne, w tym Mer de Glace (dł. 7 km) oraz Glacier des Bossons. Pod masywem przebiega 11,6-kilometrowy drogowy Tunel Mont Blanc łączący Chamonix z Doliną Aosty.',
    wildlifeOrCollections:
      'Koziorożec alpejski (Capra ibex), kozica alpejska, świstak alpejski, orłosęp brodaty (Gypaetus barbatus) oraz pardwa górska.',
    historicalFacts: [
      'Pierwszego wejścia na Mont Blanc dokonali 8 sierpnia 1786 roku Jacques Balmat i doktor Michel-Gabriel Paccard — wydarzenie to uznaje się za narodziny współczesnego alpinizmu.',
      'Pierwszym Polakiem na wierzchołku Mont Blanc był poeta Antoni Malczewski (4 sierpnia 1818 roku).',
    ],
  },
  {
    id: 'peak-matterhorn' as any,
    natureKind: 'peak',
    name: 'Matterhorn (Cervino)',
    category: 'Park Narodowy / Natura',
    city: 'Zermatt / Breuil-Cervinia',
    country: 'Szwajcaria / Włochy',
    flag: '🇨🇭',
    wikipediaTitle: 'Matterhorn',
    lng: 7.6586,
    lat: 45.9766,
    elevationMetersNum: 4478,
    realHeightMeters: '4 478 m n.p.m.',
    prominenceMeters: '1 042 m (nad przełęczą Col Durand)',
    mountainRangeName: 'Alpy Pennińskie (Walijskie)',
    yearBuilt: 'Orogeneza alpejska (nasunięcie płyty afrykańskiej)',
    architecturalStyle: 'Czterograniasta piramida skalna (horn polodowcowy)',
    unescoStatus: 'Szwajcarski Federalny Inwentarz Krajobrazów Naturalnych',
    badgeIcon: 'Mountain',
    primaryColor: '#475569',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Matterhorn (wł. Monte Cervino, fr. Mont Cervin) – jeden z najsłynniejszych szczytów świata o kształcie niemal symetrycznej, czterobocznej piramidy skalnej wznoszącej się na wysokość 4478 m n.p.m. w Alpach Pennińskich.',
    architectureOrEcologyDetails:
      'Cztery strome ściany (północna, wschodnia, południowa i zachodnia) odpowiadają czterem stronom świata, a rozdzielają je słynne granie: Hörnli, Furggen, Leone i Zmutt.',
    wildlifeOrCollections:
      'Koziorożec alpejski, świstak, jaskier lodnikowy (Ranunculus glacialis — rosnący powyżej 4000 m n.p.m.).',
    historicalFacts: [
      'Zdobyty po raz pierwszy 14 lipca 1865 roku przez zespół Edwarda Whympera granią Hörnli.',
    ],
  },
  {
    id: 'peak-everest' as any,
    natureKind: 'peak',
    name: 'Mount Everest (Czomolungma)',
    category: 'Park Narodowy / Natura',
    city: 'Park Narodowy Sagarmatha / Tybet',
    country: 'Nepal / Chiny',
    flag: '🇳🇵',
    wikipediaTitle: 'Mount_Everest',
    lng: 86.9250,
    lat: 27.9881,
    elevationMetersNum: 8849,
    realHeightMeters: '8 848,86 m n.p.m. (najwyższy szczyt Ziemi)',
    prominenceMeters: '8 848,86 m (1. wybitność na Ziemi)',
    mountainRangeName: 'Mahalangur Himal · Himalaje Wysokie',
    yearBuilt: 'Kolizja płyty indyjskiej z eurazjatycką (50 mln lat)',
    architecturalStyle: 'Trójgraniasta piramida wapienno-gnejsowa w strefie prądu strumieniowego',
    unescoStatus: 'Park Narodowy Sagarmatha UNESCO (1979)',
    badgeIcon: 'Mountain',
    primaryColor: '#334155',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Mount Everest (tyb. Czomolungma, nep. Sagarmatha) – najwyższy szczyt Ziemi (8848,86 m n.p.m.), położony w Himalajach Wysokich na granicy Nepalu i Tybetu. Zbudowany ze skał osadowych dawnego Oceanu Tetydy wyniesionych ponad 8 km w górę.',
    architectureOrEcologyDetails:
      'Najwyższą partię szczytu (powyżej 8600 m n.p.m.) tworzą ordowickie wapienie morskie zawierające skamieniałości liliowców i trylobitów, leżące ponad "Żółtym Pasem" marmurów i łupków metamorficznych.',
    wildlifeOrCollections:
      'Irbis śnieżny (Panthera uncia), pandka ruda, piżmowiec górski, tahr himalajski oraz pająk skakun Euophrys omnisuperstes żyjący na wysokości do 6700 m n.p.m.',
    historicalFacts: [
      'Pierwszego wejścia dokonali 29 maja 1953 roku Edmund Hillary i Tenzing Norgay.',
      'Pierwszego w historii wejścia zimowego na Mount Everest dokonali Polacy: Krzysztof Wielicki i Leszek Cichy 17 lutego 1980 roku pod kierownictwem Andrzeja Zawady, a 16 października 1978 roku szczyt jako pierwsza Europejka zdobyła Wanda Rutkiewicz.',
    ],
  },
  {
    id: 'peak-denali' as any,
    natureKind: 'peak',
    name: 'Denali (Mount McKinley)',
    category: 'Park Narodowy / Natura',
    city: 'Denali National Park (Alaska)',
    country: 'USA',
    flag: '🇺🇸',
    wikipediaTitle: 'Denali',
    lng: -151.0074,
    lat: 63.0695,
    elevationMetersNum: 6190,
    realHeightMeters: '6 190 m n.p.m.',
    prominenceMeters: '6 144 m (3. najwybitniejszy szczyt Ziemi)',
    mountainRangeName: 'Góry Alaska (Alaska Range)',
    yearBuilt: 'Pluton granitowy wypiętrzony tektonicznie',
    architecturalStyle: 'Potężny masyw subarktyczny o wysokości względnej 5 500 m nad tundrą',
    unescoStatus: 'Rezerwat Biosfery UNESCO Denali',
    badgeIcon: 'Mountain',
    primaryColor: '#334155',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Denali (dawniej Mount McKinley, 6190 m n.p.m.) – najwyższy szczyt Ameryki Północnej, położony w Górach Alaska. Pod względem wysokości względnej od podnóża do wierzchołka (~5500 m) przewyższa nawet Mount Everest.',
    architectureOrEcologyDetails:
      'Ze względu na położenie na 63° szerokości północnej ciśnienie atmosferyczne na szczycie Denali odpowiada wysokości prawie 6900 m w Himalajach, a temperatury spadają poniżej -60°C.',
    wildlifeOrCollections:
      'Niedźwiedź grizzly, łoś alaskański, karibu (renifer tundrowy), owca jukońska (Ovis dalli) oraz wilk szary.',
    historicalFacts: [
      'Pierwszego wejścia na główny wierzchołek południowy dokonali Hudson Stuck, Harry Karstens, Walter Harper i Robert Tatum 7 czerwca 1913 roku.',
    ],
  },
  {
    id: 'peak-fuji' as any,
    natureKind: 'peak',
    name: 'Góra Fudżi (Fujisan)',
    category: 'Park Narodowy / Natura',
    city: 'Prefektury Shizuoka / Yamanashi (Honsiu)',
    country: 'Japonia',
    flag: '🇯🇵',
    wikipediaTitle: 'Fudżi',
    lng: 138.7274,
    lat: 35.3606,
    elevationMetersNum: 3776,
    realHeightMeters: '3 776 m n.p.m.',
    prominenceMeters: '3 776 m (najwyższy szczyt Japonii)',
    mountainRangeName: 'Park Narodowy Fudżi-Hakone-Izu',
    yearBuilt: 'Aktywny stratowulkan (ostatnia erupcja: 1707 r.)',
    architecturalStyle: 'Symetryczny stożek stratowulkaniczny z ośnieżonym kraterem',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (2013)',
    badgeIcon: 'Mountain',
    primaryColor: '#334155',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Fudżi (jap. Fujisan, 3776 m n.p.m.) – czynny stratowulkan i zarazem najwyższy szczyt Japonii, położony na wyspie Honsiu na południowy zachód od Tokio. Święta góra kultury japońskiej otoczona Pięcioma Jeziorami Fudżi (Fuji Five Lakes).',
    architectureOrEcologyDetails:
      'Stożek wulkaniczny wznosi się bezpośrednio od poziomu Pacyfiku do 3776 m n.p.m., a na jego północnym przedpolu leży pięć jezior zaporowych powstałych w wyniku dawnych wypływów lawy: Kawaguchi, Yamanaka, Saiko,精進 (Shōji) i Motosu.',
    wildlifeOrCollections:
      'Serau japoński (Capricornis crispus), makak japoński, niedźwiedź himalajski oraz lasy cedrowe i modrzewiowe.',
    historicalFacts: [
      'Uwieczniona w słynnym cyklu 36 drzeworytów "Trzydzieści sześć widoków na górę Fudżi" autorstwa Katsushiki Hokusaia (1830–1832).',
    ],
  },
  {
    id: 'range-tatras-carpathians' as any,
    natureKind: 'mountain-range',
    name: 'Pasmo Tatr i Łuk Karpat',
    category: 'Park Narodowy / Natura',
    city: 'Zakopane / Poprad / Braszów',
    country: 'Polska / Słowacja / Rumunia',
    flag: '🇵🇱',
    wikipediaTitle: 'Tatry',
    lng: 20.0200,
    lat: 49.2000,
    elevationMetersNum: 2655,
    realHeightMeters: 'Gerlach 2 655 m n.p.m. / Rysy 2 499 m n.p.m.',
    prominenceMeters: '2 355 m (najwyższe pasmo w łańcuchu Karpat)',
    mountainRangeName: 'Centralne Karpaty Zachodnie (dł. łuku Karpat: 1 500 km)',
    yearBuilt: 'Orogeneza alpejska',
    architecturalStyle: 'Jedyne pasmo o charakterze wysokogórskim (alpejskim) między Alpami a Kaukazem',
    unescoStatus: 'Międzynarodowy Rezerwat Biosfery Tatry UNESCO',
    badgeIcon: 'Mountain',
    primaryColor: '#3b82f6',
    accentColor: '#38bdf8',
    ridgeCoordinates: [
      [19.62, 49.22],
      [19.85, 49.23],
      [20.02, 49.19],
      [20.14, 49.18],
      [20.28, 49.22],
    ],
    fallbackSummary:
      'Tatry – najwyższe pasmo w łańcuchu Karpat (powierzchnia 785 km², z czego 175 km² w Polsce i 610 km² na Słowacji). Charakteryzują się polodowcową rzeźbą alpejską, ostrymi graniami, kotłami polodowcowymi oraz ponad 200 jeziorami górskimi nazywanymi stawami.',
    architectureOrEcologyDetails:
      'Dzielą się na Tatry Zachodnie, Tatry Wysokie (granitowe turnie i głębokie stawy polodowcowe, m.in. Morskie Oko i Wielki Staw Polski) oraz wapienne Tatry Bielskie.',
    wildlifeOrCollections:
      'Endemiczna kozica tatrzańska, świstak tatrzański, niedźwiedź brunatny, ryś euroazjatycki, wilk szary i orzeł przedni.',
    historicalFacts: [
      'W Tatrach znajduje się ponad 200 jezior polodowcowych (stawów), z których największym jest Morskie Oko (34,93 ha), a najgłębszym Wielki Staw Polski (79,3 m).',
    ],
  },
];

/**
 * 2. JEZIORA I STAWY (Lakes & Alpine Ponds)
 * Z animowanym połyskiem tafli wodnej, czystym wektorowym brzegiem i kartą Wikipedii.
 */
export const LAKES_AND_PONDS_DATA: NatureGeographyItem[] = [
  {
    id: 'lake-morskie-oko' as any,
    natureKind: 'lake',
    name: 'Morskie Oko (Tatry Wysokie)',
    category: 'Park Narodowy / Natura',
    city: 'Dolina Rybiego Potoku (Tatry)',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Morskie_Oko',
    lng: 20.0706,
    lat: 49.1974,
    elevationMetersNum: 1395,
    realHeightMeters: '1 395 m n.p.m. · głębokość 50,8 m',
    waterDepthMeters: '50,8 m (czwarte najgłębsze w Tatrach)',
    waterSurfaceArea: '34,93 ha (największe jezioro Tatr)',
    mountainRangeName: 'Tatry Wysokie · Dolina Rybiego Potoku',
    lakeRadiusMeters: 290,
    yearBuilt: 'Jezioro polodowcowe (cyrkowe i morenowe)',
    architecturalStyle: 'Szmaragdowy staw wysokogórski u stóp Mięguszowieckich Szczytów i Rysów',
    unescoStatus: 'Tatrzański Park Narodowy · Rezerwat Biosfery UNESCO',
    badgeIcon: 'Waves',
    primaryColor: '#0284c7',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Morskie Oko (dawniej Rybie Jezioro) – największe jezioro w Tatrach, położone w Dolinie Rybiego Potoku na wysokości 1395 m n.p.m., u stóp Mięguszowieckich Szczytów (2438 m) i Rysów (2499 m).',
    architectureOrEcologyDetails:
      'Misa jeziora o powierzchni 34,93 ha i głębokości 50,8 m ma pochodzenie polodowcowe (zamknięta od północy wałem moreny czołowej). Jako jedno z nielicznych jezior tatrzańskich jest naturalnie zarybione pstrągiem potokowym, stąd historyczna nazwa Rybie Jezioro.',
    wildlifeOrCollections:
      'Naturalna populacja pstrąga potokowego (Salmo trutta m. fario), otoczenie borów limbowych (sosna limba Pinus cembra), kosodrzewiny, jeleni, niedźwiedzi i kozic.',
    historicalFacts: [
      'W 1902 roku dzięki staraniom hrabiego Władysława Zamoyskiego i wyrokowi międzynarodowego sądu rozjemczego w Grazu Morskie Oko zostało oficjalnie przyznane Galicji (Polsce).',
      'W 2014 roku dziennik "The Wall Street Journal" uznał Morskie Oko za jedno z 5 najpiękniejszych jezior na świecie.',
    ],
  },
  {
    id: 'lake-sniardwy' as any,
    natureKind: 'lake',
    name: 'Jezioro Śniardwy (Mazury)',
    category: 'Park Narodowy / Natura',
    city: 'Mikołajki / Pisz (Wielkie Jeziora Mazurskie)',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Śniardwy',
    lng: 21.7333,
    lat: 53.7500,
    elevationMetersNum: 116,
    realHeightMeters: 'Powierzchnia 113,8 km² · głębokość 23,4 m',
    waterDepthMeters: '23,4 m',
    waterSurfaceArea: '113,8 km² (największe jezioro w Polsce — "Mazurskie Morze")',
    mountainRangeName: 'Kraina Wielkich Jezior Mazurskich · Mazurski Park Krajobrazowy',
    lakeRadiusMeters: 650,
    yearBuilt: 'Jezioro moreny dennej (zlodowacenie bałtyckie)',
    architecturalStyle: 'Rozległy akwen polodowcowy z 8 wyspami (m.in. Czarcia Wyspa i Szeroki Ostrów)',
    unescoStatus: 'Mazurski Park Krajobrazowy · Szlak Wielkich Jezior',
    badgeIcon: 'Waves',
    primaryColor: '#0369a1',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Śniardwy – największe jezioro w Polsce (powierzchnia 113,8 km², długość 22,1 km, szerokość 13,4 km), położone w województwie warmińsko-mazurskim w Krainie Wielkich Jezior Mazurskich.',
    architectureOrEcologyDetails:
      'Rozległa misa polodowcowa powstała z wytopienia martwego lodu lądolodu skandynawskiego. Dno usiane jest licznymi głazami narzutowymi (kamiennymi rafami), a na jeziorze znajduje się 8 malowniczych wysp.',
    wildlifeOrCollections:
      'Bielik zwyczajny, kormoran czarny, łabędź niemy (rezerwat Jezioro Łuknajno tuż obok), bóbr europejski, wydra, szczupak, sandacz i węgorz.',
    historicalFacts: [
      'Ze względu na ogromną powierzchnię lustra wody i silne wiatry szkwałowe jezioro Śniardwy nazywane jest "Mazurskim Morzem".',
    ],
  },
  {
    id: 'lake-geneva' as any,
    natureKind: 'lake',
    name: 'Jezioro Genewskie (Lac Léman)',
    category: 'Park Narodowy / Natura',
    city: 'Genewa / Lozanna / Montreux',
    country: 'Szwajcaria / Francja',
    flag: '🇨🇭',
    wikipediaTitle: 'Jezioro_Genewskie',
    lng: 6.5500,
    lat: 46.4500,
    elevationMetersNum: 372,
    realHeightMeters: 'Powierzchnia 580 km² · głębokość 310 m',
    waterDepthMeters: '310 m',
    waterSurfaceArea: '580,03 km² (największe jezioro Alp i Europy Zachodniej)',
    mountainRangeName: 'Alpy Zachodnie · Dolina Rodanu',
    lakeRadiusMeters: 850,
    yearBuilt: 'Jezioro polodowcowo-tektoniczne (Lodowiec Rodanu)',
    architecturalStyle: 'Półksiężycowe jezioro alpejskie z fontanną Jet d’Eau (140 m) i zamkiem Chillon',
    unescoStatus: 'Tarasy winnic Lavaux nad Jeziorem Genewskim — UNESCO (2007)',
    badgeIcon: 'Waves',
    primaryColor: '#0284c7',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Jezioro Genewskie (fr. Lac Léman) – największe jezioro Alp oraz Europy Zachodniej, położone na granicy Szwajcarii i Francji na wysokości 372 m n.p.m., zasilane przez alpejską rzekę Rodan.',
    architectureOrEcologyDetails:
      'Charakteryzuje się krystalicznie czystą, szafirową wodą o objętości 89 km³ oraz łagodnym mikroklimatem śródziemnomorskim u podnóża ośnieżonych szczytów Alp Sabaudzkich i Berneńskich.',
    wildlifeOrCollections:
      'Palią alpejska (Salvelinus umbla), sieja, perkoz dwuczuby, kania czarna oraz winnice tarasowe Lavaux na północnym brzegu.',
    historicalFacts: [
      'W Genewie na tafli jeziora działa słynna fontanna Jet d’Eau, wyrzucająca słup wody na wysokość 140 metrów z prędkością 200 km/h.',
    ],
  },
  {
    id: 'lake-baikal' as any,
    natureKind: 'lake',
    name: 'Jezioro Bajkał (Perła Syberii)',
    category: 'Park Narodowy / Natura',
    city: 'Irkuck / Listwianka / Wyspa Olchon',
    country: 'Rosja (Syberia)',
    flag: '🌍',
    wikipediaTitle: 'Bajkał',
    lng: 108.1650,
    lat: 53.5587,
    elevationMetersNum: 455,
    realHeightMeters: 'Głębokość 1 642 m (najgłębsze jezioro Ziemi!)',
    waterDepthMeters: '1 642 m (kryptodepresja 1 186 m p.p.m.)',
    waterSurfaceArea: '31 722 km² (20% światowych zasobów słodkiej wody powierzchniowej)',
    mountainRangeName: 'Ryft Bajkalski · Góry Bajkalskie',
    lakeRadiusMeters: 950,
    yearBuilt: 'Jezioro ryftowe (tektoniczne) — wiek ok. 25 mln lat',
    architecturalStyle: 'Najstarsze i najgłębsze jezioro tektoniczne planety o przejrzystości wody do 40 m',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1996)',
    badgeIcon: 'Waves',
    primaryColor: '#0369a1',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Bajkał – tektoniczne jezioro ryftowe na Syberii, będące najgłębszym (1642 m) i najstarszym (25 mln lat) jeziorem na Ziemi. Gromadzi aż 23 615 km³ wody — więcej niż wszystkie pięć Wielkich Jezior Ameryki Północnej łącznie.',
    architectureOrEcologyDetails:
      'Położone w aktywnym rowie tektonicznym, którego brzegi rozsuwają się o ok. 2 cm rocznie. Zimą pokrywa je krystalicznie przejrzysty pancerz lodu o grubości do 1,5–2 metrów.',
    wildlifeOrCollections:
      'Ponad 1500 gatunków endemicznych, w tym słodkowodna foka nerpa bajkalska (Pusa sibirica), omul bajkalski oraz głębinowa ryba gołomianka.',
    historicalFacts: [
      'Wielki wkład w badania fauny, geologii i batymetrii Bajkału w XIX wieku wnieśli polscy przyrodnicy: Benedykt Dybowski, Wiktor Godlewski oraz Aleksander Czekanowski.',
    ],
  },
];

/**
 * 3. INTELIGENTNE PARKI NARODOWE ZE STAWAMI I EKOSYSTEMAMI WODNYMI (Aquatic-Forest National Parks)
 * Z przecięciem warstw parków i wód, zbiornikami 3D, zróżnicowanymi drzewami iglasto-liściastymi i drewnianymi pomostami!
 */
export const AQUATIC_PARKS_DATA: NatureGeographyItem[] = [
  {
    id: 'park-tatrzanski-aquatic' as any,
    natureKind: 'aquatic-park',
    name: 'Tatrzański Park Narodowy (Stawy i Regle)',
    category: 'Park Narodowy / Natura',
    city: 'Zakopane / Dolina Pięciu Stawów i Morskie Oko',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Tatrzański_Park_Narodowy_(Polska)',
    lng: 20.0450,
    lat: 49.2130,
    elevationMetersNum: 1665,
    realHeightMeters: '211,97 km² · ponad 40 jezior polodowcowych (stawów)',
    waterDepthMeters: '79,3 m (Wielki Staw Polski — najgłębszy w Tatrach)',
    waterSurfaceArea: 'Dolina Pięciu Stawów Polskich + Morskie Oko + Czarny Staw Gąsienicowy',
    hasWaterEcosystem: true,
    lakeRadiusMeters: 210,
    yearBuilt: 'Utworzony w 1954 r. (ochrona od 1888 r.)',
    architecturalStyle: 'Chroniony ekosystem wysokogórskich stawów polodowcowych, potoków i borów limbowo-świerkowych',
    unescoStatus: 'Międzynarodowy Rezerwat Biosfery UNESCO Tatry',
    badgeIcon: 'Trees',
    primaryColor: '#10b981',
    accentColor: '#06b6d4',
    fallbackSummary:
      'Tatrzański Park Narodowy (TPN) – jeden z najcenniejszych parków narodowych w Europie, łączący polodowcowe jeziora wysokogórskie (Morskie Oko, Dolinę Pięciu Stawów Polskich, Stawy Gąsienicowe), wodospady (Siklawę – 65 m) oraz piętrowy układ roślinności od buczyny karpackiej po turnie.',
    architectureOrEcologyDetails:
      'Przecięcie granic TPN z siecią hydrograficzną obejmuje ponad 40 jezior cyrkowych i morenowych, wywierzyska krasowe (Lodowe Źródło, Wywierzysko Bystrej) oraz potoki górskie otoczone mieszanymi lasami bukowo-jodłowymi (regiel dolny), borami świerkowo-limbowymi (regiel górny) i kosodrzewiną.',
    wildlifeOrCollections:
      'Kozica tatrzańska, świstak tatrzański, niedźwiedź brunatny, ryś, wilk, wydra nad potokami, pstrąg potokowy oraz głuszec.',
    historicalFacts: [
      'W Dolinie Pięciu Stawów Polskich znajduje się największy wodospad w Polsce — Wielka Siklawa, spadająca z progu skalnego o wysokości ok. 65–70 metrów.',
    ],
  },
  {
    id: 'park-plitvice-aquatic' as any,
    natureKind: 'aquatic-park',
    name: 'Park Narodowy Jezior Plitwickich',
    category: 'Park Narodowy / Natura',
    city: 'Plitvička Jezera (Lika)',
    country: 'Chorwacja',
    flag: '🇭🇷',
    wikipediaTitle: 'Park_Narodowy_Jezior_Plitwickich',
    lng: 15.6167,
    lat: 44.8805,
    elevationMetersNum: 585,
    realHeightMeters: '296,85 km² · 16 kaskadowych jezior krasowych i 90 wodospadów',
    waterDepthMeters: '47 m (Jezioro Kozjak)',
    waterSurfaceArea: '200 ha turkusowych jezior połączonych drewnianymi kładkami',
    hasWaterEcosystem: true,
    lakeRadiusMeters: 240,
    yearBuilt: '1949 r. (pierwszy park narodowy Chorwacji)',
    architecturalStyle: 'Kaskadowy system 16 turkusowych jezior trawertynowych i drewnianych pomostów wśród bukowo-jodłowej puszczy',
    unescoStatus: 'Lista Światowego Dziedzictwa UNESCO (1979)',
    badgeIcon: 'Trees',
    primaryColor: '#06b6d4',
    accentColor: '#10b981',
    fallbackSummary:
      'Park Narodowy Jezior Plitwickich – światowej sławy kompleks 16 krasowych jezior tarasowych połączonych ponad 90 wodospadami i barierami trawertynowymi, otoczony prastarą puszczą bukowo-jodłową z drewnianymi kładkami spacerowymi.',
    architectureOrEcologyDetails:
      'Woda zmienia barwę od szmaragdowej zieleni po głęboki turkus i lazur w zależności od zawartości węglanu wapnia, mikroorganizmów oraz kąta padania promieni słonecznych.',
    wildlifeOrCollections:
      'Niedźwiedź brunatny, wilk szary, ryś, wydra europejska, pstrąg potokowy oraz 55 gatunków dzikich storczyków.',
    historicalFacts: [
      'Przez powierzchnię jezior i kaskad poprowadzono 18 km drewnianych pomostów i kładek przyrodniczych zawieszonych bezpośrednio nad taflą turkusowej wody.',
    ],
  },
  {
    id: 'park-wigierski-aquatic' as any,
    natureKind: 'aquatic-park',
    name: 'Wigierski Park Narodowy (Jezioro Wigry)',
    category: 'Park Narodowy / Natura',
    city: 'Suwałki / Krzywe (Suwalszczyzna)',
    country: 'Polska',
    flag: '🇵🇱',
    wikipediaTitle: 'Wigierski_Park_Narodowy',
    lng: 23.0880,
    lat: 54.0650,
    elevationMetersNum: 132,
    realHeightMeters: '150,8 km² · 42 jeziora polodowcowe (głęb. Wigier: 73 m)',
    waterDepthMeters: '73 m (Jezioro Wigry — 5. najgłębsze jezioro Polski)',
    waterSurfaceArea: '2 800 ha wód powierzchniowych (42 jeziora i rzeka Czarna Hańcza)',
    hasWaterEcosystem: true,
    lakeRadiusMeters: 230,
    yearBuilt: '1989 r.',
    architecturalStyle: 'Mozaika 42 jezior rynnowych i dystroficznych (sucharów) z drewnianymi kładkami w Puszczy Augustowskiej',
    unescoStatus: 'Konwencja Ramsar (obszar wodno-błotny o znaczeniu międzynarodowym)',
    badgeIcon: 'Trees',
    primaryColor: '#10b981',
    accentColor: '#38bdf8',
    fallbackSummary:
      'Wigierski Park Narodowy – park narodowy w północno-wschodniej Polsce na skraju Puszczy Augustowskiej, którego sercem jest kręte, głębokie Jezioro Wigry (73 m głębokości) oraz 41 mniejszych jezior i leśnych "sucharów" połączonych drewnianymi pomostami.',
    architectureOrEcologyDetails:
      'Park słynie z unikalnych jezior dystroficznych (tzw. sucharów) otoczonych pływającymi kożuchami mchów torfowców (płem torfowcowym) oraz mieszanymi borami sosnowo-świerkowymi i grądami.',
    wildlifeOrCollections:
      'Bóbr europejski (symbol parku — ponad 250 osobników), bielik, rybołów, wydra, sieja wigierska, sielawa oraz rosiczka okrągłolistna.',
    historicalFacts: [
      'Wigierski Park Narodowy jest jednym z najbogatszych w wodę parków narodowych w Europie — wody zajmują niemal 20% jego całkowitej powierzchni.',
    ],
  },
];

export const ALL_NATURE_GEOGRAPHY_DATA: NatureGeographyItem[] = [
  ...MOUNTAIN_PEAKS_DATA,
  ...LAKES_AND_PONDS_DATA,
  ...AQUATIC_PARKS_DATA,
];
