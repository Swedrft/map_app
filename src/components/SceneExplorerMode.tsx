import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  Camera,
  PlaneLanding,
  Anchor,
  Info,
  Sparkles,
  Waves,
  Compass,
  Trees,
  Plane,
  Ship,
  Snowflake,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { WorldAirportItem, WorldSeaportItem } from '../config/airportsSeaportsData';
import { FlightRecord } from '../services/flightRadarService';
import { MaritimeVessel } from '../services/maritimeRadarService';
import { fetchTopicWikipediaSummary, SimpleWikiSummary } from '../services/wikipediaService';
import { disposeThreeObjectTree } from '../utils/disposeThree';
import {
  buildAirportLandingScene,
  buildCockpitScene,
  buildSavannaScene,
  buildSeaportScene,
  buildShipDeckScene,
  ExplorerHotspotInfo,
  WalkControlState,
} from './sceneExplorerBuilders';
import { buildGardenParkScene, GardenParkTheme } from './sceneExplorerGardens';
import { buildCoralReefScene, buildDeepSeaScene } from './sceneExplorerOcean';
import { buildPolarScene, PolarSceneRegion } from './sceneExplorerPolar';

export type SceneExplorerTarget =
  | { mode: 'airport-landing'; airport: WorldAirportItem }
  | { mode: 'seaport-harbor'; seaport: WorldSeaportItem }
  | { mode: 'coral-reef' }
  | { mode: 'deep-sea' }
  | { mode: 'savanna' }
  | { mode: 'garden-park'; theme: GardenParkTheme; placeName?: string }
  | { mode: 'polar-station'; region: PolarSceneRegion; placeName?: string }
  | { mode: 'cockpit'; flight?: FlightRecord | null }
  | { mode: 'ship-deck'; vessel?: MaritimeVessel | null };

interface SceneExplorerModeProps {
  target: SceneExplorerTarget | null;
  onClose: () => void;
}

const MODE_CAMERAS: Record<SceneExplorerTarget['mode'], { id: string; label: string }[]> = {
  'airport-landing': [
    { id: 'atc', label: 'Wieża ATC' },
    { id: 'threshold', label: 'Próg pasa (Spotter)' },
    { id: 'follow', label: 'Śledzenie podejścia' },
    { id: 'cockpit', label: 'Widok kokpitu' },
  ],
  'seaport-harbor': [
    { id: 'quay', label: 'Zatoka i Dok Statku' },
    { id: 'dock', label: 'Dok 01 (z bliska)' },
    { id: 'approach', label: 'Wejście przez falochron' },
    { id: 'aerial', label: 'Panorama zatoki' },
  ],
  'coral-reef': [
    { id: 'reef', label: 'Rafa Koralowa' },
    { id: 'school', label: 'Ławica ryb' },
    { id: 'diver', label: 'Widok nurka' },
  ],
  'deep-sea': [
    { id: 'sub', label: 'Strefa Żabnicy (Abyss)' },
    { id: 'vent', label: 'Szczelina i Ośmiornice' },
    { id: 'viewport', label: 'Skaner Głębiny (POV)' },
  ],
  savanna: [
    { id: 'waterhole', label: 'Wodopój' },
    { id: 'safari', label: 'Safari 4×4' },
    { id: 'balloon', label: 'Lot balonem' },
  ],
  'garden-park': [
    { id: 'walkway', label: 'Główna panorama' },
    { id: 'alley', label: 'Spacer alejką' },
    { id: 'aerial', label: 'Widok z góry' },
  ],
  'polar-station': [
    { id: 'panorama', label: 'Panorama polarna' },
    { id: 'closeup', label: 'Zbliżenie bazy' },
    { id: 'aerial', label: 'Widok z góry' },
  ],
  cockpit: [
    { id: 'captain', label: 'Fotel kapitana (Dzień)' },
    { id: 'captain-night', label: 'Fotel kapitana (Noc · Bursztyn)' },
    { id: 'copilot', label: 'Drugi pilot' },
    { id: 'blueprint', label: 'Podgląd maszyny 3D' },
  ],
  'ship-deck': [
    { id: 'side', label: 'Lot wzdłuż burty' },
    { id: 'bridge', label: 'Mostek kapitański' },
    { id: 'bow', label: 'Dziób i kurs' },
  ],
};

