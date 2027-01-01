/** La géométrie d'un colis : profil étiré, arêtes arrondies, une matière par facette et son dessin posé à plat. */
import * as THREE from 'three';
import { QUARTS, versColis, type Forme } from './formes';

type V2 = readonly [number, number];
/** Point du contour : base, sens où elle s'écarte, normale. */
interface P {
  q: V2;
  m: V2;
  n: V2;
}

const plus = (q: V2, m: V2, d: number): V2 => [q[0] + m[0] * d, q[1] + m[1] * d];
const demiNormale = (a: V2, b: V2, t: number): V2 => {
  const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const k = Math.hypot(x, y);
  return [x / k, y / k];
};

/** Les côtés du profil, chacun avec sa moitié d'arrondi à chaque bout. `r` : rayon des coins. */
function contours(profil: readonly V2[], r: number, rond?: number): P[][] {
  if (rond) {
    const pas = 9;
    return Array.from({ length: QUARTS }, (_, i) =>
      Array.from({ length: pas + 1 }, (_, k): P => {
        const a = ((i - 0.5 + k / pas) * Math.PI * 2) / QUARTS;
        const n: V2 = [Math.cos(a), Math.sin(a)];
        return { q: [n[0] * (rond - r), n[1] * (rond - r)], m: n, n };
      }),
    );
  }
  const N = profil.length;
  const normales = profil.map((p, i): V2 => {
    const s = profil[(i + 1) % N];
    const l = Math.hypot(s[0] - p[0], s[1] - p[1]);
    return [(s[1] - p[1]) / l, -(s[0] - p[0]) / l];
  });
  // Coin entre le côté i - 1 et le côté i
  const coins = profil.map((p, i) => {
    const [a, b] = [normales[(i + N - 1) % N], normales[i]];
    const k = 1 + a[0] * b[0] + a[1] * b[1];
    const m: V2 = [(a[0] + b[0]) / k, (a[1] + b[1]) / k];
    return { a, b, m, q: plus(p, m, -r), saillant: a[0] * b[1] - a[1] * b[0] > 0 };
  });
  const pas = 3;
  return normales.map((n, i) => {
    const [d, f] = [coins[i], coins[(i + 1) % N]];
    const debut: P[] = d.saillant
      ? Array.from({ length: pas + 1 }, (_, k) => demiNormale(d.a, d.b, 0.5 + (k / pas) * 0.5)).map((v) => ({ q: d.q, m: v, n: v }))
      : [{ q: d.q, m: d.m, n }];
    const fin: P[] = f.saillant
      ? Array.from({ length: pas + 1 }, (_, k) => demiNormale(f.a, f.b, (k / pas) * 0.5)).map((v) => ({ q: f.q, m: v, n: v }))
      : [{ q: f.q, m: f.m, n }];
    return [...debut, ...fin];
  });
}

/** Volume étiré. `coin` arrondit le profil, `bord` les deux bouts. Un groupe par côté, puis un par bout. */
export function etirer(axe: Forme['axe'], long: number, profil: readonly V2[], coin: number, bord: number, rond?: number, facettes?: Forme['facettes'], decale = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const g = new THREE.BufferGeometry();
  const cotes = contours(profil, coin, rond);
  const q = Math.PI / 8;
  const [arriere, flanc, avant] = [[-4, -3, -2], [-2, -1, -0.0001, 0.0001, 1, 2], [2, 3, 4]];

  type S = { p: [number, number, number]; n: [number, number, number] };
  let f = 0;
  const pousser = (x: S) => {
    pos.push(...x.p);
    nor.push(...x.n);
    const F = facettes?.[f];
    if (!F) return void uv.push(0, 0);
    const d = [x.p[0] - F.c[0], x.p[1] - F.c[1], x.p[2] - F.c[2]];
    let a = d[0] * F.u[0] + d[1] * F.u[1] + d[2] * F.u[2];
    let b = d[0] * F.v[0] + d[1] * F.v[1] + d[2] * F.v[2];
    // Sur un rond, le dessin suit la paroi au lieu d'être projeté
    if (F.courbe) {
      const an = Math.asin(Math.max(-1, Math.min(1, x.n[0] * F.u[0] + x.n[1] * F.u[1] + x.n[2] * F.u[2])));
      const bn = Math.asin(Math.max(-1, Math.min(1, x.n[0] * F.v[0] + x.n[1] * F.v[1] + x.n[2] * F.v[2])));
      if (F.l < F.h) a = an * rond!;
      else b = bn * rond!;
    }
    uv.push(a / F.l + 0.5, b / F.h + 0.5);
  };
  const point = (c: P, st: number): S => {
    const a = st * q;
    const [co, si] = [Math.cos(a), Math.sin(a)];
    const [x, y] = plus(c.q, c.m, coin - bord + bord * co);
    return {
      p: versColis(axe, x, y, Math.sign(st) * (long / 2 - bord) + bord * si + decale),
      n: versColis(axe, c.n[0] * co, c.n[1] * co, si),
    };
  };
  const bande = (cote: P[], etapes: number[]) => {
    for (let i = 0; i + 1 < cote.length; i++) {
      for (let k = 0; k + 1 < etapes.length; k++) {
        const [a, b, c, d] = [point(cote[i], etapes[k]), point(cote[i + 1], etapes[k]), point(cote[i + 1], etapes[k + 1]), point(cote[i], etapes[k + 1])];
        for (const s of [a, b, c, a, c, d]) pousser(s);
      }
    }
  };
  const groupe = (faire: () => void) => {
    const debut = pos.length / 3;
    faire();
    g.addGroup(debut, pos.length / 3 - debut, f++);
  };

  for (const cote of cotes) groupe(() => bande(cote, flanc));
  for (const s of [1, -1]) {
    groupe(() => {
      for (const cote of cotes) bande(cote, s > 0 ? avant : arriere);
      const bout = cotes.flatMap((c) => c.map((p) => plus(p.q, p.m, coin - bord))).filter((p, i, l) => {
        const o = l[(i + 1) % l.length];
        return Math.hypot(p[0] - o[0], p[1] - o[1]) > 1e-5;
      });
      const n = versColis(axe, 0, 0, s);
      for (const t of THREE.ShapeUtils.triangulateShape(bout.map((p) => new THREE.Vector2(...p)), [])) {
        for (const i of s > 0 ? t : [...t].reverse()) pousser({ p: versColis(axe, bout[i][0], bout[i][1], (s * long) / 2 + decale), n });
      }
    });
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Enveloppe d'un profil : le chemin d'une ficelle tendue, qui saute les creux. */
export function enveloppe(pts: readonly V2[]): V2[] {
  const l = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const moitie = (s: V2[]) => {
    const h: V2[] = [];
    for (const p of s) {
      while (h.length > 1) {
        const [a, b] = [h[h.length - 2], h[h.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 1e-9) break;
        h.pop();
      }
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...moitie(l), ...moitie(l.reverse())];
}

/** Le même profil, écarté de `e`. */
export function elargir(profil: readonly V2[], e: number): V2[] {
  const N = profil.length;
  const normale = (i: number): V2 => {
    const [p, s] = [profil[(i + N) % N], profil[(i + 1 + N) % N]];
    const l = Math.hypot(s[0] - p[0], s[1] - p[1]);
    return [(s[1] - p[1]) / l, -(s[0] - p[0]) / l];
  };
  return profil.map((p, i) => {
    const [a, b] = [normale(i - 1), normale(i)];
    const k = 1 + a[0] * b[0] + a[1] * b[1];
    return plus(p, [(a[0] + b[0]) / k, (a[1] + b[1]) / k], e);
  });
}
