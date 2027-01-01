/** Terrain du village : relief, chemins, rivière, falaises, mer. Coordonnées : x est, z sud, 1 unité = un villageois. */
import * as THREE from 'three';
import { courber, uniformsCourbure } from './courbure';
import { Lot, forme, hasard, materiauLot } from './lot';
import { solPort, surPort } from './portPlan';

export const LIMITES = { x0: -18.4, x1: 18.4, z0: -13.2, z1: 19.6 };
const DEMI_RIVIERE = 1.05;
const CASCADE_Z = -14.0;

/** Axe de la rivière : elle tombe de la falaise nord et rejoint la mer. */
export function axeRiviere(z: number): number {
  return -6.5 + Math.sin(z * 0.21 + 0.6) * 0.75 + Math.max(0, z - 12) * 0.16;
}

const CASCADE_X = axeRiviere(-13.6);

/** Légère sinuosité du ruisseau sur le plateau au-dessus de la cascade (`rec` = distance au nord de la falaise). */
function axeCascade(rec: number): number {
  return CASCADE_X + Math.sin(Math.max(0, rec - 1.2) * 0.22) * 0.6;
}

export const PONTS = [
  { z: -2.2, larg: 1.9 },
  { z: 9.4, larg: 1.9 },
].map((p) => ({ ...p, x: axeRiviere(p.z), long: 3.9 }));

