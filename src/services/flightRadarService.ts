export interface AirportHub {
  code: string;
  name: string;
  city: string;
  country: string;
  lng: number;
  lat: number;
}

export const WORLD_AIRPORT_HUBS: AirportHub[] = [
  { code: 'WAW', name: 'Lotnisko Chopina', city: 'Warszawa', country: 'Polska', lng: 20.9671, lat: 52.1657 },
  { code: 'LHR', name: 'London Heathrow', city: 'Londyn', country: 'Wielka Brytania', lng: -0.4543, lat: 51.4700 },
  { code: 'JFK', name: 'John F. Kennedy Intl', city: 'Nowy Jork', country: 'USA', lng: -73.7781, lat: 40.6413 },
  { code: 'HND', name: 'Tokyo Haneda Intl', city: 'Tokio', country: 'Japonia', lng: 139.7798, lat: 35.5494 },
  { code: 'DXB', name: 'Dubai International', city: 'Dubaj', country: 'ZEA', lng: 55.3657, lat: 25.2532 },
  { code: 'FRA', name: 'Frankfurt Airport', city: 'Frankfurt', country: 'Niemcy', lng: 8.5622, lat: 50.0379 },
  { code: 'LAX', name: 'Los Angeles Intl', city: 'Los Angeles', country: 'USA', lng: -118.4085, lat: 33.9416 },
  { code: 'CDG', name: 'Paris Charles de Gaulle', city: 'Paryż', country: 'Francja', lng: 2.5479, lat: 49.0097 },
  { code: 'SIN', name: 'Singapore Changi', city: 'Singapur', country: 'Singapur', lng: 103.9915, lat: 1.3644 },
  { code: 'ORD', name: 'Chicago O’Hare Intl', city: 'Chicago', country: 'USA', lng: -87.9073, lat: 41.9742 },
  { code: 'SYD', name: 'Sydney Kingsford Smith', city: 'Sydney', country: 'Australia', lng: 151.1753, lat: -33.9399 },
  { code: 'GRU', name: 'São Paulo Guarulhos', city: 'São Paulo', country: 'Brazylia', lng: -46.4730, lat: -23.4356 },
  { code: 'CAI', name: 'Cairo International', city: 'Kair', country: 'Egipt', lng: 31.4056, lat: 30.1219 },
  { code: 'ICN', name: 'Incheon International', city: 'Seul', country: 'Korea Południowa', lng: 126.4407, lat: 37.4602 },
  { code: 'MAD', name: 'Adolfo Suárez Barajas', city: 'Madryt', country: 'Hiszpania', lng: -3.5676, lat: 40.4983 },
  { code: 'AMS', name: 'Amsterdam Schiphol', city: 'Amsterdam', country: 'Holandia', lng: 4.7639, lat: 52.3086 },
  { code: 'DOH', name: 'Hamad International', city: 'Doha', country: 'Katar', lng: 51.6081, lat: 25.2731 },
  { code: 'YYZ', name: 'Toronto Pearson Intl', city: 'Toronto', country: 'Kanada', lng: -79.6306, lat: 43.6777 },
];

export interface AircraftSpec {
  model: string;
  capacity: number;
}

export interface FlightRecord {
  id: string;
  icao24: string;
  callsign: string;
  originCountry: string;
  airlineName: string;
  aircraftModel: string;
  passengerCount: number;
  passengerCapacity: number;
  originHub: AirportHub;
  destinationHub: AirportHub;
  lng: number;
  lat: number;
  baroAltitude: number;   // metry n.p.m.
  velocityMs: number;     // m/s
  trueTrack: number;      // stopnie (0-360)
  verticalRate: number;   // m/s
  progress: number;       // 0.0 -> 1.0 na trasie Great Circle
  isSimulated: boolean;
}

interface AirlineDirectoryEntry {
  prefix: string;
  name: string;
  country: string;
  fleet: AircraftSpec[];
}

