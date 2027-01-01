/**
 * La sieste de Joseph, dans son hamac, à bord du « Chat Mouillé ». De temps en temps seulement : on tire au sort par
 * tranche de vingt minutes, plus souvent la nuit. Quand il dort, il n'est pas au bord du quai.
 */
import type { MomentDuJour } from '../domain/semaine';
import { hasard } from './lot';

const TRANCHE = 20 * 60_000;
const CHANCES: Record<MomentDuJour, number> = { jour: 0.3, soir: 0.35, nuit: 0.6 };

export const faitLaSieste = (moment: MomentDuJour, maintenant = Date.now()): boolean =>
  hasard(Math.floor(maintenant / TRANCHE) * 7919 + 13)() < CHANCES[moment];
