// Le journal de voyage d'Erickson, rendu avec le moteur du village : les îles visitées, et une photo par gagnant.
const B = 'http://localhost:5186';
const O = await import('http://127.0.0.1:4191/objets.js?c');
const { T, U } = O;
const { forme: F, Lot, materiauLot } = await import(B + '/src/monde/lot.ts');
const { chantier, finir } = await import(B + '/src/monde/piece.ts');
const { cinema } = await import(B + '/src/monde/batiments.ts');
const { planter } = await import(B + '/src/monde/nature.ts');
const { creerEclairageStudio } = await import(B + '/src/poc/scene/village/eclairageStudio.js');
const PI = Math.PI, U0 = 14, P = (40 * PI) / 180; // une île fait 14 unités du village ; caméra plongeante de 40°
const hasard = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const galet = (R, h, g, biseau = 0.3) => { const r = hasard(g), n = 11, pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * 2 * PI, k = 0.9 + r() * 0.2; pts.push(new T.Vector2(Math.cos(a) * R * k, Math.sin(a) * R * k)); } const e = new T.ExtrudeGeometry(new T.Shape(new T.SplineCurve([...pts, pts[0]]).getPoints(64)), { depth: h, bevelEnabled: biseau > 0, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 4 }); e.rotateX(-PI / 2); return e; };
const champ = { massif() {}, suivre() {}, suivreFixe() {} };
const AFF = [['#c8433c', '#ffcf3f'], ['#3f6fb8', '#f4efe2'], ['#2f7f76', '#ffd9a0'], ['#7a4bb0', '#ffb3cf'], ['#e08a3c', '#1f2a4d']];
let CINE = null;
const cine = () => { if (!CINE) { const ch = chantier(); cinema(ch, 0, 0); for (let a = 0; a < 5; a++) ch.fin.ajoute(F.boite(1.02, 1.5, 0.03, 0.02), AFF[a], { x: (a - 2) * 1.36, y: 3.28, z: 0.63 }); CINE = new T.Group(); finir(CINE, ch); } return CINE.clone(); };
const BIOMES = [['palmier', 'palmier', 'buisson'], ['sapin', 'sapin', 'rocher'], ['chene', 'clair', 'hortensia'], ['fleuri', 'fleuri', 'azalee'], ['erable', 'erable', 'souche'], ['bouleau', 'clair', 'buisson'], ['cypres', 'chene', 'hortensia']];

function ile(sc, mer, dur, id, x, z) {
  const r = hasard(1000 + id * 37), g = 100 + id * 7, R = 6.3 + r() * 0.8, b = BIOMES[id % BIOMES.length];
  mer.ajoute(galet(R * 1.62, 0.02, g, 0), '#66cbd5', { x, y: -0.5, z }); mer.ajoute(galet(R * 1.36, 0.02, g, 0), '#94e1e0', { x, y: -0.42, z }); mer.ajoute(galet(R * 1.14, 0.02, g, 0), '#ecfcf7', { x, y: -0.34, z });
  dur.ajoute(galet(R, 0.5, g), ['#e6c98c', '#f9e6b6'], { x, y: -0.3, z });
  const vert = b[0] === 'erable' ? ['#86a84c', '#b3cc6a'] : b[0] === 'sapin' ? ['#5f9c57', '#86c274'] : ['#6fae52', '#98d06e'];
  dur.ajoute(galet(R * 0.8, 0.5, g), vert, { x, y: 0.2, z: z - R * 0.08 });
  const c = cine(); c.scale.setScalar(0.92); c.position.set(x, 0.95, z + 0.4); sc.add(c);
  dur.ajoute(F.boite(1.7, 0.1, 3.2, 0.04), ['#d9bd84', '#ecd6a2'], { x, y: 0.98, z: z + 2.6 });
  const pl = [], n = 8; for (let j = 0; j < n; j++) { const a = PI * (0.92 + (j / (n - 1)) * 1.16), d = R * (0.66 + r() * 0.12); pl.push({ t: b[j % 2], x: x + Math.cos(a) * d, y: 0.9, z: z + Math.sin(a) * d * 0.92, s: 1.05 + r() * 0.35 }); }
  for (const c2 of [-1, 1]) { pl.push({ t: b[2], x: x + c2 * (3.4 + r()), y: 0.9, z: z + 2.7 + r() * 0.8, s: 0.95 }); }
  return pl;
}

