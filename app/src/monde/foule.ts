/**
 * Le public des salles, en vignettes : chaque personnage est photographié une fois, assis puis le bras qui salue,
 * et les fauteuils découpés rang par rang se reposent devant lui. Une salle pleine coûte alors une vingtaine
 * de `drawImage`, là où quatorze villageois en 3D feraient ramer un téléphone.
 */
import * as THREE from 'three';
import { hauteurAssise, versVillageois } from './villageois';
import { cameraSeance } from './vues';

export type AvatarBrut = Record<string, unknown> | null;

/** Taille des images de salle, et bande où vit le public. */
export const IMAGE = { l: 720, h: 1280 };
export const BANDE = { haut: 0.36, bas: 0.86 };
const [Y0, HB] = [Math.round(BANDE.haut * IMAGE.h), Math.round((BANDE.bas - BANDE.haut) * IMAGE.h)];

const PPU = 120;
const LV = 192;
const HV = 222;
const CENTRE = 0.86;
/** Inclinaison moyenne des regards : la caméra plonge de 19° au premier rang à 32° au dernier. */
const PLONGEE = (25 * Math.PI) / 180;
const MONTEE = 3;
const SALUT = 7;
const RANG = (r: number) => 3.62 + r * 1.5;

export interface Place {
  x: number;
  z: number;
  debout?: boolean;
}
const siege = (x: number, rang: number): Place => ({ x, z: RANG(rang) });
/** Les places les plus visibles, pour les membres du club ; puis celles que les compteurs ou le bord de l'écran cachent un peu. */
export const PLACES_CLUB = [siege(-1.45, 1), siege(1.45, 1), siege(-1.45, 2), siege(1.45, 2)];
export const PLACES_RESTE = [siege(-1.45, 0), siege(1.45, 0), siege(-2.43, 0), siege(2.43, 0), siege(-2.43, 1), siege(2.43, 1), siege(-1.45, 3), siege(1.45, 3), siege(-2.43, 2), siege(2.43, 2)];
/** Au score final la cassette n'est plus là : l'allée se remplit aussi. */
export const PLACES_ALLEE: Place[] = [[-0.45, 5.1], [0.5, 6.5], [0.45, 4.2], [-0.5, 7.3]].map(([x, z]) => ({ x, z, debout: true }));
/** Les places d'une salle précise, les plus visibles d'abord : dans le cinéma de départ, il manque des fauteuils. */
export function placesDe(sieges: readonly { x: number; z: number }[]): { club: Place[]; reste: Place[]; bord: Place[] } {
  const libre = (p: Place) => sieges.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.3);
  const vues = [...PLACES_CLUB, ...PLACES_RESTE].filter(libre);
  // Le bord de la salle sort de l'écran : on ne le remplit qu'à la fin
  const bord = sieges.filter((q) => !vues.some((p) => Math.hypot(q.x - p.x, q.z - p.z) < 0.3)).map(({ x, z }) => ({ x, z }));
  return { club: PLACES_CLUB.filter(libre), reste: PLACES_RESTE.filter(libre), bord };
}
export const SALLE_PLEINE = PLACES_CLUB.length + PLACES_RESTE.length;

export type Photographe = (scene: THREE.Scene, camera: THREE.Camera, l: number, h: number) => HTMLCanvasElement;

const toile = (l: number, h: number) => {
  const c = document.createElement('canvas');
  [c.width, c.height] = [l, h];
  return c;
};

/** Une planche : assis (ou debout), le bras qui monte, puis la moitié d'un salut, jouée en aller-retour. */
export function planche(avatar: AvatarBrut, debout: boolean, photo: Photographe): HTMLCanvasElement {
  const scene = new THREE.Scene();
  const soleil = new THREE.DirectionalLight('#ffe9c8', 1.25);
  soleil.position.set(-2, 5, 4);
  const p = versVillageois(avatar);
  p.group.rotation.y = Math.PI;
  scene.add(new THREE.HemisphereLight('#fff3e2', '#d9b494', 1.6), soleil, p.group);
  const [a, b] = [LV / 2 / PPU, HV / 2 / PPU];
  const cam = new THREE.OrthographicCamera(-a, a, b, -b, 0.1, 30);
  cam.position.set(0, CENTRE + 9 * Math.sin(PLONGEE), 9 * Math.cos(PLONGEE));
  cam.lookAt(0, CENTRE, 0);
  const pl = toile(LV * (1 + MONTEE + SALUT), HV);
  const c = pl.getContext('2d')!;
  let n = 0;
  const prendre = () => c.drawImage(photo(scene, cam, LV, HV), 0, 0, LV, HV, LV * n++, 0, LV, HV);
  const avancer = (d: number) => {
    for (let t = d; t > 0.0001; t -= 0.02) p.update(Math.min(0.02, t));
  };
  try {
    const bas = debout ? 0 : hauteurAssise(0.32);
    p.group.position.y = bas;
    p.play(debout ? p.repos : 'assis');
    avancer(0.6);
    prendre();
    p.play('saluer');
    // Le villageois fond lui-même une pose dans l'autre : il suffit de l'arrêter en route
    for (let i = 1; i <= MONTEE; i++) {
      p.group.position.y = bas + ((debout ? 0 : 0.12) - bas) * (i / (MONTEE + 1));
      avancer(0.07);
      prendre();
    }
    p.group.position.y = debout ? 0 : 0.12;
    // Un aller du bras dure 0,367 s : on se cale sur un bout de course, pose bien fondue
    avancer(2.2 + 0.1833 - ((0.6 + MONTEE * 0.07) % 2.2));
    for (let i = 0; i < SALUT; i++) {
      if (i) avancer(0.3667 / (SALUT - 1));
      prendre();
    }
  } finally {
    p.dispose();
    scene.clear();
  }
  return pl;
}

