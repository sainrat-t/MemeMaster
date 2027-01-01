import type { UserCard } from './types';

export const RARITY_ORDER = [
  'common',
  'uncommon',
  'rare',
  'epic',
  'legendary',
  'mythic',
  'iconic',
] as const;

export const RARITY_LABELS: Record<string, { code: string; name: string; color: string; bg: string; fg: string }> = {
  common: { code: 'C', name: 'Common', color: '#8A8E96', bg: 'linear-gradient(90deg, #6F737B 0%, #8A8E96 45%, #6F737B 100%)', fg: '#FFFFFF' },
  uncommon: { code: 'UC', name: 'Uncommon', color: '#24B46A', bg: 'linear-gradient(90deg, #1A8F52 0%, #24B46A 45%, #1A8F52 100%)', fg: '#FFFFFF' },
  rare: { code: 'R', name: 'Rare', color: '#3D7BFF', bg: 'linear-gradient(90deg, #2C5BC9 0%, #3D7BFF 45%, #2C5BC9 100%)', fg: '#FFFFFF' },
  epic: { code: 'E', name: 'Epic', color: '#9352FF', bg: 'linear-gradient(90deg, #6E3FCB 0%, #9B5CFF 45%, #6E3FCB 100%)', fg: '#FFFFFF' },
  legendary: { code: 'L', name: 'Legendary', color: '#E7C256', bg: 'linear-gradient(90deg, #8C6A2E 0%, #F4DC97 45%, #A8823A 70%, #E9CB7E 100%)', fg: '#141518' },
  mythic: { code: 'M', name: 'Mythic', color: '#FF2E5B', bg: 'linear-gradient(90deg, #C22A47 0%, #FF3B5C 45%, #C22A47 100%)', fg: '#FFFFFF' },
  iconic: { code: 'I', name: 'Iconic', color: '#FAF8F2', bg: 'linear-gradient(90deg, #E8D9B5 0%, #FFFFFF 45%, #EAD8A8 100%)', fg: '#141518' },
};

export const HOLO_LABELS: Record<string, { pocId: string; name: string; mult: number; swatch: string }> = {
  none: { pocId: 'none', name: 'Standard', mult: 1, swatch: '#F2EEE2' },
  holo_foil: { pocId: 'foil', name: 'Foil', mult: 1.5, swatch: 'linear-gradient(180deg, #E9ECEF 0%, #FFFFFF 28%, #C9CED4 50%, #F4F6F8 70%, #D5D9DE 100%)' },
  holo_prismatic: { pocId: 'prisma', name: 'Prismatique', mult: 2.5, swatch: 'linear-gradient(180deg, #FFD6E0 0%, #FFF3C4 25%, #D4FFE4 50%, #D6ECFF 75%, #EBD9FF 100%)' },
  holo_gold: { pocId: 'gold', name: 'Gold', mult: 5, swatch: 'linear-gradient(180deg, #C9A24A 0%, #F6E3A1 30%, #B8892F 55%, #F2D88A 80%, #A87A22 100%)' },
  holo_glitch: { pocId: 'glitch', name: 'Glitch', mult: 10, swatch: 'linear-gradient(180deg, #00F5D4 0%, #1F2126 48%, #FF006E 100%)' },
};

export const ARCHETYPE_META: Record<string, { code: string; short: string; name: string; color: string }> = {
  humor: { code: 'humor', short: 'HUMOR', name: 'Humor & Comedy', color: '#C98F00' },
  gaming: { code: 'gaming', short: 'GAMING', name: 'Gaming & Esports', color: '#7A4FE0' },
  sports: { code: 'sports', short: 'SPORTS', name: 'Sports & Fitness', color: '#D63C3C' },
  science: { code: 'science', short: 'SCIENCE', name: 'Science & Tech', color: '#1C8FA8' },
  animals: { code: 'animals', short: 'ANIMALS', name: 'Animals & Nature', color: '#2FA85A' },
  music: { code: 'music', short: 'MUSIC', name: 'Music & Performance', color: '#C93D8C' },
  irl: { code: 'irl', short: 'DIY', name: 'DIY', color: '#D06A12' },
  culture: { code: 'culture', short: 'CULTURE', name: 'Culture, Stories & Facts', color: '#4F5BD5' },
  cooking: { code: 'cooking', short: 'COOKING', name: 'Cooking & Food', color: '#3CC7A5' },
};

