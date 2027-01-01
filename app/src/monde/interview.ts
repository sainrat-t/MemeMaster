/**
 * La télé du vidéoclub : l'interview du dernier numéro 1 par Erickson, chacun dans sa chaise de réalisateur.
 * L'émission est tournée une fois par gagnant (52 petites images), puis montée en direct : temps de parole
 * irréguliers, silences, réactions de celui qui écoute, rires. Sans gagnant, et entre deux passages : la neige.
 */
import * as THREE from 'three';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';
import { getMouthMaskTexture } from '../poc/scene/village/visages.js';
import { courber } from './courbure';
import { forme } from './lot';
import { neige } from './meubles';
import { site } from './batiments';
import { libererScene } from './nettoyage';
import { chantier, finir } from './piece';
import { chaiseRealisateur } from './repaire';
import { photo, preparer, tour } from './reportage';
import type { Gagnant } from './types';
import { TAILLE, hauteurAssise, versPnj, versVillageois, type Villageois } from './villageois';

const [L, H] = [192, 152];
const COLONNES = 8;
type Plan = 'large' | 'erickson' | 'invite';
type Jeu = 'erickson' | 'invite' | 'rire';
/** Images de chaque scène : qui a la parole, dans quel plan. Celui qui ne parle pas écoute. */
const PRISES: [Plan, Jeu, number][] = [
  ['large', 'erickson', 6], ['large', 'invite', 6], ['large', 'rire', 4],
  ['erickson', 'erickson', 8], ['erickson', 'invite', 6], ['erickson', 'rire', 4],
  ['invite', 'invite', 8], ['invite', 'erickson', 6], ['invite', 'rire', 4],
];
const DEBUT = new Map<string, { i: number; n: number }>();
let total = 0;
for (const [plan, jeu, n] of PRISES) {
  DEBUT.set(plan + jeu, { i: total, n });
  total += n;
}
/** La bouche image par image ; la dernière est fermée : c'est elle qu'on garde pendant un silence. */
const BOUCHES = ['joyeux', 'surpris', 'joyeux', 'neutre', 'surpris', 'joyeux', 'surpris', 'neutre'];
const X = 0.66;
const TOURNE = 0.5;
const BASE = hauteurAssise(0.365);

function decor(): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#2b6a66');
  creerEclairageStudio(scene, 0.7);
  const soleil = new THREE.DirectionalLight('#fff0d0', 1.2);
  soleil.position.set(-2, 5, 5);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(512, 512);
  Object.assign(soleil.shadow.camera, { left: -3, right: 3, top: 3, bottom: -1 });
  scene.add(soleil);
  const ch = chantier();
  const s = site(ch, 0, 0);
  s.dur.ajoute(forme.boite(9, 0.2, 6, 0.04), '#8a5a38', { y: -0.1 });
  s.dur.ajoute(forme.boite(9, 4, 0.2, 0.04), ['#2f7a74', '#3f938a'], { y: 1.9, z: -1.5 });
  s.fin.ajoute(forme.cylindre(1.5, 1.5, 0.04, 40), '#c8322a', { y: 0.02, sz: 0.62 });
  // Sa cassette en pixels, le logo du Piquant
  const c = { y: 1.5, z: -1.36 };
  s.dur.ajoute(forme.boite(1.1, 0.7, 0.08, 0.03), '#ffcf3f', c);
  s.fin.ajoute(forme.boite(0.84, 0.34, 0.04, 0.01, 1), '#fff6e2', { ...c, y: 1.56, z: -1.3 });
  for (const d of [-1, 1]) s.fin.ajoute(forme.boite(0.1, 0.14, 0.03, 0.005, 1), '#1f2a4d', { x: d * 0.22, y: 1.58, z: -1.27 });
  // Une plante de chaque côté
  for (const d of [-1, 1]) {
    s.dur.ajoute(forme.cylindre(0.2, 0.15, 0.32, 14), '#d9825a', { x: d * 1.75, y: 0.16, z: -0.9 });
    for (let i = 0; i < 6; i++) s.dur.ajoute(forme.sphere(0.16, 9), ['#3f8f4a', '#79c65c'], { x: d * 1.75 + Math.sin(i * 1.05) * 0.16, y: 0.62 + (i % 2) * 0.2, z: -0.9 + Math.cos(i * 1.05) * 0.16, sx: 0.6, sy: 1.8, sz: 0.4 });
  }
  chaiseRealisateur(s, -X, 0, TOURNE, ['#2f6f4c', '#4f9a6c'], [], []);
  chaiseRealisateur(s, X, 0, -TOURNE, ['#a8424a', '#cf646a'], [], []);
  finir(scene, ch);
  scene.traverse((m) => {
    m.frustumCulled = false;
  });
  return scene;
}

