/**
 * Lot de géométries : fusionne tout un décor en un seul mesh à couleurs de sommets.
 * Un bâtiment entier coûte ainsi un appel de rendu, plus un pour son contour brun.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DECLARATION_TROU, courber, uniformsCourbure } from './courbure';

export type Couleur = string | [bas: string, haut: string];

export interface Pose {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
  s?: number;
}

const _e = new THREE.Euler();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

export function matrice(p: Pose = {}): THREE.Matrix4 {
  const k = p.s ?? 1;
  _e.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
  _q.setFromEuler(_e);
  _p.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
  _s.set(k * (p.sx ?? 1), k * (p.sy ?? 1), k * (p.sz ?? 1));
  return new THREE.Matrix4().compose(_p.clone(), _q.clone(), _s.clone());
}

const cacheGeo = new Map<string, THREE.BufferGeometry>();
function memo(cle: string, creer: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = cacheGeo.get(cle);
  if (!g) {
    g = creer();
    cacheGeo.set(cle, g);
  }
  return g;
}

/** Formes de base, partagées et toujours arrondies. */
export const forme = {
  boite: (l: number, h: number, p: number, r = 0.06, seg = 2) => {
    const rayon = Math.min(r, l / 2.01, h / 2.01, p / 2.01);
    return memo(`b${l}|${h}|${p}|${rayon}|${seg}`, () => new RoundedBoxGeometry(l, h, p, seg, rayon));
  },
  cylindre: (rh: number, rb: number, h: number, seg = 14) =>
    memo(`c${rh}|${rb}|${h}|${seg}`, () => new THREE.CylinderGeometry(rh, rb, h, seg, 1)),
  sphere: (r: number, seg = 14) =>
    memo(`s${r}|${seg}`, () => new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7)))),
  tore: (r: number, t: number, seg = 24, arc = Math.PI * 2) =>
    memo(`t${r}|${t}|${seg}|${arc}`, () => new THREE.TorusGeometry(r, t, 8, seg, arc)),
  disque: (r: number, seg = 28) => memo(`d${r}|${seg}`, () => new THREE.CircleGeometry(r, seg)),
  plan: (l: number, h: number) => memo(`p${l}|${h}`, () => new THREE.PlaneGeometry(l, h)),
  /** Panneau en arche, posé sur sa base, épaisseur centrée en z. */
  arche: (l: number, hDroite: number, ep: number, hArc = l / 2) =>
    memo(`a${l}|${hDroite}|${ep}|${hArc}`, () => {
      const s = new THREE.Shape();
      s.moveTo(-l / 2, 0);
      s.lineTo(l / 2, 0);
      s.lineTo(l / 2, hDroite);
      s.absellipse(0, hDroite, l / 2, hArc, 0, Math.PI, false, 0);
      s.lineTo(-l / 2, 0);
      const b = Math.min(0.03, ep * 0.3);
      const g = new THREE.ExtrudeGeometry(s, {
        depth: ep - b * 2,
        bevelEnabled: true,
        bevelThickness: b,
        bevelSize: b,
        bevelSegments: 2,
        curveSegments: 16,
      });
      g.translate(0, 0, -ep / 2 + b);
      return g;
    }),
  /** Pignon triangulaire aux angles adoucis, posé sur sa base. */
  pignon: (l: number, h: number, ep: number) =>
    memo(`g${l}|${h}|${ep}`, () => {
      const s = new THREE.Shape();
      s.moveTo(-l / 2, 0);
      s.lineTo(l / 2, 0);
      s.lineTo(0, h);
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false });
      g.translate(0, 0, -ep / 2);
      return g;
    }),
};

export class Lot {
  private readonly tampon: {
    pos: number[];
    nor: number[];
    col: number[];
    idx: number[];
    n: number;
  };
  private readonly parent: THREE.Matrix4;

  constructor(parent = new THREE.Matrix4(), tampon?: Lot['tampon']) {
    this.parent = parent;
    this.tampon = tampon ?? { pos: [], nor: [], col: [], idx: [], n: 0 };
  }

