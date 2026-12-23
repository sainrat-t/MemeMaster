/**
 * Les affiches du chevalet, devant le Ciné-Club : des clins d'œil à des films cultes, une par semaine.
 * Ni titre, ni nom, ni visage d'acteur : on reconnaît, ou on demande aux autres.
 * Pour en ajouter une, il suffit de l'écrire à la fin de la liste.
 */
import * as THREE from 'three';
import { numeroSemaine } from '../domain/semaine';
import { courber } from './courbure';
import { hasard, matrice, type Pose } from './lot';

type Pt = [x: number, y: number];

/** Un pinceau sur une feuille de 256 × 384. Le bas (y > 336) est réservé au générique. */
class Pinceau {
  constructor(readonly c: CanvasRenderingContext2D) {}

  ciel(...tons: string[]) {
    const g = this.c.createLinearGradient(0, 0, 0, 384);
    tons.forEach((t, i) => g.addColorStop(i / Math.max(1, tons.length - 1), t));
    this.c.fillStyle = g;
    this.c.fillRect(0, 0, 256, 384);
  }
  rect(ton: string, x: number, y: number, l: number, h: number, r = 0) {
    this.c.fillStyle = ton;
    this.c.beginPath();
    this.c.roundRect(x, y, l, h, r);
    this.c.fill();
  }
  rond(ton: string, x: number, y: number, r: number, ry = r, angle = 0) {
    this.c.fillStyle = ton;
    this.c.beginPath();
    this.c.ellipse(x, y, r, ry, angle, 0, 7);
    this.c.fill();
  }
  forme(ton: string, pts: Pt[]) {
    this.c.fillStyle = ton;
    this.c.beginPath();
    pts.forEach(([x, y]) => this.c.lineTo(x, y));
    this.c.fill();
  }
  /** Contour souple : une courbe qui passe entre les points. */
  souple(ton: string, pts: Pt[]) {
    const n = pts.length;
    const mi = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    this.c.fillStyle = ton;
    this.c.beginPath();
    this.c.moveTo(...mi(pts[n - 1], pts[0]));
    pts.forEach((p, i) => this.c.quadraticCurveTo(...p, ...mi(p, pts[(i + 1) % n])));
    this.c.fill();
  }
  trait(ton: string, ep: number, pts: Pt[]) {
    this.c.strokeStyle = ton;
    this.c.lineWidth = ep;
    this.c.lineCap = this.c.lineJoin = 'round';
    this.c.beginPath();
    pts.forEach(([x, y]) => this.c.lineTo(x, y));
    this.c.stroke();
  }
  cercle(ton: string, ep: number, x: number, y: number, r: number, a = 0, b = 7) {
    this.c.strokeStyle = ton;
    this.c.lineWidth = ep;
    this.c.lineCap = 'round';
    this.c.beginPath();
    this.c.arc(x, y, r, a, b);
    this.c.stroke();
  }
  etoiles(n: number, bas: number, graine: number) {
    const al = hasard(graine);
    for (let i = 0; i < n; i++) this.rond('#fff3cf', al() * 256, al() * bas, 0.8 + al() * 1.5);
  }
  /** Même dessin, retourné autour d'un axe vertical. */
  miroir(x: number, f: () => void) {
    f();
    this.c.save();
    this.c.translate(2 * x, 0);
    this.c.scale(-1, 1);
    f();
    this.c.restore();
  }
}

const NUIT = '#1d2440';

