const B = 'http://localhost:5186';
const T = await import(B + '/node_modules/.vite/deps/three.js?v=a48f3941');
const { forme: F, Lot, materiauLot } = await import(B + '/src/monde/lot.ts');
const { piece, papierPeint, parquet, boiseries, chantier, finir, guirlande, applique } = await import(B + '/src/monde/piece.ts');
const { forme, boule, tour, anneau, tige, fut } = await import(B + '/src/poc/scene/village/fonte.js');
const TC = await import(B + '/src/poc/scene/village/tenuesCommunes.js');
const CC = await import(B + '/src/poc/scene/village/chapeauxCommuns.js');
const VE = await import(B + '/src/poc/scene/village/vestiaire.js');
const W = await import(B + '/src/monde/villageois.ts');
const { creerEclairageStudio } = await import(B + '/src/poc/scene/village/eclairageStudio.js');
const { uniformsCourbure: U } = await import(B + '/src/monde/courbure.ts');
const I = await import(B + '/src/monde/interieurs.ts');
export { T, U, W, I };
const NUIT = '#2b2f74', NUIT2 = '#3d429a', OR = '#f0be4a', OR2 = '#ffdf8a', CREME = '#fff3d6', BOIS = '#6a3f2c', BOIS2 = '#8a563a';
const PI = Math.PI, hasard = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
const CONF = ['#ff7fa8', '#ffcf3f', '#8ff0e0', '#ffffff', '#9db4ff', '#ff8a5c'];

if (!TC.TENUES_COMMUNES.some((t) => t.id === 'minuit')) {
  TC.TENUES_COMMUNES.push({
    id: 'minuit', nom: 'Costume de minuit', manche: { c: '#E9B53E', poignet: '#FFF8EA' }, bas: { c: '#2B2F5E', l: 0.95 },
    peindre(x) {
      TC.fond(x, '#E2A92F');
      const r = hasard(11);
      const tons = ['#FFE48F', '#F6C752', '#D59A24', '#FFF3C4', '#EDB73C'];
      for (let j = 0; j < 27; j++) for (let i = 0; i < 54; i++) { x.fillStyle = tons[Math.floor(r() * 5)]; x.beginPath(); x.arc((i + (j % 2) / 2) * 19 + 8, j * 19 + 9, 8.4, 0, 7); x.fill(); }
      TC.encolure(x, '#FFFDF6', '#1F234F', 84, 0.15);
      for (const s of [-1, 1]) TC.plein(x, '#1F234F', [[512 + s * 84, 0], [512 + s * 168, 0], [512 + s * 140, TC.yc(0.235)], [512, TC.yc(0.13)], [512, TC.yc(0.155)]]);
      TC.trait(x, '#B57F1C', 6, [[512, TC.yc(0.13)], [512, 512]]);
    },
    relief: () => [TC.colRond('#1F234F', 0.092, 0.017),
      ...[-1, 1].map((s) => forme(boule(0.026), '#C8322A', [s * 0.03, 0.272, 0.118], [0, 0, s * 0.35], [1.15, 0.8, 0.6])), forme(boule(0.013), '#8E1F1A', [0, 0.272, 0.13]),
      ...[0.115, 0.07].map((h) => TC.bouton('#1F234F', h, 0, 0.011)),
      forme(tige(0.009, 0.03), '#FFF8EA', TC.face(0.2, 42, 0), [0, 0.7, PI / 2], [1, 1, 0.6])],
  });
  VE.TENUES.push('minuit');
  CC.CHAPEAUX_COMMUNS.push({
    id: 'minuit', nom: 'Haut-de-forme de minuit',
    formes: () => {
      const l = [
        forme(tour([[0.1, -0.022], [0.2, -0.026], [0.226, -0.012], [0.214, -0.004], [0.15, -0.006], [0.136, 0.03], [0.134, 0.11], [0.146, 0.186], [0.138, 0.194], [0, 0.196]], 32, 3), NUIT),
        forme(fut(0.141, 0.144, 0.046, 32), OR, [0, 0.03, 0]), forme(anneau(0.221, 0.007, 6, 36), OR, [0, -0.013, 0], [PI / 2, 0, 0]), forme(anneau(0.144, 0.006, 6, 32), OR, [0, 0.19, 0], [PI / 2, 0, 0]),
        // le cadran, arrêté à minuit
        forme(fut(0.056, 0.056, 0.022, 28), OR, [0, 0.092, 0.134], [PI / 2, 0, 0]), forme(fut(0.046, 0.046, 0.026, 28), CREME, [0, 0.092, 0.136], [PI / 2, 0, 0]),
        forme(tige(0.0042, 0.026), '#1F234F', [-0.004, 0.107, 0.152]), forme(tige(0.0052, 0.015), '#C8322A', [0.005, 0.101, 0.152]), forme(boule(0.007, 8, 6), '#1F234F', [0, 0.092, 0.152]),
      ];
      for (let i = 0; i < 12; i++) { const a = i * PI / 6; l.push(forme(boule(0.0032, 6, 5), '#1F234F', [Math.sin(a) * 0.038, 0.092 + Math.cos(a) * 0.038, 0.15])); }
      for (const [a, y] of [[0.8, 0.15], [1.6, 0.1], [2.5, 0.155], [-0.85, 0.12], [-1.6, 0.16], [-2.5, 0.1], [0.62, 0.075], [-0.62, 0.165]]) l.push(forme(boule(0.0085, 7, 5), OR2, [Math.sin(a) * 0.139, y, Math.cos(a) * 0.139]));
      return l;
    },
    pose: [0, 0, -0.1],
  });
  VE.CHAPEAUX.push('minuit');
}

