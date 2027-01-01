export interface GenreMeta {
  code: string;
  tmdbId: number;
  name: string;
  bg: string;
  ink: string;
}

export interface VisaInfo {
  label: 'TP' | '-12' | '-16' | '-18';
  restricted: boolean;
}

export interface CaseTierInfo {
  tier: number;
  label: string;
  multiText: string;
  multiAdd: number;
  multiTimes: number;
  recycleMult: number;
}

export interface StickerFamilyMeta {
  id: 'acquis' | 'pari' | 'surcharge' | 'joker';
  name: string;
  shape: string;
  iconSvg: string;
}

export const GENRE_META: Record<string, GenreMeta>;
export const GENRE_LIST: GenreMeta[];
export const TMDB_GENRE_ID_TO_CODE: Record<number, string>;
export const LANGUAGE_FR: Record<string, string>;
export const COUNTRY_FR: Record<string, string>;
export const CASE_TIERS: Record<number, CaseTierInfo>;
export const CASE_VARIANT_TO_TIER: Record<string, number>;
export const STICKER_FAMILIES: Record<'acquis' | 'pari' | 'surcharge' | 'joker', StickerFamilyMeta>;

export function resolveGenre(input: string | number | null | undefined): GenreMeta | null;
export function resolveFilmGenres(tape: unknown): GenreMeta[];
export function formatOriginalLanguage(code?: string | null, explicitLabel?: string | null): string | null;
export function formatLanguageNameFr(code?: string | null, explicitLabel?: string | null): string | null;
export function formatCountryNameFr(code?: string | null): string;
export function resolveDirectors(tapeOrDirectors: unknown): string[];
export function formatDirectorsFull(tapeOrDirectors: unknown): string;
export function formatDirectorsShort(tapeOrDirectors: unknown): string;
export function formatVisaTextFr(certificationFr?: string | null): string;
export function normalizeVisa(certificationFr?: string | null): VisaInfo | null;
export function formatFilmRuntime(minutesOrStr?: number | string | null, spaced?: boolean): string;
export function formatFrenchStampDate(dateInput?: string | Date | null): string;
export function formatFrenchReleaseTag(dateInput?: string | Date | null, includeWeekday?: boolean): string;
export function formatSpineDayMonth(dateInput?: string | Date | null): string;
export function resolveEffectiveReleaseDate(tape: unknown): string | null;
export function hasPreReleaseTag(tape: unknown): boolean;
export function hasSubBadgerPromo(tape: unknown): boolean;
export function formatFrenchInt(val?: number | string | null): string;
export function resolveTmdbPosterUrl(posterPath?: string | null): string | null;
export function getCaseTier(holoOrTier?: string | number | null): number;
export function getCaseRevealRuleText(holoOrTier?: string | number | null): string | null;
