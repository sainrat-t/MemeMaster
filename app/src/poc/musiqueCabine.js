/**
 * Les sons d'« En cabine ! » : un petit orchestre de cinéma de quartier, entièrement synthétisé.
 * Tout se programme à l'heure du contexte audio (`ctx.currentTime`), jamais à celle de l'écran : le tempo ne bouge pas quand l'image rame.
 * L'orchestre gagne un instrument à chaque niveau. Il laisse la place aux coups : rien d'aigu ne tombe entre les temps.
 */
const VOLUME = 0.95;

/** Deux mesures par échange : l'appel, puis la réponse. */
const GRILLE = [['I', 'vi'], ['IV', 'V'], ['ii', 'V7']];
const ACCORDS = {
  I: [0, 4, 7, 12], vi: [-3, 0, 4, 9], IV: [-7, 0, 5, 9], V: [-5, 2, 7, 11], ii: [2, 5, 9, 14], V7: [-5, 2, 5, 11],
};
/** Au sixième niveau, la lumière saute : tout passe en mineur. */
const MINEUR = { I: [0, 3, 7, 12], vi: [-4, 0, 3, 8], IV: [-7, 0, 5, 8], V: [-5, 2, 7, 11], ii: [2, 5, 8, 14], V7: [-5, 2, 5, 11] };
/** Tonalité de chaque niveau, en demi-tons : ça monte, retombe au faux contact, puis éclate. */
const TON = [0, 2, 3, 5, 7, 2, 9];
const FAUX_CONTACT = 5;
/** La ritournelle qui annonce un niveau : croche, puis degré dans l'accord. */
const RITOURNELLE = [[0, 4], [1, 5], [2, 6], [4, 7], [5, 6], [6, 5]];

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function accordDe(mesure) {
  const jeu = mesure.niveau === FAUX_CONTACT ? MINEUR : ACCORDS;
  if (mesure.genre === 'annonce') return jeu.V7;
  if (mesure.genre === 'final') return jeu.I;
  return jeu[GRILLE[mesure.echange % 3][mesure.genre === 'appel' ? 0 : 1]];
}

/** Hauteur d'un degré dans l'accord, en montant d'octave en octave. */
const degre = (mesure, n) => {
  const a = accordDe(mesure).slice(0, 3);
  return 60 + TON[mesure.niveau] + a[n % 3] + 12 * Math.floor(n / 3);
};

function note(ctx, sortie, t, f, { type = 'triangle', volume = 0.1, duree = 0.3, attaque = 0.003, vers = null, filtre = 0 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (vers) o.frequency.exponentialRampToValueAtTime(vers, t + duree);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(volume, t + attaque);
  g.gain.exponentialRampToValueAtTime(0.0002, t + duree);
  if (filtre) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = filtre;
    o.connect(lp).connect(g);
  } else o.connect(g);
  g.connect(sortie);
  o.start(t);
  o.stop(t + duree + 0.02);
}

function souffle(ctx, bus, t, { de = 2000, vers = null, q = 0.8, duree = 0.06, volume = 0.1, type = 'bandpass', sortie = bus.musique } = {}) {
  const s = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  s.buffer = bus.bruit;
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(de, t);
  if (vers) f.frequency.exponentialRampToValueAtTime(vers, t + duree);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0004, t + duree);
  s.connect(f).connect(g).connect(sortie);
  s.start(t, Math.random() * 0.6);
  s.stop(t + duree + 0.02);
}

function creerBus(ctx) {
  const sortie = ctx.createGain();
  const musique = ctx.createGain();
  const coups = ctx.createGain();
  // Rien ne sature quand tout tombe sur le même temps
  const doux = ctx.createDynamicsCompressor();
  doux.threshold.value = -14;
  doux.ratio.value = 5;
  doux.attack.value = 0.002;
  doux.release.value = 0.12;
  sortie.gain.value = VOLUME;
  musique.gain.value = 0.8;
  musique.connect(sortie);
  coups.connect(sortie);
  sortie.connect(doux).connect(ctx.destination);
  const n = ctx.sampleRate;
  const bruit = ctx.createBuffer(1, n, n);
  const d = bruit.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return { ctx, sortie, musique, coups, fin: doux, bruit };
}

