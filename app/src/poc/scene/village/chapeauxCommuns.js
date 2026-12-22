/** Les 10 chapeaux communs. Origine : le sommet du crâne ; un crâne moyen fait 0,15 de rayon à y = -0,02. */
import { anneau, boule, forme, fondre, fut, tige, tour } from './fonte.js';

const PI = Math.PI;
const cercle = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * PI * 2, i)).flat();
const couche = [PI / 2, 0, 0];

function fleur(c, a, r, y, t) {
  const p = [Math.sin(a) * r, y, Math.cos(a) * r];
  const petales = Array.from({ length: 5 }, (_, k) => {
    const b = (k / 5) * PI * 2;
    // Pétales dans le plan tangent à la couronne
    const dx = Math.cos(b) * t;
    return forme(boule(t * 0.72, 8, 6), c, [p[0] + Math.cos(a) * dx, p[1] + Math.sin(b) * t, p[2] - Math.sin(a) * dx], [0, a, 0], [1, 1, 0.55]);
  });
  return [...petales, forme(boule(t * 0.55, 8, 6), '#F6C44A', [p[0] * 1.05, y, p[2] * 1.05])];
}

export const CHAPEAUX_COMMUNS = [
  {
    id: 'bob', nom: 'Bob', indice: 'Toile kaki',
    formes: () => [
      forme(tour([[0, 0.092], [0.09, 0.09], [0.128, 0.076], [0.146, 0.03], [0.158, -0.014], [0.2, -0.046], [0.206, -0.054], [0.15, -0.03], [0.1, -0.02]].reverse()), '#A9A866'),
      forme(anneau(0.153, 0.009), '#8A8A4E', [0, 0.004, 0], couche),
      forme(anneau(0.2, 0.004, 6), '#8A8A4E', [0, -0.047, 0], couche),
    ],
  },
  {
    id: 'bonnet', nom: 'Bonnet', indice: 'Gros pompon',
    formes: () => [
      forme(tour([[0.1, -0.03], [0.168, -0.02], [0.166, 0.03], [0.142, 0.084], [0.086, 0.122], [0, 0.134]]), '#E2A03A'),
      forme(anneau(0.163, 0.026, 10), '#FFF3DC', [0, -0.012, 0], couche, [1, 1, 1.25]),
      ...cercle(16, (a) => [forme(tige(0.008, 0.03), '#EBD9B6', [Math.sin(a) * 0.188, -0.012, Math.cos(a) * 0.188])]),
      forme(boule(0.05), '#FFF3DC', [0, 0.158, 0]),
      ...cercle(6, (a) => [forme(boule(0.026, 8, 6), '#FFF3DC', [Math.sin(a) * 0.036, 0.158 + Math.cos(a * 2) * 0.018, Math.cos(a) * 0.036])]),
    ],
  },
  {
    id: 'paille', nom: 'Canotier', indice: 'Ruban marine',
    formes: () => [
      forme(tour([[0.1, -0.02], [0.216, -0.022], [0.222, -0.014], [0.214, -0.006], [0.145, -0.004], [0.142, 0.03], [0.138, 0.072], [0.128, 0.08], [0, 0.082]], 32, 3), '#EFD08A'),
      forme(fut(0.147, 0.147, 0.034, 28), '#33507B', [0, 0.018, 0]),
      ...[0.1, 0.06].map((r) => forme(anneau(r, 0.003, 5), '#D9B366', [0, 0.081, 0], couche)),
      forme(anneau(0.2, 0.003, 5), '#D9B366', [0, -0.005, 0], couche),
    ],
  },
  {
    id: 'sport', nom: 'Casquette de sport', indice: 'Visière rouge',
    formes: () => [
      forme(tour([[0.1, -0.024], [0.164, -0.022], [0.164, 0.02], [0.142, 0.066], [0.086, 0.098], [0, 0.106]]), '#3E7FC1'),
      forme(boule(0.12, 20, 10), '#D9483F', [0, -0.014, 0.13], [0.16, 0, 0], [1.02, 0.12, 1.05]),
      forme(boule(0.04, 18, 10), '#FFF8EA', [0, 0.04, 0.148], [-0.5, 0, 0], [1, 1, 0.3]),
      forme(boule(0.024), '#F2BC3C', [0, 0.041, 0.156], [-0.5, 0, 0], [1, 1, 0.4]),
      forme(boule(0.016), '#D9483F', [0, 0.106, 0], [0, 0, 0], [1, 0.6, 1]),
    ],
  },
  {
    id: 'melon', nom: 'Chapeau melon', indice: 'Cinéma muet',
    formes: () => [
      forme(tour([[0.1, -0.02], [0.18, -0.022], [0.206, 0.002], [0.198, 0.004], [0.15, -0.008], [0.146, 0.04], [0.13, 0.092], [0.08, 0.128], [0, 0.138]]), '#463A3B'),
      forme(fut(0.151, 0.153, 0.026, 28), '#7E3236', [0, 0.008, 0]),
    ],
  },
  {
    id: 'feutre', nom: 'Feutre', indice: 'Film noir',
    formes: () => [
      forme(tour([[0.1, -0.02], [0.2, -0.028], [0.216, -0.018], [0.2, -0.012], [0.15, -0.008], [0.142, 0.04], [0.118, 0.094], [0.096, 0.108], [0.05, 0.092], [0, 0.084]]), '#8A6B4F', [0, 0, 0], [0.06, 0, 0], [0.96, 1, 1.06]),
      forme(fut(0.147, 0.153, 0.03, 28), '#3E2C24', [0, 0.012, 0.001], [0.06, 0, 0], [0.97, 1, 1.07]),
      forme(tige(0.014, 0.07), '#D9604C', [0.144, 0.056, 0.03], [0.3, 0, -0.32], [0.5, 1, 1]),
    ],
  },
  {
    id: 'fleurs', nom: 'Couronne de fleurs', indice: 'Cueillie au village',
    formes: () => [
      forme(anneau(0.156, 0.013), '#5E8F4C', [0, 0, 0], couche),
      ...cercle(9, (a, i) => fleur(['#FFF8EA', '#F39AA8', '#F7C65B'][i % 3], a, 0.166, 0.004, i % 2 ? 0.022 : 0.027)),
      ...cercle(9, (a) => [forme(boule(0.024, 8, 6), '#78A85E', [Math.sin(a + 0.35) * 0.162, 0.008, Math.cos(a + 0.35) * 0.162], [0, a + 0.35, 0.6], [1, 0.5, 0.4])]),
    ],
  },
  {
    id: 'noeud', nom: 'Grand nœud', indice: 'Ruban rose',
    formes: () => [
      ...[-1, 1].flatMap((s) => [
        forme(tour([[0, 0], [0.026, 0.02], [0.052, 0.07], [0.05, 0.1], [0.026, 0.116], [0, 0.112]], 18), '#EF7E93', [0, 0.062, 0.02], [0.1, 0, s * -1.22], [1, 1, 0.6]),
        forme(tige(0.017, 0.05), '#DD657C', [s * 0.03, 0.03, 0.044], [-0.7, 0, s * 0.5], [1, 1, 0.5]),
      ]),
      forme(boule(0.028), '#DD657C', [0, 0.062, 0.026], [0, 0, 0], [0.85, 1, 0.9]),
    ],
  },
  {
    id: 'suroit', nom: 'Suroît', indice: 'Assorti au ciré',
    formes: () => [
      forme(tour([[0.1, -0.03], [0.17, -0.024], [0.162, 0.03], [0.128, 0.08], [0.07, 0.106], [0, 0.112]]), '#F4C033'),
      forme(tour([[0.16, -0.028], [0.216, -0.06], [0.22, -0.052], [0.168, -0.012], [0.14, -0.01]], 30, 3), '#F4C033', [0, -0.004, -0.03], [-0.16, 0, 0], [0.98, 1, 1.14]),
      forme(anneau(0.17, 0.007), '#DFA81F', [0, -0.012, 0], couche),
    ],
  },
  {
    id: 'fete', nom: 'Chapeau de fête', indice: 'Soir de première',
    formes: () => [
      forme(fut(0.006, 0.098, 0.21, 24), '#2E9A98', [0, 0.09, 0]),
      ...[[0.036, 0.08], [0.09, 0.056], [0.144, 0.032]].map(([y, r]) => forme(anneau(r, 0.009), '#F6C44A', [0, y, 0], couche)),
      forme(anneau(0.098, 0.011), '#FFF8EA', [0, -0.012, 0], couche),
      ...cercle(6, (a) => [forme(boule(0.022, 8, 6), '#EF7E93', [Math.sin(a) * 0.016, 0.2 + Math.cos(a * 2) * 0.01, Math.cos(a) * 0.016])]),
    ],
    pose: [0, 0, -0.14],
  },
];

export function chapeauCommun(id) {
  const c = CHAPEAUX_COMMUNS.find((q) => q.id === id);
  if (!c) return null;
  const m = fondre(c.formes(), { contour: 0.005 });
  m.name = `chapeau_${id}`;
  if (c.pose) m.rotation.set(...c.pose);
  return m;
}
