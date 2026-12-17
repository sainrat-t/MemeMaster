/**
 * MemeMasters POC Catalog, 7-Tier Manifeste Rarities, Case Types & Random Sticker Engine
 *
 * Design architecture (MANIFESTE_GAME_DESIGN.md):
 *  - Cassette = Rarity shell color (7 tiers) + Short identity + NEW/WATCHED physical cues
 *  - Case     = Explicit material/shader finish (NO redundant "FOIL CASE" text sticker)
 *               + Collector / Seasonal / Retro random stickers in safe zones
 *               + Back J-Card (stats, #tag, handwritten provenance — NO barcode)
 *  - Booster  = 5-Pack sorted in ASCENDING rarity order (suspense climax last)
 */

export const RARITIES = {
  common: {
    id: 'common',
    name: 'COMMON',
    code: 'C',
    rank: 0,
    shellHex: '#7A808A',
    shellCss: 'rgba(120, 124, 132, 0.88)',
    glowHex: '#9EA4B0',
    lightShell: false,
    metallic: false,
    transparent: false,
    opacity: 1.0,
    recycleBase: 10,
  },
  uncommon: {
    id: 'uncommon',
    name: 'UNCOMMON',
    code: 'UC',
    rank: 1,
    shellHex: '#24B46A',
    shellCss: 'rgba(36, 180, 106, 0.84)',
    glowHex: '#3FE08C',
    lightShell: false,
    metallic: false,
    transparent: true,
    opacity: 0.88,
    recycleBase: 25,
  },
  rare: {
    id: 'rare',
    name: 'RARE',
    code: 'R',
    rank: 2,
    shellHex: '#2F6FFF',
    shellCss: 'rgba(47, 111, 255, 0.82)',
    glowHex: '#4E8EFF',
    lightShell: false,
    metallic: false,
    transparent: true,
    opacity: 0.9,
    recycleBase: 60,
  },
  epic: {
    id: 'epic',
    name: 'EPIC',
    code: 'E',
    rank: 3,
    shellHex: '#9352FF',
    shellCss: 'rgba(147, 82, 255, 0.82)',
    glowHex: '#B27AFF',
    lightShell: false,
    metallic: false,
    transparent: true,
    opacity: 0.9,
    recycleBase: 150,
  },
  legendary: {
    id: 'legendary',
    name: 'LEGENDARY',
    code: 'L',
    rank: 4,
    shellHex: '#E7C256',
    shellCss: 'linear-gradient(135deg, #8C6A2E 0%, #F4DC97 42%, #A8823A 62%, #E9CB7E 100%)',
    glowHex: '#FFD43B',
    lightShell: true,
    metallic: true,
    transparent: false,
    opacity: 1.0,
    recycleBase: 400,
  },
  mythic: {
    id: 'mythic',
    name: 'MYTHIC',
    code: 'M',
    rank: 5,
    shellHex: '#FF2E5B',
    shellCss: 'linear-gradient(135deg, #A31036 0%, #FF2E5B 45%, #FF6B9D 75%, #C9184A 100%)',
    glowHex: '#FF4D79',
    lightShell: false,
    metallic: false,
    transparent: true,
    opacity: 0.92,
    recycleBase: 1000,
  },
  iconic: {
    id: 'iconic',
    name: 'ICONIC',
    code: 'I',
    rank: 6,
    shellHex: '#FAF8F2',
    shellCss: 'linear-gradient(135deg, #FFFFFF 0%, #F7F1E1 35%, #FFFDF9 65%, #EAD8A8 100%)',
    glowHex: '#FFF8DF',
    lightShell: true,
    metallic: true,
    pearlGold: true,
    transparent: false,
    opacity: 1.0,
    recycleBase: 2500,
  },
};

export const RARITY_LIST = Object.values(RARITIES);

