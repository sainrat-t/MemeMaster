/** Villageois du monde : l'avatar d'un joueur, ses matériaux courbés comme le reste du décor. */
import { getEspeceSpec, isEspeceLancement } from '../poc/scene/village/especes.js';
import type { Bras } from '../components/poste/tampon3d';
import { couleursManche } from '../poc/scene/village/tenues.js';
import { createVillageois, type VillageoisInstance } from '../poc/scene/village/Villageois3D.js';
import { accessoireValide, chapeauValide, tenueValide } from '../poc/scene/village/vestiaire.js';
import { courberObjet } from './courbure';

/**
 * Taille des personnages dans le monde (22/12 : +25 %, ils paraissaient petits devant les portes).
 * Le modèle garde ses mesures ; hauteurs, foulée et distances du monde se calculent d'ici.
 */
export const TAILLE = 1.25;

/** Dessous des cuisses dans la pose assise (bassin à 0,30, rayon de cuisse ~0,06). */
const ASSISE_MODELE = 0.24;
/** Dessus des lattes d'un banc du village (`banc` dans `batiments.ts`). */
const ASSISE_BANC = 0.395;
/** Position verticale du groupe pour poser le personnage sur une assise à `y` du sol. */
export const hauteurAssise = (y = ASSISE_BANC): number => y - ASSISE_MODELE * TAILLE;

/** Met un villageois à la taille du monde : sa foulée suit, pour que les pattes ne glissent pas. */
export function agrandir<T extends VillageoisInstance>(v: T): T {
  v.group.scale.setScalar(TAILLE);
  const maj = v.update.bind(v);
  v.update = ((dt: number, m?: { vitesse?: number; virage?: number }) =>
    maj(dt, m && { ...m, vitesse: (m.vitesse ?? 0) / TAILLE })) as T['update'];
  return v;
}

/** `repos` : l'animation au repos, objet en main ou non. */
export type Villageois = VillageoisInstance & { repos: string };

/** L'avatar enregistré, ramené à ce que le modèle sait construire. */
function apparence(avatar: Record<string, unknown> | null) {
  const a = (avatar && isEspeceLancement(String(avatar.espece)) ? avatar : { espece: 'lapin', fourrure: 0, tenue: 'ouvreur' }) as {
    espece: string; fourrure?: number; tenue?: string; chapeau?: string | null; accessoire?: string | null;
  };
  const max = Math.max(0, (getEspeceSpec(a.espece).fourrures?.length ?? 1) - 1);
  return {
    espece: a.espece,
    fourrure: Math.max(0, Math.min(max, Math.round(a.fourrure ?? 0))),
    tenue: tenueValide(a.tenue),
    chapeau: chapeauValide(a.chapeau),
    objet: accessoireValide(a.accessoire),
  };
}

export function versVillageois(avatar: Record<string, unknown> | null): Villageois {
  const a = apparence(avatar);
  const { objet } = a;
  const v = createVillageois({ ...a, expression: 'joyeux' });
  courberObjet(v.group);
  const repos = objet ? 'tenir' : 'repos';
  v.play(repos);
  return Object.assign(agrandir(v), { repos });
}

/** Les couleurs de son bras, pour le montrer de près. */
export function brasDe(avatar: Record<string, unknown> | null): Bras {
  const { espece, fourrure, tenue } = apparence(avatar);
  const f = getEspeceSpec(espece).fourrures[fourrure];
  const poil = f.ailes ?? f.membres ?? f.visage ?? f.principal;
  const { c, poignet, rayures } = couleursManche(tenue) as { c: string; poignet?: string; rayures?: string };
  return { main: f.sabots ?? poil, poil, manche: c, poignet: poignet ?? c, rayures };
}

/** Les gens de métier : espèce et tenue réservées (pnj.js, lazare.js, joseph.js, emile.js), un objet en main. */
export type Pnj = 'facteur' | 'gerant' | 'capitaine' | 'pecheur' | 'projectionniste';
const PNJ: Record<Pnj, { espece: string; objet: string; repos?: string; expression?: string }> = {
  facteur: { espece: 'flamant', objet: 'lettre' },
  gerant: { espece: 'herisson', objet: 'vhs' },
  // Il ne lâche pas le mât
  capitaine: { espece: 'jaguar', objet: 'longue_vue', repos: 'agripper', expression: 'neutre' },
  // Yeux ouverts derrière ses lunettes ; il sourit quand même
  pecheur: { espece: 'serpent', objet: 'canne_bambou', expression: 'neutre' },
  projectionniste: { espece: 'blaireau', objet: 'telecommande_vhs', expression: 'neutre' },
};

/** Son visage de tous les jours. */
export const visagePnj = (qui: Pnj): string => PNJ[qui].expression ?? 'joyeux';

export function versPnj(qui: Pnj): Villageois {
  const { espece, objet, repos = 'tenir', expression = 'joyeux' } = PNJ[qui];
  const v = createVillageois({ espece, objet, fourrure: 0, expression });
  courberObjet(v.group);
  v.play(repos);
  return Object.assign(agrandir(v), { repos });
}

/** Rapproche un angle d'un autre, par le plus court chemin. */
export function tourner(de: number, vers: number, u: number): number {
  const d = Math.atan2(Math.sin(vers - de), Math.cos(vers - de));
  return de + d * Math.min(1, u);
}
