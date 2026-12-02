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
    recycleBase: 5,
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
    recycleBase: 10,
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
    recycleBase: 25,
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
    recycleBase: 50,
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
    recycleBase: 125,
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
    recycleBase: 500,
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
    recycleBase: 1250,
  },
};

export const RARITY_LIST = Object.values(RARITIES);

/** 9 Official Archetypes */
export const THEMES = {
  humor:   { id: 'humor',   name: 'HUMOR',   fullName: 'Humor & Comedy',           color: '#C98F00' },
  gaming:  { id: 'gaming',  name: 'GAMING',  fullName: 'Gaming & Esports',         color: '#7A4FE0' },
  sports:  { id: 'sports',  name: 'SPORTS',  fullName: 'Sports & Fitness',         color: '#D63C3C' },
  science: { id: 'science', name: 'SCIENCE', fullName: 'Science & Tech',           color: '#1C8FA8' },
  animals: { id: 'animals', name: 'ANIMALS', fullName: 'Animals & Nature',         color: '#2FA85A' },
  music:   { id: 'music',   name: 'MUSIC',   fullName: 'Music & Performance',      color: '#C93D8C' },
  irl:     { id: 'irl',     name: 'DIY',     fullName: 'DIY',                      color: '#D06A12' },
  culture: { id: 'culture', name: 'CULTURE', fullName: 'Culture, Stories & Facts', color: '#4F5BD5' },
  cooking: { id: 'cooking', name: 'COOKING', fullName: 'Cooking & Food',           color: '#3CC7A5' },
};

export const THEME_LIST = Object.values(THEMES);

/**
 * Returns WCAG 2.1 optimal ink ('#141518' on light theme bands like Cooking/Humor/Animals/DIY/Science,
 * '#FFFFFF' on dark theme bands) so all theme header labels pass AA (>= 4.5:1).
 */
export function getContrastInk(hex) {
  if (typeof hex !== 'string' || !/^#?[0-9a-fA-F]{6}$/.test(hex)) return '#FFFFFF';
  const clean = hex.startsWith('#') ? hex.slice(1) : hex;
  const n = parseInt(clean, 16);
  const toLin = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLin((n >> 16) & 255) + 0.7152 * toLin((n >> 8) & 255) + 0.0722 * toLin(n & 255);
  return lum > 0.195 ? '#141518' : '#FFFFFF';
}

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
  none:      { id: 'none',      label: 'STANDARD',  caseLabel: 'STANDARD CRYSTAL', rank: 0, glowHex: '#DCE6F5', mult: 1.0,  tier: 'core',  swatch: '#DCE6F5' },
  foil:      { id: 'foil',      label: 'FOIL',      caseLabel: 'CHROME FOIL',      rank: 1, glowHex: '#D8EAFF', mult: 1.5,  tier: 'core',  swatch: '#CBD5E1' },
  prisma:    { id: 'prisma',    label: 'PRISMA',    caseLabel: 'PRISMATIC HOLO',   rank: 2, glowHex: '#D29EFF', mult: 2.5,  tier: 'core',  swatch: 'linear-gradient(135deg,#ff9a9e,#fad0c4,#a1c4fd,#c2e9fb)' },
  gold:      { id: 'gold',      label: 'GOLD 24K',  caseLabel: '24K GOLD METAL',   rank: 4, glowHex: '#FFD43B', mult: 5.0,  tier: 'core',  swatch: '#E8C254' },
  glitch:    { id: 'glitch',    label: 'GLITCH',    caseLabel: 'GLITCH 1-OF-1',    rank: 5, glowHex: '#00F5D4', mult: 10.0, tier: 'core',  swatch: 'linear-gradient(135deg,#00f5d4,#141518,#ff006e)' },
  halloween: { id: 'halloween', label: 'HALLOWEEN', caseLabel: 'DARK CURSED',      rank: 3, glowHex: '#FF7B1C', mult: 3.0,  tier: 'event', swatch: 'linear-gradient(135deg,#2b1055,#ff6b00)' },
  winter:    { id: 'winter',    label: 'WINTER',    caseLabel: 'FROSTED ICE',      rank: 3, glowHex: '#9CE8FF', mult: 3.0,  tier: 'event', swatch: 'linear-gradient(135deg,#b8f2ff,#e6f9ff)' },
  neon90s:   { id: 'neon90s',   label: 'NEON 90s',  caseLabel: 'ATOMIC CLEAR',     rank: 2, glowHex: '#38FFD2', mult: 2.0,  tier: 'event', swatch: 'linear-gradient(135deg,#39ff14,#00e5ff)' },
};

