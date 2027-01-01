/** Petites bulles d'humeur qui sautent au-dessus d'une tête. Dessinées ici, sans mot. */
import * as THREE from 'three';
import { TAILLE } from './villageois';
import { uniformsCourbure } from './courbure';

export type Humeur = 'note' | 'coeur' | 'film' | 'popcorn' | 'rire' | 'fleur' | 'goutte' | 'dodo' | 'lettre' | 'grogne' | 'poisson';

const ENCRE = '#4c3c33';

function dessiner(h: Humeur): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  c.lineWidth = 6;
  c.lineCap = c.lineJoin = 'round';
  // Bulle crème, pointe vers le bas
  c.beginPath();
  c.arc(64, 56, 46, 0.62 * Math.PI, 2.38 * Math.PI);
  c.lineTo(64, 120);
  c.closePath();
  c.fillStyle = '#fffaf0';
  c.strokeStyle = ENCRE;
  c.fill();
  c.stroke();
  const rond = (x: number, y: number, r: number, f: string) => {
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = f;
    c.fill();
  };
  c.strokeStyle = ENCRE;
  c.lineWidth = 6;
  if (h === 'note') {
    rond(50, 72, 10, '#33908c');
    rond(80, 66, 10, '#33908c');
    c.strokeStyle = '#33908c';
    c.beginPath();
    c.moveTo(58, 71);
    c.lineTo(58, 38);
    c.lineTo(88, 32);
    c.lineTo(88, 65);
    c.stroke();
  } else if (h === 'coeur') {
    c.fillStyle = '#f0605c';
    c.beginPath();
    c.moveTo(64, 82);
    c.bezierCurveTo(24, 56, 40, 24, 64, 44);
    c.bezierCurveTo(88, 24, 104, 56, 64, 82);
    c.fill();
  } else if (h === 'film') {
    c.fillStyle = '#5b4a7d';
    c.fillRect(36, 38, 56, 38);
    c.fillStyle = '#fffaf0';
    for (let i = 0; i < 5; i++) for (const y of [41, 68]) c.fillRect(40 + i * 11, y, 6, 5);
    c.beginPath();
    c.moveTo(58, 50);
    c.lineTo(72, 57);
    c.lineTo(58, 64);
    c.fill();
  } else if (h === 'popcorn') {
    for (const [x, y] of [[50, 42], [62, 36], [76, 42], [56, 48], [70, 48]]) rond(x, y, 10, '#ffe08a');
    c.fillStyle = '#e0544e';
    c.beginPath();
    c.moveTo(42, 50);
    c.lineTo(86, 50);
    c.lineTo(80, 84);
    c.lineTo(48, 84);
    c.fill();
    c.fillStyle = '#fffaf0';
    c.fillRect(55, 50, 6, 34);
    c.fillRect(68, 50, 6, 34);
  } else if (h === 'rire') {
    c.beginPath();
    c.arc(48, 54, 9, Math.PI, 0);
    c.moveTo(89, 54);
    c.arc(80, 54, 9, 0, Math.PI, true);
    c.stroke();
    c.fillStyle = '#f0605c';
    c.beginPath();
    c.arc(64, 62, 16, 0, Math.PI);
    c.closePath();
    c.fill();
    c.stroke();
  } else if (h === 'dodo') {
    c.strokeStyle = '#5b4a7d';
    for (const [x, y, t] of [[34, 60, 20], [62, 40, 26]]) {
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + t, y);
      c.lineTo(x, y + t);
      c.lineTo(x + t, y + t);
      c.stroke();
    }
  } else if (h === 'lettre') {
    c.fillStyle = '#fff';
    c.strokeStyle = '#2f4778';
    c.fillRect(38, 40, 52, 36);
    c.strokeRect(38, 40, 52, 36);
    c.beginPath();
    c.moveTo(38, 42);
    c.lineTo(64, 62);
    c.lineTo(90, 42);
    c.stroke();
    rond(64, 64, 6, '#e0544e');
  } else if (h === 'grogne') {
    // Gribouillis de mauvaise humeur
    c.strokeStyle = '#4b566b';
    c.lineWidth = 5;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 6.4;
      const r = 2 + (i / 60) * 25;
      c.lineTo(64 + Math.cos(a) * r * 1.25 + Math.sin(i * 1.9) * 2.5, 57 + Math.sin(a) * r * 0.85);
    }
    c.stroke();
  } else if (h === 'poisson') {
    c.fillStyle = '#58b7d8';
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(80, 57);
    c.lineTo(98, 42);
    c.lineTo(98, 72);
    c.closePath();
    c.fill();
    c.stroke();
    c.beginPath();
    c.ellipse(58, 57, 29, 19, 0, 0, 7);
    c.fill();
    c.stroke();
    rond(44, 52, 4.5, ENCRE);
  } else if (h === 'fleur') {
    for (let i = 0; i < 5; i++) rond(64 + Math.cos(i * 1.257 - 1.57) * 17, 58 + Math.sin(i * 1.257 - 1.57) * 17, 12, '#ff9fc0');
    rond(64, 58, 10, '#ffd257');
  } else {
    c.fillStyle = '#58b7d8';
    c.beginPath();
    c.moveTo(64, 32);
    c.bezierCurveTo(92, 64, 82, 84, 64, 84);
    c.bezierCurveTo(46, 84, 36, 64, 64, 32);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function creerHumeurs() {
  const groupe = new THREE.Group();
  const textures = new Map<Humeur, THREE.CanvasTexture>();
  const bulles = Array.from({ length: 6 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false, fog: false }));
    s.center.set(0.5, 0);
    s.renderOrder = 6;
    s.visible = false;
    groupe.add(s);
    return { s, t: 9, sur: null as THREE.Object3D | null };
  });
  const DUREE = 1.9;
  return {
    groupe,
    montrer(h: Humeur, sur: THREE.Object3D): void {
      const b = bulles.find((x) => x.sur === sur && x.t < DUREE) ?? bulles.find((x) => x.t >= DUREE);
      if (!b) return;
      let t = textures.get(h);
      if (!t) textures.set(h, (t = dessiner(h)));
      b.s.material.map = t;
      b.s.material.needsUpdate = true;
      b.sur = sur;
      b.t = 0;
    },
    cacher(sur: THREE.Object3D): void {
      for (const b of bulles) if (b.sur === sur) b.t = DUREE;
    },
    maj(dt: number, courbure: number): void {
      for (const b of bulles) {
        b.t += dt;
        b.s.visible = b.t < DUREE && Boolean(b.sur?.visible);
        if (!b.s.visible || !b.sur) continue;
        const p = b.sur.position;
        const dz = p.z - uniformsCourbure.uCentreZ.value;
        // Un sprite n'a pas le shader courbé : on courbe sa position ici
        const arrive = Math.min(1, b.t / 0.22);
        const ressort = arrive < 1 ? 1 - Math.cos(arrive * 4.2) * (1 - arrive) : 1;
        const fin = Math.min(1, (DUREE - b.t) / 0.18);
        b.s.position.set(p.x, p.y + 1.3 * TAILLE + Math.sin(b.t * 5) * 0.025 - courbure * dz * dz, p.z);
        b.s.scale.setScalar(0.56 * ressort * fin);
      }
    },
    detruire(): void {
      for (const b of bulles) b.s.material.dispose();
      for (const t of textures.values()) t.dispose();
      groupe.removeFromParent();
    },
  };
}
