/** Plan du port de Lazare : où l'on marche, et à quelle hauteur. Sans dessin, pour que `terrain.ts` puisse le lire. */

/** Le ponton prolonge le chemin de la fontaine ; il part du sable et finit dans le quai. */
export const PONTON = { x: 1.6, demi: 1, z0: 16.5, z1: 28.9 };
export const QUAI = { x0: -4.4, x1: 6.4, z0: 28.4, z1: 33.4, y: 0.34 };
/** Le bateau, amarré à l'est, la poupe vers le quai. `pont` : où l'on marche, à l'arrière. */
export const BATEAU = { x: 11.2, z: 31.3, y: 0.5, pont: { x0: 7.5, x1: 11, demi: 1.34 } };
export const PASSERELLE = { x0: 6.1, x1: 8, demi: 0.8 };
/** Où se tient Lazare, le mât à sa gauche. */
export const LAZARE = { x: 9.84, z: 30.62 };
export const MAT = { x: 10.24, z: 30.55 };

/** Où pêche Joseph : au bord du quai, à portée de voix de Lazare. */
export const JOSEPH = { x: 4.5, z: 32.92, dir: 0.18 };

/** Balancement du bateau, tenu par `port.ts`. */
export const houle = { y: 0, rx: 0, rz: 0 };

function lisse(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Le ponton monte doucement depuis le sable. */
export const hauteurPonton = (z: number): number => QUAI.y * lisse(PONTON.z0, 18.9, z);

const pontBateau = (x: number, z: number): number =>
  BATEAU.y + houle.y - houle.rx * (z - BATEAU.z) + houle.rz * (x - BATEAU.x);

/** Sur le ponton, le quai, la passerelle ou le bateau ? `m` : distance gardée avec le bord. */
export function surPort(x: number, z: number, m = 0): boolean {
  if (z < PONTON.z0) return false;
  if (Math.abs(x - PONTON.x) < PONTON.demi - m && z < PONTON.z1) return true;
  if (x > QUAI.x0 + m && x < QUAI.x1 - m && z > QUAI.z0 + m && z < QUAI.z1 - m) return true;
  const dz = Math.abs(z - BATEAU.z);
  if (x > PASSERELLE.x0 && x < PASSERELLE.x1 && dz < PASSERELLE.demi - m) return true;
  return x > BATEAU.pont.x0 + m && x < BATEAU.pont.x1 - m && dz < BATEAU.pont.demi - m;
}

/** Du côté de l'eau, au bord du ponton ou du quai : la direction du lancer, et le bord. Rien si l'on est trop loin. */
export function bordPeche(x: number, z: number): { dir: number; x: number; z: number } | null {
  if (z > 20 && z < QUAI.z0 - 0.5 && Math.abs(x - PONTON.x) < PONTON.demi) {
    const d = x - PONTON.x;
    if (Math.abs(d) < 0.3) return null;
    return { dir: (Math.sign(d) * Math.PI) / 2, x: PONTON.x + Math.sign(d) * PONTON.demi, z };
  }
  if (z > QUAI.z1 - 1 && z < QUAI.z1 && x > -1.7 && x < QUAI.x1 - 0.2) return { dir: 0, x, z: QUAI.z1 };
  return null;
}

/** Hauteur des planches sous les pieds. À n'appeler que si `surPort`. */
export function solPort(x: number, z: number): number {
  if (x <= QUAI.x1) return z < QUAI.z0 ? hauteurPonton(z) : QUAI.y;
  const u = Math.min(1, (x - QUAI.x1) / (PASSERELLE.x1 - 0.3 - QUAI.x1));
  return QUAI.y + (pontBateau(x, z) - QUAI.y) * u;
}
