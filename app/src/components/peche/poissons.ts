/**
 * Les poissons : un niveau par rareté, deux étages par niveau, 20 m par étage. Le même gabarit donne le dessin en pixels (`sprites.ts`)
 * et le poisson en 3D qu'on ramène (`monde/poisson3d.ts`).
 * Niveaux et tailles sont aussi dans `backend/app/services/fishing_service.py` : change les deux ensemble.
 */
export type Rarete = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'iconic';

export interface Gabarit {
  /** Taille en pixels du corps, queue comprise. */
  l: number;
  h: number;
  corps: 'fuseau' | 'rond' | 'boite' | 'anguille';
  queue: 'fourche' | 'eventail' | 'pointe';
  dorsale: 'triangle' | 'crete' | 'voile' | 'aucune';
  dos: string;
  flanc: string;
  ventre: string;
  nageoire: string;
  motif?: { genre: 'bandes' | 'points' | 'ligne'; ton: string };
  extra?: 'epee' | 'lanterne' | 'piquants' | 'museau' | 'dents';
}

export interface Espece {
  id: string;
  nom: string;
  /** Sa rareté : 0 en surface, 6 tout au fond. */
  niveau: number;
  /** Taille en cm : la plus petite, la plus grande. */
  cm: [number, number];
  /** Cases par seconde en chasse. Le ver en fait 6,5. */
  vitesse: number;
  /** Durée d'une poursuite, en secondes. */
  souffle: number;
  gabarit: Gabarit;
  /** Absent de la plupart des parties : le serveur tire au sort s'il est là. */
  exceptionnel?: boolean;
  /** Pour un exceptionnel : la couleur de son halo dans le mini-jeu. */
  aura?: string;
}

export const RARETES: Rarete[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'iconic'];
export const NOMS_RARETES: Record<Rarete, string> = {
  common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic', iconic: 'Iconic',
};

