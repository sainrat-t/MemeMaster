/**
 * Le film projeté pendant la séance : huit petits plans en deux dessins, un par niveau, puis « FIN ». Ils battent la mesure.
 * L'image dit la précision : nette quand le joueur tombe juste, neigeuse quand il est limite, retournée quand il rate.
 */
import * as THREE from 'three';

const [L, H] = [320, 184];
const COLS = 4;
export const PLAN_FIN = 7;

type C = CanvasRenderingContext2D;
const rond = (c: C, x: number, y: number, r: number, t: string, ry = r) => {
  c.fillStyle = t;
  c.beginPath();
  c.ellipse(x, y, r, ry, 0, 0, 7);
  c.fill();
};
const poly = (c: C, t: string, pts: number[][]) => {
  c.fillStyle = t;
  c.beginPath();
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.fill();
};
const bloc = (c: C, x: number, y: number, l: number, h: number, r: number, t: string) => {
  c.fillStyle = t;
  c.beginPath();
  c.roundRect(x, y, l, h, r);
  c.fill();
};
const ciel = (c: C, a: string, b: string) => {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  c.fillStyle = g;
  c.fillRect(0, 0, L, H);
};

/** Une tête : lapin, chat, renard ou souris. */
function tete(c: C, genre: 'lapin' | 'chat' | 'renard' | 'souris', x: number, y: number, r: number, ton: string, clair = '#fff3de') {
  for (const s of [-1, 1]) {
    if (genre === 'lapin') {
      c.save();
      c.translate(x + s * r * 0.4, y - r * 0.7);
      c.rotate(s * 0.16);
      rond(c, 0, -r * 0.7, r * 0.27, ton, r * 0.95);
      rond(c, 0, -r * 0.66, r * 0.13, '#f0a9a0', r * 0.68);
      c.restore();
    } else if (genre === 'souris') {
      rond(c, x + s * r * 0.85, y - r * 0.75, r * 0.58, ton);
      rond(c, x + s * r * 0.85, y - r * 0.75, r * 0.34, '#f0a9a0');
    } else poly(c, ton, [[x + s * r * 0.98, y - r * 0.15], [x + s * r * 0.84, y - r * 1.38], [x + s * r * 0.1, y - r * 0.8]]);
  }
  rond(c, x, y, r, ton, r * 0.92);
  rond(c, x, y + r * 0.4, r * 0.56, clair, r * 0.4);
  for (const s of [-1, 1]) rond(c, x + s * r * 0.38, y - r * 0.05, r * 0.13, '#2b2024', r * 0.18);
  rond(c, x, y + r * 0.22, r * 0.12, '#2b2024', r * 0.09);
}

