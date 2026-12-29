// Les deux prix du blog, rendus avec le moteur du village : la une encadrée (Mythic) et Le Piquant de cristal (Iconic).
// Même façon de lancer que objets-festival.js.
const O = await import('http://127.0.0.1:4191/objets.js?p1');
const { T, U } = O, PI = Math.PI;
const VERT = `varying vec3 vN; varying vec3 vP; varying vec3 vL; void main(){ vL = position; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * p; }`;
/** Un matériau brillant dessiné en code : reflets nets, sans carte d'environnement. */
const brillant = (corps, facettes) => new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: `varying vec3 vN; varying vec3 vP; varying vec3 vL;
  void main(){ vec3 n = ${facettes ? 'normalize(cross(dFdx(vP), dFdy(vP)))' : 'normalize(vN)'}; vec3 v = normalize(-vP); float f = pow(1. - clamp(dot(n, v), 0., 1.), 2.);
  vec3 r = reflect(-v, n); float h = r.y * .5 + .5; float s1 = smoothstep(.93, .97, dot(r, normalize(vec3(-.55, .65, .55)))); float s2 = smoothstep(.95, .975, dot(r, normalize(vec3(.75, .25, .6))));
  vec3 c; ${corps} gl_FragColor = vec4(c, 1.); }` });
const ROUGE = brillant('c = mix(vec3(.50,.01,.10), vec3(.90,.10,.26), h); c = mix(c, vec3(1.,.42,.52), f * .75); c += (s1 * .85 + s2 * .35) * vec3(1.,.9,.92);');
const CRISTAL = brillant(`float t = n.x * 1.7 + n.y * 2.3 + vL.y * .8; vec3 ir = .5 + .5 * cos(6.283 * (t * .45 + vec3(.0, .28, .55)));
  c = mix(vec3(.56,.76,.98), vec3(1.), smoothstep(.1, .85, h)); c = mix(c, vec3(.42,.66,.96), f * .55); c = mix(c, mix(vec3(.74,.88,1.), ir, .30), .30); c += (s1 * .7 + s2 * .4);`, true);
const OR = brillant('c = mix(vec3(.62,.38,.08), vec3(.98,.80,.36), h); c = mix(c, vec3(1.,.93,.66), f * .6); c += s1 * .6 + s2 * .25;');
const NUIT = brillant('c = mix(vec3(.08,.11,.24), vec3(.20,.27,.50), h); c = mix(c, vec3(.45,.56,.85), f * .5); c += s1 * .5;');
const m = (g, geo, mat, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => { const o = new T.Mesh(geo, mat); o.position.set(...p); o.rotation.set(...r); o.scale.set(...s); g.add(o); return o; };
const plaque = (l, h, texte, fond, encre) => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / l); const x = c.getContext('2d'); x.fillStyle = fond; x.fillRect(0, 0, c.width, c.height); x.fillStyle = encre; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `400 ${Math.round(c.height * 0.62)}px Anton, Impact, sans-serif`; x.fillText(texte, 256, c.height * 0.54); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return new T.Mesh(new T.PlaneGeometry(l, h), new T.MeshBasicMaterial({ map: t })); };

/** La une de la semaine, dans un cadre laqué rouge. */
export async function une(nom, photo, texte, [cx, cy, cl] = [0.19, 0.37, 0.59]) { // le cadrage : gauche, haut, largeur, en parts de la photo
  const img = await new Promise((ok, non) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = non; i.src = 'http://127.0.0.1:4191/' + photo; });
  const L = 1.5, H = 1.2, c = document.createElement('canvas'); c.width = 900; c.height = 720; const x = c.getContext('2d'), w = cl * img.width; x.drawImage(img, cx * img.width, cy * img.height, w, w * 0.8, 0, 0, 900, 720);
  if (photo.startsWith('nuit')) { x.globalCompositeOperation = 'color-dodge'; x.fillStyle = 'rgb(56,56,56)'; x.fillRect(0, 0, 900, 720); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const g = new T.Group(), e = 0.17, bord = (l, p, r) => { const f = new T.Shape(); f.moveTo(-l / 2 - e, e); f.lineTo(l / 2 + e, e); f.lineTo(l / 2, 0); f.lineTo(-l / 2, 0); f.closePath(); m(g, new T.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.012, bevelSegments: 6 }), ROUGE, p, r); };
  bord(L, [0, H / 2, 0], [0, 0, 0]); bord(L, [0, -H / 2, 0], [0, 0, PI]); bord(H, [L / 2, 0, 0], [0, 0, -PI / 2]); bord(H, [-L / 2, 0, 0], [0, 0, PI / 2]);
  const p = new T.Mesh(new T.PlaneGeometry(L, H), new T.MeshBasicMaterial({ map: t })); p.position.z = 0.05; g.add(p);
  for (const a of [-1, 1]) { m(g, new T.BoxGeometry(L + 0.05, 0.028, 0.03), OR, [0, a * (H / 2 + 0.005), 0.15]); m(g, new T.BoxGeometry(0.028, H + 0.05, 0.03), OR, [a * (L / 2 + 0.005), 0, 0.15]); for (const b of [-1, 1]) { m(g, new T.CylinderGeometry(0.15, 0.16, 0.2, 40), ROUGE, [a * (L / 2 + e * 0.55), b * (H / 2 + e * 0.55), 0.07], [PI / 2, 0, 0]); m(g, new T.SphereGeometry(0.085, 24, 16), OR, [a * (L / 2 + e * 0.55), b * (H / 2 + e * 0.55), 0.17], [0, 0, 0], [1, 1, 0.6]); } }
  m(g, new T.BoxGeometry(0.66, 0.2, 0.05), OR, [0, -H / 2 - 0.1, 0.18]); const q = plaque(0.6, 0.145, texte, '#fff3cf', '#1f2a4d'); q.position.set(0, -H / 2 - 0.1, 0.208); g.add(q);
  return O.seul(nom, g, [900, 780], -0.24);
}

