/** Ciel : dégradé, nuages cotonneux qui dérivent, étoiles la nuit. */
import * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import { uniformsCourbure } from './courbure';
import { hasard } from './lot';

const TONS: Record<MomentDuJour, { haut: string; bas: string; nuage: string; ombre: string }> = {
  jour: { haut: '#5fb9ee', bas: '#cdeefb', nuage: '#ffffff', ombre: '#dceffb' },
  soir: { haut: '#7f7fce', bas: '#ffc28f', nuage: '#ffe3cf', ombre: '#f2a99a' },
  nuit: { haut: '#141c48', bas: '#3c4f93', nuage: '#56669f', ombre: '#44548f' },
};

export const COULEUR_BRUME: Record<MomentDuJour, string> = { jour: '#c9edf6', soir: '#f7bf97', nuit: '#36488a' };

function toileNuages(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  const r = hasard(5);
  // Rouge : corps du nuage. Vert : dessous ombré.
  const nuage = (x: number, y: number, k: number) => {
    const b: [number, number, number][] = [];
    for (let i = 0; i < 6; i++) b.push([(i - 2.5) * k * 0.62, -Math.sin(((i + 0.5) / 6) * Math.PI) * k * 0.55 * (0.7 + r() * 0.5), k * (0.42 + Math.sin(((i + 0.5) / 6) * Math.PI) * 0.34)]);
    for (const ox of [-1024, 0, 1024]) {
      c.fillStyle = '#ff0';
      for (const [bx, by, br] of b) {
        c.beginPath();
        c.arc(x + ox + bx, y + by, br, 0, 7);
        c.fill();
      }
      c.fillStyle = '#f00';
      for (const [bx, by, br] of b) {
        c.beginPath();
        c.arc(x + ox + bx, y + by - k * 0.14, br * 0.93, 0, 7);
        c.fill();
      }
    }
  };
  c.fillStyle = '#000';
  c.fillRect(0, 0, 1024, 256);
  nuage(130, 176, 44);
  nuage(390, 92, 30);
  nuage(610, 190, 52);
  nuage(860, 112, 36);
  // Bleu : étoiles
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = '#00f';
  for (let i = 0; i < 90; i++) {
    c.beginPath();
    c.arc(r() * 1024, r() * 256, 0.8 + r() * 1.5, 0, 7);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

export function creerCiel(): { mesh: THREE.Mesh; ambiance: (m: MomentDuJour) => void } {
  const u = {
    uTemps: uniformsCourbure.uTemps,
    uDecal: { value: 0 },
    uRatio: { value: 0.46 },
    uHaut: { value: new THREE.Color() },
    uBas: { value: new THREE.Color() },
    uNuage: { value: new THREE.Color() },
    uOmbre: { value: new THREE.Color() },
    uNuit: { value: 0 },
    tNuages: { value: toileNuages() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u,
    // depthTest actif + z au fond du frustum : évite que le réordonnancement HSR (PowerVR Vulkan)
    // ne dessine le ciel par-dessus le village.
    depthTest: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy * 2.0, 0.99999, 1.0); }',
    fragmentShader: /* glsl */ `
      varying vec2 vU; uniform sampler2D tNuages;
      uniform float uTemps, uDecal, uNuit, uRatio; uniform vec3 uHaut, uBas, uNuage, uOmbre;
      void main() {
        float h = clamp((vU.y - 0.62) / 0.38, 0.0, 1.0);
        vec3 c = mix(uBas, uHaut, pow(h, 0.85));
        vec2 q = vec2(vU.x * uRatio * 1.05 + uTemps * 0.0035 + uDecal, h);
        vec4 n = texture2D(tNuages, q);
        float e = texture2D(tNuages, vec2(q.x * 1.0, h)).b * uNuit * (0.6 + 0.4 * sin(uTemps * 2.0 + vU.x * 60.0 + vU.y * 90.0));
        c += e * (1.0 - n.r) * step(0.05, h);
        c = mix(c, mix(uNuage, uOmbre, step(0.5, n.g)), smoothstep(0.4, 0.6, n.r) * 0.94);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  mat.userData.courbe = true;
  mat.userData.textures = [u.tNuages.value];
  mat.userData.u = u;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  return {
    mesh,
    ambiance: (m) => {
      const t = TONS[m];
      u.uHaut.value.set(t.haut);
      u.uBas.value.set(t.bas);
      u.uNuage.value.set(t.nuage);
      u.uOmbre.value.set(t.ombre);
      u.uNuit.value = m === 'nuit' ? 1 : 0;
    },
  };
}