/** 8 Official Archetypes from MANIFESTE_GAME_DESIGN.md §2.1 */
export const THEMES = {
  humor:   { id: 'humor',   name: 'HUMOR',   fullName: 'Humor & Comedy',           color: '#C98F00' },
  gaming:  { id: 'gaming',  name: 'GAMING',  fullName: 'Gaming & Esports',         color: '#7A4FE0' },
  sports:  { id: 'sports',  name: 'SPORTS',  fullName: 'Sports & Fitness',         color: '#D63C3C' },
  science: { id: 'science', name: 'SCIENCE', fullName: 'Science & Tech',           color: '#1C8FA8' },
  animals: { id: 'animals', name: 'ANIMALS', fullName: 'Animals & Nature',         color: '#2FA85A' },
  music:   { id: 'music',   name: 'MUSIC',   fullName: 'Music & Performance',      color: '#C93D8C' },
  irl:     { id: 'irl',     name: 'IRL/DIY', fullName: 'IRL Skills & DIY',         color: '#D06A12' },
  culture: { id: 'culture', name: 'CULTURE', fullName: 'Culture, Stories & Facts', color: '#4F5BD5' },
};

export const THEME_LIST = Object.values(THEMES);

/** 11 Authorized Micro-Tags from MANIFESTE_GAME_DESIGN.md §2.2 (max 1 tag per card) */
export const TAGS = [
  '#fail',
  '#pov',
  '#trend',
  '#challenge',
  '#tutorial',
  '#storytime',
  '#plot_twist',
  '#satisfying',
  '#wholesome',
  '#nostalgia',
  '#dark_humor',
];

/**
 * Case Finishes & Event Alternatives (MANIFESTE §4)
 * Rendered explicitly by 3D materials & shaders — ZERO redundant "FOIL CASE" text stickers!
 */
export const HOLO_META = {
  none:      { id: 'none',      label: 'STANDARD',  caseLabel: 'STANDARD CRYSTAL', mult: 1.0,  tier: 'core',  swatch: '#DCE6F5' },
  foil:      { id: 'foil',      label: 'FOIL',      caseLabel: 'CHROME FOIL',      mult: 1.5,  tier: 'core',  swatch: '#CBD5E1' },
  prisma:    { id: 'prisma',    label: 'PRISMA',    caseLabel: 'PRISMATIC HOLO',   mult: 2.5,  tier: 'core',  swatch: 'linear-gradient(135deg,#ff9a9e,#fad0c4,#a1c4fd,#c2e9fb)' },
  gold:      { id: 'gold',      label: 'GOLD 24K',  caseLabel: '24K GOLD METAL',   mult: 5.0,  tier: 'core',  swatch: '#E8C254' },
  glitch:    { id: 'glitch',    label: 'GLITCH',    caseLabel: 'GLITCH 1-OF-1',    mult: 10.0, tier: 'core',  swatch: 'linear-gradient(135deg,#00f5d4,#141518,#ff006e)' },
  halloween: { id: 'halloween', label: 'HALLOWEEN', caseLabel: 'DARK CURSED',      mult: 3.0,  tier: 'event', swatch: 'linear-gradient(135deg,#2b1055,#ff6b00)' },
  winter:    { id: 'winter',    label: 'WINTER',    caseLabel: 'FROSTED ICE',      mult: 3.0,  tier: 'event', swatch: 'linear-gradient(135deg,#b8f2ff,#e6f9ff)' },
  neon90s:   { id: 'neon90s',   label: 'NEON 90s',  caseLabel: 'ATOMIC CLEAR',     mult: 2.0,  tier: 'event', swatch: 'linear-gradient(135deg,#39ff14,#00e5ff)' },
};

export const CASE_LIST = Object.values(HOLO_META);

/**
 * Collector, Seasonal & Retro Stickers pasted directly on the OUTER CASE LID.
 * Each sticker adds cosmetic rarity & Shards bonus, placed in safe zones with random jitter & rotation!
 */
