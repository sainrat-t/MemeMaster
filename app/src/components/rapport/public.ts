/**
 * Qui regarde la séance avec le joueur : deux membres de son Ciné-Club à côté de lui, les autres dans les cinq salles,
 * complétées par des villageois. Une salle se remplit selon les entrées de son film.
 * Tiré au sort à chaque ouverture.
 */
import type { SlotBreakdownOut } from '../../api/playtestApi';
import type { AvatarConfig, ClubResume } from '../../api/types';
import { PLACES_ALLEE, SALLE_PLEINE } from '../../monde/foule';

export interface Spectateur {
  id: string;
  /** `null` : un villageois. */
  nom: string | null;
  avatar: AvatarConfig | null;
}

export interface Public {
  /** À gauche du joueur, le joueur, à droite. */
  rangee: [Spectateur, Spectateur, Spectateur];
  /** Le public, salle par salle. */
  salles: Spectateur[][];
  /** La grande salle du score final : tout le club, puis des villageois. */
  finale: Spectateur[];
}

export const SALLES = 5;

const VILLAGEOIS = [
  ['chat', 2, 'ouvreur'], ['chien', 1, 'mariniere'], ['lapin', 3, 'ouvreur'], ['ours', 0, 'confiseur'], ['renard', 1, 'mariniere'], ['mouton', 0, 'confiseur'],
  ['souris', 0, 'mariniere'], ['chat', 0, 'confiseur'], ['lapin', 1, 'mariniere'], ['ours', 2, 'ouvreur'], ['chien', 2, 'confiseur'], ['souris', 1, 'ouvreur'],
].map(([espece, fourrure, tenue]) => ({ espece, fourrure, tenue }) as unknown as AvatarConfig);

function melanger<T>(liste: readonly T[]): T[] {
  const l = [...liste];
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
}

/** Paliers d'entrées du serveur, du plus petit film au plus gros. */
const JETONS = { min: 60, max: 400 };
/** Nombre de fauteuils occupés : salle comble au plus haut palier d'entrées, une personne au plus bas. */
export function affluence(slot: SlotBreakdownOut | undefined): number {
  if (!slot || slot.is_dead) return 0;
  const u = Math.max(0, Math.min(1, (slot.metric_chips - JETONS.min) / (JETONS.max - JETONS.min)));
  return Math.round(1 + u * (SALLE_PLEINE - 1));
}

export function tirerPublic(club: ClubResume | null, monAvatar: AvatarConfig | null, slots: readonly SlotBreakdownOut[]): Public {
  const moi = club?.members.find((m) => m.is_me);
  const membres = melanger((club?.members ?? []).filter((m) => !m.is_me)).map((m) => ({ id: m.user_id, nom: m.handle, avatar: m.avatar ?? null }));
  const figurants: Spectateur[] = melanger(VILLAGEOIS).map((avatar, i) => ({ id: `villageois-${i}`, nom: null, avatar }));
  const [gauche, droite] = [...membres.slice(0, 2), ...figurants];
  const autres = membres.slice(2);
  const passants = figurants.slice(2);
  const combler = (gens: Spectateur[], total: number) => {
    // Une salle comble voit revenir deux fois le même villageois, loin l'un de l'autre
    const rab = [...melanger(passants), ...melanger(passants)];
    return [...gens, ...rab.slice(0, Math.max(0, total - gens.length))];
  };

  const places = Array.from({ length: SALLES }, (_, i) => affluence(slots.find((s) => s.room_number === i + 1)));
  const salles: Spectateur[][] = places.map(() => []);
  for (const m of autres) {
    // Un film qui remplit sa salle attire aussi plus de membres du club
    const libres = places.map((n, i) => n - salles[i].length);
    let tirage = Math.random() * libres.reduce((a, b) => a + b, 0);
    const i = libres.findIndex((n) => (tirage -= n) < 0);
    if (i < 0) break;
    salles[i].push(m);
  }
  return {
    rangee: [gauche, { id: 'moi', nom: null, avatar: moi?.avatar ?? monAvatar }, droite],
    salles: salles.map((gens, i) => combler(gens, places[i])),
    finale: combler(autres, SALLE_PLEINE + PLACES_ALLEE.length),
  };
}
