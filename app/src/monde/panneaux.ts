/** Textes et affiches posés dans le décor (toiles 2D). */
import * as THREE from 'three';
import { DEMI_NOTE, papier, TABLEAU, tailleTexte } from '../components/club/papiers';
import { courber } from './courbure';
import type { PostItMural } from './types';

const POLICE = '"Fredoka", "Nunito", system-ui, sans-serif';

/** À attendre avant de dessiner la première enseigne, sinon le texte sort dans la police système. */
export async function chargerPolice(): Promise<void> {
  try {
    await document.fonts.load(`600 64px "Fredoka"`, 'CINÉMA');
  } catch {
    /* police de secours */
  }
}

function versTexture(cv: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

type OptionsEnseigne = { fond?: string | null; encre?: string; taille?: number; rayon?: number };

function toileEnseigne(
  texte: string,
  l: number,
  h: number,
  { fond = '#6b4229', encre = '#ffe9b8', taille = 0.62, rayon = 0 }: OptionsEnseigne = {},
): HTMLCanvasElement {
  const H = 160;
  const L = Math.round((H * l) / h);
  const cv = document.createElement('canvas');
  cv.width = L;
  cv.height = H;
  const c = cv.getContext('2d')!;
  if (fond) {
    c.fillStyle = fond;
    c.beginPath();
    c.roundRect(0, 0, L, H, rayon * H);
    c.fill();
  }
  let px = H * taille;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `600 ${px}px ${POLICE}`;
  const large = c.measureText(texte).width;
  if (large > L * 0.88) {
    px *= (L * 0.88) / large;
    c.font = `600 ${px}px ${POLICE}`;
  }
  c.fillStyle = 'rgba(40,22,10,.35)';
  c.fillText(texte, L / 2, H / 2 + px * 0.1);
  c.fillStyle = encre;
  c.fillText(texte, L / 2, H / 2 + px * 0.04);
  return cv;
}

export function enseigne(
  texte: string,
  l: number,
  h: number,
  opts: OptionsEnseigne = {},
): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(l, h),
    courber(new THREE.MeshBasicMaterial({ map: versTexture(toileEnseigne(texte, l, h, opts)), transparent: true }), { trou: true }),
  );
  m.frustumCulled = false;
  return m;
}

/** Redessine le texte d'une enseigne existante en libérant l'ancienne texture. */
export function renommerEnseigne(
  mesh: THREE.Mesh,
  texte: string,
  l: number,
  h: number,
  opts: OptionsEnseigne = {},
): void {
  const mat = mesh.material as THREE.MeshBasicMaterial;
  mat.map?.dispose();
  mat.map = versTexture(toileEnseigne(texte, l, h, opts));
  mat.needsUpdate = true;
}

function toileSecrete(numero: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 200;
  cv.height = 300;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#4a232e';
  c.fillRect(0, 0, 200, 300);
  c.strokeStyle = '#e4b65b';
  c.lineWidth = 5;
  c.setLineDash([12, 10]);
  c.beginPath();
  c.roundRect(16, 16, 168, 268, 18);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#ffe9b8';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `600 116px ${POLICE}`;
  c.fillText('?', 100, 128);
  c.fillStyle = '#e4b65b';
  c.font = `600 42px ${POLICE}`;
  c.fillText(String(numero), 100, 232);
  return cv;
}

function toileVide(numero: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 200;
  cv.height = 300;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#fbf1da';
  c.fillRect(0, 0, 200, 300);
  c.strokeStyle = '#d3b98a';
  c.lineWidth = 5;
  c.setLineDash([15, 11]);
  c.beginPath();
  c.roundRect(16, 16, 168, 268, 18);
  c.stroke();
  c.setLineDash([]);
  c.fillStyle = '#a5743f';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `600 120px ${POLICE}`;
  c.fillText('+', 100, 128);
  c.font = `600 48px ${POLICE}`;
  c.fillText(String(numero), 100, 232);
  return cv;
}