/** Une machine à pop-corn, remplie de confettis. */
export function machine(s) {
  const r = hasard(5);
  for (const c of [-1, 1]) { s.dur.ajoute(F.tore(0.24, 0.045, 28), OR, { x: c * 0.5, y: 0.28, z: 0 , ry: PI / 2 }); s.dur.ajoute(F.sphere(0.07, 12), OR, { x: c * 0.52, y: 0.28 }); for (let i = 0; i < 4; i++) s.fin.ajoute(F.cylindre(0.017, 0.017, 0.46, 8), OR2, { x: c * 0.5, y: 0.28, rx: (i * PI) / 4 }); }
  s.dur.ajoute(F.boite(0.92, 0.6, 0.64, 0.08), [NUIT, NUIT2], { y: 0.6 });
  for (let i = 0; i < 5; i++) s.fin.ajoute(F.boite(0.09, 0.46, 0.03, 0.01), i % 2 ? CREME : OR, { x: -0.34 + i * 0.17, y: 0.6, z: 0.32 });
  s.dur.ajoute(F.boite(1.06, 0.09, 0.78, 0.04), OR, { y: 0.93 });
  for (const x of [-1, 1]) for (const z of [-1, 1]) s.dur.ajoute(F.cylindre(0.028, 0.028, 0.78, 10), OR, { x: x * 0.42, y: 1.36, z: z * 0.27 });
  s.fin.ajoute(F.boite(0.82, 0.76, 0.02, 0.01), '#59609f', { y: 1.35, z: -0.27 });
  for (let i = 0; i < 330; i++) { const x = (r() - 0.5) * 0.76, z = (r() - 0.5) * 0.5, h = 0.42 - Math.abs(x) * 0.42 - Math.abs(z) * 0.2; s.fin.ajoute(F.boite(0.07, 0.07, 0.012, 0.004, 1), CONF[i % 6], { x, y: 1.0 + h * (0.55 + r() * 0.45), z: z + 0.03, rx: r() * 3, ry: r() * 3, rz: r() * 3 }); }
  for (let i = 0; i < 26; i++) s.fin.ajoute(F.boite(0.06, 0.06, 0.01, 0.004, 1), CONF[i % 6], { x: (r() - 0.5) * 0.74, y: 1.4 + r() * 0.3, z: (r() - 0.5) * 0.46, rx: r() * 3, ry: r() * 3, rz: r() * 3 });
  s.dur.ajoute(F.boite(1.04, 0.12, 0.76, 0.05), OR, { y: 1.78 });
  s.dur.ajoute(F.boite(0.92, 0.3, 0.62, 0.12), [NUIT2, NUIT], { y: 1.96 });
  s.dur.ajoute(F.cylindre(0.03, 0.3, 0.2, 20), NUIT2, { y: 2.18 }); s.dur.ajoute(F.sphere(0.085, 14), OR2, { y: 2.32 });
  for (let i = 0; i < 6; i++) s.ampoule.ajoute(F.sphere(0.045, 10), i % 2 ? '#fff1c0' : '#ffdf86', { x: -0.38 + i * 0.152, y: 1.96, z: 0.33 });
}
/** Boule à facettes, accrochée à (0, h, 0). */
export function facettes(s, h, y = h - 0.9, r = 0.46) {
  s.dur.ajoute(F.cylindre(0.2, 0.2, 0.08, 20), OR, { y: h - 0.04 });
  s.fin.ajoute(F.cylindre(0.02, 0.02, h - y - r, 8), OR, { y: (h + y + r) / 2 }); s.dur.ajoute(F.cylindre(0.1, 0.14, 0.1, 18), OR, { y: y + r + 0.02 });
  s.dur.ajoute(F.sphere(r * 0.97, 30), '#6f78b8', { y });
  const g = hasard(9), tons = ['#dfe6ff', '#aebaf0', '#ffffff', '#8c98dc', '#ffe9ad', '#ffc9dc', '#b9f3ea'];
  const n = 15;
  for (let j = 1; j < n; j++) { const f = (j / n) * PI, rr = Math.sin(f) * r, m = Math.max(4, Math.round((rr * 2 * PI) / 0.098));
    for (let i = 0; i < m; i++) { const a = (i / m) * 2 * PI + j * 0.2; const k = g(); (k > 0.9 ? s.ampoule : s.fin).repere({ ry: a }).ajoute(F.boite(0.083, 0.083, 0.02, 0.006, 1), k > 0.9 ? '#ffffff' : tons[Math.floor(g() * 7)], { y: y + Math.cos(f) * r, z: rr, rx: f - PI / 2 }); } }
}
/** Grande horloge : une bobine de film pour cadran, arrêtée à minuit. */
export function horloge(s) {
  const b = [BOIS, BOIS2];
  s.dur.ajoute(F.boite(1.0, 0.36, 0.62, 0.07), b, { y: 0.18 }); s.dur.ajoute(F.boite(0.76, 1.5, 0.48, 0.07), b, { y: 1.06 }); s.dur.ajoute(F.boite(0.9, 0.12, 0.58, 0.04), OR, { y: 0.4 });
  s.fin.ajoute(F.boite(0.5, 1.12, 0.03, 0.05), '#20234f', { y: 1.08, z: 0.24 });
  s.fin.ajoute(F.cylindre(0.02, 0.02, 0.72, 8), OR2, { x: 0.05, y: 1.22, z: 0.29, rz: 0.12 }); s.dur.ajoute(F.cylindre(0.15, 0.15, 0.05, 24), OR, { x: 0.095, y: 0.84, z: 0.3, rx: PI / 2 });
  s.dur.ajoute(F.boite(1.0, 0.13, 0.6, 0.05), OR, { y: 1.86 });
  s.dur.ajoute(F.cylindre(0.72, 0.72, 0.4, 44), b, { y: 2.5, rx: PI / 2 }); s.dur.ajoute(F.tore(0.68, 0.065, 48), OR, { y: 2.5, z: 0.2 });
  s.fin.ajoute(F.cylindre(0.64, 0.64, 0.04, 44), CREME, { y: 2.5, z: 0.2, rx: PI / 2 });
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI + PI / 5; s.fin.ajoute(F.cylindre(0.15, 0.15, 0.03, 26), '#cfd6f2', { x: Math.sin(a) * 0.35, y: 2.5 + Math.cos(a) * 0.35, z: 0.215, rx: PI / 2 }); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * PI; s.fin.ajoute(F.boite(0.035, i % 3 ? 0.05 : 0.1, 0.02, 0.01), NUIT, { x: Math.sin(a) * 0.565, y: 2.5 + Math.cos(a) * 0.565, z: 0.235, rz: -a }); }
  s.dur.ajoute(F.boite(0.055, 0.46, 0.03, 0.02), NUIT, { x: -0.028, y: 2.7, z: 0.265 }); s.dur.ajoute(F.boite(0.07, 0.3, 0.03, 0.02), '#c8322a', { x: 0.034, y: 2.62, z: 0.285 }); s.dur.ajoute(F.sphere(0.075, 14), OR, { y: 2.5, z: 0.28, sz: 0.5 });
  for (const c of [-1, 1]) s.dur.ajoute(F.sphere(0.09, 14), OR, { x: c * 0.44, y: 1.98 });
  s.dur.ajoute(F.sphere(0.12, 14), OR, { y: 3.32 });
}

