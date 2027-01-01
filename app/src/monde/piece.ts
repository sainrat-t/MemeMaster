/** Pièces à trois murs : fonds, boiseries, points d'action. Repère : mur du fond en z = 0, entrée au sud. */
import * as THREE from 'three';
import { ampoules, type Chantier, type Site } from './batiments';
import { courber } from './courbure';
import { Lot, forme, materiauLot } from './lot';
import type { ActionId, PointAction } from './types';

export function toile(l: number, h: number, f: (c: CanvasRenderingContext2D) => void, rx: number, ry: number): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = l;
  cv.height = h;
  f(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

export function papierPeint(fond: string, raie: string, motif: string, rx: number, ry: number) {
  return toile(
    256,
    256,
    (c) => {
      c.fillStyle = fond;
      c.fillRect(0, 0, 256, 256);
      c.fillStyle = raie;
      for (let i = 0; i < 4; i++) c.fillRect(i * 64, 0, 32, 256);
      // Petites bobines en semis
      c.fillStyle = motif;
      for (const [x, y] of [[16, 60], [144, 60], [80, 188], [208, 188]]) {
        c.beginPath();
        c.arc(x, y, 13, 0, 7);
        c.fill();
        c.save();
        c.fillStyle = fond;
        for (let k = 0; k < 5; k++) {
          c.beginPath();
          c.arc(x + Math.cos(k * 1.257) * 7.4, y + Math.sin(k * 1.257) * 7.4, 3, 0, 7);
          c.fill();
        }
        c.restore();
      }
    },
    rx,
    ry,
  );
}

export function parquet(rx: number, ry: number, tons: string[]) {
  return toile(
    512,
    512,
    (c) => {
      for (let j = 0; j < 8; j++) {
        const dec = (j * 197) % 512;
        for (let i = -2; i < 3; i++) {
          c.fillStyle = tons[(i * 5 + j * 3 + 20) % tons.length];
          c.fillRect(i * 256 + dec, j * 64, 256, 64);
          c.fillStyle = 'rgba(70,38,18,.34)';
          c.fillRect(i * 256 + dec, j * 64, 3, 64);
        }
        c.fillStyle = 'rgba(70,38,18,.34)';
        c.fillRect(0, j * 64, 512, 3);
        c.fillStyle = 'rgba(255,240,210,.14)';
        c.fillRect(0, j * 64 + 3, 512, 3);
      }
    },
    rx,
    ry,
  );
}

/** Parquet en pointe de Hongrie (chevrons à 45°, raccordable sur 512×512). */
export function parquetHongrie(rx: number, ry: number, tons: string[]) {
  return toile(
    512,
    512,
    (c) => {
      const w = 128;
      const h = 64;
      const ordre = [0, 2, 1, 3, 2, 0, 3, 1];
      c.fillStyle = tons[0];
      c.fillRect(0, 0, 512, 512);
      for (let col = 0; col < 4; col++) {
        const x0 = col * w;
        const x1 = x0 + w;
        const pair = col % 2 === 0;
        c.save();
        c.beginPath();
        c.rect(x0, 0, w, 512);
        c.clip();
        for (let row = -2; row <= 8; row++) {
          const r = ((row % 8) + 8) % 8;
          const yL = pair ? row * h : row * h + w;
          const yR = pair ? row * h + w : row * h;
          c.beginPath();
          c.moveTo(x0, yL);
          c.lineTo(x1, yR);
          c.lineTo(x1, yR + h);
          c.lineTo(x0, yL + h);
          c.closePath();
          c.fillStyle = tons[(ordre[(r + col * 3) % 8] + col) % tons.length];
          c.fill();
          // Reflet du fil du bois, inversé d'une travée à l'autre
          c.fillStyle = pair ? 'rgba(45,22,8,.055)' : 'rgba(255,240,210,.06)';
          c.fill();
        }
        c.lineWidth = 2.5;
        c.strokeStyle = 'rgba(255,240,210,.13)';
        for (let row = -2; row <= 8; row++) {
          const yL = pair ? row * h : row * h + w;
          const yR = pair ? row * h + w : row * h;
          c.beginPath();
          c.moveTo(x0, yL + 3);
          c.lineTo(x1, yR + 3);
          c.stroke();
        }
        c.lineWidth = 3;
        c.strokeStyle = 'rgba(52,26,12,.38)';
        for (let row = -2; row <= 8; row++) {
          const yL = pair ? row * h : row * h + w;
          const yR = pair ? row * h + w : row * h;
          c.beginPath();
          c.moveTo(x0, yL);
          c.lineTo(x1, yR);
          c.stroke();
        }
        c.restore();
      }
      // Joints verticaux à la rencontre des pointes (x = 0 et x = 512 se raccordent)
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(52,26,12,.42)';
      for (let col = 0; col <= 4; col++) {
        const x = col * w;
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, 512);
        c.stroke();
      }
    },
    rx,
    ry,
  );
}

