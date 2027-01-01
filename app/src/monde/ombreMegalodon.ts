/**
 * L'ombre du mégalodon, qui passe sous l'eau devant le quai quand Joseph parle de lui. Il vient
 * de se tourner vers le joueur : elle arrive dans son dos, il ne la voit jamais. C'est la vraie figurine (`poisson3d.ts`), photographiée une fois en silhouette par le rendu
 * du village, puis posée à plat sur l'eau. Le passage va toujours à son terme, même si la phrase est passée.
 */
import * as THREE from 'three';
import { ESPECES } from '../components/peche/poissons';
import { uniformsCourbure } from './courbure';
import { creerPoisson3d } from './poisson3d';
import { JOSEPH, QUAI } from './portPlan';
import { NIVEAU_EAU } from './terrain';

/** Immense, mais presque entière à l'écran d'un téléphone : plus longue, on ne reconnaît plus un poisson. */
const LONG = 4.3;
const DUREE = 6.5;
/** De quel côté il arrive et repart, depuis Joseph : de droite à gauche, le joueur se tient à gauche. */
const TRAJET = [3.7, -4.5];
const LARGE = QUAI.z1 + 1.5;
/** Vu de trois quarts haut, il paraît écrasé : on l'étire un peu. */
const ETIRE = 1.15;
const IMAGE = [512, 256] as const;

function photographier(rendu: THREE.WebGLRenderer): { cible: THREE.WebGLRenderTarget; ratio: number } {
  const cible = new THREE.WebGLRenderTarget(...IMAGE);
  const p = creerPoisson3d({ ...ESPECES.find((e) => e.id === 'megalodon')!, exceptionnel: false });
  const scene = new THREE.Scene();
  scene.add(p.objet);
  const blanc = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  scene.overrideMaterial = blanc;
  const b = new THREE.Box3().setFromObject(p.objet);
  const c = b.getCenter(new THREE.Vector3());
  const t = b.getSize(new THREE.Vector3());
  // De la marge : la queue bat, et le bord est flou
  const l = t.x * 1.16;
  const h = t.y * 1.5;
  const cam = new THREE.OrthographicCamera(-l / 2, l / 2, h / 2, -h / 2, 0.1, 20);
  cam.position.set(c.x, c.y, c.z + 8);
  const avant = { cible: rendu.getRenderTarget(), fond: rendu.getClearColor(new THREE.Color()), alpha: rendu.getClearAlpha(), ombres: rendu.shadowMap.enabled };
  rendu.shadowMap.enabled = false;
  rendu.setRenderTarget(cible);
  rendu.setClearColor(0x000000, 0);
  rendu.clear();
  rendu.render(scene, cam);
  rendu.setRenderTarget(avant.cible);
  rendu.setClearColor(avant.fond, avant.alpha);
  rendu.shadowMap.enabled = avant.ombres;
  p.liberer();
  blanc.dispose();
  return { cible, ratio: h / l };
}

export class OmbreMegalodon {
  private readonly cible: THREE.WebGLRenderTarget;
  private readonly mat: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;
  /** Secondes depuis le début du passage ; négatif : il n'est pas là. */
  private t = -1;

  constructor(rendu: THREE.WebGLRenderer, readonly scene: THREE.Scene) {
    const { cible, ratio } = photographier(rendu);
    this.cible = cible;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { ...uniformsCourbure, tSilhouette: { value: cible.texture }, uForce: { value: 0 }, uNage: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform float uCourbure; uniform float uCentreZ;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 p = modelMatrix * vec4(position, 1.0);
          float dz = p.z - uCentreZ;
          p.y -= uCourbure * dz * dz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D tSilhouette;
        uniform float uForce; uniform float uNage;
        varying vec2 vUv;
        void main() {
          // La tête à droite reste droite, la queue bat ; l'eau trouble un peu le contour
          float q = clamp(0.78 - vUv.x, 0.0, 1.0);
          vec2 uv = vUv;
          uv.y += sin(uNage * 2.7 - q * 3.2) * 0.2 * q * q;
          uv += vec2(sin(uv.y * 17.0 + uNage * 2.1), sin(uv.x * 21.0 - uNage * 1.7)) * vec2(0.004, 0.009);
          float a = 0.0;
          for (int i = 0; i < 14; i++) {
            float n = float(i);
            a += texture2D(tSilhouette, uv + vec2(cos(n * 2.39996), sin(n * 2.39996) * 2.0) * sqrt((n + 0.5) / 14.0) * 0.011).r;
          }
          // Plus sombre que l'eau, même la nuit
          gl_FragColor = vec4(0.004, 0.018, 0.05, a / 14.0 * uForce);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mat.userData.courbe = true;
    const geo = new THREE.PlaneGeometry(LONG, LONG * ratio * ETIRE, 1, 8);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.frustumCulled = false;
    // La figurine regarde à droite, lui nage vers la gauche
    this.mesh.scale.x = -1;
    this.mesh.visible = false;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
  }

  passer(): void {
    if (this.t < 0) this.t = 0;
  }

  /** `fixe` : mouvement réduit, l'ombre apparaît et s'efface sur place. */
  maj(dt: number, fixe: boolean): void {
    if (this.t < 0) return;
    this.t += dt;
    const u = this.t / DUREE;
    this.mesh.visible = u < 1;
    if (u >= 1) {
      this.t = -1;
      return;
    }
    const force = Math.min(1, u / 0.14, (1 - u) / 0.16);
    this.mat.uniforms.uForce.value = force * force * (3 - 2 * force) * 0.5;
    this.mat.uniforms.uNage.value = fixe ? 0 : this.t;
    const x = fixe ? 0 : TRAJET[0] + (TRAJET[1] - TRAJET[0]) * u;
    this.mesh.position.set(JOSEPH.x + x, NIVEAU_EAU + 0.015, LARGE + (fixe ? 0 : Math.sin(u * Math.PI) * 0.25));
  }

  detruire(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mat.dispose();
    this.cible.dispose();
  }
}
