/**
 * Le plateau de « C'est pas piquant ! » : Erickson derrière son établi, et une maquette par phrase.
 * Le dessus de l'établi est à y = 0. Tout est en carton, et chaque chiffre vient des vraies règles (manifeste §2.5, §9).
 */
import * as THREE from 'three';
import { creerEclairageStudio } from '../poc/scene/village/eclairageStudio.js';
import { createVillageois } from '../poc/scene/village/Villageois3D.js';
import { getMouthMaskTexture } from '../poc/scene/village/visages.js';
import { sound } from '../poc/sound.js';
import { BOIS, BOIS_CLAIR, site } from './batiments';
import { courber, courberObjet, uniformsCourbure } from './courbure';
import { Lot, forme, materiauContour, materiauLot, type Couleur } from './lot';
import { chantier, finir } from './piece';
import { agrandir, versPnj, type Villageois } from './villageois';

const POLICE = '"Fredoka", "Nunito", system-ui, sans-serif';
const BORD = 0.01;
const borne = (u: number) => Math.min(1, Math.max(0, u));
const doux = (u: number) => u * u * (3 - 2 * u);
/** Arrive en dépassant un peu, comme une maquette qu'on pose d'un coup sec. */
const ressort = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2);

/** Les cinq films : jetons, couleur, dessin. Ils font 1 000 tout rond. */
type Dessin = 'planete' | 'rire' | 'fantome';
const FILMS: { jetons: number; ton: string; dessin: Dessin }[] = [
  { jetons: 600, ton: '#3c4f86', dessin: 'planete' },
  { jetons: 170, ton: '#e0913a', dessin: 'rire' },
  { jetons: 110, ton: '#e0913a', dessin: 'rire' },
  { jetons: 60, ton: '#e0913a', dessin: 'rire' },
  { jetons: 60, ton: '#6a5a8c', dessin: 'fantome' },
];
const ECART = 0.44;
const xFilm = (i: number) => (i - 2) * ECART;
const ESTRADE = 0.3;
/** Une pièce vaut à peu près 60 jetons. */
const PIECES = FILMS.flatMap((f, film) => Array.from({ length: Math.max(1, Math.round(f.jetons / 60)) }, (_, k) => ({ film, k })));
const JOURS = ['Mer', 'Jeu', 'Ven', 'Sam', 'Dim', 'Lun', 'Mar', 'Mer'];
const xJour = (i: number) => (i - 3.5) * 0.285;
const DIMANCHE = 4;

/** Un panneau peint : sa texture n'est refaite que si le texte change. */
class Panneau {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly cv = document.createElement('canvas');
  private readonly tex: THREE.CanvasTexture;
  private dernier = '';

  constructor(l: number, h: number, private readonly fond: string, private readonly encre: string, private readonly taille = 0.62) {
    this.cv.height = 150;
    this.cv.width = Math.round((150 * l) / h);
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map: this.tex })));
  }

  ecrire(texte: string): void {
    if (texte === this.dernier) return;
    this.dernier = texte;
    const { width: L, height: H } = this.cv;
    const c = this.cv.getContext('2d')!;
    c.fillStyle = this.fond;
    c.fillRect(0, 0, L, H);
    c.fillStyle = this.encre;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    let px = H * this.taille;
    c.font = `600 ${px}px ${POLICE}`;
    px *= Math.min(1, (L * 0.9) / c.measureText(texte).width);
    c.font = `600 ${px}px ${POLICE}`;
    c.fillText(texte, L / 2, H / 2 + px * 0.05);
    this.tex.needsUpdate = true;
  }
}

function peindre(l: number, h: number, f: (c: CanvasRenderingContext2D) => void): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = Math.round((128 * h) / l);
  f(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map: t })));
}