export function piece(l: number, p: number, h: number, o: { mur: THREE.Texture; cote: THREE.Texture; sol: THREE.Texture; fond: string }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(o.fond);
  const hemi = new THREE.HemisphereLight('#fff3e2', '#d9b494', 2.35);
  const soleil = new THREE.DirectionalLight('#ffe9c8', 1.7);
  soleil.castShadow = true;
  soleil.shadow.mapSize.set(2048, 2048);
  Object.assign(soleil.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  soleil.shadow.bias = -0.0005;
  soleil.shadow.normalBias = 0.03;
  soleil.shadow.radius = 5;
  scene.add(hemi, soleil, soleil.target);
  const mat = (t: THREE.Texture) => courber(new THREE.MeshLambertMaterial({ map: t }));
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(l, p), mat(o.sol));
  sol.rotation.x = -Math.PI / 2;
  sol.position.set(0, 0, p / 2);
  const mur = new THREE.Mesh(new THREE.PlaneGeometry(l, h), mat(o.mur));
  mur.position.set(0, h / 2, 0);
  scene.add(sol, mur);
  for (const c of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p, h), mat(o.cote));
    m.position.set((c * l) / 2, h / 2, p / 2);
    m.rotation.y = (-c * Math.PI) / 2;
    m.receiveShadow = true;
    scene.add(m);
  }
  sol.receiveShadow = mur.receiveShadow = true;
  return { scene, hemi, soleil, sol };
}

/** Boiseries : soubassement, moulures et corniche, sur les trois murs. */
export function boiseries(s: Site, l: number, p: number, h: number, corniche: number, ton: [string, string]) {
  s.dur.ajoute(forme.boite(l, 1.0, 0.12, 0.03, 1), ton, { y: 0.5, z: 0.05 });
  s.dur.ajoute(forme.boite(l, 0.12, 0.2, 0.04), ton[1], { y: 1.04, z: 0.08 });
  s.dur.ajoute(forme.boite(l, 0.2, 0.18, 0.05), ton[0], { y: 0.1, z: 0.09 });
  s.dur.ajoute(forme.boite(l, 0.34, 0.34, 0.1), ton, { y: corniche, z: 0.14 });
  const n = Math.round(l / 1.5);
  for (let i = 0; i < n; i++) s.fin.ajoute(forme.boite(l / n - 0.36, 0.56, 0.05, 0.05), ton[1], { x: -l / 2 + (l / n) * (i + 0.5), y: 0.58, z: 0.11 });
  for (const c of [-1, 1]) {
    s.dur.ajoute(forme.boite(0.12, 1.0, p, 0.03, 1), ton, { x: (c * l) / 2, y: 0.5, z: p / 2 });
    s.dur.ajoute(forme.boite(0.2, 0.12, p, 0.04), ton[1], { x: c * (l / 2 - 0.03), y: 1.04, z: p / 2 });
    s.dur.ajoute(forme.boite(0.34, 0.34, p, 0.1), ton, { x: c * (l / 2 - 0.05), y: corniche, z: p / 2 });
    s.dur.ajoute(forme.boite(0.36, h, 0.36, 0.09), ton, { x: c * (l / 2 - 0.08), y: h / 2, z: 0.1 });
  }
  // Tranche du plancher : la pièce se lit comme une maquette ouverte
  s.dur.ajoute(forme.boite(l + 0.3, 0.5, 0.3, 0.08), ton, { y: -0.26, z: p + 0.12 });
}

