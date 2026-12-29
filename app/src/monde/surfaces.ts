/** Ce que le joueur a sous les pattes : décide du bruit de ses pas (`poc/bruitsDePas.js`). */
import type { Tracés } from './terrain';
import { bordSable, surPont } from './terrain';
import { surPort } from './portPlan';

export type Surface = 'gravier' | 'herbe' | 'sable' | 'bois' | 'ponton' | 'moquette' | 'pierre';

/** Tapis posé sur le sol d'une pièce : rond (`r`) ou droit (`l` × `p`), centré en x, z. */
export type Tapis = { x: number; z: number } & ({ r: number } | { l: number; p: number });

/** Une pièce : son sol, et de la moquette sur chaque tapis. */
export function surfacePiece(sol: Surface, tapis: Tapis[]) {
  const dessus = (t: Tapis, x: number, z: number) =>
    'r' in t ? Math.hypot(x - t.x, z - t.z) < t.r : Math.abs(x - t.x) < t.l / 2 && Math.abs(z - t.z) < t.p / 2;
  return (x: number, z: number): Surface => (tapis.some((t) => dessus(t, x, z)) ? 'moquette' : sol);
}

/** Le chemin tel que `texMasque` le dessine : ses virages sont arrondis, il ne passe pas par les points. */
function arrondir(pts: [number, number][]): [number, number][] {
  const ligne: [number, number][] = [pts[0]];
  const milieu = (i: number) => [(pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2];
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, az] = milieu(i);
    const [bx, bz] = milieu(i + 1);
    const [cx, cz] = pts[i];
    for (let k = 0; k <= 4; k++) {
      const u = k / 4;
      const v = 1 - u;
      ligne.push([v * v * ax + 2 * u * v * cx + u * u * bx, v * v * az + 2 * u * v * cz + u * u * bz]);
    }
  }
  ligne.push(pts[pts.length - 1]);
  return ligne;
}

/** Le village, dans l'ordre où les sols se recouvrent à l'écran : planches, pavés, chemins, sable, herbe. */
export function surfaceVillage(tr: Tracés) {
  const chemins = tr.chemins.map((c) => ({ demi: c.larg / 2, pts: arrondir(c.pts) }));
  const surChemin = (x: number, z: number) =>
    chemins.some(({ demi, pts }) =>
      pts.some(([bx, bz], i) => {
        if (!i) return false;
        const [ax, az] = pts[i - 1];
        const u = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
        return Math.hypot(x - ax - u * (bx - ax), z - az - u * (bz - az)) < demi;
      }),
    );
  return (x: number, z: number): Surface => {
    if (surPort(x, z) || surPont(x, z)) return 'ponton';
    if (tr.places.some((p) => Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) < 1)) return 'pierre';
    if (surChemin(x, z)) return 'gravier';
    return z > bordSable(x) ? 'sable' : 'herbe';
  };
}