export const SceneExplorerMode: React.FC<SceneExplorerModeProps> = ({
  target,
  onClose,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const isPlayingRef = useRef(true);
  isPlayingRef.current = isPlaying;

  const [replayNonce, setReplayNonce] = useState(0);

  const [activeCam, setActiveCam] = useState<string>('atc');
  const activeCamRef = useRef<string>('atc');
  activeCamRef.current = activeCam;

  const walkPosRef = useRef<WalkControlState>({ x: 8.2, z: 18 });
  const pressedKeysRef = useRef<Set<string>>(new Set());

  const [orbitOverride, setOrbitOverride] = useState<{ yaw: number; pitch: number; distOffset: number }>({
    yaw: 0,
    pitch: 0,
    distOffset: 0,
  });
  const orbitRef = useRef(orbitOverride);
  orbitRef.current = orbitOverride;

  const [selectedHotspot, setSelectedHotspot] = useState<ExplorerHotspotInfo | null>(null);
  const [hotspotWiki, setHotspotWiki] = useState<SimpleWikiSummary | null>(null);
  const [hotspotWikiLoading, setHotspotWikiLoading] = useState(false);

  useEffect(() => {
    const wikiTitle = selectedHotspot?.wikipediaTitle;
    if (!selectedHotspot || !wikiTitle) {
      setHotspotWiki(null);
      setHotspotWikiLoading(false);
      return;
    }
    let cancelled = false;
    setHotspotWikiLoading(true);
    fetchTopicWikipediaSummary(wikiTitle, selectedHotspot.title, selectedHotspot.details)
      .then((summary) => {
        if (!cancelled) {
          setHotspotWiki(summary);
          setHotspotWikiLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setHotspotWiki(null);
          setHotspotWikiLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedHotspot]);
  const [liveHud, setLiveHud] = useState<{
    phaseLabel: string;
    metric1Label: string;
    metric1Val: string;
    metric2Label: string;
    metric2Val: string;
    metric3Label: string;
    metric3Val: string;
  }>({
    phaseLabel: 'Inicjalizacja',
    metric1Label: 'Wysokość',
    metric1Val: '—',
    metric2Label: 'Prędkość',
    metric2Val: '—',
    metric3Label: 'Pochylenie',
    metric3Val: '—',
  });

  useEffect(() => {
    setSelectedHotspot(null);
    setOrbitOverride({ yaw: 0, pitch: 0, distOffset: 0 });
    walkPosRef.current = { x: 8.2, z: 18 };
    setIsPlaying(true);
    if (target) {
      const firstCam = MODE_CAMERAS[target.mode][0]?.id ?? 'default';
      setActiveCam(firstCam);
      activeCamRef.current = firstCam;
    }
  }, [target]);

  useEffect(() => {
    if (!target || !mountRef.current) return;
    const container = mountRef.current;
    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x040711);
    scene.fog = new THREE.FogExp2(0x040711, target.mode === 'airport-landing' ? 0.0022 : 0.0026);

    const camera = new THREE.PerspectiveCamera(
      target.mode === 'cockpit' ? 62 : 50,
      width / height,
      target.mode === 'cockpit' ? 0.08 : 0.5,
      2000
    );
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    if (target.mode === 'cockpit') {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    let disposed = false;
    const cleanupCallbacks: (() => void)[] = [];

    // Zmienne interakcji myszy + raycaster (zero alokacji w pętli klatek)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const clickableMeshes: THREE.Object3D[] = [];
    const hotspotByMesh = new Map<THREE.Object3D, ExplorerHotspotInfo>();

    const registerHotspot = (obj: THREE.Object3D, info: ExplorerHotspotInfo) => {
      clickableMeshes.push(obj);
      hotspotByMesh.set(obj, info);
    };

    let lastFrameMs = performance.now();

    const builderCtx = {
      scene,
      camera,
      registerHotspot,
      setLiveHud,
      getCamPreset: () => activeCamRef.current,
      getOrbit: () => orbitRef.current,
      getWalkPos: () => walkPosRef.current,
      isDisposed: () => disposed,
      onCleanup: (fn: () => void) => {
        cleanupCallbacks.push(fn);
      },
    };

    let updateSceneFn: (dt: number, elapsed: number) => void;
    if (target.mode === 'airport-landing') {
      updateSceneFn = buildAirportLandingScene(builderCtx, target.airport);
    } else if (target.mode === 'seaport-harbor') {
      updateSceneFn = buildSeaportScene(builderCtx, target.seaport);
    } else if (target.mode === 'coral-reef') {
      updateSceneFn = buildCoralReefScene(builderCtx);
    } else if (target.mode === 'deep-sea') {
      updateSceneFn = buildDeepSeaScene(builderCtx);
    } else if (target.mode === 'savanna') {
      updateSceneFn = buildSavannaScene(builderCtx);
    } else if (target.mode === 'garden-park') {
      updateSceneFn = buildGardenParkScene(builderCtx, target.theme, target.placeName);
    } else if (target.mode === 'polar-station') {
      updateSceneFn = buildPolarScene(builderCtx, target.region, target.placeName);
    } else if (target.mode === 'cockpit') {
      updateSceneFn = buildCockpitScene(builderCtx, target.flight);
    } else {
      updateSceneFn = buildShipDeckScene(builderCtx, target.vessel);
    }

    // Obsługa rozglądania myszą + kliknięcia w obiekty 3D
    let dragging = false;
    let draggedDistance = 0;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (ev: PointerEvent) => {
      dragging = true;
      draggedDistance = 0;
      prevX = ev.clientX;
      prevY = ev.clientY;
    };
    const onPointerMove = (ev: PointerEvent) => {
      if (!dragging) return;
      const dx = ev.clientX - prevX;
      const dy = ev.clientY - prevY;
      prevX = ev.clientX;
      prevY = ev.clientY;
      draggedDistance += Math.hypot(dx, dy);
      const isCockpitSeat = target.mode === 'cockpit' && activeCamRef.current !== 'blueprint';
      const isFreeOrbit = target.mode === 'cockpit' && activeCamRef.current === 'blueprint';
      const maxYaw = isCockpitSeat ? 1.0 : isFreeOrbit ? 100 : 1.6;
      const maxPitch = isCockpitSeat ? 0.65 : 0.8;
      setOrbitOverride((prev) => ({
        ...prev,
        yaw: isFreeOrbit ? prev.yaw + dx * 0.0055 : Math.max(-maxYaw, Math.min(maxYaw, prev.yaw + dx * 0.0055)),
        pitch: Math.max(-maxPitch, Math.min(maxPitch, prev.pitch + dy * 0.0045)),
      }));
    };
    const onPointerUp = (ev: PointerEvent) => {
      dragging = false;
      if (draggedDistance > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, true);
      if (hits.length > 0) {
        let curr: THREE.Object3D | null = hits[0].object;
        while (curr) {
          const hitInfo = hotspotByMesh.get(curr);
          if (hitInfo) {
            setSelectedHotspot(hitInfo);
            break;
          }
          curr = curr.parent;
        }
      }
    };
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      setOrbitOverride((prev) => ({
        ...prev,
        distOffset: Math.max(-35, Math.min(60, prev.distOffset + ev.deltaY * 0.05)),
      }));
    };
    const onResize = () => {
      if (!container) return;
      const w = Math.max(320, container.clientWidth);
      const h = Math.max(240, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    const onKeyDown = (ev: KeyboardEvent) => {
      const k = ev.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        pressedKeysRef.current.add(k);
      }
      if (ev.key === 'Escape') {
        onClose();
      }
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      pressedKeysRef.current.delete(ev.key.toLowerCase());
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    let totalElapsed = 0;
    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastFrameMs) / 1000));
      lastFrameMs = now;

      if (isPlayingRef.current) {
        totalElapsed += dt;
        updateSceneFn(dt, totalElapsed);
      } else {
        updateSceneFn(0, totalElapsed);
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      pressedKeysRef.current.clear();
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      for (const fn of cleanupCallbacks) {
        try {
          fn();
        } catch {
          // ignore
        }
      }
      cleanupCallbacks.length = 0;
      disposeThreeObjectTree(scene);
      renderer.dispose();
      container.innerHTML = '';
    };
  }, [target, replayNonce, onClose]);

  if (!target) return null;

  const modeMeta = (() => {
    switch (target.mode) {
      case 'airport-landing':
        return {
          title: target.airport.name,
          badge: `${target.airport.iata} / ${target.airport.icao}`,
          icon: <PlaneLanding className="w-5 h-5" />,
          replayLabel: 'Powtórz podejście',
          hint: 'Przeciągnij myszą aby się rozejrzeć · Kliknij pas, samolot lub wieżę ATC po szczegóły',
        };
      case 'seaport-harbor':
        return {
          title: target.seaport.name,
          badge: `${target.seaport.locode} · ${target.seaport.portType}`,
          icon: <Anchor className="w-5 h-5" />,
          replayLabel: 'Powtórz wejście',
          hint: 'Przeciągnij myszą aby się rozejrzeć · Kliknij kontenerowiec, nabrzeże, liniowiec lub boje IALA',
        };
      case 'coral-reef':
        return {
          title: 'Wielka Rafa Koralowa — Eksploracja Podwodna 3D',
          badge: 'MORZE KORALOWE · LOKALNE .GLB',
          icon: <Waves className="w-5 h-5" />,
          replayLabel: 'Resetuj widok',
          hint: 'Przeciągnij myszą · Kliknij żółwia, błazenki, skrzydlicę, rozdymkę, ośmiornicę, wieloryba lub koralowce (Wikipedia PL)',
        };
      case 'deep-sea':
        return {
          title: 'Rów Mariański — Głębia Challengera (10 935 m)',
          badge: 'STREFA HADALNA · BIOLUMINESCENCJA .GLB',
          icon: <Compass className="w-5 h-5" />,
          replayLabel: 'Resetuj skan',
          hint: 'Przeciągnij myszą · Kliknij żabnicę głębinową, bioluminescencyjne meduzy, kałamarnicę olbrzymią lub ośmiornicę (Wikipedia PL)',
        };
      case 'savanna':
        return {
          title: 'Sawanna Serengeti — Interaktywne Safari 3D',
          badge: 'TANZANIA · KLIKALNE ZWIERZĘTA',
          icon: <Trees className="w-5 h-5" />,
          replayLabel: 'Resetuj safari',
          hint: 'Kliknij bawoły afrykańskie, stado gazel/impali lub koniowate stepowe, aby otworzyć kartę gatunku',
        };
      case 'garden-park':
        return {
          title:
            target.placeName ||
            (target.theme === 'japanese-garden'
              ? 'Ogród Japoński Kenroku-en 3D'
              : target.theme === 'royal-garden'
                ? 'Ogrody Królewskie Wersalu 3D'
                : 'Park Narodowy — Puszcza Pierwotna 3D'),
          badge:
            target.theme === 'japanese-garden'
              ? 'OGRÓD JAPOŃSKI · INSTANCED .GLB'
              : target.theme === 'royal-garden'
                ? 'OGRÓD KRÓLEWSKI · SYMETRIA'
                : 'PARK NARODOWY · PUSZCZA 3D',
          icon: <Trees className="w-5 h-5" />,
          replayLabel: 'Resetuj kamerę',
          hint:
            target.theme === 'japanese-garden'
              ? 'Kliknij jelenie Sika, psa Shiba Inu, lisa Kitsune, mostek lub staw po szczegóły'
              : target.theme === 'royal-garden'
                ? 'Kliknij królewskie wierzchowce, Basen Apollina lub barokowe szpalery po szczegóły'
                : 'Kliknij jelenia, żubra, sarny, wilka szarego, lisa rudego lub leśny potok po szczegóły',
        };
      case 'polar-station':
        return {
          title:
            target.placeName ||
            (target.region === 'arctic'
              ? 'Arktyka — Obóz Polarny z Igloo 3D (Svalbard)'
              : 'Antarktyda — Polska Stacja Polarna im. H. Arctowskiego'),
          badge:
            target.region === 'arctic'
              ? 'ARKTYKA · LOKALNE IGLOO .GLB'
              : 'ANTARKTYDA · WYSPA KRÓLA JERZEGO',
          icon: <Snowflake className="w-5 h-5" />,
          replayLabel: 'Resetuj kamerę',
          hint:
            target.region === 'arctic'
              ? 'Kliknij igloo (.glb) lub psy zaprzęgowe Husky, aby otworzyć kartę z polskiej Wikipedii'
              : 'Kliknij pawilon stacji im. H. Arctowskiego, latarnię Point Thomas lub skały po kartę z Wikipedii',
        };
      case 'cockpit':
        return {
          title: target.flight
            ? `Kokpit ${target.flight.callsign} (${target.flight.aircraftModel})`
            : 'Kokpit Samolotu & Podgląd Maszyny 3D',
          badge: target.flight
            ? `${target.flight.originHub.code} → ${target.flight.destinationHub.code}`
            : 'GLASS-COCKPIT · MODEL 3D',
          icon: <Plane className="w-5 h-5" />,
          replayLabel: 'Resetuj kamerę',
          hint: 'Przeciągnij myszą aby się rozejrzeć · Przełącz na „Podgląd maszyny 3D” i kliknij kokpit, skrzydła lub kadłub',
        };
      case 'ship-deck':
        return {
          title: target.vessel ? `Rejs 3D — ${target.vessel.name}` : 'Rejs Morski — Podgląd Statku 3D',
          badge: target.vessel ? `AIS ${target.vessel.mmsi} · ${target.vessel.vesselType}` : 'LOKALNY MODEL .GLB · REJS',
          icon: <Ship className="w-5 h-5" />,
          replayLabel: 'Resetuj kamerę',
          hint: 'Przeciągnij myszą aby obracać kamerę · Scroll: zbliżenie · Kliknij statek, eskortę lub boję IALA (Wikipedia PL)',
        };
    }
  })();

  const camerasForMode = MODE_CAMERAS[target.mode];

  return (
    <div className="fixed inset-0 z-50 bg-[#02040b] flex flex-col">
      {/* Płótno Three.js */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Górny HUD Trybu Eksploratora */}
      <header className="relative z-10 m-4 px-5 py-3 rounded-2xl bg-[#070b15]/88 backdrop-blur-xl border border-white/20 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#8052ff]/20 border border-[#8052ff]/50 flex items-center justify-center text-[#ffb829]">
            {modeMeta.icon}
          </div>
          <div>
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.06em] font-semibold text-[#38bdf8]">
              <span>SceneExplorerMode 3D</span>
              <span>·</span>
              <span className="text-[#ffb829]">{modeMeta.badge}</span>
            </div>
            <h2 className="text-lg font-semibold text-white tracking-[-0.02em]">
              {modeMeta.title}
            </h2>
          </div>
        </div>

        {/* Telemetria na żywo */}
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div className="px-3 py-1 rounded-full bg-[#151623] border border-[#38bdf8]/40 text-[#38bdf8] font-semibold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{liveHud.phaseLabel}</span>
          </div>
          <div className="hidden md:flex items-center gap-4 border-l border-white/15 pl-4">
            <div>
              <div className="text-[10px] uppercase text-[#94a3b8]">{liveHud.metric1Label}</div>
              <div className="font-mono font-bold text-white">{liveHud.metric1Val}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#94a3b8]">{liveHud.metric2Label}</div>
              <div className="font-mono font-bold text-[#ffb829]">{liveHud.metric2Val}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase text-[#94a3b8]">{liveHud.metric3Label}</div>
              <div className="font-mono font-bold text-white">{liveHud.metric3Val}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <X className="w-4 h-4" />
            <span>Wróć na glob</span>
          </button>
        </div>
      </header>

      {/* Prawa karta wybranego punktu w scenie (po kliknięciu 3D) */}
      {selectedHotspot && (
        <aside className="relative z-10 ml-auto mr-4 mt-2 w-[360px] max-w-[calc(100vw-32px)] p-4 rounded-2xl bg-[#070b15]/92 backdrop-blur-xl border border-[#ffb829]/45 shadow-2xl space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-[10px] uppercase tracking-[0.05em] font-semibold text-[#ffb829] flex items-center gap-1">
                <Info className="w-3.5 h-3.5" /> Obiekt w Scenie 3D
              </div>
              <h3 className="text-base font-bold text-white mt-0.5">{selectedHotspot.title}</h3>
              <div className="text-xs text-[#38bdf8] font-medium">{selectedHotspot.subtitle}</div>
            </div>
            <button
              type="button"
              onClick={() => setSelectedHotspot(null)}
              className="w-7 h-7 rounded-full bg-white/10 flex items-center justify-center text-white/80 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-xs text-[#cbd5e1] leading-relaxed">{selectedHotspot.details}</p>
          {selectedHotspot.wikipediaTitle && (
            <div className="pt-2.5 border-t border-white/15 space-y-2">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.05em] font-semibold text-[#38bdf8]">
                <span>Wikipedia PL (na żywo)</span>
                {hotspotWikiLoading && <Loader2 className="w-3 h-3 animate-spin text-[#ffb829]" />}
              </div>
              {hotspotWiki?.imageUrl && (
                <img
                  src={hotspotWiki.imageUrl}
                  alt={hotspotWiki.title}
                  className="w-full h-28 object-cover rounded-xl border border-white/10"
                />
              )}
              {hotspotWiki && (
                <>
                  <p className="text-[11.5px] text-[#e2e8f0] leading-relaxed line-clamp-4">
                    {hotspotWiki.extract}
                  </p>
                  <a
                    href={hotspotWiki.articleUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#ffb829] hover:text-white transition-colors"
                  >
                    <span>Czytaj więcej w Wikipedii ({hotspotWiki.title})</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </>
              )}
            </div>
          )}
        </aside>
      )}

      {/* Dolny pasek sterowania kamerami i odtwarzaniem */}
      <footer className="relative z-10 mt-auto m-4 px-4 py-3 rounded-2xl bg-[#070b15]/88 backdrop-blur-xl border border-white/20 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="px-3.5 py-1.5 rounded-full bg-[#8052ff] hover:bg-[#6d3df5] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pauza' : 'Wznów'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(true);
              walkPosRef.current = { x: 8.2, z: 18 };
              setOrbitOverride({ yaw: 0, pitch: 0, distOffset: 0 });
              setReplayNonce((n) => n + 1);
            }}
            className="px-3.5 py-1.5 rounded-full bg-[#151623] hover:bg-[#1e2235] border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#ffb829]" />
            <span>{modeMeta.replayLabel}</span>
          </button>
          <span className="hidden sm:inline text-[11px] text-[#94a3b8] pl-2">
            {modeMeta.hint}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] uppercase tracking-[0.04em] text-[#94a3b8] flex items-center gap-1 mr-1">
            <Camera className="w-3.5 h-3.5 text-[#38bdf8]" /> Kamera:
          </span>
          {camerasForMode.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setActiveCam(c.id);
                setOrbitOverride({ yaw: 0, pitch: 0, distOffset: 0 });
              }}
              className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${activeCam === c.id
                ? 'bg-white text-[#000d10]'
                : 'bg-transparent text-[#cbd5e1] border border-white/20 hover:border-white/50'
                }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
};