/** L'affiche d'un film : son genre se lit d'un coup d'œil. */
function affiche(ton: string, dessin: Dessin): THREE.Mesh {
  return peindre(0.28, 0.38, (c) => {
    c.fillStyle = ton;
    c.fillRect(0, 0, 128, 174);
    c.fillStyle = c.strokeStyle = '#fff6e2';
    c.lineWidth = 7;
    c.lineCap = 'round';
    const rond = (x: number, y: number, r: number) => {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    };
    if (dessin === 'planete') {
      rond(64, 82, 30);
      c.beginPath();
      c.ellipse(64, 82, 52, 13, -0.35, 0, 7);
      c.stroke();
      for (const [x, y] of [[24, 34], [102, 30], [28, 138], [98, 132]]) rond(x, y, 4);
    } else if (dessin === 'rire') {
      rond(64, 82, 42);
      c.strokeStyle = ton;
      c.fillStyle = ton;
      for (const d of [-1, 1]) {
        c.beginPath();
        c.arc(64 + d * 17, 76, 9, Math.PI, 0);
        c.stroke();
      }
      c.beginPath();
      c.arc(64, 88, 23, 0, Math.PI);
      c.fill();
    } else {
      c.beginPath();
      c.arc(64, 76, 33, Math.PI, 0);
      for (let i = 0; i <= 6; i++) c.lineTo(97 - i * 11, i % 2 ? 110 : 122);
      c.fill();
      c.fillStyle = ton;
      rond(52, 76, 6);
      rond(76, 76, 6);
    }
  });
}

/** Un groupe de carton qu'on pose ou qu'on range : `vu` va de 0 à 1. */
interface Maquette {
  g: THREE.Group;
  vu: number;
  scenes: readonly number[];
}

function bati(f: (l: Lot) => void, contour = BORD): THREE.Group {
  const l = new Lot();
  f(l);
  return l.mesh(materiauLot(), { contour });
}

function spectateur(ton: Couleur): THREE.Group {
  return bati((l) => {
    l.ajoute(forme.boite(0.15, 0.02, 0.1, 0.008, 1), '#a9814f', { y: 0.01 });
    l.ajoute(forme.boite(0.13, 0.15, 0.035, 0.016, 1), ton, { y: 0.095 });
    l.ajoute(forme.cylindre(0.062, 0.062, 0.035, 18), ton, { y: 0.225, rx: Math.PI / 2 });
  }, 0.007);
}

const DECOR_FOND = ['#2f7a74', '#3f938a'] as [string, string];

export class PlateauErickson {
  readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  private readonly erickson: Villageois;
  private boby: Villageois | null = null;
  private readonly maquettes: Maquette[] = [];
  private readonly ardoise = new Panneau(1.72, 0.36, '#2c4a44', '#fff6e2');
  private readonly cadre = new THREE.Group();
  private readonly gens: { g: THREE.Group; d: number }[] = [];
  private readonly films: { g: THREE.Group; or: THREE.Group | null }[] = [];
  private readonly pieces: THREE.InstancedMesh[] = [];
  private readonly guirlande: THREE.Group;
  private readonly ampoules: THREE.MeshBasicMaterial;
  private readonly pion: THREE.Group;
  private readonly cadenas: THREE.Group;
  private readonly tele: THREE.Group;
  private readonly bouton: THREE.Group;
  private readonly etiquettes: { p: Panneau; g: THREE.Group; scenes: readonly number[]; vu: number }[] = [];
  private i = -1;
  /** Secondes depuis le début de la scène. */
  private t = 0;
  private horloge = 0;
  private parle = 0;
  private sonsFaits = new Set<string>();

