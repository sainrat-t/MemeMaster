import { CASE_VARIANT_TO_TIER } from '../poc/cinemaMeta.js';

/** Finition d'un boîtier, ramenée aux six tons que l'interface sait peindre. */
export type TonBoitier = 'standard' | 'foil' | 'prisme' | 'gold' | 'diamant' | 'noir';

const TON_PAR_PALIER: readonly TonBoitier[] = ['standard', 'foil', 'prisme', 'gold', 'diamant'];

/**
 * Palier 0 à 4 (manifeste §4.2). Le code se lit dans la table, jamais par morceau de mot :
 * tous les codes du serveur commencent par « holo_ », Foil compris.
 */
export function inferCaseTier(finishCode?: string | null, explicitTier?: number | null): number {
  if (typeof explicitTier === 'number' && explicitTier > 0) return Math.min(explicitTier, 4);
  const code = String(finishCode || 'none').toLowerCase();
  return (CASE_VARIANT_TO_TIER as Record<string, number>)[code] ?? 0;
}

export function resolveCaseTone(
  finishCode?: string | null,
  explicitTier?: number | null,
  displayName?: string | null,
): TonBoitier {
  if (/noir/i.test(`${finishCode ?? ''} ${displayName ?? ''}`)) return 'noir';
  return TON_PAR_PALIER[inferCaseTier(finishCode, explicitTier)];
}