/** Chaque plan, sur deux dessins : `k` vaut 0 puis 1. */
const PLANS: ((c: C, k: 0 | 1) => void)[] = [
  // Ouverture : le rideau s'écarte, le lapin salue
  (c, k) => {
    ciel(c, '#3b2350', '#7b3a5a');
    c.fillStyle = 'rgba(255,238,190,.34)';
    c.beginPath();
    c.moveTo(150, 0);
    c.lineTo(170, 0);
    c.lineTo(236, 160);
    c.lineTo(84, 160);
    c.fill();
    c.fillStyle = '#9a5f36';
    c.fillRect(0, 148, L, 36);
    rond(c, 160, 156, 70, 'rgba(255,238,190,.55)', 11);
    const y = k ? 104 : 90;
    bloc(c, 143, y + 18, 34, 42, 12, '#26304f');
    poly(c, '#fff8ea', [[152, y + 20], [168, y + 20], [160, y + 40]]);
    tete(c, 'lapin', 160, y, 24, '#efe2cf');
    c.save();
    c.translate(k ? 206 : 160, k ? 112 : y - 24);
    c.rotate(k ? 0.5 : 0);
    bloc(c, -15, -22, 30, 22, 3, '#26304f');
    bloc(c, -22, -3, 44, 6, 3, '#26304f');
    c.restore();
    const ouvert = k ? 62 : 74;
    for (const s of [0, 1])
      for (let i = 0; i < 4; i++) bloc(c, s ? L - ouvert + i * (ouvert / 4) : i * (ouvert / 4), -10, ouvert / 4 + 1, 176, 6, i % 2 ? '#a62b36' : '#c93f47');
    for (let i = 0; i < 8; i++) rond(c, i * 46, 0, 27, i % 2 ? '#a62b36' : '#c93f47', 22);
  },
  // Tracking : un chat capitaine, sur une mer calme
  (c, k) => {
    ciel(c, '#15325f', '#3f7ba1');
    rond(c, 250, 44, 24, '#ffefc0');
    rond(c, 240, 38, 20, '#1d3f6d');
    for (const [x, y] of [[40, 30], [92, 58], [142, 22], [196, 62], [292, 88]]) rond(c, x, y, k ? 1.8 : 2.6, '#fff6da');
    c.save();
    c.translate(140, 116 + k * 5);
    c.rotate(k ? 0.05 : -0.05);
    bloc(c, -3, -92, 6, 92, 2, '#7a4f35');
    poly(c, '#fff3de', [[6, -88], [6, -18], [62, -18]]);
    poly(c, '#e2534b', [[-6, -78], [-6, -18], [-44, -18]]);
    poly(c, '#c0683f', [[-72, -10], [74, -10], [52, 26], [-52, 26]]);
    bloc(c, -72, -14, 146, 8, 3, '#e08a52');
    tete(c, 'chat', -46, -30, 15, '#59606e');
    bloc(c, -60, -52, 28, 9, 4, '#26304f');
    c.restore();
    for (let j = 0; j < 4; j++) {
      c.fillStyle = ['#2c6d95', '#22587f', '#1a466a', '#143857'][j];
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= L; x += 8) c.lineTo(x, 132 + j * 13 + Math.sin(x / 17 + j * 1.8 + k * 2.4) * 4);
      c.lineTo(L, H);
      c.fill();
    }
  },
  // Double-temps : le lapin court dans les collines
  (c, k) => {
    ciel(c, '#4fa9cf', '#b9e4dd');
    rond(c, 270, 40, 22, '#fff4c4');
    rond(c, 70 - k * 8, 200, 120, '#8cc26a', 80);
    rond(c, 250 - k * 8, 210, 140, '#6fae52', 82);
    c.fillStyle = '#4f8f45';
    c.fillRect(0, 154, L, 30);
    for (let i = 0; i < 7; i++) poly(c, '#3f7a3a', [[i * 50 - k * 20 + 10, 156], [i * 50 - k * 20 + 16, 142], [i * 50 - k * 20 + 22, 156]]);
    const y = k ? 98 : 112;
    c.lineCap = 'round';
    c.lineWidth = 11;
    c.strokeStyle = '#d9c3a2';
    for (const [x0, x1, y1] of k ? [[140, 112, 132], [172, 200, 130]] : [[142, 158, 148], [168, 150, 150]]) {
      c.beginPath();
      c.moveTo(x0, y + 20);
      c.lineTo(x1, y1);
      c.stroke();
    }
    rond(c, 126, y + 4, 9, '#fffaf0');
    rond(c, 154, y + 12, 28, '#d2433f', 20);
    for (const d of [-11, 1, 13]) bloc(c, 151 + d, y - 6, 5, 36, 2, '#ffe2a0');
    tete(c, 'lapin', 184, y - 8, 20, '#efe2cf');
  },
  // Contre-temps : une souris sur la pointe des pattes, sur les toits
  (c, k) => {
    ciel(c, '#2a2450', '#8a5a86');
    rond(c, 84, 52, 34, '#ffe9b0');
    for (let i = 0; i < 6; i++) {
      const h = 40 + ((i * 37) % 30);
      bloc(c, i * 58 - 10, H - h - 34, 50, h + 40, 2, '#3d3160');
      for (const [a, b] of [[10, 12], [28, 12], [10, 32]]) bloc(c, i * 58 - 10 + a, H - h - 34 + b, 9, 11, 2, (i + a) % 3 ? '#ffd879' : '#54457c');
    }
    poly(c, '#a8453f', [[0, 184], [0, 158], [L, 134], [L, 184]]);
    for (let i = 0; i < 16; i++) rond(c, i * 21 + 4, 162 - i * 1.55, 9, i % 2 ? '#c9594f' : '#b64e46', 6);
    const x = 166 + k * 16;
    const y = 96 - k * 4;
    c.lineCap = 'round';
    c.lineWidth = 7;
    c.strokeStyle = '#8d8794';
    c.beginPath();
    c.moveTo(x - 5, y + 38);
    c.lineTo(x - (k ? 2 : 14), y + 52);
    c.moveTo(x + 5, y + 38);
    c.lineTo(x + (k ? 14 : 4), y + 50);
    c.stroke();
    bloc(c, x - 13, y + 14, 26, 30, 10, '#2f2a3d');
    tete(c, 'souris', x, y, 18, '#8d8794');
    bloc(c, x - 18, y - 7, 36, 11, 5, '#2f2a3d');
    for (const s of [-1, 1]) rond(c, x + s * 7, y - 1, 3.4, '#fff');
    rond(c, x - 26, y + 28, 15, '#d9b56a');
    c.fillStyle = '#7a5a28';
    c.font = '700 18px Fredoka, sans-serif';
    c.fillText('B', x - 32, y + 34);
  },
  // Poursuite : le renard file, le chat est derrière
  (c, k) => {
    ciel(c, '#f2a65a', '#ffe0a0');
    for (let i = 0; i < 4; i++) poly(c, i % 2 ? '#c0683f' : '#a9552f', [[i * 100 - 40 - k * 10, 132], [i * 100 - 10 - k * 10, 62 + (i % 2) * 18], [i * 100 + 34 - k * 10, 62 + (i % 2) * 18], [i * 100 + 70 - k * 10, 132]]);
    c.fillStyle = '#5b4a55';
    c.fillRect(0, 130, L, 54);
    for (let i = 0; i < 6; i++) bloc(c, i * 64 - k * 32, 154, 34, 6, 2, '#ffe9b0');
    const auto = (x: number, y: number, ton: string, toit: string) => {
      bloc(c, x, y, 92, 26, 10, ton);
      bloc(c, x + 20, y - 24, 50, 30, 10, toit);
      for (const d of [20, 72]) {
        rond(c, x + d, y + 26, 13, '#2b2024');
        rond(c, x + d, y + 26, 6, '#cfd4de');
      }
    };
    auto(196, 112 - k * 7, '#e2534b', '#ffd6c9');
    tete(c, 'renard', 243, 94 - k * 7, 13, '#e08440');
    auto(28, 105 + k * 7, '#4b6b8c', '#cfe0ee');
    tete(c, 'chat', 75, 87 + k * 7, 13, '#59606e');
    rond(c, 74, 72 + k * 7, 6, k ? '#ff5a52' : '#7fc6ff');
    for (let i = 0; i < 3; i++) rond(c, 180 - i * 13 - k * 6, 136 + i * 3, 8 - i * 2, 'rgba(255,246,226,.8)');
  },
  // Faux contact : le manoir, un soir d'orage
  (c, k) => {
    ciel(c, k ? '#c9d2f2' : '#1b1a33', k ? '#7f86b8' : '#3a3560');
    if (k) poly(c, '#fff8c8', [[246, 0], [214, 58], [234, 58], [206, 112], [262, 46], [240, 46], [270, 0]]);
    rond(c, 160, 214, 190, k ? '#2c2850' : '#12102a', 70);
    const n = k ? '#241f45' : '#0d0b20';
    bloc(c, 112, 72, 96, 90, 2, n);
    poly(c, n, [[100, 76], [160, 34], [220, 76]]);
    bloc(c, 88, 56, 30, 104, 2, n);
    poly(c, n, [[80, 60], [103, 20], [126, 60]]);
    for (const [x, y] of [[128, 92], [180, 92], [98, 78]]) bloc(c, x, y, 13, 18, 6, '#ffcf5e');
    bloc(c, 150, 124, 20, 36, 9, '#5a3a28');
    for (const [x, y] of k ? [[42, 124], [282, 132]] : [[48, 128], [274, 126]]) for (const s of [-1, 1]) rond(c, x + s * 6, y, 4, '#ffe27a', 5);
  },
  // Climax : la fusée part vers la lune
  (c, k) => {
    ciel(c, '#101538', '#4a2f78');
    for (let i = 0; i < 26; i++) rond(c, (i * 71) % L, (i * 43) % 150, (i + k) % 2 ? 1.2 : 2.4, '#fff6da');
    rond(c, 262, 48, 34, '#ffe9b0');
    rond(c, 252, 40, 7, '#e9cf90');
    rond(c, 274, 62, 5, '#e9cf90');
    c.save();
    c.translate(148 + k * 10, 92 - k * 8);
    c.rotate(0.72);
    poly(c, k ? '#ffd447' : '#ff9d3a', [[-14, 46], [14, 46], [0, k ? 98 : 80]]);
    poly(c, '#fff3b0', [[-7, 46], [7, 46], [0, k ? 74 : 62]]);
    for (const s of [-1, 1]) poly(c, '#d2433f', [[s * 14, 16], [s * 36, 52], [s * 14, 44]]);
    bloc(c, -20, -34, 40, 82, 18, '#f4efe2');
    poly(c, '#e2534b', [[-19, -20], [19, -20], [0, -62]]);
    rond(c, 0, 4, 15, '#7fb0c2');
    c.restore();
    c.save();
    c.translate(148 + k * 10, 92 - k * 8);
    tete(c, 'lapin', 0, 3, 10, '#efe2cf');
    c.restore();
    for (let i = 0; i < 5; i++) rond(c, 92 - i * 19 - k * 5, 148 + i * 9, 15 + i * 3, 'rgba(255,246,226,.75)');
  },
  // FIN
  (c, k) => {
    ciel(c, '#3b1f2c', '#6b2f3e');
    c.fillStyle = 'rgba(255,214,140,.16)';
    for (let i = 0; i < 16; i++) {
      const a = (i + k * 0.5) * (Math.PI / 8);
      c.beginPath();
      c.moveTo(160, 92);
      c.lineTo(160 + Math.cos(a) * 260, 92 + Math.sin(a) * 260);
      c.lineTo(160 + Math.cos(a + 0.2) * 260, 92 + Math.sin(a + 0.2) * 260);
      c.fill();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `600 ${k ? 94 : 88}px Fredoka, sans-serif`;
    c.lineWidth = 12;
    c.lineJoin = 'round';
    c.strokeStyle = '#3b1f2c';
    c.strokeText('FIN', 160, 96);
    c.fillStyle = '#ffe2a0';
    c.fillText('FIN', 160, 96);
    c.textAlign = 'start';
    c.textBaseline = 'alphabetic';
  },
];