function lisse(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export function bordMer(x: number): number {
  return 18.6 + Math.sin(x * 0.32) * 0.55 + Math.sin(x * 0.81 + 1.3) * 0.22;
}

/** Où commence le sable de la plage. */
export const bordSable = (x: number): number => bordMer(x) - 4.1 + Math.sin(x * 0.7) * 0.3;

function smin(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Hauteur du terrain nu (0 = niveau du village, négatif sous l'eau). */
export function relief(x: number, z: number): number {
  const bm = bordMer(x);
  const emb = lisse(bm - 4.2, bm + 0.4, z);
  const demiRiv = DEMI_RIVIERE * (1 + 0.52 * emb * emb);
  const dr = Math.abs(x - axeRiviere(z));
  const riv = -0.75 * (1 - lisse(demiRiv * 0.55, demiRiv * 1.3, dr));
  const db = Math.hypot((x - CASCADE_X) * 0.92, (z + 13.6) * 0.95);
  const bassin = -0.82 * (1 - lisse(0.85, 1.65, db));
  const mer = -0.12 * lisse(bm - 4.4, bm - 0.6, z) - 0.9 * lisse(bm - 0.4, bm + 3.5, z);
  return Math.min(bassin, smin(riv, mer, 0.24));
}

export function surPont(x: number, z: number): (typeof PONTS)[number] | null {
  for (const p of PONTS)
    if (Math.abs(x - p.x) < p.long / 2 + 0.1 && Math.abs(z - p.z) < p.larg / 2) return p;
  return null;
}

/** Hauteur où posent les pieds, ponts et port compris. */
export function sol(x: number, z: number): number {
  if (surPort(x, z)) return solPort(x, z);
  const p = surPont(x, z);
  if (p) {
    const u = (x - p.x) / (p.long / 2);
    return Math.max(0, 0.42 * (1 - u * u));
  }
  return relief(x, z);
}

export function dansLeau(x: number, z: number): boolean {
  if (surPort(x, z)) return !surPort(x, z, 0.28);
  if (surPont(x, z)) return Math.abs(z - surPont(x, z)!.z) > surPont(x, z)!.larg / 2 - 0.28;
  const bm = bordMer(x);
  const emb = lisse(bm - 4.2, bm + 0.4, z);
  const demiRiv = DEMI_RIVIERE * (1 + 0.48 * emb * emb);
  if (Math.abs(x - axeRiviere(z)) < demiRiv + 0.22) return true;
  if (Math.hypot((x - CASCADE_X) * 0.92, (z + 13.6) * 0.95) < 1.56) return true;
  return z > bm - 0.25;
}

// ---------------------------------------------------------------------------
// Textures dessinées
// ---------------------------------------------------------------------------
function toile(l: number, h: number, dessin: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = l;
  cv.height = h;
  dessin(cv.getContext('2d')!);
  return cv;
}

function texture(cv: HTMLCanvasElement, srgb = true, repete = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repete) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** Dessine une forme 9 fois pour que le motif se raccorde. */
function raccord(c: CanvasRenderingContext2D, S: number, x: number, y: number, f: () => void) {
  for (const ox of [-S, 0, S])
    for (const oy of [-S, 0, S]) {
      c.save();
      c.translate(x + ox, y + oy);
      f();
      c.restore();
    }
}

function texHerbe() {
  const S = 512;
  const r = hasard(11);
  return texture(
    toile(S, S, (c) => {
      c.fillStyle = '#86c65a';
      c.fillRect(0, 0, S, S);
      // Touffes en feuille de trèfle, ton sur ton
      const tons = ['#7dbd53', '#8fce62', '#79b950', '#94d268'];
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++) {
          const x = (i + (j % 2) * 0.5) * 64 + (r() - 0.5) * 22;
          const y = j * 64 + (r() - 0.5) * 22;
          const a = r() * 6.28;
          const k = 9 + r() * 5;
          const ton = tons[Math.floor(r() * tons.length)];
          raccord(c, S, x, y, () => {
            c.rotate(a);
            c.fillStyle = ton;
            for (let n = 0; n < 3; n++) {
              c.rotate((Math.PI * 2) / 3);
              c.beginPath();
              c.ellipse(0, k * 0.8, k * 0.5, k * 0.78, 0, 0, 7);
              c.fill();
            }
          });
        }
    }),
  );
}

function texTerre() {
  const S = 256;
  const r = hasard(23);
  return texture(
    toile(S, S, (c) => {
      c.fillStyle = '#e2c288';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 70; i++) {
        const x = r() * S;
        const y = r() * S;
        const k = 2 + r() * 5;
        const ton = ['#d6b378', '#ebcf9b', '#cfaa6d'][Math.floor(r() * 3)];
        raccord(c, S, x, y, () => {
          c.fillStyle = ton;
          c.beginPath();
          c.ellipse(0, 0, k, k * 0.65, 0, 0, 7);
          c.fill();
        });
      }
    }),
  );
}

function texSable() {
  const S = 256;
  const r = hasard(31);
  return texture(
    toile(S, S, (c) => {
      c.fillStyle = '#f5e6bd';
      c.fillRect(0, 0, S, S);
      for (let i = 0; i < 120; i++) {
        const x = r() * S;
        const y = r() * S;
        const k = 1 + r() * 2.2;
        const ton = ['#ead6a4', '#fff3d3', '#e2cb95'][Math.floor(r() * 3)];
        raccord(c, S, x, y, () => {
          c.fillStyle = ton;
          c.beginPath();
          c.arc(0, 0, k, 0, 7);
          c.fill();
        });
      }
    }),
  );
}

function texPaves() {
  const S = 512;
  const r = hasard(47);
  return texture(
    toile(S, S, (c) => {
      c.fillStyle = '#c9ad86';
      c.fillRect(0, 0, S, S);
      const h = S / 8;
      const tons = ['#eddcbd', '#e6d1ac', '#f3e6cc', '#dfc79f', '#ead3b4'];
      for (let j = 0; j < 8; j++) {
        const dec = (j % 2) * 42;
        for (let i = 0; i < 6; i++) {
          const l = S / 6;
          const x = i * l + dec + l / 2;
          const y = j * h + h / 2;
          const ton = tons[Math.floor(r() * tons.length)];
          const ww = l - 8 - r() * 5;
          const hh = h - 8 - r() * 4;
          const rot = (r() - 0.5) * 0.05;
          raccord(c, S, x, y, () => {
            c.rotate(rot);
            c.fillStyle = 'rgba(120,88,58,.28)';
            c.beginPath();
            c.roundRect(-ww / 2, -hh / 2 + 4, ww, hh, 16);
            c.fill();
            c.fillStyle = ton;
            c.beginPath();
            c.roundRect(-ww / 2, -hh / 2, ww, hh, 16);
            c.fill();
          });
        }
      }
    }),
  );
}

/** Étendue couverte par le masque des sols. */
const M = { x0: -24, z0: -18, t: 48 };
const MASQUE_PX = 1024;

export interface Tracés {
  chemins: { pts: [number, number][]; larg: number }[];
  places: { x: number; z: number; rx: number; rz: number }[];
}

function texMasque(tr: Tracés) {
  const k = MASQUE_PX / M.t;
  const X = (x: number) => (x - M.x0) * k;
  const Z = (z: number) => (z - M.z0) * k;
  const cv = toile(MASQUE_PX, MASQUE_PX, (c) => {
    c.fillStyle = '#000';
    c.fillRect(0, 0, MASQUE_PX, MASQUE_PX);
    c.globalCompositeOperation = 'lighter';
    c.filter = 'blur(5px)';
    c.lineCap = c.lineJoin = 'round';
    // Rouge : terre
    c.strokeStyle = '#f00';
    for (const ch of tr.chemins) {
      c.lineWidth = ch.larg * k;
      c.beginPath();
      ch.pts.forEach(([x, z], i) => {
        if (i === 0) c.moveTo(X(x), Z(z));
        else {
          const [px, pz] = ch.pts[i - 1];
          c.quadraticCurveTo(X(px), Z(pz), X((px + x) / 2), Z((pz + z) / 2));
          if (i === ch.pts.length - 1) c.lineTo(X(x), Z(z));
        }
      });
      c.stroke();
    }
    // Vert : pavés
    c.fillStyle = '#0f0';
    for (const p of tr.places) {
      c.beginPath();
      c.ellipse(X(p.x), Z(p.z), p.rx * k, p.rz * k, 0, 0, 7);
      c.fill();
    }
    // Bleu : sable
    c.fillStyle = '#00f';
    c.beginPath();
    c.moveTo(0, MASQUE_PX);
    for (let x = M.x0; x <= M.x0 + M.t; x += 0.5) c.lineTo(X(x), Z(bordSable(x)));
    c.lineTo(MASQUE_PX, MASQUE_PX);
    c.fill();
  });
  return texture(cv, false, false);
}

export function creerSol(tr: Tracés): THREE.Mesh {
  const l = 44;
  const p = 46;
  const geo = new THREE.PlaneGeometry(l, p, l * 3, p * 2);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 3);
  const P = geo.getAttribute('position');
  for (let i = 0; i < P.count; i++) P.setY(i, relief(P.getX(i), P.getZ(i)));
  geo.computeVertexNormals();

  const mat = new THREE.MeshLambertMaterial();
  const u = {
    tHerbe: { value: texHerbe() },
    tTerre: { value: texTerre() },
    tSable: { value: texSable() },
    tPaves: { value: texPaves() },
    tMasque: { value: texMasque(tr) },
  };
  mat.userData.cle = 'sol';
  mat.userData.textures = Object.values(u).map((v) => v.value);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = `varying vec3 vMonde;\n${sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vMonde = position;',
    )}`;
    sh.fragmentShader = `
      varying vec3 vMonde;
      uniform sampler2D tHerbe, tTerre, tSable, tPaves, tMasque;
      ${sh.fragmentShader.replace(
        '#include <map_fragment>',
        /* glsl */ `
        vec2 uvM = vec2((vMonde.x - ${M.x0.toFixed(1)}) / ${M.t.toFixed(1)}, 1.0 - (vMonde.z - ${M.z0.toFixed(1)}) / ${M.t.toFixed(1)});
        vec4 mq = texture2D(tMasque, uvM);
        // Bords festonnés, comme découpés à la main
        float fest = (sin(vMonde.x * 5.1 + sin(vMonde.z * 3.3)) + sin(vMonde.z * 5.7 + vMonde.x)) * 0.055;
        vec3 herbe = texture2D(tHerbe, vMonde.xz / 5.2).rgb;
        float grand = sin(vMonde.x * 0.31 + 1.0) * sin(vMonde.z * 0.27);
        herbe *= 1.0 + grand * 0.05;
        vec3 col = herbe;
        float s = smoothstep(0.42, 0.52, mq.b + fest);
        col = mix(col, herbe * 0.82, smoothstep(0.22, 0.34, mq.b + fest) * (1.0 - s));
        col = mix(col, texture2D(tSable, vMonde.xz / 3.4).rgb, s);
        float t = smoothstep(0.46, 0.53, mq.r + fest);
        col = mix(col, col * 0.84, smoothstep(0.24, 0.32, mq.r + fest) * (1.0 - t));
        col = mix(col, texture2D(tTerre, vMonde.xz / 3.1).rgb, t);
        float g = smoothstep(0.47, 0.52, mq.g);
        col = mix(col, vec3(0.42, 0.27, 0.15), smoothstep(0.30, 0.36, mq.g) * (1.0 - g) * 0.55);
        col = mix(col, texture2D(tPaves, vMonde.xz / 3.6).rgb, g);
        // Berge puis lit de la rivière
        float berge = smoothstep(-0.03, -0.12, vMonde.y) * (1.0 - s);
        col = mix(col, vec3(0.50, 0.32, 0.17), berge * 0.85);
        float mouille = smoothstep(-0.12, -0.24, vMonde.y) * s;
        col = mix(col, col * vec3(0.78, 0.72, 0.62), mouille);
        diffuseColor.rgb = col;`,
      )}`;
  };
  courber(mat);
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------
// Eau
// ---------------------------------------------------------------------------
export const uniformsEau = {
  uClair: { value: new THREE.Color('#7fdcd8') },
  uFonce: { value: new THREE.Color('#38a9c4') },
  uEcume: { value: new THREE.Color('#f4fffb') },
};