/** Le ronron de la bande qu'on tient. Rend de quoi l'arrêter. */
function ronron(ctx, bus, t, f, volume) {
  const g = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(420, t);
  lp.frequency.linearRampToValueAtTime(1500, t + 1.1);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(volume, t + 0.05);
  const voix = [[f, 'sawtooth'], [f * 1.006, 'sawtooth'], [f * 2, 'triangle']].map(([h, type]) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(h * 0.94, t);
    o.frequency.exponentialRampToValueAtTime(h, t + 0.16);
    o.connect(lp);
    o.start(t);
    // Jamais de ronron oublié
    o.stop(t + 6);
    return o;
  });
  lp.connect(g).connect(bus.coups);
  return (quand) => {
    g.gain.cancelScheduledValues(quand);
    g.gain.setTargetAtTime(0.0001, quand, 0.012);
    for (const o of voix) o.stop(quand + 0.12);
  };
}

/** Le « clac » de la touche mécanique ; la même hauteur que la note à refaire, en sourdine. */
function clac(ctx, bus, t, midi, volume = 1) {
  souffle(ctx, bus, t, { de: 2700, vers: 1500, q: 1.1, duree: 0.045, volume: 0.62 * volume, sortie: bus.coups });
  note(ctx, bus.coups, t, 210, { volume: 0.26 * volume, duree: 0.07, vers: 88, attaque: 0.001 });
  note(ctx, bus.coups, t, hz(midi + 12), { volume: 0.11 * volume, duree: 0.13, attaque: 0.001 });
}

function clic(ctx, bus, t, midi, volume = 1) {
  souffle(ctx, bus, t, { de: 5200, q: 2.4, duree: 0.022, volume: 0.6 * volume, sortie: bus.coups });
  note(ctx, bus.coups, t, 1900, { type: 'square', volume: 0.05 * volume, duree: 0.018, attaque: 0.001 });
  note(ctx, bus.coups, t, hz(midi + 24), { type: 'sine', volume: 0.12 * volume, duree: 0.22, attaque: 0.001 });
}