function toileTitre(titre: string): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = 200;
  cv.height = 300;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#74222c';
  c.fillRect(0, 0, 200, 300);
  c.fillStyle = '#ffe9b8';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `600 28px ${POLICE}`;
  const lignes: string[] = [];
  for (const mot of titre.split(' ')) {
    const der = lignes[lignes.length - 1];
    if (der && c.measureText(`${der} ${mot}`).width < 170) lignes[lignes.length - 1] = `${der} ${mot}`;
    else lignes.push(mot);
  }
  lignes.slice(0, 6).forEach((l, i, t) => c.fillText(l, 100, 150 + (i - (t.length - 1) / 2) * 36, 180));
  return cv;
}

/** Les vrais post-it du club, à leur place et dans leur couleur. Le texte se lit dans l'appli. */
export class TableauPostIts {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly tex: THREE.CanvasTexture;
  private readonly cv = document.createElement('canvas');

  constructor(l: number, h: number) {
    this.cv.width = 512;
    this.cv.height = Math.round((512 * TABLEAU.h) / TABLEAU.l);
    this.tex = versTexture(this.cv);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map: this.tex, transparent: true }), { trou: true }));
    this.mesh.frustumCulled = false;
  }

  montrer(notes: PostItMural[]): void {
    const c = this.cv.getContext('2d')!;
    const k = this.cv.width / TABLEAU.l;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.cv.width, this.cv.height);
    for (const n of notes) {
      const p = papier(n.paper);
      const d = DEMI_NOTE;
      const angle = (n.tilt * Math.PI) / 180;
      c.setTransform(k * Math.cos(angle), k * Math.sin(angle), -k * Math.sin(angle), k * Math.cos(angle), n.x * k, n.y * k);
      c.fillStyle = 'rgba(76,44,20,.28)';
      c.fillRect(-d + 2, -d + 6, 2 * d, 2 * d);
      c.fillStyle = p.fond;
      c.fillRect(-d, -d, 2 * d, 2 * d);
      if (p.carreaux) {
        c.fillStyle = 'rgba(51,38,28,.16)';
        for (let i = -d; i < d; i += 16) {
          c.fillRect(i, -d, 1.5, 2 * d);
          c.fillRect(-d, i, 2 * d, 1.5);
        }
      }
      this.ecrire(c, n.message);
      c.fillStyle = '#e0544e';
      c.beginPath();
      c.arc(0, -d + 4, 9, 0, Math.PI * 2);
      c.fill();
    }
    this.tex.needsUpdate = true;
  }

  /** De loin, un texte ne se lit pas : des traits, aussi longs que le mot est long. */
  private ecrire(c: CanvasRenderingContext2D, message: string): void {
    const px = tailleTexte(message) + 4;
    const parLigne = 150 / (px * 0.5);
    const lignes = Math.min(message.length / parLigne, Math.floor(130 / (px * 1.3)));
    c.fillStyle = 'rgba(76,60,51,.62)';
    for (let i = 0; i < lignes; i++) {
      // Les lignes pleines n'ont pas toutes la même longueur, comme un vrai texte
      const part = i + 1 > lignes ? Math.max(0.2, lignes - i) : 1 - ((message.length + i * 5) % 4) * 0.05;
      c.fillRect(-75, -58 + i * px * 1.3, 150 * part, px * 0.42);
    }
  }

  detruire(): void {
    this.tex.dispose();
  }
}

const chargeur = new THREE.TextureLoader();
chargeur.setCrossOrigin('anonymous');

/** Affiche d'une salle : vide et numérotée, ou portant le film. */
export class Affiche {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private cle = '';
  private detruite = false;