const chantierVide = () => chantier();
const site = (ch, p = {}) => ({ dur: ch.dur.repere(p), fin: ch.fin.repere(p), vitre: ch.vitre.repere(p), ampoule: ch.ampoule.repere(p) });
export const envoyer = async (r, nom, type) => { const b = await new Promise((f) => r.domElement.toBlob(f, type, 0.92)); const a = await fetch('http://127.0.0.1:4191/' + nom, { method: 'POST', body: b }); return `${nom} ${b.size} ${a.status}`; };
const rendu = (l, h, alpha) => { const r = new T.WebGLRenderer({ antialias: true, alpha, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(l, h, false); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; U.uCourbure.value = 0; U.uRayonTrou.value = 0; return r; };
export const perso = (av, x, z, ry, anim, t) => { const p = av === 'gerant' ? W.versPnj('gerant') : W.versVillageois(av); p.play(anim); for (let n = 0; n < t * 40; n++) p.update(0.025); const g = new T.Group(); g.add(p.group); g.scale.setScalar(1.25); g.position.set(x, 0, z); g.rotation.y = ry; p.group.traverse((m) => { if (m.isMesh) m.frustumCulled = false; }); return g; };
export const LAPIN = { espece: 'lapin', fourrure: 0, tenue: 'minuit', chapeau: 'minuit' };

/** Un objet seul, sur fond transparent, cadré sur sa boîte. */
export async function seul(nom, bati, [l, h], ry = -0.4) {
  const sc = new T.Scene(); creerEclairageStudio(sc, 0.62);
  const g = new T.Group(); sc.add(g);
  if (typeof bati === 'function') { const ch = chantierVide(); bati(site(ch)); finir(g, ch); } else g.add(bati);
  g.rotation.y = ry; g.updateMatrixWorld(true); g.traverse((m) => { if (m.isMesh) m.frustumCulled = false; });
  const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()), d = b.getSize(new T.Vector3());
  const cam = new T.PerspectiveCamera(22, l / h, 0.01, 100); const dist = Math.max(d.y, (d.x * h) / l) * 0.54 / Math.tan((11 * PI) / 180) + d.z / 2;
  cam.position.set(c.x, c.y + dist * 0.14, c.z + dist); cam.lookAt(c); const r = rendu(l, h, true); r.setClearColor(0, 0); r.render(sc, cam);
  const o = await envoyer(r, nom, 'image/png'); r.dispose(); r.forceContextLoss(); return o;
}

/** Le hall de ton cinéma, avec les cinq objets. */
export async function soiree(nom, l, h, o = {}) {
  const lieu = I.creerHall(); const sc = lieu.scene; const j = new T.Vector3(0, 0, 3); lieu.maj(0.016, 1, j, 5);
  if (o.films) { lieu.affiches(o.films, []); await new Promise((f) => setTimeout(f, 2500)); }
  sc.traverse((m) => { if (m.isLight) m.intensity *= m.isDirectionalLight ? 0.8 : 0.82; });
  const ch = chantierVide();
  horloge(site(ch, { x: -1.75, z: 5.6, ry: 0.3 })); machine(site(ch, { x: 1.8, z: 6.0, ry: -0.35 })); facettes(site(ch, { x: 0.1, z: 5.2 }), 6.6, 4.05, 0.56);
  const r0 = hasard(77); for (let i = 0; i < 110; i++) ch.fin.ajoute(F.boite(0.085, 0.085, 0.012, 0.004, 1), CONF[i % 6], { x: (r0() - 0.5) * 6, y: i < 60 ? 0.05 : 0.7 + r0() * 4.6, z: 3.6 + r0() * 4.2, rx: i < 60 ? PI / 2 : r0() * 3, ry: r0() * 3, rz: r0() * 3 });
  finir(sc, ch);
  // reflets de la boule sur les murs
  const pt = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  for (let i = 0; i < 90; i++) { const q = 0.13 + r0() * 0.12; const m = new T.Mesh(new T.PlaneGeometry(q, q * 1.3), new T.MeshBasicMaterial({ map: pt, color: ['#fff2c0', '#c9d3ff', '#ffc9dc'][i % 3], transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending })); m.position.set((r0() - 0.5) * 9, 0.4 + r0() * 6.4, 0.3); m.rotation.z = r0(); sc.add(m); }
  sc.add(perso(LAPIN, -0.36, 6.7, 0.12, o.a1 ?? 'saluer', o.t1 ?? 0.45), perso('gerant', 0.66, 6.55, -0.2, o.a2 ?? 'applaudir', 0.4));
  const cam = new T.PerspectiveCamera(o.fov ?? 40, l / h, 0.1, 60); cam.position.set(...(o.cam ?? [0, 1.9, 13.4])); cam.lookAt(...(o.vers ?? [0, 2.2, 5]));
  const r = rendu(l, h, false); r.render(sc, cam); const s = await envoyer(r, nom, 'image/jpeg'); lieu.detruire(); r.dispose(); r.forceContextLoss(); return s;
}
export const chapeau = () => CC.chapeauCommun('minuit');
