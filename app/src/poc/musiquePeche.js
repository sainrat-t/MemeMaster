/**
 * La musique de la pêche : un petit calypso de seize mesures, marimba et kalimba, entièrement synthétisé.
 * Plus on descend, plus le son s'étouffe et résonne.
 */
const TEMPO = 112;
export const PAS = 60 / TEMPO / 4;
/** Volume de l'ensemble, sous les bips du jeu. */
const VOLUME = 0.9;

const ACCORDS = { C: [48, 64, 67, 72], F: [41, 65, 69, 72], G: [43, 62, 67, 71], Am: [45, 64, 69, 72] };
/** Une mesure : l'accord, puis « pas:note » (16 pas par mesure). Les huit premières au marimba, les huit autres à la kalimba. */
const MESURES = [
  ['C', '0:76 3:79 6:76 8:72 11:74 14:76'],
  ['F', '0:77 3:81 6:77 8:72 12:74'],
  ['G', '0:74 3:79 6:77 8:74 11:71 14:74'],
  ['C', '0:76 3:72 6:67 8:72'],
  ['Am', '0:76 3:81 6:79 8:76 11:72 14:76'],
  ['F', '0:77 2:76 4:77 6:81 10:79 12:77'],
  ['G', '0:79 3:77 6:74 8:71 10:74 12:77 14:74'],
  ['C', '0:72 3:76 6:79 8:84'],
  ['F', '2:81 4:81 6:79 10:77 12:76'],
  ['C', '0:79 3:76 6:72 10:76'],
  ['G', '2:79 4:79 6:77 10:74 12:71'],
  ['C', '0:72 3:74 6:76 10:79'],
  ['Am', '0:81 3:84 6:81 8:79 11:76'],
  ['F', '0:77 3:81 6:84 8:81 12:79'],
  ['G', '0:79 2:77 4:74 6:71 8:74 10:77 12:79 14:83'],
  ['C', '0:84 6:79 8:76 12:72'],
].map(([accord, chant]) => ({ accord: ACCORDS[accord], chant: new Map(chant.split(' ').map((n) => n.split(':').map(Number))) }));
export const LONGUEUR = MESURES.length * 16;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function lame(ctx, sortie, t, f, volume, duree, attaque = 0.003) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(volume, t + attaque);
  g.gain.exponentialRampToValueAtTime(0.0002, t + duree);
  o.connect(g).connect(sortie);
  o.start(t);
  o.stop(t + duree + 0.02);
}

/** Marimba : une lame de bois accordée deux octaves au-dessus de sa fondamentale, et le choc de la mailloche. */
function marimba(ctx, sortie, t, midi, volume) {
  const f = hz(midi);
  const duree = midi < 55 ? 0.75 : 0.5;
  lame(ctx, sortie, t, f, volume, duree);
  lame(ctx, sortie, t, f * 3.98, volume * 0.2, 0.11);
  lame(ctx, sortie, t, f * 9.6, volume * 0.05, 0.03);
}

/** Kalimba : une lamelle de métal, plus longue, avec un éclat aigu. */
function kalimba(ctx, sortie, t, midi, volume) {
  const f = hz(midi);
  lame(ctx, sortie, t, f, volume, 1.1, 0.002);
  lame(ctx, sortie, t, f * 2.01, volume * 0.14, 0.35);
  lame(ctx, sortie, t, f * 5.43, volume * 0.1, 0.09);
}