export const STICKER_CATALOG = {
  halloween: {
    id: 'halloween',
    name: 'Halloween',
    shortLabel: '🎃 HALLOWEEN',
    category: 'seasonal',
    rarity: 'rare',
    shardBonus: 0.25,
  },
  winter: {
    id: 'winter',
    name: 'Winter Drop',
    shortLabel: '❄ WINTER',
    category: 'seasonal',
    rarity: 'epic',
    shardBonus: 0.35,
  },
  summer: {
    id: 'summer',
    name: 'Summer Heat',
    shortLabel: '☀ SUMMER',
    category: 'seasonal',
    rarity: 'rare',
    shardBonus: 0.25,
  },
  sakura: {
    id: 'sakura',
    name: 'Sakura Spring',
    shortLabel: '🌸 SAKURA',
    category: 'seasonal',
    rarity: 'epic',
    shardBonus: 0.35,
  },
  rewind: {
    id: 'rewind',
    name: 'Be Kind Rewind',
    shortLabel: '⏪ REWIND',
    category: 'retro',
    rarity: 'common',
    shardBonus: 0.1,
  },
  staff_pick: {
    id: 'staff_pick',
    name: 'Staff Pick',
    shortLabel: '★ STAFF PICK',
    category: 'retro',
    rarity: 'rare',
    shardBonus: 0.2,
  },
  price_tag: {
    id: 'price_tag',
    name: 'Rental $2.99',
    shortLabel: '🏷 $2.99',
    category: 'retro',
    rarity: 'common',
    shardBonus: 0.1,
  },
  hifi: {
    id: 'hifi',
    name: 'Hi-Fi Stereo',
    shortLabel: '◈ HI-FI HQ',
    category: 'retro',
    rarity: 'common',
    shardBonus: 0.1,
  },
  certified: {
    id: 'certified',
    name: 'Certified Classic',
    shortLabel: '🏅 CERTIFIED',
    category: 'prestige',
    rarity: 'legendary',
    shardBonus: 0.5,
  },
  day_one: {
    id: 'day_one',
    name: 'Day One',
    shortLabel: '⚡ DAY ONE',
    category: 'event',
    rarity: 'legendary',
    shardBonus: 0.6,
  },
  god_pull: {
    id: 'god_pull',
    name: 'God Pack Pull',
    shortLabel: '🌈 GOD PULL',
    category: 'prestige',
    rarity: 'legendary',
    shardBonus: 0.75,
  },
  viral_alert: {
    id: 'viral_alert',
    name: 'Viral Alert',
    shortLabel: '⚠ VIRAL',
    category: 'retro',
    rarity: 'rare',
    shardBonus: 0.2,
  },
};

export const STICKER_LIST = Object.values(STICKER_CATALOG);

/**
 * Safe placement zones on the 768×1152 outer case lid.
 * Engineered to NEVER obscure the handwritten paper label (y: 225..650) or reel window (x: 145..625, y: 690..915).
 */
export const STICKER_SAFE_ZONES = [
  { id: 'top_left',     cx: 162, cy: 118, jx: 28, jy: 18, rotMin: -0.22, rotMax: 0.14 },
  { id: 'top_right',    cx: 606, cy: 118, jx: 28, jy: 18, rotMin: -0.14, rotMax: 0.22 },
  { id: 'bottom_left',  cx: 170, cy: 1018, jx: 30, jy: 22, rotMin: -0.18, rotMax: 0.16 },
  { id: 'bottom_right', cx: 598, cy: 1018, jx: 30, jy: 22, rotMin: -0.16, rotMax: 0.18 },
  { id: 'mid_left',     cx: 96,  cy: 795, jx: 12, jy: 36, rotMin: -0.24, rotMax: 0.18 },
  { id: 'mid_right',    cx: 672, cy: 795, jx: 12, jy: 36, rotMin: -0.18, rotMax: 0.24 },
  { id: 'top_center',   cx: 384, cy: 106, jx: 36, jy: 14, rotMin: -0.09, rotMax: 0.09 },
];

/**
 * Assigns randomized (yet visually balanced & non-overlapping) safe-zone placements
 * to a list of sticker IDs, avoiding slots reserved by serial stamps or Early Pull badges.
 */