export function normalizeRarity(rarity: string): string {
  if (rarity === 'super_rare') return 'epic';
  if (rarity === 'ultra_rare') return 'legendary';
  return RARITY_LABELS[rarity] ? rarity : 'common';
}

export function normalizeTheme(theme: string): string {
  if (theme === 'arts') return 'music';
  if (theme === 'skills') return 'irl';
  return ARCHETYPE_META[theme] ? theme : 'humor';
}

export function rarityRank(rarity: string): number {
  const norm = normalizeRarity(rarity);
  const idx = RARITY_ORDER.indexOf(norm as (typeof RARITY_ORDER)[number]);
  return idx >= 0 ? idx : 0;
}

export function formatCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function formatErasedDate(erasedAt?: string | null): string {
  if (!erasedAt) return '';
  const d = new Date(erasedAt);
  if (Number.isNaN(d.getTime())) return String(erasedAt).toUpperCase();
  const day = String(d.getUTCDate()).padStart(2, '0');
  const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const month = months[d.getUTCMonth()] || 'NOV';
  return `${day} ${month} ${d.getUTCFullYear()}`;
}

export function resolveMmDvNumber(mmDvNumber?: string | null, videoId = ''): string {
  if (mmDvNumber) {
    const digits = mmDvNumber.replace(/\D/g, '');
    if (digits) return digits.padStart(4, '0');
  }
  const hashNum = Array.from(videoId).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 9999, 100);
  return String(hashNum).padStart(4, '0');
}

/**
 * Converts a backend UserCard into the exact tape object consumed by
 * app/src/poc/scene/Cassette3D.js & CassetteTextures.js.
 */