/** `u` : où l'on en est du geste, de 0 à 1 ; il revient à son départ, pour tourner en boucle. */
function jouer(v: Villageois, role: 'parle' | 'ecoute' | 'rit', u: number, i: number, sens: number): void {
  // Les yeux ne se ferment que pour rire
  v.setExpression(role === 'rit' ? 'joyeux' : 'neutre');
  v.update(0.05);
  const w = u * 2 * Math.PI;
  const { tete, torse, brasG, brasD } = v.rig as Record<string, THREE.Object3D>;
  let bouche = 'neutre';
  if (role === 'parle') {
    bouche = BOUCHES[i % BOUCHES.length];
    tete.rotation.x += Math.sin(w) * 0.1 - 0.03;
    tete.rotation.y += sens * 0.12 + Math.sin(w + 1) * 0.08;
    tete.rotation.z += Math.sin(w * 2) * 0.03;
    torse.rotation.y += Math.sin(w) * 0.05;
    // Il parle avec les mains
    brasG.rotation.x = -1.15 - Math.sin(w) * 0.5;
    brasD.rotation.x = -1.0 - Math.sin(w + 2.2) * 0.55;
  } else if (role === 'ecoute') {
    // Un petit oui de la tête
    tete.rotation.x += Math.max(0, Math.sin(w)) * 0.18;
    tete.rotation.y += sens * 0.2;
    tete.rotation.z -= sens * 0.05;
  } else {
    bouche = 'joyeux';
    tete.rotation.x += -0.16 + Math.sin(w * 2) * 0.05;
    torse.rotation.z += Math.sin(w) * 0.04;
    v.group.position.y = BASE + Math.abs(Math.sin(w)) * 0.02;
  }
  if (role !== 'rit') v.group.position.y = BASE;
  // Un bec ou un long museau n'a pas ce masque : les gestes suffisent
  const m = v.group.getObjectByName('masque_bouche') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
  if (m) m.material.map = getMouthMaskTexture(bouche) as THREE.Texture;
}

const films = new Map<string, Promise<HTMLCanvasElement>>();

/** Une planche par gagnant, gardée pour la session. Une image à la fois : le jeu continue pendant le tournage. */
export function filmer(g: Gagnant): Promise<HTMLCanvasElement> {
  const cle = `${g.id}|${JSON.stringify(g.avatar)}`;
  let p = films.get(cle);
  if (!p) {
    p = tourner(g);
    // Un seul gagnant à la fois : la planche d'avant ne sert plus
    films.clear();
    films.set(cle, p);
    p.catch(() => films.delete(cle));
  }
  return p;
}