export function buildStickerPlacements(stickerIds = [], { reserveSerial = false, reserveEarly = false } = {}) {
  const valid = stickerIds.filter((id) => Boolean(STICKER_CATALOG[id]));
  if (valid.length === 0) return [];

  const availableZones = STICKER_SAFE_ZONES.filter((z) => {
    if (reserveSerial && z.id === 'bottom_right') return false;
    if (reserveEarly && z.id === 'mid_right') return false;
    return true;
  });

  // Shuffle available zones so every roll feels organic
  const shuffledZones = [...availableZones].sort(() => Math.random() - 0.5);

  return valid.map((id, i) => {
    const zone = shuffledZones[i % shuffledZones.length];
    const dx = (Math.random() * 2 - 1) * zone.jx;
    const dy = (Math.random() * 2 - 1) * zone.jy;
    const rot = zone.rotMin + Math.random() * (zone.rotMax - zone.rotMin);
    const scale = 0.92 + Math.random() * 0.16;
    return {
      id,
      zone: zone.id,
      x: Math.round(zone.cx + dx),
      y: Math.round(zone.cy + dy),
      rot: Number(rot.toFixed(3)),
      scale: Number(scale.toFixed(3)),
    };
  });
}

/** Roll 0..3 random stickers (for booster drops or Lab quick roll) */
export function rollRandomStickers(forcedCount = null, opts = {}) {
  let count = forcedCount;
  if (count === null) {
    const r = Math.random();
    if (r < 0.55) count = 0;
    else if (r < 0.84) count = 1;
    else if (r < 0.96) count = 2;
    else count = 3;
  }
  if (count <= 0) return [];
  const pool = [...STICKER_LIST].sort(() => Math.random() - 0.5).slice(0, count);
  return buildStickerPlacements(pool.map((s) => s.id), opts);
}

