/**
 * Les 10 tenues communes, décrites par données : un tissu peint, des manches, un bas, quelques reliefs.
 * Le tissu couvre la coque du torse : u = 0,5 devant, et `yc(h)` donne la ligne du canvas à la hauteur h.
 */
import { boule, forme, tige, tour, anneau } from './fonte.js';

export const W = 1024;
export const H = 512;
const CX = W / 2;
const HAUTEURS = [0.008, 0.01, 0.024, 0.062, 0.108, 0.158, 0.208, 0.25, 0.278, 0.298, 0.31, 0.31];
const RAYONS = [0.12, 0.126, 0.159, 0.174, 0.175, 0.167, 0.154, 0.14, 0.13, 0.109, 0.088, 0];
const DEG = Math.PI / 180;

function indice(h) {
  let i = 1;
  while (i < 9 && HAUTEURS[i + 1] < h) i++;
  return [i, Math.min(1, Math.max(0, (h - HAUTEURS[i]) / (HAUTEURS[i + 1] - HAUTEURS[i])))];
}
export const yc = (h) => {
  const [i, u] = indice(h);
  return H * (1 - (i + u) / 11);
};
/** Point de la surface du vêtement à la hauteur h, tourné de `a` degrés depuis le devant. */
export const face = (h, a = 0, dehors = 0) => {
  const [i, u] = indice(h);
  const r = RAYONS[i] + (RAYONS[i + 1] - RAYONS[i]) * u + dehors;
  return [Math.sin(a * DEG) * r, h, Math.cos(a * DEG) * r * 0.85];
};

// ---------------------------------------------------------------- tissus
export const fond = (x, c) => {
  x.fillStyle = c;
  x.fillRect(0, 0, W, H);
};
/** Ombre douce en haut et en bas, posée en dernier. */
export const ombrer = (x) => {
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(60,30,16,.2)');
  g.addColorStop(0.24, 'rgba(60,30,16,0)');
  g.addColorStop(0.74, 'rgba(60,30,16,0)');
  g.addColorStop(1, 'rgba(60,30,16,.22)');
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
};
const bande = (x, c, h0, h1) => {
  x.fillStyle = c;
  x.fillRect(0, yc(h1), W, yc(h0) - yc(h1));
};
export const trait = (x, c, l, pts) => {
  x.strokeStyle = c;
  x.lineWidth = l;
  x.lineCap = x.lineJoin = 'round';
  x.beginPath();
  pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.stroke();
};
export const plein = (x, c, pts) => {
  x.fillStyle = c;
  x.beginPath();
  pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b)));
  x.fill();
};
/** Encolure en V qui laisse voir ce qu'il y a dessous. */
export const encolure = (x, dessous, bord, large = 92, bas = 0.2) => {
  plein(x, dessous, [[CX - large, 0], [CX + large, 0], [CX, yc(bas)]]);
  trait(x, bord, 8, [[CX - large, 0], [CX, yc(bas)], [CX + large, 0]]);
};
const COUTURE = 'rgba(84,55,40,.55)';

// ---------------------------------------------------------------- reliefs
export const bouton = (c, h, a = 0, r = 0.01) => forme(boule(r, 10, 8), c, face(h, a, 0.001), [0, a * DEG, 0], [1, 1, 0.5]);
export const colRond = (c, r = 0.09, t = 0.016) => forme(anneau(r, t), c, [0, 0.297, 0.003], [Math.PI / 2, 0, 0], [1, 0.86, 1.15]);
export const colRabattu = (c) => [
  colRond(c, 0.088, 0.013),
  ...[-1, 1].map((s) => forme(boule(0.04), c, [s * 0.043, 0.284, 0.084], [0.62, s * 0.42, s * -0.5], [1.05, 0.26, 0.72])),
];
export const poche = (c, h, a, l = 0.034) => forme(tige(0.009, l), c, face(h, a, -0.002), [0, a * DEG, Math.PI / 2], [1, 1, 0.6]);
const basEvase = (c, r = 0.2, y = -0.018) =>
  forme(tour([[0.1, y + 0.012], [r - 0.006, y], [r, y + 0.006], [0.186, 0.045], [0.172, 0.086], [0.12, 0.09]]), c, [0, 0, 0], [0, 0, 0], [1, 1, 0.88]);
