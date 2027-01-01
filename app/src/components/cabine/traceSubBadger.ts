/**
 * Le logo du SubBadger™, l'invention d'Émile : des lettres d'un seul trait rond, comme sur une chaîne hi-fi des années 80.
 * Un seul tracé, pour la bulle (SVG) comme pour la 3D (canvas) : aucune police à charger.
 */
export const LOGO = { l: 452, h: 100, trait: 12 };
export const TONS_LOGO = { plaque: '#2c2230', sub: '#fff1cf', badger: '#ff9b3d', onde: '#35c3b4' };

const ROND = 'M0 46a16 16 0 1 0 32 0a16 16 0 1 0 -32 0';
type Lettre = { x: number; d: string; ton: keyof typeof TONS_LOGO };
const sub: [number, string][] = [
  [0, 'M29 16C25 5 3 5 3 20C3 35 30 32 30 48C30 65 4 66 0 53'],
  [47, 'M0 30V46A16 16 0 0 0 32 46V30M32 46V62'],
  [98, `M0 8V62${ROND}`],
];
const badger: [number, string][] = [
  [150, 'M0 8V62H18A14 14 0 0 0 18 34H0M0 8H15A13 13 0 0 1 15 34'],
  [200, `${ROND}M32 30V62`],
  [250, `${ROND}M32 8V62`],
  [300, `${ROND}M32 30V66A15 15 0 0 1 5 74`],
  [350, 'M1 46H32A16 16 0 1 0 26 58'],
  [400, 'M0 30V62M0 46A15 15 0 0 1 17 30'],
];
export const LETTRES: Lettre[] = [
  ...sub.map(([x, d]) => ({ x, d, ton: 'sub' as const })),
  ...badger.map(([x, d]) => ({ x, d, ton: 'badger' as const })),
];
/** Le ™, en traits fins, et l'onde de basse sous « Sub ». */
export const MARQUE = 'M424 10h11M429.500 10v13M439 23V10l5 7l5 -7v13';
export const ONDE = 'M0 82c8 -11 16 -11 24 0s16 11 24 0s16 -11 24 0s16 11 24 0s16 -11 24 0s16 11 24 0';

/** Dessine le logo, centré en (x, y), sur `l` pixels de large. `encre` : tout d'une couleur, pour un plan. */
export function dessinerLogo(c: CanvasRenderingContext2D, x: number, y: number, l: number, encre?: string) {
  c.save();
  c.translate(x, y);
  c.scale(l / LOGO.l, l / LOGO.l);
  c.translate(-LOGO.l / 2, -LOGO.h / 2);
  c.lineCap = c.lineJoin = 'round';
  c.lineWidth = LOGO.trait;
  for (const q of LETTRES) {
    c.save();
    c.translate(q.x + 6, 4);
    c.strokeStyle = encre ?? TONS_LOGO[q.ton];
    c.stroke(new Path2D(q.d));
    c.restore();
  }
  c.lineWidth = 3.2;
  c.strokeStyle = encre ?? TONS_LOGO.sub;
  c.stroke(new Path2D(MARQUE));
  c.lineWidth = 5;
  c.strokeStyle = encre ?? TONS_LOGO.onde;
  c.stroke(new Path2D(ONDE));
  c.restore();
}