export const CASE_LIST = Object.values(HOLO_META);

/**
 * 21 Game Stickers pasted directly on the OUTER CASE LID (Fantasy Box-Office V1).
 * Mirrors `design/stickers/collection-jeu.html`, `design/stickers/build-stickers-jeu.mjs`,
 * and backend `stickers` table.
 * Exact permanent dropRate sum = 0.1000 (10.00% per card).
 */
export const STICKER_CATALOG = {
  // --- Common (5 · 5.40% total) ---
  ticket_stub: {
    id: 'ticket_stub',
    name: 'Talon de ticket',
    shortLabel: '🎟 TALON',
    family: 'acquis',
    poolType: 'permanent',
    fx: 'matte',
    dropRate: 0.013,
    rarity: 'common',
    rule: "+0,1 multi à l'affiche.",
    synergies: [],
    shardBonus: 0,
  },
  premiere_seance: {
    id: 'premiere_seance',
    name: 'Première séance',
    shortLabel: '🔴 1RE SÉANCE',
    family: 'pari',
    poolType: 'permanent',
    fx: 'vinyl',
    dropRate: 0.0115,
    rarity: 'common',
    rule: '+0,2 multi si ce film joue sa semaine de sortie.',
    synergies: [],
    shardBonus: 0,
  },
  visa_cnc: {
    id: 'visa_cnc',
    name: 'Visa tricolore',
    shortLabel: '🇫🇷 VISA FR',
    family: 'surcharge',
    poolType: 'permanent',
    fx: 'diecut',
    dropRate: 0.0105,
    rarity: 'common',
    rule: 'Ce film compte aussi comme français.',
    synergies: ['ec', 'tdm'],
    shardBonus: 0,
  },
  prime_time: {
    id: 'prime_time',
    name: 'Non-stop',
    shortLabel: '⏱ NON-STOP',
    family: 'pari',
    poolType: 'permanent',
    fx: 'fluo',
    animated: true,
    dropRate: 0.01,
    rarity: 'common',
    rule: '+0,2 multi si ce film fait en moyenne 4,5 séances ou plus par salle et par jour.',
    synergies: [],
    shardBonus: 0,
  },
  prolongation: {
    id: 'prolongation',
    name: 'Prolongation',
    shortLabel: '📆 PROLONG.',
    family: 'pari',
    poolType: 'permanent',
    fx: 'stamp',
    dropRate: 0.009,
    rarity: 'common',
    rule: "+0,3 multi si ce film a plus de séances que la semaine d'avant.",
    synergies: [],
    shardBonus: 0,
  },

  // --- Uncommon (5 · 2.60% total) ---
  version_us: {
    id: 'version_us',
    name: 'Import US',
    shortLabel: '🇺🇸 IMPORT US',
    family: 'surcharge',
    poolType: 'permanent',
    fx: 'vinyl',
    dropRate: 0.0062,
    rarity: 'uncommon',
    rule: 'Ce film compte aussi comme américain.',
    synergies: ['nus', 'tdm'],
    shardBonus: 0,
  },
  sceau_critique: {
    id: 'sceau_critique',
    name: 'Presse unanime',
    shortLabel: '★ PRESSE',
    family: 'pari',
    poolType: 'permanent',
    fx: 'puffy',
    dropRate: 0.0056,
    rarity: 'uncommon',
    rule: '+0,3 multi si ce film a un Score Critique de 75 ou plus.',
    synergies: [],
    shardBonus: 0,
  },
  frisson: {
    id: 'frisson',
    name: 'Âmes sensibles',
    shortLabel: '🩸 HORREUR',
    family: 'surcharge',
    poolType: 'permanent',
    fx: 'diecut',
    dropRate: 0.0052,
    rarity: 'uncommon',
    rule: "Ce film compte aussi comme film d'horreur.",
    synergies: ['trio', 'quinte'],
    shardBonus: 0,
  },
  director_cut: {
    id: 'director_cut',
    name: 'Version longue',
    shortLabel: '🎞 +45 MIN',
    family: 'surcharge',
    poolType: 'permanent',
    fx: 'stamp',
    dropRate: 0.0048,
    rarity: 'uncommon',
    rule: '+45 min à la durée de ce film.',
    synergies: ['mara'],
    shardBonus: 0,
  },
  echo: {
    id: 'echo',
    name: 'Bouche-à-oreille',
    shortLabel: '〰 ÉCHO 20%',
    family: 'pari',
    poolType: 'permanent',
    fx: 'lcd',
    animated: true,
    dropRate: 0.0042,
    rarity: 'uncommon',
    rule: "Ajoute en jetons 20 % de ce que ce film a fait la semaine d'avant.",
    synergies: [],
    shardBonus: 0,
  },

  // --- Rare (4 · 1.30% total) ---
  increvable: {
    id: 'increvable',
    name: "Toujours à l'affiche",
    shortLabel: '∞ INCREVABLE',
    family: 'pari',
    poolType: 'permanent',
    fx: 'reflective',
    dropRate: 0.004,
    rarity: 'rare',
    rule: '+0,3 multi si ce film est en semaine 3 ou 4, +0,5 à partir de la semaine 5.',
    synergies: [],
    shardBonus: 0,
  },
  plaisir_coupable: {
    id: 'plaisir_coupable',
    name: "Navet d'or",
    shortLabel: '🥇 NAVET D’OR',
    family: 'pari',
    poolType: 'permanent',
    fx: 'gloss',
    dropRate: 0.0034,
    rarity: 'rare',
    rule: '+0,5 multi si ce film a un Score Critique sous 50 et entre dans le Top 20.',
    synergies: [],
    shardBonus: 0,
  },
  outsider: {
    id: 'outsider',
    name: 'Outsider',
    shortLabel: '🐴 OUTSIDER',
    family: 'pari',
    poolType: 'permanent',
    fx: 'mirror',
    dropRate: 0.003,
    rarity: 'rare',
    rule: '+0,5 multi si ce film, tiré Common ou Uncommon, entre dans le Top 20.',
    synergies: [],
    shardBonus: 0,
  },
  passeport: {
    id: 'passeport',
    name: 'VOSTF',
    shortLabel: '🌍 VOSTF',
    family: 'surcharge',
    poolType: 'permanent',
    fx: 'glitch',
    animated: true,
    dropRate: 0.0026,
    rarity: 'rare',
    rule: "Ce film compte aussi pour un pays absent du reste de l'affiche.",
    synergies: ['tdm'],
    shardBonus: 0,
  },

  // --- Epic (4 · 0.54% total) ---
  immunite_cut: {
    id: 'immunite_cut',
    name: 'Laissez-passer',
    shortLabel: '🪪 PASSE-DROIT',
    family: 'acquis',
    poolType: 'permanent',
    fx: 'holo',
    dropRate: 0.0017,
    rarity: 'epic',
    rule: "+0,3 multi à l'affiche. Hors du Top 20, ce film marque quand même +50 jetons.",
    synergies: [],
    shardBonus: 0,
  },
  marquee_cameo: {
    id: 'marquee_cameo',
    name: 'Caméo',
    shortLabel: '💡 CAMÉO',
    family: 'surcharge',
    poolType: 'permanent',
    fx: 'phospho',
    animated: true,
    param: 'acteur',
    dropRate: 0.0014,
    rarity: 'epic',
    rule: 'Ce film compte aussi {acteur} à son casting.',
    synergies: ['cycle'],
    shardBonus: 0,
  },
  label_art_essai: {
    id: 'label_art_essai',
    name: 'Art et Essai',
    shortLabel: '🏛 ART & ESSAI',
    family: 'surcharge',
    poolType: 'permanent',
    fx: 'lenticular',
    animated: true,
    dropRate: 0.0012,
    rarity: 'epic',
    rule: 'Ce film compte aussi comme petite sortie (moins de 300 copies).',
    synergies: ['indie'],
    shardBonus: 0,
  },
  llama: {
    id: 'llama',
    name: 'Lama copieur',
    shortLabel: '🦙 LAMA COPIEUR',
    family: 'joker',
    poolType: 'permanent',
    fx: 'flock',
    dropRate: 0.0011,
    rarity: 'epic',
    rule: "Copie sur ce film l'effet du meilleur sticker d'un autre film de ton affiche.",
    note: 'Meilleur : celui qui rapporte le plus ici, calculé au Tape Report. Ne copie ni un autre lama ni Carte blanche.',
    synergies: [],
    shardBonus: 0,
  },

  // --- Legendary (2 · 0.15% total) ---
  cyanotype_auteur: {
    id: 'cyanotype_auteur',
    name: 'Un film de…',
    shortLabel: '🎬 UN FILM DE…',
    family: 'surcharge',
    poolType: 'permanent',
    fx: 'chrome_holo',
    param: 'réalisateur',
    dropRate: 0.0009,
    rarity: 'legendary',
    rule: 'Ce film compte aussi comme réalisé par {réalisateur}.',
    synergies: ['dreal'],
    shardBonus: 0,
  },
  copie_zero: {
    id: 'copie_zero',
    name: 'Copie zéro',
    shortLabel: '🎞 COPIE ZÉRO',
    family: 'acquis',
    poolType: 'permanent',
    fx: 'gold_foil',
    dropRate: 0.0006,
    rarity: 'legendary',
    rule: "×1,5 multi à l'affiche.",
    synergies: [],
    shardBonus: 0,
  },

  // --- Mythic (1 · 0.01% total) ---
  carte_blanche: {
    id: 'carte_blanche',
    name: 'Carte blanche',
    shortLabel: '✨ CARTE BLANCHE',
    family: 'joker',
    poolType: 'permanent',
    fx: 'holo_glitter',
    dropRate: 0.0001,
    rarity: 'mythic',
    rule: "Compte comme n'importe quel trait pour chaque synergie, et ×1,5 multi à l'affiche.",
    synergies: ['all'],
    shardBonus: 0,
  },

  // --- Conditional prestige stamp (God Pack only, never rolled randomly) ---
  god_pull: {
    id: 'god_pull',
    name: 'God Pack Pull',
    shortLabel: '🌈 GOD PULL',
    family: 'acquis',
    poolType: 'conditional',
    fx: 'holo',
    dropRate: 0,
    rarity: 'legendary',
    rule: 'Tiré dans un God Pack.',
    synergies: [],
    shardBonus: 0,
  },
};

