import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Disc3, Eraser, Layers, Play, Recycle, RotateCcw, Shuffle, Sparkles, Sticker, Volume2, VolumeX } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { UserCard } from '../api/types';
import { CamcorderPlayer } from '../components/CamcorderPlayer';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import { WalkoutOverlay } from '../components/WalkoutOverlay';
import {
  buildStickerPlacements,
  CASE_LIST,
  CATALOG_TAPES,
  computeRecycleValue,
  HOLO_META,
  RARITIES,
  RARITY_LIST,
  rollRandomStickers,
  STICKER_LIST,
  TAGS,
  THEME_LIST,
} from '../poc/catalog.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { hasPreReleaseTag } from '../poc/cinemaMeta.js';
import {
  CASSETTE_STYLES,
  CASSETTE_STYLE_LIST,
  getToyOutlinesEnabled,
  setCassetteStyle,
  setToyOutlinesEnabled,
  type CassetteStyleId,
} from '../poc/scene/cassetteStyle.js';
import { getMaterialMode, setMaterialMode } from '../poc/scene/materialFactory.js';
import { sound } from '../poc/sound.js';
import { getActiveTheme, syncThreeThemeDefaults, toggleAppTheme, type AppTheme } from '../styles/theme';
import '../styles/lab.css';

interface LabSticker {
  id: string;
  zone: string;
  x: number;
  y: number;
  rot: number;
  scale: number;
  name?: string;
}

interface LabTape {
  videoId: string;
  num: string;
  title: string;
  shortTitle: string;
  tagline: string;
  creator: string;
  director: string;
  directors: string[];
  year: number;
  runtimeMinutes: number;
  duration: string;
  genres: string[];
  country: string;
  originalLanguage: string;
  certificationFr: string | null;
  cast: string[];
  posterPath: string | null;
  releaseCopies: number;
  weekNumber: number;
  lastWeekScreenings: number;
  lastWeekRank: number | null;
  filmStatus: 'IN_THEATERS' | 'UPCOMING' | 'ARCHIVED';
  pulledBeforeRelease?: boolean;
  releaseDate: string;
  newReleaseDate: string;
  lastShowingDate: string;
  date: string;
  views: number;
  likes: number;
  engagement: string;
  theme: string;
  tag: string;
  rarity: string;
  holo: string;
  isNew: boolean;
  isDup: boolean;
  watched: boolean;
  recycled: boolean;
  revealed: boolean;
  earlyFrom: string;
  serial: string;
  lost: boolean;
  erasedDate: string;
  copiesLeft: number;
  proposedBy: string;
  tradedFrom: string;
  stickers: LabSticker[];
  stickerScaleMult?: number;
  recycleValue: number;
}

interface RarityItem {
  id: string;
  name: string;
  code: string;
  rank: number;
  shellCss: string;
  glowHex: string;
}

interface CaseItem {
  id: string;
  label: string;
  caseLabel: string;
  swatch: string;
}

interface StickerItem {
  id: string;
  name?: string;
  shortLabel: string;
  family?: 'acquis' | 'pari' | 'surcharge' | 'joker';
  poolType?: string;
}

interface ThemeItem {
  id: string;
  name: string;
  fullName: string;
}

const RARITY_MAP = RARITIES as Record<string, RarityItem>;
const RARITY_ITEMS = RARITY_LIST as RarityItem[];
const CASE_MAP = HOLO_META as Record<string, CaseItem>;
const CASE_ITEMS = CASE_LIST as CaseItem[];
const STICKER_ITEMS = STICKER_LIST as StickerItem[];
const THEME_ITEMS = THEME_LIST as ThemeItem[];
const TAG_ITEMS = TAGS as string[];
const rollStickers = rollRandomStickers as (
  forcedCount?: number | null,
  opts?: { reserveSerial?: boolean; reserveEarly?: boolean },
) => LabSticker[];

const EARLY_FROM_OPTIONS = [
  { value: 'C', label: 'C (Common)' },
  { value: 'UC', label: 'UC (Uncommon)' },
  { value: 'R', label: 'R (Rare)' },
  { value: 'E', label: 'E (Epic)' },
  { value: 'L', label: 'L (Legendary)' },
];

const CAMEO_PRESETS = ['OMAR SY', 'LÉA SEYDOUX', 'JEAN-PIERRE DARROUSSIN'] as const;
const AUTEUR_PRESETS = ['Céline Sciamma', 'Jacques Audiard', 'Apichatpong Weerasethakul'] as const;

function createLabTapeFromCatalogIndex(idx: number): LabTape {
  const src = CATALOG_TAPES[idx] || CATALOG_TAPES[0];
  const directors = String(src.director || src.creator || '')
    .split(/\s*·\s*/)
    .map((s) => s.trim())
    .filter(Boolean);
  const tape: LabTape = {
    videoId: src.videoId,
    num: src.num,
    title: src.title,
    shortTitle: src.shortTitle,
    tagline: '',
    creator: src.director || src.creator,
    director: src.director || src.creator,
    directors,
    year: src.year || 2026,
    runtimeMinutes: src.runtimeMinutes || 110,
    duration: src.duration || '1h50',
    genres: Array.isArray(src.genres) ? src.genres : ['DRA'],
    country: src.country || 'FR',
    originalLanguage: src.originalLanguage || 'fr',
    certificationFr: src.certificationFr ?? null,
    cast: Array.isArray(src.cast) ? src.cast : [],
    posterPath: src.posterPath || null,
    releaseCopies: src.releaseCopies ?? 250,
    weekNumber: src.weekNumber ?? 2,
    lastWeekScreenings: src.lastWeekScreenings ?? 4500,
    lastWeekRank: src.lastWeekRank ?? null,
    filmStatus:
      src.filmStatus === 'ARCHIVED'
        ? 'ARCHIVED'
        : src.filmStatus === 'UPCOMING' || src.filmStatus === 'POSTPONED'
          ? 'UPCOMING'
          : 'IN_THEATERS',
    pulledBeforeRelease: Boolean(src.pulledBeforeRelease || src.filmStatus === 'UPCOMING' || src.filmStatus === 'POSTPONED'),
    releaseDate: src.newReleaseDate || src.releaseDate || '2026-12-09',
    newReleaseDate: src.newReleaseDate || '2027-01-14',
    lastShowingDate: src.lastShowingDate || '2026-11-24',
    date: src.date || '2026-11-18',
    views: src.views || 5000000,
    likes: src.likes || 500000,
    engagement: src.engagement || '11.4%',
    theme: src.theme || 'culture',
    tag: src.tag || '#cinema',
    rarity: src.rarity || 'rare',
    holo: src.holo || 'foil',
    isNew: false,
    isDup: Number(src.ownedCopies || 1) >= 2,
    watched: false,
    recycled: false,
    revealed: true,
    earlyFrom: src.earlyFrom || '',
    serial: src.serial || '',
    lost: Boolean(src.lost || src.filmStatus === 'ARCHIVED'),
    erasedDate: src.erasedDate || '24 nov. 2026',
    copiesLeft: 47,
    proposedBy: '',
    tradedFrom: src.tradedFrom || '',
    stickers: (src.stickers || []).map((st) => ({ ...st })) as LabSticker[],
    stickerScaleMult: 1.55,
    recycleValue: 60,
  };
  tape.recycleValue = computeRecycleValue(tape);
  return tape;
}

