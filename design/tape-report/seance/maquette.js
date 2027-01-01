/* La séance, salle par salle. Tout l'écran se déduit du temps `t` : on peut s'arrêter, revenir ou sauter n'importe où. */
{
  const $ = (s, d = document) => d.querySelector(s);
  const { ecrirePartition, cumuler, Effets, sound, score, club, record } = Jeu;
  const partition = ecrirePartition(score);
  const cumuls = cumuler(partition);
  const slots = [...score.breakdown.slots].sort((a, b) => a.room_number - b.room_number);
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TEINTES = [['#a85f3b', '#d18a60'], ['#456d98', '#6d97c0'], ['#6b558c', '#9880ba'], ['#b95e70', '#e08f9d'], ['#bd8729', '#e8b95a']];
  const AMIS = [['lea', 'lea_cinema', 66], ['thibaut', 'thibaut_test', 195], ['lowres', 'lowres_hero', 324]];
  const POSES = ['assis', 'bravo1', 'bravo2', 'danse1', 'danse2'];
  const EFFETS = {
    premiere_seance: 'Gagne du multi si le film joue sa semaine de sortie',
    marquee_cameo: 'Ajoute Christian Clavier au casting, pour les combos',
    echo: 'Reprend des jetons de la semaine d’avant',
    outsider: 'Gagne du multi si une Common ou Uncommon entre dans le Top 20',
    file_attente: 'Gagne du multi si le film est l’un des 3 plus programmés',
    ticket_stub: 'Un peu de multi pour toute ta programmation',
    llama: 'Copie le meilleur sticker d’un autre de tes films',
  };
  const PAS = 539; // une salle et son mur
  const TAPE = { x: 195, y: 575 };
  const GRAND = { x: 195, y: 226, l: 236, h: 132 };

  // ---- Réglages
  const R = { travelling: 'vif', lecture: 'moyenne', stickers: 'jamais' };
  const CHOIX = {
    travelling: ['Travelling', [['vif', 'Vif'], ['pose', 'Posé']]],
    lecture: ['Temps de lecture', [['courte', 'Court'], ['moyenne', 'Moyen'], ['longue', 'Long']]],
    stickers: ['Stickers', [['jamais', 'Jamais vus'], ['deja', 'Déjà vus']]],
  };

  // ---- Courbes
  const borne = (x) => Math.max(0, Math.min(1, x));
  const doux = (u) => u * u * (3 - 2 * u);
  const sortie = (u) => 1 - (1 - u) ** 3;
  const rebond = (u) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
  const mix = (a, b, u) => a + (b - a) * u;
  /** Départ franc, freinage qui dépasse un peu l'écran suivant puis revient. */
  const freine = (u) => (u < 0.76 ? 1.03 * (u / 0.76) ** 2 * (3 - 2 * (u / 0.76)) : mix(1.03, 1, doux((u - 0.76) / 0.24)));
  const nb = (n) => Math.round(n).toLocaleString('fr-FR');
  const dec = (n) => String(Number(n.toFixed(2))).replace('.', ',');

  // ---- Décor
  $('#monde').innerHTML = slots.map((s, i) => `<div class="salle"><img src="img/salle${i + 1}.webp" alt="">
    <div class="ecran"><img class="fond" src="img/affiche${i + 1}.jpg" alt=""><img class="affiche" src="img/affiche${i + 1}.jpg" alt=""><div class="mots"><b></b><span></span><em></em></div></div>
    <div class="tape"><img src="img/cassette${i + 1}.png" alt=""><div class="brille"></div><div class="colles">${s.stickers.map((x) => `<img src="img/sticker-${x.code}.png" alt="">`).join('')}</div></div></div>
    ${i < 4 ? `<div class="mur"><b style="background:${TEINTES[i + 1][0]}">${i + 2}</b></div>` : ''}`).join('') + '<canvas id="file"></canvas>';
  $('#coupe').innerHTML = `<div class="immeuble">${slots.map((s, i) => `<div class="piece"><img src="img/salle${i + 1}.webp" alt=""><div class="toile"><img src="img/affiche${i + 1}.jpg" alt=""><b></b></div></div>`).join('')}</div>`;
  $('#rang').innerHTML = slots.map((s, i) => `<div class="mini"><img src="img/cassette${i + 1}.png" alt=""><div class="colles">${s.stickers.map((x) => `<img src="img/sticker-${x.code}.png" alt="">`).join('')}</div><i>Salle ${i + 1}</i></div>`).join('');
  $('#public').innerHTML = AMIS.map(([c, nom, x]) => `<div class="ami" style="left:${x}px">${POSES.map((p) => `<img src="img/${c}-${p}.webp" alt="">`).join('')}</div><div class="dossier" style="left:${x}px"></div><span class="nom" style="left:${x}px">${nom}</span>`).join('');
  $('#vol').innerHTML = '<img alt=""><span></span>';
  const total = score.final_score;
  const bornes = [...club.members.filter((m) => !m.is_me).map((m) => ({ v: m.score, ami: AMIS.findIndex((a) => a[1] === m.handle) })), { v: record }].sort((a, b) => a.v - b.v);
  const place = (v) => (v / total) * 94;
  $('#piste').insertAdjacentHTML('beforeend', bornes.map((b) => `<span class="borne${b.ami == null ? ' rec' : ''}" style="left:${place(b.v)}%">${b.ami == null ? 'Record' : `<img src="img/${AMIS[b.ami][0]}-face.webp" alt="${AMIS[b.ami][1]}">`}</span>`).join(''));

  const el = {
    monde: $('#monde'), file: $('#file'), vent: $('#vent'), coupe: $('#coupe'), finale: $('#finale'), combo: $('#combo'), rang: $('#rang'), fois: $('#fois'), fils: $('#fils'),
    jetons: $('#jetons'), multi: $('#multi'), score: $('#score'), tel: $('#tel'), vol: $('#vol img'), gain: $('#vol span'), public: $('#public'),
    salles: [...document.querySelectorAll('.salle')], pieces: [...document.querySelectorAll('.piece')], minis: [...document.querySelectorAll('.mini')],
    amis: [...document.querySelectorAll('.ami')], noms: [...document.querySelectorAll('.nom')], bornes: [...document.querySelectorAll('.borne')],
  };
  const effets = new Effets($('#effets'));
  const rect = (e) => e.getBoundingClientRect();
  const rectTape = () => { const c = rect(el.tel), k = c.width / 390; return new DOMRect(c.x + (TAPE.x - 40) * k, c.y + 520 * k, 80 * k, 40 * k); };

  // ---- La partition devient une ligne de temps
  let clips, sons, marques, fin;
  function ecrire() {
    clips = []; sons = []; marques = [];
    let T = 0;
    const k = { courte: 0.72, moyenne: 1, longue: 1.4 }[R.lecture];
    const trajet = R.travelling === 'vif' ? 440 : 820;
    const lire = (R.stickers === 'jamais' ? 1250 : 420) * k;
    const joue = (a, d, f) => clips.push({ a, b: a + d, f });
    const son = (a, f) => sons.push({ a, f });
    const marque = (nom) => marques.push({ nom, t: T });
    let pas = 0;
    const compte = (a, i) => {
      const [de, vers] = [cumuls[i - 1] || { jetons: 0, multi: 1 }, cumuls[i]];
      if (de.jetons !== vers.jetons) joue(a, 260, (S, u) => { S.jetons = mix(de.jetons, vers.jetons, sortie(u)); S.pj = Math.sin(u * Math.PI); });
      if (de.multi !== vers.multi) joue(a, 260, (S, u) => { S.multi = mix(de.multi, vers.multi, sortie(u)); S.pm = Math.sin(u * Math.PI); });
    };
    const gagne = (a, x, i, depart) => {
      const genre = x.jetons ? 'jetons' : 'multi';
      const p = pas++;
      joue(a, 620, (S, u) => { if (u < 1) S.gain = { t: x.gain, genre, u }; });
      son(a, () => { sound[x.jetons ? 'scoreJeton' : 'scoreMulti'](p % 9); effets.eclat(depart(), genre, 10); effets.voler(depart(), rect(el[genre]), genre, 6); });
      compte(a + 330, i);
    };

    marque('Début');
    joue(0, 1, (S) => { S.noms = 1; });
    joue(2600, 300, (S, u) => { S.noms = 1 - u; });
    const n = partition.length;
    let i = 0;
    for (; i < n && partition[i].sorte !== 'combo' && partition[i].sorte !== 'silence'; i++) {
      const x = partition[i];
      const s = x.salles[0] - 1;
      if (x.sorte === 'film') {
        if (s) {
          marque(s === 1 ? 'Travelling' : '');
          joue(T, trajet, (S, u) => { S.cam = mix(s - 1, s, freine(u)); S.vit = u < 1 ? Math.sin(Math.min(1, u / 0.8) * Math.PI) : 0; });
          son(T, () => { sound._souffle({ de: 420, vers: 2600, q: 0.7, duree: trajet / 1000, volume: 0.4 }); });
          son(T + trajet * 0.76, () => sound._note(120, { duree: 0.2, volume: 0.26, vers: 52 }));
          T += trajet + 60;
        }
        joue(T, 1, (S) => { S.salle = s; S.mode = 'film'; S.tag = `Salle ${s + 1}`; S.cls = 'non'; });
        T += 600 * k;
      } else if (x.sticker == null) {
        joue(T, 160, (S, u) => { S.tag = x.titre; S.cls = 'oui'; S.pt = u; });
        if (x.plus) joue(T, 480, (S, u) => { S.brille = u; });
        gagne(T + 200 * k, x, i, rectTape);
        T += 330 + 290 * k;
      } else {
        const st = slots[s].stickers[x.sticker];
        const pari = x.sorte === 'question';
        const res = pari ? partition[++i] : x;
        const copie = st.copied_code;
        const de = { x: 195 + (x.sticker - (slots[s].stickers.length - 1) / 2) * 62, y: 654 };
        if (st.code === 'premiere_seance') marque('Sticker');
        else if (st.code === 'outsider') marque('Pari raté');
        else if (copie) marque('Copieur'); else marque('');
        const cle = `${s}:${x.sticker}`;
        // 1. Il se décolle et monte sur l'écran
        joue(T, 420, (S, u) => { S.partis[cle] = 'parti'; S.vol = { code: st.code, de, u: sortie(u), rot: Math.sin(u * Math.PI) * -16 }; S.mode = 'sticker'; S.tag = ''; S.titre = st.name; S.detail = EFFETS[st.code]; S.pt = borne(u * 1.4 - 0.4); });
        son(T, () => sound._souffle({ de: 900, vers: 3800, q: 1.4, duree: 0.24, volume: 0.3 }));
        T += 420 + lire;
        if (copie) {
          joue(T, 360, (S, u) => { S.vol.tour = Math.abs(Math.cos(u * Math.PI)); if (u > 0.5) { S.vol.code = copie; S.titre = `Copie ${st.copied_name}`; S.detail = EFFETS[copie]; } });
          son(T + 180, () => sound.scoreMulti(2));
          T += 360 + lire * 0.8;
        }
        // 2. Un pari attend sa réponse
        if (pari) {
          joue(T, 480, (S, u) => { S.vol.tremble = u < 1 ? u : 0; });
          son(T, () => sound.scoreSuspense(0.48));
          T += 420;
          joue(T, 200, (S, u) => { S.detail = ''; S.tag = res.sorte === 'jetons' ? `${res.gain} jetons repris` : res.detail; S.cls = res.sorte === 'rate' ? 'non' : 'oui'; S.pt = u; });
          T += 560 * k;
        }
        if (res.sorte === 'rate') {
          son(T - 560 * k, () => sound.scoreRate());
          joue(T - 560 * k, 300, (S, u) => { S.vol.gris = u; S.humeur = ['oh', T - 560 * k]; });
          joue(T, 520, (S, u) => { S.vol.u = 1 - u * u; S.vol.rot = u * 34; if (u === 1) { S.vol = null; S.partis[cle] = 'rate'; } });
          joue(T + 520, 1, (S) => { S.humeur = null; });
          T += 620;
        } else {
          // 3. Il se recolle d'un coup, et le gain sort de la cassette
          joue(T, 260, (S, u) => { S.vol.u = 1 - u ** 3; if (u === 1) { S.vol = null; S.partis[cle] = ''; } });
          joue(T + 260, 240, (S, u) => { S.claque = Math.sin(u * Math.PI); });
          son(T + 250, () => sound._souffle({ de: 1500, vers: 300, q: 0.7, duree: 0.09, volume: 0.6 }));
          T += 300;
          if (res.jetons || res.plus) { gagne(T, res, i, rectTape); T += 600; } else T += 240;
        }
        joue(T, 1, (S) => { S.mode = 'film'; S.tag = ''; });
      }
    }

    // ---- Le cinéma en coupe
    marque('Combo');
    joue(T, 950, (S, u) => { S.zoom = doux(u); });
    son(T, () => sound._souffle({ de: 2200, vers: 500, q: 0.6, duree: 0.8, volume: 0.3 }));
    T += 1000;
    for (; i < n; i++) {
      const x = partition[i];
      const salles = x.salles.map((v) => v - 1);
      if (x.sorte === 'combo') {
        const commun = /genre/i.test(x.titre) ? 'Animation' : x.detail.split(' · ')[0];
        marque('');
        joue(T, 1, (S) => { S.on = []; S.motif = commun; S.fil = 0; S.eteint = true; S.combo = null; S.complices = []; });
        T += 250;
        salles.forEach((r, j) => {
          joue(T, 1, (S) => { S.on = [...S.on, r]; S.complices = [...S.complices, ...(x.complices || []).filter((c) => +c.split(':')[0] === r + 1)]; });
          son(T, () => sound.scoreJeton(j * 2));
          T += 230;
        });
        T += 420 * k;
        joue(T, 380, (S, u) => { S.fil = doux(u); });
        T += 380;
        const t0 = T;
        joue(T, 260, (S, u) => { S.combo = { titre: x.titre.replace(' (×3)', ''), detail: x.detail, u: rebond(u) }; S.humeur = ['bravo', t0]; });
        son(T, () => { sound.scoreCombo(salles.length); effets.eclat(rect(el.combo), 'or', 26); });
        gagne(T + 420, x, i, () => rect(el.combo));
        T += 900 + 600 * k;
        joue(T, 1, (S) => { S.humeur = null; S.fil = 0; });
      } else if (x.sorte === 'silence') {
        marque('×multi');
        joue(T, 1, (S) => { S.on = []; S.eteint = true; S.cible = salles[0]; S.silence = true; S.complices = []; S.combo = { titre: x.titre, detail: 'Multiplie tout ton multi', u: 1 }; });
        joue(T, 700 + 400 * k, (S, u) => { S.charge = u; });
        son(T + 300, () => sound.scoreAspire(0.6 + 0.5 * k));
        T += 700 + 400 * k;
      } else {
        const t0 = T;
        joue(T, 200, (S, u) => { S.fois = { t: x.gain, e: mix(3, 1, sortie(u)), o: 1 }; S.silence = false; S.eteint = false; S.charge = 0; S.humeur = ['fete', t0]; });
        joue(T, 520, (S, u) => { S.choc = (1 - u) * (calme ? 0 : 1); });
        joue(T + 1050, 300, (S, u) => { S.fois = { t: x.gain, e: 1 + u * 0.3, o: 1 - u }; if (u === 1) S.fois = null; });
        son(T, () => { sound.scoreImpact(); effets.popcorn(80); effets.eclat(rect(el.fois), 'or', 40); });
        compte(T + 80, i);
        T += 1450;
      }
    }

    // ---- La fin : jetons contre multi
    marque('Final');
    joue(T, 600, (S, u) => { S.finale = doux(u); S.humeur = null; S.combo = null; S.cible = null; });
    T += 800;
    joue(T, 320, (S, u) => { S.duel = u * u; });
    T += 320;
    joue(T, 1, (S) => { S.fini = true; });
    son(T, () => { sound.scoreImpact(); effets.eclat(rect(el.score), 'or', 30); });
    joue(T, 400, (S, u) => { S.choc = (1 - u) * (calme ? 0 : 0.7); });
    T += 200;
    const D = 2600;
    const avance = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2);
    joue(T, D, (S, u) => { S.total = total * avance(u); });
    for (let j = 0; j < 46; j++) son(T + (j / 46) * D, () => sound.scoreTic(j / 46));
    bornes.forEach((b, j) => {
      const u = b.v / total;
      const quand = T + D * (u < 0.5 ? Math.sqrt(u / 2) : 1 - Math.sqrt((1 - u) / 2));
      son(quand, () => { sound.scoreDepasse(j); effets.eclat(rect(el.bornes[j]), 'or', 12); });
      if (b.ami != null) joue(quand, 1, (S) => { S.oh = [b.ami, quand]; });
      else joue(quand, 1, (S) => { S.feu = true; });
    });
    T += D;
    const t1 = T;
    joue(T, 1, (S) => { S.humeur = ['fete', t1]; S.oh = null; });
    son(T, () => { sound.scoreFinal(true); effets.popcorn(70); });
    fin = T + 2000;
    clips.sort((a, b) => a.a - b.a);
    sons.sort((a, b) => a.a - b.a);
  }

  // ---- Peindre l'instant t
  const vus = new WeakMap();
  const pose = (e, cle, v) => {
    let m = vus.get(e);
    if (!m) vus.set(e, (m = {}));
    if (m[cle] === v) return;
    m[cle] = v;
    if (cle === 'texte') e.textContent = v;
    else if (cle === 'classe') e.className = v;
    else if (cle === 'src') e.src = v;
    else e.style.setProperty(cle, v);
  };
  const taille = {};
  let feu = false;

  function peindre(t) {
    const S = { cam: 0, vit: 0, salle: 0, mode: 'film', tag: '', cls: 'non', titre: '', detail: '', pt: 1, jetons: 0, multi: 1, pj: 0, pm: 0, partis: {}, vol: null, gain: null, brille: 0, claque: 0,
      zoom: 0, on: [], motif: '', fil: 0, eteint: false, complices: [], combo: null, silence: false, cible: null, charge: 0, fois: null, choc: 0, finale: 0, duel: 0, fini: false, total: 0, feu: false, humeur: null, oh: null, noms: 1 };
    for (const c of clips) { if (c.a > t) break; c.f(S, borne((t - c.a) / (c.b - c.a))); }

    // Caméra : la file des salles, puis le recul jusqu'à la façade
    const e = Math.exp(mix(0, Math.log(0.219), S.zoom));
    const q = (1 - e) / (1 - 0.219);
    const x = mix(195, 345, q) - (S.cam * PAS + 237.5) * e;
    pose(el.monde, 'transform', `translate(${x.toFixed(2)}px,${(146 * q).toFixed(2)}px) scale(${e.toFixed(4)})`);
    pose(el.monde, 'transform-origin', '0 0');
    pose(el.monde, 'visibility', S.zoom === 1 ? 'hidden' : 'visible');
    const c = e / 0.219;
    const secoue = S.choc ? `translate(${Math.sin(t / 17) * 9 * S.choc}px,${Math.cos(t / 13) * 7 * S.choc}px) ` : '';
    pose(el.coupe, 'transform-origin', '0 0');
    pose(el.coupe, 'transform', `${secoue}translate(${(mix(195, 345, q) - 345 * c).toFixed(2)}px,${(146 * q - 146 * c).toFixed(2)}px) scale(${c.toFixed(4)})`);
    pose(el.coupe, 'opacity', borne((S.zoom - 0.12) / 0.4));
    pose(el.coupe, 'visibility', S.zoom && S.finale < 1 ? 'visible' : 'hidden');
    pose(el.file, 'opacity', calme ? 0 : borne(S.vit * 1.25).toFixed(3));
    pose(el.vent, 'opacity', calme ? 0 : (S.vit * 0.8).toFixed(3));

    // Écran et cassette de chaque salle
    el.salles.forEach((sa, i) => {
      const ici = i === S.salle;
      const st = ici && S.mode === 'sticker';
      const [b, sp, em] = $('.mots', sa).children;
      pose($('.ecran', sa), 'classe', st ? 'ecran grand' : 'ecran');
      pose(b, 'texte', st ? S.titre : slots[i].title);
      pose(sp, 'texte', st ? S.detail : '');
      pose(sp, 'display', st && S.detail ? 'block' : 'none');
      const tag = ici ? S.tag : i > S.salle ? `Salle ${i + 1}` : '';
      pose(em, 'texte', tag);
      pose(em, 'classe', ici ? S.cls : 'non');
      pose(em, 'visibility', tag ? 'visible' : 'hidden');
      pose(em, 'display', st && !tag ? 'none' : 'block');
      pose(em, 'transform', ici ? `scale(${mix(0.8, 1, rebond(S.pt)).toFixed(3)})` : 'none');
      const tape = $('.tape', sa);
      pose(tape, 'opacity', borne(1 - S.zoom * 2.4));
      pose(tape, 'transform', ici ? `scale(${1 + S.claque * 0.07 + (S.gain ? Math.sin(borne(S.gain.u * 3) * Math.PI) * 0.06 : 0)}) rotate(${S.claque * -2.5}deg)` : 'none');
      const br = $('.brille', tape);
      pose(br, 'opacity', ici && S.brille && S.brille < 1 ? 1 : 0);
      pose(br, 'background-position', `${mix(-160, 160, S.brille)}px 0`);
      [...$('.colles', tape).children].forEach((im, j) => pose(im, 'classe', S.partis[`${i}:${j}`] || ''));
    });

    // Le sticker en l'air
    const v = S.vol;
    pose(el.vol, 'visibility', v ? 'visible' : 'hidden');
    if (v) {
      const [nl, nh] = taille[v.code];
      const g = Math.min(GRAND.l / nl, GRAND.h / nh);
      const p = Math.min(92 / nl, 60 / nh);
      const m = mix(p, g, v.u);
      pose(el.vol, 'src', `img/sticker-${v.code}.png`);
      pose(el.vol, 'width', `${nl}px`); pose(el.vol, 'height', `${nh}px`);
      pose(el.vol, 'left', `${-nl / 2}px`); pose(el.vol, 'top', `${-nh / 2}px`);
      const flotte = v.u === 1 ? Math.sin(t / 420) * 3 : 0;
      const tr = v.tremble ? Math.sin(t / 16) * 5 * v.tremble : 0;
      pose(el.vol, 'transform', `translate(${mix(v.de.x, GRAND.x, v.u) + tr}px,${mix(v.de.y, GRAND.y, v.u) + flotte}px) rotate(${(v.rot || 0) + tr * 0.5}deg) scale(${m * (v.tour ?? 1)},${m})`);
      pose(el.vol, 'filter', v.gris ? `grayscale(${v.gris}) brightness(${1 - v.gris * 0.35})` : '');
    }
    // Le gain
    const gn = S.gain;
    pose(el.gain, 'visibility', gn ? 'visible' : 'hidden');
    if (gn) {
      const haut = S.zoom ? 150 : 540;
      pose(el.gain, 'texte', gn.t);
      pose(el.gain, 'background', gn.genre === 'jetons' ? 'var(--lagoon)' : 'var(--rouge)');
      const vers = gn.genre === 'jetons' ? 100 : 290;
      const m = borne((gn.u - 0.45) / 0.55) ** 2;
      pose(el.gain, 'transform', `translate(${mix(195, vers, m)}px,${mix(haut, 424, m)}px) translate(-50%,-50%) scale(${mix(rebond(borne(gn.u * 3.4)) * 1.35, 0.7, m)})`);
    }

    // Compteurs
    pose(el.jetons.children[1], 'texte', nb(S.jetons));
    pose(el.multi.children[1], 'texte', `×${dec(S.multi)}`);
    pose(el.jetons, 'transform', `translateX(${S.duel * 92}px) scale(${1 + S.pj * 0.09})`);
    pose(el.multi, 'transform', `translateX(${-S.duel * 92}px) scale(${1 + S.pm * 0.09})`);
    pose(el.tel, 'classe', `${S.fini ? 'fini ' : ''}${S.silence ? 'silence' : ''}`);
    pose(el.score.children[0], 'texte', nb(S.total));

    // Façade, combos
    pose(el.rang, 'opacity', S.finale ? 1 - S.finale : borne((S.zoom - 0.6) / 0.4));
    el.pieces.forEach((p, i) => {
      const on = S.on.includes(i);
      pose(p, 'classe', `piece${on ? ' on' : S.eteint && i !== S.cible ? ' off' : ''}`);
      pose($('b', p), 'texte', on ? S.motif : '');
      pose(el.minis[i], 'classe', `mini${i === S.cible ? ' cible' : S.eteint && !on ? ' off' : ''}`);
      const vib = i === S.cible && S.charge ? S.charge : 0;
      pose(el.minis[i], 'transform', vib ? `translate(${Math.sin(t / 15) * 5 * vib}px,${-10 * vib}px) scale(${1 + 0.35 * vib})` : on ? 'translateY(-7px)' : 'none');
      [...$('.colles', el.minis[i]).children].forEach((im, j) => {
        pose(im, 'classe', S.partis[`${i}:${j}`] === 'rate' ? 'rate' : '');
        pose(im, 'transform', S.complices.includes(`${i + 1}:${j}`) ? `scale(${1.5 + Math.sin(t / 130) * 0.12})` : '');
      });
    });
    const pts = [...S.on].sort((a, b) => a - b).map((i) => 45 + i * 75);
    const d = pts.slice(1).map((b, j) => `M${pts[j]} 284 Q${(pts[j] + b) / 2} ${306 + (b - pts[j]) / 8} ${b} 284`).join(' ');
    const traits = S.fil ? `<path pathLength="1" stroke-dasharray="${S.fil} 1" d="${d}"/>${pts.map((x, j) => (j / (pts.length - 1) <= S.fil ? `<circle cx="${x}" cy="284" r="8"/>` : '')).join('')}` : '';
    if (vus.fil !== traits) el.fils.innerHTML = vus.fil = traits;
    pose(el.combo, 'visibility', S.combo ? 'visible' : 'hidden');
    if (S.combo) {
      const cle = `${S.combo.titre}|${S.combo.detail}`;
      if (vus.combo !== cle) { vus.combo = cle; el.combo.replaceChildren(S.combo.titre, Object.assign(document.createElement('span'), { textContent: S.combo.detail })); }
      pose(el.combo, 'transform', `scale(${mix(1.8, 1, S.combo.u)})`);
    }
    pose(el.fois, 'visibility', S.fois ? 'visible' : 'hidden');
    if (S.fois) { pose(el.fois, 'texte', S.fois.t); pose(el.fois, 'opacity', S.fois.o); pose(el.fois, 'transform', `${secoue}scale(${S.fois.e}) rotate(-5deg)`); }

    // Fin
    pose(el.finale, 'opacity', S.finale);
    pose(el.finale, 'visibility', S.finale ? 'visible' : 'hidden');
    pose(el.finale, 'transform', `${secoue}scale(${mix(0.86, 1, S.finale)})`);
    pose($('#barre'), 'width', `${place(S.total)}%`);
    const devant = bornes.filter((b) => b.ami != null && b.v >= S.total).length + 1;
    pose($('#place'), 'texte', S.fini ? `${devant === 1 ? '1er' : `${devant}e`} sur 4` : 'Ton score');
    pose($('#sous'), 'texte', S.total > record ? `${club.name} · Nouveau record` : club.name);
    el.bornes.forEach((b, i) => pose(b, 'classe', `borne${bornes[i].ami == null ? ' rec' : ''}${S.total > bornes[i].v ? ' passe' : ''}`));
    if (S.feu !== feu) { feu = S.feu; effets.feu(feu ? [{ zone: () => rect(el.score), force: 1 }] : []); }

    // Le public
    const [f, cl] = TEINTES[S.finale > 0.5 ? 3 : Math.round(S.cam)];
    pose(el.public, '--fonce', f); pose(el.public, '--clair', cl);
    pose(el.public, 'transform', `translateX(${(-S.vit * 16).toFixed(1)}px)`);
    el.amis.forEach((a, i) => {
      const [sorte, depuis] = S.oh && S.oh[0] === i ? ['oh', S.oh[1]] : S.humeur || ['', 0];
      const dt = Math.max(0, t - depuis - i * 90);
      const alt = Math.floor(dt / 150) % 2;
      let p = 0, y = Math.sin(t / 900 + i * 2) * 1.5, r = S.vit * -5, sy = 1;
      if (sorte === 'bravo' && dt > 0) { p = 1 + alt; y = -30 * borne(dt / 160) - Math.abs(Math.sin(dt / 110)) * 9; }
      if (sorte === 'fete' && dt > 0) { p = 3 + (Math.floor(dt / 190) % 2); y = -34 - Math.abs(Math.sin(dt / 120)) * 26; r = Math.sin(dt / 120) * 5; }
      if (sorte === 'oh') { const u = borne(dt / 180); y = 9 * u; sy = 1 - 0.07 * u; r = Math.sin(dt / 90) * 4 * borne(1 - dt / 700); }
      [...a.children].forEach((im, j) => pose(im, 'classe', j === p ? 'vu' : ''));
      pose(a, 'transform', `translateY(${y.toFixed(1)}px) rotate(${r.toFixed(2)}deg) scaleY(${sy})`);
      pose(el.noms[i], 'opacity', S.noms);
    });
  }

  // ---- Lecture
  let t = 0, joue = false, vitesse = 1, avant = 0;
  const boutons = () => {
    $('#pause').textContent = joue ? 'Pause' : 'Lecture';
    $('#lancer').hidden = joue || t > 0;
    $('#lancer').style.display = joue || t > 0 ? 'none' : '';
  };
  function aller(vers, lire = true) { t = vers; joue = lire; avant = performance.now(); peindre(t); if (lire) requestAnimationFrame(boucle); boutons(); if (lire && innerWidth <= 900) $('#cadre').scrollIntoView({ block: 'center', behavior: calme ? 'auto' : 'smooth' }); }
  let tour = 0;
  function boucle(h) {
    const moi = ++tour;
    if (!joue) return;
    const pas = Math.min(80, Math.max(0, h - avant)) * vitesse;
    avant = h;
    const de = t;
    t = Math.min(fin, t + pas);
    for (const s of sons) if (s.a >= de && s.a < t) s.f();
    peindre(t);
    $('#temps i').style.width = `${(t / fin) * 100}%`;
    if (t >= fin) { joue = false; boutons(); return; }
    requestAnimationFrame((x) => moi === tour && boucle(x));
  }
  const annoncer = () => {
    $('#duree').textContent = `La séance dure ${Math.round(fin / 1000)} s avec ces réglages, ${Math.round(fin / 2000)} s en ×2.`;
    $('#chapitres').innerHTML = marques.filter((m) => m.nom && m.nom !== 'Début').map((m) => `<button type="button" data-m="${m.nom}">${m.nom}</button>`).join('');
  };
  const lancer = () => aller(t >= fin ? 0 : t);
  $('#lancer').onclick = lancer;
  $('#pause').onclick = () => { if (joue) { joue = false; boutons(); } else lancer(); };
  $('#rejouer').onclick = () => aller(0);
  $('#chapitres').onclick = (e) => { const m = marques.find((x) => x.nom === e.target.dataset.m); if (m) aller(m.t); };
  $('#son').onclick = (e) => { sound.enabled = !sound.enabled; e.target.setAttribute('aria-pressed', sound.enabled); };
  $('#double').onclick = (e) => { vitesse = vitesse === 1 ? 2 : 1; e.target.setAttribute('aria-pressed', vitesse === 2); };
  $('#reglages').innerHTML = Object.entries(CHOIX).map(([c, [nom, l]]) => `<h2>${nom}</h2><div class="ligne">${l.map(([v, n]) => `<button type="button" data-c="${c}" data-v="${v}" aria-pressed="${R[c] === v}">${n}</button>`).join('')}</div>`).join('');
  $('#reglages').onclick = (e) => {
    const { c, v } = e.target.dataset;
    if (!c) return;
    R[c] = v;
    for (const b of document.querySelectorAll(`[data-c=${c}]`)) b.setAttribute('aria-pressed', b.dataset.v === v);
    // On reste au même endroit de la séance
    const i = marques.findLastIndex((m) => m.t <= t);
    const part = (t - marques[i].t) / ((marques[i + 1]?.t ?? fin) - marques[i].t);
    ecrire();
    t = t && marques[i].t + part * ((marques[i + 1]?.t ?? fin) - marques[i].t);
    annoncer(); peindre(t);
  };
  const cadrer = () => document.documentElement.style.setProperty('--k', Math.min(1, (innerHeight - 40) / 862, (innerWidth - 46) / 390).toFixed(3));
  addEventListener('resize', cadrer);
  cadrer();

  /** Le filé du travelling : la rangée de salles étirée à l'horizontale, dessinée une fois. */
  function filer() {
    const c = el.file, k = 0.33;
    c.width = (PAS * 5) * k; c.height = 844 * k;
    const net = document.createElement('canvas');
    net.width = c.width; net.height = c.height;
    const g = net.getContext('2d');
    g.scale(k, k);
    slots.forEach((s, i) => {
      g.drawImage($('img', el.salles[i]), i * PAS, 0, 475, 844);
      g.drawImage($('.affiche', el.salles[i]), i * PAS + 77, 185, 321, 189);
      g.drawImage($('.tape img', el.salles[i]), i * PAS + 146, 446, 182, 258);
      g.fillStyle = '#6a4530'; g.fillRect(i * PAS + 475, 0, 64, 844);
      if (i < 4) { g.fillStyle = TEINTES[i + 1][1]; g.beginPath(); g.arc(i * PAS + 507, 282, 46, 0, 7); g.fill(); }
    });
    const o = c.getContext('2d');
    for (let i = 0; i < 40; i++) { o.globalAlpha = 1 / (i + 1); o.drawImage(net, ((i * 17) % 40 - 20) * 1.7, 0); }
  }

  ecrire(); annoncer();
  Promise.all([...document.images].map((im) => (im.src ? im.decode().catch(() => {}) : 0))).then(() => {
    for (const code of Object.keys(EFFETS)) { const im = $(`img[src$="sticker-${code}.png"]`); taille[code] = [im.naturalWidth, im.naturalHeight]; }
    filer(); peindre(0); boutons();
  });
  window.maquette = { aller, marques: () => marques, fin: () => fin };
}