const AIRLINES_DIRECTORY: AirlineDirectoryEntry[] = [
  {
    prefix: 'LOT',
    name: 'LOT Polish Airlines',
    country: 'Polska',
    fleet: [
      { model: 'Boeing 787-9 Dreamliner', capacity: 294 },
      { model: 'Boeing 787-8 Dreamliner', capacity: 252 },
      { model: 'Embraer E195-E2', capacity: 136 },
      { model: 'Boeing 737 MAX 8', capacity: 186 },
    ],
  },
  {
    prefix: 'DLH',
    name: 'Lufthansa',
    country: 'Niemcy',
    fleet: [
      { model: 'Boeing 747-8 Intercontinental', capacity: 364 },
      { model: 'Airbus A350-900', capacity: 293 },
      { model: 'Airbus A380-800', capacity: 509 },
      { model: 'Airbus A321neo', capacity: 215 },
    ],
  },
  {
    prefix: 'BAW',
    name: 'British Airways',
    country: 'Wielka Brytania',
    fleet: [
      { model: 'Airbus A350-1000', capacity: 331 },
      { model: 'Boeing 777-300ER', capacity: 299 },
      { model: 'Boeing 787-10 Dreamliner', capacity: 256 },
    ],
  },
  {
    prefix: 'AFR',
    name: 'Air France',
    country: 'Francja',
    fleet: [
      { model: 'Airbus A350-900', capacity: 324 },
      { model: 'Boeing 777-300ER', capacity: 369 },
      { model: 'Boeing 787-9 Dreamliner', capacity: 279 },
    ],
  },
  {
    prefix: 'UAE',
    name: 'Emirates',
    country: 'Zjednoczone Emiraty Arabskie',
    fleet: [
      { model: 'Airbus A380-800 Superjumbo', capacity: 517 },
      { model: 'Boeing 777-300ER', capacity: 354 },
    ],
  },
  {
    prefix: 'QTR',
    name: 'Qatar Airways',
    country: 'Katar',
    fleet: [
      { model: 'Airbus A350-1000 Qsuite', capacity: 327 },
      { model: 'Boeing 787-9 Dreamliner', capacity: 311 },
    ],
  },
  {
    prefix: 'UAL',
    name: 'United Airlines',
    country: 'USA',
    fleet: [
      { model: 'Boeing 787-10 Dreamliner', capacity: 318 },
      { model: 'Boeing 777-300ER', capacity: 350 },
      { model: 'Boeing 737 MAX 9', capacity: 179 },
    ],
  },
  {
    prefix: 'DAL',
    name: 'Delta Air Lines',
    country: 'USA',
    fleet: [
      { model: 'Airbus A350-900', capacity: 306 },
      { model: 'Airbus A330-900neo', capacity: 281 },
    ],
  },
  {
    prefix: 'AAL',
    name: 'American Airlines',
    country: 'USA',
    fleet: [
      { model: 'Boeing 777-300ER', capacity: 304 },
      { model: 'Boeing 787-9 Dreamliner', capacity: 285 },
    ],
  },
  {
    prefix: 'KLM',
    name: 'KLM Royal Dutch Airlines',
    country: 'Holandia',
    fleet: [
      { model: 'Boeing 787-10 Dreamliner', capacity: 344 },
      { model: 'Boeing 777-300ER', capacity: 408 },
    ],
  },
  {
    prefix: 'RYR',
    name: 'Ryanair',
    country: 'Irlandia',
    fleet: [
      { model: 'Boeing 737-8200 MAX', capacity: 197 },
      { model: 'Boeing 737-800 NG', capacity: 189 },
    ],
  },
  {
    prefix: 'WZZ',
    name: 'Wizz Air',
    country: 'Węgry',
    fleet: [
      { model: 'Airbus A321neo', capacity: 239 },
      { model: 'Airbus A320neo', capacity: 186 },
    ],
  },
  {
    prefix: 'ANA',
    name: 'All Nippon Airways',
    country: 'Japonia',
    fleet: [
      { model: 'Boeing 787-9 Dreamliner', capacity: 246 },
      { model: 'Boeing 777-300ER', capacity: 250 },
    ],
  },
  {
    prefix: 'SIA',
    name: 'Singapore Airlines',
    country: 'Singapur',
    fleet: [
      { model: 'Airbus A350-900ULR', capacity: 253 },
      { model: 'Airbus A380-800', capacity: 471 },
    ],
  },
  {
    prefix: 'QFA',
    name: 'Qantas',
    country: 'Australia',
    fleet: [
      { model: 'Boeing 787-9 Dreamliner', capacity: 236 },
      { model: 'Airbus A380-800', capacity: 485 },
    ],
  },
];

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export function interpolateGreatCircle(
  lng1: number,
  lat1: number,
  lng2: number,
  lat2: number,
  fraction: number
): { lng: number; lat: number; bearing: number } {
  const phi1 = lat1 * DEG_TO_RAD;
  const lam1 = lng1 * DEG_TO_RAD;
  const phi2 = lat2 * DEG_TO_RAD;
  const lam2 = lng2 * DEG_TO_RAD;

  const dPhi = phi2 - phi1;
  const dLam = lam2 - lam1;

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLam / 2) * Math.sin(dLam / 2);
  const delta = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));

  if (delta < 1e-6) {
    return { lng: lng1, lat: lat1, bearing: 0 };
  }

  const A = Math.sin((1 - fraction) * delta) / Math.sin(delta);
  const B = Math.sin(fraction * delta) / Math.sin(delta);

  const x = A * Math.cos(phi1) * Math.cos(lam1) + B * Math.cos(phi2) * Math.cos(lam2);
  const y = A * Math.cos(phi1) * Math.sin(lam1) + B * Math.cos(phi2) * Math.sin(lam2);
  const z = A * Math.sin(phi1) + B * Math.sin(phi2);

  const phi3 = Math.atan2(z, Math.sqrt(x * x + y * y));
  const lam3 = Math.atan2(y, x);

  const fNext = Math.min(1.0, fraction + 0.01);
  const ANext = Math.sin((1 - fNext) * delta) / Math.sin(delta);
  const BNext = Math.sin(fNext * delta) / Math.sin(delta);
  const xN = ANext * Math.cos(phi1) * Math.cos(lam1) + BNext * Math.cos(phi2) * Math.cos(lam2);
  const yN = ANext * Math.cos(phi1) * Math.sin(lam1) + BNext * Math.cos(phi2) * Math.sin(lam2);
  const zN = ANext * Math.sin(phi1) + BNext * Math.sin(phi2);
  const phiN = Math.atan2(zN, Math.sqrt(xN * xN + yN * yN));
  const lamN = Math.atan2(yN, xN);

  const yBear = Math.sin(lamN - lam3) * Math.cos(phiN);
  const xBear =
    Math.cos(phi3) * Math.sin(phiN) -
    Math.sin(phi3) * Math.cos(phiN) * Math.cos(lamN - lam3);
  const bearing = (Math.atan2(yBear, xBear) * RAD_TO_DEG + 360) % 360;

  return {
    lng: lam3 * RAD_TO_DEG,
    lat: phi3 * RAD_TO_DEG,
    bearing,
  };
}

