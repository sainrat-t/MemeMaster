/**
 * Les 10 accessoires communs. `ou` : tenu en main, ou porté sur la tête, au cou ou dans le dos.
 * Repères : la paume (main), le bas du crâne (tete), le bassin (torse).
 */
import * as THREE from 'three';
import { anneau, boule, fondre, forme, fut, tige, tour } from './fonte.js';

const PI = Math.PI;
const boite = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 8);
const couche = [PI / 2, 0, 0];
/** Bandoulière autour du cou, qui descend devant jusqu'à la hauteur h. */
const laniere = (c, h) =>
  forme(tube([[0, 0.3, -0.09], [0.088, 0.302, -0.02], [0.086, 0.268, 0.09], [0.04, h + 0.02, 0.15], [0.03, h, 0.156]], 0.007), c);
const miroir = (f) => {
  const g = f.g.clone().scale(-1, 1, 1);
  const i = g.index.array;
  for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
  return forme(g, f.c);
};

export const OBJETS_COMMUNS = [
  {
    id: 'soda', nom: 'Soda', indice: 'Paille rayée', ou: 'main',
    formes: () => [
      forme(tour([[0, 0], [0.042, 0], [0.05, 0.06], [0.057, 0.126], [0, 0.126]], 20, 2), '#3E9FB5'),
      forme(fut(0.0555, 0.0515, 0.036, 20), '#FFF8EA', [0, 0.066, 0]),
      forme(fut(0.06, 0.06, 0.012), '#FFF8EA', [0, 0.13, 0]),
      ...[0, 1, 2, 3].map((i) => forme(fut(0.0075, 0.0075, 0.022, 8), i % 2 ? '#FFF8EA' : '#D9483F', [0.012 + i * 0.004, 0.147 + i * 0.021, 0], [0, 0, -0.18])),
    ],
    pose: [0, -0.05, 0.03],
  },
  {
    id: 'ballon', nom: 'Ballon', indice: 'Fête foraine', ou: 'main',
    formes: () => [
      forme(tube([[0, 0, 0], [-0.012, 0.16, 0.01], [0.01, 0.32, -0.005], [-0.06, 0.5, 0]], 0.0035), '#FFF3DC'),
      forme(tour([[0, 0], [0.03, 0.012], [0.094, 0.09], [0.106, 0.15], [0.076, 0.215], [0, 0.236]], 24), '#E4564B', [-0.06, 0.505, 0]),
      forme(boule(0.014, 8, 6), '#C2433A', [-0.06, 0.502, 0]),
      forme(boule(0.02), '#F6A79E', [-0.018, 0.68, 0.082], [0.4, 0.5, 0.4], [0.7, 1.3, 0.35]),
    ],
  },
  {
    id: 'clap', nom: 'Clap', indice: 'Silence, on tourne', ou: 'main',
    formes: () => {
      const rayer = (y, inc) => [
        forme(boite(0.19, 0.03, 0.018), '#FFF8EA', [0, y, 0], [0, 0, inc]),
        ...[-0.066, -0.014, 0.038, 0.086].map((x) => forme(boite(0.024, 0.0305, 0.0186), '#33302F', [x * Math.cos(inc), y + x * Math.sin(inc), 0], [0, 0, inc])),
      ];
      return [
        forme(boite(0.19, 0.12, 0.014), '#3B3A3C', [0, 0.05, 0]), ...rayer(0.126, 0), ...rayer(0.17, 0.26),
        ...[0.072, 0.044, 0.016].map((y, i) => forme(boite(0.15 - i * 0.03, 0.007, 0.016), '#E8E0CF', [-i * 0.015, y, 0])),
      ];
    },
    pose: [-0.03, 0, 0.03], tourne: [0, 0.2, 0.1],
  },
  {
    id: 'esquimau', nom: 'Esquimau', indice: 'Chocolat croquant', ou: 'main',
    formes: () => [
      forme(tige(0.011, 0.06), '#E5C48D', [0, 0.02, 0], [0, 0, 0], [1, 1, 0.5]),
      forme(tige(0.043, 0.066, 8, 18), '#6B3F28', [0, 0.115, 0], [0, 0, 0], [1, 1, 0.62]),
      forme(boule(0.03), '#FFF3DC', [0.03, 0.178, 0.004], [0, 0, 0.5], [1, 0.7, 0.7]),
      forme(boule(0.008, 6, 5), '#C98F55', [-0.018, 0.12, 0.024]), forme(boule(0.007, 6, 5), '#C98F55', [0.014, 0.096, 0.025]),
      forme(boule(0.007, 6, 5), '#C98F55', [-0.008, 0.16, 0.023]),
    ],
  },
  {
    id: 'lampe', nom: 'Lampe d’ouvreur', indice: 'Trouve ta place', ou: 'main',
    formes: () => [
      forme(tour([[0, 0], [0.021, 0.002], [0.022, 0.09], [0.024, 0.1], [0.04, 0.128], [0.041, 0.15], [0.034, 0.15]], 20, 2), '#4B5A68', [0, 0, -0.05], [1.2, 0, 0]),
      forme(anneau(0.0405, 0.005, 6, 20), '#F2BC3C', [0, 0.053, 0.087], [1.2 - PI / 2, 0, 0]),
      forme(boule(0.035), '#FFF2B8', [0, 0.052, 0.084], [1.2, 0, 0], [1, 0.4, 1]),
      forme(boule(0.009, 8, 6), '#D9483F', [0, 0.034, 0.0]),
    ],
  },
  {
    id: 'lunettes', nom: 'Lunettes rondes', indice: 'Monture écaille', ou: 'tete',
    formes: (e, branches) => [
      ...[-1, 1].flatMap((s) => [
        forme(anneau(0.053, 0.0075, 8, 26), '#6B4027', [s * 0.085 * e, 0, 0], [0, s * 0.3, 0]),
        branches && forme(tube([[s * 0.136 * e, 0.008, -0.018], [s * 0.2 * e, 0.012, -0.07], [s * 0.244 * e, 0.012, -0.17]], 0.006), '#6B4027'),
      ]),
      forme(tube([[-0.034 * e, 0.012, 0.014], [0, 0.022, 0.022], [0.034 * e, 0.012, 0.014]], 0.0065), '#6B4027'),
    ],
  },
  {
    id: 'lunettes3d', nom: 'Lunettes 3D', indice: 'Rouge et bleu', ou: 'tete',
    formes: (e, branches) => [
      ...[-1, 1].flatMap((s) => [
        forme(boite(0.128, 0.09, 0.01), '#FFF8EA', [s * 0.08 * e, 0, 0.004], [0, s * 0.3, 0]),
        forme(boite(0.092, 0.058, 0.013), s > 0 ? '#3FA6C9' : '#E4564B', [s * 0.081 * e, 0, 0.0055], [0, s * 0.3, 0]),
        branches && forme(tube([[s * 0.14 * e, 0.014, -0.016], [s * 0.2 * e, 0.014, -0.07], [s * 0.244 * e, 0.012, -0.17]], 0.007), '#FFF8EA'),
      ]),
      forme(boite(0.05, 0.036, 0.01), '#FFF8EA', [0, 0.016, 0.022]),
    ],
  },
  {
    id: 'echarpe', nom: 'Écharpe', indice: 'Tricot rayé', ou: 'torse',
    formes: () => {
      const l = [forme(anneau(0.105, 0.033, 10), '#D9604C', [0, 0.3, 0.004], couche, [1, 0.9, 0.95])];
      for (let i = 0; i < 5; i++) l.push(forme(boite(0.056, 0.031, 0.024), i % 2 ? '#FFF3DC' : '#D9604C', [0.05, 0.262 - i * 0.03, 0.133 + i * 0.0065], [-0.2, 0.22, 0.06]));
      for (const x of [-0.018, 0, 0.018]) l.push(forme(tige(0.005, 0.014), '#D9604C', [0.054 + x, 0.112, 0.166]));
      return l;
    },
  },
  {
    id: 'sac', nom: 'Sac à dos', indice: 'Toile et cuir', ou: 'torse',
    formes: () => {
      const bretelle = forme(tube([[0.075, 0.29, -0.08], [0.09, 0.308, 0.0], [0.098, 0.25, 0.116], [0.128, 0.14, 0.11], [0.13, 0.1, -0.03]], 0.011), '#8A5A35');
      return [
        forme(boule(0.105, 20, 14), '#5E8F6B', [0, 0.185, -0.185], [0, 0, 0], [1, 1.08, 0.62]),
        forme(boule(0.064), '#4C7858', [0, 0.14, -0.236], [0, 0, 0], [1.05, 0.72, 0.45]),
        forme(boule(0.1, 20, 10), '#C98B4E', [0, 0.25, -0.19], [-0.25, 0, 0], [0.98, 0.42, 0.68]),
        forme(tige(0.01, 0.03), '#8A5A35', [0, 0.215, -0.252], [0.2, 0, 0]),
        bretelle, miroir(bretelle),
      ];
    },
  },
  {
    id: 'photo', nom: 'Appareil photo', indice: 'Souvenirs', ou: 'torse',
    formes: () => {
      const l = laniere('#7A5232', 0.165);
      return [
        l, miroir(l),
        forme(boite(0.098, 0.062, 0.038), '#4A4648', [0, 0.14, 0.172]),
        forme(boite(0.0985, 0.02, 0.0385), '#D8D2C4', [0, 0.163, 0.172]),
        forme(fut(0.024, 0.026, 0.028), '#2F2C2E', [0, 0.137, 0.2], couche),
        forme(boule(0.018), '#8FC4D8', [0, 0.137, 0.211], [0, 0, 0], [1, 1, 0.35]),
        forme(fut(0.007, 0.007, 0.012, 10), '#D9483F', [0.034, 0.177, 0.172]),
      ];
    },
  },
];

const PORTE = Object.fromEntries(OBJETS_COMMUNS.map((o) => [o.id, o.ou]));
/** Où se porte un accessoire : 'main' par défaut. */
export const lieuObjet = (id) => PORTE[id] ?? 'main';

/** `yeux` : réglage des lunettes (écart, branches), selon l'espèce. */
export function objetCommun(id, { ecart = 1, branches = true } = {}) {
  const o = OBJETS_COMMUNS.find((q) => q.id === id);
  if (!o) return null;
  const m = fondre(o.formes(ecart, branches).filter(Boolean), { contour: 0.004 });
  if (o.pose) m.position.set(...o.pose);
  if (o.tourne) m.rotation.set(...o.tourne);
  m.name = `objet_${id}`;
  return m;
}