export function userCardToPocTape(
  card: UserCard,
  extra?: { isNew?: boolean; isDup?: boolean; ownedCopies?: number },
) {
  const rarity = normalizeRarity(card.current_rarity);
  const pullRarity = normalizeRarity(card.rarity_at_pull);
  const theme = normalizeTheme(card.short.theme);
  const holoInfo = HOLO_LABELS[card.holo_variant] || HOLO_LABELS.none;
  const filmStatus = (card.short.film_status || '').toUpperCase();
  const isLost = Boolean(
    card.is_lost_media || card.short.status === 'lost_media' || filmStatus === 'ARCHIVED',
  );
  const pubDate = card.short.published_at
    ? new Date(card.short.published_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase()
    : '';
  const pulledDate = card.pulled_at ? formatErasedDate(card.pulled_at) : '';
  const erasedDate = isLost
    ? formatErasedDate(card.short.last_showing_date || card.short.erased_at) || 'DERNIÈRE SÉANCE'
    : '';

  const num = resolveMmDvNumber(card.short.mm_dv_number, card.video_id);
  const serialStr = card.serial_number
    ? `${String(card.serial_number).padStart(3, '0')}${card.edition_max_supply ? `/${card.edition_max_supply}` : ''}`
    : '';
  const earlyFrom = card.is_early_pull ? RARITY_LABELS[pullRarity]?.code || 'C' : '';
  const persistedStickers = Array.isArray(card.stickers) ? card.stickers : [];
  const rawDirectors = Array.isArray(card.short.directors) && card.short.directors.length > 0
    ? card.short.directors.filter((d): d is string => Boolean(d && d.trim())).map((d) => d.trim())
    : card.short.director
      ? card.short.director.split(/\s*[·•,]\s*/).map((d) => d.trim()).filter(Boolean)
      : [];
  const rawCreator = (rawDirectors.join(' · ') || card.short.director || card.short.channel_title || '').trim();
  const creator = rawCreator.replace(/^@/, '');
  const directors = rawDirectors.length > 0 ? rawDirectors : creator ? [creator] : [];
  const originCountry = Array.isArray(card.short.origin_country)
    ? card.short.origin_country[0] || ''
    : card.short.origin_country || '';
  const releaseYear =
    card.short.release_year ??
    (card.short.release_date ? Number(String(card.short.release_date).slice(0, 4)) || null : null) ??
    (card.short.published_at ? new Date(card.short.published_at).getUTCFullYear() : null);

  return {
    cardId: card.id,
    videoId: card.short.trailer_youtube_key || card.video_id,
    trailerKey: card.short.trailer_youtube_key ?? card.video_id ?? null,
    num,
    title: card.short.clean_title,
    shortTitle: card.short.clean_title,
    tagline: card.short.tagline ?? null,
    creator,
    director: directors.join(' · '),
    directors,
    year: releaseYear,
    runtimeMinutes: card.short.runtime_minutes ?? null,
    duration: card.short.runtime_minutes
      ? `${Math.floor(card.short.runtime_minutes / 60)}h${String(card.short.runtime_minutes % 60).padStart(2, '0')}`
      : formatDuration(card.short.duration_sec),
    genres: card.short.genres ?? null,
    country: originCountry,
    originCountry: card.short.origin_country ?? null,
    originalLanguage: card.short.original_language ?? null,
    certificationFr: card.short.certification_fr ?? null,
    cast: card.short.cast ?? [],
    posterPath: card.short.poster_path ?? null,
    releaseCopies: card.short.release_copies ?? null,
    firstDaySeances: card.short.first_day_seances ?? null,
    weekNumber: card.short.week_number ?? null,
    lastWeekScreenings: card.short.last_week_screenings ?? null,
    lastWeekRank: card.short.last_week_rank ?? null,
    filmStatus: filmStatus || (isLost ? 'ARCHIVED' : 'IN_THEATERS'),
    pulledBeforeRelease: Boolean(card.pulled_before_release),
    decorativeStickers: card.decorative_stickers ?? [],
    hasSubBadgerPromo: Boolean((card.decorative_stickers || []).some((d) => d.code === 'sub_badger')),
    releaseDate: card.short.release_date ?? null,
    newReleaseDate: card.short.new_release_date ?? null,
    lastShowingDate: card.short.last_showing_date ?? card.short.erased_at ?? null,
    careerBestRank: card.short.career_best_rank ?? null,
    careerTotalScreenings: card.short.career_total_screenings ?? null,
    careerWeeks: card.short.career_weeks ?? null,
    date: pubDate,
    pulledAt: card.pulled_at,
    pulledDate,
    erasedAt: card.short.erased_at ?? null,
    erasedDate,
    copiesLeft: card.short.copies_left ?? null,
    views: isLost ? 0 : card.short.view_count,
    likes: isLost ? 0 : card.short.like_count,
    engagement: isLost ? '' : `${(card.short.engagement_rate * 100).toFixed(1)}%`,
    theme,
    tag: card.short.tag || '#trend',
    rarity,
    holo: holoInfo.pocId,
    isNew: extra?.isNew ?? false,
    isDup: extra?.isDup ?? (Number(extra?.ownedCopies ?? card.owned_copies ?? 1) >= 2),
    ownedCopies: Number(extra?.ownedCopies ?? card.owned_copies ?? 1),
    watched: Boolean(card.watched_at),
    recycled: card.is_recycled,
    revealed: true,
    earlyFrom,
    serial: serialStr,
    lost: isLost,
    proposedBy: '',
    tradedFrom: card.traded_from_username ? `@${card.traded_from_username}` : '',
    recycleValue: card.recycle_value_shards,
    stickers: persistedStickers,
  };
}