/** Guirlande d'ampoules tendue en festons sous le plafond. */
export function guirlande(s: Site, l: number, y: number, z: number) {
  const n = Math.round(l / 2.4);
  const pts: [number, number, number][] = [];
  for (let i = 0; i < n * 6; i++) {
    const u = (i % 6) / 6;
    const x = -l / 2 + ((i + 0.5) * l) / (n * 6);
    const yy = y - Math.sin((u + 0.083) * Math.PI) * 0.46;
    pts.push([x, yy, z]);
    s.fin.ajoute(forme.cylindre(0.03, 0.03, 0.1, 6), '#3f2a1e', { x, y: yy + 0.1, z });
  }
  ampoules(s, pts, 0.085);
}

export function applique(s: Site, x: number, y: number) {
  s.fin.ajoute(forme.cylindre(0.1, 0.1, 0.05, 14), '#d9a441', { x, y: y - 0.2, z: 0.1, rx: Math.PI / 2 });
  s.fin.ajoute(forme.boite(0.05, 0.05, 0.2, 0.02, 1), '#d9a441', { x, y: y - 0.16, z: 0.18 });
  s.ampoule.ajoute(forme.cylindre(0.12, 0.2, 0.26, 14), ['#ffe2a0', '#fff6da'], { x, y, z: 0.26 });
}

export function finir(scene: THREE.Object3D, ch: Chantier) {
  scene.add(
    ch.dur.mesh(materiauLot(), { contour: 0.018 }),
    ch.fin.mesh(materiauLot(), { ombre: false }),
    ch.vitre.mesh(courber(new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ffe2a6' })), { ombre: false, recoit: false }),
    ch.ampoule.mesh(courber(new THREE.MeshBasicMaterial({ vertexColors: true })), { ombre: false, recoit: false }),
    ch.libre,
  );
}

export const chantier = (): Chantier => ({ dur: new Lot(), fin: new Lot(), vitre: new Lot(), ampoule: new Lot(), libre: new THREE.Group(), tapis: [] });

export function point(id: ActionId, x: number, z: number, demi: number, haut: number, r = 1): PointAction {
  return {
    id, x, z, r,
    ancre: [x, 1.62, z],
    boite: new THREE.Box3(new THREE.Vector3(x - demi, 0, -0.5), new THREE.Vector3(x + demi, haut, 0.55)),
    regard: Math.PI,
  };
}

export function sortie(z: number): PointAction {
  return { id: 'sortie', x: 0, z, r: 0.95, ancre: [0, 1.62, z], boite: new THREE.Box3(new THREE.Vector3(-0.9, -0.1, z - 0.5), new THREE.Vector3(0.9, 0.06, z + 0.9)) };
}

/** Paillasson de sortie, avec sa flèche vers le bas. */
export function paillasson(s: Site, z: number) {
  s.tapis({ x: 0, z, l: 1.7, p: 0.95 });
  s.dur.ajoute(forme.boite(1.7, 0.06, 0.95, 0.03, 1), '#4b6b4c', { y: 0.03, z });
  s.fin.ajoute(forme.boite(1.46, 0.02, 0.72, 0.01, 1), '#6f9469', { y: 0.065, z });
  const fleche = new THREE.CircleGeometry(0.2, 3, -Math.PI / 2);
  s.fin.ajoute(fleche, '#fff6e2', { y: 0.08, z: z + 0.04, rx: -Math.PI / 2 });
}

export function eclairer(soleil: THREE.DirectionalLight, j: THREE.Vector3) {
  soleil.target.position.set(j.x, 0, 3.5);
  soleil.position.set(j.x - 3.5, 11, 12);
}