/** L'accompagnement d'une croche. */
function orchestre(ctx, bus, mesure, pas, t) {
  const { niveau, genre, croche } = mesure;
  const sortie = bus.musique;
  const accord = accordDe(mesure).map((d) => 48 + TON[niveau] + d);
  const temps = pas % 2 === 0;
  const annonce = genre === 'annonce';
  // Le temps, toujours net : grosse caisse sur 1 et 3, balai sur 2 et 4
  if (pas === 0 || pas === 4) note(ctx, sortie, t, 118, { type: 'sine', volume: 0.36, duree: 0.16, vers: 44, attaque: 0.002 });
  if (pas === 2 || pas === 6) souffle(ctx, bus, t, { de: 1900, q: 0.5, duree: 0.13, volume: 0.17 });
  // La contrebasse marche
  if (temps) {
    const ligne = [accord[0], accord[2] - 12, accord[1], accord[2] - 12];
    const f = hz(ligne[pas / 2] - 12);
    note(ctx, sortie, t, f, { volume: 0.27, duree: croche * 1.7, attaque: 0.006, filtre: 900 });
  }
  // Le charleston aide à placer les croches dès qu'elles comptent
  if (niveau >= 2 || annonce) souffle(ctx, bus, t, { de: 8200, q: 0.7, duree: temps ? 0.03 : 0.045, volume: temps ? 0.035 : 0.055, type: 'highpass' });
  // Le piano bastringue, sur 2 et 4
  if (niveau >= 1 && (pas === 2 || pas === 6)) for (const n of accord.slice(1)) {
    note(ctx, sortie, t, hz(n + 12), { volume: 0.045, duree: 0.2, filtre: 2600 });
    note(ctx, sortie, t, hz(n + 12) * 1.004, { type: 'square', volume: 0.012, duree: 0.14, filtre: 1800 });
  }
  // L'accordéon tient l'accord
  if (niveau >= 3 && pas === 0) for (const n of accord.slice(0, 3)) note(ctx, sortie, t, hz(n + 12), { type: 'sawtooth', volume: 0.02, duree: croche * 7.6, attaque: 0.09, filtre: 1100 });
  // Les cuivres poussent sur le premier temps
  if (niveau >= 4 && pas === 0) for (const n of accord.slice(1)) note(ctx, sortie, t, hz(n + 12), { type: 'sawtooth', volume: 0.035, duree: 0.24, attaque: 0.012, filtre: 1700 });
  // Au climax, la basse double
  if (niveau === 6 && !temps) note(ctx, sortie, t, hz(accord[0]), { volume: 0.13, duree: croche * 0.8, filtre: 800 });
  // Un grésillement, au faux contact
  if (niveau === FAUX_CONTACT && (pas === 3 || pas === 7)) souffle(ctx, bus, t, { de: 3400, q: 6, duree: 0.09, volume: 0.05 });

  if (annonce) {
    const r = RITOURNELLE.find(([p]) => p === pas);
    if (r) {
      const f = hz(degre(mesure, r[1] - 2) + 12);
      note(ctx, sortie, t, f, { type: 'sine', volume: 0.13, duree: 0.5, attaque: 0.002 });
      note(ctx, sortie, t, f * 4, { type: 'sine', volume: 0.025, duree: 0.12, attaque: 0.002 });
    }
    // Le roulement qui lance la suite
    if (pas >= 6) for (const k of [0, 0.5]) souffle(ctx, bus, t + k * croche, { de: 1500, q: 0.6, duree: 0.07, volume: 0.1 + (pas - 6) * 0.05 + k * 0.05 });
  }
  if (genre === 'final') {
    // L'accord du générique, égrené, puis plaqué
    if (pas < 4) note(ctx, sortie, t, hz(degre(mesure, pas + 3)), { volume: 0.12, duree: 0.5 });
    if (pas === 4) [3, 4, 5, 6].forEach((n) => note(ctx, sortie, t, hz(degre(mesure, n)), { volume: 0.1, duree: 1.7 }));
  }
}

