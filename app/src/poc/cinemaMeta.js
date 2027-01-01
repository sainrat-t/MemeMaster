import { resolveApiUrl } from '../native/runtime';

/**
 * Shared Fantasy Box-Office Cinema Metadata:
 *  - 18 TMDB Genres with Videoclub Rayon colors & 3-letter codes (brief cassette §3)
 *  - French language display names, visa discs, French date formatters
 *  - Sticker family grammar & SVG icons (brief stickers §1 & §reveal)
 *  - Case tier ranks (manifesto §4.2)
 */

export const GENRE_META = {
  ACT: { code: 'ACT', tmdbId: 28,    name: 'Action',          bg: '#E4572E', ink: '#FFFFFF' },
  AVE: { code: 'AVE', tmdbId: 12,    name: 'Aventure',        bg: '#D08C3A', ink: '#141518' },
  ANI: { code: 'ANI', tmdbId: 16,    name: 'Animation',       bg: '#FF9F1C', ink: '#141518' },
  COM: { code: 'COM', tmdbId: 35,    name: 'Comédie',         bg: '#F4C430', ink: '#141518' },
  CRI: { code: 'CRI', tmdbId: 80,    name: 'Crime',           bg: '#4A4E57', ink: '#FFFFFF' },
  DOC: { code: 'DOC', tmdbId: 99,    name: 'Documentaire',    bg: '#B3A88E', ink: '#141518' },
  DRA: { code: 'DRA', tmdbId: 18,    name: 'Drame',           bg: '#3D6FD8', ink: '#FFFFFF' },
  FAM: { code: 'FAM', tmdbId: 10751, name: 'Familial',        bg: '#8CCB4F', ink: '#141518' },
  FAN: { code: 'FAN', tmdbId: 14,    name: 'Fantastique',     bg: '#2E9C6C', ink: '#FFFFFF' },
  GUE: { code: 'GUE', tmdbId: 10752, name: 'Guerre',          bg: '#6B7A3A', ink: '#FFFFFF' },
  HIS: { code: 'HIS', tmdbId: 36,    name: 'Histoire',        bg: '#8C5A3C', ink: '#FFFFFF' },
  HOR: { code: 'HOR', tmdbId: 27,    name: 'Horreur',         bg: '#B3122E', ink: '#FFFFFF' },
  MUS: { code: 'MUS', tmdbId: 10402, name: 'Musique',         bg: '#D94F9C', ink: '#FFFFFF' },
  MYS: { code: 'MYS', tmdbId: 9648,  name: 'Mystère',         bg: '#4B5BA6', ink: '#FFFFFF' },
  ROM: { code: 'ROM', tmdbId: 10749, name: 'Romance',         bg: '#F49AC1', ink: '#141518' },
  SF:  { code: 'SF',  tmdbId: 878,   name: 'Science-fiction', bg: '#17A8C4', ink: '#141518' },
  THR: { code: 'THR', tmdbId: 53,    name: 'Thriller',        bg: '#7A2E8E', ink: '#FFFFFF' },
  WES: { code: 'WES', tmdbId: 37,    name: 'Western',         bg: '#8B4A2B', ink: '#FFFFFF' },
};

export const GENRE_LIST = Object.values(GENRE_META);

export const TMDB_GENRE_ID_TO_CODE = Object.fromEntries(
  GENRE_LIST.map((g) => [g.tmdbId, g.code]),
);

const LEGACY_THEME_TO_GENRE = {
  humor: 'COM',
  gaming: 'SF',
  sports: 'ACT',
  science: 'DOC',
  animals: 'FAM',
  music: 'MUS',
  irl: 'AVE',
  culture: 'DRA',
  cooking: 'COM',
};

const GENRE_NAME_TO_CODE = Object.fromEntries(
  GENRE_LIST.map((g) => [g.name.toLowerCase(), g.code]),
);