export const STICKER_LIST = Object.values(STICKER_CATALOG);
export const PERMANENT_STICKER_LIST = STICKER_LIST.filter((s) => s.poolType === 'permanent');

export const SAMPLE_CAMEO_ACTORS = [
  'OMAR SY',
  'LÉA SEYDOUX',
  'PIERRE NINEY',
  'ADÈLE EXARCHOPOULOS',
  'JEAN-PIERRE DARROUSSIN',
  'VIRGINIE EFIRA',
];

export const SAMPLE_AUTEUR_DIRECTORS = [
  'Céline Sciamma',
  'Jacques Audiard',
  'Justine Triet',
  'Denis Villeneuve',
  'Apichatpong Weerasethakul',
  'Cédric Klapisch',
];

/**
 * @param {string} stickerId
 * @param {string | null} [paramName]
 * @returns {string}
 */
export function formatStickerRule(stickerId, paramName = null) {
  const def = STICKER_CATALOG[stickerId];
  if (!def?.rule) return '';
  if (stickerId === 'marquee_cameo') {
    return def.rule.replace('{acteur}', paramName || 'un acteur');
  }
  if (stickerId === 'cyanotype_auteur') {
    return def.rule.replace('{réalisateur}', paramName || 'un réalisateur');
  }
  return def.rule;
}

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
 * @param {string[]} stickerIds
 * @param {{ reserveSerial?: boolean; reserveEarly?: boolean; cameoName?: string | null; auteurName?: string | null }} [opts]
 */