function planche(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = L * COLS;
  cv.height = H * 4;
  const c = cv.getContext('2d')!;
  PLANS.forEach((dessine, p) =>
    ([0, 1] as const).forEach((k) => {
      const i = p * 2 + k;
      c.save();
      c.translate((i % COLS) * L, Math.floor(i / COLS) * H);
      c.beginPath();
      c.rect(0, 0, L, H);
      c.clip();
      dessine(c, k);
      c.restore();
    }));
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

export class Film {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly u = {
    uPlanche: { value: null as THREE.Texture | null },
    uCase: { value: 0 },
    uT: { value: 0 },
    uNeige: { value: 0 },
    uTordu: { value: 0 },
    uEnvers: { value: 0 },
    uEclat: { value: 1 },
  };
  private neige = 0;
  private tordu = 0;
  private envers = 0;
  private eclat = 0;
  private plan = 0;
  /** La bande est bloquée : plus rien ne se remet en place. */
  bloque = false;

  constructor(l: number, h: number) {
    this.u.uPlanche.value = planche();
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(l, h),
      new THREE.ShaderMaterial({
        uniforms: this.u,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          uniform sampler2D uPlanche;
          uniform float uCase, uT, uNeige, uTordu, uEnvers, uEclat;
          varying vec2 vUv;
          float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          vec3 lire(vec2 p) {
            vec2 q = vec2(mod(uCase, 4.0), 3.0 - floor(uCase / 4.0));
            return texture2D(uPlanche, (q + clamp(p, 0.004, 0.996)) / 4.0).rgb;
          }
          void main() {
            vec2 p = vUv;
            float ligne = floor(p.y * 92.0);
            float saut = floor(uT * 24.0);
            // La bande froissée : des lignes partent de côté, l'image roule
            float bande = smoothstep(0.55, 1.0, h(vec2(floor(p.y * 13.0), saut)));
            p.x += uTordu * ((h(vec2(ligne, saut)) - 0.5) * 0.1 + bande * 0.22 * sin(uT * 40.0));
            p.y = mix(p.y, 1.0 - p.y, step(0.5, uEnvers));
            p.y = fract(p.y + uTordu * 0.35 * sin(uT * 9.0));
            float d = 0.0025 + 0.02 * uTordu + 0.006 * uNeige;
            vec3 c = vec3(lire(p + vec2(d, 0.0)).r, lire(p).g, lire(p - vec2(d, 0.0)).b);
            float grain = h(vec2(floor(vUv.x * 164.0), ligne) + saut * 0.37);
            c = mix(c, vec3(grain), clamp(uNeige * (0.42 + 0.58 * step(0.72, h(vec2(ligne, saut * 1.7)))), 0.0, 1.0) * 0.8);
            c *= 0.93 + 0.07 * sin(vUv.y * 184.0 * 3.1416);
            vec2 v = vUv - 0.5;
            c *= (1.0 - dot(v, v) * 0.7) * uEclat;
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.material.userData.textures = [this.u.uPlanche.value];
  }

  passer(plan: number): void {
    this.plan = plan;
  }

  juste(note: 'perfect' | 'excellent' | 'good'): void {
    if (note === 'perfect') this.eclat = 1;
    else if (note === 'good') this.neige = Math.max(this.neige, 0.55);
  }

  rater(fort = 1): void {
    this.neige = this.tordu = fort;
    this.envers = 0.75;
  }

  /** `battement` : temps joués depuis le début, le dessin change à chacun. `fond` : neige permanente. */
  maj(dt: number, t: number, battement: number, fond: number, reduit: boolean): void {
    if (!this.bloque) {
      this.neige = Math.max(0, this.neige - dt * 1.7);
      this.tordu = Math.max(0, this.tordu - dt * 1.9);
      this.envers = Math.max(0, this.envers - dt);
      this.eclat = Math.max(0, this.eclat - dt * 3.2);
    }
    const { u } = this;
    u.uCase.value = this.plan * 2 + (Math.floor(battement) & 1);
    u.uT.value = reduit ? 0 : t;
    u.uNeige.value = Math.max(fond, this.neige * (reduit ? 0.5 : 1));
    u.uTordu.value = reduit ? 0 : this.tordu;
    u.uEnvers.value = this.envers > 0 ? 1 : 0;
    u.uEclat.value = 1 + this.eclat * 0.22;
  }
}