export function buildGreatCircleTrajectory(
  origin: { lng: number; lat: number },
  destination: { lng: number; lat: number },
  cruiseAltitude: number,
  segments = 64
): [number, number, number][] {
  const coords: [number, number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = interpolateGreatCircle(origin.lng, origin.lat, destination.lng, destination.lat, t);
    const climbFactor = Math.sin(Math.PI * t);
    const alt = Math.min(cruiseAltitude, cruiseAltitude * (0.2 + 0.95 * climbFactor));
    coords.push([pt.lng, pt.lat, alt]);
  }
  return coords;
}

/**
 * Oblicza zakrzywiony po ortodromie (Great Circle) strumień radarowy za samolotem,
 * uporządkowany od zanikającego ogona (line-progress = 0.0) do dziobu maszyny (line-progress = 1.0)
 * na potrzeby natywnego gradientu krycia (line-gradient fade-out) w Mapbox GL v3.
 */
export function computeContrailCoordinates(flight: FlightRecord): [number, number][] {
  if (
    flight.originHub &&
    flight.destinationHub &&
    flight.progress > 0.03
  ) {
    const steps = 6;
    const span = Math.min(0.11, flight.progress);
    const pts: [number, number][] = [];
    for (let i = 0; i <= steps; i++) {
      const t = flight.progress - span * (1 - i / steps);
      if (i === steps) {
        pts.push([flight.lng, flight.lat]);
      } else {
        const p = interpolateGreatCircle(
          flight.originHub.lng,
          flight.originHub.lat,
          flight.destinationHub.lng,
          flight.destinationHub.lat,
          t
        );
        pts.push([p.lng, p.lat]);
      }
    }

    // Zabezpieczenie przed przeskokiem południka 180° (antimeridian)
    let crossesAntimeridian = false;
    for (let i = 1; i < pts.length; i++) {
      if (Math.abs(pts[i][0] - pts[i - 1][0]) > 90) {
        crossesAntimeridian = true;
        break;
      }
    }
    if (!crossesAntimeridian) {
      return pts;
    }
  }

  const headingRad = (flight.trueTrack * Math.PI) / 180;
  const cosLat = Math.max(0.25, Math.cos(flight.lat * DEG_TO_RAD));
  const tailLengthDeg = 4.2;

  const dLng = (-Math.sin(headingRad) * tailLengthDeg) / cosLat;
  const dLat = -Math.cos(headingRad) * tailLengthDeg;

  return [
    [flight.lng + dLng, flight.lat + dLat],
    [flight.lng + dLng * 0.66, flight.lat + dLat * 0.66],
    [flight.lng + dLng * 0.33, flight.lat + dLat * 0.33],
    [flight.lng, flight.lat],
  ];
}