/** Erickson taillé dans le cristal, avec ses lunettes, sur une bobine. */
export async function piquant(nom) {
  const g = new T.Group(), boule = (r, d = 2) => new T.IcosahedronGeometry(r, d);
  m(g, new T.CylinderGeometry(0.66, 0.72, 0.16, 48), NUIT, [0, 0.08, 0]); m(g, new T.CylinderGeometry(0.55, 0.6, 0.14, 48), OR, [0, 0.22, 0]);
  const q = plaque(0.62, 0.11, 'LE PIQUANT', '#1f2a4d', '#ffcf3f'); q.position.set(0, 0.09, 0.715); q.rotation.x = -0.18; g.add(q);
  m(g, boule(0.38), CRISTAL, [0, 0.66, 0], [0, 0, 0], [1, 1.08, 0.92]); // corps
  for (const s of [-1, 1]) { m(g, boule(0.15, 1), CRISTAL, [s * 0.18, 0.34, 0.2], [0, 0, 0], [1, 0.62, 1.35]); m(g, boule(0.115, 1), CRISTAL, [s * 0.36, 0.72, 0.2], [0, 0, s * 0.5], [0.8, 1.35, 0.9]); }
  m(g, boule(0.43), CRISTAL, [0, 1.25, 0.02], [0, 0, 0], [1.08, 0.94, 0.95]); // tête
  m(g, boule(0.17, 1), CRISTAL, [0, 1.13, 0.42], [0, 0, 0], [1, 0.82, 1.05]); m(g, new T.SphereGeometry(0.062, 20, 14), NUIT, [0, 1.17, 0.605], [0, 0, 0], [1.15, 0.9, 0.8]);
  for (const s of [-1, 1]) { m(g, new T.TorusGeometry(0.135, 0.026, 12, 36), NUIT, [s * 0.175, 1.31, 0.42], [0, s * 0.22, 0]); m(g, new T.SphereGeometry(0.036, 14, 10), NUIT, [s * 0.165, 1.31, 0.425]); m(g, boule(0.1, 1), CRISTAL, [s * 0.37, 1.5, 0.1], [0, 0, 0], [1, 1, 0.6]); }
  m(g, new T.CylinderGeometry(0.018, 0.018, 0.1, 8), NUIT, [0, 1.33, 0.455], [0, 0, PI / 2]);
  // les piquants : une couronne autour du visage, puis le dos
  const pic = (c, d, l, r) => { const o = m(g, new T.ConeGeometry(r, l, 5), CRISTAL, [c[0] + d.x * l * 0.4, c[1] + d.y * l * 0.4, c[2] + d.z * l * 0.4]); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d); };
  const semer = (centre, R, n, z, l, bas) => { for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, a = i * 2.399963, q2 = Math.sqrt(1 - y * y), d = new T.Vector3(Math.cos(a) * q2, y, Math.sin(a) * q2); if (d.z > z + Math.max(0, d.y) * 0.42 || d.y < bas) continue; const o = [centre[0] + d.x * R * 1.02, centre[1] + d.y * R * 0.9, centre[2] + d.z * R * 0.9]; pic(o, d.clone().add(new T.Vector3(0, 0.12, -0.18)).normalize(), l, 0.085); } };
  semer([0, 1.25, 0.02], 0.4, 130, 0.05, 0.34, -0.55); semer([0, 0.68, -0.02], 0.34, 70, -0.15, 0.27, -0.5);
  return O.seul(nom, g, [640, 900], -0.3);
}