export const CATALOG_TAPES = [
  {
    videoId: 'RhDK9qe1TWs',
    num: '0731',
    title: 'mj we gotta go',
    shortTitle: 'mj we gotta go',
    creator: '@SidequestTre',
    duration: '0:41',
    date: 'AUG 22 2026',
    views: 6950037,
    likes: 812400,
    engagement: '11.7%',
    theme: 'humor',
    tag: '#pov',
    rarity: 'rare',
    holo: 'foil',
    stickers: [
      { id: 'rewind', zone: 'top_right', x: 598, y: 112, rot: 0.08, scale: 1.0 },
    ],
    proposedBy: '@SoraVids',
  },
  {
    videoId: 'iMt8D-RkVdQ',
    num: '0482',
    title: 'cat meets the mirror!!',
    shortTitle: 'cat meets mirror',
    creator: '@whiskerlab',
    duration: '0:24',
    date: 'MAR 14 2025',
    views: 14820400,
    likes: 1640200,
    engagement: '11.1%',
    theme: 'animals',
    tag: '#wholesome',
    rarity: 'epic',
    holo: 'none',
    earlyFrom: 'C',
    stickers: [
      { id: 'staff_pick', zone: 'top_left', x: 158, y: 120, rot: -0.12, scale: 0.96 },
    ],
    tradedFrom: '@Alex99',
  },
  {
    videoId: 'jzwCHK3aAXc',
    num: '2204',
    title: 'one voice, 8 harmonies',
    shortTitle: '8 harmonies',
    creator: '@layeredvox',
    duration: '0:45',
    date: 'JAN 19 2026',
    views: 34200900,
    likes: 4120000,
    engagement: '12.0%',
    theme: 'music',
    tag: '#satisfying',
    rarity: 'legendary',
    holo: 'prisma',
    serial: '042/500',
    stickers: [
      { id: 'winter', zone: 'top_right', x: 612, y: 122, rot: 0.11, scale: 1.0 },
    ],
  },
  {
    videoId: 'RhDK9qe1TWs',
    num: '0001',
    title: 'the pigeon that refused to leave',
    shortTitle: 'rooftop pigeon',
    creator: '@rooftoptapes',
    duration: '0:27',
    date: 'NOV 08 2025',
    views: 92400500,
    likes: 9850000,
    engagement: '10.7%',
    theme: 'humor',
    tag: '#plot_twist',
    rarity: 'mythic',
    holo: 'gold',
    serial: '007/100',
    stickers: [
      { id: 'certified', zone: 'top_left', x: 156, y: 118, rot: -0.14, scale: 1.02 },
      { id: 'halloween', zone: 'bottom_left', x: 166, y: 1018, rot: 0.09, scale: 0.96 },
    ],
    proposedBy: '@Thibaut',
    tradedFrom: '@MayaK',
  },
  {
    videoId: 'RhDK9qe1TWs',
    num: '0000',
    title: 'the internet moment everyone knows',
    shortTitle: 'internet monument',
    creator: '@archivegods',
    duration: '0:33',
    date: 'OCT 31 2023',
    views: 248900000,
    likes: 31400000,
    engagement: '12.6%',
    theme: 'culture',
    tag: '#nostalgia',
    rarity: 'iconic',
    holo: 'glitch',
    serial: '001/100',
    stickers: [
      { id: 'day_one', zone: 'top_right', x: 604, y: 116, rot: 0.1, scale: 1.0 },
      { id: 'god_pull', zone: 'bottom_left', x: 164, y: 1014, rot: -0.1, scale: 1.0 },
    ],
    proposedBy: '@Founder',
  },
  {
    videoId: 'iMt8D-RkVdQ',
    num: '0618',
    title: 'kickflip 12 stairs 1st try',
    shortTitle: 'kickflip 12 stairs',
    creator: '@concretejam',
    duration: '0:19',
    date: 'AUG 23 2025',
    views: 1120400,
    likes: 124500,
    engagement: '11.1%',
    theme: 'sports',
    tag: '#challenge',
    rarity: 'uncommon',
    holo: 'none',
    stickers: [
      { id: 'summer', zone: 'top_right', x: 604, y: 122, rot: 0.12, scale: 0.96 },
    ],
  },
  {
    videoId: 'jzwCHK3aAXc',
    num: '1093',
    title: 'grandma rates gas snacks',
    shortTitle: 'grandma snacks',
    creator: '@porchreviews',
    duration: '0:38',
    date: 'JUN 07 2025',
    views: 342100,
    likes: 41800,
    engagement: '12.2%',
    theme: 'humor',
    tag: '#wholesome',
    rarity: 'common',
    holo: 'none',
    stickers: [
      { id: 'price_tag', zone: 'top_left', x: 164, y: 116, rot: -0.09, scale: 0.95 },
    ],
  },
  {
    videoId: 'RhDK9qe1TWs',
    num: '0917',
    title: 'liquid climbs out of glass',
    shortTitle: 'liquid climbs glass',
    creator: '@smallphysics',
    duration: '0:33',
    date: 'FEB 19 2025',
    views: 11240000,
    likes: 940000,
    engagement: '8.4%',
    theme: 'science',
    tag: '#satisfying',
    rarity: 'epic',
    holo: 'prisma',
    earlyFrom: 'C',
    stickers: [],
  },
  {
    videoId: 'iMt8D-RkVdQ',
    num: '0512',
    title: 'speedrun clips final boss',
    shortTitle: 'speedrun boss',
    creator: '@framewalk',
    duration: '0:31',
    date: 'NOV 02 2024',
    views: 4610000,
    likes: 510000,
    engagement: '11.0%',
    theme: 'gaming',
    tag: '#fail',
    rarity: 'rare',
    holo: 'none',
    stickers: [],
  },
  {
    videoId: 'jzwCHK3aAXc',
    num: '1405',
    title: 'why ice floats (40 sec)',
    shortTitle: 'why ice floats',
    creator: '@labpocket',
    duration: '0:40',
    date: 'DEC 11 2024',
    views: 289000,
    likes: 27400,
    engagement: '9.5%',
    theme: 'science',
    tag: '#tutorial',
    rarity: 'common',
    holo: 'none',
    stickers: [],
  },
  {
    videoId: 'RhDK9qe1TWs',
    num: '1884',
    title: 'chocolate dragon sculpture',
    shortTitle: 'choco dragon',
    creator: '@pastryforge',
    duration: '0:54',
    date: 'SEP 03 2025',
    views: 41800000,
    likes: 5300000,
    engagement: '12.7%',
    theme: 'irl',
    tag: '#satisfying',
    rarity: 'legendary',
    holo: 'foil',
    stickers: [
      { id: 'hifi', zone: 'bottom_left', x: 168, y: 1020, rot: -0.08, scale: 0.96 },
    ],
  },
  {
    videoId: 'iMt8D-RkVdQ',
    num: '0290',
    title: 'ancient roman street sign',
    shortTitle: 'roman sign',
    creator: '@streetlore',
    duration: '0:49',
    date: 'APR 12 2025',
    views: 890500,
    likes: 98200,
    engagement: '11.0%',
    theme: 'culture',
    tag: '#storytime',
    rarity: 'uncommon',
    holo: 'none',
    stickers: [],
  },
  {
    videoId: 'jzwCHK3aAXc',
    num: '0333',
    title: 'longest domino staircase',
    shortTitle: 'domino stairs',
    creator: '@tinyarchive',
    duration: '0:52',
    date: 'OCT 17 2024',
    views: 9850000,
    likes: 760000,
    engagement: '7.7%',
    theme: 'irl',
    tag: '#challenge',
    rarity: 'epic',
    holo: 'none',
    lost: false,
    stickers: [],
  },
  {
    videoId: 'RhDK9qe1TWs',
    num: '0042',
    title: 'no-hit boss fight w/ a pot',
    shortTitle: 'no-hit boss',
    creator: '@solohero',
    duration: '0:36',
    date: 'JUL 29 2025',
    views: 84200000,
    likes: 11200000,
    engagement: '13.3%',
    theme: 'gaming',
    tag: '#challenge',
    rarity: 'mythic',
    holo: 'gold',
    serial: '019/100',
    stickers: [
      { id: 'viral_alert', zone: 'top_right', x: 600, y: 118, rot: 0.14, scale: 0.96 },
    ],
  },
];

