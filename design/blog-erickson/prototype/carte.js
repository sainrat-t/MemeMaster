// Le journal de voyage d'Erickson, semaine par semaine. Tout l'écran se déduit de t (la semaine, à virgule) :
// avancer ou rembobiner, c'est seulement changer t. Unité de carte : la largeur de l'île de la semaine.
(async () => {
const $ = (i) => document.getElementById(i);
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jour = (d, l = COURT) => { const [, m, j] = d.split('-').map(Number); return `${j}\u00a0${l[m - 1]}`; };
const NUIT = '#1f2a4d', OR = '#ffcf3f', ROUGE = '#c8322a', MER = '#56c5d0', MOI = 'thibaut_test';
const borne = (v, a, b) => Math.min(b, Math.max(a, v));
const phase = (f, a, b) => { const x = borne((f - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const mix = (a, b, x) => a + (b - a) * x;
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const image = (src) => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = src; });

const [V, planche, cliches] = await Promise.all([fetch('voyage.json').then((r) => r.json()), image('iles.webp'), image('journal-photos.jpg'), document.fonts.load('700 14px Rubik')]);
const S = V.semaines, N = S.length;
S.forEach((s) => { if (!s.r) return; let d = 0; s.l = s.r.map((p, i) => (d += i ? Math.hypot(p[0] - s.r[i - 1][0], p[1] - s.r[i - 1][1]) : 0)); });

// Les îles : en couleurs, et pâlies pour le passé. Trois tailles, pour rester nettes quand la carte s'éloigne.
const CASE = { l: 600, h: 520, u: 350, n: 14 };
const tailles = [1, 0.5, 0.25].map((k) => { const faire = (pale) => { const c = document.createElement('canvas'); c.width = planche.width * k; c.height = planche.height * k; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(planche, 0, 0, c.width, c.height); if (pale) { x.globalCompositeOperation = 'source-atop'; x.globalAlpha = 0.5; x.fillStyle = '#7dd0d6'; x.fillRect(0, 0, c.width, c.height); } return c; }; return { k, vif: faire(false), pale: faire(true) }; });

// ?apercu : le cadre du blog, sans commandes, sur les trois dernières îles
const APERCU = new URLSearchParams(location.search).has('apercu'), MAX = APERCU ? 3 : 4;
if (APERCU) { document.querySelector('header').hidden = true; $('semaines').hidden = true; }
const cv = $('carte'), g = cv.getContext('2d'); let W = 390, H = 844, dpr = 1, haut = 68, bas = 180, etats = [];
let t = N, but = N, mode = '', choisie = -1, dessine = false, avantT = 0, vitesse = 0;

// ---- L'écran à chaque fin de semaine : cadrage, rang de chaque île, place des photos
function composer() {
  etats = []; const gagne = V.iles.map(() => []), rec = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
  for (let k = 0; k < N; k++) {
    gagne[S[k].q].push(k); const vues = V.iles.map((_, i) => i).filter((i) => gagne[i].length), esc = [];
    for (let j = k; j >= 0 && esc.length < MAX; j--) if (!esc.includes(S[j].q)) esc.push(S[j].q);
    const large = APERCU ? esc : vues, xs = large.map((i) => V.iles[i][0]), ys = large.map((i) => V.iles[i][1]);
    const x0 = Math.min(...xs) - 0.62, x1 = Math.max(...xs) + 0.62, y0 = Math.min(...ys) - 0.66, y1 = Math.max(...ys) + 0.5, ph = H - haut - bas;
    const s = Math.min((W - 12) / (x1 - x0), (ph - 16) / (y1 - y0), 158), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const ec = ([x, y]) => [W / 2 + (x - cx) * s, haut + ph / 2 + (y - cy) * s];
    const e = { s, cx, cy, gagne: gagne.map((l) => l.length), date: gagne.map((l) => (l.length ? S[l[l.length - 1]].d : '')), esc, photos: {}, routes: [] };
    for (let j = k; j > Math.max(0, k - 3); j--) if (S[j].r) e.routes.push(j);
    e.quai = null; for (let j = k; j > 0 && e.quai === null; j--) if (S[j].r) e.quai = j;
    const cadre = [10, haut + 14, W - 14, H - bas - 6], prises = [], pts = e.routes.map((j, n) => [n, S[j].r.map(ec)]), port = e.quai ? ec(S[e.quai].r[S[e.quai].r.length - 1]) : null;
    esc.forEach((i, n) => {
      const c = ec(V.iles[i]), px = Math.round(n ? borne(0.56 * s, 56, 92) : borne(0.8 * s, 88, 124)), l = px + 10, h = px + 28; let mieux = null; const av = k && etats[k - 1].photos[i];
      for (let a = 0; a < 28; a++) for (const d of [1, 1.25]) {
        const q = (a / 28) * 2 * Math.PI, X = borne(c[0] + Math.cos(q) * (0.3 * s + l / 2) * d, cadre[0] + l / 2, cadre[2] - l / 2), Y = borne(c[1] - 0.12 * s + Math.sin(q) * (0.3 * s + h / 2) * d, cadre[1] + h / 2, cadre[3] - h / 2), b = [X - l / 2, Y - h / 2, X + l / 2, Y + h / 2];
        let note = (d - 1) * l * h * 0.5;
        for (const j of vues) { const p = ec(V.iles[j]), r = esc.indexOf(j), z = (r === 0 ? 1 : r > 0 ? 0.84 : 0.66) * s; note += rec(b, [p[0] - 0.36 * z, p[1] - 0.52 * z, p[0] + 0.36 * z, p[1] + 0.22 * z]) * (j === i ? 3.5 : r >= 0 ? 4 : 1.1); }
        for (const p of prises) note += 9 * rec(b, p);
        for (const [j, r] of pts) note += (l * h * [2.2, 1.3, 0.7][j] * r.filter((p) => p[0] > b[0] - 3 && p[0] < b[2] + 3 && p[1] > b[1] - 3 && p[1] < b[3] + 3).length) / r.length;
        if (port && n < 4 && port[0] > b[0] - 24 && port[0] < b[2] + 24 && port[1] > b[1] - 12 && port[1] < b[3] + 26) note += l * h * 0.8;
        if (av) note += Math.hypot(X - c[0] - av.dx, Y - c[1] - av.dy) * l * 0.12;
        if (!mieux || note < mieux.note) mieux = { note, X, Y, b };
      }
      prises.push(mieux.b); e.photos[i] = { dx: mieux.X - c[0], dy: mieux.Y - c[1], px, n };
    });
    etats.push(e);
  }
}

// ---- Dessin
const trace = (p, l, d) => { g.beginPath(); g.moveTo(...p[0]); for (let i = 1; i < p.length; i++) { if (l[i] > d) { const x = (d - l[i - 1]) / (l[i] - l[i - 1]); g.lineTo(mix(p[i - 1][0], p[i][0], x), mix(p[i - 1][1], p[i][1], x)); return; } const n = p[i + 1]; if (n && l[i + 1] <= d) g.quadraticCurveTo(...p[i], (p[i][0] + n[0]) / 2, (p[i][1] + n[1]) / 2); else g.lineTo(...p[i]); } };
const surRoute = (r, d) => { let i = 1; while (i < r.l.length - 1 && r.l[i] < d) i++; const x = borne((d - r.l[i - 1]) / (r.l[i] - r.l[i - 1] || 1), 0, 1), a = r.r[i - 1], b = r.r[i]; return [mix(a[0], b[0], x), mix(a[1], b[1], x), b[0] >= a[0] ? 1 : -1]; };
const cadreRond = (x, y, l, h, r) => { g.beginPath(); g.roundRect(x, y, l, h, r); };
const alea = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

function vagues(s, cx, cy, mil) {
  const n = Math.log2(s / 30), base = Math.floor(n);
  for (const [niv, al] of [[base, 1 - (n - base)], [base + 1, n - base]]) {
    const p = 44 / (30 * 2 ** niv); g.globalAlpha = al * 0.75; g.fillStyle = '#a5e3e4';
    for (let i = Math.floor((cx - W / 2 / s) / p); i <= (cx + W / 2 / s) / p; i++) for (let j = Math.floor((cy - mil / s) / p); j <= (cy + (H - mil) / s) / p; j++) { const r = alea(i + niv * 37, j); if (r < 0.5) continue; g.fillRect(W / 2 + (i + alea(j, i)) * p * s - cx * s, mil + (j + alea(i, j + 9)) * p * s - cy * s, 5 + r * 5, 1.5); }
  }
  g.globalAlpha = 1;
}
function sprite(i, x, y, z, pale) {
  if (z < 2) return; const v = z / CASE.u, px = CASE.l * v * dpr, T = tailles.findLast((q) => q.k * CASE.l >= px) || tailles[0], c = i % CASE.n, a = [(c % 4) * CASE.l * T.k, Math.floor(c / 4) * CASE.h * T.k, CASE.l * T.k, CASE.h * T.k, x - (CASE.l * v) / 2, y - (CASE.h * v) / 2, CASE.l * v, CASE.h * v];
  if (pale < 1) g.drawImage(T.vif, ...a); if (pale > 0) { g.globalAlpha = pale; g.drawImage(T.pale, ...a); g.globalAlpha = 1; }
}
function pastille(x, y, n) { g.fillStyle = ROUGE; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); g.fillStyle = '#fff'; g.font = '700 14px Rubik'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x, y + 1); }
function photo(i, x, y, px, k, date, une, pile, eclair) {
  const l = px + 10, h = px + 28; g.save(); g.translate(x, y); g.scale(k, k); g.rotate(((alea(i, 3) - 0.5) * 9 * Math.PI) / 180);
  g.shadowColor = 'rgba(20,40,70,.45)'; g.shadowBlur = 7 * dpr; g.shadowOffsetY = 2 * dpr;
  for (let q = Math.min(pile, 3) - 1; q > 0; q--) { g.save(); g.rotate(q % 2 ? 0.11 : -0.1); g.fillStyle = '#f0e6d0'; cadreRond(-l / 2, -h / 2, l, h, 2); g.fill(); g.restore(); }
  if (une > 0) { g.fillStyle = OR; const o = 3.5 * une; cadreRond(-l / 2 - o, -h / 2 - o, l + 2 * o, h + 2 * o, 4); g.fill(); g.shadowColor = 'transparent'; }
  g.fillStyle = '#fffdf6'; cadreRond(-l / 2, -h / 2, l, h, 2); g.fill(); g.shadowColor = 'transparent';
  g.drawImage(cliches, (i % 6) * 260, Math.floor(i / 6) * 260, 260, 260, -px / 2, -h / 2 + 5, px, px);
  if (eclair > 0) { g.globalAlpha = eclair; g.fillStyle = '#fff'; g.fillRect(-px / 2, -h / 2 + 5, px, px); g.globalAlpha = 1; }
  g.fillStyle = NUIT; g.font = `700 ${px < 64 ? 13 : 15}px Rubik`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(jour(date), 0, h / 2 - 11); if (pile > 1) pastille(l / 2 - 1, -h / 2 + 1, pile); g.restore();
}
function ferry(x, y, k, vers) {
  g.save(); g.translate(x, y); g.scale(k * vers, k); g.lineWidth = 2; g.lineJoin = 'round'; g.strokeStyle = NUIT;
  g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(0, 7, 21, 5, 0, 0, 7); g.fill();
  for (const [d, c] of [['M-9-10H8v9H-9z', '#fff'], ['M-2-18h6v8h-6z', OR], ['M-18-2h36l-7 10h-23z', ROUGE]]) { const p = new Path2D(d); g.fillStyle = c; g.fill(p); g.stroke(p); }
  g.stroke(new Path2D('M-5-7h3M2-7h3')); g.restore();
}

let zones = [];
function dessiner() {
  const k = borne(Math.floor(t - 1 + 1e-6), 0, N - 1), f = k === N - 1 ? 0 : borne(t - 1 - k, 0, 1), A = etats[k], B = etats[Math.min(k + 1, N - 1)];
  const c = phase(f, 0, 0.75), s = Math.exp(mix(Math.log(A.s), Math.log(B.s), c)), cx = mix(A.cx, B.cx, c), cy = mix(A.cy, B.cy, c), mil = haut + (H - haut - bas) / 2;
  const X = (x) => W / 2 + (x - cx) * s, Y = (y) => mil + (y - cy) * s, tard = phase(f, 0.1, 0.85), arrive = f >= 0.8, e = borne((s / 75) ** 0.5, 0.9, 1.5);
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = MER; g.fillRect(0, 0, W, H); vagues(s, cx, cy, mil);
  // Les îles, du fond vers l'avant
  zones = []; const rang = (E, i) => { const r = E.esc.indexOf(i); return !E.gagne[i] ? null : r === 0 ? [1, 0] : r > 0 ? [0.84, 0] : [0.66, 1]; };
  for (const i of V.iles.map((_, i) => i).sort((a, b) => V.iles[a][1] - V.iles[b][1])) {
    const b = rang(B, i); if (!b) continue; let a = rang(A, i), z, p; if (a) { z = mix(a[0], b[0], tard); p = mix(a[1], b[1], tard); } else { if (!f) continue; const o = phase(f, 0, 0.3); z = o * (1 + 0.18 * Math.sin(o * Math.PI)); p = 0; }
    if (i === choisie) { z = Math.max(z, 1); p = 0; } const x = X(V.iles[i][0]), y = Y(V.iles[i][1]); sprite(i, x, y, z * s, p); zones.push([i, x, y, Math.max(22, 0.42 * z * s), z * s]);
  }
  // Les trois derniers trajets : le plus récent est le plus marqué
  const poids = (E, j) => { const r = E.routes.indexOf(j); return r < 0 ? 0 : [1, 0.62, 0.34][r]; };
  g.lineCap = 'round'; const traj = S[k + 1] && S[k + 1].r && f ? phase(f, 0.08, 0.8) : 0;
  for (const j of [...new Set([...A.routes, ...(f ? B.routes : [])])].sort((a, b) => a - b)) {
    const R = S[j], neuf = j === k + 1, al = neuf ? 1 : mix(poids(A, j), poids(B, j), f ? tard : 0); if (al < 0.02 || (neuf && !traj)) continue;
    const L = R.l[R.l.length - 1] * (neuf ? traj : 1); g.globalAlpha = al; g.save(); g.translate(X(0), Y(0)); g.scale(s, s); trace(R.r, R.l, L); g.restore();
    g.strokeStyle = NUIT; g.lineWidth = 5.2 * e; g.setLineDash([]); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.5 * e; g.setLineDash([7 * e, 6 * e]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  }
  // Le ferry
  let F; const R = S[k + 1]; if (R && R.r && f > 0.04) { const d = mix(0, R.l[R.l.length - 1] - 0.1, traj); F = surRoute(R, d); if (A.quai && traj < 0.12) { const q = surRoute(S[A.quai], S[A.quai].l.at(-1) - 0.1), x = traj / 0.12; F = [mix(q[0], F[0], x), mix(q[1], F[1], x), F[2]]; } } else F = A.quai ? surRoute(S[A.quai], S[A.quai].l.at(-1) - 0.1) : [V.iles[S[0].q][0] + 0.1, V.iles[S[0].q][1] + 0.5, 1];
  // Ton île
  const moi = V.joueurs.indexOf(MOI); if (A.gagne[moi] || (B.gagne[moi] && f > 0.3)) { const x = X(V.iles[moi][0]), y = Y(V.iles[moi][1]) + 0.3 * s + 9; g.fillStyle = NUIT; cadreRond(x - 32, y - 11, 64, 22, 11); g.fill(); g.fillStyle = '#fff'; g.font = '700 14px Rubik'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Ton île', x, y + 1); }
  // Les quatre dernières photos ; la nouvelle tombe quand le ferry est arrivé
  const la = S[Math.min(k + 1, N - 1)].q, ids = [...new Set([...[...A.esc].reverse(), ...(f ? [la] : [])])].sort((a, b) => (a === la && f ? 1 : 0) - (b === la && f ? 1 : 0));
  for (const [i, x, y, , z] of zones) { const n = (arrive ? B : A).gagne[i]; if (n > 1 && !ids.includes(i)) pastille(x + z * 0.36, y - z * 0.44, n); }
  for (const i of ids) {
    const a = A.photos[i], b = f ? B.photos[i] : a, x = X(V.iles[i][0]), y = Y(V.iles[i][1]);
    if (a && b) { const q = phase(f, 0.05, 0.8), pop = i === la && f ? Math.sin(phase(f, 0.8, 1) * Math.PI) * 0.12 : 0; photo(i, x + mix(a.dx, b.dx, q), y + mix(a.dy, b.dy, q), Math.round(mix(a.px, b.px, q)), 1 + pop, (arrive ? B : A).date[i], mix(a.n ? 0 : 1, b.n ? 0 : 1, f ? phase(f, 0.7, 0.95) : 0), (arrive ? B : A).gagne[i], i === la && arrive && f ? 1 - phase(f, 0.8, 0.98) : 0); }
    else if (a) { const q = phase(f, 0, 0.4); if (q < 1) photo(i, x + a.dx * (1 - q), y + a.dy * (1 - q), a.px, 1 - q, A.date[i], 0, A.gagne[i], 0); }
    else if (b && arrive) { const q = phase(f, 0.8, 1); photo(i, x + b.dx, y + b.dy, b.px, 0.5 + 0.5 * q + 0.12 * Math.sin(q * Math.PI), B.date[i], 1, B.gagne[i], 1 - q); }
  }
  ferry(X(F[0]), Y(F[1]), 0.95 * e, F[2]); // toujours visible, même devant une photo
  // Rembobinage : le défaut d'image d'une vieille cassette
  if (vitesse < -3 && !calme) { const q = performance.now() / 420; for (const o of [0, 0.43, 0.7]) { const y = haut + ((((o - q) % 1) + 1) % 1) * (H - haut - bas); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(0, y, W, 9); for (let n = 0; n < 16; n++) g.fillRect(alea(n, Math.floor(q * 30)) * W, y + alea(Math.floor(q * 30), n) * 13, 30, 2); } }
  // Textes
  const w = arrive ? k + 1 : k, E = etats[w]; if (dessiner.w !== w) { dessiner.w = w; const u = E.gagne.filter(Boolean).length; $('resume').textContent = `${w + 1} semaine${w ? 's' : ''}, ${u} île${u > 1 ? 's' : ''}`; $('titre').textContent = `Semaine ${w + 1}, ${jour(S[w].d, MOIS)}`; $('qui').textContent = `@${V.joueurs[S[w].q]}, ${S[w].p.toLocaleString('fr-FR')} points`; }
  $('bande').value = t; $('bande').style.setProperty('--p', `${((t - 1) / (N - 1)) * 100}%`); $('bande').setAttribute('aria-valuetext', $('titre').textContent);
  $('avant').disabled = t <= 1; $('apres').disabled = t >= N; $('retour').disabled = t <= 1; $('lire').disabled = t >= N;
}

// ---- Le temps
function image2(maintenant) {
  const dt = Math.min(0.25, (maintenant - avantT) / 1000 || 0.016); avantT = maintenant; const av = t;
  if (mode === 'retour') t = Math.max(1, t - dt * 7); else if (mode === 'lire') t = Math.min(N, t + dt * 0.95);
  else if (mode === 'va') { const d = but - t, v = Math.max(0.85, Math.abs(d) > 1.01 ? Math.abs(d) * 1.6 : 0); t = Math.abs(d) <= v * dt ? but : t + Math.sign(d) * v * dt; }
  vitesse = (t - av) / dt; if ((mode === 'retour' && t <= 1) || (mode === 'lire' && t >= N) || (mode === 'va' && t === but)) { mode = ''; vitesse = 0; boutons(); }
  dessiner(); if (mode) requestAnimationFrame(image2); else dessine = false;
}
const demander = () => { if (!dessine) { dessine = true; avantT = performance.now(); requestAnimationFrame(image2); } };
const boutons = () => { $('retour').setAttribute('aria-pressed', mode === 'retour'); $('lire').setAttribute('aria-pressed', mode === 'lire'); };
const aller = (n) => { but = borne(Math.round(n), 1, N); mode = 'va'; if (calme) t = but; boutons(); demander(); };
const defiler = (m) => { if (mode === m) return aller(m === 'retour' ? Math.floor(t) : Math.ceil(t)); mode = m; boutons(); demander(); };
$('avant').onclick = () => aller((mode === 'va' ? but : Math.ceil(t)) - 1); $('apres').onclick = () => aller((mode === 'va' ? but : Math.floor(t)) + 1);
$('retour').onclick = () => defiler('retour'); $('lire').onclick = () => defiler('lire');
$('bande').oninput = (e) => { mode = ''; vitesse = 0; t = +e.target.value; boutons(); demander(); };
$('bande').onchange = () => aller(t);
$('bande').onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (d) { e.preventDefault(); aller((mode === 'va' ? but : t) + d); } };

// ---- Une île touchée : toutes ses photos de l'année
function ouvrir(i) {
  choisie = i; mode = ''; t = Math.round(t); boutons(); const l = S.map((s, k) => k).filter((k) => S[k].q === i && k < t);
  $('nom').textContent = `Le cinéma de @${V.joueurs[i]}`; $('fois').textContent = l.length > 1 ? `${l.length} fois numéro 1 cette année` : 'Numéro 1 une fois cette année';
  $('album').replaceChildren(...l.map((k) => { const b = document.createElement('button'), p = document.createElement('i'); p.style.backgroundPosition = `${-(i % 6) * 88}px ${-Math.floor(i / 6) * 88}px`; b.append(p, jour(S[k].d)); b.onclick = () => { fermer(); aller(k + 1); }; return b; }));
  $('semaines').hidden = true; $('ile').hidden = false; demander();
}
function fermer() { choisie = -1; $('ile').hidden = true; $('semaines').hidden = false; demander(); }
$('fermer').onclick = fermer; addEventListener('keydown', (e) => e.key === 'Escape' && choisie >= 0 && fermer());
cv.onclick = (e) => { const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, z = zones.map(([i, a, o, r]) => [i, Math.hypot(x - a, y - o) / r]).filter((q) => q[1] < 1.15).sort((a, o) => a[1] - o[1])[0]; if (z) ouvrir(z[0]); else if (choisie >= 0) fermer(); };

function mesurer() { const b = $('app').getBoundingClientRect(); W = b.width; H = b.height; dpr = Math.min(3, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; if (APERCU) haut = bas = 0; else if (!$('semaines').hidden) bas = $('semaines').offsetHeight + 18; composer(); dessiner(); }
const depart = (d) => { const h = /^#semaine-(\d+)$/.exec(location.hash); t = but = borne(h ? +h[1] : d && d.t ? d.t : N, 1, N); $('attente').remove(); mesurer(); mesurer(); new ResizeObserver(mesurer).observe($('app')); };
const hot = window.claude && window.claude.hot; if (hot && hot.snapshot) hot.snapshot(() => ({ t: Math.round(t) }));
if (hot && hot.ready) hot.ready(depart); else depart();
addEventListener('hashchange', () => { const h = /^#semaine-(\d+)$/.exec(location.hash); if (h) aller(+h[1]); });
})().catch((e) => { console.error(e); const a = document.getElementById('attente'); if (a) a.textContent = 'La carte n’a pas pu se charger.'; });
