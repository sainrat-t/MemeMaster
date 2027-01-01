/**
 * Images de la séance du Tape Report : les cinq salles vues du dernier rang, et leur public (`foule.ts`).
 * Même caméra que `boiteSeance()` : le film se pose sur l'écran. La rangée du joueur est en 3D (`rangee.ts`).
 */
import * as THREE from 'three';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { uniformsCourbure } from './courbure';
import { dossiers, Foule, IMAGE, placesDe, planche, PLACES_ALLEE, type AvatarBrut, type Photographe, type Place } from './foule';
import { creerSalleCinema } from './cinemas';
import { chargerPolice } from './panneaux';
import { cameraSeance } from './vues';

/** Quelqu'un dans le public : la même personne (`id`) n'est photographiée qu'une fois. */
export interface Figure {
  id: string;
  avatar: AvatarBrut;
  /** Membre du club : il prend une place bien en vue. */
  club: boolean;
}

export interface SalleSeance {
  /** La salle vide. */
  fond: string;
  foule: Foule;
}

export interface ImagesSeance {
  salle(n: number, i: SalleSeance): void;
  finale(foule: Foule): void;
}

/** La salle du score final. */
export const GRANDE_SALLE = 4;

const melanger = <T>(l: readonly T[]) => l.map((p) => ({ p, k: Math.random() })).sort((a, b) => a.k - b.k).map((x) => x.p);
const pause = () => new Promise((f) => setTimeout(f, 0));

/** Photographie tout, la salle du premier film d'abord. `actif` : arrêt si l'écran se ferme. Rejette sans WebGL. */
export async function photographierSeance(
  salles: readonly (readonly Figure[])[],
  finale: readonly Figure[],
  ordre: readonly number[],
  rendre: ImagesSeance,
  actif: () => boolean,
): Promise<void> {
  await chargerPolice();
  if (!actif()) return;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setClearColor(0, 0);
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFSoftShadowMap;
  let taille = '';
  /** Le monde courbe ses matériaux : on photographie à plat, puis on lui rend ses réglages. */
  const photo: Photographe = (scene, camera, l, h) => {
    if (taille !== `${l}x${h}`) r.setSize(l, h, false);
    taille = `${l}x${h}`;
    const u = uniformsCourbure;
    const avant = [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value];
    u.uCourbure.value = u.uCentreZ.value = u.uRayonTrou.value = 0;
    r.render(scene, camera);
    [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value] = avant;
    return r.domElement;
  };

  const planches = new Map<string, HTMLCanvasElement>();
  const poser = async (gens: readonly Figure[], places: readonly Place[]) => {
    const assis = [];
    for (const [i, g] of gens.slice(0, places.length).entries()) {
      const cle = `${g.id}${places[i].debout ? ':debout' : ''}`;
      let pl = planches.get(cle);
      if (!pl) {
        planches.set(cle, (pl = planche(g.avatar, Boolean(places[i].debout), photo)));
        await pause();
        if (!actif()) break;
      }
      assis.push({ planche: pl, place: places[i] });
    }
    return assis;
  };

  try {
    let grande: ReturnType<typeof dossiers> = [];
    let fauteuils = placesDe([]);
    for (const n of ordre) {
      await pause();
      if (!actif()) return;
      const v = creerSalleCinema(n as 1 | 2 | 3 | 4 | 5);
      try {
        v.affiches([], [1, 2, 3, 4, 5].map((k) => ({ salle: k, titre: ' ', url: null })));
        v.maj(0.016, 1, new THREE.Vector3(0, 0, 6), 5);
        const toile = photo(v.scene, cameraSeance(), IMAGE.l, IMAGE.h);
        const fond = await new Promise<string>((ok, non) => toile.toBlob((b) => (b ? ok(URL.createObjectURL(b)) : non(new Error('Image de la séance illisible'))), 'image/jpeg', 0.88));
        const rangs = dossiers(v.scene, photo);
        const libres = placesDe(v.sieges);
        if (n === GRANDE_SALLE) [grande, fauteuils] = [rangs, libres];
        const gens = salles[n - 1];
        const club = gens.filter((g) => g.club);
        const places = [...melanger(libres.club), ...melanger(libres.reste), ...libres.bord];
        rendre.salle(n, { fond, foule: new Foule(await poser([...club, ...gens.filter((g) => !g.club)], places), rangs) });
      } finally {
        v.detruire();
      }
    }
    // Au score final, l'allée se remplit en premier
    const gens = await poser(finale, [...melanger(PLACES_ALLEE), ...melanger(fauteuils.club), ...fauteuils.reste, ...fauteuils.bord]);
    if (actif()) rendre.finale(new Foule(gens, grande));
  } finally {
    libererRendu(r);
  }
}