export function computeRecycleValue(tape) {
  const r = RARITIES[tape.rarity] || RARITIES.common;
  const h = HOLO_META[tape.holo] || HOLO_META.none;
  const lostMult = tape.lost ? 2.5 : 1.0;
  const stickerBonus = (tape.stickers || []).reduce((acc, s) => {
    const def = STICKER_CATALOG[typeof s === 'string' ? s : s.id];
    return acc + (def ? def.shardBonus : 0);
  }, 0);
  return Math.round(r.recycleBase * h.mult * (1 + stickerBonus) * lostMult);
}

export function getBestRarity(tapes) {
  let best = RARITIES.common;
  for (const t of tapes) {
    const r = RARITIES[t.rarity] || RARITIES.common;
    if (r.rank > best.rank) best = r;
  }
  return best;
}

/**
 * Generates a 5-tape booster pack ALWAYS sorted from LEAST RARE -> MOST RARE
 * so the player builds suspense up to the 5th (climax) card!
 */
export function rollBoosterPack({ isGodPack = false, pullIndex = 0, ownedNums = new Set() } = {}) {
  const makeInstance = (base, overrides = {}) => {
    const isDup = overrides.isDup !== undefined ? overrides.isDup : ownedNums.has(base.num);
    const tape = {
      ...base,
      uid: `${base.num}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isNew: !isDup,
      isDup,
      watched: false,
      recycled: false,
      revealed: false,
      stickers: base.stickers ? base.stickers.map((s) => ({ ...s })) : [],
      ...overrides,
    };
    tape.recycleValue = computeRecycleValue(tape);
    return tape;
  };

  let picked = [];

  if (isGodPack) {
    const highPool = CATALOG_TAPES.filter((t) => ['epic', 'legendary', 'mythic', 'iconic'].includes(t.rarity));
    const shuffled = [...highPool].sort(() => Math.random() - 0.5).slice(0, 5);
    if (!shuffled.some((t) => t.rarity === 'iconic')) {
      shuffled[0] = CATALOG_TAPES.find((t) => t.rarity === 'iconic');
    }
    picked = shuffled.map((base, idx) => {
      const holo =
        base.rarity === 'iconic'
          ? 'glitch'
          : base.rarity === 'mythic'
            ? 'gold'
            : idx % 2 === 0
              ? 'prisma'
              : 'foil';
      const stickers =
        base.stickers && base.stickers.length > 0
          ? base.stickers
          : rollRandomStickers(1, { reserveSerial: Boolean(base.serial), reserveEarly: Boolean(base.earlyFrom) });
      return makeInstance(base, { holo, stickers });
    });
  } else if (pullIndex === 0) {
    // Showcase pack demonstrating rarities, explicit case finishes, stickers & handwritten provenance!
    const showcaseNums = ['1405', '0731', '0482', '2204', '0001'];
    picked = showcaseNums.map((num, i) => {
      const base = CATALOG_TAPES.find((t) => t.num === num) || CATALOG_TAPES[i];
      return makeInstance(base, { isDup: i === 0, isNew: i !== 0 });
    });
  } else {
    const usedNums = new Set();
    const pickByRarity = (rarities) => {
      const candidates = CATALOG_TAPES.filter((t) => rarities.includes(t.rarity) && !usedNums.has(t.num));
      if (candidates.length === 0) {
        const fallback = CATALOG_TAPES.filter((t) => !usedNums.has(t.num));
        return fallback[Math.floor(Math.random() * fallback.length)];
      }
      return candidates[Math.floor(Math.random() * candidates.length)];
    };

    const roll = Math.random();
    let hitRarities = ['rare'];
    if (roll < 0.06) hitRarities = ['iconic'];
    else if (roll < 0.16) hitRarities = ['mythic'];
    else if (roll < 0.36) hitRarities = ['legendary'];
    else if (roll < 0.72) hitRarities = ['epic'];
    const hit = pickByRarity(hitRarities);
    usedNums.add(hit.num);
    picked.push(
      makeInstance(hit, {
        stickers: rollRandomStickers(null, { reserveSerial: Boolean(hit.serial), reserveEarly: Boolean(hit.earlyFrom) }),
      }),
    );

    const s2 = pickByRarity(Math.random() < 0.45 ? ['rare', 'epic'] : ['uncommon']);
    usedNums.add(s2.num);
    picked.push(
      makeInstance(s2, {
        stickers: rollRandomStickers(null, { reserveSerial: Boolean(s2.serial), reserveEarly: Boolean(s2.earlyFrom) }),
      }),
    );

    for (let i = 0; i < 3; i++) {
      const s = pickByRarity(Math.random() < 0.3 ? ['uncommon', 'rare'] : ['common', 'uncommon']);
      usedNums.add(s.num);
      picked.push(
        makeInstance(s, {
          stickers: rollRandomStickers(null, { reserveSerial: Boolean(s.serial), reserveEarly: Boolean(s.earlyFrom) }),
        }),
      );
    }
  }

  // Sort ASCENDING (least rare -> most rare climax!)
  const holoWeight = { none: 0, foil: 1, neon90s: 1.5, prisma: 2, halloween: 2.5, winter: 2.5, gold: 3, glitch: 4 };
  picked.sort((a, b) => {
    const rDiff = (RARITIES[a.rarity]?.rank ?? 0) - (RARITIES[b.rarity]?.rank ?? 0);
    if (rDiff !== 0) return rDiff;
    return (holoWeight[a.holo || 'none'] ?? 0) - (holoWeight[b.holo || 'none'] ?? 0);
  });

  picked.forEach((t, idx) => {
    t.revealed = idx === 0;
  });

  return picked;
}
