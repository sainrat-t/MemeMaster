/**
 * Le tampon « RENVOYÉ » que Floyd donne au joueur : le même objet au village (`monde/tampon.ts`) et dans le mini-jeu.
 * L'encre est en y = 0, tournée vers -Y ; le manche monte vers +Y. Le bras part vers le haut à droite, pour sortir de l'écran par le coin.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { boule, fondre, forme, tige, tour } from '../../poc/scene/village/fonte.js';

/** Couleurs du bras qui tient le tampon : celles du joueur. */
export interface Bras {
  main: string;
  poil: string;
  manche: string;
  poignet: string;
  rayures?: string;
}

/** L'empreinte, à l'envers sur le caoutchouc comme sur un vrai tampon. */
function empreinte(): THREE.Mesh {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 248;
  const c = cv.getContext('2d')!;
  c.fillStyle = '#d0231d';
  c.fillRect(0, 0, 512, 248);
  c.strokeStyle = c.fillStyle = '#7d0f0b';
  c.lineWidth = 12;
  c.strokeRect(22, 22, 468, 204);
  c.translate(512, 0);
  c.scale(-1, 1);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '700 96px Fredoka, sans-serif';
  c.fillText('RENVOYÉ', 256, 130, 420);
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.32), new THREE.MeshLambertMaterial({ map }));
  m.rotation.x = Math.PI / 2;
  m.position.y = -0.002;
  return m;
}

/** Le tampon seul. */
export function creerTampon(contour = 0.011): THREE.Group {
  const g = new THREE.Group();
  g.add(
    fondre(
      [
        forme(new RoundedBoxGeometry(0.74, 0.06, 0.36, 2, 0.02), '#d0231d', [0, 0.03, 0]),
        forme(new RoundedBoxGeometry(0.78, 0.1, 0.4, 3, 0.035), '#a8713f', [0, 0.105, 0]),
        forme(new RoundedBoxGeometry(0.5, 0.02, 0.2, 2, 0.008), '#c98f55', [0, 0.158, 0]),
        forme(tour([[0.1, 0], [0.075, 0.05], [0.05, 0.12], [0.052, 0.2], [0.1, 0.27], [0.115, 0.34], [0.08, 0.41], [0, 0.43]], 20, 4), '#8a5230', [0, 0.15, 0]),
      ],
      { contour },
    ),
    empreinte(),
  );
  return g;
}

/** Le tampon et le bras du joueur, vus de près. */
export function creerTamponEnMain({ main: ton, poil, manche, poignet, rayures }: Bras): THREE.Group {
  const g = creerTampon();
  const fonce = `#${new THREE.Color(ton).multiplyScalar(0.82).getHexString()}`;
  // La main : une paume dodue et trois doigts refermés sur le manche
  const main = fondre(
    [
      forme(boule(0.15, 20, 14), ton, [0.06, 0.36, -0.02], [0, 0, -0.5], [1.15, 0.95, 1]),
      ...[-1, 0, 1].map((i) => forme(tige(0.045, 0.13, 6, 12), i ? ton : fonce, [-0.045, 0.36 + i * 0.078, 0.115], [0, 0.35, Math.PI / 2 + 0.12], [1, 1, 0.9])),
      forme(tige(0.042, 0.1, 6, 12), fonce, [0.0, 0.5, 0.07], [0.5, 0, 0.9]),
    ],
    { contour: 0.01 },
  );
  const bague = (y: number, c: string) => forme(tour([[0, y], [0.18, y + 0.005], [0.19, y + 0.04], [0.186, y + 0.075], [0, y + 0.08]], 22, 3), c);
  const bras = fondre(
    [
      forme(tour([[0.1, 0], [0.12, 0.1], [0.12, 0.26]], 18, 3), poil),
      forme(tour([[0, 0.2], [0.17, 0.205], [0.176, 0.275], [0.2, 0.8], [0.25, 2.6]], 22, 4), manche),
      bague(0.18, poignet),
      ...(rayures ? [0.42, 0.62, 0.82, 1.02, 1.22].map((y) => bague(y, rayures)) : []),
    ],
    { contour: 0.011 },
  );
  bras.position.set(0.12, 0.38, -0.04);
  bras.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.8, 0.62, -0.12).normalize());
  g.add(main, bras);
  return g;
}
