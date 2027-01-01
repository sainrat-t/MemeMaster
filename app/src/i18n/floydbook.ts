/** Tous les textes de FloydBook. Entre joueurs, Floyd encourage l'amitié et rien d'autre. */
import type { FamilleTrophee, MetalTrophee } from '../api/types';

/** Suit le pseudo : « @x reste jusqu'au bout du générique. » Aucun accord, pour convenir à tous. */
export const HUMEURS: Record<string, string> = {
  popcorn: 'est comme un film sans popcorn.',
  generique: 'reste jusqu’au bout du générique.',
  premier_rang: 'voit la vie du premier rang.',
  bande_annonce: 'a tout vu dans la bande-annonce.',
  entracte: 'fait l’entracte.',
  vo: 'ne parle plus qu’en VO.',
  rembobine: 'rembobine sa journée.',
  derniere_seance: 'vit pour la dernière séance.',
  plan_sequence: 'enchaîne tout en plan-séquence.',
  salle_vide: 'a toute la salle pour soi.',
};

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

/** `fait` : ce qui a fait gagner le timbre. `total` : où en est le joueur, entre parenthèses. */
export const TROPHEES: Record<FamilleTrophee, { nom: string; fait: (n: number) => string; total?: (n: number) => string }> = {
  habitue: { nom: 'Habitué', fait: (n) => pluriel(n, 'semaine') },
  enchaineur: { nom: 'Enchaîneur', fait: (n) => pluriel(n, 'combo') },
  coupe: { nom: 'Coupe', fait: (n) => `Top ${n} %`, total: (n) => `${Math.ceil(n)} %` },
  denicheur: { nom: 'Dénicheur', fait: (n) => pluriel(n, 'exploit') },
  collectionneur: { nom: 'Collectionneur', fait: (n) => pluriel(n, 'film') },
  troqueur: { nom: 'Troqueur', fait: (n) => pluriel(n, 'échange') },
  pecheur: { nom: 'Pêcheur', fait: (n) => pluriel(n, 'espèce') },
  postier: { nom: 'Postier', fait: (n) => `${n} colis` },
};

export const METAUX: MetalTrophee[] = ['bronze', 'argent', 'or'];

/** « C'est compliqué avec… » */
export const GENRES_FACHES: Record<string, string> = {
  ACT: 'L’action', AVE: 'L’aventure', ANI: 'L’animation', COM: 'La comédie', CRI: 'Le crime', DOC: 'Les documentaires',
  DRA: 'Le drame', FAM: 'Les films en famille', FAN: 'Le fantastique', GUE: 'Les films de guerre', HIS: 'L’histoire',
  HOR: 'L’horreur', MUS: 'La musique', MYS: 'Le mystère', ROM: 'La romance', SF: 'La science-fiction', THR: 'Le thriller',
  WES: 'Le western',
};

export const FLOYD = {
  programme: ['Programme distribué à tout le village. Je me suis perdu deux fois.', 'Cinq films, une seule sacoche. Mon aile s’en souvient.', 'J’ai lu l’affiche en volant. Pardon pour le lampadaire.'],
  timbre: ['J’ai failli le garder. Vraiment failli.', 'Signé, tamponné, livré. Sur une patte.', 'Porté du bout du bec, sans une trace.'],
  lettre: 'Je n’ai pas regardé à travers. Enfin, pas longtemps.',
  album: 'Belle collection. Moi, c’est les timbres.',
  albumVide: 'Des pages toutes neuves. J’adore l’odeur.',
  trophees: 'Belle planche. Je ne suis pas jaloux. Un peu, quand même.',
  tropheesAutre: 'Pas une dent ne manque. Je vérifie toujours.',
  murVide: 'Rien à coller pour l’instant. J’ai pourtant sorti la colle.',
  infosVides: 'Je n’ai encore rien à raconter. Et ça me coûte.',
  couple: (semaines: number) => `${semaines} semaines avec le même film. Je prépare les faire-part ?`,
  commun: 'Un film en commun ? Les bonnes amitiés commencent comme ça.',
  rienEnCommun: 'Pas un film en commun. Vous allez avoir des choses à vous raconter.',
};

/** Une réplique stable pour un même événement. */
export function replique(liste: string[], cle: string): string {
  let h = 0;
  for (const c of cle) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return liste[h % liste.length];
}