async function tourner(g: Gagnant): Promise<HTMLCanvasElement> {
  const scene = decor();
  const gens = [versPnj('gerant'), versVillageois(g.avatar)] as const;
  try {
    gens[0].setObjet(null);
    gens.forEach((v, i) => {
      v.play('assis');
      v.update(0.6);
      v.group.scale.setScalar(TAILLE);
      v.group.position.set(i ? X : -X, BASE, 0.02);
      v.group.rotation.y = i ? -TOURNE : TOURNE;
      v.group.traverse((m) => {
        m.frustumCulled = false;
      });
      scene.add(v.group);
    });
    const cam = (x: number, y: number, z: number, vx: number, vy: number, vz: number, fov: number) => {
      const c = new THREE.PerspectiveCamera(fov, L / H, 0.1, 30);
      c.position.set(x, y, z);
      c.lookAt(vx, vy, vz);
      return c;
    };
    const cameras: Record<Plan, THREE.PerspectiveCamera> = {
      large: cam(0, 1.2, 4.3, 0, 0.9, 0, 27),
      erickson: cam(0.75, 1.25, 2.9, -X + 0.1, 1.06, 0, 21),
      invite: cam(-0.75, 1.25, 2.9, X - 0.1, 1.06, 0, 21),
    };
    await preparer(scene, cameras.large);
    const planche = document.createElement('canvas');
    planche.width = L * COLONNES;
    planche.height = H * Math.ceil(total / COLONNES);
    const c = planche.getContext('2d')!;
    let k = 0;
    for (const [plan, jeu, n] of PRISES)
      for (let i = 0; i < n; i++) {
        const o = k++;
        await tour(() => {
          gens.forEach((v, q) => jouer(v, jeu === 'rire' ? 'rit' : (jeu === 'erickson') === !q ? 'parle' : 'ecoute', i / n, n - i <= 1 ? 7 : i, q ? -1 : 1));
          c.drawImage(photo(scene, cameras[plan], L, H), (o % COLONNES) * L, Math.floor(o / COLONNES) * H);
        });
      }
    return planche;
  } finally {
    gens.forEach((v) => {
      v.group.removeFromParent();
      v.dispose();
    });
    libererScene(scene);
  }
}

/** Un morceau de montage. `parle` : les bouches bougent ; sinon l'image reste sur un silence. */
interface Coupe {
  plan: Plan | 'neige';
  jeu: Jeu;
  parle: boolean;
  duree: number;
}

/** Une émission d'une minute et demie, jamais deux fois la même. */
export function monter(hasard: () => number = Math.random): Coupe[] {
  const entre = (a: number, b: number) => a + hasard() * (b - a);
  const suite: Coupe[] = [];
  const met = (plan: Coupe['plan'], jeu: Jeu, parle: boolean, duree: number) => suite.push({ plan, jeu, parle, duree });
  let temps = 0;
  let qui: 'erickson' | 'invite' = 'erickson';
  let plan: Plan = 'large';
  met('large', qui, false, 1.2);
  while (temps < 85) {
    const autre: 'erickson' | 'invite' = qui === 'erickson' ? 'invite' : 'erickson';
    // Beaucoup de phrases courtes, quelques longues ; l'invité parle davantage
    const longueur = 0.9 + hasard() ** 2 * (qui === 'invite' ? 8 : 4.5);
    // Il répond parfois avant que l'image change
    if (hasard() < 0.4) met(plan, qui, true, entre(0.25, 0.7));
    plan = hasard() < 0.76 ? qui : 'large';
    let reste = longueur;
    while (reste > 0) {
      const souffle = Math.min(reste, entre(0.7, 2.4));
      met(plan, qui, true, souffle);
      reste -= souffle;
      if (reste <= 0) break;
      met(plan, qui, false, entre(0.12, 0.45));
      const d = hasard();
      if (d < 0.3 && plan !== 'large') {
        // On va voir celui qui écoute, pendant que l'autre continue
        const vue = Math.min(reste, entre(0.9, 1.7));
        met(autre, qui, true, vue);
        reste -= vue;
      } else if (d < 0.42) plan = plan === 'large' ? qui : 'large';
    }
    temps += longueur;
    if (hasard() < 0.13) {
      if (hasard() < 0.5) plan = 'large';
      met(plan, 'rire', true, entre(0.9, 1.9));
    } else if (hasard() < 0.7) met(plan, qui, false, entre(0.1, 0.9));
    if (hasard() < 0.8) qui = autre;
  }
  met('large', 'rire', true, 1.6);
  met('neige', 'rire', false, entre(3, 5));
  return suite;
}