export function buildStickerPlacements(
  stickerIds = [],
  { reserveSerial = false, reserveEarly = false, cameoName = null, auteurName = null } = {},
) {
  const valid = stickerIds.filter((id) => Boolean(STICKER_CATALOG[id]));
  if (valid.length === 0) return [];

  const availableZones = STICKER_SAFE_ZONES.filter((z) => {
    if (reserveSerial && z.id === 'bottom_right') return false;
    if (reserveEarly && z.id === 'mid_right') return false;
    return true;
  });

  // Shuffle available zones, then enforce >=290px separation so 2-3 stickers never collide at 1.55x
  const pool = [...availableZones].sort(() => Math.random() - 0.5);
  const remaining = [...pool];
  const minDistSq = 290 * 290;
  const chosenZones = [];

  for (let i = 0; i < valid.length; i++) {
    if (remaining.length === 0) {
      chosenZones.push(pool[i % pool.length]);
      continue;
    }
    let chosen;
    if (chosenZones.length === 0) {
      chosen = remaining.shift();
    } else {
      const wellSpacedIdx = remaining.findIndex((z) =>
        chosenZones.every((cz) => (z.cx - cz.cx) ** 2 + (z.cy - cz.cy) ** 2 >= minDistSq),
      );
      if (wellSpacedIdx >= 0) {
        [chosen] = remaining.splice(wellSpacedIdx, 1);
      } else {
        let bestIdx = 0;
        let bestDist = -1;
        remaining.forEach((z, idx) => {
          const nearest = Math.min(...chosenZones.map((cz) => (z.cx - cz.cx) ** 2 + (z.cy - cz.cy) ** 2));
          if (nearest > bestDist) {
            bestDist = nearest;
            bestIdx = idx;
          }
        });
        [chosen] = remaining.splice(bestIdx, 1);
      }
    }
    chosenZones.push(chosen);
  }

  return valid.map((id, i) => {
    const zone = chosenZones[i];
    const dx = (Math.random() * 2 - 1) * zone.jx;
    const dy = (Math.random() * 2 - 1) * zone.jy;
    const rot = zone.rotMin + Math.random() * (zone.rotMax - zone.rotMin);
    const scale = 0.92 + Math.random() * 0.16;
    const placement = {
      id,
      zone: zone.id,
      x: Math.round(zone.cx + dx),
      y: Math.round(zone.cy + dy),
      rot: Number(rot.toFixed(3)),
      scale: Number(scale.toFixed(3)),
    };
    if (id === 'marquee_cameo') {
      placement.name =
        cameoName ||
        SAMPLE_CAMEO_ACTORS[Math.floor(Math.random() * SAMPLE_CAMEO_ACTORS.length)];
    } else if (id === 'cyanotype_auteur') {
      placement.name =
        auteurName ||
        SAMPLE_AUTEUR_DIRECTORS[Math.floor(Math.random() * SAMPLE_AUTEUR_DIRECTORS.length)];
    }
    return placement;
  });
}