interface Bandeau {
  z: number;
  image: HTMLCanvasElement;
  y: number;
}

/** Les dossiers d'un rang et tout ce qui est devant : on rapproche le fond de la caméra jusqu'au dos des fauteuils. */
export function dossiers(scene: THREE.Scene, photo: Photographe): Bandeau[] {
  return [0, 1, 2, 3].map((r) => {
    const cam = cameraSeance();
    const enY = (y: number, z: number) => ((1 - new THREE.Vector3(0, y, z).project(cam).y) / 2) * IMAGE.h;
    const haut = Math.floor(enY(1.02, RANG(r) + 0.3));
    const h = Math.min(IMAGE.h, Math.ceil(enY(0, RANG(r) + 0.5))) - haut;
    const avant = new THREE.Vector3();
    cam.getWorldDirection(avant);
    cam.far = new THREE.Vector3(0, 0, RANG(r)).sub(cam.position).dot(avant) - 0.3;
    cam.updateProjectionMatrix();
    const image = toile(IMAGE.l, h);
    const fond = scene.background;
    scene.background = null;
    image.getContext('2d')!.drawImage(photo(scene, cam, IMAGE.l, IMAGE.h), 0, haut, IMAGE.l, h, 0, 0, IMAGE.l, h);
    scene.background = fond;
    return { z: RANG(r) + 0.3, image, y: haut - Y0 };
  });
}

export interface Assis {
  planche: HTMLCanvasElement;
  place: Place;
}

/** Le public d'une salle. `peindre` dessine la bande `BANDE` ; `elan` va de 0 (assis) à 1 (debout, le bras levé). */
export class Foule {
  private readonly file: ({ z: number } & ({ bandeau: Bandeau } | { planche: HTMLCanvasElement; x: number; y: number; k: number; phase: number; miroir: number; leve: boolean }))[];

  constructor(gens: readonly Assis[], rangs: readonly Bandeau[]) {
    const cam = cameraSeance();
    const avant = new THREE.Vector3();
    cam.getWorldDirection(avant);
    this.file = [
      ...rangs.map((bandeau) => ({ z: bandeau.z, bandeau })),
      ...gens.map(({ planche: pl, place: { x, z } }) => {
        const v = new THREE.Vector3(x, 0, z);
        const d = v.clone().sub(cam.position).dot(avant);
        const e = v.project(cam);
        return {
          z, planche: pl, x: ((e.x + 1) / 2) * IMAGE.l, y: ((1 - e.y) / 2) * IMAGE.h - Y0, k: IMAGE.h / 2 / Math.tan((29 * Math.PI) / 180) / d / PPU,
          phase: Math.random(), miroir: Math.random() < 0.5 ? -1 : 1,
          // Un voisin sur quatre reste assis et sautille
          leve: Math.random() < 0.75,
        };
      }),
    ].sort((a, b) => a.z - b.z);
  }

  get vide(): boolean {
    return !this.file.some((f) => 'planche' in f);
  }

  peindre(c: CanvasRenderingContext2D, h: number, elan: number): void {
    const e = c.canvas.width / IMAGE.l;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    if (this.vide) return;
    const pied = HV / 2 + CENTRE * Math.cos(PLONGEE) * PPU;
    for (const f of this.file) {
      if ('bandeau' in f) {
        c.setTransform(e, 0, 0, e, 0, 0);
        c.drawImage(f.bandeau.image, 0, f.bandeau.y);
        continue;
      }
      // Chacun part un peu après les autres
      const u = Math.max(0, Math.min(1, elan * 1.5 - f.phase * 0.5));
      let n = 0;
      if (f.leve && u >= 1) {
        const w = ((h / 733 + f.phase) % 1) * 2;
        n = 1 + MONTEE + Math.round((w > 1 ? 2 - w : w) * (SALUT - 1));
      } else if (f.leve) n = Math.round(u * MONTEE);
      const saut = u * Math.abs(Math.sin(h / 190 + f.phase * 6)) * 13;
      const souffle = 1 + Math.sin(h / 620 + f.phase * 6) * 0.008;
      const pli = 1 + u * Math.sin(h / 95 + f.phase * 12) * 0.018;
      const k = f.k * e;
      c.setTransform(k * f.miroir * (2 - pli), 0, 0, k * souffle * pli, f.x * e, (f.y - saut * f.k) * e);
      c.rotate(Math.sin(h / 900 + f.phase * 9) * 0.02 * (1 + u));
      c.drawImage(f.planche, n * LV, 0, LV, HV, -LV / 2, -pied, LV, HV);
    }
  }
}

export const HAUTEUR_BANDE = HB;