/** L'écran de la télé : pose `ecran` devant le cadre et appelle `maj` à chaque image. */
export function television(l: number, h: number) {
  const parasites = neige(l, h);
  const cv = document.createElement('canvas');
  cv.width = L;
  cv.height = H;
  const c = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const emission = new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map: tex })));
  emission.visible = false;
  const ecran = new THREE.Group();
  ecran.add(parasites.mesh, emission);

  // Le grain du tube : lignes et coins sombres
  const tube = document.createElement('canvas');
  tube.width = L;
  tube.height = H;
  const g = tube.getContext('2d')!;
  g.fillStyle = 'rgba(20,16,40,.16)';
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, L, 2);
  const coins = g.createRadialGradient(L / 2, H / 2, H * 0.42, L / 2, H / 2, L * 0.66);
  coins.addColorStop(0, 'rgba(20,14,30,0)');
  coins.addColorStop(1, 'rgba(20,14,30,.6)');
  g.fillStyle = coins;
  g.fillRect(0, 0, L, H);

  let film: HTMLCanvasElement | null = null;
  let voulu: string | null = null;
  let suite: Coupe[] = [];
  let n = 0;
  let depuis = 0;
  let saut = false;
  let vue = '';

  const peindre = (coupe: Coupe, t: number) => {
    const { i, n: images } = DEBUT.get(coupe.plan + coupe.jeu)!;
    const k = coupe.parle || (coupe.plan !== 'large' && coupe.plan !== coupe.jeu) ? Math.floor(t * 8.5) % images : images - 1;
    // Un petit décrochage de l'image à certaines coupes
    const gliche = saut && t - depuis < 0.16;
    const cle = `${i + k}|${gliche ? Math.floor(t * 30) : ''}`;
    if (cle === vue) return;
    vue = cle;
    const x = ((i + k) % COLONNES) * L;
    const y = Math.floor((i + k) / COLONNES) * H;
    if (gliche) {
      for (let b = 0; b < H; b += 8) c.drawImage(film!, x, y + b, L, 8, Math.sin(b * 0.7 + t * 90) * 9, b, L, 8);
      c.fillStyle = 'rgba(255,255,255,.5)';
      c.fillRect(0, (t * 900) % H, L, 5);
    } else c.drawImage(film!, x, y, L, H, 0, 0, L, H);
    c.drawImage(tube, 0, 0);
    tex.needsUpdate = true;
  };

  return {
    ecran,
    /** `null` : personne à montrer, la télé reste sur la neige. */
    recevoir(g: Gagnant | null) {
      const cle = g && `${g.id}|${JSON.stringify(g.avatar)}`;
      if (cle === voulu) return;
      voulu = cle;
      film = null;
      if (g)
        filmer(g).then((planche) => {
          if (voulu !== cle) return;
          film = planche;
          suite = [];
        }, () => undefined);
    },
    maj(t: number) {
      if (film) {
        if (!suite.length || t - depuis > 12) {
          suite = monter();
          n = 0;
          depuis = t;
        }
        while (t - depuis >= suite[n].duree) {
          depuis += suite[n].duree;
          const avant = suite[n].plan;
          n++;
          if (n >= suite.length) {
            suite = monter();
            n = 0;
          }
          saut = avant !== suite[n].plan && Math.random() < 0.18;
        }
      }
      const coupe = film && suite[n].plan !== 'neige' ? suite[n] : null;
      emission.visible = Boolean(coupe);
      parasites.mesh.visible = !coupe;
      if (coupe) peindre(coupe, t);
      else parasites.maj(t);
    },
    detruire() {
      voulu = null;
      film = null;
    },
  };
}