/** Roll 0..3 random game stickers (for offline booster drops or Lab quick roll) */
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
  const pool = [...PERMANENT_STICKER_LIST].sort(() => Math.random() - 0.5).slice(0, count);
  return buildStickerPlacements(pool.map((s) => s.id), opts);
}

export const CATALOG_TAPES = [
  {
    videoId: 'Way9Dexny3w',
    num: '0731',
    title: 'Les Nuages de Kerlouan',
    shortTitle: 'Kerlouan',
    creator: 'Claire Vasseur',
    director: 'Claire Vasseur',
    year: 2026,
    runtimeMinutes: 112,
    duration: '1h52',
    genres: ['DRA', 'POL'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: '-12',
    cast: ['Adèle Kerguen', 'Samir Bendaoud', 'Louis Ferrand'],
    releaseCopies: 186,
    weekNumber: 3,
    lastWeekScreenings: 4820,
    lastWeekRank: 6,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-18',
    posterPath: '/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg',
    date: '18 NOV 2026',
    views: 6950037,
    likes: 812400,
    engagement: '11.7%',
    theme: 'culture',
    tag: '#drame',
    rarity: 'rare',
    holo: 'foil',
    ownedCopies: 2,
    bestOwnedCase: 'none',
    stickers: [
      { id: 'increvable', zone: 'top_right', x: 598, y: 112, rot: 0.08, scale: 1.0 },
    ],
    tradedFrom: '@MayaK',
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0482',
    title: 'Orbital Nine',
    shortTitle: 'Orbital Nine',
    creator: 'Denis Villeneuve',
    director: 'Denis Villeneuve',
    year: 2026,
    runtimeMinutes: 148,
    duration: '2h28',
    genres: ['SFI', 'THR'],
    country: 'US',
    originalLanguage: 'en',
    certificationFr: '-12',
    cast: ['Samir Bendaoud', 'Léa Seydoux', 'Oscar Isaac'],
    releaseCopies: 612,
    weekNumber: 2,
    lastWeekScreenings: 12450,
    lastWeekRank: 2,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-25',
    posterPath: '/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
    date: '25 NOV 2026',
    views: 14820400,
    likes: 1640200,
    engagement: '11.1%',
    theme: 'science',
    tag: '#sf',
    rarity: 'epic',
    holo: 'prisma',
    earlyFrom: 'R',
    stickers: [
      { id: 'llama', zone: 'top_left', x: 158, y: 120, rot: -0.12, scale: 0.96 },
    ],
    tradedFrom: '@Alex99',
  },
  {
    videoId: 'Way9Dexny3w',
    num: '2204',
    title: 'Un Été à Kyoto',
    shortTitle: 'Été à Kyoto',
    creator: 'Hirokazu Kore-eda',
    director: 'Hirokazu Kore-eda',
    year: 2026,
    runtimeMinutes: 124,
    duration: '2h04',
    genres: ['DRA', 'ROM'],
    country: 'JP',
    originalLanguage: 'ja',
    certificationFr: 'TP',
    cast: ['Sakura Ando', 'Kento Kaku', 'Adèle Kerguen'],
    releaseCopies: 94,
    weekNumber: 4,
    lastWeekScreenings: 2180,
    lastWeekRank: 14,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-11',
    date: '11 NOV 2026',
    views: 34200900,
    likes: 4120000,
    engagement: '12.0%',
    theme: 'culture',
    tag: '#auteur',
    rarity: 'legendary',
    holo: 'gold',
    serial: '042/500',
    stickers: [
      { id: 'cyanotype_auteur', name: 'Céline Sciamma', zone: 'top_right', x: 612, y: 122, rot: 0.11, scale: 1.0 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0001',
    title: 'La Nuit des Projections',
    shortTitle: 'Nuit Projections',
    creator: 'Céline Sciamma',
    director: 'Céline Sciamma',
    year: 2026,
    runtimeMinutes: 136,
    duration: '2h16',
    genres: ['HOR', 'MYS'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: '-16',
    cast: ['Noémie Merlant', 'Omar Sy', 'Louis Ferrand'],
    releaseCopies: 245,
    weekNumber: 1,
    lastWeekScreenings: 6420,
    lastWeekRank: 4,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-12-02',
    date: '02 DÉC 2026',
    views: 92400500,
    likes: 9850000,
    engagement: '10.7%',
    theme: 'culture',
    tag: '#horreur',
    rarity: 'mythic',
    holo: 'gold',
    serial: '007/100',
    stickers: [
      { id: 'carte_blanche', zone: 'top_left', x: 156, y: 118, rot: -0.14, scale: 1.02 },
      { id: 'marquee_cameo', name: 'LÉA SEYDOUX', zone: 'bottom_left', x: 166, y: 1018, rot: 0.09, scale: 0.96 },
    ],
    tradedFrom: '@MayaK',
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0000',
    title: 'Le Grand Projectionniste',
    shortTitle: 'Grand Proj.',
    creator: 'Jacques Audiard',
    director: 'Jacques Audiard',
    year: 2026,
    runtimeMinutes: 155,
    duration: '2h35',
    genres: ['DRA', 'HIS'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: 'TP',
    cast: ['Vincent Lindon', 'Virginie Efira', 'Pierre Niney'],
    releaseCopies: 540,
    weekNumber: 1,
    lastWeekScreenings: 15400,
    lastWeekRank: 1,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-12-02',
    date: '02 DÉC 2026',
    views: 248900000,
    likes: 31400000,
    engagement: '12.6%',
    theme: 'culture',
    tag: '#classique',
    rarity: 'iconic',
    holo: 'glitch',
    serial: '001/100',
    stickers: [
      { id: 'copie_zero', zone: 'top_right', x: 604, y: 116, rot: 0.1, scale: 1.0 },
      { id: 'god_pull', zone: 'bottom_left', x: 164, y: 1014, rot: -0.1, scale: 1.0 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0618',
    title: 'Dernier Train pour Marseille',
    shortTitle: 'Train Marseille',
    creator: 'Cédric Klapisch',
    director: 'Cédric Klapisch',
    year: 2026,
    runtimeMinutes: 104,
    duration: '1h44',
    genres: ['COM', 'DRA'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: 'TP',
    cast: ['Pierre Niney', 'Anaïs Demoustier', 'Reda Kateb'],
    releaseCopies: 380,
    weekNumber: 0,
    filmStatus: 'UPCOMING',
    releaseDate: '2026-12-09',
    date: '09 DÉC 2026',
    views: 1120400,
    likes: 124500,
    engagement: '11.1%',
    theme: 'humor',
    tag: '#comedie',
    rarity: 'uncommon',
    holo: 'none',
    stickers: [
      { id: 'premiere_seance', zone: 'top_left', x: 162, y: 118, rot: -0.1, scale: 0.96 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '1093',
    title: 'Les Vacances de Monsieur Paul',
    shortTitle: 'Monsieur Paul',
    creator: 'Quentin Dupieux',
    director: 'Quentin Dupieux',
    year: 2026,
    runtimeMinutes: 82,
    duration: '1h22',
    genres: ['COM', 'FAN'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: 'TP',
    cast: ['Jean-Pierre Darroussin', 'Raphaël Quenard', 'Léa Seydoux'],
    releaseCopies: 290,
    weekNumber: 2,
    lastWeekScreenings: 5120,
    lastWeekRank: 9,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-25',
    date: '25 NOV 2026',
    views: 342100,
    likes: 41800,
    engagement: '12.2%',
    theme: 'humor',
    tag: '#comedie',
    rarity: 'common',
    holo: 'none',
    ownedCopies: 3,
    stickers: [
      { id: 'ticket_stub', zone: 'top_left', x: 164, y: 116, rot: -0.09, scale: 0.95 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0917',
    title: 'Chroniques du Submersible',
    shortTitle: 'Submersible',
    creator: 'Justine Triet',
    director: 'Justine Triet',
    year: 2026,
    runtimeMinutes: 128,
    duration: '2h08',
    genres: ['THR', 'MYS'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: '-12',
    cast: ['Sandra Hüller', 'Swann Arlaud', 'Vincent Lindon'],
    releaseCopies: 0,
    weekNumber: 0,
    filmStatus: 'POSTPONED',
    releaseDate: '2026-12-09',
    newReleaseDate: '2027-01-14',
    date: '14 JAN 2027',
    views: 11240000,
    likes: 940000,
    engagement: '8.4%',
    theme: 'culture',
    tag: '#thriller',
    rarity: 'epic',
    holo: 'prisma',
    stickers: [
      { id: 'label_art_essai', zone: 'bottom_left', x: 168, y: 1018, rot: -0.08, scale: 0.96 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0512',
    title: 'L’Été sans fin',
    shortTitle: 'Été sans fin',
    creator: 'Mia Hansen-Løve',
    director: 'Mia Hansen-Løve',
    year: 2026,
    runtimeMinutes: 109,
    duration: '1h49',
    genres: ['DRA', 'ROM'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: 'TP',
    cast: ['Vicky Krieps', 'Melvil Poupaud', 'Pascal Greggory'],
    releaseCopies: 165,
    weekNumber: 9,
    lastWeekScreenings: 0,
    lastWeekRank: null,
    filmStatus: 'ARCHIVED',
    lost: true,
    lastShowingDate: '2026-11-24',
    erasedDate: '24 nov. 2026',
    careerBestRank: 7,
    careerTotalScreenings: 38420,
    careerWeeks: 9,
    date: '24 NOV 2026',
    views: 4610000,
    likes: 510000,
    engagement: '11.0%',
    theme: 'culture',
    tag: '#archive',
    rarity: 'rare',
    holo: 'none',
    stickers: [],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '1405',
    title: 'Renard et la Forêt de Neige',
    shortTitle: 'Renard Neige',
    creator: 'Claude Barras',
    director: 'Claude Barras',
    year: 2026,
    runtimeMinutes: 88,
    duration: '1h28',
    genres: ['ANI', 'FAM'],
    country: 'CH',
    originalLanguage: 'fr',
    certificationFr: 'TP',
    cast: ['Laetitia Dosch', 'Benoît Poelvoorde', 'Gaspard Schlatter'],
    releaseCopies: 240,
    weekNumber: 5,
    lastWeekScreenings: 3150,
    lastWeekRank: 12,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-04',
    date: '04 NOV 2026',
    views: 289000,
    likes: 27400,
    engagement: '9.5%',
    theme: 'animals',
    tag: '#animation',
    rarity: 'common',
    holo: 'none',
    stickers: [
      { id: 'prime_time', zone: 'top_right', x: 604, y: 118, rot: 0.1, scale: 0.96 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '1884',
    title: 'Tokyo Drift Express',
    shortTitle: 'Tokyo Express',
    creator: 'Bong Joon-ho',
    director: 'Bong Joon-ho',
    year: 2026,
    runtimeMinutes: 132,
    duration: '2h12',
    genres: ['ACT', 'THR'],
    country: 'KR',
    originalLanguage: 'ko',
    certificationFr: '-12',
    cast: ['Song Kang-ho', 'Steven Yeun', 'Bae Doona'],
    releaseCopies: 420,
    weekNumber: 3,
    lastWeekScreenings: 9840,
    lastWeekRank: 3,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-18',
    date: '18 NOV 2026',
    views: 41800000,
    likes: 5300000,
    engagement: '12.7%',
    theme: 'sports',
    tag: '#action',
    rarity: 'legendary',
    holo: 'foil',
    stickers: [
      { id: 'passeport', zone: 'bottom_left', x: 168, y: 1020, rot: -0.08, scale: 0.96 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0290',
    title: 'L’Atelier des Couleurs',
    shortTitle: 'Atelier Couleurs',
    creator: 'Claire Denis',
    director: 'Claire Denis',
    year: 2026,
    runtimeMinutes: 97,
    duration: '1h37',
    genres: ['DOC', 'MUS'],
    country: 'BE',
    originalLanguage: 'fr',
    certificationFr: 'TP',
    cast: ['Juliette Binoche', 'Vincent Macaigne', 'Grégoire Colin'],
    releaseCopies: 74,
    weekNumber: 2,
    lastWeekScreenings: 1290,
    lastWeekRank: 18,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-25',
    date: '25 NOV 2026',
    views: 890500,
    likes: 98200,
    engagement: '11.0%',
    theme: 'music',
    tag: '#doc',
    rarity: 'uncommon',
    holo: 'none',
    stickers: [
      { id: 'echo', zone: 'top_left', x: 160, y: 118, rot: -0.1, scale: 0.96 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0333',
    title: 'Minuit sur la Seine',
    shortTitle: 'Minuit Seine',
    creator: 'Claire Vasseur',
    director: 'Claire Vasseur',
    year: 2026,
    runtimeMinutes: 118,
    duration: '1h58',
    genres: ['POL', 'THR'],
    country: 'FR',
    originalLanguage: 'fr',
    certificationFr: '-12',
    cast: ['Omar Sy', 'Camille Cottin', 'Bastien Bouillon'],
    releaseCopies: 315,
    weekNumber: 1,
    lastWeekScreenings: 7210,
    lastWeekRank: 5,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-12-02',
    date: '02 DÉC 2026',
    views: 9850000,
    likes: 760000,
    engagement: '7.7%',
    theme: 'culture',
    tag: '#policier',
    rarity: 'epic',
    holo: 'none',
    lost: false,
    stickers: [
      { id: 'immunite_cut', zone: 'top_right', x: 604, y: 116, rot: 0.12, scale: 0.96 },
    ],
  },
  {
    videoId: 'Way9Dexny3w',
    num: '0042',
    title: 'Chaleur de Naples',
    shortTitle: 'Chaleur Naples',
    creator: 'Paolo Sorrentino',
    director: 'Paolo Sorrentino',
    year: 2026,
    runtimeMinutes: 141,
    duration: '2h21',
    genres: ['DRA', 'COM'],
    country: 'IT',
    originalLanguage: 'it',
    certificationFr: '-12',
    cast: ['Toni Servillo', 'Celeste Dalla Porta', 'Gary Oldman'],
    releaseCopies: 192,
    weekNumber: 2,
    lastWeekScreenings: 4410,
    lastWeekRank: 8,
    filmStatus: 'IN_THEATERS',
    releaseDate: '2026-11-25',
    date: '25 NOV 2026',
    views: 84200000,
    likes: 11200000,
    engagement: '13.3%',
    theme: 'culture',
    tag: '#italie',
    rarity: 'mythic',
    holo: 'gold',
    serial: '019/100',
    stickers: [
      { id: 'sceau_critique', zone: 'top_right', x: 600, y: 118, rot: 0.14, scale: 0.96 },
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