  /** Repère local : ce qui y est ajouté part dans le même mesh. */
  repere(p: Pose): Lot {
    return new Lot(this.parent.clone().multiply(matrice(p)), this.tampon);
  }

  ajoute(geo: THREE.BufferGeometry, couleur: Couleur, p: Pose = {}): this {
    const m = this.parent.clone().multiply(matrice(p));
    const nm = new THREE.Matrix3().getNormalMatrix(m);
    const P = geo.getAttribute('position');
    const N = geo.getAttribute('normal');
    const t = this.tampon;
    const degrade = Array.isArray(couleur);
    const c0 = new THREE.Color(degrade ? couleur[0] : couleur);
    const c1 = new THREE.Color(degrade ? couleur[1] : couleur);
    geo.computeBoundingBox();
    const y0 = geo.boundingBox!.min.y;
    const dy = Math.max(1e-4, geo.boundingBox!.max.y - y0);
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i);
      c.copy(c0);
      if (degrade) c.lerp(c1, (v.y - y0) / dy);
      v.applyMatrix4(m);
      t.pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
      t.nor.push(v.x, v.y, v.z);
      t.col.push(c.r, c.g, c.b);
    }
    // Une échelle négative retourne les faces.
    const inverse = m.determinant() < 0;
    const I = geo.getIndex();
    const nb = I ? I.count : P.count;
    for (let i = 0; i < nb; i += 3) {
      const a = I ? I.getX(i) : i;
      const b = I ? I.getX(i + 1) : i + 1;
      const d = I ? I.getX(i + 2) : i + 2;
      if (inverse) t.idx.push(t.n + a, t.n + d, t.n + b);
      else t.idx.push(t.n + a, t.n + b, t.n + d);
    }
    t.n += P.count;
    return this;
  }

  get vide(): boolean {
    return this.tampon.n === 0;
  }

  geometrie(): THREE.BufferGeometry {
    const t = this.tampon;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(t.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(t.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(t.col, 3));
    g.setIndex(t.n > 65535 ? new THREE.Uint32BufferAttribute(t.idx, 1) : new THREE.Uint16BufferAttribute(t.idx, 1));
    return g;
  }

  mesh(
    mat: THREE.Material,
    { contour = 0, ombre = true, recoit = true }: { contour?: number; ombre?: boolean; recoit?: boolean } = {},
  ): THREE.Group {
    const groupe = new THREE.Group();
    const geo = this.geometrie();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = ombre;
    m.receiveShadow = recoit;
    m.frustumCulled = false;
    groupe.add(m);
    if (contour > 0) {
      const c = new THREE.Mesh(geo, materiauContour(contour));
      c.frustumCulled = false;
      groupe.add(c);
    }
    return groupe;
  }
}

/** Contour brun chaud, même principe et même couleur que celui des villageois. */
export function materiauContour(epaisseur: number): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...uniformsCourbure,
      uCouleur: { value: new THREE.Color('#543728') },
      uEp: { value: epaisseur },
    },
    vertexShader: /* glsl */ `
      uniform float uCourbure; uniform float uCentreZ; uniform float uEp;
      varying vec3 vPosMonde; varying float vProf;
      void main() {
        vec4 p = vec4(position + normalize(normal) * uEp, 1.0);
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        p = modelMatrix * p;
        vPosMonde = p.xyz;
        float dz = p.z - uCentreZ;
        p.y -= uCourbure * dz * dz;
        vec4 mv = viewMatrix * p;
        vProf = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${DECLARATION_TROU}
      uniform vec3 uCouleur;
      void main() {
        decouperAvec(0.57, 0.72, 0.15, 0.55);
        gl_FragColor = vec4(uCouleur, 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.BackSide,
  });
  m.userData.courbe = true;
  return m;
}

export function materiauLot(vent = 0): THREE.MeshLambertMaterial {
  return courber(new THREE.MeshLambertMaterial({ vertexColors: true }), { vent, trou: true });
}

/** Suite pseudo-aléatoire reproductible : le village est identique à chaque lancement. */
export function hasard(graine: number): () => number {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