/** Une vue de vues.json : les îles déjà visitées, à l'échelle du moment. */
export async function vue(v, k = 3) {
  const s = v.s / U0, sc = new T.Scene(); sc.background = new T.Color('#56c5d0'); creerEclairageStudio(sc, 0.5);
  const W = v.l / s, H = v.h / s / Math.sin(P), D = Math.max(W, H) * 0.6 + 20;
  const so = new T.DirectionalLight('#fff2d6', 1.5); so.position.set(-0.45 * D, 0.95 * D, 0.45 * D); so.castShadow = true; so.shadow.mapSize.set(4096, 4096); Object.assign(so.shadow.camera, { left: -D, right: D, top: D, bottom: -D, near: 0.1, far: D * 3 }); so.shadow.bias = -0.0008; so.shadow.normalBias = 0.12; sc.add(so);
  const mer = new Lot(), dur = new Lot(), r = hasard(31), pl = [];
  const pos = v.iles.map(([id, x, y]) => [id, (x - v.l / 2) / s, (y - v.h / 2) / s / Math.sin(P)]);
  for (const [id, x, z] of pos) pl.push(...ile(sc, mer, dur, id, x, z));
  const pas = 26 / s; // vagues : une densité constante à l'écran
  for (let x = -W / 2; x < W / 2; x += pas) for (let z = -H / 2; z < H / 2; z += pas * 1.4) { const a = x + r() * pas, b = z + r() * pas * 1.4; if (r() < 0.45 || pos.some(([, p, q]) => Math.hypot(p - a, q - b) < 12)) continue; mer.ajoute(F.boite((4 + r() * 5) / s, 0.02, 1.1 / s, 0.01, 1), '#a5e3e4', { x: a, y: 0, z: b }); }
  sc.add(mer.mesh(materiauLot(), { ombre: false }), dur.mesh(materiauLot(), { contour: Math.max(0.04, 0.55 / s / 3) }), planter(pl, champ));
  const fond = new T.Mesh(new T.PlaneGeometry(W * 3, H * 3), new T.MeshLambertMaterial({ color: '#4fb9c9' })); fond.rotation.x = -PI / 2; fond.position.y = -0.7; fond.receiveShadow = true; sc.add(fond);
  sc.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
  const cam = new T.OrthographicCamera(-W / 2, W / 2, v.h / s / 2, -v.h / s / 2, 0.1, D * 6); cam.position.set(0, Math.sin(P) * D * 2, Math.cos(P) * D * 2); cam.lookAt(0, 0, 0);
  const re = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); re.setPixelRatio(1); re.setSize(v.l * k, v.h * k, false); re.shadowMap.enabled = true; re.shadowMap.type = T.PCFSoftShadowMap; U.uCourbure.value = 0; U.uRayonTrou.value = 0; re.render(sc, cam);
  const o = await O.envoyer(re, v.nom + '.jpg', 'image/jpeg'); re.dispose(); re.forceContextLoss(); return o;
}