  constructor(private readonly numero: number, l: number, h: number) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map: versTexture(toileVide(numero)) }), { trou: true }));
    this.mesh.frustumCulled = false;
  }

  /** Promesse tenue quand l'affiche est posée, ou introuvable : une photo l'attend. */
  montrer(titre: string | null, url: string | null, secret = false): Promise<void> {
    const cle = `${secret ? 'S' : ''}|${titre ?? ''}|${url ?? ''}`;
    if (cle === this.cle) return Promise.resolve();
    this.cle = cle;
    this.pose(versTexture(titre ? toileTitre(titre) : secret ? toileSecrete(this.numero) : toileVide(this.numero)));
    if (!url || (secret && !titre)) return Promise.resolve();
    return chargeur.loadAsync(url).then((t) => {
      if (this.detruite || this.cle !== cle) {
        t.dispose();
        return;
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      this.pose(t);
    }, () => undefined);
  }

  private pose(t: THREE.Texture): void {
    this.mesh.material.map?.dispose();
    this.mesh.material.map = t;
    this.mesh.material.needsUpdate = true;
  }

  detruire(): void {
    this.detruite = true;
  }
}

/** Écran d'une salle : l'affiche du film projetée, ou la salle libre. */
export class EcranSalle {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly cv = document.createElement('canvas');
  private readonly tex: THREE.CanvasTexture;
  private cle = '-';

  /** `def` : largeur de l'image en pixels. Un écran vu de loin en demande moins. */
  constructor(private readonly numero: number, l: number, h: number, private readonly def = 1024) {
    this.cv.width = def;
    this.cv.height = Math.round((def * h) / l);
    this.tex = versTexture(this.cv);
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(l, h), courber(new THREE.MeshBasicMaterial({ map: this.tex })));
    this.mesh.frustumCulled = false;
    this.montrer(null, null);
  }

  montrer(titre: string | null, url: string | null, secret = false): void {
    const cle = `${secret ? 'S' : ''}|${titre ?? ''}|${url ?? ''}`;
    if (cle === this.cle) return;
    this.cle = cle;
    this.dessiner(titre, null, secret);
    if (!url || (secret && !titre)) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (this.cle === cle) this.dessiner(titre, img, secret);
    };
    img.src = url;
  }

  private dessiner(titre: string | null, img: HTMLImageElement | null, secret = false): void {
    const c = this.cv.getContext('2d')!;
    // Tout est dessiné pour 1024 px de large, puis mis à l'échelle
    const k0 = this.def / 1024;
    c.setTransform(k0, 0, 0, k0, 0, 0);
    const L = 1024;
    const H = this.cv.height / k0;
    c.fillStyle = titre || secret ? '#2a1a20' : '#fbf1da';
    c.fillRect(0, 0, L, H);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (!titre) {
      c.fillStyle = secret ? '#ffe9b8' : '#a5743f';
      c.font = `600 110px ${POLICE}`;
      c.fillText(`Salle ${this.numero}`, L / 2, H * 0.42);
      c.fillStyle = secret ? '#e4b65b' : '#a5743f';
      c.font = `600 58px ${POLICE}`;
      c.fillText(secret ? 'Programmation secrète' : 'Libre', L / 2, H * 0.64);
    } else {
      let x = L / 2;
      let large = L * 0.86;
      if (img) {
        const k = L / img.width;
        c.save();
        c.filter = 'blur(26px) brightness(.5) saturate(1.2)';
        c.drawImage(img, -30, H / 2 - (img.height * k) / 2, L + 60, img.height * k);
        c.restore();
        const ph = H * 0.84;
        const pl = (ph * img.width) / img.height;
        c.drawImage(img, L * 0.07, (H - ph) / 2, pl, ph);
        const g = L * 0.07 + pl;
        x = (g + L) / 2;
        large = L - g - 70;
      }
      c.fillStyle = '#fff3d6';
      const taille = 76;
      c.font = `600 ${taille}px ${POLICE}`;
      const lignes: string[] = [];
      for (const mot of titre.split(' ')) {
        const d = lignes[lignes.length - 1];
        if (d && c.measureText(`${d} ${mot}`).width < large) lignes[lignes.length - 1] = `${d} ${mot}`;
        else lignes.push(mot);
      }
      lignes.slice(0, 5).forEach((l, i, t) => c.fillText(l, x, H / 2 + (i - (t.length - 1) / 2) * taille * 1.12, large));
    }
    this.tex.needsUpdate = true;
  }
}