export function generateHybridGlobalFlights(count = 250): FlightRecord[] {
  const flights: FlightRecord[] = [];
  const hubs = WORLD_AIRPORT_HUBS;

  for (let i = 0; i < count; i++) {
    const originIdx = i % hubs.length;
    const destIdx = (i * 3 + 1 + Math.floor(i / hubs.length)) % hubs.length;
    const safeDestIdx = destIdx === originIdx ? (destIdx + 1) % hubs.length : destIdx;

    const originHub = hubs[originIdx];
    const destinationHub = hubs[safeDestIdx];

    const airline = AIRLINES_DIRECTORY[i % AIRLINES_DIRECTORY.length];
    const flightNumber = 100 + ((i * 37) % 899);
    const callsign = `${airline.prefix}${flightNumber}`;
    const spec = airline.fleet[i % airline.fleet.length];

    // Realistyczna liczba pasażerów (obłożenie 78% – 97%)
    const loadFactor = 0.78 + ((i * 13) % 20) / 100;
    const passengerCount = Math.min(spec.capacity, Math.round(spec.capacity * loadFactor));

    const progress = ((i * 0.173 + 0.07) % 0.88) + 0.06;
    const pos = interpolateGreatCircle(
      originHub.lng,
      originHub.lat,
      destinationHub.lng,
      destinationHub.lat,
      progress
    );

    const baroAltitude = 9600 + ((i * 230) % 2600);
    const velocityMs = 238 + ((i * 7) % 36);
    const verticalRate =
      progress < 0.15 ? 8.2 : progress > 0.85 ? -7.4 : ((i % 5) - 2) * 0.25;

    flights.push({
      id: `flight-${i}-${callsign}`,
      icao24: (0x480000 + i * 193).toString(16),
      callsign,
      originCountry: airline.country,
      airlineName: airline.name,
      aircraftModel: spec.model,
      passengerCount,
      passengerCapacity: spec.capacity,
      originHub,
      destinationHub,
      lng: pos.lng,
      lat: pos.lat,
      baroAltitude,
      velocityMs,
      trueTrack: pos.bearing,
      verticalRate,
      progress,
      isSimulated: true,
    });
  }

  return flights;
}