/** La planche des photos : Erickson et le gagnant devant le cinéma, 6 par rangée. */
export async function photos(avatars, nom = 'journal-photos.jpg', n = 260) {
  const c = document.createElement('canvas'); c.width = n * Math.min(6, avatars.length); c.height = n * Math.ceil(avatars.length / 6); const x = c.getContext('2d');
  const re = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); re.setPixelRatio(1); re.setSize(n, n, false); re.shadowMap.enabled = true; re.shadowMap.type = T.PCFSoftShadowMap; U.uCourbure.value = 0; U.uRayonTrou.value = 0;
  const G = ['saluer', 'applaudir', 'saluer', 'repos'];
  for (let i = 0; i < avatars.length; i++) {
    const r = hasard(50 + i * 13), sc = new T.Scene(); sc.background = new T.Color(['#8fd3f2', '#a8def0', '#ffd9b0', '#bfe3f6'][i % 4]); creerEclairageStudio(sc, 0.6);
    const so = new T.DirectionalLight('#fff2d6', 1.1); so.position.set(-4, 8, 7); so.castShadow = true; so.shadow.mapSize.set(1024, 1024); Object.assign(so.shadow.camera, { left: -7, right: 7, top: 9, bottom: -5 }); sc.add(so);
    const b = BIOMES[i % BIOMES.length], ci = cine(); ci.position.z = -3; sc.add(ci);
    const l = new Lot(); l.ajoute(F.boite(40, 0.2, 40, 0.05), ['#8cc665', '#98d06e'], { y: -0.12 }); sc.add(l.mesh(materiauLot(), { contour: 0 }));
    sc.add(planter([{ t: b[0], x: -5.4, z: -3.5, s: 1.4 }, { t: b[1], x: 5.4, z: -3.5, s: 1.4 }], champ));
    const c2 = i % 2 ? 1 : -1; sc.add(O.perso('gerant', c2 * 0.5, 0, -c2 * 0.2, i % 3 === 1 ? 'saluer' : 'tenir', 0.4), O.perso(avatars[i], -c2 * 0.5, 0.05, c2 * 0.18, G[i % 4], 0.35 + r() * 0.2));
    sc.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 60); cam.position.set((r() - 0.5) * 0.9, 1.35, 4.05); cam.lookAt((r() - 0.5) * 0.08, 1.06, 0); cam.rotation.z += (r() - 0.5) * 0.09; re.render(sc, cam); x.drawImage(re.domElement, (i % 6) * n, Math.floor(i / 6) * n);
  }
  const b = await new Promise((f) => c.toBlob(f, 'image/jpeg', 0.9)); const a = await fetch('http://127.0.0.1:4191/' + nom, { method: 'POST', body: b }); re.dispose(); re.forceContextLoss(); return nom + ' ' + b.size + ' ' + a.status;
}

/** Planche d'îles détourées pour le prototype : 14 modèles, 4 par rangée, fond transparent. */
export async function planche(nom = 'iles.webp', w = 600, h = 520, n = 14) {
  const VU = 24, c = document.createElement('canvas'); c.width = w * 4; c.height = h * Math.ceil(n / 4); const x = c.getContext('2d');
  const re = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); re.setPixelRatio(1); re.setSize(w, h, false); re.setClearColor(0, 0); re.shadowMap.enabled = true; re.shadowMap.type = T.PCFSoftShadowMap; U.uCourbure.value = 0; U.uRayonTrou.value = 0;
  for (let i = 0; i < n; i++) {
    const sc = new T.Scene(); creerEclairageStudio(sc, 0.5); const so = new T.DirectionalLight('#fff2d6', 1.5); so.position.set(-14, 30, 14); so.castShadow = true; so.shadow.mapSize.set(2048, 2048); Object.assign(so.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 0.1, far: 80 }); so.shadow.bias = -0.0008; so.shadow.normalBias = 0.08; sc.add(so);
    const mer = new Lot(), dur = new Lot(); const pl = ile(sc, mer, dur, i, 0, 0);
    sc.add(mer.mesh(materiauLot(), { ombre: false }), dur.mesh(materiauLot(), { contour: 0.06 }), planter(pl, champ)); sc.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
    const cam = new T.OrthographicCamera(-VU / 2, VU / 2, (VU * h) / w / 2, (-VU * h) / w / 2, 0.1, 120); cam.position.set(0, Math.sin(P) * 50, Math.cos(P) * 50); cam.lookAt(0, 0, 0); re.render(sc, cam); x.drawImage(re.domElement, (i % 4) * w, Math.floor(i / 4) * h);
  }
  const b = await new Promise((f) => c.toBlob(f, 'image/webp', 0.86)); const a = await fetch('http://127.0.0.1:4191/' + nom, { method: 'POST', body: b }); re.dispose(); re.forceContextLoss(); return nom + ' ' + b.type + ' ' + b.size + ' ' + a.status;
}