function texProfondeur() {
  const S = 512;
  const d = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++)
    for (let i = 0; i < S; i++) {
      const x = M.x0 + ((i + 0.5) / S) * M.t;
      const z = M.z0 + ((j + 0.5) / S) * M.t;
      const k = (j * S + i) * 4;
      d[k] = Math.max(0, Math.min(255, (-relief(x, z) / 1.05) * 255));
      d[k + 3] = 255;
    }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

export const NIVEAU_EAU = -0.24;

export function creerEau(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(90, 70, 45, 70);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, NIVEAU_EAU, 17);
  const prof = texProfondeur();
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      ...uniformsCourbure,
      ...uniformsEau,
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      tProf: { value: prof },
    },
    fog: true,
    vertexShader: /* glsl */ `
      uniform float uCourbure; uniform float uCentreZ;
      varying vec3 vP;
      #include <fog_pars_vertex>
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        vP = p.xyz;
        float dz = p.z - uCentreZ;
        p.y -= uCourbure * dz * dz;
        vec4 mvPosition = viewMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTemps; uniform vec3 uClair; uniform vec3 uFonce; uniform vec3 uEcume;
      uniform sampler2D tProf;
      varying vec3 vP;
      #include <fog_pars_fragment>
      float vagues(vec2 p) {
        return sin(p.x * 2.1 + sin(p.y * 1.7 + uTemps * .7)) * sin(p.y * 2.6 - uTemps * 1.1 + sin(p.x * 1.3));
      }
      void main() {
        vec2 uv = (vP.xz - vec2(${M.x0.toFixed(1)}, ${M.z0.toFixed(1)})) / ${M.t.toFixed(1)};
        float d = 1.05 * texture2D(tProf, clamp(uv, 0.0, 1.0)).r + ${NIVEAU_EAU.toFixed(2)};
        if (vP.x < ${M.x0.toFixed(1)} || vP.x > ${(M.x0 + M.t).toFixed(1)} || vP.z > ${(M.z0 + M.t).toFixed(1)}) d = 0.8;
        vec3 c = mix(uClair, uFonce, smoothstep(0.02, 0.62, d));
        // Reflets stylisés : rivière et mer calculées séparément puis fondues (évite les stries à l'embouchure)
        float mer = smoothstep(15.2, 19.2, vP.z);
        float rRiv = smoothstep(0.80, 0.86, vagues(vec2(vP.x * 1.5, vP.z * .8 - uTemps * 1.0)));
        float rMer = smoothstep(0.80, 0.86, vagues(vP.xz * vec2(.7, 1.3)));
        float r = mix(rRiv, rMer, mer);
        c = mix(c, uEcume, r * 0.55);
        // Écume au bord, qui va et vient côté plage
        float va = sin(uTemps * .8 + vP.x * .5) * .035 * mer;
        float bord = 1.0 - smoothstep(0.05 + va, 0.085 + va, d);
        c = mix(c, uEcume, bord * 0.92);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.userData.courbe = true;
  mat.userData.textures = [prof];
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------
// Falaises, cascade, ponts
// ---------------------------------------------------------------------------
export const HAUT_FALAISE = 2.7;

/** Profil de la falaise : [recul, hauteur, couleur, facteur d'alcôve, facteur d'entaille du lit]. */
const PROFIL_FALAISE: [number, number, string, number, number][] = [
  [0.0, -0.9, '#8f7458', 1.0, 0.0],
  [0.05, 0.0, '#8f7458', 1.0, 0.0],
  [0.12, 0.55, '#a5876a', 1.0, 0.0],
  [0.3, 0.72, '#b59879', 1.0, 0.0],
  [0.34, 1.3, '#a98b6c', 1.0, 0.0],
  [0.52, 1.48, '#bfa384', 1.0, 0.0],
  [0.56, 2.05, '#b59879', 1.0, 0.65],
  [0.5, 2.2, '#5f9f42', 1.0, 0.8],
  [0.42, 2.42, '#74b84c', 1.0, 0.9],
  [0.62, 2.64, '#86c65a', 1.0, 1.0],
  [1.0, HAUT_FALAISE, '#8acb5e', 1.0, 1.0],
  [3.0, HAUT_FALAISE + 0.1, '#86c65a', 0.45, 1.0],
  [7.0, HAUT_FALAISE + 0.6, '#7fbf55', 0.0, 1.0],
  [13.0, HAUT_FALAISE + 1.6, '#78b851', 0.0, 1.0],
  [22.0, HAUT_FALAISE + 2.4, '#72b14f', 0.0, 1.0],
];

const RECUL_ALCOVE = 0.22;
const PROF_LIT = 0.54;

/** Hauteur exacte du plateau au nord de la falaise (hors entaille du ruisseau), calée sur `PROFIL_FALAISE`. */
export function hauteurPlateau(z: number): number {
  const noeuds = PROFIL_FALAISE.slice(10).map(([rec, h]) => [CASCADE_Z - rec, h] as const);
  if (z >= noeuds[0][0]) return noeuds[0][1];
  for (let i = 1; i < noeuds.length; i++) {
    const [z0, h0] = noeuds[i - 1];
    const [z1, h1] = noeuds[i];
    if (z >= z1) return h0 + ((z - z0) / (z1 - z0)) * (h1 - h0);
  }
  return noeuds[noeuds.length - 1][1];
}

/** Indique si un point du plateau nord tombe dans le lit du ruisseau en amont de la cascade. */
export function dansCanalPlateau(x: number, z: number, marge = 0): boolean {
  const rec = Math.max(0, CASCADE_Z - z);
  return Math.abs(x - axeCascade(rec)) < 1.65 + marge;
}

/** Hauteur exacte du plateau au centre du canal (`z <= CASCADE_Z - 1.22`), calée sur `PROFIL_FALAISE`. */
function hauteurPlateauCascade(z: number): number {
  const noeuds = PROFIL_FALAISE.slice(10).map(([rec, h, , alc]) => [CASCADE_Z - (rec + alc * RECUL_ALCOVE), h] as const);
  if (z >= noeuds[0][0]) return noeuds[0][1];
  for (let i = 1; i < noeuds.length; i++) {
    const [z0, h0] = noeuds[i - 1];
    const [z1, h1] = noeuds[i];
    if (z >= z1) return h0 + ((z - z0) / (z1 - z0)) * (h1 - h0);
  }
  return noeuds[noeuds.length - 1][1];
}

/** Nuages d'écume 3D animés au pied de la cascade (1 seul appel de rendu). */
function creerEcumeCascade(): THREE.Mesh {
  const r = hasard(317);
  const boules: { x: number; y: number; z: number; rx: number; ry: number; rz: number; phase: number; amp: number }[] = [];
  // Couronne bouillonnante au pied de la chute, organique et asymétrique
  const nbPied = 16;
  for (let i = 0; i < nbPied; i++) {
    const u = (i / (nbPied - 1)) * 2 - 1;
    const centre = 1 - u * u;
    const rad = 0.16 + centre * 0.15 + r() * 0.06;
    boules.push({
      x: CASCADE_X + u * 1.08 + (r() - 0.5) * 0.08,
      y: NIVEAU_EAU + 0.01 + centre * 0.06 + r() * 0.03,
      z: -14.02 + Math.cos(u * Math.PI * 0.5) * 0.24 + (r() - 0.5) * 0.12,
      rx: rad * (1.1 + r() * 0.2),
      ry: rad * (0.58 + r() * 0.12),
      rz: rad * (1.0 + r() * 0.2),
      phase: r() * Math.PI * 2,
      amp: 0.85 + r() * 0.3,
    });
  }
  // Quelques bouillons bas qui avancent doucement dans le bassin
  for (let i = 0; i < 9; i++) {
    const u = (i / 8) * 2 - 1;
    const centre = 1 - u * u;
    const rad = 0.11 + centre * 0.10 + r() * 0.04;
    boules.push({
      x: CASCADE_X + u * 0.94 + (r() - 0.5) * 0.12,
      y: NIVEAU_EAU - 0.01 + r() * 0.02,
      z: -13.74 + Math.cos(u * Math.PI * 0.5) * 0.26 + (r() - 0.5) * 0.14,
      rx: rad * 1.3,
      ry: rad * 0.42,
      rz: rad * 1.15,
      phase: r() * Math.PI * 2,
      amp: 0.75,
    });
  }

  const sphere = new THREE.SphereGeometry(1, 10, 8);
  const P = sphere.getAttribute('position');
  const N = sphere.getAttribute('normal');
  const I = sphere.getIndex()!;
  const pos: number[] = [];
  const nor: number[] = [];
  const cen: number[] = [];
  const pha: number[] = [];
  const amp: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (const b of boules) {
    for (let i = 0; i < P.count; i++) {
      pos.push(b.x + P.getX(i) * b.rx, b.y + P.getY(i) * b.ry, b.z + P.getZ(i) * b.rz);
      nor.push(N.getX(i), N.getY(i), N.getZ(i));
      cen.push(b.x, b.y, b.z);
      pha.push(b.phase);
      amp.push(b.amp);
    }
    for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i));
    base += P.count;
  }
  sphere.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aCentre', new THREE.Float32BufferAttribute(cen, 3));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(pha, 1));
  geo.setAttribute('aAmp', new THREE.Float32BufferAttribute(amp, 1));
  geo.setIndex(idx);

  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniformsCourbure, ...uniformsEau, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
    fog: true,
    vertexShader: /* glsl */ `
      uniform float uCourbure; uniform float uCentreZ; uniform float uTemps;
      attribute vec3 aCentre; attribute float aPhase; attribute float aAmp;
      varying vec3 vN;
      #include <fog_pars_vertex>
      void main() {
        vN = normal;
        float k = 1.0 + sin(uTemps * 4.0 + aPhase) * 0.13 * aAmp;
        vec3 loc = (position - aCentre) * k;
        vec3 pos = aCentre + loc;
        pos.y += sin(uTemps * 3.3 + aPhase * 1.7) * 0.035 * aAmp;
        vec4 p = modelMatrix * vec4(pos, 1.0);
        float dz = p.z - uCentreZ;
        p.y -= uCourbure * dz * dz;
        vec4 mvPosition = viewMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uClair; uniform vec3 uEcume;
      varying vec3 vN;
      #include <fog_pars_fragment>
      void main() {
        vec3 ombre = mix(uClair, uEcume, 0.65);
        vec3 c = mix(ombre, uEcume, smoothstep(-0.35, 0.42, vN.y));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.userData.courbe = true;
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  return m;
}

/** Ondes concentriques et mousse flottante à la surface du bassin. */
function creerOndesBassin(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(3.5, 3.0, 12, 10);
  geo.rotateX(-Math.PI / 2);
  geo.translate(CASCADE_X, NIVEAU_EAU + 0.018, -13.1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniformsCourbure, ...uniformsEau, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
    transparent: true,
    depthWrite: false,
    fog: true,
    vertexShader: /* glsl */ `
      uniform float uCourbure; uniform float uCentreZ;
      varying vec2 vUv;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vec4 p = modelMatrix * vec4(position, 1.0);
        float dz = p.z - uCentreZ;
        p.y -= uCourbure * dz * dz;
        vec4 mvPosition = viewMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTemps; uniform vec3 uClair; uniform vec3 uEcume;
      varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        // Origine au point de chute (haut du plan, z ≈ -14.05)
        vec2 q = vec2((vUv.x - 0.5) * 2.0, (1.0 - vUv.y) * 1.5 - 0.14);
        float r = length(vec2(q.x * 1.08, q.y * 1.08));
        float ang = atan(q.y, q.x);
        float ond = sin(ang * 5.0 + uTemps * 1.8) * 0.024 + sin(ang * 9.0 - uTemps * 2.2) * 0.012;
        // Nappe mousseuse douce autour des boules d'écume
        float nappe = (1.0 - smoothstep(0.24, 0.56, r + ond)) * smoothstep(-0.16, 0.05, q.y);
        // Deux arcs d'ondes nets et doux qui dérivent vers l'aval
        float cycle = fract(r * 2.4 - uTemps * 0.65);
        float anneau = smoothstep(0.05, 0.14, cycle) * (1.0 - smoothstep(0.18, 0.30, cycle));
        float masque = smoothstep(0.32, 0.48, r) * (1.0 - smoothstep(0.74, 1.08, r)) * smoothstep(0.06, 0.28, q.y);
        float a = clamp(nappe * 0.78 + anneau * masque * 0.85, 0.0, 0.9);
        if (a < 0.01) discard;
        vec3 c = mix(mix(uClair, uEcume, 0.78), uEcume, nappe);
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.userData.courbe = true;
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 1;
  return m;
}

/** Fins embruns qui s'élèvent doucement au pied de la cascade. */
function creerEmbruns(): THREE.Mesh {
  const r = hasard(409);
  const nb = 14;
  const sphere = new THREE.SphereGeometry(1, 7, 6);
  const P = sphere.getAttribute('position');
  const I = sphere.getIndex()!;
  const pos: number[] = [];
  const org: number[] = [];
  const pha: number[] = [];
  const dir: number[] = [];
  const idx: number[] = [];
  let base = 0;
  for (let k = 0; k < nb; k++) {
    const u = (k / (nb - 1)) * 2 - 1;
    const ox = CASCADE_X + u * 0.98 + (r() - 0.5) * 0.18;
    const oy = NIVEAU_EAU + 0.08;
    const oz = -13.86 + (1 - u * u) * 0.2 + (r() - 0.5) * 0.14;
    const rad = 0.06 + r() * 0.045;
    const ph = r();
    const dx = u * 0.24 + (r() - 0.5) * 0.14;
    const dy = 0.5 + r() * 0.36;
    const dz = 0.22 + r() * 0.24;
    for (let i = 0; i < P.count; i++) {
      pos.push(P.getX(i) * rad, P.getY(i) * rad, P.getZ(i) * rad);
      org.push(ox, oy, oz);
      pha.push(ph);
      dir.push(dx, dy, dz);
    }
    for (let i = 0; i < I.count; i++) idx.push(base + I.getX(i));
    base += P.count;
  }
  sphere.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aOrg', new THREE.Float32BufferAttribute(org, 3));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(pha, 1));
  geo.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
  geo.setIndex(idx);

  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniformsCourbure, ...uniformsEau, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
    transparent: true,
    depthWrite: false,
    fog: true,
    vertexShader: /* glsl */ `
      uniform float uCourbure; uniform float uCentreZ; uniform float uTemps;
      attribute vec3 aOrg; attribute float aPhase; attribute vec3 aDir;
      varying float vVie;
      #include <fog_pars_vertex>
      void main() {
        float u = fract(uTemps * 0.5 + aPhase);
        vVie = sin(u * 3.14159265);
        float taille = 0.5 + vVie * 0.85;
        vec3 centre = aOrg + aDir * u;
        centre.x += sin(uTemps * 2.4 + aPhase * 12.0) * 0.06 * u;
        vec4 p = modelMatrix * vec4(centre + position * taille, 1.0);
        float dz = p.z - uCentreZ;
        p.y -= uCourbure * dz * dz;
        vec4 mvPosition = viewMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uEcume;
      varying float vVie;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(uEcume, vVie * 0.45);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.userData.courbe = true;
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false;
  m.renderOrder = 2;
  return m;
}

/** Rochers bas et galets naturels autour du bassin et sur une rive de la crête (asymétriques). */
function creerRochersCascade(): THREE.Group {
  const lot = new Lot();
  const l = lot.repere({ x: CASCADE_X });
  const pierreHumide: [string, string] = ['#737982', '#a8aeb7'];
  const pierreClair: [string, string] = ['#898e96', '#c0c5cb'];

  // --- Un rocher discret niché dans la berge ouest du déversoir (sans symétrie artificielle)
  l.ajoute(forme.boite(0.76, 0.48, 0.7, 0.24, 3), pierreClair, { x: -1.34, y: 2.44, z: -15.04, ry: 0.42, rz: -0.06 });
  l.ajoute(forme.boite(0.46, 0.3, 0.44, 0.14, 3), pierreHumide, { x: -1.06, y: 2.32, z: -14.86, ry: -0.35 });
  // Petit galet côté est en haut, bien plus bas et discret
  l.ajoute(forme.boite(0.54, 0.34, 0.5, 0.16, 3), pierreClair, { x: 1.34, y: 2.46, z: -15.16, ry: -0.5 });

  // --- Galets et rochers bas au pied de la chute (ancrés dans la berge et demi-immergés)
  // Côté ouest : un gros rocher large et bas + un galet plat dans l'eau
  l.ajoute(forme.boite(1.06, 0.62, 0.88, 0.28, 3), pierreHumide, { x: -1.46, y: -0.02, z: -13.86, ry: 0.36 });
  l.ajoute(forme.boite(0.64, 0.38, 0.56, 0.18, 3), pierreClair, { x: -1.12, y: -0.16, z: -13.44, ry: -0.48 });
  l.ajoute(forme.boite(0.4, 0.22, 0.36, 0.1, 2), pierreHumide, { x: -1.34, y: -0.21, z: -13.08, ry: 0.62 });

  // Côté est : composition plus basse et étirée vers l'avant (asymétrique)
  l.ajoute(forme.boite(0.86, 0.48, 0.78, 0.22, 3), pierreHumide, { x: 1.38, y: -0.06, z: -13.94, ry: -0.28 });
  l.ajoute(forme.boite(0.56, 0.3, 0.52, 0.14, 3), pierreClair, { x: 1.16, y: -0.19, z: -13.42, ry: 0.52 });
  l.ajoute(forme.boite(0.38, 0.18, 0.34, 0.08, 2), pierreHumide, { x: 0.88, y: -0.23, z: -13.22, ry: -0.35 });

  return lot.mesh(materiauLot(), { ombre: true, recoit: true });
}

/** Cascade : ruisseau encaissé dans le plateau, nappe bombée animée, rochers bas, écume 3D et embruns. */
export function creerCascade(): THREE.Group {
  const groupe = new THREE.Group();

  // Profil de l'écoulement : [y, z, demiLarg, bombé, chute, crête, pied]
  const eauPlateau = (z: number) => hauteurPlateauCascade(z) - 0.24;
  const profil: [number, number, number, number, number, number, number][] = [
    [eauPlateau(-35.5), -35.5, 1.34, 0.0, 0.0, 0.0, 0.0],
    [eauPlateau(-31.0), -31.0, 1.34, 0.0, 0.0, 0.0, 0.0],
    [eauPlateau(-27.0), -27.0, 1.34, 0.0, 0.0, 0.0, 0.0],
    [eauPlateau(-24.0), -24.0, 1.34, 0.0, 0.0, 0.0, 0.0],
    [eauPlateau(-21.0), -21.0, 1.34, 0.0, 0.0, 0.0, 0.0],
    [eauPlateau(-19.0), -19.0, 1.34, 0.0, 0.0, 0.0, 0.0],
    [eauPlateau(-17.1), -17.1, 1.34, 0.0, 0.0, 0.0, 0.0],
    [eauPlateau(-15.9), -15.9, 1.30, 0.02, 0.06, 0.14, 0.0],
    [eauPlateau(-15.22), -15.22, 1.24, 0.05, 0.18, 0.48, 0.0],
    [2.39, -14.86, 1.18, 0.08, 0.45, 0.92, 0.0],
    [2.24, -14.62, 1.14, 0.11, 0.76, 1.0, 0.0],
    [1.96, -14.44, 1.13, 0.13, 0.96, 0.6, 0.0],
    [1.54, -14.32, 1.14, 0.14, 1.0, 0.16, 0.0],
    [1.04, -14.21, 1.16, 0.14, 1.0, 0.0, 0.06],
    [0.50, -14.12, 1.19, 0.14, 1.0, 0.0, 0.30],
    [0.02, -14.04, 1.22, 0.12, 1.0, 0.0, 0.72],
    [-0.36, -13.98, 1.26, 0.10, 1.0, 0.0, 1.0],
  ];

  const segX = 24;
  const cols = segX + 1;
  const geo = new THREE.PlaneGeometry(1, 1, segX, profil.length - 1);
  const P = geo.getAttribute('position');
  const U = geo.getAttribute('uv');
  const zones = new Float32Array(P.count * 3);

  let cumul = 0;
  const cote = profil.map(([y, z], i) => (i ? (cumul += Math.hypot(y - profil[i - 1][0], z - profil[i - 1][1])) : 0));

  for (let i = 0; i < P.count; i++) {
    const j = Math.floor(i / cols);
    const ix = i % cols;
    const u = ix / segX;
    const s = u * 2 - 1;
    const [y, z, demi, bombe, chute, crete, pied] = profil[j];
    const rec = Math.max(0, CASCADE_Z - z);
    const cx = axeCascade(rec);
    // Courbe bombée en façade qui s'ancre franchement dans la paroi sur les bords (zéro fente latérale)
    const dz = chute > 0.01 ? bombe - (bombe + 0.26 * chute) * s * s : 0;
    P.setXYZ(i, cx + s * demi, y, z + dz);
    U.setXY(i, u, (cumul - cote[j]) / 3.0);
    zones[i * 3] = chute;
    zones[i * 3 + 1] = crete;
    zones[i * 3 + 2] = pied;
  }
  geo.setAttribute('aZone', new THREE.BufferAttribute(zones, 3));
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniformsCourbure, ...uniformsEau, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
    fog: true,
    vertexShader: /* glsl */ `
      uniform float uCourbure; uniform float uCentreZ; uniform float uTemps;
      attribute vec3 aZone;
      varying vec2 vU;
      varying vec3 vZone;
      #include <fog_pars_vertex>
      void main() {
        vU = uv;
        vZone = aZone;
        vec3 pos = position;
        // Légère respiration de la nappe qui tombe
        float s = abs(uv.x * 2.0 - 1.0);
        pos.z += sin(uv.y * 7.0 + uTemps * 5.2 + uv.x * 9.0) * 0.016 * aZone.x * (1.0 - s * s);
        vec4 p = modelMatrix * vec4(pos, 1.0);
        float dz = p.z - uCentreZ;
        p.y -= uCourbure * dz * dz;
        vec4 mvPosition = viewMatrix * p;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTemps; uniform vec3 uClair; uniform vec3 uFonce; uniform vec3 uEcume;
      varying vec2 vU;
      varying vec3 vZone;
      #include <fog_pars_fragment>

      float h2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float bruit(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x),
          mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float chute = vZone.x;
        float crete = vZone.y;
        float pied = vZone.z;
        float s = abs(vU.x * 2.0 - 1.0);

        // --- Ruisseau du plateau : mêmes tons et rives moussues que la rivière en bas
        vec3 colRuisseau = mix(uFonce, uClair, smoothstep(0.18, 0.82, s));
        float courant = bruit(vec2(vU.x * 6.5, vU.y * 2.8 + uTemps * 1.15));
        float reflet = smoothstep(0.68, 0.80, courant) * (1.0 - s * 0.7);
        colRuisseau = mix(colRuisseau, uEcume, reflet * 0.42);
        float ondeBord = sin(vU.y * 8.0 + uTemps * 2.0) * 0.025;
        float rive = smoothstep(0.75, 0.86, s + ondeBord);
        colRuisseau = mix(colRuisseau, uEcume, rive * 0.9);

        // --- Nappe tombante : profondeur sur les côtés, cœur lumineux, filets soyeux
        float bordOmbre = smoothstep(0.55, 0.96, s);
        vec3 colChute = mix(uClair, uFonce, 0.22 + bordOmbre * 0.45);
        // Deux couches de filets organiques qui descendent à des vitesses différentes
        float n1 = bruit(vec2(vU.x * 13.0, vU.y * 3.2 + uTemps * 2.6));
        float n2 = bruit(vec2(vU.x * 22.0 + 3.7, vU.y * 4.5 + uTemps * 3.9));
        float ruban = n1 * 0.62 + n2 * 0.38;
        float filet = smoothstep(0.56, 0.72, ruban);
        float brillant = smoothstep(0.70, 0.82, ruban);
        colChute = mix(colChute, mix(uClair, uEcume, 0.65), filet * 0.65);
        colChute = mix(colChute, uEcume, brillant * 0.78);
        // Légère écume le long des parois rocheuses
        float lisiere = smoothstep(0.76, 0.92, s + (n2 - 0.5) * 0.14);
        colChute = mix(colChute, uEcume, lisiere * 0.48);

        vec3 c = mix(colRuisseau, colChute, smoothstep(0.05, 0.85, chute));

        // --- Crête lumineuse et bouillonnante au passage du déversoir
        float crBruit = bruit(vec2(vU.x * 12.0, vU.y * 4.0 + uTemps * 2.8));
        float ecumeCrete = crete * smoothstep(0.24, 0.66, crBruit + crete * 0.28);
        c = mix(c, mix(uClair, uEcume, 0.88), ecumeCrete * 0.78);

        // --- Pied bouillonnant qui rejoint les nuages d'écume 3D
        float pOnde = (bruit(vec2(vU.x * 10.0, uTemps * 2.6)) - 0.5) * 0.35;
        float ecumePied = smoothstep(0.22, 0.82, pied + pOnde);
        c = mix(c, uEcume, ecumePied * 0.95);

        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  mat.userData.courbe = true;
  const nappe = new THREE.Mesh(geo, mat);
  nappe.frustumCulled = false;

  groupe.add(nappe, creerRochersCascade(), creerEcumeCascade(), creerOndesBassin(), creerEmbruns());
  return groupe;
}

export function pointsFalaise(): { x: number; z: number; nx: number; nz: number }[] {
  const pts: { x: number; z: number; nx: number; nz: number }[] = [];
  const X = 19.2;
  const Zn = CASCADE_Z;
  const R = 5;
  for (let z = 27; z > Zn + R; z -= 0.5) pts.push({ x: -X, z, nx: 1, nz: 0 });
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * (Math.PI / 2);
    pts.push({ x: -X + R - Math.cos(a) * R, z: Zn + R - Math.sin(a) * R, nx: Math.cos(a), nz: Math.sin(a) });
  }
  // Pas plus fin autour de la cascade pour tailler proprement l'entaille et l'alcôve
  for (let x = -X + R + 0.5; x < X - R; ) {
    pts.push({ x, z: Zn, nx: 0, nz: 1 });
    x += Math.abs(x - CASCADE_X) < 3.6 ? 0.2 : 0.5;
  }
  for (let i = 0; i <= 14; i++) {
    const a = (1 - i / 14) * (Math.PI / 2);
    pts.push({ x: X - R + Math.cos(a) * R, z: Zn + R - Math.sin(a) * R, nx: -Math.cos(a), nz: Math.sin(a) });
  }
  for (let z = Zn + R + 0.5; z < 27; z += 0.5) pts.push({ x: X, z, nx: -1, nz: 0 });
  // Ondulation de la paroi indexée sur la distance parcourue, amortie dans l'alcôve de la cascade
  let dist = 0;
  return pts.map((p, i) => {
    if (i > 0) dist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const calme = p.nz > 0.5 ? 1 - lisse(1.5, 3.0, Math.abs(p.x - CASCADE_X)) : 0;
    const o = (Math.sin(dist * 1.1) * 0.16 + Math.sin(dist * 0.46 + 2) * 0.24) * (1 - calme);
    return { ...p, x: p.x + p.nx * o, z: p.z + p.nz * o };
  });
}

export function creerFalaises(): THREE.Mesh {
  const pts = pointsFalaise();
  const n = PROFIL_FALAISE.length;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  const cBerge = new THREE.Color('#7a5b3e');
  const cLit = new THREE.Color('#544638');
  let dist = 0;
  pts.forEach((p, i) => {
    if (i > 0) dist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    const nord = p.nz > 0.5;
    const gorge = nord ? 1 - lisse(0.75, 1.55, Math.abs(p.x - CASCADE_X)) : 0;
    PROFIL_FALAISE.forEach(([rec, h, coul, alc, ent], j) => {
      const recEff = rec + gorge * alc * RECUL_ALCOVE;
      const dxCanal = nord ? Math.abs(p.x - axeCascade(recEff)) : 99;
      const lit = nord ? 1 - lisse(0.75, 1.62, dxCanal) : 0;
      const bruit = j > 1 && j < 7 ? Math.sin(dist * 3.8 + j * 2.4) * 0.07 * (1 - gorge) : 0;
      const lang = j === 7 ? Math.sin(dist * 3.4) * 0.12 * (1 - gorge) : 0;
      const hEff = h + lang - lit * ent * PROF_LIT;
      pos.push(p.x - p.nx * (recEff + bruit), hEff, p.z - p.nz * (recEff + bruit));
      c.set(coul);
      if (j < 7) {
        c.multiplyScalar((0.94 + 0.1 * Math.sin(dist * 1.8 + j)) * (1 - gorge * 0.2));
      } else if (lit > 0.02) {
        // Transition herbe -> berge terreuse -> lit humide dans le canal du plateau
        c.lerp(cBerge, lisse(0.08, 0.52, lit));
        c.lerp(cLit, lisse(0.55, 0.92, lit));
      }
      col.push(c.r, c.g, c.b);
    });
    if (i === 0) return;
    for (let j = 0; j < n - 1; j++) {
      const a = (i - 1) * n + j;
      const b = i * n + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = materiauLot();
  mat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  m.frustumCulled = false;
  return m;
}

export function construirePont(lot: Lot, p: (typeof PONTS)[number]): void {
  const l = lot.repere({ x: p.x, z: p.z });
  const n = 13;
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * 2 - 1;
    const y = 0.42 * (1 - u * u);
    l.ajoute(forme.boite(p.long / n - 0.02, 0.1, p.larg, 0.03, 1), i % 2 ? '#c08a56' : '#b57f4c', {
      x: (u * p.long) / 2,
      y: y - 0.05,
      rz: -Math.atan((0.84 * u) / (p.long / 2)),
    });
  }
  for (const c of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const u = (i / 4) * 2 - 1;
      const y = 0.42 * (1 - u * u);
      l.ajoute(forme.cylindre(0.065, 0.075, 0.62, 10), ['#7b4f2f', '#93633c'], {
        x: (u * p.long) / 2 * 0.97,
        y: y + 0.24,
        z: c * (p.larg / 2),
      });
      l.ajoute(forme.sphere(0.085, 10), '#a9743f', { x: (u * p.long) / 2 * 0.97, y: y + 0.56, z: c * (p.larg / 2) });
      if (i < 4) {
        const u2 = ((i + 0.5) / 4) * 2 - 1;
        const y2 = 0.42 * (1 - u2 * u2);
        l.ajoute(forme.boite(p.long / 4, 0.08, 0.07, 0.03, 1), '#93633c', {
          x: (u2 * p.long) / 2 * 0.97,
          y: y2 + 0.38,
          z: c * (p.larg / 2),
          rz: -Math.atan((0.84 * u2) / (p.long / 2)),
        });
      }
    }
  }
}
