/**
 * L'ombre du canard faussaire sur les casiers de la Poste, quand Floyd parle de lui : on devine le chapeau,
 * le bec, les moustaches et le manteau ouvert, jamais plus. C'est le vrai modèle, photographié une fois en noir
 * par le rendu du village (pas de contexte WebGL de plus), puis projeté à plat derrière le comptoir.
 */
import * as THREE from 'three';
import { createVillageois } from '../poc/scene/village/Villageois3D.js';

/**
 * Devant les casiers (`creerPoste`, maisons.ts), juste derrière Floyd et bien plus grande que lui :
 * sur un téléphone, le chapeau et le bec dépassent au-dessus de sa bulle.
 */
const MUR = { x: 0.66, y: 2.9, z: 0.52, l: 3.23, h: 3.9 };
const TAILLE_IMAGE = [414, 500] as const;
/** Baisse de la lumière de la pièce, quand l'ombre est là. */
const PENOMBRE = 0.42;

function photographier(rendu: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const cible = new THREE.WebGLRenderTarget(...TAILLE_IMAGE);
  const scene = new THREE.Scene();
  const v = createVillageois({ espece: 'canard', objet: 'faux_timbres' });
  v.play('tenir');
  for (let i = 0; i < 20; i++) v.update(0.05);
  // De trois quarts : le bec et le pan du manteau dépassent de la silhouette
  v.group.rotation.y = 1.2;
  scene.add(v.group);
  const noir = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  scene.overrideMaterial = noir;
  const h = 1.38;
  const l = (h * TAILLE_IMAGE[0]) / TAILLE_IMAGE[1];
  const cam = new THREE.OrthographicCamera(-l / 2, l / 2, h / 2, -h / 2, 0.1, 10);
  cam.position.set(0.03, 0.62, 4);
  const avant = { cible: rendu.getRenderTarget(), fond: rendu.getClearColor(new THREE.Color()), alpha: rendu.getClearAlpha(), ombres: rendu.shadowMap.enabled };
  rendu.shadowMap.enabled = false;
  rendu.setRenderTarget(cible);
  rendu.setClearColor(0x000000, 0);
  rendu.clear();
  rendu.render(scene, cam);
  rendu.setRenderTarget(avant.cible);
  rendu.setClearColor(avant.fond, avant.alpha);
  rendu.shadowMap.enabled = avant.ombres;
  v.dispose();
  noir.dispose();
  return cible;
}

export class OmbreCanard {
  private readonly cible: THREE.WebGLRenderTarget;
  private readonly mat: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;
  private readonly lampes: { l: THREE.Light; base: number; mis: number }[] = [];
  private u = 0;
  private t = 0;
  /** Elle s'affiche tant que c'est vrai. */
  visible = false;

  constructor(rendu: THREE.WebGLRenderer, readonly scene: THREE.Scene) {
    this.cible = photographier(rendu);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tSilhouette: { value: this.cible.texture }, uForce: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // Bord flou, de plus en plus vers le bas : une ombre portée de loin
      fragmentShader: /* glsl */ `
        uniform sampler2D tSilhouette;
        uniform float uForce;
        varying vec2 vUv;
        void main() {
          float flou = mix(0.016, 0.0035, smoothstep(0.2, 0.7, vUv.y));
          float a = 0.0;
          for (int i = 0; i < 16; i++) {
            float n = float(i);
            vec2 d = vec2(cos(n * 2.39996), sin(n * 2.39996)) * sqrt((n + 0.5) / 16.0) * flou;
            a += texture2D(tSilhouette, vUv + d).r;
          }
          a = a / 16.0 * smoothstep(0.0, 0.3, vUv.y);
          gl_FragColor = vec4(0.11, 0.06, 0.15, a * uForce);
        }`,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(MUR.l, MUR.h), this.mat);
    this.mesh.position.set(MUR.x, MUR.y, MUR.z);
    this.mesh.visible = false;
    this.mesh.renderOrder = 4;
    scene.add(this.mesh);
    scene.traverse((o) => {
      if ((o as THREE.Light).isLight) this.lampes.push({ l: o as THREE.Light, base: (o as THREE.Light).intensity, mis: NaN });
    });
  }

  /** `fixe` : mouvement réduit, elle apparaît sans grandir ni osciller. */
  maj(dt: number, fixe: boolean): void {
    if (!this.visible && !this.u) return;
    this.t += dt;
    this.u += ((this.visible ? 1 : 0) - this.u) * (1 - Math.exp(-dt * (this.visible ? 1.9 : 5)));
    if (!this.visible && this.u < 0.004) this.u = 0;
    this.mesh.visible = this.u > 0;
    this.mat.uniforms.uForce.value = this.u * 0.86;
    if (!fixe) {
      // Elle monte de derrière le comptoir, puis se balance à peine
      const k = 0.8 + 0.2 * this.u;
      this.mesh.scale.set(k, k, 1);
      this.mesh.position.set(MUR.x + Math.sin(this.t * 0.9) * 0.035, MUR.y - (1 - this.u) * 0.7 + Math.sin(this.t * 1.7) * 0.012, MUR.z);
    }
    for (const q of this.lampes) {
      // L'heure a changé entre-temps : on repart de la nouvelle lumière
      if (q.l.intensity !== q.mis) q.base = q.l.intensity;
      q.l.intensity = q.base * (1 - PENOMBRE * this.u);
      q.mis = q.l.intensity;
    }
  }

  detruire(): void {
    for (const q of this.lampes) if (q.l.intensity === q.mis) q.l.intensity = q.base;
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.cible.dispose();
  }
}