  constructor() {
    const { scene } = this;
    scene.background = new THREE.Color('#245f5a');
    creerEclairageStudio(scene, 0.62);
    const soleil = new THREE.DirectionalLight('#fff0d0', 1.35);
    soleil.position.set(-2.2, 5, 4.5);
    soleil.castShadow = true;
    soleil.shadow.mapSize.set(1024, 1024);
    soleil.shadow.bias = -0.0006;
    Object.assign(soleil.shadow.camera, { left: -2.2, right: 2.2, top: 2.6, bottom: -1.6 });
    scene.add(soleil);

    // L'établi, le mur de l'atelier, ses outils
    const ch = chantier();
    const s = site(ch, 0, 0);
    s.dur.ajoute(forme.boite(4.4, 3.6, 0.2, 0.04), DECOR_FOND, { y: 1, z: -1.7 });
    s.dur.ajoute(forme.boite(2.9, 0.12, 1.35, 0.03), BOIS_CLAIR, { y: -0.06, z: 0.12 });
    s.dur.ajoute(forme.boite(2.7, 1, 1.1, 0.03), BOIS, { y: -0.62, z: 0.06 });
    s.fin.ajoute(forme.boite(0.5, 0.012, 0.34, 0.005, 1), '#4f9a6c', { x: -1.02, y: 0.006, z: 0.42, ry: 0.16 });
    for (const [x, ton] of [[-1.28, '#d9534a'], [-1.2, '#f0c05c']] as const) s.fin.ajoute(forme.cylindre(0.016, 0.016, 0.24, 8), ton, { x, y: 0.03, z: 0.52, rx: Math.PI / 2, rz: 0.5 });
    for (const d of [-1, 1]) {
      s.dur.ajoute(forme.boite(0.5, 0.05, 0.22, 0.02, 1), BOIS, { x: d * 1.02, y: 1.36, z: -1.5 });
      for (let k = 0; k < 4; k++) s.dur.ajoute(forme.boite(0.075, 0.26 - (k % 2) * 0.03, 0.16, 0.015, 1), ['#d9534a', '#f0c05c', '#fff6e2', '#3c4f86'][(k + (d > 0 ? 2 : 0)) % 4], { x: d * 1.02 - 0.15 + k * 0.1, y: 1.52 - (k % 2) * 0.015, z: -1.5 });
    }
    finir(scene, ch);

    // L'ardoise des comptes, pendue à deux cordes
    this.cadre.add(bati((l) => {
      l.ajoute(forme.boite(1.86, 0.5, 0.06, 0.03), BOIS);
      for (const d of [-1, 1]) l.ajoute(forme.cylindre(0.012, 0.012, 1.2, 6), '#e6d5b5', { x: d * 0.72, y: 0.84 });
    }));
    this.ardoise.mesh.position.z = 0.034;
    this.cadre.add(this.ardoise.mesh);
    this.cadre.position.set(0, 2.1, -0.5);
    scene.add(this.cadre);

    // 1. Un vrai cinéma et sa file
    const cine = this.maquette([1]);
    const facade = bati((l) => {
      l.ajoute(forme.boite(0.74, 0.5, 0.34, 0.02), ['#c9a36c', '#dcb97f'], { y: 0.25 });
      l.ajoute(forme.boite(0.84, 0.06, 0.44, 0.02), '#a8424a', { y: 0.53 });
      l.ajoute(forme.boite(0.62, 0.17, 0.05, 0.015, 1), '#a8424a', { y: 0.645, z: 0.14 });
      l.ajoute(forme.boite(0.24, 0.27, 0.03, 0.01, 1), '#3a2a22', { y: 0.135, z: 0.17 });
      for (const d of [-1, 1]) l.ajoute(forme.boite(0.13, 0.2, 0.02, 0.006, 1), d < 0 ? '#3c4f86' : '#e0913a', { x: d * 0.25, y: 0.2, z: 0.175 });
    });
    const nom = new Panneau(0.56, 0.12, '#a8424a', '#fff6e2', 0.78);
    nom.ecrire('CINÉMA');
    nom.mesh.position.set(0, 0.645, 0.168);
    facade.add(nom.mesh);
    facade.position.set(0.62, 0, 0.05);
    cine.add(facade);
    const tons = ['#d9534a', '#4f9a6c', '#f0c05c', '#5b7fb5', '#c77aa0', '#e0913a', '#7fb8a8', '#a67bc0', '#fff6e2'];
    for (let k = 0; k < 9; k++) {
      const g = spectateur(tons[k]);
      cine.add(g);
      this.gens.push({ g, d: k / 9 });
    }

    // 2 à 5. Les cinq films et leurs jetons
    const rang = this.maquette([2, 3, 4, 5]);
    rang.add(bati((l) => l.ajoute(forme.boite(2.34, ESTRADE, 0.36, 0.03), ['#8a5a38', '#a8703f'], { y: ESTRADE / 2, z: -0.1 })));
    FILMS.forEach((f, i) => {
      const g = new THREE.Group();
      g.add(bati((l) => l.ajoute(forme.boite(0.32, 0.44, 0.1, 0.016, 1), '#33292f', { y: 0.22 })));
      const a = affiche(f.ton, f.dessin);
      a.position.set(0, 0.22, 0.056);
      g.add(a);
      let or: THREE.Group | null = null;
      if (i === 4) {
        or = bati((l) => {
          for (const d of [-1, 1]) l.ajoute(forme.boite(0.05, 0.56, 0.16, 0.016, 1), ['#d99a2b', '#ffd873'], { x: d * 0.195, y: 0.25 });
          for (const d of [0, 1]) l.ajoute(forme.boite(0.44, 0.05, 0.16, 0.016, 1), ['#d99a2b', '#ffd873'], { y: -0.005 + d * 0.51 });
        });
        g.add(or);
      }
      g.position.set(xFilm(i), ESTRADE, -0.1);
      rang.add(g);
      // Ses jetons, sur une petite carte au bord de l'établi
      const carte = bati((l) => l.ajoute(forme.boite(0.3, 0.15, 0.025, 0.01, 1), BOIS), 0.007);
      const n = new Panneau(0.27, 0.12, '#fff6e2', '#4a3226', 0.8);
      n.ecrire(String(f.jetons));
      n.mesh.position.z = 0.014;
      carte.add(n.mesh);
      carte.position.set(xFilm(i), -0.06, 0.83);
      rang.add(carte);
      this.films.push({ g, or });
    });
    const piece = new Lot();
    piece.ajoute(forme.cylindre(0.1, 0.1, 0.034, 22), ['#d99a2b', '#f4c04e']).ajoute(forme.cylindre(0.062, 0.062, 0.038, 18), '#ffe08a');
    const geo = piece.geometrie();
    for (const mat of [materiauLot(), materiauContour(0.007)]) {
      const m = new THREE.InstancedMesh(geo, mat, PIECES.length);
      m.castShadow = mat instanceof THREE.MeshLambertMaterial;
      m.frustumCulled = false;
      rang.add(m);
      this.pieces.push(m);
    }

    // 3 et après. La guirlande du combo relie les trois comédies
    const courbe = new THREE.CatmullRomCurve3([1, 1.5, 2, 2.5, 3].map((x, k) => new THREE.Vector3(xFilm(x), ESTRADE + (k % 2 ? 0.5 : 0.6), 0.02)));
    this.guirlande = new THREE.Group();
    this.guirlande.add(new THREE.Mesh(new THREE.TubeGeometry(courbe, 40, 0.01, 6), courber(new THREE.MeshLambertMaterial({ color: '#3a2a22' }))));
    this.ampoules = courber(new THREE.MeshBasicMaterial({ color: '#ffd873' }));
    for (let k = 0; k <= 10; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), this.ampoules);
      b.position.copy(courbe.getPoint(k / 10)).add(new THREE.Vector3(0, -0.02, 0.02));
      this.guirlande.add(b);
    }
    rang.add(this.guirlande);
    this.etiquette('Trio de genre : +0,3', 1.1, xFilm(2), 1.5, 0.06, '#4f9a6c', [3]);
    this.etiquette('Gold : +0,4', 0.56, xFilm(4) - 0.1, ESTRADE + 0.68, 0.1, '#d99a2b', [5]);

    // 6 et 7. La semaine
    const semaine = this.maquette([6, 7]);
    JOURS.forEach((j, i) => {
      const clef = i === DIMANCHE || i === JOURS.length - 1;
      const g = bati((l) => l.ajoute(forme.boite(0.255, 0.3, 0.05, 0.02, 1), clef ? (i === DIMANCHE ? '#d9534a' : '#d99a2b') : ['#c9a36c', '#dcb97f'], { y: 0.15 }), 0.008);
      const p = new Panneau(0.215, 0.2, '#fff6e2', '#4a3226', 0.56);
      p.ecrire(j);
      p.mesh.position.set(0, 0.155, 0.027);
      g.add(p.mesh);
      g.position.set(xJour(i), 0, 0.2);
      g.rotation.x = -0.16;
      semaine.add(g);
    });
    this.pion = bati((l) => {
      l.ajoute(forme.boite(0.24, 0.15, 0.06, 0.016, 1), '#3c4f86', { y: 0.075 });
      l.ajoute(forme.boite(0.17, 0.06, 0.012, 0.004, 1), '#fff6e2', { y: 0.095, z: 0.032 });
      for (const d of [-1, 1]) l.ajoute(forme.cylindre(0.02, 0.02, 0.014, 10), '#fff6e2', { x: d * 0.05, y: 0.04, z: 0.032, rx: Math.PI / 2 });
    }, 0.008);
    semaine.add(this.pion);
    this.cadenas = bati((l) => {
      l.ajoute(forme.tore(0.085, 0.024, 20, Math.PI), '#9aa3b5', { y: 0.22 });
      for (const d of [-1, 1]) l.ajoute(forme.cylindre(0.024, 0.024, 0.08, 10), '#9aa3b5', { x: d * 0.085, y: 0.19 });
      l.ajoute(forme.boite(0.28, 0.2, 0.1, 0.03), ['#d99a2b', '#ffd873'], { y: 0.1 });
      l.ajoute(forme.cylindre(0.025, 0.025, 0.02, 10), '#4a3226', { y: 0.11, z: 0.05, rx: Math.PI / 2 });
    });
    semaine.add(this.cadenas);
    // La télé du Tape Report
    this.tele = bati((l) => {
      l.ajoute(forme.boite(0.5, 0.38, 0.24, 0.05), ['#c9a36c', '#e6cf9f'], { y: 0.24 });
      for (const d of [-1, 1]) {
        l.ajoute(forme.cylindre(0.02, 0.02, 0.06, 8), '#4a3226', { x: d * 0.16, y: 0.03 });
        l.ajoute(forme.cylindre(0.009, 0.009, 0.2, 6), '#4a3226', { x: d * 0.07, y: 0.5, rz: -d * 0.5 });
      }
    });
    const ecran = new Panneau(0.4, 0.28, '#245f5a', '#ffe08a', 0.5);
    ecran.ecrire('1 700');
    ecran.mesh.position.set(0, 0.245, 0.125);
    this.tele.add(ecran.mesh);
    semaine.add(this.tele);

    // 8. Son blog, sur un ordinateur de carton, avec un bouton énorme
    const blog = this.maquette([8, 9]);
    const poste = bati((l) => {
      l.ajoute(forme.boite(0.86, 0.6, 0.3, 0.05), ['#c9a36c', '#e6cf9f'], { y: 0.36 });
      l.ajoute(forme.boite(0.5, 0.06, 0.3, 0.02), ['#a9814f', '#c9a36c'], { y: 0.03 });
    });
    const page = new Panneau(0.72, 0.26, '#fff6e2', '#c8322a', 0.62);
    page.ecrire('Le Piquant');
    page.mesh.position.set(0, 0.5, 0.155);
    const bouton = (this.bouton = bati((l) => l.ajoute(forme.boite(0.68, 0.17, 0.07, 0.03), ['#b32a24', '#e0453c'])));
    const mot = new Panneau(0.58, 0.115, '#d03a32', '#fff6e2', 0.84);
    mot.ecrire("S'ABONNER");
    mot.mesh.position.z = 0.037;
    bouton.add(mot.mesh);
    poste.add(page.mesh, bouton);
    poste.position.set(0.72, 0, 0.1);
    poste.rotation.y = -0.16;
    blog.add(poste);

    this.erickson = versPnj('gerant');
    this.erickson.rig.objetPivot!.visible = false;
    this.erickson.group.position.set(0, -0.34, -1.02);
    scene.add(this.erickson.group);
    scene.traverse((m) => {
      m.frustumCulled = false;
    });
    this.jouer(0);
  }

  private maquette(scenes: readonly number[]): THREE.Group {
    const g = new THREE.Group();
    g.visible = false;
    this.scene.add(g);
    this.maquettes.push({ g, vu: 0, scenes });
    return g;
  }

  private etiquette(texte: string, l: number, x: number, y: number, z: number, ton: string, scenes: readonly number[]): void {
    const g = bati((b) => b.ajoute(forme.boite(l, 0.17, 0.03, 0.014, 1), ton), 0.009);
    const p = new Panneau(l * 0.94, 0.13, ton, '#fffaf0', 0.84);
    p.ecrire(texte);
    p.mesh.position.z = 0.017;
    g.add(p.mesh);
    g.position.set(x, y, z);
    g.visible = false;
    this.scene.add(g);
    this.etiquettes.push({ p, g, scenes, vu: 0 });
  }

  /** La phrase `i` commence. */
  jouer(i: number): void {
    this.i = i;
    this.t = 0;
    this.parle = 2.4;
    this.sonsFaits.clear();
    const geste = ['saluer', 'contempler', 'repos', 'applaudir', 'repos', 'contempler', 'repos', 'applaudir', 'saluer', 'repos'][i] ?? 'repos';
    this.erickson.setExpression(['joyeux', 'neutre', 'neutre', 'emerveille', 'fier', 'neutre', 'neutre', 'joyeux', 'fier', 'neutre'][i] ?? 'neutre');
    this.erickson.play(geste);
    if (i === 9 && !this.boby) {
      this.boby = Object.assign(createVillageois({ espece: 'boby', fourrure: 0, tenue: 'groom', chapeau: null, expression: 'joyeux', objet: null }), { repos: 'repos' });
      courberObjet(this.boby.group);
      agrandir(this.boby);
      this.boby.group.rotation.y = -0.12;
      this.scene.add(this.boby.group);
      this.boby.play('saluer');
    }
  }

  private son(cle: string, f: () => void): void {
    if (this.sonsFaits.has(cle)) return;
    this.sonsFaits.add(cle);
    f();
  }

  maj(dt: number, reduit: boolean): void {
    // Sans mouvement, chaque maquette est montrée à la fin de son geste
    const t = (this.t += reduit ? 60 : dt);
    const { i } = this;
    this.horloge += dt;
    for (const m of this.maquettes) {
      const la = m.scenes.includes(i);
      m.vu = reduit ? Number(la) : borne(m.vu + (la ? dt * 2.2 : -dt * 4));
      m.g.visible = m.vu > 0.01;
      const k = la ? ressort(m.vu) : m.vu;
      m.g.scale.set(1, Math.max(0.001, k), 1);
      m.g.position.z = la ? 0 : (1 - m.vu) * -0.3;
      if (la && m.vu > 0.1 && m.vu < 0.4) this.son(`pose${m.scenes[0]}`, () => sound.seanceRecolle());
    }
    this.compter(t, i);
    if (i === 1) this.faireLaQueue(reduit);
    if (i >= 2 && i <= 5) this.montrerFilms(t, i, reduit);
    if (i === 6 || i === 7) this.derouler(t, i);
    // Le bouton réclame qu'on appuie dessus
    const appel = i === 8 && !reduit ? Math.max(0, Math.sin(t * 5.2)) : 0;
    this.bouton.position.set(0, 0.24, 0.185 - appel * 0.02);
    this.bouton.scale.setScalar(1 + appel * 0.09);
    for (const e of this.etiquettes) {
      e.vu = reduit ? Number(e.scenes.includes(i)) : borne(e.vu + (e.scenes.includes(i) && t > 1 ? dt * 3 : -dt * 5));
      e.g.visible = e.vu > 0.01;
      e.g.scale.setScalar(Math.max(0.001, ressort(e.vu)));
      e.g.rotation.z = reduit ? 0 : Math.sin(this.horloge * 2.2) * 0.025;
    }
    this.cadre.rotation.z = reduit ? 0 : Math.sin(this.horloge * 1.1) * 0.008;
    this.animer(dt, t, reduit);
  }

  /** L'ardoise suit les comptes de la maquette. */
  private compter(t: number, i: number): void {
    const n = (v: number) => Math.round(v).toLocaleString('fr-FR').replace(/\s/g, '\u00a0');
    const u = doux(borne((t - 0.5) / 2));
    let texte = i === 9 ? 'Abonne-toi !' : "C'est pas piquant !";
    if (i === 1) texte = `France : ${n(612000 * u)} entrées`;
    else if (i === 2) texte = `${n(PIECES.reduce((a, p, k) => a + (t > this.chute(k) + 0.3 ? FILMS[p.film].jetons / Math.max(1, Math.round(FILMS[p.film].jetons / 60)) : 0), 0))} jetons`;
    else if (i === 3) texte = t < 1.3 ? '1 000 jetons × 1' : '1 000 jetons × 1,3';
    else if (i === 4) texte = t < 1 ? '1 000 × 1,3' : `1 000 × 1,3 = ${n(1000 + 300 * borne((t - 1) / 0.6))}`;
    else if (i === 5) texte = t < 1.4 ? '1 000 × 1,3 = 1 300' : `1 000 × 1,7 = ${n(1300 + 400 * borne((t - 1.4) / 0.6))}`;
    else if (i === 6) texte = t < 2.1 ? 'Tu choisis tes films' : 'Dimanche, 20 h';
    else if (i === 7) texte = t < 1.5 ? 'Plus que trois jours' : 'Mercredi, 15 h';
    else if (i === 8) texte = 'Abonne-toi !';
    this.ardoise.ecrire(texte);
    if (i === 8 && t > 1.2) this.son('abonne', () => sound.bobineCling(4));
    if (i === 3 && t > 1.3) this.son('combo', () => sound.scoreCombo(3));
    if (i === 4 && t > 1) this.son('fois', () => sound.scoreImpact());
    if (i === 5 && t > 1.4) this.son('or', () => sound.scoreMulti(6));
    // L'ardoise sursaute quand le compte change d'un coup
    const choc = i === 3 ? 1.3 : i === 4 ? 1 : i === 5 ? 1.4 : i === 6 ? 2.1 : i === 7 ? 1.5 : Infinity;
    const v = borne((t - choc) / 0.35);
    this.cadre.scale.setScalar(1 + (t > choc ? Math.sin(v * Math.PI) * 0.09 : 0));
  }

  /** Les spectateurs de carton avancent par petits bonds, et entrent. */
  private faireLaQueue(reduit: boolean): void {
    for (const { g, d } of this.gens) {
      const u = reduit ? 0.05 + d * 0.9 : (this.horloge * 0.11 + d) % 1;
      const pas = reduit ? 0 : Math.abs(Math.sin(u * 46));
      // Le long de l'établi, puis tout droit dans la porte
      const v = borne((u - 0.82) / 0.18);
      g.position.set(-1.25 + borne(u / 0.82) * 1.87, pas * 0.035, 0.5 - v * 0.27);
      g.rotation.z = reduit ? 0 : Math.sin(u * 46) * 0.09;
      g.scale.setScalar(Math.max(0.001, Math.min(1, u * 14) * (1 - borne((u - 0.97) / 0.03))));
    }
  }

  private chute(k: number): number {
    return 0.6 + k * 0.085;
  }

  private montrerFilms(t: number, i: number, reduit: boolean): void {
    const m = new THREE.Matrix4();
    PIECES.forEach((p, k) => {
      const u = i === 2 ? borne((t - this.chute(k)) / 0.3) : 1;
      const y = 0.02 + p.k * 0.036 + (1 - u * u) * 1.1;
      // À chaque compte, les piles sautillent
      const saut = i === 4 && !reduit ? Math.max(0, Math.sin(borne((t - 1 - p.film * 0.05) / 0.4) * Math.PI)) * 0.06 : 0;
      m.makeRotationY(k * 1.3);
      m.setPosition(xFilm(p.film) + Math.sin(k * 2.1) * 0.008, y + saut, 0.3);
      if (u <= 0) m.scale(new THREE.Vector3(0.001, 0.001, 0.001));
      for (const im of this.pieces) im.setMatrixAt(k, m);
      if (i === 2 && u > 0.95 && !reduit) this.son(`piece${k}`, () => sound.scoreJeton(k));
    });
    for (const im of this.pieces) im.instanceMatrix.needsUpdate = true;
    this.films.forEach(({ g, or }, k) => {
      const rire = FILMS[k].dessin === 'rire';
      const bond = i === 3 && rire && !reduit ? Math.sin(borne((t - 0.4 - k * 0.16) / 0.4) * Math.PI) * 0.12 : 0;
      const vedette = i === 5 && k === 4;
      const leve = vedette ? doux(borne((t - 0.2) / 0.5)) : 0;
      g.position.y = ESTRADE + bond + leve * 0.05;
      g.scale.setScalar(1 + leve * 0.12);
      g.rotation.y = vedette && !reduit ? Math.sin(borne((t - 1.1) / 0.8) * Math.PI * 2) * 0.35 : 0;
      if (or) {
        const u = i === 5 ? ressort(borne((t - 0.9) / 0.4)) : 0;
        or.visible = u > 0.01;
        or.scale.setScalar(Math.max(0.001, u));
      }
    });
    const allume = i > 3 || (i === 3 && t > 1);
    this.guirlande.visible = allume;
    this.guirlande.scale.y = 1;
    this.ampoules.color.set(reduit || Math.sin(this.horloge * 7) > -0.3 ? '#ffe08a' : '#e0a63c');
  }

  /** Le pion saute de jour en jour : dimanche, le cadenas tombe ; mercredi, la télé s'allume. */
  private derouler(t: number, i: number): void {
    const PAS = 0.4;
    const depart = i === 6 ? 0 : DIMANCHE;
    const fin = i === 6 ? DIMANCHE : JOURS.length - 1;
    const v = Math.min(fin - depart, Math.max(0, (t - 0.5) / PAS));
    const n = Math.floor(v);
    const u = borne((v - n) * 1.5);
    this.pion.position.set(xJour(depart + n + (depart + n < fin ? doux(u) : 0)), 0.3 + Math.sin(u * Math.PI) * 0.14, 0.2);
    for (let k = 1; k <= n; k++) this.son(`jour${k}`, () => sound.click(0.9 + k * 0.05));
    // Verrouillée, elle voyage avec son cadenas ; mercredi, la télé l'avale
    const avale = i === 7 ? borne((t - 1.8) / 0.25) : 0;
    this.pion.scale.setScalar(Math.max(0.001, 1 - avale));
    const tombe = i === 7 ? 1 : borne((t - 0.5 - DIMANCHE * PAS) / 0.25);
    this.cadenas.visible = tombe > 0 && avale < 1;
    this.cadenas.scale.setScalar(0.62 * Math.max(0.001, 1 - avale));
    const p = this.pion.position;
    this.cadenas.position.set(p.x + 0.09, p.y - 0.03 + (1 - tombe * tombe) * 0.8, p.z + 0.08);
    if (i === 6 && tombe >= 1) this.son('cadenas', () => sound.writeProtectClick());
    const arrive = i === 7 ? ressort(borne((t - 1.5) / 0.45)) : 0;
    this.tele.visible = arrive > 0.01;
    this.tele.scale.setScalar(Math.max(0.001, arrive));
    this.tele.position.set(xJour(JOURS.length - 1) - 0.08, 0.29, -0.06);
    if (arrive > 0.3) this.son('report', () => sound.scoreFinal(false));
  }

  private animer(dt: number, t: number, reduit: boolean): void {
    const e = this.erickson;
    this.parle = Math.max(0, this.parle - dt);
    // Il monte sur une caisse pour dépasser des cassettes
    const haut = this.i >= 2 && this.i <= 5 ? 0.14 : -0.34;
    e.group.position.y += (haut - e.group.position.y) * (reduit ? 1 : 1 - Math.exp(-dt * 7));
    // Le geste joué une fois, il retrouve ses mains
    if (t > 2.2) e.play('repos');
    e.update(reduit ? 0.0001 : dt);
    const { tete } = e.rig as Record<string, THREE.Object3D>;
    const vers = { 1: 0.28, 2: 0, 3: -0.05, 4: 0, 5: 0.34, 6: 0.1, 7: 0.34, 8: 0.15, 9: t > 1.2 ? 0.75 : 0 }[this.i] ?? 0;
    tete.rotation.y += vers;
    if (this.i >= 1 && this.i <= 7) tete.rotation.x += 0.1;
    if (this.parle > 0 && !reduit) {
      tete.rotation.x += Math.sin(this.horloge * 9) * 0.045;
      const bouche = Math.floor(this.horloge * 9) % 3 ? (Math.floor(this.horloge * 9) % 2 ? 'joyeux' : 'surpris') : 'neutre';
      const m = e.group.getObjectByName('masque_bouche') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | undefined;
      if (m) m.material.map = getMouthMaskTexture(bouche) as THREE.Texture;
    }
    if (this.boby) {
      const u = ressort(borne((t - 0.7) / 0.5));
      this.boby.group.visible = u > 0.01;
      // Il surgit juste devant le bouton
      this.boby.group.position.set(0.66, -2.1 + u * 1.72, 1.05);
      this.boby.update(reduit ? 0.0001 : dt);
      if (u > 0.5) this.son('boby', () => sound.click(1.3));
    }
  }

  /** La largeur utile est toujours entière, quelle que soit la forme de l'écran. */
  rendre(rendu: THREE.WebGLRenderer, ratio: number): void {
    const { cam } = this;
    cam.position.set(0, 1.95, 6.4);
    cam.lookAt(0, 0.98, 0);
    cam.aspect = ratio;
    const d = 6.3;
    cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.max(2.95 / 2, 2.52 / 2 / ratio) / d));
    cam.updateProjectionMatrix();
    // Le village garde sa courbure et son découpage : ici, tout est plat et entier
    const { uCourbure, uRayonTrou } = uniformsCourbure;
    const avant = [uCourbure.value, uRayonTrou.value];
    uCourbure.value = uRayonTrou.value = 0;
    rendu.render(this.scene, cam);
    [uCourbure.value, uRayonTrou.value] = avant;
  }

  detruire(): void {
    for (const v of [this.erickson, this.boby]) {
      v?.group.removeFromParent();
      v?.dispose();
    }
  }
}
