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
  if (explicitLabel && String(explicitLabel).trim()) {
    const clean = String(explicitLabel).trim();
    return clean.toLowerCase().startsWith('vo') ? clean : `VO ${clean}`;
  }
  if (!code) return null;
  const norm = String(code).trim().toLowerCase();
  const label = LANGUAGE_FR[norm] || norm;
  return `VO ${label}`;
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

/** Formats a French integer with narrow non-breaking spaces ("2 140"). */
export function formatFrenchInt(val) {
  if (val == null || !Number.isFinite(Number(val))) return '—';
  return Math.round(Number(val)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202f');
}

/**
 * Resolves TMDB poster URL (`w500` covers the 442px J-card slot cleanly; CORS verified).
 */
export function resolveTmdbPosterUrl(posterPath) {
  if (!posterPath || typeof posterPath !== 'string') return null;
  const clean = posterPath.trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) return clean;
  const path = clean.startsWith('/') ? clean : `/${clean}`;
  return `https://image.tmdb.org/t/p/w500${path}`;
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
  return `${info.multiText} sur toute ton affiche`;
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

/**
 * Computes "fil rouge" links (shared top-3 actor or director) among playable films in a collection.
 * ARCHIVED films never get a fil rouge (brief cassette §4).
 */
export function computePlayableCollectionLinks(cards = []) {
  const playable = cards.filter((c) => {
    const st = String(c?.film_status || c?.short?.film_status || c?.short?.status || '').toUpperCase();
    if (c?.is_lost_media || st === 'ARCHIVED' || st === 'LOST_MEDIA') return false;
    return true;
  });

  // Deduplicate by film id so multiple copies of the SAME film don't link to themselves
  const byFilm = new Map();
  for (const c of playable) {
    const filmId = c.film_id || c.video_id;
    if (!filmId || byFilm.has(filmId)) continue;
    const title = c.short?.clean_title || c.title || '';
    const cast = Array.isArray(c.short?.cast) ? c.short.cast.slice(0, 3) : Array.isArray(c.cast) ? c.cast.slice(0, 3) : [];
    const director = c.short?.director || c.director || null;
    byFilm.set(filmId, { filmId, title, cast, director });
  }

  const films = Array.from(byFilm.values());
  const linksByFilm = new Map();
  const pushLink = (filmId, entry) => {
    if (!linksByFilm.has(filmId)) linksByFilm.set(filmId, []);
    const list = linksByFilm.get(filmId);
    if (!list.some((x) => x.film_id === entry.film_id && x.who === entry.who && x.kind === entry.kind)) {
      list.push(entry);
    }
  };

  for (let i = 0; i < films.length; i++) {
    for (let j = i + 1; j < films.length; j++) {
      const a = films[i];
      const b = films[j];
      if (a.director && b.director && a.director.toLowerCase() === b.director.toLowerCase()) {
        pushLink(a.filmId, { who: a.director, kind: 'réal.', film_id: b.filmId, film_title: b.title });
        pushLink(b.filmId, { who: b.director, kind: 'réal.', film_id: a.filmId, film_title: a.title });
      }
      for (const actorA of a.cast) {
        if (!actorA) continue;
        const normA = actorA.toLowerCase();
        if (b.cast.some((actorB) => actorB && actorB.toLowerCase() === normA)) {
          pushLink(a.filmId, { who: actorA, kind: 'acteur', film_id: b.filmId, film_title: b.title });
          pushLink(b.filmId, { who: actorA, kind: 'acteur', film_id: a.filmId, film_title: a.title });
        }
      }
    }
  }

  return linksByFilm;
}