/** Resolve any genre input (code 'DRA', TMDB id 18, French name 'Drame', or legacy theme) to a GENRE_META entry. */
export function resolveGenre(input) {
  if (input == null) return null;
  if (typeof input === 'number' && TMDB_GENRE_ID_TO_CODE[input]) {
    return GENRE_META[TMDB_GENRE_ID_TO_CODE[input]];
  }
  const str = String(input).trim();
  if (!str) return null;
  const upper = str.toUpperCase();
  if (GENRE_META[upper]) return GENRE_META[upper];
  const lower = str.toLowerCase();
  if (GENRE_NAME_TO_CODE[lower]) return GENRE_META[GENRE_NAME_TO_CODE[lower]];
  if (LEGACY_THEME_TO_GENRE[lower]) return GENRE_META[LEGACY_THEME_TO_GENRE[lower]];
  const asNum = Number(str);
  if (Number.isFinite(asNum) && TMDB_GENRE_ID_TO_CODE[asNum]) {
    return GENRE_META[TMDB_GENRE_ID_TO_CODE[asNum]];
  }
  return null;
}

/** Returns 1 or 2 resolved GENRE_META entries for a tape/film object. */
export function resolveFilmGenres(tape) {
  const raw = Array.isArray(tape?.genres) ? tape.genres : [];
  const resolved = [];
  for (const g of raw) {
    const meta = resolveGenre(g);
    if (meta && !resolved.some((r) => r.code === meta.code)) {
      resolved.push(meta);
    }
    if (resolved.length >= 2) break;
  }
  if (resolved.length === 0) {
    const fallback = resolveGenre(tape?.theme) || GENRE_META.DRA;
    resolved.push(fallback);
  }
  return resolved;
}

export const LANGUAGE_FR = {
  fr: 'français',
  en: 'anglais',
  ja: 'japonais',
  ko: 'coréen',
  es: 'espagnol',
  it: 'italien',
  de: 'allemand',
  pt: 'portugais',
  zh: 'mandarin',
  cn: 'cantonais',
  ar: 'arabe',
  ru: 'russe',
  hi: 'hindi',
  sv: 'suédois',
  da: 'danois',
  no: 'norvégien',
  pl: 'polonais',
  tr: 'turc',
  th: 'thaï',
  fa: 'persan',
  nl: 'néerlandais',
  el: 'grec',
  ro: 'roumain',
  he: 'hébreu',
};

export function formatOriginalLanguage(code, explicitLabel = null) {
  const name = formatLanguageNameFr(code, explicitLabel);
  if (!name) return null;
  return name.toLowerCase().startsWith('vo ') ? name : `VO ${name}`;
}

export function formatLanguageNameFr(code, explicitLabel = null) {
  if (explicitLabel && String(explicitLabel).trim()) {
    const clean = String(explicitLabel).trim();
    return clean.replace(/^vo\s+/i, '').trim() || null;
  }
  if (!code) return null;
  const norm = String(code).trim().toLowerCase();
  return LANGUAGE_FR[norm] || norm;
}

export const COUNTRY_FR = {
  FR: 'France',
  US: 'États-Unis',
  GB: 'Royaume-Uni',
  UK: 'Royaume-Uni',
  JP: 'Japon',
  KR: 'Corée du Sud',
  IT: 'Italie',
  ES: 'Espagne',
  DE: 'Allemagne',
  BE: 'Belgique',
  CA: 'Canada',
  CH: 'Suisse',
  IR: 'Iran',
  SE: 'Suède',
  DK: 'Danemark',
  NO: 'Norvège',
  FI: 'Finlande',
  BR: 'Brésil',
  MX: 'Mexique',
  CN: 'Chine',
  TW: 'Taïwan',
  HK: 'Hong Kong',
  IN: 'Inde',
  AU: 'Australie',
  NZ: 'Nouvelle-Zélande',
  IE: 'Irlande',
  PL: 'Pologne',
  PT: 'Portugal',
  AR: 'Argentine',
  NL: 'Pays-Bas',
  AT: 'Autriche',
  CZ: 'Tchéquie',
  RO: 'Roumanie',
  GR: 'Grèce',
  TR: 'Turquie',
  MA: 'Maroc',
  DZ: 'Algérie',
  TN: 'Tunisie',
  SN: 'Sénégal',
};

let _frRegionNames = null;
export function formatCountryNameFr(code) {
  if (!code) return '';
  const iso = String(code).trim().toUpperCase().slice(0, 2);
  if (!iso) return '';
  if (COUNTRY_FR[iso]) return COUNTRY_FR[iso];
  try {
    if (!_frRegionNames && typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
      _frRegionNames = new Intl.DisplayNames(['fr'], { type: 'region' });
    }
    return _frRegionNames?.of(iso) || iso;
  } catch {
    return iso;
  }
}

