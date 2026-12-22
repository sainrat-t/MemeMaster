/** Terrain du village : relief, chemins, rivière, falaises, mer. Coordonnées : x est, z sud, 1 unité = un villageois. */
import * as THREE from 'three';
import { courber, uniformsCourbure } from './courbure';
import { Lot, forme, hasard, materiauLot } from './lot';

export const LIMITES = { x0: -18.4, x1: 18.4, z0: -13.2, z1: 19.6 };
const DEMI_RIVIERE = 1.05;

/** Axe de la rivière : elle tombe de la falaise nord et rejoint la mer. */
export function axeRiviere(z: number): number {
  return -6.5 + Math.sin(z * 0.21 + 0.6) * 0.75 + Math.max(0, z - 12) * 0.16;
}

export const PONTS = [
  { z: -2.2, larg: 1.9 },
  { z: 9.4, larg: 1.9 },
].map((p) => ({ ...p, x: axeRiviere(p.z), long: 3.9 }));

function lisse(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function bordMer(x: number): number {
  return 18.6 + Math.sin(x * 0.32) * 0.55 + Math.sin(x * 0.81 + 1.3) * 0.22;
}

/** Hauteur du terrain nu (0 = niveau du village, négatif sous l'eau). */
export function relief(x: number, z: number): number {
  const dr = Math.abs(x - axeRiviere(z));
  const riv = -0.75 * (1 - lisse(DEMI_RIVIERE * 0.55, DEMI_RIVIERE * 1.3, dr));
  const bm = bordMer(x);
  const mer = -0.12 * lisse(bm - 4.4, bm - 0.6, z) - 0.9 * lisse(bm - 0.4, bm + 3.5, z);
  return Math.min(riv, mer);
}

function surPont(x: number, z: number): (typeof PONTS)[number] | null {
  for (const p of PONTS)
    if (Math.abs(x - p.x) < p.long / 2 + 0.1 && Math.abs(z - p.z) < p.larg / 2) return p;
  return null;
}

/** Hauteur où posent les pieds, ponts compris. */
export function sol(x: number, z: number): number {
  const p = surPont(x, z);
  if (p) {
    const u = (x - p.x) / (p.long / 2);
    return Math.max(0, 0.42 * (1 - u * u));
  }
  return relief(x, z);
}

export function dansLeau(x: number, z: number): boolean {
  if (surPont(x, z)) return Math.abs(z - surPont(x, z)!.z) > surPont(x, z)!.larg / 2 - 0.28;
  if (Math.abs(x - axeRiviere(z)) < DEMI_RIVIERE + 0.22) return true;
  return z > bordMer(x) - 0.25;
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
    for (let x = M.x0; x <= M.x0 + M.t; x += 0.5) c.lineTo(X(x), Z(bordMer(x) - 4.1 + Math.sin(x * 0.7) * 0.3));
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
        // Reflets stylisés qui dérivent avec le courant
        float mer = smoothstep(15.5, 19.0, vP.z);
        vec2 q = mix(vec2(vP.x * 1.5, vP.z * .8 - uTemps * 1.0), vP.xz * vec2(.7, 1.3), mer);
        float r = vagues(q);
        c = mix(c, uEcume, smoothstep(0.80, 0.86, r) * 0.55);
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

/** Cascade : ruban animé devant la falaise nord. */
export function creerCascade(): THREE.Mesh {
  // Du ruisseau qui court sur le plateau jusqu'au pied de la chute
  const profil: [number, number][] = [[5.0, -12], [4.0, -6], [3.35, -2.6], [3.12, -1.2], [2.98, -0.62], [2.72, -0.2], [2.2, 0], [1.4, 0.12], [0.6, 0.24], [-0.4, 0.4]];
  const geo = new THREE.PlaneGeometry(2.1, 1, 8, profil.length - 1);
  const P = geo.getAttribute('position');
  const U = geo.getAttribute('uv');
  let cumul = 0;
  const cote = profil.map(([y, z], i) => (i ? (cumul += Math.hypot(y - profil[i - 1][0], z - profil[i - 1][1])) : 0));
  for (let i = 0; i < P.count; i++) {
    const j = Math.floor(i / 9);
    P.setY(i, profil[j][0]);
    P.setZ(i, profil[j][1]);
    U.setY(i, (cumul - cote[j]) / 3.1);
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...uniformsCourbure, ...uniformsEau },
    vertexShader: /* glsl */ `
      uniform float uCourbure; uniform float uCentreZ; varying vec2 vU;
      void main() {
        vU = uv;
        vec4 p = modelMatrix * vec4(position, 1.0);
        float dz = p.z - uCentreZ;
        p.y -= uCourbure * dz * dz;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTemps; uniform vec3 uClair; uniform vec3 uFonce; uniform vec3 uEcume; varying vec2 vU;
      void main() {
        float f = sin(vU.x * 26.0 + sin(vU.x * 9.0) * 2.0) * .5 + .5;
        float g = sin(vU.y * 9.0 + uTemps * 5.5 + f * 5.0) * .5 + .5;
        vec3 c = mix(uFonce, uClair, .45 + f * .4);
        c = mix(c, uEcume, smoothstep(.62, .7, g * f) * .8);
        float pied = smoothstep(.2, .0, vU.y + sin(vU.x * 20.0 + uTemps * 6.0) * .03);
        c = mix(c, uEcume, pied);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.courbe = true;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(axeRiviere(-13.4), 0, -13.6);
  m.frustumCulled = false;
  return m;
}

// ---------------------------------------------------------------------------
// Falaises, ponts
// ---------------------------------------------------------------------------
export function pointsFalaise(): { x: number; z: number; nx: number; nz: number }[] {
  const pts: { x: number; z: number; nx: number; nz: number }[] = [];
  const X = 19.2;
  const Zn = -14;
  const R = 5;
  for (let z = 27; z > Zn + R; z -= 0.5) pts.push({ x: -X, z, nx: 1, nz: 0 });
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * (Math.PI / 2);
    pts.push({ x: -X + R - Math.cos(a) * R, z: Zn + R - Math.sin(a) * R, nx: Math.cos(a), nz: Math.sin(a) });
  }
  for (let x = -X + R + 0.5; x < X - R; x += 0.5) pts.push({ x, z: Zn, nx: 0, nz: 1 });
  for (let i = 0; i <= 14; i++) {
    const a = (1 - i / 14) * (Math.PI / 2);
    pts.push({ x: X - R + Math.cos(a) * R, z: Zn + R - Math.sin(a) * R, nx: -Math.cos(a), nz: Math.sin(a) });
  }
  for (let z = Zn + R + 0.5; z < 27; z += 0.5) pts.push({ x: X, z, nx: -1, nz: 0 });
  // Ondulation de la paroi
  return pts.map((p, i) => {
    const o = Math.sin(i * 0.55) * 0.16 + Math.sin(i * 0.23 + 2) * 0.24;
    return { ...p, x: p.x + p.nx * o, z: p.z + p.nz * o };
  });
}

export const HAUT_FALAISE = 2.7;

export function creerFalaises(): THREE.Mesh {
  const pts = pointsFalaise();
  // Profil : recul vers l'extérieur, hauteur, couleur
  const roc = ['#8f7458', '#a5876a', '#b59879', '#a98b6c', '#bfa384'];
  const profil: [number, number, string][] = [
    [0.0, -0.9, roc[0]],
    [0.05, 0.0, roc[0]],
    [0.12, 0.55, roc[1]],
    [0.3, 0.72, roc[2]],
    [0.34, 1.3, roc[3]],
    [0.52, 1.48, roc[4]],
    [0.56, 2.05, roc[2]],
    [0.5, 2.2, '#5f9f42'],
    [0.42, 2.42, '#74b84c'],
    [0.62, 2.64, '#86c65a'],
    [1.0, HAUT_FALAISE, '#8acb5e'],
    [3, HAUT_FALAISE + 0.1, '#86c65a'],
    [7, HAUT_FALAISE + 0.6, '#7fbf55'],
    [13, HAUT_FALAISE + 1.6, '#78b851'],
    [22, HAUT_FALAISE + 2.4, '#72b14f'],
  ];
  const n = profil.length;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  pts.forEach((p, i) => {
    profil.forEach(([rec, h, coul], j) => {
      const bruit = j > 1 && j < 7 ? Math.sin(i * 1.9 + j * 2.4) * 0.07 : 0;
      const lang = j === 7 ? Math.sin(i * 1.7) * 0.12 : 0;
      pos.push(p.x - p.nx * (rec + bruit), h + lang, p.z - p.nz * (rec + bruit));
      c.set(coul);
      if (j < 7) c.multiplyScalar(0.94 + 0.1 * Math.sin(i * 0.9 + j));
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

export function construirePonts(lot: Lot): void {
  for (const p of PONTS) {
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
}
