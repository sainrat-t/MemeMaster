/**
 * Le fond derrière Floyd change de ton à chaque niveau : le mur, les casiers et une lueur dans son dos.
 * Le comptoir, Floyd et les colis gardent leurs couleurs, sinon on ne lirait plus les défauts.
 */
import * as THREE from 'three';

interface Ton {
  /** Multiplie les couleurs du mur et des casiers. */
  mur: string;
  /** Lumière ajoutée par-dessus. */
  eclat: string;
  halo: string;
  /** 0 à 1. */
  force: number;
}

/** Un ton par niveau : normal, vert, bleu, violet, doré, rouge irisé, blanc incandescent bleuté. */
const TONS: readonly Ton[] = [
  { mur: '#ffffff', eclat: '#000000', halo: '#fff3cf', force: 0 },
  { mur: '#b4e39c', eclat: '#0d2408', halo: '#b9ff9a', force: 0.26 },
  { mur: '#6fabff', eclat: '#0b3268', halo: '#6fbaff', force: 0.34 },
  { mur: '#9a86ff', eclat: '#1f1260', halo: '#ae90ff', force: 0.36 },
  { mur: '#ffd257', eclat: '#4a2f00', halo: '#ffe07a', force: 0.46 },
  { mur: '#ff7a80', eclat: '#4f0712', halo: '#ff6a7c', force: 0.5 },
  { mur: '#9ed2ff', eclat: '#37648f', halo: '#d9efff', force: 0.48 },
];
const IRISE = 5;
const ICONIQUE = 6;
const FONDU = 1.4;

export class Ambiance {
  private readonly halo: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly mur = new THREE.Color('#ffffff');
  private readonly eclat = new THREE.Color('#000000');
  private readonly but = { mur: new THREE.Color(), eclat: new THREE.Color(), halo: new THREE.Color() };
  private niveau = 0;
  private force = 0;

  constructor(scene: THREE.Scene, private readonly fonds: THREE.MeshLambertMaterial[], niveau: number) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const c = cv.getContext('2d')!;
    const d = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    d.addColorStop(0, 'rgba(255,255,255,1)');
    d.addColorStop(0.45, 'rgba(255,255,255,.5)');
    d.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = d;
    c.fillRect(0, 0, 256, 256);
    this.halo = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, 5.6),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
    );
    // Entre les piles de colis et Floyd
    this.halo.position.set(0, 2.75, 0.86);
    scene.add(this.halo);
    this.passer(niveau);
    this.maj(99, 0);
  }

  passer(niveau: number): void {
    this.niveau = Math.min(TONS.length - 1, Math.max(0, niveau));
  }

  maj(dt: number, t: number): void {
    const ton = TONS[this.niveau];
    const { but } = this;
    but.mur.set(ton.mur);
    but.eclat.set(ton.eclat);
    but.halo.set(ton.halo);
    let force = ton.force;
    if (this.niveau === IRISE) {
      // Un rouge qui glisse du rose à l'orangé, comme une nacre
      const v = Math.sin(t * 0.9) * 0.06;
      but.mur.offsetHSL(v, 0, 0);
      but.halo.offsetHSL(-v * 1.6, 0, 0);
    } else if (this.niveau === ICONIQUE) force += Math.sin(t * 1.6) * 0.08;
    const k = 1 - Math.exp((-dt * 3) / FONDU);
    this.mur.lerp(but.mur, k);
    this.eclat.lerp(but.eclat, k);
    this.halo.material.color.lerp(but.halo, k);
    this.force += (force - this.force) * k;
    this.halo.material.opacity = this.force;
    this.halo.visible = this.force > 0.005;
    for (const m of this.fonds) {
      m.color.copy(this.mur);
      // Le courrier prend moins de lumière que les casiers : il garde ses couleurs et s'en détache
      m.emissive.copy(this.eclat).multiplyScalar(m.userData.cle === 'courrier' ? 0.2 : 1);
    }
  }
}