export const ESPECES: Espece[] = [
  { id: 'sardine', nom: 'Sardine', niveau: 0, cm: [12, 24], vitesse: 3.8, souffle: 1.5, gabarit: { l: 14, h: 6, corps: 'fuseau', queue: 'fourche', dorsale: 'triangle', dos: '#3E7FB8', flanc: '#BFD9E8', ventre: '#F4FAFB', nageoire: '#6FA3C9', motif: { genre: 'points', ton: '#2D5F8F' } } },
  { id: 'gobie', nom: 'Gobie', niveau: 0, cm: [6, 14], vitesse: 3.4, souffle: 1.2, gabarit: { l: 12, h: 7, corps: 'fuseau', queue: 'eventail', dorsale: 'crete', dos: '#A9774B', flanc: '#D9AE78', ventre: '#F6E3C0', nageoire: '#C98F56', motif: { genre: 'points', ton: '#7E5432' } } },
  { id: 'maquereau', nom: 'Maquereau', niveau: 0, cm: [25, 45], vitesse: 4.4, souffle: 1.6, gabarit: { l: 17, h: 7, corps: 'fuseau', queue: 'fourche', dorsale: 'triangle', dos: '#2F9A8C', flanc: '#A9DDD0', ventre: '#F5FBF7', nageoire: '#4FB3A3', motif: { genre: 'bandes', ton: '#1E6A63' } } },
  { id: 'rouget', nom: 'Rouget', niveau: 1, cm: [18, 38], vitesse: 4.2, souffle: 1.7, gabarit: { l: 16, h: 8, corps: 'fuseau', queue: 'fourche', dorsale: 'crete', dos: '#D9503F', flanc: '#F28C6E', ventre: '#FFE3CF', nageoire: '#F2A65A', motif: { genre: 'ligne', ton: '#F7D26B' } } },
  { id: 'daurade', nom: 'Daurade', niveau: 1, cm: [28, 62], vitesse: 4.4, souffle: 1.8, gabarit: { l: 18, h: 11, corps: 'rond', queue: 'fourche', dorsale: 'crete', dos: '#7E8FA8', flanc: '#C9D3DE', ventre: '#F7F8FA', nageoire: '#9AAABF', motif: { genre: 'ligne', ton: '#F2BC3C' } } },
  { id: 'clown', nom: 'Poisson-clown', niveau: 1, cm: [7, 13], vitesse: 4.8, souffle: 1.4, gabarit: { l: 14, h: 9, corps: 'rond', queue: 'eventail', dorsale: 'crete', dos: '#EE7A26', flanc: '#F79A3E', ventre: '#FBB765', nageoire: '#E5661A', motif: { genre: 'bandes', ton: '#FFFFFF' } } },
  { id: 'coffre', nom: 'Poisson-coffre', niveau: 2, cm: [18, 42], vitesse: 3.9, souffle: 2.4, gabarit: { l: 16, h: 12, corps: 'boite', queue: 'eventail', dorsale: 'aucune', dos: '#F2C230', flanc: '#FADB5C', ventre: '#FFF0A8', nageoire: '#E8A923', motif: { genre: 'points', ton: '#4A3A2A' } } },
  { id: 'rascasse', nom: 'Rascasse', niveau: 2, cm: [20, 48], vitesse: 5, souffle: 1.5, gabarit: { l: 18, h: 12, corps: 'fuseau', queue: 'eventail', dorsale: 'crete', dos: '#A93A2C', flanc: '#D4644A', ventre: '#F3C3A2', nageoire: '#8E2B24', motif: { genre: 'bandes', ton: '#7A231E' }, extra: 'piquants' } },
  { id: 'globe', nom: 'Poisson-globe', niveau: 2, cm: [15, 40], vitesse: 4.2, souffle: 2.2, gabarit: { l: 17, h: 13, corps: 'rond', queue: 'eventail', dorsale: 'aucune', dos: '#6FA86A', flanc: '#CFE3A0', ventre: '#FFFDF0', nageoire: '#8DBD6E', motif: { genre: 'points', ton: '#4B7A4C' }, extra: 'piquants' } },
  { id: 'murene', nom: 'Murène', niveau: 3, cm: [70, 150], vitesse: 5.2, souffle: 2, gabarit: { l: 32, h: 7, corps: 'anguille', queue: 'pointe', dorsale: 'aucune', dos: '#6A4A8C', flanc: '#9166B8', ventre: '#D8B9E8', nageoire: '#54376F', motif: { genre: 'points', ton: '#F4D35E' } } },
  { id: 'espadon', nom: 'Espadon', niveau: 3, cm: [160, 320], vitesse: 5.8, souffle: 1.5, gabarit: { l: 27, h: 11, corps: 'fuseau', queue: 'fourche', dorsale: 'triangle', dos: '#2F4C8A', flanc: '#6E8FC9', ventre: '#E8F0FA', nageoire: '#24396B', extra: 'epee' } },
  { id: 'lune', nom: 'Poisson-lune', niveau: 4, cm: [120, 280], vitesse: 4.6, souffle: 3, gabarit: { l: 20, h: 18, corps: 'rond', queue: 'eventail', dorsale: 'triangle', dos: '#E0B23C', flanc: '#F6DC86', ventre: '#FFF8DC', nageoire: '#C9922A', motif: { genre: 'points', ton: '#C9962E' } } },
  { id: 'citron', nom: 'Requin-citron', niveau: 4, cm: [180, 340], vitesse: 5.9, souffle: 1.8, gabarit: { l: 29, h: 11, corps: 'fuseau', queue: 'fourche', dorsale: 'triangle', dos: '#C9B23A', flanc: '#EBDD78', ventre: '#FFFBE2', nageoire: '#A8922A', extra: 'museau' } },
  { id: 'regalec', nom: 'Régalec', niveau: 5, cm: [350, 800], vitesse: 5.4, souffle: 2.6, gabarit: { l: 46, h: 6, corps: 'anguille', queue: 'pointe', dorsale: 'voile', dos: '#A9BBD6', flanc: '#E2EBF7', ventre: '#FFFFFF', nageoire: '#E0304E', motif: { genre: 'points', ton: '#7C90B4' } } },
  { id: 'baudroie', nom: 'Baudroie', niveau: 5, cm: [40, 120], vitesse: 5.8, souffle: 2, gabarit: { l: 20, h: 14, corps: 'rond', queue: 'eventail', dorsale: 'crete', dos: '#4A3358', flanc: '#6E4C7E', ventre: '#A583AE', nageoire: '#38264A', extra: 'lanterne' } },
  { id: 'coelacanthe', nom: 'Cœlacanthe', niveau: 6, cm: [140, 200], vitesse: 5.7, souffle: 2.4, gabarit: { l: 27, h: 14, corps: 'fuseau', queue: 'eventail', dorsale: 'triangle', dos: '#2E6FC4', flanc: '#58A6EE', ventre: '#C6ECFF', nageoire: '#1D4E99', motif: { genre: 'points', ton: '#FFFFFF' } } },
  // Ceux qu'on ne croise pas à chaque partie
  { id: 'thon_or', nom: 'Thon d’or', niveau: 4, exceptionnel: true, aura: '#FFD43B', cm: [200, 330], vitesse: 6, souffle: 2.4, gabarit: { l: 34, h: 15, corps: 'fuseau', queue: 'fourche', dorsale: 'triangle', dos: '#D9921A', flanc: '#FFD24A', ventre: '#FFF6C8', nageoire: '#B0651A', motif: { genre: 'ligne', ton: '#FFFFFF' } } },
  { id: 'fantome', nom: 'Requin fantôme', niveau: 5, exceptionnel: true, aura: '#7DF3FF', cm: [260, 420], vitesse: 6, souffle: 2.6, gabarit: { l: 38, h: 14, corps: 'fuseau', queue: 'fourche', dorsale: 'triangle', dos: '#A9BCEB', flanc: '#E6EDFF', ventre: '#FFFFFF', nageoire: '#7F95D6', motif: { genre: 'ligne', ton: '#B79BF2' }, extra: 'museau' } },
  { id: 'megalodon', nom: 'Mégalodon', niveau: 6, exceptionnel: true, aura: '#FF5A3C', cm: [1000, 1600], vitesse: 6.2, souffle: 3, gabarit: { l: 46, h: 20, corps: 'fuseau', queue: 'fourche', dorsale: 'triangle', dos: '#44538C', flanc: '#8296D2', ventre: '#FFF2DC', nageoire: '#303B6B', motif: { genre: 'bandes', ton: '#F2C230' }, extra: 'dents' } },
];

export const especeDe = (id: string): Espece | undefined => ESPECES.find((e) => e.id === id);
export const rareteDe = (e: Espece): Rarete => RARETES[e.niveau];
/** « 1,85 m » au-dessus d'un mètre, « 24 cm » en dessous. */
export const tailleLisible = (cm: number): string => (cm >= 100 ? `${(cm / 100).toFixed(2).replace('.', ',')} m` : `${cm} cm`);
