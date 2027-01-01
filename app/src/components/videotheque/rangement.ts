// Ordre des étagères de la Vidéothèque, groupes de la réglette et doublons rangés derrière une tranche
import { normalizeRarity, RARITY_LABELS } from '../../api/cardMapper';
import type { UserCard } from '../../api/types';
import { resolveFilmGenres } from '../../poc/cinemaMeta.js';
import { comparerExemplaires } from '../cassette/exemplaires';

/** Ordre dans chaque étagère. Toujours neutre : jamais par potentiel de score (manifeste §0.3). */
export type Ordre = 'rarete' | 'genre' | 'recents';

export interface Groupe {
  nom: string;
  couleur: string;
}

/** Les tranches d'une étagère, et combien d'exemplaires chacune représente. */
export interface Rangement {
  tranches: UserCard[];
  comptes: Map<string, number>;
}

const JOUR = 86_400_000;

/** `recuLe` : arrivée du dernier exemplaire du film, quand la tranche en montre un plus ancien. */
export function groupeDe(c: UserCard, ordre: Ordre, recuLe = c.pulled_at): Groupe {
  if (ordre === 'genre') {
    const g = resolveFilmGenres({ genres: c.short.genres, theme: c.short.theme })[0];
    return { nom: g.name, couleur: g.bg };
  }
  if (ordre === 'recents') {
    const recu = new Date(recuLe);
    const minuit = new Date().setHours(0, 0, 0, 0);
    if (recu.getTime() >= minuit) return { nom: 'Aujourd’hui', couleur: 'var(--gold)' };
    if (recu.getTime() >= minuit - 6 * JOUR) return { nom: '7 derniers jours', couleur: 'var(--icon-teal)' };
    return { nom: 'Avant', couleur: 'var(--surface-sunk)' };
  }
  const r = normalizeRarity(c.current_rarity);
  return { nom: RARITY_LABELS[r].name, couleur: RARITY_LABELS[r].color };
}

/** `cartes` arrive triée par rareté ou par date. À rareté égale, les cassettes d'un même film se suivent, la plus belle devant. */
export function ordonner(cartes: UserCard[], ordre: Ordre): UserCard[] {
  if (ordre === 'recents') return cartes;
  const rarete = (c: UserCard) => Object.keys(RARITY_LABELS).indexOf(normalizeRarity(c.current_rarity));
  return [...cartes].sort(
    (a, b) =>
      (ordre === 'genre' ? groupeDe(a, ordre).nom.localeCompare(groupeDe(b, ordre).nom, 'fr') : 0) ||
      rarete(b) - rarete(a) ||
      a.short.clean_title.localeCompare(b.short.clean_title, 'fr') ||
      a.video_id.localeCompare(b.video_id) ||
      comparerExemplaires(a, b),
  );
}

const simple = (c: UserCard) => (!c.holo_variant || c.holo_variant === 'none') && !c.stickers?.length;

/**
 * Une tranche par film : son plus bel exemplaire, à la place du premier de la liste. Les autres sont sur sa fiche.
 * `indisponible` : à ne montrer que s'il n'y en a pas d'autre.
 */
export function unParFilm(cartes: UserCard[], indisponible: (c: UserCard) => boolean = () => false): Rangement {
  const films = new Map<string, UserCard[]>();
  for (const c of cartes) films.set(c.video_id, [...(films.get(c.video_id) ?? []), c]);
  const comptes = new Map<string, number>();
  const tranches = [...films.values()].map((lot) => {
    const montree = [...lot].sort((a, b) => Number(indisponible(a)) - Number(indisponible(b)) || comparerExemplaires(a, b))[0];
    comptes.set(montree.id, lot.length);
    return montree;
  });
  return { tranches, comptes };
}

/**
 * Quand on choisit une cassette précise : chaque exemplaire différent a sa tranche, seuls les identiques
 * (Standard, sans sticker) se rangent derrière une seule.
 * `aPart` : ceux qui gardent la leur parce qu'ils servent déjà (salle, échange, Album).
 * `devant` : celui à montrer en premier s'il fait partie du lot.
 */
export function unParExemplaire(
  cartes: UserCard[],
  { aPart, devant }: { aPart: (c: UserCard) => boolean; devant?: (c: UserCard) => boolean },
): Rangement {
  const lots = new Map<string, UserCard[]>();
  for (const c of cartes) if (simple(c) && !aPart(c)) lots.set(c.video_id, [...(lots.get(c.video_id) ?? []), c]);
  const comptes = new Map<string, number>();
  const cachees = new Set<string>();
  for (const lot of lots.values()) {
    const tete = lot.find((c) => devant?.(c)) ?? lot[0];
    for (const c of lot) if (c !== tete) cachees.add(c.id);
    comptes.set(tete.id, lot.length);
  }
  return { tranches: cartes.filter((c) => !cachees.has(c.id)), comptes };
}