const etoile = (x, cx, cy, r, c) => {
  x.fillStyle = c;
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const q = i % 2 ? r * 0.46 : r;
    x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
  }
  x.fill();
};

export const TENUES_COMMUNES = [
  {
    id: 'mariniere', nom: 'Marinière', indice: 'Foulard rouge',
    manche: { c: '#FFF8EA', rayures: '#2F4A73' }, bas: { c: '#33507B', l: 0.8 },
    peindre(x) {
      fond(x, '#FFF8EA');
      for (const h of [0.035, 0.075, 0.115, 0.155, 0.195, 0.235]) bande(x, '#2F4A73', h, h + 0.016);
    },
    relief: () => [
      colRond('#D9483F', 0.092, 0.018),
      forme(boule(0.018), '#D9483F', [0, 0.278, 0.103]),
      forme(tige(0.012, 0.04), '#C73D35', [-0.02, 0.245, 0.122], [-0.2, 0, -0.45], [1, 1, 0.55]),
      forme(tige(0.012, 0.034), '#D9483F', [0.02, 0.248, 0.122], [-0.2, 0, 0.45], [1, 1, 0.55]),
    ],
  },
  {
    id: 'cire', nom: 'Ciré jaune', indice: 'Boutons de bois',
    manche: { c: '#F4C033', poignet: '#DFA81F' }, bas: null,
    peindre(x) {
      fond(x, '#F4C033');
      trait(x, COUTURE, 6, [[CX + 34, 0], [CX + 34, H]]);
    },
    relief: () => [
      colRond('#E3AE24', 0.094, 0.022), basEvase('#F4C033'),
      ...[0.21, 0.15, 0.09].map((h) => forme(tige(0.009, 0.03), '#7A4E2C', face(h, 2, 0.003), [0, 0, Math.PI / 2])),
      poche('#DFA81F', 0.105, 46), poche('#DFA81F', 0.105, -46),
    ],
  },
  {
    id: 'pull', nom: 'Pull d’hiver', indice: 'Laine à motifs',
    manche: { c: '#3F7D5C', poignet: '#326749' }, bas: { c: '#7A5A43', l: 0.8 },
    peindre(x) {
      fond(x, '#3F7D5C');
      bande(x, '#326749', 0, 0.034);
      bande(x, '#F7E9CC', 0.118, 0.2);
      const y0 = yc(0.176);
      const y1 = yc(0.142);
      const zig = [];
      for (let i = 0; i <= 32; i++) zig.push([(i / 32) * W, i % 2 ? y0 : y1]);
      trait(x, '#C8483E', 12, zig);
      x.fillStyle = '#3F7D5C';
      for (let i = 0; i < 16; i++) x.fillRect((i / 16) * W + 24, yc(0.137), 14, 14);
      x.fillStyle = 'rgba(247,233,204,.85)';
      for (let i = 0; i < 24; i++) {
        x.fillRect((i / 24) * W + 14, yc(0.225), 10, 10);
        x.fillRect((i / 24) * W + 34, yc(0.09), 10, 10);
      }
    },
    relief: () => [colRond('#326749', 0.092, 0.025)],
  },
  {
    id: 'hawai', nom: 'Chemise à fleurs', indice: 'Hibiscus',
    manche: { c: '#2E9A98', l: 0.72 }, bas: { c: '#E9D3A6', l: 0.42 },
    peindre(x) {
      fond(x, '#2E9A98');
      const fleurs = [[90, 0.2], [215, 0.09], [330, 0.17], [420, 0.06], [610, 0.1], [700, 0.21], [800, 0.07], [900, 0.16], [985, 0.05]];
      fleurs.forEach(([cx, h], i) => {
        const cy = yc(h);
        x.fillStyle = '#1F7674';
        for (const s of [-1, 1]) {
          x.beginPath();
          x.ellipse(cx + s * 40, cy + 18, 30, 11, s * 0.5, 0, 7);
          x.fill();
        }
        x.fillStyle = i % 2 ? '#FFD36B' : '#FF8E7A';
        for (let k = 0; k < 5; k++) {
          const a = (k / 5) * Math.PI * 2 + i;
          x.beginPath();
          x.ellipse(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19, 19, 13, a, 0, 7);
          x.fill();
        }
        x.fillStyle = '#FFF3D6';
        x.beginPath();
        x.arc(cx, cy, 8, 0, 7);
        x.fill();
      });
      encolure(x, '#FFF8EA', COUTURE, 84, 0.215);
      trait(x, COUTURE, 6, [[CX, yc(0.215)], [CX, H]]);
    },
    relief: () => [...colRabattu('#2A8C8A'), ...[0.17, 0.115, 0.06].map((h) => bouton('#FFF3D6', h))],
  },
  {
    id: 'teddy', nom: 'Blouson teddy', indice: 'Étoile dorée',
    manche: { c: '#FBEFD6', poignet: '#2C4573' }, bas: { c: '#8C8F98', l: 0.8 },
    peindre(x) {
      fond(x, '#3A5A92');
      encolure(x, '#FFF8EA', '#2C4573', 70, 0.235);
      bande(x, '#2C4573', 0, 0.036);
      bande(x, '#FBEFD6', 0.012, 0.022);
      trait(x, '#24395F', 7, [[CX, yc(0.235)], [CX, yc(0.036)]]);
      etoile(x, CX + 118, yc(0.2), 34, '#F2BC3C');
    },
    relief: () => [colRond('#2C4573', 0.09, 0.02), ...[0.19, 0.145, 0.1, 0.058].map((h) => bouton('#F2BC3C', h, 0, 0.0085)),
      poche('#FBEFD6', 0.09, 48, 0.026), poche('#FBEFD6', 0.09, -48, 0.026)],
  },
  {
    id: 'robe', nom: 'Robe à pois', indice: 'Col blanc',
    manche: { c: '#E8685C', poignet: '#FFF8EA', l: 0.55 }, bas: null,
    peindre(x) {
      fond(x, '#E8685C');
      x.fillStyle = '#FFF3DF';
      for (let r = 0; r < 6; r++)
        for (let i = 0; i < 14; i++) {
          x.beginPath();
          x.arc(((i + (r % 2) / 2) / 14) * W + 18, yc(0.03 + r * 0.045), 11, 0, 7);
          x.fill();
        }
    },
    relief: () => [
      ...colRabattu('#FFF8EA'), basEvase('#E8685C', 0.222, -0.03), bouton('#FFF8EA', 0.225), bouton('#FFF8EA', 0.185),
      forme(anneau(0.168, 0.011), '#C94C42', [0, 0.098, 0], [Math.PI / 2, 0, 0], [1, 0.87, 1.2]),
      forme(anneau(0.214, 0.008), '#FFF3DF', [0, -0.022, 0], [Math.PI / 2, 0, 0], [1, 0.88, 1]),
    ],
  },
  {
    id: 'pyjama', nom: 'Pyjama rayé', indice: 'Séance de minuit',
    manche: { c: '#BBD6EC', poignet: '#FFF8EA' }, bas: { c: '#BBD6EC', l: 1 },
    peindre(x) {
      fond(x, '#BBD6EC');
      x.fillStyle = '#F8FBFD';
      for (let i = 0; i < 26; i++) x.fillRect((i / 26) * W, 0, 13, H);
      trait(x, '#7FA3C2', 6, [[CX + 28, yc(0.27)], [CX + 28, H]]);
    },
    relief: () => [...colRabattu('#F8FBFD'), ...[0.22, 0.165, 0.11, 0.055].map((h) => bouton('#6E93B4', h)),
      forme(tige(0.008, 0.036), '#F8FBFD', face(0.205, 38), [0, 38 * DEG, Math.PI / 2], [1, 1, 0.6])],
  },
  {
    id: 'carreaux', nom: 'Chemise à carreaux', indice: 'Flanelle',
    manche: { c: '#C84F40', poignet: '#A83D31' }, bas: { c: '#46658F', l: 0.85 },
    peindre(x) {
      fond(x, '#C84F40');
      x.fillStyle = 'rgba(78,26,24,.42)';
      for (let i = 0; i < 12; i++) x.fillRect((i / 12) * W + 12, 0, 40, H);
      for (let i = 0; i < 6; i++) x.fillRect(0, i * 86 + 20, W, 38);
      x.fillStyle = 'rgba(255,238,205,.5)';
      for (let i = 0; i < 12; i++) x.fillRect((i / 12) * W + 66, 0, 5, H);
      for (let i = 0; i < 6; i++) x.fillRect(0, i * 86 + 78, W, 5);
      encolure(x, '#FFF8EA', '#7E2A23', 72, 0.24);
      trait(x, '#7E2A23', 6, [[CX, yc(0.24)], [CX, H]]);
    },
    relief: () => [...colRabattu('#C84F40'), ...[0.195, 0.145, 0.095, 0.05].map((h) => bouton('#FFF3D6', h, 0, 0.0085)),
      poche('#A83D31', 0.205, 40, 0.028), poche('#A83D31', 0.205, -40, 0.028)],
  },
  {
    id: 'trench', nom: 'Trench', indice: 'Film noir',
    manche: { c: '#D6B783', poignet: '#B9945C' }, bas: null,
    peindre(x) {
      fond(x, '#D6B783');
      encolure(x, '#FFF8EA', '#A9844F', 80, 0.2);
      for (const s of [-1, 1]) {
        plein(x, '#C5A36C', [[CX + s * 80, 0], [CX + s * 150, yc(0.25)], [CX + s * 98, yc(0.225)], [CX, yc(0.19)]]);
        trait(x, '#A9844F', 6, [[CX + s * 80, 0], [CX + s * 150, yc(0.25)], [CX + s * 98, yc(0.225)], [CX, yc(0.19)]]);
      }
      trait(x, '#A9844F', 6, [[CX + 40, yc(0.19)], [CX + 40, H]]);
    },
    relief: () => [
      ...colRabattu('#CBA971'), basEvase('#D6B783', 0.205, -0.024),
      forme(anneau(0.17, 0.013), '#7A5232', [0, 0.112, 0], [Math.PI / 2, 0, 0], [1, 0.87, 1.4]),
      forme(anneau(0.018, 0.005, 6, 14), '#EBC15A', face(0.112, 0, 0.012)),
      ...[0.165, 0.072].flatMap((h) => [bouton('#6B4527', h, 14, 0.011), bouton('#6B4527', h, -14, 0.011)]),
      ...[-1, 1].map((s) => forme(tige(0.01, 0.036), '#B9945C', [s * 0.116, 0.272, 0], [0, 0, s * -1.15], [1, 1, 1.6])),
    ],
  },
  {
    id: 'survetement', nom: 'Survêtement', indice: 'Bandes rétro',
    manche: { c: '#7567B5', poignet: '#F6B73C' }, bas: { c: '#7567B5', l: 0.92, bande: '#FFF8EA' },
    peindre(x) {
      fond(x, '#7567B5');
      const chevron = (c, h, l) => {
        const y = yc(h);
        trait(x, c, l, [[0, y - 50], [CX, y], [W, y - 50]]);
      };
      chevron('#FFF8EA', 0.15, 30);
      chevron('#F6B73C', 0.125, 30);
      bande(x, '#5E519B', 0, 0.03);
      trait(x, '#EDE6D4', 7, [[CX, 0], [CX, H]]);
    },
    relief: () => [colRond('#5E519B', 0.09, 0.022), forme(tige(0.006, 0.014), '#F6B73C', [0, 0.258, 0.124], [-0.2, 0, 0])],
  },
];
