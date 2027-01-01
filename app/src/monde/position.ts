/** Où se tient le joueur sur son île : gardé d'une appli à l'autre, et posé au quai quand il rentre de voyage. */
import { BATEAU, QUAI } from './portPlan';
import type { Depart, LieuId } from './types';

const CLE = 'filmarena_monde_v1';

/** On débarque sur le quai, au pied de la passerelle, tourné vers l'île. Plus loin, la porte du phare répondrait déjà. */
export const DEBARCADERE: Depart = { x: QUAI.x1 - 0.3, z: BATEAU.z, dir: -Math.PI / 2 };

/** Dernière position connue : fermer une appli ramène là où l'on était. */
export function lirePosition(): (Depart & { lieu: LieuId }) | null {
  try {
    const p = JSON.parse(sessionStorage.getItem(CLE) ?? 'null');
    return p && typeof p.x === 'number' && typeof p.z === 'number' && /^(village|hall|maison|videoclub|cineclub|poste|bureau|projection|bateau|salle-[1-5])$/.test(p.lieu) ? p : null;
  } catch {
    return null;
  }
}

export function garderPosition(p: Depart & { lieu: LieuId }): void {
  try {
    sessionStorage.setItem(CLE, JSON.stringify(p));
  } catch {
    /* navigation privée */
  }
}
