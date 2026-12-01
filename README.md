<div align="center">

# TerraVision 3D

### Interaktywne Studio Globu 3D, Transportu, Pogody, Oceanów i Scen Eksploracyjnych

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Three.js](https://img.shields.io/badge/Three.js-0.170-000000?logo=threedotjs&logoColor=white)](https://threejs.org/)
[![Mapbox GL JS](https://img.shields.io/badge/Mapbox_GL_JS-v3.9-000000?logo=mapbox&logoColor=white)](https://docs.mapbox.com/mapbox-gl-js/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

*Cyfrowy bliźniak Ziemi łączący Mapbox GL v3 (teren 3D DEM + wektorowe miasta) z wielowarstwowym silnikiem Three.js (`.glb` + `InstancedMesh` + shadery GLSL), żywym ruchem lotniczym, morskim, kolejowym i drogowym oraz 10 pełnoekranowymi scenami `SceneExplorerMode`.*

<br />

![TerraVision 3D — Widok orbitalny globu z terminatorem dzień/noc i ruchem lotniczym](docs/screenshots/01-globe-orbital.png)

</div>

---

## Najważniejsze funkcje

### 1. Glob 3D, Zabytki, Zamki i Rzeźba Terenu DEM
- **Terminator dzień/noc i oświetlenie orbitalne** obliczane astronomicznie (`suncalc`) z płynnym suwakiem czasu UTC i trybem `LIVE`.
- **Skategoryzowany Atlas Obiektów** z wyszukiwarką bez rozróżniania polskich znaków, 7 zakładkami (`Zabytki`, `Zamki i Pałace`, `Natura i Ogrody`, `Kultura`, `Transport`, `Polarne i Ocean`) oraz filtrem **„Tylko ze sceną 3D”**.
- **Integracja z polską Wikipedią** (`pl.wikipedia.org/api/rest_v1/page/summary/...`) — kliknięcie zabytku, zamku, szczytu, dworca, lotniska lub obiektu w scenie 3D otwiera kartę encyklopedyczną z opisem i zdjęciem.
- **Zamki i Pałace Polski i Świata:** Malbork, Wawel, Książ, Moszna, Neuschwanstein, Himeji, Edynburg, Alhambra, Mont-Saint-Michel, Zamek Praski.

### 2. Żywy Transport 3D na Globie (Lotniczy, Morski, Kolejowy, Drogowy)
- **Ruch drogowy i piesi 3D (`.glb` + `InstancedMesh`):** 12 typów lokalnych pojazdów *Kenney Car Kit* (osobówki w miastach, ciężarówki/dostawczaki na autostradach, punkty świetlne z daleka przy `zoom 12.8–14.5`, pełne `.glb` od `zoom >= 14.5`) oraz piesi *Kenney Mini Characters* na deptakach i peronach dworców (`zoom >= 16`).
- **Globalny System Kolejowy 3D:** naziemne linie kolejowe (odfiltrowane od podziemnych tuneli metra i tramwajów), ciągłe tory 3D `railroad-straight.glb` w `InstancedMesh`, wielowagonowe pociągi `.glb` łamiące się na łukach oraz 10 głównych dworców KDP świata.
- **Korytarze Lotnicze & Lotniska 3D:** globalna siatka lotów (OpenSky / hybrydowa symulacja 3D) oraz lotniska z pasami startowymi i oświetleniem podejścia.
- **Szlaki Morskie AIS & Porty:** globalna flota statków z kilwaterem, telemetrią AIS oraz portami kontenerowymi i pasażerskimi.

### 3. Pogoda & Ocean Studio (Wiatr, Prądy Morskie i Open-Meteo Live)
- Dedykowany tryb **Pogoda & Ocean** z animowanymi wstęgami prądów morskich (Golfsztrom, Kuro Siwo, Prąd Labradorski, Prąd Humboldta), wektorami wiatru 3D i polem termicznym SST.
- Kliknięcie dowolnego punktu globu lub oceanu pobiera na żywo dane telemetryczne z **Open-Meteo** (temperatura powietrza i wody, wiatr w m/s i skali Beauforta, ciśnienie, wilgotność, wysokość fali).

### 4. `SceneExplorerMode` — 10 Interaktywnych Scen 3D (`.glb` + GLSL)
Ładowany leniwie (`React.lazy`) silnik pełnoekranowych światów 3D z wyciszeniem mapy w tle i pełnym zwalnianiem pamięci (`dispose()`):
- **Kokpit Samolotu 3D (`cockpit.glb`):** tryb Dzień i Noc z ciepłym bursztynowym oświetleniem, cieniami `PCFSoftShadowMap`, przezroczystą szybą panoramiczną oraz zakrzywioną Ziemią ze światłami miast i chmurami GLSL.
- **Podejście i Lądowanie na Lotnisku 3D** oraz **Zatoka Portowa i Dok nr 1** (z animowanymi pracownikami portowymi i holownikami).
- **Rejs Statku Oceanicznego 3D** (filmowe kamery: mostek kapitański, dziób i lot wzdłuż burty).
- **Podwodne Światy 3D:** **Wielka Rafa Koralowa** (turkusowa woda, koralowce, ławice ryb, żółw) oraz **Rów Mariański (10 935 m)** (strefa abysalna z bioluminescencją, żabnicą, meduzami i kominami hydrotermalnymi).
- **Ogrody, Parki i Sawanna:** Ogród Japoński Kenroku-en, Ogrody Królewskie Wersalu, Puszcza Białowieska i Sawanna Serengeti z animowaną fauną i spacerowiczami `.glb`.
- **Strefy Polarne z poprawnym podziałem geograficznym:** **Arktyka** (igloo `.glb`, stado morsów `.glb`, psy Husky) oraz **Antarktyda — Polska Stacja im. H. Arctowskiego** (kolonia pingwinów `.glb` nad Zatoką Admiralicji).

---

## Galeria zrzutów ekranu

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/02-weather-ocean-studio.png" alt="Pogoda i Ocean Studio — Golfsztrom i Open-Meteo" />
      <p align="center"><b>Pogoda &amp; Ocean Studio</b> — Prąd Zatokowy (Golfsztrom), 2400 wektorów wiatru i telemetria Open-Meteo Live</p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/03-maritime-golden-gate.png" alt="Golden Gate Bridge 3D i Ruch Morski AIS" />
      <p align="center"><b>Golden Gate Bridge 3D &amp; AIS</b> — model 3D mostu w skali 1:1 i panel jednostki morskiej</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/04-statue-of-liberty-3d.png" alt="Statua Wolności 3D i Wikipedia PL" />
      <p align="center"><b>Statua Wolności (Liberty Island)</b> — makieta 3D i karta encyklopedyczna z polskiej Wikipedii</p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/05-warsaw-pkin-traffic.png" alt="Warszawa — Pałac Kultury i Nauki 3D" />
      <p align="center"><b>Warszawa 3D</b> — Pałac Kultury i Nauki, sieć arterii, budynki 3D i ruch uliczny</p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/06-mont-blanc-dem-3d.png" alt="Mont Blanc 3D DEM — Alpy" />
      <p align="center"><b>Mont Blanc (4 808 m n.p.m.)</b> — rzeźba terenu Mapbox Terrain DEM 3D i karta szczytu</p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/07-tatry-aquatic-park.png" alt="Tatrzański Park Narodowy — Dolina Pięciu Stawów" />
      <p align="center"><b>Tatrzański Park Narodowy 3D</b> — Dolina Pięciu Stawów Polskich i ekosystem wodno-parkowy</p>
    </td>
  </tr>
</table>

---

## Architektura i optymalizacja wydajności

Projekt został zoptymalizowany pod stabilne **40–60 FPS** oraz szybki start:
- **Współdzielony `THREE.WebGLRenderer` (`src/utils/sharedMapboxRenderer.ts`):** 1 singleton z licznikiem referencji współdzielony przez wszystkie 9 warstw Mapbox Custom Layer (zamiast 9 osobnych rendererów).
- **Wspólny pipeline `GLTFLoader` + `DRACOLoader` i cache w pamięci:** każdy lokalny plik `.glb` ładowany jest dokładnie raz; powtarzalne obiekty (pojazdy, piesi, tory kolejowe, drzewa, pingwiny, koralowce, kontenery) renderowane są przez `THREE.InstancedMesh` z twardymi limitami instancji i ścisłym LOD.
- **Code-splitting (`vite.config.ts`) + `React.lazy`:** osobne chunki vendorowe (`vendor-mapbox`, `vendor-three`, `vendor-react`, `vendor-motion`, `vendor-icons`) oraz leniwie ładowany `chunk-scene-explorer` (`164 kB` / `58,7 kB` gzip).
- **Pauza GPU w tle:** automatyczne wstrzymywanie `map.triggerRepaint()` przy `document.hidden` i wznawianie po powrocie do karty.
- **Czyste zarządzanie pamięcią:** zero alokacji `Vector3`/`Matrix4` w pętlach `render()`/`animate()` oraz pełne `disposeThreeObjectTree()` przy zamykaniu scen i warstw.

---

## Uruchomienie lokalne

### Wymagania
- **Node.js 18+** oraz **npm**
- Publiczny token dostępowy **Mapbox GL** (`pk.*`) — darmowe konto można utworzyć na [mapbox.com](https://www.mapbox.com/)

### Instalacja i start

```bash
# 1. Sklonuj repozytorium
git clone https://github.com/Swedrft/map_app.git
cd map_app

# 2. Zainstaluj zależności
npm install

# 3. Skonfiguruj token Mapbox
cp .env.example .env
# Otwórz .env i wpisz swój publiczny token:
# VITE_MAPBOX_ACCESS_TOKEN=pk.twoj_token_mapbox

# 4. Uruchom serwer deweloperski
npm run dev
```

Aplikacja uruchomi się pod adresem `http://localhost:5173`.

### Komendy produkcyjne

```bash
# Weryfikacja typów TypeScript
npx tsc --noEmit

# Budowanie produkcyjne (z podziałem na chunki)
npm run build

# Podgląd buildu produkcyjnego
npm run preview
```

---

## Struktura projektu

```text
map_app/
├── docs/screenshots/          # Zrzuty ekranu aplikacji do dokumentacji
├── public/models/             # Zoptymalizowane lokalne modele 3D (.glb / .gltf)
│   ├── aviation/              # Samoloty, kokpit 3D, budynki lotnisk
│   ├── characters/            # Kenney Mini Characters (piesi, pracownicy, pasażerowie)
│   ├── culture/               # Torii, pagody, świątynie
│   ├── landmarks/             # Zabytki 3D (Notre-Dame, Partenon, Wieża Babel)
│   ├── nature/                # Drzewa, bambusy, kwiaty, skały, animowana fauna
│   ├── ocean/                 # Koralowce, ryby, żółwie, rekiny, głębiny
│   ├── polar/                 # Igloo, pingwiny, morsy
│   ├── port/                  # Statki, holowniki, kontenery, boje
│   ├── rail/                  # Tory kolejowe i składy pociągów (KDP, regionalne, cargo)
│   └── vehicles/              # Kenney Car Kit (osobówki, SUV, taksówki, ciężarówki)
├── src/
│   ├── components/            # UI (TopTelemetryBar, ControlDock, Modale) + SceneExplorerMode
│   ├── config/                # Katalogi zabytków, zamków, lotnisk, portów, kolei, natury
│   ├── layers/                # Warstwy 3D Mapbox + Three.js (ruch, kolej, loty, statki, pogoda)
│   ├── services/              # Integracje API (Wikipedia PL, Open-Meteo, loty, AIS)
│   └── utils/                 # Współdzielony WebGLRenderer, cache .glb, LOD, dispose()
├── .env.example               # Szablon zmiennych środowiskowych
└── vite.config.ts             # Konfiguracja Vite + manualChunks code-splitting
```

---

## Licencje i atrybucje zasobów 3D
- Modele 3D pojazdów, postaci, kolei, portów i budynków: **Kenney** (CC0 1.0 Public Domain) oraz twórcy **Poly by Google / Quaternius** (CC-BY / CC0).
- Dane mapowe i teren DEM: **Mapbox GL JS** & **OpenStreetMap**.
- Dane encyklopedyczne i pogodowe: **Wikipedia PL REST API v1** & **Open-Meteo**.