/** Normalizes single or multi-director fields into a deduplicated string array. */
export function resolveDirectors(tapeOrDirectors) {
  if (!tapeOrDirectors) return [];
  const rawList = Array.isArray(tapeOrDirectors)
    ? tapeOrDirectors
    : Array.isArray(tapeOrDirectors?.directors)
      ? tapeOrDirectors.directors
      : typeof tapeOrDirectors === 'string'
        ? [tapeOrDirectors]
        : tapeOrDirectors?.director
          ? [tapeOrDirectors.director]
          : [];
  const out = [];
  for (const entry of rawList) {
    if (!entry) continue;
    for (const part of String(entry).split(/\s*[·•,]\s*/)) {
      const clean = part.trim();
      if (clean && !out.some((d) => d.toLowerCase() === clean.toLowerCase())) {
        out.push(clean);
      }
    }
  }
  return out;
}

/** Full director list separated by " · " (for J-card & INFOS drawer). */
export function formatDirectorsFull(tapeOrDirectors) {
  return resolveDirectors(tapeOrDirectors).join(' · ');
}

/**
 * Compact director line for the cassette back label:
 * Single director -> full name ("Claire Vasseur");
 * Multiple directors -> first-name initial + surname ("M. Rumani, N. Slomka").
 */
export function formatDirectorsShort(tapeOrDirectors) {
  const list = resolveDirectors(tapeOrDirectors);
  if (list.length <= 1) return list[0] || '';
  return list
    .map((full) => {
      const parts = full.split(/\s+/).filter(Boolean);
      if (parts.length <= 1) return full;
      const first = parts[0];
      const surname = parts.slice(1).join(' ');
      return `${first[0].toUpperCase()}. ${surname}`;
    })
    .join(', ');
}

export function formatVisaTextFr(certificationFr) {
  const visa = normalizeVisa(certificationFr);
  if (!visa) return '';
  if (visa.label === 'TP') return 'tous publics';
  return visa.label;
}

/**
 * Normalizes French age certification (`TP`, `12`, `16`, `18`, `-12`, etc.).
 * Returns `{ label: 'TP' | '-12' | '-16' | '-18', restricted: boolean } | null`.
 * Never defaults missing visa to TP (brief cassette §3).
 */
export function normalizeVisa(certificationFr) {
  if (!certificationFr) return null;
  const raw = String(certificationFr).trim().toUpperCase();
  if (!raw || raw === 'NONE' || raw === 'NULL' || raw === 'N/A') return null;
  if (raw === 'TP' || raw === 'U' || raw === 'TOUS PUBLICS') {
    return { label: 'TP', restricted: false };
  }
  const digits = raw.replace(/[^0-9]/g, '');
  if (digits === '12' || digits === '16' || digits === '18') {
    return { label: `-${digits}`, restricted: true };
  }
  return null;
}

/** Formats minutes into "1h52" (compact) or "1 h 52" (spaced). */
export function formatFilmRuntime(minutesOrStr, spaced = false) {
  if (typeof minutesOrStr === 'number' && Number.isFinite(minutesOrStr) && minutesOrStr > 0) {
    const mins = Math.round(minutesOrStr);
    const h = Math.floor(mins / 60);
    const m = String(mins % 60).padStart(2, '0');
    if (h <= 0) return `${mins} min`;
    return spaced ? `${h} h ${m}` : `${h}h${m}`;
  }
  if (typeof minutesOrStr === 'string' && minutesOrStr.trim()) {
    return minutesOrStr.trim();
  }
  return '';
}

const FR_MONTHS_SHORT = [
  'JANV.', 'FÉV.', 'MARS', 'AVR.', 'MAI', 'JUIN',
  'JUIL.', 'AOÛT', 'SEPT.', 'OCT.', 'NOV.', 'DÉC.',
];
const FR_MONTHS_STAMP = [
  'JANV', 'FÉV', 'MARS', 'AVR', 'MAI', 'JUIN',
  'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC',
];
const FR_DAYS_SHORT = ['DIM.', 'LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.'];

