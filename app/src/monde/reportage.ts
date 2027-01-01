/**
 * Les photos d'Erickson pour Le Piquant (M§11.2) : la une, prise au village devant les cinq affiches du gagnant,
 * et les petites photos du journal de voyage, une par île. Rien n'est enregistré : elles sont refaites à chaque session.
 */
import * as THREE from 'three';
import type { AvatarConfig } from '../api/types';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';
import type { Champ } from './champ';
import { facadeCinema } from './cinemas';
import { uniformsCourbure } from './courbure';
import { forme, hasard, Lot, materiauLot } from './lot';
import { planter, type Essence } from './nature';
import { libererScene } from './nettoyage';
import { chargerPolice } from './panneaux';
import { chantier, finir } from './piece';
import type { FilmSalle } from './types';
import { creerVillage } from './village';
import { TAILLE, versPnj, versVillageois, type Villageois } from './villageois';

const UNE = { l: 1056, h: 792 };
/** Côté d'une photo du journal. */
export const COTE = 260;

let rendu: THREE.WebGLRenderer | null = null;
let repos = 0;
/** Le personnage d'avant garde ses programmes graphiques en vie : le suivant n'a pas à les recompiler. */
let precedents: Villageois[] = [];

function fermer(): void {
  precedents.forEach((p) => p.dispose());
  precedents = [];
  if (rendu) libererRendu(rendu);
  rendu = null;
}

function ouvrir(): THREE.WebGLRenderer {
  window.clearTimeout(repos);
  if (rendu?.getContext().isContextLost()) fermer();
  if (!rendu) {
    rendu = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    rendu.setPixelRatio(1);
    rendu.shadowMap.enabled = true;
    rendu.shadowMap.type = THREE.PCFSoftShadowMap;
  }
  return rendu;
}

/** Prépare les programmes graphiques d'une scène sans figer le jeu, quand le téléphone sait le faire. */
export async function preparer(scene: THREE.Scene, camera: THREE.Camera): Promise<void> {
  await ouvrir().compileAsync(scene, camera);
}

/** Photographie à plat ou selon la courbure du village, puis rend au monde ses réglages. */
export function photo(scene: THREE.Scene, camera: THREE.Camera, l: number, h: number, courbure = 0, centreZ = 0): HTMLCanvasElement {
  const rendu = ouvrir();
  rendu.setSize(l, h, false);
  const u = uniformsCourbure;
  const avant = [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value];
  [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value] = [courbure, centreZ, 0];
  try {
    rendu.render(scene, camera);
  } finally {
    [u.uCourbure.value, u.uCentreZ.value, u.uRayonTrou.value] = avant;
    repos = window.setTimeout(fermer, 3000);
  }
  return rendu.domElement;
}

/** Un personnage figé dans une pose, `t` secondes après son début. */
function poser(scene: THREE.Scene, p: Villageois, x: number, z: number, ry: number, anim: string, t: number): Villageois {
  p.play(anim);
  for (let i = 0; i < t * 40; i++) p.update(0.025);
  p.group.scale.setScalar(TAILLE);
  p.group.position.set(x, 0, z);
  p.group.rotation.y = ry;
  p.group.traverse((m) => {
    m.frustumCulled = false;
  });
  scene.add(p.group);
  return p;
}

let file: Promise<unknown> = Promise.resolve();
/** Une photo à la fois, entre deux images de l'écran. */
export function tour<T>(f: () => T | Promise<T>): Promise<T> {
  const p = file.then(() => new Promise((ok) => setTimeout(ok, 0))).then(f);
  file = p.catch(() => undefined);
  return p;
}

const unes = new Map<string, Promise<string>>();

/** La photo de la une. `cle` : la semaine et le gagnant. Rejette sans WebGL. */
export function photoUne(cle: string, pseudo: string, avatar: AvatarConfig | null, films: FilmSalle[]): Promise<string> {
  let p = unes.get(cle);
  if (!p) {
    p = tour(async () => {
      await chargerPolice();
      const temps = uniformsCourbure.uTemps.value;
      const v = creerVillage(pseudo, { avecFontaine: false });
      const gens: Villageois[] = [];
      try {
        const posees = v.affiches(films, []);
        v.ambiance('jour');
        v.maj(0.016, 21, new THREE.Vector3(0, 0, -2), 9);
        gens.push(poser(v.scene, versPnj('gerant'), -0.85, -1.5, 0.18, 'tenir', 0.4));
        gens.push(poser(v.scene, versVillageois(avatar as Record<string, unknown> | null), 0.85, -1.5, -0.12, 'saluer', 0.45));
        // Un réseau lent ne bloque pas la une : l'affiche manquante garde le titre du film
        await Promise.race([posees, new Promise((ok) => setTimeout(ok, 4000))]);
        const cam = new THREE.PerspectiveCamera(44, UNE.l / UNE.h, 0.1, 120);
        cam.position.set(0.6, 1.7, 5);
        cam.lookAt(0, 2.6, -4.4);
        const cv = photo(v.scene, cam, UNE.l, UNE.h, v.courbure ?? 0, -2);
        const image = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/jpeg', 0.9));
        if (!image) throw new Error('Photo de la une illisible');
        return URL.createObjectURL(image);
      } finally {
        uniformsCourbure.uTemps.value = temps;
        gens.forEach((g) => {
          g.group.removeFromParent();
          g.dispose();
        });
        v.detruire();
      }
    });
    unes.set(cle, p);
    p.catch(() => unes.delete(cle));
  }
  return p;
}