export const AFFICHES_CULTES: ((p: Pinceau) => void)[] = [
  // Un chat à vélo passe devant la lune, une souris dans le panier
  (p) => {
    p.ciel('#131b3c', '#2c4478', '#4f73a6');
    p.etoiles(46, 300, 3);
    p.rond('rgba(255,240,190,.16)', 128, 150, 112);
    p.rond('#fdeeb8', 128, 150, 92);
    for (const [x, y, r] of [[82, 118, 15], [170, 200, 18], [96, 200, 10], [186, 128, 9], [124, 92, 8]]) p.rond('#eed795', x, y, r);
    // Roues, cadre, guidon
    for (const x of [96, 158]) {
      p.cercle(NUIT, 4, x, 184, 19);
      p.trait(NUIT, 1.4, [[x - 18, 184], [x + 18, 184]]);
      p.trait(NUIT, 1.4, [[x, 166], [x, 202]]);
    }
    p.trait(NUIT, 4.5, [[96, 184], [112, 156], [146, 156], [126, 184], [96, 184]]);
    p.trait(NUIT, 4.5, [[158, 184], [146, 146], [156, 142]]);
    p.trait(NUIT, 4.5, [[126, 184], [110, 150]]);
    // Le chat, queue et écharpe au vent
    p.trait('#d9803a', 8, [[104, 148], [88, 150], [76, 142], [73, 130], [79, 122]]);
    p.trait('#fff3dc', 8, [[77, 125], [79, 122]]);
    p.souple(NUIT, [[100, 150], [104, 118], [122, 110], [132, 126], [122, 152]]);
    p.trait(NUIT, 7, [[122, 124], [138, 134], [152, 140]]);
    p.trait(NUIT, 8, [[112, 150], [130, 164], [124, 184]]);
    p.rond('#d9803a', 152, 139, 5);
    p.trait('#e0544e', 6, [[126, 117], [108, 114], [92, 119], [80, 112]]);
    p.forme('#d9803a', [[109, 98], [108, 76], [124, 88]]);
    p.forme('#d9803a', [[122, 88], [135, 74], [139, 96]]);
    p.forme('#f3b0a0', [[112, 92], [111, 82], [119, 88]]);
    p.forme('#f3b0a0', [[127, 87], [133, 80], [135, 91]]);
    p.rond('#d9803a', 124, 101, 17, 15);
    p.rond('#fff3dc', 135, 107, 8.5, 6.5);
    for (const x of [116, 122, 128]) p.trait('#a8562a', 2.2, [[x, 87], [x + 0.6, 93]]);
    p.rond(NUIT, 131, 98, 2.6, 3);
    p.rond('#ffffff', 131.8, 97, 0.9);
    p.rond('#e0607a', 141, 104, 2.4, 1.9);
    for (const d of [-3, 2]) p.trait(NUIT, 0.9, [[133, 108], [119, 109 + d]]);
    // Panier, couverture et souris, museau au vent
    p.rect(NUIT, 156, 142, 28, 20, 4);
    p.souple('#fff6e2', [[154, 146], [158, 128], [170, 122], [184, 130], [186, 147]]);
    for (const [x, y, k] of [[161, 101, 9.5], [177, 98, 9]]) {
      p.rond('#8f8a9c', x, y, k);
      p.rond('#f0a8b4', x + 0.8, y + 0.8, k * 0.6);
    }
    p.souple('#a8a3b4', [[158, 116], [162, 103], [176, 102], [190, 112], [196, 119], [184, 126], [164, 127]]);
    p.rond('#e0607a', 194, 118, 2.8);
    p.rond(NUIT, 179, 112, 2.4);
    p.rond('#ffffff', 179.8, 111.2, 0.8);
    for (const d of [-4, 1, 6]) p.trait('#5a5468', 0.9, [[187, 119], [199, 121 + d]]);
    // Forêt
    p.rect('#14203a', 0, 308, 256, 76);
    for (let i = 0; i < 12; i++) {
      const x = i * 24 - 4;
      const h = 48 + ((i * 37) % 34);
      p.forme('#14203a', [[x - 20, 384], [x, 344 - h], [x + 20, 384]]);
      p.forme('#14203a', [[x - 15, 344 - h * 0.4], [x, 330 - h], [x + 15, 344 - h * 0.4]]);
    }
  },
  // La foudre tombe sur l'horloge, deux traces de feu sur la route
  (p) => {
    p.ciel('#241a4a', '#5a3278', '#e0704e');
    p.etoiles(20, 90, 8);
    for (const [x, y, r] of [[24, 52, 34], [66, 38, 40], [196, 34, 44], [238, 58, 32], [128, 22, 42]]) p.rond('#3a2a5e', x, y, r, r * 0.6);
    // Fronton et tour
    p.rect('#e8cfa6', 34, 208, 188, 74);
    p.forme('#d2b184', [[26, 210], [128, 164], [230, 210]]);
    p.rect('#c69f70', 26, 206, 204, 8);
    p.rect('#e8cfa6', 86, 96, 84, 116);
    p.forme('#a8644a', [[76, 98], [128, 56], [180, 98]]);
    p.rect('#c69f70', 78, 94, 100, 8);
    for (let i = 0; i < 6; i++) p.rect('#fff0d2', 44 + i * 31.5, 220, 12, 62, 2);
    p.rect('#6a4038', 116, 236, 24, 46, 12);
    // Cadran, arrêté à dix heures quatre
    p.rond('#8a5a3c', 128, 142, 34);
    p.rond('#fff6e2', 128, 142, 29);
    for (let i = 0; i < 12; i++) p.rond('#8a5a3c', 128 + Math.cos(i * 0.5236) * 23, 142 + Math.sin(i * 0.5236) * 23, i % 3 ? 1.4 : 2.6);
    p.trait(NUIT, 4, [[128, 142], [115, 133]]);
    p.trait(NUIT, 3, [[128, 142], [137, 121]]);
    p.rond('#e0544e', 128, 142, 3.4);
    // Éclair
    const eclair: Pt[] = [[186, 0], [160, 30], [176, 32], [150, 62], [160, 64], [128, 92], [142, 60], [132, 58], [152, 32], [140, 30], [164, 0]];
    p.c.shadowColor = '#9fd8ff';
    p.c.shadowBlur = 18;
    p.forme('#f4fbff', eclair);
    p.c.shadowBlur = 0;
    // Route, et les deux traces qui flambent
    p.rect('#3a2c40', 0, 282, 256, 102);
    p.forme('#4c3b52', [[100, 282], [156, 282], [236, 384], [20, 384]]);
    p.miroir(128, () => {
      p.forme('#e0544e', [[115, 286], [121, 286], [92, 340], [66, 340]]);
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        const x = 118 - u * 38;
        const y = 290 + u * 48;
        const k = 5 + u * 11;
        p.souple('#f28a3c', [[x - k, y], [x - k * 0.4, y - k * 2.2], [x + k * 0.2, y - k], [x + k * 0.5, y - k * 1.7], [x + k, y]]);
        p.souple('#ffe08a', [[x - k * 0.5, y], [x, y - k * 1.1], [x + k * 0.5, y]]);
      }
    });
  },
  // Un ours géant en haut de la tour, un biplan qui tourne autour
  (p) => {
    p.ciel('#e8894a', '#f5b866', '#fbe0a0');
    for (let i = 0; i < 14; i++) {
      const a = Math.PI + (i * Math.PI) / 14;
      p.forme('rgba(255,240,190,.22)', [[128, 168], [128 + Math.cos(a) * 330, 168 + Math.sin(a) * 330], [128 + Math.cos(a + 0.11) * 330, 168 + Math.sin(a + 0.11) * 330]]);
    }
    // Ville
    const al = hasard(5);
    for (let i = 0; i < 9; i++) p.rect('#c56a48', i * 30 - 6, 262 - al() * 60, 28, 190);
    for (let i = 0; i < 8; i++) p.rect('#8f4440', i * 34 - 8, 306 - al() * 34, 31, 140);
    // Tour à redents
    p.rect('#4a2c3c', 84, 262, 88, 130);
    p.rect('#5b3848', 95, 214, 66, 60);
    p.rect('#4a2c3c', 104, 176, 48, 48);
    p.rect('#5b3848', 114, 154, 28, 30);
    p.trait('#4a2c3c', 5, [[128, 156], [128, 66]]);
    for (let r = 0; r < 7; r++) for (let i = 0; i < 5; i++) if ((r * 3 + i * 2) % 5) p.rect('#ffd978', 94 + i * 15, 278 + r * 15, 7, 9, 1);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) p.rect('#ffd978', 102 + i * 14.5, 222 + r * 14, 6, 8, 1);
    // L'ours, une patte levée, l'autre accrochée au mât
    const S = '#6e4029';
    const M = '#e3b98a';
    p.trait(S, 23, [[110, 122], [84, 100], [77, 62]]);
    p.rond(S, 76, 55, 15);
    p.rond(M, 75, 57, 6.5, 5.5);
    for (const [x, y] of [[66, 50], [75, 46], [84, 49]]) {
      p.rond(M, x, y, 2.8);
      p.trait('#fff6e2', 2.2, [[x, y - 4], [x - 1, y - 11]]);
    }
    p.trait(S, 22, [[142, 122], [158, 104], [140, 90]]);
    p.souple(S, [[90, 118], [102, 96], [150, 96], [162, 118], [154, 166], [98, 166]]);
    p.trait(S, 24, [[106, 156], [94, 178], [108, 188]]);
    p.trait(S, 24, [[146, 156], [160, 178], [148, 188]]);
    for (const x of [106, 150]) p.rond(M, x, 189, 6.5, 5);
    p.rond('#a8714a', 126, 136, 20, 22);
    // Tête ronde, petites oreilles, museau clair
    for (const x of [101, 147]) {
      p.rond(S, x, 63, 11);
      p.rond('#a8714a', x, 64, 6);
    }
    p.rond(S, 124, 82, 29, 26);
    p.rond(M, 124, 92, 15, 11.5);
    p.rond('#2b1a22', 124, 86, 6.5, 4.6);
    p.trait('#2b1a22', 2.4, [[124, 90], [124, 95]]);
    p.trait('#2b1a22', 2.4, [[116, 99], [124, 95], [132, 99]]);
    for (const [x, d] of [[111, 1], [137, -1]]) {
      p.rond('#2b1a22', x, 77, 3.4);
      p.rond('#ffffff', x + 1, 76, 1.1);
      p.trait('#4a2a1c', 3, [[x - 6 * d, 67], [x + 4 * d, 70]]);
    }
    // Biplan
    p.c.save();
    p.c.translate(208, 74);
    p.c.rotate(0.2);
    p.rect('#d2433f', -26, -4, 48, 11, 6);
    p.forme('#d2433f', [[14, -3], [28, -16], [28, 5]]);
    p.rect('#fff6e2', -22, -18, 34, 5, 2);
    p.rect('#fff6e2', -22, 11, 34, 5, 2);
    for (const x of [-16, 6]) p.trait('#4a2c3c', 1.8, [[x, -14], [x, 12]]);
    p.rond('#4a2c3c', -2, -7, 5);
    p.rond('rgba(255,250,230,.75)', -28, 1, 3, 17);
    p.c.restore();
  },
  // Le grand paquebot, de face, et la montagne de glace
  (p) => {
    p.ciel('#101a38', '#24406e', '#4f7fa4');
    p.etoiles(60, 200, 12);
    // Iceberg, au-dessus et au-dessous de l'eau
    p.forme('#cfe9f2', [[166, 262], [182, 196], [202, 166], [220, 184], [236, 148], [262, 172], [262, 262]]);
    p.forme('#9cc8dc', [[202, 166], [208, 216], [196, 262], [166, 262], [182, 196]]);
    p.forme('#b6dae8', [[236, 148], [230, 214], [240, 262], [262, 262], [262, 172]]);
    // Cheminées et passerelle
    for (const x of [92, 116]) {
      p.forme('#e9a24a', [[x - 9, 126], [x - 6, 70], [x + 10, 70], [x + 9, 126]]);
      p.forme(NUIT, [[x - 7, 84], [x - 6, 70], [x + 10, 70], [x + 10, 84]]);
      p.rond('rgba(220,230,245,.26)', x + 20, 54, 20, 11);
      p.rond('rgba(220,230,245,.18)', x + 46, 40, 26, 13);
    }
    p.rect('#fff3dc', 56, 122, 96, 34, 4);
    p.rect('#f3e0bc', 48, 146, 112, 18, 3);
    for (let i = 0; i < 7; i++) p.rect('#ffd36a', 62 + i * 12.6, 130, 7, 8, 1);
    p.trait('#fff3dc', 2, [[104, 122], [104, 46]]);
    // Étrave
    p.souple('#1a2138', [[34, 158], [104, 152], [176, 158], [164, 226], [124, 296], [104, 306], [84, 296], [46, 226]]);
    p.souple('#2a3454', [[104, 154], [178, 156], [162, 226], [122, 296], [104, 304]]);
    p.forme('#fff3dc', [[36, 160], [104, 168], [172, 160], [172, 166], [104, 175], [36, 166]]);
    p.trait('#e9a24a', 3, [[104, 172], [104, 262]]);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) p.miroir(104, () => p.rond('#ffd36a', 92 - i * 11 + r * 2, 190 + r * 15 - i * 1.4, 2.6));
    // Mer, écume
    p.rect('#173458', 0, 262, 256, 122);
    p.souple('#1a2138', [[62, 256], [146, 256], [124, 300], [104, 310], [84, 300]]);
    p.miroir(104, () => p.souple('#dff1f6', [[100, 312], [72, 292], [34, 288], [8, 300], [48, 300], [82, 318]]));
    p.forme('rgba(150,205,225,.4)', [[166, 264], [262, 264], [262, 322], [226, 350], [196, 312]]);
    for (let i = 0; i < 16; i++) p.rect('rgba(190,220,235,.32)', (i * 71) % 236, 274 + ((i * 29) % 64), 14 + (i % 3) * 9, 2.4, 1);
  },
  // Les souliers rouges, sur la route de briques jaunes
  (p) => {
    p.ciel('#7fc8e8', '#bfe6ee', '#e8f6e0');
    // Arc-en-ciel
    ['#e0544e', '#f28a3c', '#ffd257', '#79c06a', '#5a9ad8', '#9a78c8'].forEach((t, i) => p.cercle(t, 7.5, 128, 176, 122 - i * 7, Math.PI, 0));
    // La cité d'émeraude
    for (const [x, l, h] of [[84, 15, 56], [100, 17, 80], [118, 21, 108], [140, 17, 84], [157, 14, 52]]) {
      p.rect('#3aa574', x, 176 - h, l, h + 10, l / 2);
      p.rect('#7ad6a4', x + 3, 184 - h, l * 0.24, h - 12, 2);
      p.trait('#3aa574', 2.4, [[x + l / 2, 178 - h], [x + l / 2, 162 - h]]);
    }
    // Collines et coquelicots
    p.souple('#8fcf6a', [[-40, 400], [-30, 190], [60, 164], [128, 186], [200, 160], [290, 190], [290, 400]]);
    p.souple('#74bb58', [[-60, 420], [-40, 232], [70, 214], [190, 218], [300, 226], [300, 420]]);
    // Route qui serpente, briques comprises
    p.c.save();
    p.c.beginPath();
    p.c.moveTo(124, 180);
    p.c.bezierCurveTo(152, 204, 92, 214, 112, 244);
    p.c.bezierCurveTo(116, 262, 40, 290, 6, 384);
    p.c.lineTo(250, 384);
    p.c.bezierCurveTo(226, 296, 176, 262, 160, 244);
    p.c.bezierCurveTo(134, 218, 176, 204, 132, 180);
    p.c.clip();
    p.rect('#f6c84a', 0, 170, 256, 214);
    for (let r = 0, y = 186; r < 13; r++) {
      const h = 4 + r * 2.1;
      p.rect('#d69a30', 0, y, 256, 1.4 + r * 0.1);
      for (let i = -9; i < 10; i++) p.trait('#d69a30', 1.4, [[128 + (i + (r % 2) / 2) * (6 + r * 4.4), y], [128 + (i + (r % 2) / 2) * (6 + r * 4.6), y + h]]);
      y += h;
    }
    p.c.restore();
    for (const [x, y, r] of [[22, 254, 7], [44, 276, 8], [18, 304, 10], [232, 250, 7], [212, 270, 8], [240, 294, 10], [58, 240, 5], [200, 240, 5]]) {
      p.trait('#3f8a3e', 2, [[x, y], [x, y + r * 2]]);
      p.rond('#e0544e', x, y, r, r * 0.8);
      p.rond('#4a2030', x, y, r * 0.32);
    }
    // Les souliers, vus de trois quarts : nœud, talon, paillettes
    for (const [x, s] of [[94, 1], [162, -1]]) {
      p.c.save();
      p.c.translate(x, 292);
      p.c.scale(s, 1);
      p.rond('rgba(90,50,20,.28)', 0, 36, 40, 7);
      p.trait('#fff6e2', 21, [[13, -28], [11, -4]]);
      for (const y of [-26, -14]) p.trait('#5a9ad8', 5, [[4, y], [21, y + 1]]);
      p.rect('#a3202c', 17, 12, 10, 24, 3);
      p.souple('#d3202f', [[28, 2], [28, 24], [-4, 34], [-40, 36], [-42, 20], [-18, 8], [0, -4], [14, 8]]);
      p.souple('#ef4a52', [[-8, 12], [-34, 24], [-30, 28], [-6, 22]]);
      const al = hasard(4);
      for (let i = 0; i < 16; i++) p.rond('#ffd0d0', -32 + al() * 54, 16 + al() * 13, 0.7 + al());
      p.souple('#ef4a52', [[-14, 6], [-26, -4], [-26, 12]]);
      p.souple('#ef4a52', [[-14, 6], [-2, -5], [-3, 12]]);
      p.rond('#ffe08a', -14, 6, 3.4);
      p.c.restore();
    }
    for (const [x, y, k] of [[60, 262, 9], [200, 288, 11], [128, 262, 7]]) p.forme('#fffdf0', [[x, y - k], [x + k * 0.22, y - k * 0.22], [x + k, y], [x + k * 0.22, y + k * 0.22], [x, y + k], [x - k * 0.22, y + k * 0.22], [x - k, y], [x - k * 0.22, y - k * 0.22]]);
  },
  // Deux soleils se couchent sur le désert ; un chien regarde au loin
  (p) => {
    p.ciel('#3b4a86', '#c9708a', '#f7a860', '#ffdf96');
    p.etoiles(18, 90, 21);
    p.rond('rgba(255,236,170,.3)', 98, 160, 60);
    p.rond('#fff0b8', 98, 160, 42);
    p.rond('rgba(255,150,100,.3)', 176, 196, 40);
    p.rond('#f5744e', 176, 196, 27);
    // Mesas et dunes
    p.forme('#b8607a', [[0, 238], [12, 206], [52, 206], [62, 238]]);
    p.forme('#b8607a', [[198, 238], [208, 216], [240, 216], [256, 236], [256, 240]]);
    p.souple('#e09a58', [[-40, 400], [-40, 236], [60, 226], [150, 246], [240, 226], [300, 240], [300, 400]]);
    // Dôme d'habitation
    p.cercle('#f3d6a0', 1, 206, 254, 1);
    p.c.fillStyle = '#f7ddac';
    p.c.beginPath();
    p.c.arc(206, 262, 25, Math.PI, 0);
    p.c.fill();
    p.rect('#6a4048', 199, 244, 13, 18, 6);
    p.trait('#8a5a58', 2.4, [[176, 262], [176, 232]]);
    p.rect('#8a5a58', 171, 238, 10, 3);
    p.souple('#c97a48', [[-60, 420], [-50, 286], [70, 258], [160, 280], [290, 262], [300, 420]]);
    p.souple('#a95c40', [[-60, 430], [-40, 336], [90, 296], [200, 322], [300, 300], [300, 430]]);
    // La silhouette, tunique claire, et son petit robot à une roue
    p.c.save();
    p.c.translate(96, 296);
    p.trait('#5a3a44', 8, [[-5, -30], [-6, 0]]);
    p.trait('#5a3a44', 8, [[6, -30], [8, 0]]);
    p.souple('#fff3dc', [[-13, -26], [-11, -66], [0, -72], [12, -66], [14, -26]]);
    p.trait('#8a5a3c', 4, [[-11, -44], [12, -44]]);
    p.trait('#fff3dc', 7, [[10, -62], [17, -46], [10, -38]]);
    // Tête de trois quarts dos : museau vers les soleils, oreille tombante, queue
    p.trait('#c98a4c', 6, [[-10, -34], [-22, -42], [-25, -54]]);
    p.souple('#e0a860', [[-13, -84], [-6, -97], [8, -96], [15, -86], [27, -83], [28, -76], [14, -71], [-8, -70]]);
    p.rond('#3b2a30', 27, -82, 3.6, 3);
    p.rond('#3b2a30', 12, -86, 1.8);
    p.souple('#9a5f34', [[-10, -96], [1, -93], [2, -78], [-5, -65], [-14, -70], [-15, -86]]);
    p.c.restore();
    p.rond('rgba(60,30,40,.3)', 142, 302, 22, 5);
    p.rond('#5a3a44', 142, 293, 11, 9);
    p.rect('#3f9a94', 126, 260, 32, 28, 8);
    p.rect('#7fd0c4', 132, 266, 20, 12, 6);
    p.rond(NUIT, 138, 272, 2.6);
    p.rond(NUIT, 147, 272, 2.6);
    p.trait('#5a3a44', 2.4, [[142, 260], [148, 246]]);
    p.rond('#ffe08a', 148, 245, 3.6);
  },
  // Le parc au crocodile géant : le portail, les fougères et ce qui dépasse
  (p) => {
    p.ciel('#e0a03c', '#c9562f', '#5a1f24');
    p.rond('#ffd257', 128, 142, 90);
    p.rond('#ffe59a', 128, 142, 74);
    // Crocodile dressé, de profil, gueule ouverte
    const D = '#2c5a40';
    const O = '#1d3f30';
    for (let i = 0; i < 7; i++) p.forme(O, [[92 - i * 1.6, 104 + i * 19], [72 - i * 1.4, 107 + i * 19], [90 - i * 1.6, 122 + i * 19]]);
    p.souple(D, [[74, 242], [72, 196], [80, 140], [84, 100], [104, 82], [134, 96], [146, 140], [156, 190], [154, 242]]);
    p.souple('#d9c878', [[122, 240], [118, 186], [120, 144], [136, 132], [148, 160], [156, 196], [154, 240]]);
    for (let i = 0; i < 5; i++) p.trait('#b09c50', 2.4, [[121, 152 + i * 17], [146 + i * 2, 150 + i * 17]]);
    // Mâchoire du bas, gueule, puis le long museau et sa narine
    p.souple('#a8323a', [[118, 104], [160, 98], [204, 96], [200, 124], [150, 130], [118, 124]]);
    p.souple(D, [[108, 116], [140, 124], [184, 134], [212, 142], [214, 150], [196, 153], [146, 148], [110, 138]]);
    p.souple(D, [[88, 100], [98, 74], [116, 62], [132, 70], [150, 82], [186, 84], [204, 76], [220, 80], [224, 94], [214, 102], [160, 106], [112, 112]]);
    p.rond(O, 211, 82, 3.2, 2.2);
    for (let i = 0; i < 8; i++) p.forme('#fff6e2', [[142 + i * 10, 104 - i * 0.5], [149 + i * 10, 104 - i * 0.5], [145.5 + i * 10, 114 + (i % 2) * 3 - i * 0.5]]);
    for (let i = 0; i < 6; i++) p.forme('#fff6e2', [[144 + i * 11, 127 + i * 2.6], [151 + i * 11, 128.6 + i * 2.6], [147.5 + i * 11, 118 + i * 2.6 - (i % 2) * 2]]);
    // Œil en bosse, écailles, patte griffue
    p.rond(D, 117, 68, 14, 13);
    p.rond('#ffd257', 120, 67, 8);
    p.rond('#1a1418', 121.5, 67, 2.2, 6.6);
    p.trait(O, 4, [[108, 58], [120, 56], [130, 62]]);
    for (const [x, y] of [[100, 104], [92, 126], [104, 140], [90, 158], [106, 170], [92, 188], [106, 204], [146, 92], [166, 94], [186, 93]]) p.rond(O, x, y, 3.2, 2.2);
    p.trait(O, 13, [[126, 174], [156, 184], [172, 174]]);
    for (const d of [-6, 0, 6]) p.forme('#fff6e2', [[172, 170 + d], [173, 175 + d], [184, 169 + d * 1.3]]);
    // Portail en rondins et torches
    p.miroir(128, () => {
      p.rect('#4a2a24', 26, 190, 30, 160, 5);
      p.rect('#653a2c', 31, 190, 8, 160, 4);
      for (const y of [214, 262, 310]) p.rect('#2b1a22', 24, y, 34, 5, 2);
      p.rect('#2b1a22', 35, 172, 12, 20, 3);
      p.souple('#f28a3c', [[31, 176], [34, 154], [41, 140], [47, 156], [51, 176]]);
      p.souple('#ffe59a', [[36, 176], [41, 158], [46, 176]]);
    });
    p.rect('#4a2a24', 18, 226, 220, 26, 6);
    p.rect('#653a2c', 22, 229, 212, 7, 3);
    // Fougères
    for (const [x, y, k, t] of [[14, 356, 1, '#2f6b48'], [242, 356, 1, '#2f6b48'], [78, 372, 0.9, '#3f8a56'], [178, 372, 0.9, '#3f8a56'], [128, 380, 0.8, '#2f6b48']] as const)
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.42;
        p.souple(t, [[x, y], [x + Math.cos(a - 0.14) * 42 * k, y + Math.sin(a - 0.14) * 42 * k], [x + Math.cos(a) * 82 * k, y + Math.sin(a) * 72 * k], [x + Math.cos(a + 0.14) * 42 * k, y + Math.sin(a + 0.14) * 42 * k]]);
      }
  },
  // Un tricycle seul dans le couloir de l'hôtel, sur la moquette à hexagones
  (p) => {
    p.ciel('#f3dcae', '#f3dcae');
    // Couloir en perspective : fuite en (128, 128)
    p.forme('#e8c78e', [[0, 0], [100, 96], [100, 164], [0, 300]]);
    p.forme('#dcb87c', [[256, 0], [156, 96], [156, 164], [256, 300]]);
    p.forme('#fbeed2', [[0, 0], [256, 0], [156, 96], [100, 96]]);
    p.rect('#c98a5a', 100, 96, 56, 68);
    p.rect('#7a2130', 112, 108, 32, 56, 2);
    p.rond('#f0c05c', 138, 138, 2);
    for (let i = 0; i < 3; i++) p.rond('#fffbe6', 128, 18 + i * 30, 26 - i * 8, 6 - i * 1.6);
    // Portes sur les côtés
    p.miroir(128, () => {
      p.forme('#a8442f', [[14, 74], [48, 98], [48, 226], [14, 268]]);
      p.forme('#c25a3c', [[19, 86], [43, 103], [43, 156], [19, 168]]);
      p.forme('#a8442f', [[68, 110], [86, 118], [86, 180], [68, 200]]);
      p.trait('#8a5a3c', 3, [[0, 214], [100, 142]]);
    });
    // Moquette
    p.c.save();
    p.c.beginPath();
    for (const [x, y] of [[100, 164], [156, 164], [256, 300], [256, 384], [0, 384], [0, 300]]) p.c.lineTo(x, y);
    p.c.clip();
    p.rect('#e0702f', 0, 160, 256, 224);
    for (let r = 0, y = 170, k = 5; r < 10; r++) {
      for (let i = -7; i < 8; i++) {
        const x = 128 + (i + (r % 2) / 2) * k * 3.4;
        const hex = (q: number): Pt[] => Array.from({ length: 6 }, (_, j) => [x + Math.cos(j * 1.0472) * k * q, y + Math.sin(j * 1.0472) * k * q * 0.72]);
        p.forme('#6a2030', hex(1.75));
        p.forme('#e0702f', hex(1.2));
        p.forme('#a92c34', hex(0.7));
      }
      y += k * 2.3;
      k *= 1.24;
    }
    p.c.restore();
    // Le tricycle, de face
    p.rond('rgba(50,16,24,.4)', 128, 330, 62, 9);
    p.miroir(128, () => {
      p.rond(NUIT, 84, 312, 9, 19);
      p.rond('#c9d2dc', 84, 312, 4, 11);
      p.trait('#3f7fb0', 7, [[122, 262], [98, 296], [86, 312]]);
    });
    p.rect('#2f3f63', 104, 256, 48, 14, 7);
    p.rond(NUIT, 128, 306, 9, 30);
    p.rond('#c9d2dc', 128, 306, 3.6, 20);
    p.trait('#3f7fb0', 7, [[118, 304], [118, 270], [128, 262], [138, 270], [138, 304]]);
    p.trait('#c9d2dc', 5, [[128, 264], [128, 236]]);
    p.trait('#c9d2dc', 5, [[96, 226], [110, 238], [146, 238], [160, 226]]);
    p.miroir(128, () => {
      p.trait('#e0544e', 9, [[94, 223], [102, 231]]);
      p.trait('#f3dcae', 2, [[93, 228], [87, 246]]);
      p.rect(NUIT, 100, 304, 16, 6, 2);
    });
    p.rond('#ffe08a', 128, 246, 7);
  },
  // Le grand hôtel rose, tout en symétrie, sous la neige
  (p) => {
    p.ciel('#b8a4d0', '#e8c0cc', '#f7dcd4');
    p.miroir(128, () => {
      p.forme('#a894c4', [[-20, 250], [38, 92], [66, 140], [92, 112], [128, 200], [128, 260]]);
      p.forme('#f7f0f4', [[38, 92], [22, 134], [36, 126], [44, 138], [54, 120]]);
    });
    // Corps, ailes et tourelles
    p.rect('#e88aa4', 26, 166, 204, 128, 3);
    p.rect('#f4a8bc', 78, 138, 100, 156, 3);
    p.miroir(128, () => {
      p.rect('#f4a8bc', 20, 146, 34, 148, 3);
      p.forme('#8a4468', [[14, 148], [37, 112], [60, 148]]);
      p.trait('#8a4468', 2.4, [[37, 114], [37, 98]]);
      p.rond('#f0c05c', 37, 97, 3.4);
      p.rect('#fbd3dc', 54, 162, 24, 7, 2);
    });
    p.c.fillStyle = '#8a4468';
    p.c.beginPath();
    p.c.ellipse(128, 140, 46, 42, 0, Math.PI, 0);
    p.c.fill();
    p.rect('#fbd3dc', 72, 136, 112, 9, 3);
    p.trait('#8a4468', 3, [[128, 100], [128, 76]]);
    p.forme('#e0544e', [[128, 76], [152, 82], [128, 90]]);
    p.rond('#ffe9a8', 128, 122, 10);
    p.cercle('#f0c05c', 2.4, 128, 122, 10);
    // Fenêtres allumées
    const fen = (x: number, y: number, l = 10, h = 18) => {
      p.rect('#fbd3dc', x - l / 2 - 2, y - 2, l + 4, h + 4, l / 2);
      p.rect('#ffe08a', x - l / 2, y, l, h, l / 2);
    };
    for (let r = 0; r < 4; r++) {
      p.miroir(128, () => {
        fen(37, 158 + r * 31);
        fen(67, 178 + r * 29, 8, 15);
        fen(92, 154 + r * 29);
        if (r < 3) fen(114, 154 + r * 29);
      });
    }
    // Entrée et marquise
    p.rect('#7a2850', 112, 252, 32, 44, 14);
    p.trait('#f0c05c', 2, [[128, 256], [128, 294]]);
    p.rect('#7a2850', 98, 238, 60, 10, 3);
    for (let i = 0; i < 6; i++) p.rond('#f0c05c', 103 + i * 10, 249, 2.4);
    // Neige, escalier, sapins et funiculaire
    p.souple('#fdf6f6', [[-40, 420], [-30, 300], [60, 282], [196, 282], [286, 300], [296, 420]]);
    for (let i = 0; i < 4; i++) p.rect(i % 2 ? '#e8c8d0' : '#d8aebc', 106 - i * 8, 294 + i * 8, 44 + i * 16, 8, 1);
    p.miroir(128, () => {
      for (const [x, y, k] of [[18, 332, 1.1], [48, 338, 0.8]]) for (let j = 0; j < 3; j++) p.forme(j % 2 ? '#4f7a72' : '#3f6860', [[x - (20 - j * 5) * k, y - j * 17 * k], [x, y - (32 + j * 17) * k], [x + (20 - j * 5) * k, y - j * 17 * k]]);
    });
    const al = hasard(9);
    for (let i = 0; i < 60; i++) p.rond('rgba(255,255,255,.9)', al() * 256, al() * 320, 0.9 + al() * 1.7);
  },
  // Le nain de jardin en voyage : il envoie sa photo
  (p) => {
    p.ciel('#2f7a4c', '#58a05a', '#c9c060');
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      p.forme('rgba(255,240,150,.13)', [[128, 170], [128 + Math.cos(a) * 330, 170 + Math.sin(a) * 330], [128 + Math.cos(a + 0.26) * 330, 170 + Math.sin(a + 0.26) * 330]]);
    }
    // La photo, un peu de travers
    p.c.save();
    p.c.translate(128, 172);
    p.c.rotate(-0.05);
    p.rect('rgba(30,50,20,.3)', -94, -134, 196, 276, 4);
    p.rect('#fffaf0', -98, -140, 196, 276, 4);
    p.c.beginPath();
    p.c.rect(-86, -128, 172, 222);
    p.c.clip();
    p.rect('#8fd0e8', -86, -128, 172, 222);
    p.rond('#fff3c0', 58, -96, 17);
    for (const [x, y] of [[-58, -92], [-42, -98], [-28, -90]]) p.rond('#ffffff', x, y, 13, 9);
    // Tour de fer
    p.trait('#8a6a5c', 6, [[-72, 62], [-50, 10], [-42, -84]]);
    p.trait('#8a6a5c', 6, [[-12, 62], [-34, 10], [-42, -84]]);
    p.rect('#8a6a5c', -56, 4, 28, 6);
    p.rect('#8a6a5c', -51, -34, 18, 5);
    p.trait('#8a6a5c', 3, [[-42, -84], [-42, -104]]);
    p.cercle('#8a6a5c', 4, -42, 62, 18, Math.PI, 0);
    for (let i = 0; i < 4; i++) p.trait('#8a6a5c', 1.6, [[-62 + i * 3.4, 38 - i * 15], [-22 - i * 3.4, 26 - i * 15]]);
    p.souple('#6fb050', [[-140, 140], [-120, 60], [0, 48], [120, 58], [140, 140]]);
    // Le nain : bonnet, barbe, valise
    p.c.translate(24, 0);
    p.rond('rgba(30,60,20,.3)', 0, 86, 44, 8);
    p.miroir(0, () => p.souple('#5a3a2c', [[-28, 84], [-28, 68], [-10, 66], [-2, 84]]));
    p.souple('#3f6fa8', [[-32, 72], [-32, 20], [0, 6], [32, 20], [32, 72], [0, 80]]);
    p.rect('#5a3a2c', -31, 46, 62, 9, 3);
    p.rect('#f0c05c', -7, 44, 14, 13, 3);
    p.trait('#3f6fa8', 14, [[-26, 26], [-40, 44], [-32, 54]]);
    p.trait('#3f6fa8', 14, [[26, 26], [44, 40], [50, 52]]);
    p.rond('#f0b58a', 0, -8, 25, 22);
    p.souple('#fffaf0', [[-29, -8], [-24, 30], [0, 52], [24, 30], [29, -8], [12, 2], [-12, 2]]);
    p.rond('#e88a74', 0, -4, 7.5, 6.5);
    p.miroir(0, () => {
      p.rond(NUIT, -10, -13, 3);
      p.rond('rgba(224,84,78,.35)', -17, -4, 5, 4);
      p.souple('#fffaf0', [[-2, 2], [-18, 3], [-22, 11], [-4, 10]]);
    });
    p.souple('#d2333a', [[-32, -16], [-24, -46], [-4, -104], [6, -122], [10, -100], [24, -46], [32, -16], [0, -24]]);
    p.souple('#ea5a58', [[-18, -30], [-6, -84], [-2, -40]]);
    p.rect('#a8642f', 38, 52, 30, 26, 4);
    p.cercle('#5a3a2c', 3, 53, 52, 7, Math.PI, 0);
    p.rect('#ffd257', 43, 58, 9, 7, 1);
    p.rect('#e0544e', 55, 65, 8, 7, 1);
    p.c.restore();
    // Punaise
    p.rond('#e0544e', 121, 34, 8);
    p.rond('#ff9a90', 118, 31, 2.8);
  },
];