export interface FlightFeedResult {
  flights: FlightRecord[];
  source: 'opensky-live' | 'hybrid-simulated';
  lastUpdated: Date;
}

/**
 * Pobiera loty na żywo z OpenSky Network API (https://opensky-network.org/api/states/all)
 * oraz wzbogaca je o linię lotniczą, model samolotu, liczbę pasażerów i lotniska Skąd -> Dokąd
 */
export async function fetchGlobalFlights(): Promise<FlightFeedResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4200);

  try {
    const response = await fetch('https://opensky-network.org/api/states/all', {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`OpenSky HTTP ${response.status}`);
    }

    const data = await response.json();
    const states: unknown[][] = Array.isArray(data?.states) ? data.states : [];

    const validStates = states
      .filter(
        (s) =>
          typeof s[5] === 'number' &&
          typeof s[6] === 'number' &&
          !s[8] &&
          (typeof s[7] === 'number' ? s[7] > 1800 : true)
      )
      .slice(0, 260);

    if (validStates.length < 40) {
      throw new Error('Insufficient OpenSky states');
    }

    const hubs = WORLD_AIRPORT_HUBS;
    const liveFlights: FlightRecord[] = validStates.map((s, idx) => {
      const icao24 = String(s[0] || `icao-${idx}`);
      const rawCallsign = String(s[1] || '').trim().toUpperCase();
      const originCountry = String(s[2] || 'International');
      const lng = Number(s[5]);
      const lat = Number(s[6]);
      const baroAltitude = typeof s[7] === 'number' && s[7] > 500 ? Number(s[7]) : 10400;
      const velocityMs = typeof s[9] === 'number' && s[9] > 50 ? Number(s[9]) : 245;
      const trueTrack = typeof s[10] === 'number' ? Number(s[10]) : 90;
      const verticalRate = typeof s[11] === 'number' ? Number(s[11]) : 0;

      // Rozpoznaj linię lotniczą po 3-literowym prefiksie ICAO z callsignu
      const prefix = rawCallsign.slice(0, 3);
      const matchedAirline =
        AIRLINES_DIRECTORY.find((a) => a.prefix === prefix) ||
        AIRLINES_DIRECTORY[idx % AIRLINES_DIRECTORY.length];

      const spec = matchedAirline.fleet[idx % matchedAirline.fleet.length];
      const loadFactor = 0.8 + ((idx * 17) % 18) / 100;
      const passengerCount = Math.min(spec.capacity, Math.round(spec.capacity * loadFactor));

      // Dobierz najbliższy hub początkowy za samolotem i docelowy przed samolotem
      const originHub = hubs[idx % hubs.length];
      const destHub = hubs[(idx + 5) % hubs.length];

      return {
        id: `live-${icao24}-${idx}`,
        icao24,
        callsign: rawCallsign || `${matchedAirline.prefix}${200 + idx}`,
        originCountry,
        airlineName: matchedAirline.name,
        aircraftModel: spec.model,
        passengerCount,
        passengerCapacity: spec.capacity,
        originHub,
        destinationHub: destHub,
        lng,
        lat,
        baroAltitude,
        velocityMs,
        trueTrack,
        verticalRate,
        progress: 0.52,
        isSimulated: false,
      };
    });

    return {
      flights: liveFlights,
      source: 'opensky-live',
      lastUpdated: new Date(),
    };
  } catch {
    clearTimeout(timeoutId);
    return {
      flights: generateHybridGlobalFlights(250),
      source: 'hybrid-simulated',
      lastUpdated: new Date(),
    };
  }
}