const PAYSAGES: [Essence, Essence][] = [['palmier', 'palmier'], ['sapin', 'sapin'], ['chene', 'clair'], ['fleuri', 'fleuri'], ['erable', 'erable'], ['bouleau', 'clair'], ['cypres', 'chene']];
const CIELS = ['#8fd3f2', '#a8def0', '#ffd9b0', '#bfe3f6'];
const AFFICHES: [string, string][] = [['#c8433c', '#ffcf3f'], ['#3f6fb8', '#f4efe2'], ['#2f7f76', '#ffd9a0'], ['#7a4bb0', '#ffb3cf'], ['#e08a3c', '#1f2a4d']];
/** Une photo dessine tout : rien à suivre hors champ. */
const SANS_CHAMP = { massif() {}, suivre() {}, suivreFixe() {} } as unknown as Champ;

let facade: THREE.Group | null = null;
function devanture(): THREE.Group {
  if (!facade) {
    const ch = chantier();
    const { affiches } = facadeCinema(ch, 0, 0);
    // Des affiches sans film : la photo d'une vieille semaine ne ment pas
    affiches.forEach(({ mesh: { position: q, rotation, geometry } }, i) => ch.fin.ajoute(forme.boite(geometry.parameters.width, geometry.parameters.height, 0.03, 0.02), AFFICHES[i], { x: q.x, y: q.y, z: q.z + 0.025, rz: rotation.z }));
    facade = new THREE.Group();
    finir(facade as unknown as THREE.Scene, ch);
    facade.position.z = -3;
  }
  return facade;
}

const petites = new Map<string, Promise<HTMLCanvasElement>>();

/** Erickson et le propriétaire de l'île numéro `i` devant son cinéma. */
export function photoJournal(id: string, avatar: AvatarConfig | null, i: number, fois = 0): Promise<HTMLCanvasElement> {
  const cle = `${id}-${i}-${fois}`;
  let p = petites.get(cle);
  if (!p) {
    p = tour(() => {
      const r = hasard(50 + i * 13 + fois * 101);
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(CIELS[i % CIELS.length]);
      creerEclairageStudio(scene, 0.6);
      const soleil = new THREE.DirectionalLight('#fff2d6', 1.1);
      soleil.position.set(-4, 8, 7);
      soleil.castShadow = true;
      soleil.shadow.mapSize.set(1024, 1024);
      Object.assign(soleil.shadow.camera, { left: -7, right: 7, top: 9, bottom: -5 });
      const pre = new Lot();
      pre.ajoute(forme.boite(40, 0.2, 40, 0.05), ['#8cc665', '#98d06e'], { y: -0.12 });
      const [a, b] = PAYSAGES[i % PAYSAGES.length];
      scene.add(soleil, devanture(), pre.mesh(materiauLot(), { contour: 0 }), planter([{ t: a, x: -5.4, z: -3.5, s: 1.4 }, { t: b, x: 5.4, z: -3.5, s: 1.4 }], SANS_CHAMP));
      scene.traverse((m) => {
        m.frustumCulled = false;
      });
      const c = (i + fois) % 2 ? 1 : -1;
      const gens = [
        poser(scene, versPnj('gerant'), c * 0.5, 0, -c * 0.2, (i + fois) % 3 === 1 ? 'saluer' : 'tenir', 0.4),
        poser(scene, versVillageois(avatar as Record<string, unknown> | null), -c * 0.5, 0.05, c * 0.18, ['saluer', 'applaudir', 'saluer', 'repos'][(i + fois) % 4], 0.35 + r() * 0.2),
      ];
      const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
      cam.position.set((r() - 0.5) * 0.9, 1.35, 4.05);
      cam.lookAt((r() - 0.5) * 0.08, 1.06, 0);
      cam.rotation.z += (r() - 0.5) * 0.09;
      const image = document.createElement('canvas');
      image.width = image.height = COTE;
      image.getContext('2d')!.drawImage(photo(scene, cam, COTE, COTE), 0, 0);
      gens.forEach((g) => g.group.removeFromParent());
      devanture().removeFromParent();
      libererScene(scene);
      precedents.forEach((g) => g.dispose());
      precedents = gens;
      return image;
    });
    petites.set(cle, p);
    p.catch(() => petites.delete(cle));
  }
  return p;
}