/** L'affiche de la semaine du jeu ; la liste reprend du début une fois épuisée. */
export const afficheDeLaSemaine = (maintenant = new Date()): number => numeroSemaine(maintenant) % AFFICHES_CULTES.length;

/** Dessine l'affiche `n`, à l'échelle de la toile. */
export function dessinerAffiche(cv: HTMLCanvasElement, n: number): void {
  const c = cv.getContext('2d')!;
  c.save();
  c.scale(cv.width / 256, cv.height / 384);
  AFFICHES_CULTES[n](new Pinceau(c));
  // Le générique : des traits, trop petits pour être lus
  c.fillStyle = 'rgba(40,24,30,.5)';
  c.fillRect(0, 340, 256, 44);
  c.fillStyle = 'rgba(255,246,226,.9)';
  c.fillRect(48, 350, 160, 9);
  c.fillRect(76, 366, 104, 5);
  c.restore();
}

/** Le panneau du chevalet. `actualiser` change d'affiche si la semaine a tourné. */
export function afficheCulte(l: number, p: Pose): { mesh: THREE.Mesh; actualiser: () => void } {
  const cv = document.createElement('canvas');
  cv.width = 384;
  cv.height = 576;
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(l, l * 1.5).translate(0, 0, 0.042).applyMatrix4(matrice(p));
  const mesh = new THREE.Mesh(geo, courber(new THREE.MeshLambertMaterial({ map }), { trou: true }));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  let montree = -1;
  const actualiser = () => {
    const n = afficheDeLaSemaine();
    if (n === montree) return;
    montree = n;
    dessinerAffiche(cv, n);
    map.needsUpdate = true;
  };
  actualiser();
  return { mesh, actualiser };
}