/** Tout ce qui sonne sur un pas. */
export function jouerPas(ctx, bus, pas, t) {
  const { accord, chant } = MESURES[Math.floor(pas / 16) % MESURES.length];
  const k = pas % 16;
  const [basse, ...notes] = accord;
  if (k === 0 || k === 6 || k === 12) marimba(ctx, bus.sec, t, basse + (k === 12 ? 7 : 0), k === 6 ? 0.1 : 0.13);
  if (k % 4 === 2) for (const n of notes) marimba(ctx, bus.sec, t, n - 12, 0.026);
  const midi = chant.get(k);
  if (midi) (pas < LONGUEUR / 2 ? marimba : kalimba)(ctx, bus.chant, t, midi, 0.1);
  // Maracas à chaque pas, congas en l'air
  const s = ctx.createBufferSource();
  const g = ctx.createGain();
  s.buffer = bus.grains;
  g.gain.value = k % 4 === 2 ? 0.05 : k % 2 ? 0.014 : 0.026;
  s.connect(g).connect(bus.sec);
  s.start(t);
  if (k === 4 || k === 10 || k === 14) {
    lame(ctx, bus.sec, t, k === 4 ? 175 : 235, 0.05, 0.16);
    lame(ctx, bus.sec, t, k === 4 ? 290 : 390, 0.015, 0.05);
  }
}

/** Sortie commune : un filtre qui s'assombrit avec la profondeur, et un écho pour le chant. */
export function creerBus(ctx) {
  const sortie = ctx.createGain();
  const filtre = ctx.createBiquadFilter();
  const chant = ctx.createGain();
  const echo = ctx.createDelay(1);
  const retour = ctx.createGain();
  const mouille = ctx.createGain();
  filtre.type = 'lowpass';
  echo.delayTime.value = PAS * 3;
  retour.gain.value = 0.32;
  chant.connect(filtre);
  chant.connect(mouille).connect(echo).connect(filtre);
  echo.connect(retour).connect(echo);
  filtre.connect(sortie).connect(ctx.destination);
  const n = Math.floor(ctx.sampleRate * 0.045);
  const grains = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = grains.getChannelData(0);
  let avant = 0;
  for (let i = 0; i < n; i++) {
    const v = Math.random() * 2 - 1;
    d[i] = (v - avant) * 0.5 * Math.sin((i / n) * Math.PI) ** 2;
    avant = v;
  }
  const bus = {
    sortie, sec: filtre, chant, grains,
    fond(etage, t = ctx.currentTime) {
      filtre.frequency.setTargetAtTime(7000 / (1 + etage * 0.5), t, 0.4);
      mouille.gain.setTargetAtTime(0.18 + etage * 0.06, t, 0.4);
    },
  };
  sortie.gain.value = VOLUME;
  filtre.frequency.value = 7000;
  mouille.gain.value = 0.18;
  return bus;
}

/** Lance la boucle. `contexte` rend le contexte audio, ou null si le son est coupé. */
export function lancerMusiquePeche(contexte) {
  let bus = null;
  let pas = 0;
  let suivant = 0;
  let etage = 0;
  const avancer = () => {
    const ctx = contexte();
    if (bus) bus.sortie.gain.setTargetAtTime(ctx ? VOLUME : 0, bus.sortie.context.currentTime, 0.05);
    if (!ctx || ctx.state !== 'running') return;
    if (!bus) {
      bus = creerBus(ctx);
      bus.fond(etage);
    }
    // Après une pause, on reprend maintenant au lieu de rattraper
    if (suivant < ctx.currentTime) suivant = ctx.currentTime + 0.05;
    while (suivant < ctx.currentTime + 0.25) {
      jouerPas(ctx, bus, pas, suivant);
      pas = (pas + 1) % LONGUEUR;
      suivant += PAS;
    }
  };
  const horloge = setInterval(avancer, 60);
  avancer();
  return {
    fond(n) {
      etage = n;
      bus?.fond(n);
    },
    arreter(fondu = 0.5) {
      clearInterval(horloge);
      if (!bus) return;
      const { sortie } = bus;
      const ctx = sortie.context;
      sortie.gain.cancelScheduledValues(ctx.currentTime);
      sortie.gain.setTargetAtTime(0, ctx.currentTime, fondu / 3);
      setTimeout(() => sortie.disconnect(), fondu * 1000 + 400);
      bus = null;
    },
  };
}