/** `contexte` rend le contexte audio, ou null si le son est coupé. */
export function creerSonCabine(contexte) {
  let bus = null;
  let tenue = null;
  const pret = () => {
    const ctx = contexte();
    if (!ctx || ctx.state !== 'running') return null;
    if (!bus) bus = creerBus(ctx);
    return ctx;
  };
  return {
    /** L'heure du contexte audio. `null` : pas de son, le jeu prend l'heure de l'écran. */
    heure: () => pret()?.currentTime ?? null,
    /** Temps que met un son programmé à sortir du haut-parleur. */
    latence() {
      const ctx = bus?.ctx;
      const l = ctx ? ctx.outputLatency || ctx.baseLatency || 0 : 0;
      return Number.isFinite(l) ? Math.min(0.35, l) : 0;
    },
    /** Tout ce qui sonne sur une croche, à l'heure `t`. */
    croche(mesure, pas, t) {
      const ctx = pret();
      if (!ctx) return;
      const quand = Math.max(t, ctx.currentTime);
      orchestre(ctx, bus, mesure, pas, quand);
      if (mesure.genre !== 'appel') return;
      let rang = 0;
      for (const c of mesure.coups) {
        const [debut, fin] = [rang++, c.fin === undefined ? -1 : rang++];
        if (c.pas === pas) {
          clac(ctx, bus, quand, degre(mesure, debut));
          if (fin >= 0) ronron(ctx, bus, quand, hz(degre(mesure, debut) - 12), 0.13)(quand + (c.fin - c.pas) * mesure.croche);
        } else if (c.fin === pas) clic(ctx, bus, quand, degre(mesure, fin));
      }
    },
    /** Le coup du joueur. La note brille quand il tombe juste. `mesure` : la réponse en cours. */
    coup(jugement, mesure, rang, tient) {
      const ctx = pret();
      if (!ctx) return;
      const t = ctx.currentTime;
      const midi = degre(mesure, rang);
      clac(ctx, bus, t, midi, 0.7);
      if (jugement === 'perfect') {
        const f = hz(midi + 12);
        note(ctx, bus.coups, t, f, { type: 'sine', volume: 0.24, duree: 0.55, attaque: 0.002 });
        note(ctx, bus.coups, t, f * 2, { type: 'sine', volume: 0.09, duree: 0.4, attaque: 0.002 });
        note(ctx, bus.coups, t, f * 3.01, { type: 'sine', volume: 0.05, duree: 0.2, attaque: 0.002 });
      } else note(ctx, bus.coups, t, hz(midi), { volume: jugement === 'excellent' ? 0.17 : 0.1, duree: 0.2 });
      if (tient) {
        tenue?.(t);
        tenue = ronron(ctx, bus, t, hz(midi - 12), 0.12);
      }
    },
    lacher(jugement, mesure, rang) {
      const ctx = pret();
      if (!ctx) return;
      tenue?.(ctx.currentTime);
      tenue = null;
      if (jugement === 'miss') return;
      clic(ctx, bus, ctx.currentTime, degre(mesure, rang), 0.8);
      if (jugement === 'perfect') note(ctx, bus.coups, ctx.currentTime, hz(degre(mesure, rang) + 12), { type: 'sine', volume: 0.22, duree: 0.6, attaque: 0.002 });
    },
    /** La bande se froisse, et la salle râle. */
    rate() {
      const ctx = pret();
      if (!ctx) return;
      const t = ctx.currentTime;
      tenue?.(t);
      tenue = null;
      for (let i = 0; i < 4; i++) souffle(ctx, bus, t + i * 0.035, { de: 900 + (i % 2) * 2600, vers: 3200 - (i % 2) * 2400, q: 2.2, duree: 0.05, volume: 0.5, sortie: bus.coups });
      note(ctx, bus.coups, t, 260, { type: 'sawtooth', volume: 0.12, duree: 0.2, vers: 70, filtre: 1300 });
      for (const [f, a] of [[122, 0.12], [147, 0.17], [98, 0.2]]) note(ctx, bus.coups, t + a, f, { type: 'sawtooth', volume: 0.055, duree: 0.42, vers: f * 0.78, attaque: 0.08, filtre: 520 });
    },
    /** La cassette bourre : tout ralentit et s'arrête. */
    bourrage() {
      const ctx = pret();
      if (!ctx) return;
      const t = ctx.currentTime;
      bus.musique.gain.setTargetAtTime(0, t, 0.05);
      note(ctx, bus.coups, t, 320, { type: 'sawtooth', volume: 0.2, duree: 1.1, vers: 34, filtre: 900 });
      for (let i = 0; i < 9; i++) souffle(ctx, bus, t + i * 0.07 + i * i * 0.006, { de: 700 + (i % 3) * 900, q: 1.6, duree: 0.06, volume: 0.42 - i * 0.03, sortie: bus.coups });
      note(ctx, bus.coups, t + 1.15, 90, { volume: 0.4, duree: 0.2, vers: 40 });
    },
    /** Un échange sans faute : les Bobines tombent. */
    gagne() {
      const ctx = pret();
      if (!ctx) return;
      const t = ctx.currentTime;
      note(ctx, bus.coups, t, 1318.5, { type: 'sine', volume: 0.07, duree: 0.08 });
      note(ctx, bus.coups, t + 0.05, 1975.5, { type: 'sine', volume: 0.08, duree: 0.3 });
    },
    /** Trois petits coups pour reprendre après une pause. */
    compte(t) {
      const ctx = pret();
      if (ctx) note(ctx, bus.coups, Math.max(t, ctx.currentTime), 980, { volume: 0.2, duree: 0.06 });
    },
    arreter(fondu = 0.4) {
      if (!bus) return;
      const { ctx, sortie, fin } = bus;
      bus = null;
      tenue = null;
      sortie.gain.cancelScheduledValues(ctx.currentTime);
      sortie.gain.setTargetAtTime(0, ctx.currentTime, fondu / 3);
      setTimeout(() => {
        sortie.disconnect();
        fin.disconnect();
      }, fondu * 1000 + 300);
    },
  };
}
