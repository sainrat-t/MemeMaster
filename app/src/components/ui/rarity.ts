import { HOLO_LABELS, normalizeRarity, RARITY_LABELS } from '../../api/cardMapper';

/** Shell gradient for a rarity, read from the shared tokens (aligned with the 3D cassettes). */
export function rarityBg(rarity: string): string {
  const r = normalizeRarity(rarity);
  return r === 'common' || r === 'uncommon' || r === 'rare' ? `var(--rarity-${r}-bg)` : `var(--rarity-${r}-grad)`;
}

/**
 * Text colour that stays readable (4.5:1) on the rarity shell, for small labels.
 * Dark ink on the light and mid shells, white only on Epic.
 */
const READABLE_FG: Record<string, string> = {
  common: '#141518',
  uncommon: '#141518',
  rare: '#141518',
  epic: '#FFFFFF',
  legendary: '#141518',
  mythic: '#141518',
  iconic: '#141518',
};

export function rarityFg(rarity: string): string {
  return READABLE_FG[normalizeRarity(rarity)] || '#141518';
}

export function rarityCode(rarity: string): string {
  return (RARITY_LABELS[normalizeRarity(rarity)] || RARITY_LABELS.common).code;
}

export function rarityName(rarity: string): string {
  return (RARITY_LABELS[normalizeRarity(rarity)] || RARITY_LABELS.common).name;
}

/** Paper label background: plain paper, or the finish swatch for holo variants. */
export function labelBg(holoVariant: string | null | undefined): string {
  return (HOLO_LABELS[holoVariant || 'none'] || HOLO_LABELS.none).swatch;
}

export function finishName(holoVariant: string | null | undefined): string {
  return (HOLO_LABELS[holoVariant || 'none'] || HOLO_LABELS.none).name;
}