function createCamembertPresetTape(): LabTape {
  const tape: LabTape = {
    videoId: 'KemlQpBeiJM',
    num: '1613',
    title: 'Camembert',
    shortTitle: 'Camembert',
    tagline: 'Chaque famille a ses règles du jeu.',
    creator: 'Matthieu Rumani · Nicolas Slomka',
    director: 'Matthieu Rumani · Nicolas Slomka',
    directors: ['Matthieu Rumani', 'Nicolas Slomka'],
    year: 2026,
    runtimeMinutes: 92,
    duration: '1h32',
    genres: ['COM'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: 'TP',
    cast: ['Kristin Scott Thomas', 'Alex Lutz', 'Pascale Arbillot'],
    posterPath: '/6SXZREznWh5vAQCcndzRuu2Q3Se.jpg',
    releaseCopies: 412,
    weekNumber: 3,
    lastWeekScreenings: 5260,
    lastWeekRank: 6,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-18',
    newReleaseDate: '2027-01-20',
    lastShowingDate: '2026-11-24',
    date: '18 NOV 2026',
    views: 6950037,
    likes: 812400,
    engagement: '11.7%',
    theme: 'humor',
    tag: '#comédie',
    rarity: 'rare',
    holo: 'none',
    isNew: false,
    isDup: false,
    watched: false,
    recycled: false,
    revealed: true,
    earlyFrom: '',
    serial: '',
    lost: false,
    erasedDate: '24 nov. 2026',
    copiesLeft: 47,
    proposedBy: '',
    tradedFrom: '@Léa',
    stickers: [],
    stickerScaleMult: 1.55,
    recycleValue: 60,
  };
  tape.recycleValue = computeRecycleValue(tape);
  return tape;
}

function createInitialLabTape(): LabTape {
  return createLabTapeFromCatalogIndex(1);
}

function labTapeToUserCard(tape: LabTape): UserCard {
  const holoMap: Record<string, string> = {
    none: 'none',
    foil: 'holo_foil',
    prisma: 'holo_prismatic',
    gold: 'holo_gold',
    glitch: 'holo_glitch',
  };
  const parsedSerial = tape.serial ? Number.parseInt(tape.serial.split('/')[0] || '', 10) : NaN;
  const parsedMax = tape.serial ? Number.parseInt(tape.serial.split('/')[1] || '', 10) : NaN;

  return {
    id: `lab-${tape.num}`,
    video_id: tape.videoId,
    rarity_at_pull: tape.rarity,
    current_rarity: tape.rarity,
    is_early_pull: Boolean(tape.earlyFrom),
    is_lost_media: tape.lost || tape.filmStatus === 'ARCHIVED',
    holo_variant: holoMap[tape.holo] || 'none',
    stickers: tape.stickers,
    edition_id: tape.serial ? 'lab-edition' : null,
    edition_name: tape.serial ? 'Lab Test Edition' : null,
    serial_number: Number.isFinite(parsedSerial) ? parsedSerial : null,
    edition_max_supply: Number.isFinite(parsedMax) ? parsedMax : null,
    locked_by_trade_id: null,
    is_recycled: false,
    pulled_at: '2026-11-18T12:00:00Z',
    watched_at: null,
    traded_from_username: tape.tradedFrom || null,
    recycle_value_shards: tape.recycleValue,
    short: {
      video_id: tape.videoId,
      mm_dv_number: `MM-DV #${tape.num}`,
      channel_id: null,
      channel_title: tape.director,
      clean_title: tape.title,
      theme: tape.theme,
      tag: tape.tag || null,
      status: tape.lost || tape.filmStatus === 'ARCHIVED' ? 'lost_media' : 'active',
      current_rarity: tape.rarity,
      view_count: tape.views,
      like_count: tape.likes,
      comment_count: 14200,
      engagement_rate: 0.117,
      duration_sec: tape.runtimeMinutes * 60,
      published_at: '2026-11-18T12:00:00Z',
      erased_at: tape.lost || tape.filmStatus === 'ARCHIVED' ? tape.lastShowingDate : null,
      copies_left: tape.copiesLeft,
      embed_url: `https://www.youtube.com/embed/${tape.videoId}`,
      thumbnail_url: `https://i.ytimg.com/vi/${tape.videoId}/hqdefault.jpg`,
      poster_path: tape.posterPath,
      tagline: tape.tagline || null,
      origin_country: [tape.country],
      original_language: tape.originalLanguage,
      certification_fr: tape.certificationFr,
      genres: tape.genres,
      cast: tape.cast,
      director: tape.director,
      directors: tape.directors,
      trailer_youtube_key: tape.videoId || null,
      runtime_minutes: tape.runtimeMinutes,
      release_year: tape.year,
      release_copies: tape.releaseCopies,
      week_number: tape.weekNumber,
      last_week_screenings: tape.lastWeekScreenings,
      last_week_rank: tape.lastWeekRank,
      film_status: tape.filmStatus,
      release_date: tape.releaseDate,
      new_release_date: tape.newReleaseDate,
      last_showing_date: tape.lastShowingDate,
    },
  };
}

export function LabPage() {
  const stageRef = useRef<StudioStage3DHandle>(null);
  const sceneReadyRef = useRef(false);
  const pendingBurstRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);

  const [tape, setTape] = useState<LabTape>(() => createInitialLabTape());
  const [selectedFilmIdx, setSelectedFilmIdx] = useState<number>(1);
  const [earlyEnabled, setEarlyEnabled] = useState(false);
  const [earlyFromValue, setEarlyFromValue] = useState('C');
  const [serialEnabled, setSerialEnabled] = useState(false);
  const [serialDraft, setSerialDraft] = useState('042/500');
  const [inspectStage, setInspectStage] = useState<'in_case' | 'transitioning' | 'out_of_case'>('in_case');
  const [lidOpen, setLidOpen] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [vcrExtractOnPlay, setVcrExtractOnPlay] = useState(false);
  const [recycling, setRecycling] = useState(false);
  const [slapping, setSlapping] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [tapeReportFx, setTapeReportFx] = useState<'rerecord' | 'erased' | null>(null);
  const [tapeReportBanner, setTapeReportBanner] = useState<{ text: string; color: string; hold: boolean } | null>(null);
  const [reRecordFrom, setReRecordFrom] = useState<string>('common');
  const [labReducedMotion, setLabReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  );
  const [walkoutDemo, setWalkoutDemo] = useState<{
    card: UserCard;
    pocTape: LabTape;
    isGodPack: boolean;
  } | null>(null);
  const [godWalkoutMode, setGodWalkoutMode] = useState(false);
  const [revealStage, setRevealStage] = useState<{
    step: 'cassette' | 'case' | 'stickers';
    cassetteLabel: string;
    cassetteColor: string;
    caseRevealed: boolean;
    caseLabel: string;
    caseColor: string;
    stickersReached: boolean;
    stickerCount: number;
    stickerLanded: number;
    decorativeLanded: number;
    serialLabel: string | null;
    serialLanded: boolean;
    stickerColor: string;
    stickerRank: number;
  } | null>(null);
  const [harvestBurst, setHarvestBurst] = useState<{ id: number; amount: number; color: string } | null>(null);
  const [stickerPop, setStickerPop] = useState<{ id: number; text: string; color: string } | null>(null);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [stickerFilter, setStickerFilter] = useState<'all' | 'acquis' | 'pari' | 'surcharge' | 'joker'>('all');
  const [cameoName, setCameoName] = useState<string>(CAMEO_PRESETS[1]);
  const [auteurName, setAuteurName] = useState<string>(AUTEUR_PRESETS[0]);
  const [toast, setToast] = useState<string | null>(null);
  const respawnTimerRef = useRef<number | undefined>(undefined);
  const harvestTimerRef = useRef<number | undefined>(undefined);
  const stickerPopTimerRef = useRef<number | undefined>(undefined);
  const recyclingRef = useRef(false);
  recyclingRef.current = recycling || slapping || revealing || Boolean(walkoutDemo) || Boolean(tapeReportFx);

  const tapeRef = useRef(tape);
  tapeRef.current = tape;

  // Keep /lab hidden from search engine indexing during test phases
  useEffect(() => {
    const prevTitle = document.title;
    document.title = 'MemeMasters — 3D Cassette & Case Lab (Test)';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.title = prevTitle;
      meta.remove();
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  useEffect(() => {
    return () => {
      window.clearTimeout(toastTimerRef.current);
      window.clearTimeout(respawnTimerRef.current);
      window.clearTimeout(harvestTimerRef.current);
      window.clearTimeout(stickerPopTimerRef.current);
    };
  }, []);

  const updateTape = useCallback(
    (updater: (prev: LabTape) => LabTape, opts?: { burstRank?: number }) => {
      if (opts?.burstRank !== undefined) {
        pendingBurstRef.current = opts.burstRank;
      }
      setTape((prev) => {
        const next = updater(prev);
        return {
          ...next,
          recycleValue: computeRecycleValue(next),
        };
      });
    },
    [],
  );

  const buildSceneTape = useCallback(
    (src: LabTape): LabTape => ({
      ...src,
      title: src.title || 'Sans titre',
      shortTitle: (src.title || 'Sans titre').slice(0, 22),
      creator: src.director || src.creator || 'Claire Vasseur',
      lost: src.lost || src.filmStatus === 'ARCHIVED',
    }),
    [],
  );

  // Live in-place 3D update (preserves camera orbit, zoom, lid angle, and extraction state)
  useEffect(() => {
    if (!sceneReadyRef.current || recyclingRef.current) return;
    const scene = stageRef.current?.scene;
    if (!scene) return;
    const r = RARITY_MAP[tape.rarity] || RARITY_MAP.common;
    scene.updateCassetteInPlace(buildSceneTape(tape), { rarityGlow: r.glowHex });

    if (pendingBurstRef.current !== null) {
      const rank = pendingBurstRef.current;
      pendingBurstRef.current = null;
      scene.triggerRarityBurst(r.glowHex, Math.max(3, rank));
    }
  }, [buildSceneTape, tape]);

  const [cassetteStyle, setCassetteStyleState] = useState<CassetteStyleId>(() => {
    const param = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('style') : null;
    const initial: CassetteStyleId =
      param && param in CASSETTE_STYLES ? (param as CassetteStyleId) : 'toy_vinyl_crisp';
    setCassetteStyle(initial);
    return initial;
  });
  const [toyOutlines, setToyOutlines] = useState<boolean>(() => getToyOutlinesEnabled());
  const [stageAmbience, setStageAmbience] = useState<'dark' | 'village'>(() =>
    CASSETTE_STYLES[cassetteStyle]?.defaultAmbience ?? 'village',
  );
  const [bobyCompanion, setBobyCompanion] = useState<boolean>(false);

  const cassetteStyleRef = useRef(cassetteStyle);
  cassetteStyleRef.current = cassetteStyle;
  const stageAmbienceRef = useRef(stageAmbience);
  stageAmbienceRef.current = stageAmbience;
  const bobyCompanionRef = useRef(bobyCompanion);
  bobyCompanionRef.current = bobyCompanion;

  // Keep active lab style synced (handles React StrictMode mount/cleanup/remount) and restore theme defaults on real unmount
  useEffect(() => {
    setCassetteStyle(cassetteStyleRef.current);
    return () => {
      syncThreeThemeDefaults(getActiveTheme());
    };
  }, []);

  const handleStageReady = useCallback(
    (scene: StudioScene) => {
      const mountCassette = () => {
        if (stageRef.current?.scene !== scene) return;
        const current = tapeRef.current;
        const r = RARITY_MAP[current.rarity] || RARITY_MAP.common;
        scene.setStageAmbience?.(stageAmbienceRef.current);
        scene.showCassette(buildSceneTape(current), { direction: 0, rarityGlow: r.glowHex });
        if (bobyCompanionRef.current) {
          void scene.setBobyCompanion?.(true);
        }
        sceneReadyRef.current = true;
      };

      if (document.fonts && document.fonts.ready) {
        Promise.race([document.fonts.ready, new Promise((resolve) => window.setTimeout(resolve, 1200))]).then(
          mountCassette,
        );
      } else {
        mountCassette();
      }
    },
    [buildSceneTape],
  );

  const handleSelectCassetteStyle = useCallback(
    (nextStyle: CassetteStyleId) => {
      sound.click(nextStyle === 'retro' ? 0.96 : 1.12);
      setCassetteStyle(nextStyle);
      setCassetteStyleState(nextStyle);
      const cfg = CASSETTE_STYLES[nextStyle];
      setStageAmbience(cfg.defaultAmbience);
      const scene = stageRef.current?.scene;
      if (scene) {
        scene.setStageAmbience?.(cfg.defaultAmbience);
        const current = tapeRef.current;
        const r = RARITY_MAP[current.rarity] || RARITY_MAP.common;
        scene.updateCassetteInPlace(buildSceneTape(current), { rarityGlow: r.glowHex });
      }
      showToast(`STYLE 3D · ${cfg.label.toUpperCase()}`);
    },
    [buildSceneTape, showToast],
  );

  const handleToggleToyOutlines = useCallback(() => {
    const next = setToyOutlinesEnabled(!toyOutlines);
    setToyOutlines(next);
    sound.click(next ? 1.14 : 0.94);
    const scene = stageRef.current?.scene;
    if (scene) {
      const current = tapeRef.current;
      const r = RARITY_MAP[current.rarity] || RARITY_MAP.common;
      scene.updateCassetteInPlace(buildSceneTape(current), { rarityGlow: r.glowHex });
    }
    showToast(`CONTOURS BRUNS · ${next ? 'ON' : 'OFF'}`);
  }, [buildSceneTape, showToast, toyOutlines]);

  const handleToggleStageAmbience = useCallback(() => {
    const next: 'dark' | 'village' = stageAmbience === 'village' ? 'dark' : 'village';
    setStageAmbience(next);
    sound.click(next === 'village' ? 1.1 : 0.95);
    stageRef.current?.scene?.setStageAmbience?.(next);
    showToast(`AMBIANCE · ${next === 'village' ? 'LUMIÈRE VILLAGE' : 'STUDIO SOMBRE'}`);
  }, [showToast, stageAmbience]);

  const handleToggleBobyCompanion = useCallback(() => {
    const next = !bobyCompanion;
    setBobyCompanion(next);
    sound.click(next ? 1.18 : 0.96);
    void stageRef.current?.scene?.setBobyCompanion?.(next);
    showToast(`BOBY À CÔTÉ · ${next ? 'ON' : 'OFF'}`);
  }, [bobyCompanion, showToast]);

  const handleExtractOrPlay = useCallback(async () => {
    const scene = stageRef.current?.scene;
    if (!scene || inspectStage === 'transitioning' || playing) return;

    if (inspectStage === 'in_case') {
      setInspectStage('transitioning');
      setLidOpen(false);
      await scene.extractCassetteFromCase({
        onLidOpen: () => sound.lidOpen(),
        onSlideOut: () => sound.tapeSlide(true),
      });
      setInspectStage('out_of_case');
    } else if (inspectStage === 'out_of_case') {
      if (!String(tapeRef.current.videoId || '').trim()) return;
      setVcrExtractOnPlay(false);
      setPlaying(true);
    }
  }, [inspectStage, playing]);

  const handlePlayVcrDirect = useCallback(() => {
    const scene = stageRef.current?.scene;
    if (!scene || inspectStage === 'transitioning' || playing) return;
    if (!String(tapeRef.current.videoId || '').trim()) return;
    setLidOpen(false);
    setVcrExtractOnPlay(inspectStage === 'in_case');
    setPlaying(true);
  }, [inspectStage, playing]);

  const handlePutBackInCase = useCallback(async () => {
    const scene = stageRef.current?.scene;
    if (!scene || inspectStage !== 'out_of_case' || playing) return;
    setInspectStage('transitioning');
    await scene.putCassetteInCase({
      onSlideIn: () => sound.tapeSlide(false),
      onLidClose: () => sound.lidClose(),
    });
    setLidOpen(false);
    setInspectStage('in_case');
  }, [inspectStage, playing]);

  const handleEjectPlayer = useCallback(() => {
    setPlaying(false);
    setInspectStage('out_of_case');
    updateTape((prev) => ({ ...prev, watched: true, isNew: false }));
  }, [updateTape]);

  const handleFlipBack = useCallback(() => {
    if (inspectStage === 'transitioning') return;
    sound.click(1.1);
    stageRef.current?.scene?.flipCassetteBack();
  }, [inspectStage]);

  const handleToggleLidOrPutBack = useCallback(() => {
    if (inspectStage === 'out_of_case') {
      void handlePutBackInCase();
      return;
    }
    if (inspectStage !== 'in_case') return;
    const opened = stageRef.current?.scene?.toggleLidPeek() ?? false;
    setLidOpen(opened);
    if (opened) sound.lidOpen();
    else sound.lidClose();
  }, [handlePutBackInCase, inspectStage]);

  const handleRecycleDemo = useCallback(async () => {
    const scene = stageRef.current?.scene;
    if (!scene || inspectStage === 'transitioning' || playing || recycling) return;

    window.clearTimeout(respawnTimerRef.current);
    setRecycling(true);
    setInspectStage('transitioning');
    setLidOpen(false);

    const current = tapeRef.current;
    const r = RARITY_MAP[current.rarity] || RARITY_MAP.common;

    await scene.playRecycleAnimation({
      rarityGlow: r.glowHex,
      rarityRank: r.rank,
      shardsAwarded: current.recycleValue,
      onLidOpen: () => sound.lidOpen(),
      onSlideOut: () => sound.tapeSlide(true),
      onStrain: () => sound.recycleStrain(),
      onReelRip: () => sound.reelTear(),
      onShatter: () => sound.tapeSnap(r.rank),
      onHarvest: () => {
        sound.shardHarvest(r.rank);
        window.clearTimeout(harvestTimerRef.current);
        setHarvestBurst({ id: Date.now(), amount: current.recycleValue, color: r.glowHex });
        harvestTimerRef.current = window.setTimeout(() => setHarvestBurst(null), 1300);
        showToast(`REEL HARVESTED · +${current.recycleValue} SPOOLS`);
      },
    });

    // Respawn the configured cassette cleanly after a short beat so you can replay endlessly
    respawnTimerRef.current = window.setTimeout(() => {
      const s = stageRef.current?.scene;
      if (s) {
        const latest = tapeRef.current;
        const latestR = RARITY_MAP[latest.rarity] || RARITY_MAP.common;
        s.showCassette(buildSceneTape(latest), { direction: 1, rarityGlow: latestR.glowHex });
      }
      setInspectStage('in_case');
      setRecycling(false);
    }, 620);
  }, [buildSceneTape, inspectStage, playing, recycling, showToast]);

  const handleSlapDemo = useCallback(async () => {
    const scene = stageRef.current?.scene;
    const current = tapeRef.current;
    if (!scene || inspectStage === 'transitioning' || playing || recycling || slapping) return;
    const hasPreRelease = hasPreReleaseTag(buildSceneTape(current));
    if (current.stickers.length === 0 && !current.serial && !hasPreRelease) {
      showToast('Select at least 1 sticker or enable Serial to preview SLAP FX');
      return;
    }

    setSlapping(true);
    setInspectStage('transitioning');
    setLidOpen(false);

    await scene.playStickerSlapAnimation({
      onStickerEnter: (st) => sound.stickerWhoosh(st.rank),
      onStickerSlap: (st) => {
        sound.stickerSlap(st.rank);
        window.clearTimeout(stickerPopTimerRef.current);
        const text = st.isSerial
          ? `★ LIMITED · ${st.name} ★`
          : `${st.rank >= 4 ? '★ ' : '+ '}STICKER · ${st.name.toUpperCase()}${st.rank >= 4 ? ' ★' : ''}`;
        setStickerPop({
          id: Date.now() + Math.random(),
          text,
          color: st.glowHex,
        });
        stickerPopTimerRef.current = window.setTimeout(() => setStickerPop(null), 1300);
      },
    });

    setInspectStage('in_case');
    setSlapping(false);
  }, [buildSceneTape, inspectStage, playing, recycling, showToast, slapping]);

  const handleRevealDemo = useCallback(
    async (opts?: { startAtCase?: boolean; sourceTape?: LabTape }) => {
      const scene = stageRef.current?.scene;
      const current = opts?.sourceTape ?? tapeRef.current;
      const startAtCase = Boolean(opts?.startAtCase);
      if (!scene || (!startAtCase && (inspectStage === 'transitioning' || playing || recycling || slapping || revealing))) {
        return;
      }

      const r = RARITY_MAP[current.rarity] || RARITY_MAP.common;
      const serialLabel = current.serial ? `No. ${current.serial}` : null;
      const sceneTape = buildSceneTape(current);
      const hasPreRelease = hasPreReleaseTag(sceneTape);
      const hasStickers = current.stickers.length > 0 || Boolean(serialLabel) || hasPreRelease;

      setRevealing(true);
      setInspectStage('transitioning');
      setLidOpen(false);
      setRevealStage({
        step: startAtCase ? 'case' : 'cassette',
        cassetteLabel: r.name,
        cassetteColor: r.glowHex,
        caseRevealed: false,
        caseLabel: '?',
        caseColor: '#DCE6F5',
        stickersReached: false,
        stickerCount: current.stickers.length + (serialLabel ? 1 : 0) + (hasPreRelease ? 1 : 0),
        stickerLanded: 0,
        decorativeLanded: 0,
        serialLabel,
        serialLanded: false,
        stickerColor: '#9EA4B0',
        stickerRank: 0,
      });

      const flashPop = (text: string, color: string) => {
        window.clearTimeout(stickerPopTimerRef.current);
        setStickerPop({ id: Date.now() + Math.random(), text, color });
      };

      if (!startAtCase) {
        scene.showCassette(sceneTape, {
          direction: 0,
          rarityGlow: r.glowHex,
          deferStickers: hasStickers,
          hideCase: true,
        });
      }

      await scene.playThreeStageReveal({
        startAtCase,
        onCassetteStage: (info) => {
        sound.cassetteReveal(info.rank);
        const star = info.rank >= 4;
        flashPop(`${star ? '★ ' : ''}CASSETTE · ${info.name}${star ? ' ★' : ''}`, info.glowHex);
      },
      onCaseApproach: (info) => {
        sound.caseApproach(info.rank, info.holo);
        setRevealStage((prev) =>
          prev
            ? {
                ...prev,
                step: 'case',
                caseRevealed: true,
                caseLabel: info.label,
                caseColor: info.glowHex,
              }
            : prev,
        );
      },
      onCaseClose: (info) => {
        sound.caseClose(info.rank, info.holo);
        const star = info.rank >= 4;
        flashPop(`${star ? '★ ' : ''}CASE · ${info.caseLabel}${star ? ' ★' : ''}`, info.glowHex);
      },
      onStickerStage: ({ count }) => {
        setRevealStage((prev) =>
          prev
            ? {
                ...prev,
                step: 'stickers',
                stickersReached: true,
                stickerCount: count,
              }
            : prev,
        );
      },
      onStickerEnter: (st) => sound.stickerWhoosh(st.rank),
      onStickerSlap: (st) => {
        sound.stickerSlap(st.rank);
        if (st.isSerial) {
          flashPop(`★ LIMITED · ${st.name} ★`, st.glowHex);
        } else {
          const prefix = st.rank >= 4 ? '★ ' : '+ ';
          const suffix = st.rank >= 4 ? ' ★' : '';
          flashPop(`${prefix}STICKER · ${st.name.toUpperCase()}${suffix}`, st.glowHex);
        }
        setRevealStage((prev) =>
          prev
            ? {
                ...prev,
                step: 'stickers',
                stickersReached: true,
                stickerLanded: prev.stickerLanded + 1,
                decorativeLanded: prev.decorativeLanded + (st.isSerial ? 0 : 1),
                serialLanded: prev.serialLanded || Boolean(st.isSerial),
                stickerColor:
                  st.isSerial || st.rank >= prev.stickerRank ? st.glowHex : prev.stickerColor,
                stickerRank: Math.max(prev.stickerRank, st.rank),
              }
            : prev,
        );
      },
    });

    setRevealStage(null);
    setStickerPop(null);
    setInspectStage('in_case');
    setRevealing(false);
  }, [buildSceneTape, inspectStage, playing, recycling, revealing, slapping]);

  const handleWalkoutDemo = useCallback(() => {
    const scene = stageRef.current?.scene;
    if (!scene || inspectStage === 'transitioning' || playing || recycling || slapping || revealing || walkoutDemo || tapeReportFx) {
      return;
    }

    let target = tapeRef.current;
    const curRank = RARITY_MAP[target.rarity]?.rank ?? 0;
    if (curRank < 4) {
      target = {
        ...target,
        rarity: 'legendary',
        recycleValue: computeRecycleValue({ ...target, rarity: 'legendary' }),
      };
      setTape(target);
    }

    const pocTape = buildSceneTape(target);
    const card = labTapeToUserCard(pocTape);
    card.owner_rank = 7;
    card.is_first_pull = true;

    setRevealing(true);
    setInspectStage('transitioning');
    setLidOpen(false);
    setWalkoutDemo({ card, pocTape, isGodPack: godWalkoutMode });
  }, [buildSceneTape, godWalkoutMode, inspectStage, playing, recycling, revealing, slapping, tapeReportFx, walkoutDemo]);

  const handleReRecordDemo = useCallback(async () => {
    const scene = stageRef.current?.scene;
    if (!scene || inspectStage === 'transitioning' || playing || recycling || slapping || revealing || walkoutDemo || tapeReportFx) {
      return;
    }
    const current = tapeRef.current;
    const orderedIds = RARITY_ITEMS.map((r) => r.id);
    const curIdx = Math.max(0, orderedIds.indexOf(current.rarity));
    let fromId = reRecordFrom;
    let toId = current.rarity;
    if (orderedIds.indexOf(fromId) >= curIdx) {
      // Auto-pick a clean multi-level jump (Common -> Rare) if current rarity is Common or <= fromRarity
      if (curIdx === 0) {
        fromId = 'common';
        toId = 'rare';
      } else {
        fromId = orderedIds[Math.max(0, curIdx - 2)];
      }
    }
    const fromMeta = RARITY_MAP[fromId] || RARITY_MAP.common;
    const toMeta = RARITY_MAP[toId] || RARITY_MAP.rare;
    const stampFrom = current.earlyFrom || fromMeta.code;

    setTapeReportFx('rerecord');
    setInspectStage('transitioning');
    setLidOpen(false);
    setTapeReportBanner({ text: fromMeta.name, color: fromMeta.glowHex, hold: false });

    await scene.playReRecordAnimation({
      tape: buildSceneTape(current),
      fromRarity: fromId,
      toRarity: toId,
      earlyFrom: stampFrom,
      reducedMotion: labReducedMotion,
      onRecClick: () => sound.recClick(),
      onPassStart: ({ passIndex, toRarity: passTo }) => {
        const pm = RARITY_MAP[passTo] || toMeta;
        sound.reRecordPass(passIndex, pm.rank);
      },
      onPassReveal: ({ rank }) => {
        sound.cassetteReveal(rank);
      },
      onStampSlap: () => {
        sound.stampSlap('upgraded');
      },
      onStageChange: ({ stage, banner }) => {
        const color =
          stage === 'old'
            ? fromMeta.glowHex
            : stage === 'stamp'
              ? '#3FE08C'
              : toMeta.glowHex;
        setTapeReportBanner({ text: banner, color, hold: stage === 'done' });
      },
    });

    setEarlyEnabled(true);
    setEarlyFromValue(stampFrom);
    updateTape((prev) => ({
      ...prev,
      rarity: toId,
      earlyFrom: stampFrom,
      lost: false,
    }));
    setInspectStage('in_case');
    setTapeReportFx(null);
    window.clearTimeout(stickerPopTimerRef.current);
    stickerPopTimerRef.current = window.setTimeout(() => setTapeReportBanner(null), 2200);
  }, [buildSceneTape, inspectStage, labReducedMotion, playing, reRecordFrom, recycling, revealing, slapping, tapeReportFx, updateTape, walkoutDemo]);

  const handleErasedDemo = useCallback(async () => {
    const scene = stageRef.current?.scene;
    if (!scene || inspectStage === 'transitioning' || playing || recycling || slapping || revealing || walkoutDemo || tapeReportFx) {
      return;
    }
    const current = tapeRef.current;

    setTapeReportFx('erased');
    setInspectStage('transitioning');
    setLidOpen(false);
    setTapeReportBanner({ text: 'SIGNAL LOST', color: '#4E8EFF', hold: false });

    await scene.playErasedAnimation({
      tape: buildSceneTape(current),
      erasedDate: current.erasedDate || '30 NOV 2026',
      copiesLeft: current.copiesLeft,
      reducedMotion: labReducedMotion,
      onSignalLost: () => sound.tapeStaticSnow(0.54),
      onScreechStop: () => sound.tapeScreechStop(),
      onEraserRub: () => sound.eraserRub(4),
      onStampSlap: () => sound.stampSlap('erased'),
      onStageChange: ({ stage, banner }) => {
        const color =
          stage === 'signal_lost'
            ? '#4E8EFF'
            : stage === 'stamp' || stage === 'done'
              ? '#FF5A52'
              : '#E8E6E1';
        setTapeReportBanner({ text: banner, color, hold: stage === 'done' });
      },
    });

    updateTape((prev) => ({ ...prev, lost: true }));
    setInspectStage('in_case');
    setTapeReportFx(null);
    window.clearTimeout(stickerPopTimerRef.current);
    stickerPopTimerRef.current = window.setTimeout(() => setTapeReportBanner(null), 2600);
  }, [buildSceneTape, inspectStage, labReducedMotion, playing, recycling, revealing, slapping, tapeReportFx, updateTape, walkoutDemo]);

  // Keyboard shortcuts (Escape / Enter / Space) outside form fields
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (walkoutDemo) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.key === 'Escape') {
        if (playing) {
          void handleEjectPlayer();
        } else if (inspectStage === 'out_of_case') {
          void handlePutBackInCase();
        }
      } else if ((e.key === 'Enter' || e.key === ' ') && !playing) {
        e.preventDefault();
        void handleExtractOrPlay();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleEjectPlayer, handleExtractOrPlay, handlePutBackInCase, inspectStage, playing, walkoutDemo]);

  const handleToggleSticker = (stickerId: string) => {
    const exists = tape.stickers.some((item) => item.id === stickerId);
    sound.click(exists ? 0.85 : 1.18);
    updateTape((prev) => {
      if (exists) {
        return { ...prev, stickers: prev.stickers.filter((item) => item.id !== stickerId) };
      }
      const nextIds = [...prev.stickers.map((item) => item.id), stickerId];
      const placed = buildStickerPlacements(nextIds, {
        reserveSerial: Boolean(prev.serial),
        reserveEarly: Boolean(prev.earlyFrom),
      }) as LabSticker[];
      const newPlacement = placed.find((p) => p.id === stickerId) || placed[placed.length - 1];
      let combined = [...prev.stickers, newPlacement].filter(Boolean);
      const zones = combined.map((item) => item.zone);
      if (new Set(zones).size !== zones.length) {
        combined = placed;
      }
      return { ...prev, stickers: combined };
    });
  };

  const handleRandomStickerCount = (count: number) => {
    sound.click(1.0 + count * 0.08);
    updateTape((prev) => ({
      ...prev,
      stickers: rollStickers(count, {
        reserveSerial: Boolean(prev.serial),
        reserveEarly: Boolean(prev.earlyFrom),
      }),
    }));
  };

  const handleShufflePositions = () => {
    if (tape.stickers.length === 0) {
      handleRandomStickerCount(2);
      return;
    }
    sound.click(1.22);
    updateTape((prev) => ({
      ...prev,
      stickers: buildStickerPlacements(
        prev.stickers.map((s) => s.id),
        {
          reserveSerial: Boolean(prev.serial),
          reserveEarly: Boolean(prev.earlyFrom),
        },
      ) as LabSticker[],
    }));
  };

  const handleRandomizeAll = () => {
    const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
    const randRarity = pick(RARITY_ITEMS);
    const randCase = pick(CASE_ITEMS);
    const randTheme = pick(THEME_ITEMS);
    const randTag = Math.random() < 0.75 ? pick(TAG_ITEMS) : '';
    const randSerial = Math.random() < 0.35;
    const randEarly = Math.random() < 0.3 && randRarity.rank >= 2;
    const randLost = Math.random() < 0.12;
    const stickerCount = Math.floor(Math.random() * 4);
    const nextSerial = `${String(Math.floor(1 + Math.random() * 499)).padStart(3, '0')}/500`;
    const sampleUsers = ['', '@Thibaut', '@SoraVids', '@Alex99', '@MayaK', '@Camcorder94'];
    const watched = Math.random() < 0.4;

    setSerialEnabled(randSerial);
    if (randSerial) setSerialDraft(nextSerial);
    setEarlyEnabled(randEarly);
    if (randEarly) setEarlyFromValue('C');

    sound.revealChord(randRarity.rank, randRarity.rank >= 5);
    updateTape(
      (prev) => ({
        ...prev,
        rarity: randRarity.id,
        holo: randCase.id,
        theme: randTheme.id,
        tag: randTag,
        serial: randSerial ? nextSerial : '',
        earlyFrom: randEarly ? 'C' : '',
        lost: randLost,
        watched,
        isNew: !watched,
        stickers: rollStickers(stickerCount, {
          reserveSerial: randSerial,
          reserveEarly: randEarly,
        }),
        proposedBy: pick(sampleUsers),
        tradedFrom: Math.random() < 0.4 ? pick(sampleUsers.slice(1)) : '',
      }),
      { burstRank: randRarity.rank },
    );
    showToast(`RANDOM · ${randRarity.name} · ${randCase.label} · ${stickerCount} STICKER${stickerCount > 1 ? 'S' : ''}`);
  };

  const handleMaxCombo = () => {
    setSerialEnabled(true);
    setSerialDraft('001/100');
    setEarlyEnabled(true);
    setEarlyFromValue('C');
    sound.revealChord(6, true);
    updateTape(
      (prev) => ({
        ...prev,
        rarity: 'iconic',
        holo: 'glitch',
        serial: '001/100',
        earlyFrom: 'C',
        lost: false,
        watched: false,
        isNew: true,
        stickers: buildStickerPlacements(['carte_blanche', 'llama', 'cyanotype_auteur'], {
          reserveSerial: true,
          reserveEarly: true,
          auteurName,
        }) as LabSticker[],
        proposedBy: '@Thibaut',
        tradedFrom: '@Founder',
      }),
      { burstRank: 6 },
    );
    showToast('★ ICONIC · GLITCH 1-OF-1 · MAX COMBO ★');
  };

  const activeRarity = RARITY_MAP[tape.rarity] || RARITY_MAP.common;
  const activeCase = CASE_MAP[tape.holo] || CASE_MAP.none;
  const activeStickerIds = useMemo(() => new Set(tape.stickers.map((s) => s.id)), [tape.stickers]);

  const stageBadgeText = useMemo(() => {
    if (revealStage) {
      const parts: string[] = [revealStage.cassetteLabel];
      if (!revealStage.caseRevealed) {
        parts.push('CASSETTE');
      } else {
        parts.push(revealStage.caseLabel);
        if (revealStage.stickersReached && revealStage.stickerLanded > 0) {
          parts.push(`${revealStage.stickerLanded} STICKER${revealStage.stickerLanded > 1 ? 'S' : ''}`);
        }
      }
      return parts.join(' · ');
    }
    const parts: string[] = [activeRarity.name];
    if (inspectStage === 'out_of_case') {
      parts.push('TAPE OUT');
    } else {
      if (activeCase.id !== 'none') parts.push(activeCase.label);
      if (tape.stickers.length > 0) {
        parts.push(`${tape.stickers.length} STICKER${tape.stickers.length > 1 ? 'S' : ''}`);
      }
      if (tape.earlyFrom) parts.push('UPGRADED');
      if (tape.serial) parts.push(`No. ${tape.serial}`);
      if (tape.lost) parts.push('ERASED');
    }
    if (tape.watched) parts.push('WATCHED');
    return parts.join(' · ');
  }, [activeCase.id, activeCase.label, activeRarity.name, inspectStage, revealStage, tape]);

  const isGoldBadge = revealStage
    ? activeRarity.rank >= 4 || (revealStage.caseRevealed && activeCase.id !== 'none')
    : activeRarity.rank >= 4 || activeCase.id !== 'none';
  const playerCard = useMemo(() => labTapeToUserCard(tape), [tape]);

  const [labTheme, setLabTheme] = useState<AppTheme>(() => getActiveTheme());
  const [matMode, setMatMode] = useState<'pbr' | 'toon'>(() => getMaterialMode());

  const handleToggleTheme = () => {
    const next = toggleAppTheme();
    setLabTheme(next);
    setMatMode(getMaterialMode());
    showToast(`THEME · data-theme="${next}"`);
  };

  const handleToggleToon = () => {
    const next = setMaterialMode(matMode === 'pbr' ? 'toon' : 'pbr');
    setMatMode(next);
    showToast(`3D MATERIALS · ${next.toUpperCase()}`);
    if (stageRef.current?.scene) {
      stageRef.current.scene.showCassette(tape, { direction: 0, rarityGlow: activeRarity.glowHex });
    }
  };

  return (
    <div className={`lab-root${walkoutDemo ? ' is-walkout' : ''}`}>
      {walkoutDemo && (
        <WalkoutOverlay
          card={walkoutDemo.card}
          stageRef={stageRef}
          pocTapeOverride={walkoutDemo.pocTape}
          isGodPack={walkoutDemo.isGodPack}
          isFirstIconic={false}
          fastMode={false}
          reducedMotion={false}
          onFinish={(res) => {
            const finishedTape = walkoutDemo.pocTape;
            setWalkoutDemo(null);
            void handleRevealDemo({
              startAtCase: Boolean(res?.has3DCassette),
              sourceTape: finishedTape,
            });
          }}
        />
      )}
      <header className="lab-header">
        <div className="lab-brand-group">
          <Link to="/" className="lab-brand-link" onClick={() => sound.click(0.95)}>
            <h1 className="lab-brand-title">MEMEMASTERS</h1>
            <span className="mm-rec" aria-label="Recording indicator">
              <span className="mm-rec-dot" aria-hidden="true" />
              REC
            </span>
          </Link>
          <span className="lab-title-pill">CASSETTE &amp; CASE LAB · TEST</span>
          <span className="lab-recycle-lcd" aria-live="polite">
            RECYCLE · {tape.recycleValue} SPOOLS · {activeRarity.name}
          </span>
        </div>

        <div className="lab-header-actions">
          <button type="button" className="lab-action-btn" onClick={handleToggleTheme}>
            THÈME: {labTheme.toUpperCase()}
          </button>
          <button type="button" className="lab-action-btn" onClick={handleToggleToon}>
            3D: {matMode.toUpperCase()}
          </button>
          <button type="button" className="lab-action-btn accent" onClick={handleRandomizeAll}>
            <Shuffle size={13} />
            RANDOM
          </button>
          <button type="button" className="lab-action-btn" onClick={handleMaxCombo}>
            <Sparkles size={13} />
            MAX
          </button>
          <button
            type="button"
            className="lab-icon-btn"
            title="Reset 3D camera pose"
            aria-label="Reset 3D camera pose"
            onClick={() => {
              sound.click(1.0);
              stageRef.current?.scene?.resetCassettePose();
            }}
          >
            <RotateCcw size={15} />
          </button>
          <button
            type="button"
            className="lab-icon-btn"
            aria-pressed={sfxEnabled}
            aria-label="Toggle sound effects"
            title="Toggle hardware sound FX"
            onClick={() => {
              const next = !sfxEnabled;
              setSfxEnabled(next);
              sound.setEnabled(next);
              if (next) sound.click(1.1);
            }}
          >
            {sfxEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <Link to="/lab/villageois" className="lab-action-btn" onClick={() => sound.click(1.05)}>
            VILLAGEOIS 3D
          </Link>
          <Link to="/" className="lab-action-btn ghost" onClick={() => sound.click(0.95)}>
            &larr; APP
          </Link>
        </div>
      </header>

      <div className="lab-workspace">
        <main className={`lab-stage-wrap${stageAmbience === 'village' ? ' is-village' : ''}`}>
          <div className="stage-hud-bar lab-hud-bar" aria-live="polite">
            {revealStage ? (
              <div className="stage-reveal-steps">
                <span
                  className={`stage-reveal-pill ${revealStage.step === 'cassette' ? 'active' : 'done'}`}
                  style={{ '--pill-color': revealStage.cassetteColor } as React.CSSProperties}
                >
                  1 · {revealStage.cassetteLabel}
                </span>
                <span
                  className={`stage-reveal-pill ${
                    revealStage.step === 'case' ? 'active' : revealStage.caseRevealed ? 'done' : 'pending'
                  }`}
                  style={{ '--pill-color': revealStage.caseColor } as React.CSSProperties}
                >
                  2 · {revealStage.caseRevealed ? revealStage.caseLabel : 'CASE ?'}
                </span>
                <span
                  className={`stage-reveal-pill ${
                    revealStage.step === 'stickers' && revealStage.stickerCount > 0
                      ? 'active'
                      : revealStage.stickersReached
                        ? 'done'
                        : 'pending'
                  }`}
                  style={{ '--pill-color': revealStage.stickerColor } as React.CSSProperties}
                >
                  3 ·{' '}
                  {!revealStage.stickersReached
                    ? 'STICKERS ?'
                    : revealStage.serialLanded && revealStage.serialLabel
                      ? revealStage.decorativeLanded > 0
                        ? `★ ${revealStage.serialLabel} +${revealStage.decorativeLanded}`
                        : `★ ${revealStage.serialLabel}`
                      : revealStage.stickerCount > 0
                        ? `${revealStage.stickerLanded}/${revealStage.stickerCount} STICKER${revealStage.stickerCount > 1 ? 'S' : ''}`
                        : 'NO STICKER'}
                </span>
              </div>
            ) : (
              <div className={`stage-hud-badge${isGoldBadge ? ' god' : ''}`}>{stageBadgeText}</div>
            )}
          </div>

          <StudioStage3D
            ref={stageRef}
            fullStage
            vcrPlaybackActive={playing}
            reducedMotion={labReducedMotion}
            onReady={handleStageReady}
            onTapObject={(mode) => {
              if (walkoutDemo || mode === 'walkout' || playing) return;
              if (tapeReportFx || mode === 'tape_report') {
                stageRef.current?.scene?.skipActiveTapeReport();
              } else if (revealing || mode === 'revealing') {
                stageRef.current?.scene?.skipActiveReveal();
              } else {
                void handleExtractOrPlay();
              }
            }}
          >
            {playing && (
              <CamcorderPlayer
                card={playerCard}
                scene={stageRef.current?.scene ?? null}
                extractFromCase={vcrExtractOnPlay}
                onEject={handleEjectPlayer}
              />
            )}
          </StudioStage3D>

          <div className="stage-footer-bar lab-footer-bar">
            {tapeReportBanner ? (
              <div className="stage-reveal-footer" aria-live="polite">
                <div
                  key={tapeReportBanner.text}
                  className="stage-callout-pill"
                  style={{ '--harvest-color': tapeReportBanner.color } as React.CSSProperties}
                >
                  {tapeReportBanner.text}
                </div>
                {tapeReportFx && <span className="stage-skip-hint">Tap 3D view to skip</span>}
              </div>
            ) : harvestBurst ? (
              <div
                key={harvestBurst.id}
                className="stage-callout-pill"
                style={{ '--harvest-color': harvestBurst.color } as React.CSSProperties}
                aria-live="polite"
              >
                +{harvestBurst.amount} SPOOLS
              </div>
            ) : revealStage || (slapping && stickerPop) ? (
              <div className="stage-reveal-footer" aria-live="polite">
                {stickerPop ? (
                  <div
                    key={stickerPop.id}
                    className="stage-callout-pill"
                    style={{ '--harvest-color': stickerPop.color } as React.CSSProperties}
                  >
                    {stickerPop.text}
                  </div>
                ) : (
                  <span className="stage-footer-hint">
                    {revealStage?.step === 'cassette'
                      ? '1/3 · Revealing cassette…'
                      : revealStage?.step === 'case'
                        ? '2/3 · Sealing collector case…'
                        : '3/3 · Applying case stickers…'}
                  </span>
                )}
                {revealStage && <span className="stage-skip-hint">Tap 3D view to skip</span>}
              </div>
            ) : (
              <div className="stage-footer-controls">
                <button
                  type="button"
                  disabled={inspectStage === 'transitioning' || recycling || slapping || revealing}
                  title="Flip cassette to view J-card back"
                  onClick={handleFlipBack}
                >
                  FLIP BACK
                </button>
                <button
                  type="button"
                  disabled={inspectStage === 'transitioning' || recycling || slapping || revealing}
                  title={
                    inspectStage === 'out_of_case'
                      ? 'Put cassette back inside its collector case'
                      : 'Crack open transparent jewel-case lid'
                  }
                  onClick={handleToggleLidOrPutBack}
                >
                  {inspectStage === 'out_of_case' ? 'PUT IN CASE' : lidOpen ? 'CLOSE LID' : 'LID'}
                </button>
                <button
                  type="button"
                  disabled={inspectStage === 'transitioning' || recycling || slapping || revealing}
                  title="Preview FUT-style 3D Walkout (Legendary / Mythic / Iconic) → Case → Stickers"
                  onClick={handleWalkoutDemo}
                >
                  <Sparkles size={12} />
                  {walkoutDemo ? 'WALKOUT…' : 'WALKOUT FX'}
                </button>
                <button
                  type="button"
                  disabled={inspectStage === 'transitioning' || recycling || slapping || revealing || Boolean(tapeReportFx)}
                  title="Preview 3-stage pack-opening reveal (Cassette → Case → Stickers)"
                  onClick={() => {
                    void handleRevealDemo();
                  }}
                >
                  <Layers size={12} />
                  {revealing ? 'REVEALING…' : 'REVEAL FX'}
                </button>
                <button
                  type="button"
                  disabled={inspectStage === 'transitioning' || recycling || slapping || revealing || Boolean(tapeReportFx)}
                  title="Preview Tape Report RE-RECORD rarity upgrade animation (§19.6)"
                  onClick={() => {
                    void handleReRecordDemo();
                  }}
                >
                  <Disc3 size={12} />
                  {tapeReportFx === 'rerecord' ? 'RE-RECORDING…' : 'RE-RECORD FX'}
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={inspectStage === 'transitioning' || recycling || slapping || revealing || Boolean(tapeReportFx)}
                  title="Preview Tape Report ERASED Lost Media animation (§19.6)"
                  onClick={() => {
                    void handleErasedDemo();
                  }}
                >
                  <Eraser size={12} />
                  {tapeReportFx === 'erased' ? 'ERASING…' : 'ERASED FX'}
                </button>
                <button
                  type="button"
                  disabled={inspectStage === 'transitioning' || recycling || slapping || revealing || Boolean(tapeReportFx) || tape.stickers.length === 0}
                  title="Preview 3D rarity-scaled sticker slap-on animation"
                  onClick={() => {
                    void handleSlapDemo();
                  }}
                >
                  <Sticker size={12} />
                  {slapping ? 'SLAPPING…' : 'SLAP FX'}
                </button>
                <button
                  type="button"
                  className="danger"
                  disabled={inspectStage === 'transitioning' || recycling || slapping || revealing || Boolean(tapeReportFx)}
                  title="Preview 3D reel-rip & spool recycling animation"
                  onClick={() => {
                    void handleRecycleDemo();
                  }}
                >
                  <Recycle size={12} />
                  {recycling ? 'RECYCLING…' : 'RECYCLE FX'}
                </button>
                <button
                  type="button"
                  className="primary"
                  disabled={!String(tape.videoId || '').trim() || inspectStage === 'transitioning' || recycling || slapping || revealing || playing}
                  title="Lancer la séquence magnétoscope + télé 4:3 (piste D)"
                  onClick={handlePlayVcrDirect}
                >
                  <Play size={12} fill="currentColor" />
                  LECTURE
                </button>
              </div>
            )}
          </div>
        </main>

        <aside className="lab-deck" aria-label="Cassette and case configurator">
          {/* Style 3D — Propositions Style Jouet (cohérent Boby & Villageois) */}
          <fieldset className="lab-section lab-style-section">
            <div className="lab-section-head">
              <legend className="lab-legend">★ STYLE 3D · PROPOSITIONS JOUET</legend>
              <span className="lab-style-badge">
                {CASSETTE_STYLES[cassetteStyle].isToy ? 'DA VILLAGE' : 'DA ORIGINE'}
              </span>
            </div>
            <div className="lab-style-grid" role="group" aria-label="Propositions de style 3D cassette">
              {CASSETTE_STYLE_LIST.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className="lab-style-card"
                  aria-pressed={cassetteStyle === st.id}
                  onClick={() => handleSelectCassetteStyle(st.id)}
                >
                  <span className="lab-style-name">{st.shortLabel}</span>
                </button>
              ))}
            </div>
            <p className="lab-style-tagline">{CASSETTE_STYLES[cassetteStyle].tagline}</p>
            <div className="lab-toggles-row">
              <button
                type="button"
                className="lab-chip"
                aria-pressed={toyOutlines}
                disabled={!CASSETTE_STYLES[cassetteStyle].isToy}
                title="Activer ou désactiver les contours bruns doux (#543728)"
                onClick={handleToggleToyOutlines}
              >
                Contours bruns : {toyOutlines ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                className="lab-chip"
                aria-pressed={stageAmbience === 'village'}
                title="Basculer entre éclairage Village (crème/soleil) et Studio sombre"
                onClick={handleToggleStageAmbience}
              >
                Fond : {stageAmbience === 'village' ? 'Village' : 'Sombre'}
              </button>
              <button
                type="button"
                className="lab-chip"
                aria-pressed={bobyCompanion}
                title="Afficher Boby 3D à côté de la cassette pour comparer la DA"
                onClick={handleToggleBobyCompanion}
              >
                + Boby à côté
              </button>
            </div>
          </fieldset>

          {/* 0. Real 20-Film Test Dataset Selector */}
          <fieldset className="lab-section">
            <div className="lab-section-head">
              <legend className="lab-legend">0 · BASE TEST ({CATALOG_TAPES.length} FILMS RÉELS)</legend>
              <div className="lab-mini-actions">
                <button
                  type="button"
                  className="lab-mini-btn accent"
                  title="Charger Camembert (film de référence piste-d.html)"
                  onClick={() => {
                    const cam = createCamembertPresetTape();
                    setEarlyEnabled(false);
                    setSerialEnabled(false);
                    setTape(cam);
                    sound.click(1.08);
                  }}
                >
                  Camembert (D)
                </button>
                <button
                  type="button"
                  className="lab-mini-btn"
                  title="Film précédent"
                  onClick={() => {
                    const nextIdx = (selectedFilmIdx - 1 + CATALOG_TAPES.length) % CATALOG_TAPES.length;
                    setSelectedFilmIdx(nextIdx);
                    const nextTape = createLabTapeFromCatalogIndex(nextIdx);
                    setEarlyEnabled(Boolean(nextTape.earlyFrom));
                    setSerialEnabled(Boolean(nextTape.serial));
                    setTape(nextTape);
                    sound.click(1.0);
                  }}
                >
                  ◀
                </button>
                <button
                  type="button"
                  className="lab-mini-btn"
                  title="Film suivant"
                  onClick={() => {
                    const nextIdx = (selectedFilmIdx + 1) % CATALOG_TAPES.length;
                    setSelectedFilmIdx(nextIdx);
                    const nextTape = createLabTapeFromCatalogIndex(nextIdx);
                    setEarlyEnabled(Boolean(nextTape.earlyFrom));
                    setSerialEnabled(Boolean(nextTape.serial));
                    setTape(nextTape);
                    sound.click(1.05);
                  }}
                >
                  ▶
                </button>
              </div>
            </div>
            <label className="lab-field" style={{ width: '100%' }}>
              <select
                aria-label="Choisir un film test"
                value={selectedFilmIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSelectedFilmIdx(idx);
                  const nextTape = createLabTapeFromCatalogIndex(idx);
                  setEarlyEnabled(Boolean(nextTape.earlyFrom));
                  setSerialEnabled(Boolean(nextTape.serial));
                  setTape(nextTape);
                  sound.click(1.04);
                }}
              >
                {CATALOG_TAPES.map((f, i) => (
                  <option key={`${f.num}-${i}`} value={i}>
                    {String(i + 1).padStart(2, '0')} · {f.title} ({f.year}) · {(f.genres || []).join('/')} · {f.country}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>

          {/* 1. Cassette Rarity (7 levels) */}
          <fieldset className="lab-section">
            <div className="lab-section-head">
              <legend className="lab-legend">1 · CASSETTE RARITY (COQUE)</legend>
              <button
                type="button"
                className={`lab-mini-btn${godWalkoutMode ? ' accent' : ''}`}
                aria-pressed={godWalkoutMode}
                title="Include 5x Gold Monoliths & God Pack timing during WALKOUT FX"
                onClick={() => {
                  sound.click(1.12);
                  setGodWalkoutMode((v) => !v);
                }}
              >
                ★ GOD PACK WALKOUT: {godWalkoutMode ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="lab-chip-grid">
              {RARITY_ITEMS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="lab-chip"
                  aria-pressed={tape.rarity === r.id}
                  onClick={() => {
                    sound.click(0.9 + r.rank * 0.08);
                    updateTape(
                      (prev) => ({ ...prev, rarity: r.id }),
                      r.rank >= 4 ? { burstRank: r.rank } : undefined,
                    );
                  }}
                >
                  <span className="lab-swatch" style={{ background: r.shellCss }} />
                  <span>
                    {r.code} · {r.name}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>

          {/* 2. Case Type / Finish */}
          <fieldset className="lab-section">
            <legend className="lab-legend">2 · CASE FINISH / TYPE (BOÎTIER)</legend>
            <div className="lab-chip-grid">
              {CASE_ITEMS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className="lab-chip"
                  aria-pressed={tape.holo === c.id}
                  onClick={() => {
                    sound.click(c.id === 'glitch' || c.id === 'gold' ? 1.3 : 1.05);
                    const shouldBurst = c.id === 'glitch' || c.id === 'gold' || c.id === 'prisma';
                    updateTape(
                      (prev) => ({ ...prev, holo: c.id }),
                      shouldBurst ? { burstRank: Math.max(4, activeRarity.rank) } : undefined,
                    );
                  }}
                >
                  <span className="lab-swatch" style={{ background: c.swatch }} />
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
          </fieldset>

          {/* 3. Random / Seasonal / Retro Stickers on Case Lid */}
          <fieldset className="lab-section">
            <div className="lab-section-head">
              <legend className="lab-legend">3 · CASE STICKERS (SAFE ZONES)</legend>
              <div className="lab-mini-actions">
                {[0, 1, 2, 3].map((count) => (
                  <button
                    key={count}
                    type="button"
                    className="lab-mini-btn"
                    title={count === 0 ? 'Clear stickers' : `Roll ${count} random sticker${count > 1 ? 's' : ''}`}
                    onClick={() => handleRandomStickerCount(count)}
                  >
                    {count}
                  </button>
                ))}
                <button
                  type="button"
                  className="lab-mini-btn accent"
                  title="Re-roll sticker positions & angles"
                  onClick={handleShufflePositions}
                >
                  ↺ POS
                </button>
              </div>
            </div>
            <div className="lab-toggles-row" role="group" aria-label="Sticker size preview">
              {[
                { label: 'S · ×1.0', val: 1.0 },
                { label: 'M · ×1.32', val: 1.32 },
                { label: 'L · ×1.55', val: 1.55 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  className="lab-chip"
                  aria-pressed={(tape.stickerScaleMult ?? 1.55) === opt.val}
                  onClick={() => {
                    sound.click(1.0 + opt.val * 0.1);
                    updateTape((prev) => ({ ...prev, stickerScaleMult: opt.val }));
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="lab-toggles-row" role="group" aria-label="Sticker family filter">
              {(
                [
                  { id: 'all', label: `ALL (${STICKER_ITEMS.filter((s) => s.poolType === 'permanent').length})` },
                  { id: 'acquis', label: 'ACQUIS' },
                  { id: 'pari', label: 'PARI' },
                  { id: 'surcharge', label: 'SURCHARGE' },
                  { id: 'joker', label: 'JOKER' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  className="lab-chip"
                  aria-pressed={stickerFilter === tab.id}
                  onClick={() => {
                    sound.click(1.04);
                    setStickerFilter(tab.id);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="lab-chip-grid">
              {STICKER_ITEMS.filter((s) => {
                if (s.poolType !== 'permanent') return false;
                if (stickerFilter === 'all') return true;
                return s.family === stickerFilter;
              }).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="lab-chip"
                  aria-pressed={activeStickerIds.has(s.id)}
                  onClick={() => handleToggleSticker(s.id)}
                >
                  {s.shortLabel}
                </button>
              ))}
            </div>
            <div className="lab-toggles-row" role="group" aria-label="Caméo name length test">
              {CAMEO_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="lab-chip"
                  aria-pressed={cameoName === n}
                  onClick={() => {
                    sound.click(1.02);
                    setCameoName(n);
                    updateTape((prev) => {
                      const has = prev.stickers.some((st) => st.id === 'marquee_cameo');
                      const nextStickers = has
                        ? prev.stickers.map((st) => (st.id === 'marquee_cameo' ? { ...st, name: n } : st))
                        : [
                            ...prev.stickers.slice(0, 2),
                            ...(buildStickerPlacements(['marquee_cameo'], { cameoName: n }) as LabSticker[]),
                          ];
                      return { ...prev, stickers: nextStickers };
                    });
                  }}
                >
                  💡 {n}
                </button>
              ))}
            </div>
            <div className="lab-toggles-row" role="group" aria-label="Un film de… name length test">
              {AUTEUR_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="lab-chip"
                  aria-pressed={auteurName === n}
                  onClick={() => {
                    sound.click(1.02);
                    setAuteurName(n);
                    updateTape((prev) => {
                      const has = prev.stickers.some((st) => st.id === 'cyanotype_auteur');
                      const nextStickers = has
                        ? prev.stickers.map((st) => (st.id === 'cyanotype_auteur' ? { ...st, name: n } : st))
                        : [
                            ...prev.stickers.slice(0, 2),
                            ...(buildStickerPlacements(['cyanotype_auteur'], { auteurName: n }) as LabSticker[]),
                          ];
                      return { ...prev, stickers: nextStickers };
                    });
                  }}
                >
                  🎬 {n}
                </button>
              ))}
            </div>
          </fieldset>

          {/* 4. Film Statuses & Mechanical Stamps */}
          <fieldset className="lab-section">
            <div className="lab-section-head">
              <legend className="lab-legend">4 · STATUT FILM &amp; TAMPONS</legend>
              <button
                type="button"
                className={`lab-mini-btn${labReducedMotion ? ' accent' : ''}`}
                aria-pressed={labReducedMotion}
                title="Test short reduced-motion version of animations"
                onClick={() => {
                  sound.click(1.06);
                  setLabReducedMotion((v) => !v);
                }}
              >
                REDUCE MOTION: {labReducedMotion ? 'ON' : 'OFF'}
              </button>
            </div>
            <div className="lab-toggles-row" role="group" aria-label="Film status presets">
              {(
                [
                  { id: 'IN_THEATERS', label: 'EN SALLE' },
                  { id: 'UPCOMING', label: 'À VENIR (FUTUR)' },
                  { id: 'ARCHIVED', label: 'DERNIÈRE SÉANCE' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className={`lab-chip${st.id === 'ARCHIVED' ? ' danger' : ''}`}
                  aria-pressed={tape.filmStatus === st.id}
                  onClick={() => {
                    sound.click(st.id === 'ARCHIVED' ? 0.78 : 1.05);
                    updateTape((prev) => ({
                      ...prev,
                      filmStatus: st.id,
                      lost: st.id === 'ARCHIVED',
                      // Moving to UPCOMING sticks the orange pre-release tag; once stuck it stays even when EN SALLE!
                      pulledBeforeRelease: st.id === 'UPCOMING' ? true : prev.pulledBeforeRelease,
                    }));
                  }}
                >
                  {st.label}
                </button>
              ))}
            </div>
            <div className="lab-toggles-row">
              <button
                type="button"
                className="lab-chip"
                aria-pressed={Boolean(tape.pulledBeforeRelease || tape.filmStatus === 'UPCOMING')}
                title="Marqueur permanent : tiré avant la date de sortie officielle (reste collé sur la case)"
                onClick={() => {
                  sound.click(1.08);
                  updateTape((prev) => ({
                    ...prev,
                    pulledBeforeRelease: !prev.pulledBeforeRelease,
                  }));
                }}
              >
                🏷 AVANT-SORTIE
              </button>
              <button
                type="button"
                className="lab-chip"
                aria-pressed={earlyEnabled}
                onClick={() => {
                  const next = !earlyEnabled;
                  setEarlyEnabled(next);
                  sound.click(1.1);
                  updateTape((prev) => ({
                    ...prev,
                    earlyFrom: next ? earlyFromValue : '',
                  }));
                }}
              >
                UPGRADED
              </button>
              <button
                type="button"
                className="lab-chip"
                aria-pressed={serialEnabled}
                onClick={() => {
                  const next = !serialEnabled;
                  setSerialEnabled(next);
                  sound.click(1.15);
                  updateTape((prev) => ({
                    ...prev,
                    serial: next ? serialDraft.trim() || '042/500' : '',
                  }));
                }}
              >
                SÉRIE No.
              </button>
            </div>

            <div className="lab-inline-fields">
              <label className={`lab-field${earlyEnabled ? '' : ' disabled'}`}>
                <span>WAS RARITY</span>
                <select
                  value={earlyFromValue}
                  disabled={!earlyEnabled}
                  onChange={(e) => {
                    const val = e.target.value;
                    setEarlyFromValue(val);
                    if (earlyEnabled) {
                      updateTape((prev) => ({ ...prev, earlyFrom: val }));
                    }
                  }}
                >
                  {EARLY_FROM_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className={`lab-field${serialEnabled ? '' : ' disabled'}`}>
                <span>SERIAL No.</span>
                <input
                  type="text"
                  maxLength={12}
                  placeholder="042/500"
                  disabled={!serialEnabled}
                  value={serialDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSerialDraft(val);
                    if (serialEnabled) {
                      updateTape((prev) => ({ ...prev, serial: val.trim() }));
                    }
                  }}
                />
              </label>
            </div>

            <div className="lab-inline-fields">
              <label className="lab-field">
                <span>RE-RECORD FROM</span>
                <select
                  value={reRecordFrom}
                  onChange={(e) => {
                    sound.click(1.0);
                    setReRecordFrom(e.target.value);
                  }}
                >
                  {RARITY_ITEMS.slice(0, -1).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.code} · {r.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="lab-field">
                <span>ERASED DATE</span>
                <input
                  type="text"
                  maxLength={16}
                  placeholder="30 NOV 2026"
                  value={tape.erasedDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    updateTape((prev) => ({ ...prev, erasedDate: val }));
                  }}
                />
              </label>

              <label className="lab-field">
                <span>COPIES LEFT</span>
                <input
                  type="number"
                  min={0}
                  max={999999}
                  value={tape.copiesLeft}
                  onChange={(e) => {
                    const n = Math.max(0, Number.parseInt(e.target.value || '0', 10) || 0);
                    updateTape((prev) => ({ ...prev, copiesLeft: n }));
                  }}
                />
              </label>
            </div>
          </fieldset>

          {/* 5. Identity & Back J-Card Handwritten Provenance */}
          <fieldset className="lab-section">
            <div className="lab-section-head">
              <legend className="lab-legend">5 · IDENTITÉ &amp; STICKER DORSAL (VERSO)</legend>
              <button type="button" className="lab-mini-btn accent" onClick={handleFlipBack}>
                VOIR DOS ↻
              </button>
            </div>

            <div className="lab-inline-fields">
              <label className="lab-field">
                <span>ARCHÉTYPE</span>
                <select
                  value={tape.theme}
                  onChange={(e) => {
                    sound.click(1.0);
                    const val = e.target.value;
                    updateTape((prev) => ({ ...prev, theme: val }));
                  }}
                >
                  {THEME_ITEMS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.fullName})
                    </option>
                  ))}
                </select>
              </label>

              <label className="lab-field">
                <span>#TAG (MAX 1)</span>
                <select
                  value={tape.tag}
                  onChange={(e) => {
                    sound.click(1.0);
                    const val = e.target.value;
                    updateTape((prev) => ({ ...prev, tag: val }));
                  }}
                >
                  <option value="">— Aucun tag —</option>
                  {TAG_ITEMS.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="lab-inline-fields">
              <label className="lab-field">
                <span>TITRE (FEUTRE)</span>
                <input
                  type="text"
                  maxLength={42}
                  value={tape.title}
                  onChange={(e) => {
                    const raw = e.target.value;
                    updateTape((prev) => ({
                      ...prev,
                      title: raw,
                      shortTitle: (raw || 'untitled tape').slice(0, 22),
                    }));
                  }}
                />
              </label>

              <label className="lab-field">
                <span>RÉALISATION</span>
                <input
                  type="text"
                  maxLength={64}
                  value={tape.director}
                  onChange={(e) => {
                    const raw = e.target.value;
                    const list = raw
                      .split(/\s*[·•,]\s*/)
                      .map((x) => x.trim())
                      .filter(Boolean);
                    updateTape((prev) => ({ ...prev, director: raw, creator: raw, directors: list }));
                  }}
                />
              </label>
            </div>

            <div className="lab-inline-fields">
              <label className="lab-field">
                <span>ACCROCHE (TAGLINE)</span>
                <input
                  type="text"
                  maxLength={96}
                  placeholder="Vide = ligne retirée"
                  value={tape.tagline}
                  onChange={(e) => {
                    const raw = e.target.value;
                    updateTape((prev) => ({ ...prev, tagline: raw }));
                  }}
                />
              </label>

              <label className="lab-field">
                <span>STATUT FILM</span>
                <select
                  value={tape.filmStatus}
                  onChange={(e) => {
                    sound.click(1.0);
                    const st = e.target.value as LabTape['filmStatus'];
                    updateTape((prev) => ({
                      ...prev,
                      filmStatus: st,
                      lost: st === 'ARCHIVED',
                      pulledBeforeRelease: st === 'UPCOMING' ? true : prev.pulledBeforeRelease,
                    }));
                  }}
                >
                  <option value="IN_THEATERS">En salle</option>
                  <option value="UPCOMING">Sortie à venir (futur)</option>
                  <option value="ARCHIVED">Archivé (Dernière séance)</option>
                </select>
              </label>
              <label className="lab-field">
                <span>DATE SORTIE (STICKER ORANGE)</span>
                <input
                  type="date"
                  value={tape.releaseDate || '2026-12-09'}
                  onChange={(e) => {
                    const nextDate = e.target.value;
                    updateTape((prev) => ({
                      ...prev,
                      releaseDate: nextDate,
                      newReleaseDate: '',
                    }));
                  }}
                />
              </label>
            </div>

            <div className="lab-inline-fields">
              <label className="lab-field">
                <span>AFFICHE</span>
                <select
                  value={
                    !tape.posterPath
                      ? 'none'
                      : tape.posterPath === '/6SXZREznWh5vAQCcndzRuu2Q3Se.jpg'
                        ? 'camembert'
                        : 'current'
                  }
                  onChange={(e) => {
                    sound.click(1.0);
                    const mode = e.target.value;
                    if (mode === 'none') {
                      updateTape((prev) => ({ ...prev, posterPath: null }));
                    } else if (mode === 'camembert') {
                      updateTape((prev) => ({ ...prev, posterPath: '/6SXZREznWh5vAQCcndzRuu2Q3Se.jpg' }));
                    } else {
                      const src = CATALOG_TAPES[selectedFilmIdx] || CATALOG_TAPES[0];
                      updateTape((prev) => ({ ...prev, posterPath: src.posterPath || null }));
                    }
                  }}
                >
                  <option value="current">Film sélectionné</option>
                  <option value="camembert">Camembert (TMDB w500 FR)</option>
                  <option value="none">Absente (repli genre + titre)</option>
                </select>
              </label>

              <label className="lab-field">
                <span>ÉCHANGÉ AVEC (DOS MANUSCRIT)</span>
                <input
                  type="text"
                  maxLength={24}
                  placeholder="@Ami (vide = aucun)"
                  value={tape.tradedFrom}
                  onChange={(e) => {
                    const raw = e.target.value;
                    updateTape((prev) => ({ ...prev, tradedFrom: raw.trim() }));
                  }}
                />
              </label>
            </div>
          </fieldset>
        </aside>
      </div>

      {toast && (
        <div className="lab-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
