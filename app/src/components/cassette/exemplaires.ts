/** Lequel de mes exemplaires d'un film montrer en premier : la même réponse dans la Vidéothèque et sur sa fiche. */
import { HOLO_LABELS, rarityRank } from '../../api/cardMapper';
import type { UserCard } from '../../api/types';
import { STICKER_CATALOG } from '../../poc/catalog.js';
import { apportsStickers } from './apports';

const catalogue = STICKER_CATALOG as Record<string, { rarity?: string }>;

const boitier = (c: UserCard) => HOLO_LABELS[c.holo_variant]?.mult ?? 1;
const rareteStickers = (codes: string[]) => Math.max(-1, ...codes.map((code) => rarityRank(catalogue[code]?.rarity ?? 'common')));

/**
 * Le plus beau boîtier, puis le plus de stickers, puis le sticker le plus rare. À égalité, le plus récent.
 * Ce qu'une cassette peut rapporter cette semaine n'entre pas en compte (manifeste §0.3).
 */
export function comparerExemplaires(a: UserCard, b: UserCard): number {
  const ecartBoitier = boitier(b) - boitier(a);
  if (ecartBoitier) return ecartBoitier;
  const [sa, sb] = [a, b].map((c) => apportsStickers(c).map((s) => s.code));
  return (
    sb.length - sa.length ||
    rareteStickers(sb) - rareteStickers(sa) ||
    b.pulled_at.localeCompare(a.pulled_at) ||
    a.id.localeCompare(b.id)
  );
}