/** Formats a date string/Date as "14 JANV 2027" for DERNIÈRE SÉANCE stamp. */
export function formatFrenchStampDate(dateInput) {
  if (!dateInput) return '';
  const raw = String(dateInput).trim();
  if (/^\d{1,2}\s+[A-ZÉÛ.]+\s+\d{4}$/i.test(raw)) return raw.toUpperCase();
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return raw.toUpperCase();
  return `${d.getUTCDate()} ${FR_MONTHS_STAMP[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** Formats a date as "MER. 9 DÉC." for upcoming release price tag / J-card LCD. */
export function formatFrenchReleaseTag(dateInput, includeWeekday = true) {
  if (!dateInput) return '';
  const raw = String(dateInput).trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.toUpperCase();
  const d = new Date(raw.length === 10 ? `${raw}T12:00:00Z` : raw);
  if (Number.isNaN(d.getTime())) return raw.toUpperCase();
  const dayNum = d.getUTCDate();
  const mon = FR_MONTHS_SHORT[d.getUTCMonth()];
  if (!includeWeekday) return `${dayNum} ${mon}`;
  const dow = FR_DAYS_SHORT[d.getUTCDay()];
  return `${dow} ${dayNum} ${mon}`;
}

/** Formats a date as "9/12" for the Caddy spine LCD. */
export function formatSpineDayMonth(dateInput) {
  if (!dateInput) return '';
  const raw = String(dateInput).trim();
  if (/^\d{1,2}\/\d{1,2}$/.test(raw)) return raw;
  const d = new Date(raw.length === 10 ? `${raw}T12:00:00Z` : raw);
  if (Number.isNaN(d.getTime())) return raw;
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
}

/** Resolves the effective release date (if postponed, the updated date replaces the old one). */
export function resolveEffectiveReleaseDate(tape) {
  if (!tape) return null;
  return (
    tape.newReleaseDate ||
    tape.new_release_date ||
    tape.releaseDate ||
    tape.release_date ||
    null
  );
}

/**
 * True when the cassette carries the permanent orange pre-release sticker on its case lid:
 *  - The server flag (`pulledBeforeRelease`), set once at pull time, decides whenever it is present.
 *  - Without a flag (lab, previews): upcoming / postponed film, or `pulledAt < releaseDate`.
 * Once placed on a case, the orange sticker stays permanently even after the film releases!
 */
export function hasPreReleaseTag(tape) {
  if (!tape) return false;
  if (tape.pulledBeforeRelease === true || tape.pulled_before_release === true) return true;
  if (tape.pulledBeforeRelease === false || tape.pulled_before_release === false) return false;
  const st = String(tape.filmStatus || tape.film_status || '').toUpperCase();
  if (
    st === 'UPCOMING' ||
    st === 'EN SALLE MERCREDI PROCHAIN' ||
    st === 'POSTPONED' ||
    st === 'SORTIE REPORTÉE'
  ) {
    return true;
  }
  const rel = resolveEffectiveReleaseDate(tape);
  const pulled = tape.pulledAt || tape.pulled_at;
  if (rel && pulled) {
    const relDate = new Date(String(rel).length === 10 ? `${rel}T00:00:00Z` : rel);
    const pulledDate = new Date(pulled);
    if (!Number.isNaN(relDate.getTime()) && !Number.isNaN(pulledDate.getTime())) {
      return pulledDate.getTime() < relDate.getTime();
    }
  }
  return false;
}

/** True when the cassette carries Émile's decorative promotional SubBadger™ sticker (crafted at his workshop). */
export function hasSubBadgerPromo(tape) {
  if (!tape) return false;
  if (tape.hasSubBadgerPromo === true) return true;
  const list = tape.decorativeStickers || tape.decorative_stickers;
  return Array.isArray(list) && list.some((d) => d && d.code === 'sub_badger');
}

/** Formats a French integer with narrow non-breaking spaces ("2 140"). */
export function formatFrenchInt(val) {
  if (val == null || !Number.isFinite(Number(val))) return '—';
  return Math.round(Number(val)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
}

/**
 * Resolves TMDB poster URL (`w500` covers the 2:3 front poster cleanly).
 * Routes `image.tmdb.org` through the same-origin `/tmdb-img` reverse proxy (Vite dev & Caddy prod)
 * because `image.tmdb.org` does not send `Access-Control-Allow-Origin` for WebGL Canvas textures.
 */
export function resolveTmdbPosterUrl(posterPath) {
  if (!posterPath || typeof posterPath !== 'string') return null;
  const clean = posterPath.trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) {
    const tmdbMatch = clean.match(/^https?:\/\/image\.tmdb\.org(\/t\/p\/.+)$/i);
    if (tmdbMatch) return resolveApiUrl(`/tmdb-img${tmdbMatch[1]}`);
    return clean;
  }
  if (clean.startsWith('/tmdb-img/')) return resolveApiUrl(clean);
  const path = clean.startsWith('/') ? clean : `/${clean}`;
  return resolveApiUrl(`/tmdb-img/t/p/w500${path}`);
}

/**
 * Case tiers (manifesto §4.2): tier index determines gameplay multi & recycle multiplier.
 */
export const CASE_TIERS = {
  0: { tier: 0, label: 'Standard', multiText: '+0', multiAdd: 0, multiTimes: 1, recycleMult: 1.0 },
  1: { tier: 1, label: 'Foil', multiText: '+0,1 multi', multiAdd: 0.1, multiTimes: 1, recycleMult: 1.5 },
  2: { tier: 2, label: 'Prismatique', multiText: '+0,2 multi', multiAdd: 0.2, multiTimes: 1, recycleMult: 2.5 },
  3: { tier: 3, label: 'Gold', multiText: '+0,4 multi', multiAdd: 0.4, multiTimes: 1, recycleMult: 5.0 },
  4: { tier: 4, label: 'Glitch', multiText: '×1,5 multi', multiAdd: 0, multiTimes: 1.5, recycleMult: 10.0 },
};

export const CASE_VARIANT_TO_TIER = {
  none: 0,
  standard: 0,
  foil: 1,
  holo_foil: 1,
  prisma: 2,
  holo_prismatic: 2,
  neon90s: 2,
  halloween: 2,
  winter: 2,
  gold: 3,
  holo_gold: 3,
  glitch: 4,
  holo_glitch: 4,
};

export function getCaseTier(holoOrTier) {
  if (typeof holoOrTier === 'number' && CASE_TIERS[holoOrTier]) return holoOrTier;
  const key = String(holoOrTier || 'none').toLowerCase();
  return CASE_VARIANT_TO_TIER[key] ?? 0;
}

export function getCaseRevealRuleText(holoOrTier) {
  const tier = getCaseTier(holoOrTier);
  const info = CASE_TIERS[tier] || CASE_TIERS[0];
  if (tier <= 0) return null;
  return `${info.multiText} sur toute ta programmation`;
}

/** Sticker family grammar & SVG icons (verbatim from build-stickers-jeu.mjs). */
export const STICKER_FAMILIES = {
  acquis: {
    id: 'acquis',
    name: 'Acquis',
    shape: 'Rectangle perforé',
    iconSvg:
      '<svg viewBox="0 0 22 14" aria-hidden="true"><rect x="1" y="1.5" width="20" height="11" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><line x1="15" y1="3" x2="15" y2="11" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1.4 1.6"/></svg>',
  },
  pari: {
    id: 'pari',
    name: 'Pari',
    shape: 'Sceau rond',
    iconSvg:
      '<svg viewBox="0 0 22 14" aria-hidden="true"><circle cx="11" cy="7" r="6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11" cy="7" r="3.4" fill="none" stroke="currentColor" stroke-width="1"/></svg>',
  },
  surcharge: {
    id: 'surcharge',
    name: 'Surcharge',
    shape: 'Bandeau à pans coupés',
    iconSvg:
      '<svg viewBox="0 0 22 14" aria-hidden="true"><path d="M3,3.5 H19 L21,5.5 V8.5 L19,10.5 H3 L1,8.5 V5.5 Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  },
  joker: {
    id: 'joker',
    name: 'Joker',
    shape: 'Découpe à la silhouette',
    iconSvg:
      '<svg viewBox="0 0 22 14" aria-hidden="true"><rect x="2" y="6" width="18" height="7" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M2,5 L19,1.6 L19.6,4 L2.6,7.3 Z" fill="currentColor"/></svg>',
  },
};
