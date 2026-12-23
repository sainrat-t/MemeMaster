/**
 * Le liège du tableau : des grains et des creux dessinés en code, toujours les mêmes.
 * Ils servent de repères : sans eux, on ne voit pas bouger un tableau vide.
 * Deux motifs de tailles différentes se superposent, pour que la répétition ne se voie pas.
 */
type Alea = () => number;

function graine(n: number): Alea {
  let a = n;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n1 = (v: number) => v.toFixed(1);

/** Un éclat de liège : un petit polygone irrégulier, plus long que large. */
function eclat(r: Alea, x: number, y: number, rayon: number, plat: number): string {
  const nb = 5 + Math.floor(r() * 3);
  const tour = r() * Math.PI;
  let d = '';
  for (let i = 0; i < nb; i++) {
    const a = ((i + r() * 0.5) / nb) * Math.PI * 2;
    const c = rayon * (0.65 + r() * 0.55);
    const u = Math.cos(a) * c;
    const v = Math.sin(a) * c * plat;
    d += `${i ? 'L' : 'M'}${n1(x + u * Math.cos(tour) - v * Math.sin(tour))} ${n1(y + u * Math.sin(tour) + v * Math.cos(tour))}`;
  }
  return `${d}Z`;
}

interface Couche {
  nb: number;
  tons: string[];
  /** Rayon mini, puis ce qui s'y ajoute (les petits sont les plus nombreux). */
  rayon: [number, number];
  /** 1 : rond ; 0,3 : une fente. */
  plat: [number, number];
  /** Un creux : son bord du bas accroche la lumière. */
  creux?: string;
}

/** Un motif qui se raccorde : ce qui dépasse d'un bord est redessiné, à l'identique, de l'autre côté. */
function motif(l: number, h: number, r: Alea, couches: Couche[]): string {
  let corps = '';
  for (const c of couches) {
    const traces = c.tons.map(() => '');
    let lumiere = '';
    for (let i = 0; i < c.nb; i++) {
      const [x, y, g] = [r() * l, r() * h, Math.floor(r() * 1e9)];
      const rayon = c.rayon[0] + r() ** 2.5 * c.rayon[1];
      const plat = c.plat[0] + r() * (c.plat[1] - c.plat[0]);
      const ton = Math.floor(r() * traces.length);
      const m = rayon * 1.3 + 2;
      for (const px of [x - l, x, x + l]) {
        for (const py of [y - h, y, y + h]) {
          if (px < -m || px > l + m || py < -m || py > h + m) continue;
          traces[ton] += eclat(graine(g), px, py, rayon, plat);
          if (c.creux) lumiere += eclat(graine(g), px, py + 1.4, rayon, plat);
        }
      }
    }
    if (c.creux) corps += `<path fill="${c.creux}" d="${lumiere}"/>`;
    corps += traces.map((d, i) => `<path fill="${c.tons[i]}" d="${d}"/>`).join('');
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${l}" height="${h}" viewBox="0 0 ${l} ${h}">${corps}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/** Le grain serré, peu contrasté. */
const GRAIN = motif(311, 283, graine(22), [
  { nb: 330, tons: ['#d2a067', '#dfb27c', '#cd995f'], rayon: [3, 7], plat: [0.5, 0.95] },
  { nb: 260, tons: ['#c48e55', '#e6bf8b', '#ba8149'], rayon: [1.2, 2.6], plat: [0.4, 0.9] },
]);

/** Les aspérités, plus rares : ce sont elles qu'on suit des yeux quand le tableau bouge. */
const ASPERITES = motif(827, 709, graine(7), [
  { nb: 60, tons: ['#c08a52', '#e8c592', '#c9955b'], rayon: [6, 9], plat: [0.45, 0.8] },
  { nb: 75, tons: ['#9a683c', '#8a5a33'], rayon: [2, 5], plat: [0.25, 0.6], creux: '#efd0a1' },
]);

export const FOND_LIEGE = `${ASPERITES}, ${GRAIN}`;
