/**
 * Le vestiaire : la seule liste des tenues, chapeaux et accessoires qu'un villageois peut porter.
 * Le serveur a la même dans `backend/app/services/avatar_service.py`.
 */
import { TENUES_JOUEUR } from './tenues.js';
import { CHAPEAUX_CATALOG } from './chapeaux.js';
import { OBJETS_CATALOG } from './objets.js';

const ids = (l) => l.map((o) => o.id).filter(Boolean);
export const TENUES = ids(TENUES_JOUEUR);
export const CHAPEAUX = ids(CHAPEAUX_CATALOG);
export const ACCESSOIRES = ids(OBJETS_CATALOG);

export const tenueValide = (id) => (TENUES.includes(id) ? id : 'ouvreur');
export const chapeauValide = (id) => (CHAPEAUX.includes(id) ? id : null);
export const accessoireValide = (id) => (ACCESSOIRES.includes(id) ? id : null);
