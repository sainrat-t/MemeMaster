import {
  hapticHeavy,
  hapticLight,
  hapticMedium,
  hapticSuccess,
  hapticWarning,
} from '../native/haptics';
import { rendrePas, versionsDe } from './bruitsDePas.js';
import { creerSonCabine } from './musiqueCabine.js';
import { lancerMusiquePeche } from './musiquePeche.js';

/** Volume des pas : à peine audibles, sous tous les autres sons (un clic d'interface est à 0,14). */
const VOLUME_PAS = 0.014;

/**
 * Procedural Web Audio API Foley Synthesizer
 * Tactile 90s camcorder hardware clicks, plastic jewel-case snaps, reel spin,
 * CRT power-on hum & rarity chimes — zero external audio dependencies.
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this._walkoutBus = null;
    this._backgrounded = false;
    this._pas = new Map();
    this._dernierPas = 0;
  }

  _ensure() {
    if (!this.enabled || this._backgrounded) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Suspend WebAudio cleanly when iOS/Android moves the app to background. */
  suspendForBackground() {
    this._backgrounded = true;
    this.stopWalkoutAudio();
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  /** Resume WebAudio after returning to foreground or recovering from an iOS call interruption. */
  resumeFromBackground() {
    this._backgrounded = false;
    if (!this.enabled || !this.ctx) return;
    if (this.ctx.state === 'suspended' || this.ctx.state === 'interrupted') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(val) {
    this.enabled = Boolean(val);
  }

  /** À appeler dans un geste du joueur : sans cela, iOS garde le son coupé tant qu'il ne fait que marcher. */
  eveiller() {
    this._ensure();
  }

  /** Un pas du joueur dans le village. `allure` : 0 au ralenti, 1 en courant. Sans vibration : il y en a cinq par seconde. */
  pas(surface, allure = 1) {
    const ctx = this._ensure();
    // Son encore bloqué : les pas s'empileraient et partiraient tous d'un coup au réveil
    if (!ctx || ctx.state !== 'running') return;
    let versions = this._pas.get(surface);
    if (!versions) {
      versions = Array.from({ length: versionsDe(surface) }, (_, i) => {
        const d = rendrePas(surface, i, ctx.sampleRate);
        const b = ctx.createBuffer(1, d.length, ctx.sampleRate);
        b.getChannelData(0).set(d);
        return b;
      });
      this._pas.set(surface, versions);
    }
    // Jamais deux fois la même version de suite
    this._dernierPas = (this._dernierPas + 1 + Math.floor(Math.random() * (versions.length - 1))) % versions.length;
    const src = ctx.createBufferSource();
    src.buffer = versions[this._dernierPas];
    src.playbackRate.value = 0.96 + Math.random() * 0.08;
    const g = ctx.createGain();
    g.gain.value = VOLUME_PAS * (0.55 + 0.45 * Math.min(1, allure)) * (0.85 + Math.random() * 0.3);
    src.connect(g).connect(ctx.destination);
    src.start();
  }

  /** Short plastic micro-switch click */
  click(pitch = 1.0) {
    hapticLight();
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1100 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(220 * pitch, now + 0.032);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.042);
  }

  /** Une note : la brique des sons du Tape Report. */
  _note(f, { type = 'sine', apres = 0, duree = 0.3, volume = 0.1, vers = null, filtre = 6000, attaque = 0.006 } = {}) {
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime + apres;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = filtre;
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    if (vers) osc.frequency.exponentialRampToValueAtTime(vers, t + duree);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + attaque);
    gain.gain.exponentialRampToValueAtTime(0.0006, t + duree);
    osc.connect(lp).connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duree + 0.03);
  }

  /** Un souffle filtré : papier, tambour ou explosion selon la bande. */
  _souffle({ de = 1200, vers = de, q = 1, duree = 0.2, volume = 0.15, apres = 0, monte = false, roulement = 0 } = {}) {
    const ctx = this._ensure();
    if (!ctx) return;
    const t = ctx.currentTime + apres;
    const n = Math.floor(ctx.sampleRate * duree);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const enveloppe = monte ? u * u : Math.exp(-u * 5);
      const coups = roulement ? 0.35 + 0.65 * Math.abs(Math.sin((i / ctx.sampleRate) * Math.PI * roulement)) : 1;
      d[i] = (Math.random() * 2 - 1) * enveloppe * coups;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = q;
    bp.frequency.setValueAtTime(de, t);
    bp.frequency.exponentialRampToValueAtTime(vers, t + duree);
    const g = ctx.createGain();
    g.gain.value = volume;
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(t);
  }

  /** Gamme pentatonique : la note monte à chaque gain, sans jamais sonner faux. */
  _degre(pas, base = 261.63) {
    const gamme = [0, 2, 4, 7, 9];
    const p = Math.min(pas, 17);
    return base * 2 ** ((gamme[p % 5] + 12 * Math.floor(p / 5)) / 12);
  }

  /** Tape Report : des jetons tombent. Marimba et papier de ticket. */
  scoreJeton(pas = 0) {
    hapticLight();
    const f = this._degre(pas);
    this._note(f, { duree: 0.34, volume: 0.17 });
    this._note(f * 4, { duree: 0.09, volume: 0.05 });
    this._souffle({ de: 4200, duree: 0.05, volume: 0.12 });
  }

  /** Tape Report : le multi monte. Cloche plus brillante, avec sa quinte. */
  scoreMulti(pas = 0) {
    hapticMedium();
    const f = this._degre(pas, 392);
    this._note(f, { type: 'triangle', duree: 0.42, volume: 0.15 });
    this._note(f * 1.5, { type: 'triangle', duree: 0.42, volume: 0.09, apres: 0.045 });
    this._note(f * 3, { duree: 0.16, volume: 0.04, apres: 0.045 });
  }

  /** Tape Report : on file d'une salle à l'autre, puis on freine devant l'écran. */
  seanceTrajet(duree = 0.44) {
    this._souffle({ de: 420, vers: 2600, q: 0.7, duree, volume: 0.4 });
  }

  seanceFreine() {
    hapticLight();
    this._note(120, { duree: 0.2, volume: 0.26, vers: 52 });
  }

  /** Tape Report : la caméra recule jusqu'à voir les cinq salles. */
  seanceRecul() {
    this._souffle({ de: 2200, vers: 500, q: 0.6, duree: 0.8, volume: 0.3 });
  }

  /** Tape Report : un sticker se décolle de sa cassette, puis s'y recolle d'un coup. */
  seanceDecolle() {
    this._souffle({ de: 900, vers: 3800, q: 1.4, duree: 0.24, volume: 0.3 });
  }

  seanceRecolle() {
    hapticLight();
    this._souffle({ de: 1500, vers: 300, q: 0.7, duree: 0.09, volume: 0.6 });
  }

  /** Tape Report : roulement avant la réponse d'un pari. */
  scoreSuspense(duree = 0.7) {
    this._souffle({ de: 240, vers: 420, q: 1.2, duree, volume: 0.5, monte: true, roulement: 15 });
  }

  scoreRate() {
    hapticWarning();
    this._note(233, { type: 'triangle', duree: 0.2, volume: 0.14, vers: 208, filtre: 1100 });
    this._note(175, { type: 'triangle', duree: 0.42, volume: 0.15, vers: 131, apres: 0.15, filtre: 900 });
  }

  /** Tape Report : une note par film du combo, puis l'accord. */
  scoreCombo(films = 3) {
    hapticHeavy();
    const notes = [392, 493.88, 587.33, 783.99, 987.77].slice(0, films);
    notes.forEach((f, i) => this._note(f, { type: 'triangle', duree: 0.3, volume: 0.13, apres: i * 0.075 }));
    const fin = films * 0.075 + 0.05;
    for (const f of [392, 587.33, 783.99, 1174.66]) this._note(f, { type: 'sawtooth', duree: 0.7, volume: 0.05, apres: fin, filtre: 2600 });
    this._note(98, { duree: 0.4, volume: 0.24, apres: fin, vers: 60 });
  }

  /** Tape Report : la salle retient son souffle avant un ×multi. */
  scoreAspire(duree = 0.7) {
    this._souffle({ de: 300, vers: 3600, q: 0.9, duree, volume: 0.3, monte: true });
    this._note(70, { duree, volume: 0.16, vers: 150, attaque: duree * 0.8 });
  }

  /** Tape Report : ×multi, ou JETONS contre MULTI. */
  scoreImpact() {
    hapticHeavy();
    this._note(130, { duree: 0.75, volume: 0.42, vers: 34 });
    this._souffle({ de: 1800, vers: 260, q: 0.6, duree: 0.5, volume: 0.5 });
    for (const f of [196, 293.66, 392, 587.33, 784]) this._note(f, { type: 'sawtooth', duree: 0.95, volume: 0.055, filtre: 2300 });
  }

  /** Tape Report : le compteur défile. `u` va de 0 à 1. */
  scoreTic(u = 0) {
    this._note(420 + u * 900, { type: 'square', duree: 0.035, volume: 0.028, filtre: 3200 });
  }

  /** Tape Report : un ami, ou le record, est dépassé. */
  scoreDepasse(pas = 0) {
    hapticMedium();
    this._souffle({ de: 700, vers: 3200, duree: 0.16, volume: 0.22 });
    const f = this._degre(pas + 2, 392);
    this._note(f, { type: 'triangle', duree: 0.3, volume: 0.15, apres: 0.03 });
    this._note(f * 2, { type: 'triangle', duree: 0.35, volume: 0.09, apres: 0.09 });
  }

  /** Tape Report : le score s'arrête. Fanfare entière si la pellicule brûle. */
  scoreFinal(feu = false) {
    if (feu) hapticSuccess();
    else hapticMedium();
    const suite = feu ? [523.25, 659.25, 783.99, 1046.5] : [523.25, 783.99];
    suite.forEach((f, i) => this._note(f, { type: 'triangle', duree: 0.34, volume: 0.15, apres: i * 0.1 }));
    const fin = suite.length * 0.1 + 0.02;
    for (const f of [261.63, 523.25, 659.25, 783.99, 1046.5]) this._note(f, { type: 'sawtooth', duree: feu ? 1.6 : 0.8, volume: 0.045, apres: fin, filtre: 2400 });
    if (feu) this._souffle({ de: 5200, vers: 1400, q: 0.5, duree: 1.2, volume: 0.2, apres: fin });
  }

  /** Pêche : le lancer, l'eau, puis les bips du mini-jeu, façon vieille console. */
  pecheLancer() {
    this._souffle({ de: 500, vers: 3200, q: 0.9, duree: 0.34, volume: 0.22 });
  }

  pechePlouf(gros = 0) {
    hapticLight();
    this._souffle({ de: 900 - gros * 400, vers: 240, q: 0.7, duree: 0.3 + gros * 0.2, volume: 0.3 + gros * 0.15 });
    this._note(300 - gros * 120, { duree: 0.14, volume: 0.1, vers: 620, apres: 0.05 });
  }

  /** Un poisson a vu le ver. */
  pecheRepere() {
    this._note(880, { type: 'square', duree: 0.07, volume: 0.035 });
    this._note(1320, { type: 'square', duree: 0.09, volume: 0.035, apres: 0.07 });
  }

  /** Un poisson exceptionnel est à cet étage. */
  pecheRare() {
    hapticSuccess();
    this._note(98, { type: 'triangle', duree: 0.7, volume: 0.16, vers: 196 });
    this._souffle({ de: 300, vers: 2800, duree: 0.45, volume: 0.16 });
    [0, 4, 7, 12, 16, 19].forEach((d, i) => this._note(523 * 2 ** (d / 12), { type: 'square', duree: i === 5 ? 0.7 : 0.13, volume: 0.05, apres: 0.4 + i * 0.09 }));
  }

  /** Des Bobines tombent dans le compteur : cling, un peu plus haut à chaque fois. */
  bobineCling(i = 0) {
    hapticLight();
    const f = 1318.5 * 2 ** (Math.min(i, 14) / 14);
    this._note(f, { type: 'sine', duree: 0.09, volume: 0.09 });
    this._note(f * 1.5, { type: 'sine', duree: 0.38, volume: 0.1, apres: 0.055 });
    this._note(f * 4.1, { type: 'sine', duree: 0.12, volume: 0.025, apres: 0.055 });
  }

  pecheCorail() {
    hapticHeavy();
    this._note(220, { type: 'square', duree: 0.2, volume: 0.07, vers: 70 });
    this._souffle({ de: 2600, vers: 700, duree: 0.12, volume: 0.2 });
  }

  /** Une descente d'étage : la gamme baisse avec la profondeur. */
  pecheEtage(n = 1) {
    hapticMedium();
    const f = 784 / 2 ** (n / 7);
    [1, 0.75, 0.5].forEach((k, i) => this._note(f * k, { type: 'square', duree: 0.13, volume: 0.045, apres: i * 0.09 }));
  }

  /** Le ver bondit sur le poisson, serre trois fois, puis le remonte. `remontee` : quand la remontée commence. */
  pechePrise(remontee = 1.15) {
    hapticHeavy();
    this._note(330, { type: 'square', duree: 0.16, volume: 0.05, vers: 990 });
    [0.3, 0.6, 0.9].forEach((a, i) => this._note(150 + i * 30, { type: 'triangle', duree: 0.22, volume: 0.11, vers: 300 + i * 70, apres: a }));
    [523, 659, 784, 1047].forEach((f, i) => this._note(f, { type: 'square', duree: 0.14, volume: 0.055, apres: remontee + i * 0.075 }));
  }

  /** La musique du mini-jeu. Rend de quoi l'assombrir (`fond(etage)`) et l'arrêter (`arreter()`). */
  pecheMusique() {
    return lancerMusiquePeche(() => this._ensure());
  }

  pecheCasse() {
    hapticWarning();
    [392, 330, 262, 196].forEach((f, i) => this._note(f, { type: 'square', duree: 0.18, volume: 0.05, apres: i * 0.13 }));
  }

  /** Des habitants applaudissent, un peu plus loin : des petites pattes, douces. `n` : combien ils sont. */
  applaudir(n = 1) {
    for (let k = 0; k < Math.min(n, 5); k++) {
      const [depart, hauteur] = [Math.random() * 0.4, 900 + Math.random() * 700];
      for (let i = 0; i < 13; i++) this._souffle({ de: hauteur, vers: hauteur * 0.7, q: 0.9, duree: 0.07, volume: 0.05 * (1 - i / 18), apres: depart + i * 0.4 + Math.random() * 0.05 });
    }
  }

  /** On montre sa prise, ou la canne reçue. */
  pecheTrophee(rang = 0) {
    hapticSuccess();
    [0, 2, 4, 7].forEach((d, i) => this._note(this._degre(d + Math.min(rang, 6)), { type: 'triangle', duree: 0.5, volume: 0.12, apres: i * 0.1 }));
  }

  /** Le carnet de pêche se pose : un coup sourd de cuir, puis un filet de lumière sur l'or. */
  carnetPose() {
    hapticLight();
    this._souffle({ de: 420, vers: 160, q: 0.8, duree: 0.16, volume: 0.3, apres: 0.2 });
    this._note(110, { duree: 0.14, volume: 0.12, vers: 70, apres: 0.2 });
    [1568, 2093, 2637].forEach((f, i) => this._note(f, { duree: 0.5, volume: 0.022, apres: 0.75 + i * 0.09, attaque: 0.03 }));
  }

  /** La couverture se lève, puis deux pages filent. */
  carnetOuvre() {
    hapticLight();
    this._souffle({ de: 300, vers: 900, q: 1.2, duree: 0.3, volume: 0.2, monte: true });
    this._souffle({ de: 1800, vers: 4200, q: 0.7, duree: 0.26, volume: 0.12, apres: 0.24, monte: true });
    this._souffle({ de: 3600, vers: 1500, q: 0.7, duree: 0.3, volume: 0.13, apres: 0.48 });
  }

  /** Crisp polycarbonate latch release */
  latchPop() {
    hapticMedium();
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Mechanical transient burst
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.055), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.01));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(2.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);

    // Body resonance thump
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(240, now);
    thump.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    tGain.gain.setValueAtTime(0.22, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    thump.connect(tGain).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.1);
  }

  /** Staggered cassette pop-out chime during booster unboxing */
  tapePop(index = 0, rarityRank = 0) {
    hapticLight();
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreqs = [330, 392, 440, 523.25, 659.25];
    const freq = baseFreqs[index % baseFreqs.length] * (1 + rarityRank * 0.05);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = rarityRank >= 3 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(freq * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.06);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /** Celebratory chord when booster opens (scaled by best rarity) */
  revealChord(rarityRank = 2, isGodPack = false) {
    if (isGodPack || rarityRank >= 4) {
      hapticHeavy();
    } else {
      hapticMedium();
    }
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isGodPack
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : rarityRank >= 4
        ? [440, 554.37, 659.25, 880]
        : rarityRank >= 2
          ? [392, 493.88, 587.33]
          : [330, 392, 493.88];

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isGodPack ? 'sawtooth' : 'triangle';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(isGodPack ? 2800 : 1900, now + i * 0.05);

      const start = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.085, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.72);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.76);
    });
  }

  /** Rising analog tension hum before a standard booster transmutes into a Gold God Pack */
  godPackCharge() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(330, now + 0.56);
    osc2.frequency.setValueAtTime(220, now);
    osc2.frequency.exponentialRampToValueAtTime(659.25, now + 0.56);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.56);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.48);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.62);
    osc2.stop(now + 0.62);
  }

  /** Heavy 24K gold vault impact + luminous arpeggio when the God Pack case materializes */
  godPackTransmute() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep sub-bass impact
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(44, now + 0.28);
    subGain.gain.setValueAtTime(0.28, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    sub.connect(subGain).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.36);

    // Metallic gold shimmer arpeggio
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sawtooth';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3200, now);

      const start = now + i * 0.048;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.92);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.96);
    });
  }

  /** Jewel-case lid swing open + mechanical stop snap */
  lidOpen() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.click(1.25);
    setTimeout(() => this.click(0.82), 260);

    // Subtle plastic hinge friction whisper
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.24);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /** Jewel-case lid closing snap */
  lidClose() {
    const ctx = this._ensure();
    if (!ctx) return;
    this.latchPop();
  }

  /** Smooth plastic cassette sliding out of / into its Norelco jewel case */
  tapeSlide(out = true) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(out ? 210 : 420, now);
    osc.frequency.exponentialRampToValueAtTime(out ? 460 : 190, now + 0.16);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  /** Subtle whoosh when the extracted cassette flips 180° to its screen side */
  tapeFlip() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.24);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  /** 90s CRT tube warm-up high-pitch sweep */
  crtPowerOn() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.14);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /** CRT power-off collapse blip */
  crtPowerOff() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Cozy village cinema projector switch click + warm lamp bloom + brief 24fps reel flutter */
  projectorPowerOn() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Tactile brass toggle click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(620, now);
    clickOsc.frequency.exponentialRampToValueAtTime(170, now + 0.032);
    clickGain.gain.setValueAtTime(0.11, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    clickOsc.connect(clickGain).connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.04);

    // 2. Warm glowing cinema lamp ignition swell
    const lampOsc = ctx.createOscillator();
    const lampGain = ctx.createGain();
    lampOsc.type = 'sine';
    lampOsc.frequency.setValueAtTime(185, now + 0.02);
    lampOsc.frequency.exponentialRampToValueAtTime(370, now + 0.24);
    lampGain.gain.setValueAtTime(0.001, now + 0.02);
    lampGain.gain.linearRampToValueAtTime(0.065, now + 0.10);
    lampGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    lampOsc.connect(lampGain).connect(ctx.destination);
    lampOsc.start(now + 0.02);
    lampOsc.stop(now + 0.36);

    // 3. Soft 24fps film reel clicks ramping up (6 light ticks)
    for (let i = 0; i < 6; i++) {
      const t = now + 0.045 + i * 0.046;
      const tick = ctx.createOscillator();
      const tGain = ctx.createGain();
      tick.type = 'triangle';
      tick.frequency.setValueAtTime(420 + i * 28, t);
      tick.frequency.exponentialRampToValueAtTime(190, t + 0.018);
      tGain.gain.setValueAtTime(0.024, t);
      tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.022);
      tick.connect(tGain).connect(ctx.destination);
      tick.start(t);
      tick.stop(t + 0.025);
    }
  }

  /** Cozy village cinema projector switch-off click + gentle reel spin-down */
  projectorPowerOff() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(460, now);
    clickOsc.frequency.exponentialRampToValueAtTime(120, now + 0.04);
    clickGain.gain.setValueAtTime(0.095, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    clickOsc.connect(clickGain).connect(ctx.destination);
    clickOsc.start(now);
    clickOsc.stop(now + 0.05);

    const spinOsc = ctx.createOscillator();
    const spinGain = ctx.createGain();
    spinOsc.type = 'sine';
    spinOsc.frequency.setValueAtTime(320, now + 0.02);
    spinOsc.frequency.exponentialRampToValueAtTime(92, now + 0.22);
    spinGain.gain.setValueAtTime(0.055, now + 0.02);
    spinGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    spinOsc.connect(spinGain).connect(ctx.destination);
    spinOsc.start(now + 0.02);
    spinOsc.stop(now + 0.25);
  }

  /** Shards reward arpeggio */
  shardsGain() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  /** Cassette motor over-torque whine + plastic shell strain creak before reel rip */
  recycleStrain() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Rising high-speed rewind motor whine
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.34);
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.34);
    filter.Q.setValueAtTime(3.2, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);

    // Rapid tiny plastic stress clicks (corner screws popping loose)
    [0.08, 0.16, 0.23, 0.29].forEach((offset, i) => {
      const c = ctx.createOscillator();
      const cg = ctx.createGain();
      c.type = 'triangle';
      c.frequency.setValueAtTime(950 + i * 180, now + offset);
      c.frequency.exponentialRampToValueAtTime(260, now + offset + 0.025);
      cg.gain.setValueAtTime(0.08, now + offset);
      cg.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.03);
      c.connect(cg).connect(ctx.destination);
      c.start(now + offset);
      c.stop(now + offset + 0.035);
    });
  }

  /** Visceral plastic shell crack + magnetic tape ribbon ripping & unspooling out */
  reelTear() {
    hapticMedium();
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Crisp polycarbonate crack + low punch
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(210, now);
    thump.frequency.exponentialRampToValueAtTime(52, now + 0.13);
    tGain.gain.setValueAtTime(0.26, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    thump.connect(tGain).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.15);

    // 2. Zippy magnetic ribbon unspooling rip (filtered modulated noise)
    const len = Math.floor(ctx.sampleRate * 0.42);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const t = i / ctx.sampleRate;
      const flutter = 0.65 + 0.35 * Math.sin(t * 95);
      const env = t < 0.03 ? t / 0.03 : Math.exp(-(t - 0.03) * 6.5);
      data[i] = (Math.random() * 2 - 1) * env * flutter;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 0.14);
    filter.frequency.exponentialRampToValueAtTime(880, now + 0.4);
    filter.Q.setValueAtTime(2.6, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  /** Crisp magnetic tape snap + crystalline spool-shard fracture */
  tapeSnap(rarityRank = 1) {
    hapticMedium();
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Sharp snap transient
    const len = Math.floor(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.008));
    }
    const snap = ctx.createBufferSource();
    snap.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(1800, now);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.24, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    snap.connect(hp).connect(sGain).connect(ctx.destination);
    snap.start(now);

    // Metallic crystalline shimmer chord when reel shatters into spool shards
    const base = 740 * (1 + rarityRank * 0.05);
    [base, base * 1.25, base * 1.5, base * 2.0].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.018;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.065, t);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** Rapid magnetic harvest plinks as 3D spool shards fly into the Shards counter */
  shardHarvest(rarityRank = 1) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const count = Math.min(scale.length, 4 + Math.min(3, Math.floor(rarityRank / 2)));

    for (let i = 0; i < count; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.048;
      osc.frequency.setValueAtTime(scale[i], t);
      osc.frequency.exponentialRampToValueAtTime(scale[i] * 1.08, t + 0.09);
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    }
  }

  /** Silky vinyl peel & air swoop as a collector sticker flies in toward the jewel case */
  stickerWhoosh(rarityRank = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.16 + Math.min(4, rarityRank) * 0.025;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const u = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(750 + rarityRank * 160, now);
    bp.frequency.exponentialRampToValueAtTime(2600 + rarityRank * 280, now + dur);
    bp.Q.setValueAtTime(1.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08 + rarityRank * 0.01, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(bp).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  /**
   * Tactile vinyl sticker SLAP on polycarbonate jewel case + rarity-scaled shimmer/fanfare:
   *  0 Common    -> crisp tactile vinyl thwack
   *  1 Uncommon  -> crisp slap + bright emerald ping
   *  2 Rare      -> punchy slap + 2-note metallic shimmer
   *  3 Epic      -> deep slap + violet triad chord
   *  4 Legendary -> heavy stamp + 24K gold arpeggio
   *  5 Mythic    -> sub-bass impact + prismatic 5-note sparkle fanfare
   */
  stickerSlap(rarityRank = 0) {
    if (rarityRank >= 4) {
      hapticHeavy();
    } else {
      hapticMedium();
    }
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Tactile vinyl-on-polycarbonate slap transient (crisp mid-high smack)
    const slapLen = Math.floor(ctx.sampleRate * 0.048);
    const slapBuf = ctx.createBuffer(1, slapLen, ctx.sampleRate);
    const slapData = slapBuf.getChannelData(0);
    for (let i = 0; i < slapLen; i++) {
      slapData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.009));
    }
    const slapSrc = ctx.createBufferSource();
    slapSrc.buffer = slapBuf;
    const slapFilter = ctx.createBiquadFilter();
    slapFilter.type = 'bandpass';
    slapFilter.frequency.setValueAtTime(1900, now);
    slapFilter.Q.setValueAtTime(1.5, now);
    const slapGain = ctx.createGain();
    slapGain.gain.setValueAtTime(0.24 + Math.min(5, rarityRank) * 0.03, now);
    slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);
    slapSrc.connect(slapFilter).connect(slapGain).connect(ctx.destination);
    slapSrc.start(now);

    // 2. Polycarbonate case body thump (scales deeper & punchier with rarity)
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(220 - rarityRank * 14, now);
    thump.frequency.exponentialRampToValueAtTime(Math.max(46, 84 - rarityRank * 8), now + 0.1 + rarityRank * 0.015);
    tGain.gain.setValueAtTime(0.18 + rarityRank * 0.025, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12 + rarityRank * 0.02);
    thump.connect(tGain).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.14 + rarityRank * 0.02);

    // 3. Rarity-tiered shimmer / fanfare chord
    const chords = [
      [],                                            // Common: pure tactile slap
      [659.25],                                      // Uncommon: clean ping
      [587.33, 880],                                 // Rare: bright fifth
      [523.25, 659.25, 987.77, 1318.5],              // Epic: shimmering violet 4-note bloom
      [523.25, 659.25, 783.99, 1046.5, 1567.98],     // Legendary: 24K gold fanfare + octave sparkle
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093], // Mythic: prismatic showstopper
    ];
    const notes = chords[Math.min(chords.length - 1, Math.max(0, rarityRank))];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = rarityRank >= 4 ? 'triangle' : 'sine';
      const start = now + 0.018 + i * (rarityRank >= 4 ? 0.04 : 0.032);
      const decay = 0.26 + rarityRank * 0.09;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.085 + rarityRank * 0.008, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + decay);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + decay + 0.02);
    });

    // 4. Extra sub-bass stamp boom on Legendary / Mythic stickers
    if (rarityRank >= 4) {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(rarityRank >= 5 ? 92 : 82, now);
      sub.frequency.exponentialRampToValueAtTime(34, now + 0.28);
      subGain.gain.setValueAtTime(rarityRank >= 5 ? 0.26 : 0.2, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.34);
    }
  }

  /**
   * Stage 1 (Bare Cassette Reveal): tactile shell pop + reel whirr + 7-tier rarity chime (Common -> Iconic).
   */
  cassetteReveal(rarityRank = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const rk = Math.min(6, Math.max(0, rarityRank));

    // 1. Crisp bare-cassette mechanical pop + subtle body thump
    const thump = ctx.createOscillator();
    const tGain = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(200 + rk * 12, now);
    thump.frequency.exponentialRampToValueAtTime(Math.max(54, 92 - rk * 5), now + 0.09 + rk * 0.015);
    tGain.gain.setValueAtTime(0.14 + rk * 0.018, now);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11 + rk * 0.018);
    thump.connect(tGain).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.13 + rk * 0.02);

    // 2. Brief camcorder reel spin-up whirr on Rare+
    if (rk >= 2) {
      const whirr = ctx.createOscillator();
      const wFilter = ctx.createBiquadFilter();
      const wGain = ctx.createGain();
      whirr.type = 'triangle';
      whirr.frequency.setValueAtTime(260, now);
      whirr.frequency.exponentialRampToValueAtTime(620 + rk * 120, now + 0.16 + rk * 0.02);
      wFilter.type = 'bandpass';
      wFilter.frequency.setValueAtTime(900 + rk * 180, now);
      wFilter.Q.setValueAtTime(2.4, now);
      wGain.gain.setValueAtTime(0.001, now);
      wGain.gain.linearRampToValueAtTime(0.045 + rk * 0.006, now + 0.04);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2 + rk * 0.02);
      whirr.connect(wFilter).connect(wGain).connect(ctx.destination);
      whirr.start(now);
      whirr.stop(now + 0.24 + rk * 0.02);
    }

    // 3. 7-tier musical signature for the cassette shell rarity
    const chords = [
      [330],                                                // 0 Common: clean plastic blip
      [392, 493.88],                                        // 1 Uncommon: bright emerald interval
      [392, 523.25, 659.25],                                // 2 Rare: crisp cobalt triad
      [440, 554.37, 659.25, 880],                           // 3 Epic: shimmering violet 4-note
      [440, 554.37, 659.25, 880, 1108.73],                  // 4 Legendary: 24K golden arpeggio
      [523.25, 659.25, 783.99, 987.77, 1318.5],             // 5 Mythic: crimson overdrive fanfare
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98],    // 6 Iconic: luminous pearl harmonic bloom
    ];
    const notes = chords[rk];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = rk >= 5 ? 'sawtooth' : rk >= 3 ? 'triangle' : 'sine';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1600 + rk * 320, now);

      const start = now + 0.02 + i * (rk >= 4 ? 0.052 : 0.038);
      const decay = 0.22 + rk * 0.095;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(rk >= 5 ? 0.072 : 0.082, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + decay);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + decay + 0.03);
    });
  }

  /**
   * Stage 2a (Jewel Case Approach): polycarbonate glide whoosh tailored to the case finish!
   */
  caseApproach(caseRank = 0, holoId = 'none') {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const rk = Math.min(5, Math.max(0, caseRank));
    const dur = 0.18 + rk * 0.045;

    // Air / polycarbonate slide sweep
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const u = i / len;
      data[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520 + rk * 120, now);
    bp.frequency.exponentialRampToValueAtTime(1950 + rk * 340, now + dur);
    bp.Q.setValueAtTime(1.8 + rk * 0.3, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.065 + rk * 0.014, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(bp).connect(nGain).connect(ctx.destination);
    noise.start(now);

    // Finish-specific anticipation shimmer while the open case glides in
    if (holoId === 'glitch') {
      // Rapid cybernetic micro-chirps
      [0.02, 0.09, 0.16, 0.22].forEach((off, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(idx % 2 === 0 ? 1480 : 620, now + off);
        osc.frequency.setValueAtTime(idx % 2 === 0 ? 2240 : 940, now + off + 0.022);
        g.gain.setValueAtTime(0.045, now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.045);
        osc.connect(g).connect(ctx.destination);
        osc.start(now + off);
        osc.stop(now + off + 0.05);
      });
    } else if (rk >= 1) {
      const shimmer = ctx.createOscillator();
      const sGain = ctx.createGain();
      shimmer.type = rk >= 4 ? 'triangle' : 'sine';
      const startF = holoId === 'halloween' ? 220 : 480 + rk * 95;
      const endF = holoId === 'halloween' ? 440 : 980 + rk * 220;
      shimmer.frequency.setValueAtTime(startF, now);
      shimmer.frequency.exponentialRampToValueAtTime(endF, now + dur);
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.linearRampToValueAtTime(0.055 + rk * 0.008, now + dur * 0.45);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.05);
      shimmer.connect(sGain).connect(ctx.destination);
      shimmer.start(now);
      shimmer.stop(now + dur + 0.06);
    }
  }

  /**
   * Stage 2b (Jewel Case Lid Slam-Close): authentic Norelco plastic clack + case-finish payoff!
   *  0 Standard  -> crisp polycarbonate jewel-case snap
   *  1 Foil      -> metallic snap + silver chrome ping
   *  2 Prisma    -> crisp snap + prismatic iridescent triad
   *  3 Event     -> weighty snap + thematic shimmer chord (Halloween / Winter)
   *  4 Gold 24K  -> heavy solid-gold vault slam + radiant golden arpeggio
   *  5 Glitch    -> sub-bass digital lock-in + cybernetic chromatic fanfare
   */
  caseClose(caseRank = 0, holoId = 'none') {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const rk = Math.min(5, Math.max(0, caseRank));

    // 1. Crisp polycarbonate clamshell latch clack
    const clackLen = Math.floor(ctx.sampleRate * 0.055);
    const clackBuf = ctx.createBuffer(1, clackLen, ctx.sampleRate);
    const clackData = clackBuf.getChannelData(0);
    for (let i = 0; i < clackLen; i++) {
      clackData[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.009));
    }
    const clackSrc = ctx.createBufferSource();
    clackSrc.buffer = clackBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2200 + rk * 180, now);
    bp.Q.setValueAtTime(2.0, now);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.26 + rk * 0.025, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    clackSrc.connect(bp).connect(cGain).connect(ctx.destination);
    clackSrc.start(now);

    // 2. Shell resonance thump (heavier for Gold 24K & Glitch!)
    const body = ctx.createOscillator();
    const bGain = ctx.createGain();
    body.type = 'sine';
    body.frequency.setValueAtTime(240 - rk * 14, now);
    body.frequency.exponentialRampToValueAtTime(Math.max(42, 82 - rk * 8), now + 0.1 + rk * 0.022);
    bGain.gain.setValueAtTime(0.2 + rk * 0.028, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12 + rk * 0.028);
    body.connect(bGain).connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.15 + rk * 0.03);

    // 3. Finish-scaled metallic / prismatic / cyber payoff
    if (rk === 0) return;

    const finishChords = {
      1: [880, 1174.66],                                     // Foil: bright silver ping
      2: [587.33, 739.99, 880, 1174.66],                     // Prisma / Neon: crystalline shimmer
      3: holoId === 'halloween'
        ? [329.63, 392, 493.88, 622.25]                      // Halloween: eerie minor-7th chime
        : [659.25, 880, 1046.5, 1318.5],                     // Winter: icy crystal chime
      4: [440, 554.37, 659.25, 880, 1108.73, 1318.5],        // Gold 24K: triumphant vault fanfare
      5: [523.25, 783.99, 1046.5, 1244.51, 1567.98, 2093],   // Glitch 1-of-1: cyber hyper-arpeggio
    };
    const notes = finishChords[rk] || finishChords[1];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = holoId === 'glitch' ? (i % 2 === 0 ? 'sawtooth' : 'square') : rk >= 4 ? 'triangle' : 'sine';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(holoId === 'glitch' ? 3200 : 2400, now);

      const start = now + 0.016 + i * (holoId === 'glitch' ? 0.034 : 0.044);
      const decay = 0.26 + rk * 0.105;
      osc.frequency.setValueAtTime(freq, start);
      if (holoId === 'glitch') {
        osc.frequency.exponentialRampToValueAtTime(freq * 1.04, start + 0.06);
      }
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(holoId === 'glitch' ? 0.07 : rk >= 4 ? 0.088 : 0.078, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + decay);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + decay + 0.025);
    });

    // 4. Vault sub-bass boom + high-octave crystalline tail on Gold 24K & Glitch finishes
    if (rk >= 4) {
      const sub = ctx.createOscillator();
      const subGain = ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(rk >= 5 ? 96 : 86, now);
      sub.frequency.exponentialRampToValueAtTime(32, now + 0.34);
      subGain.gain.setValueAtTime(rk >= 5 ? 0.28 : 0.22, now);
      subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
      sub.connect(subGain).connect(ctx.destination);
      sub.start(now);
      sub.stop(now + 0.4);

      const sparkleFreqs = rk >= 5 ? [2093, 2637.02, 3135.96] : [1760, 2217.46, 2637.02];
      sparkleFreqs.forEach((sf, idx) => {
        const sOsc = ctx.createOscillator();
        const sGain = ctx.createGain();
        sOsc.type = 'sine';
        const st = now + 0.14 + idx * 0.045;
        sOsc.frequency.setValueAtTime(sf, st);
        sGain.gain.setValueAtTime(0.001, st);
        sGain.gain.linearRampToValueAtTime(0.048, st + 0.012);
        sGain.gain.exponentialRampToValueAtTime(0.0008, st + 0.42);
        sOsc.connect(sGain).connect(ctx.destination);
        sOsc.start(st);
        sOsc.stop(st + 0.45);
      });
    }
  }

  _getWalkoutBus() {
    const ctx = this._ensure();
    if (!ctx) return null;
    if (!this._walkoutBus) {
      const bus = ctx.createGain();
      bus.gain.setValueAtTime(1.0, ctx.currentTime);
      bus.connect(ctx.destination);
      this._walkoutBus = bus;
    }
    return { ctx, bus: this._walkoutBus };
  }

  /** Cleanly fades out and disconnects any running Walkout audio (riser, braams, crowd roar) on Skip */
  stopWalkoutAudio() {
    if (!this.ctx || !this._walkoutBus) return;
    const bus = this._walkoutBus;
    this._walkoutBus = null;
    const now = this.ctx.currentTime;
    try {
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(Math.max(0.001, bus.gain.value), now);
      bus.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
      setTimeout(() => {
        try {
          bus.disconnect();
        } catch {
          // ignore
        }
      }, 90);
    } catch {
      // ignore
    }
  }

  /** Beat 0: Sudden analog tape-stop pitch plunge + room blackout sub-thump */
  walkoutBlackout(rarityRank = 4, isGodPack = false) {
    hapticHeavy();
    this.stopWalkoutAudio();
    const out = this._getWalkoutBus();
    if (!out) return;
    const { ctx, bus } = out;
    const now = ctx.currentTime;

    // 1. Crisp relay breaker click
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = 'square';
    clickOsc.frequency.setValueAtTime(920, now);
    clickOsc.frequency.exponentialRampToValueAtTime(110, now + 0.028);
    clickGain.gain.setValueAtTime(0.11, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    clickOsc.connect(clickGain).connect(bus);
    clickOsc.start(now);
    clickOsc.stop(now + 0.038);

    // 2. Analog tape-stop motor power-down plunge
    const tapeOsc = ctx.createOscillator();
    const tapeFilter = ctx.createBiquadFilter();
    const tapeGain = ctx.createGain();
    tapeOsc.type = 'sawtooth';
    tapeOsc.frequency.setValueAtTime(isGodPack ? 520 : 440, now);
    tapeOsc.frequency.exponentialRampToValueAtTime(36, now + 0.36);
    tapeFilter.type = 'lowpass';
    tapeFilter.frequency.setValueAtTime(1600, now);
    tapeFilter.frequency.exponentialRampToValueAtTime(140, now + 0.36);
    tapeGain.gain.setValueAtTime(0.09, now);
    tapeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    tapeOsc.connect(tapeFilter).connect(tapeGain).connect(bus);
    tapeOsc.start(now);
    tapeOsc.stop(now + 0.4);

    // 3. Deep sub-bass blackout heartbeat drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(118 + (rarityRank - 4) * 10, now + 0.02);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.48);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.28, now + 0.03);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    sub.connect(subGain).connect(bus);
    sub.start(now);
    sub.stop(now + 0.55);
  }

  /**
   * FUT-style progressive clue lock impacts:
   *  step 1 -> Tier Flare & 3D Silhouette Braam
   *  step 2 -> Archetype Laser Wipe & Harmonic Fifth
   *  step 3 -> Creator & High-RPM Reel Lock
   */
  walkoutClueHit(step = 1, rarityRank = 4, isGodPack = false) {
    hapticMedium();
    const out = this._getWalkoutBus();
    if (!out) return;
    const { ctx, bus } = out;
    const now = ctx.currentTime;
    const rk = Math.min(6, Math.max(4, rarityRank));

    if (step === 1) {
      // Deep stadium brass/braam swell + crystalline tier ping
      const rootFreq = rk === 6 ? 146.83 : rk === 5 ? 130.81 : 110.0;
      [-0.4, 0.4, 12.0].forEach((detune, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = idx === 2 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(idx === 2 ? rootFreq * 2 : rootFreq, now);
        osc.detune.setValueAtTime(detune * 12, now);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(260, now);
        filter.frequency.exponentialRampToValueAtTime(isGodPack || rk === 6 ? 2400 : 1650, now + 0.18);
        filter.frequency.exponentialRampToValueAtTime(480, now + 0.85);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(idx === 2 ? 0.08 : 0.095, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.9);
        osc.connect(filter).connect(gain).connect(bus);
        osc.start(now);
        osc.stop(now + 0.94);
      });
      return;
    }

    if (step === 2) {
      // Laser wipe across top Archetype band + crisp aperture lock fifth
      const sweepLen = Math.floor(ctx.sampleRate * 0.24);
      const buf = ctx.createBuffer(1, sweepLen, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < sweepLen; i++) {
        const u = i / sweepLen;
        d[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(900, now);
      bp.frequency.exponentialRampToValueAtTime(3400, now + 0.24);
      bp.Q.setValueAtTime(3.2, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.12, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(bp).connect(nGain).connect(bus);
      src.start(now);

      const base = rk === 6 ? 587.33 : rk === 5 ? 523.25 : 440;
      [base, base * 1.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 0.42);
        osc.connect(g).connect(bus);
        osc.start(t);
        osc.stop(t + 0.45);
      });
      return;
    }

    // step 3: Creator lock + high-speed camcorder reel whirr
    const whirr = ctx.createOscillator();
    const wf = ctx.createBiquadFilter();
    const wg = ctx.createGain();
    whirr.type = 'sawtooth';
    whirr.frequency.setValueAtTime(220, now);
    whirr.frequency.exponentialRampToValueAtTime(880 + (rk - 4) * 140, now + 0.28);
    wf.type = 'bandpass';
    wf.frequency.setValueAtTime(1200, now);
    wf.Q.setValueAtTime(2.6, now);
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.065, now + 0.04);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    whirr.connect(wf).connect(wg).connect(bus);
    whirr.start(now);
    whirr.stop(now + 0.35);

    const hi = rk === 6 ? 880 : rk === 5 ? 783.99 : 659.25;
    [hi * 0.75, hi, hi * 1.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.038;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
      osc.connect(g).connect(bus);
      osc.start(t);
      osc.stop(t + 0.42);
    });
  }

  /** Tension riser leading into a crisp 100ms breath-of-silence right before the Walkout Climax! */
  walkoutRiser(durationSec = 1.0, rarityRank = 4) {
    const out = this._getWalkoutBus();
    if (!out || durationSec <= 0.15) return;
    const { ctx, bus } = out;
    const now = ctx.currentTime;
    const activeDur = Math.max(0.12, durationSec - 0.1);
    const rk = Math.min(6, Math.max(4, rarityRank));

    // Rising dual-oscillator analog sweep
    [1, 1.5].forEach((mult, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(130 * mult, now);
      osc.frequency.exponentialRampToValueAtTime((520 + (rk - 4) * 140) * mult, now + activeDur);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(380, now);
      filter.frequency.exponentialRampToValueAtTime(3400, now + activeDur);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.085 + (rk - 4) * 0.015, now + activeDur * 0.92);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + activeDur + 0.03);
      osc.connect(filter).connect(gain).connect(bus);
      osc.start(now);
      osc.stop(now + activeDur + 0.05);
    });
  }

  /**
   * Beat 4 Climax Drop:
   *  - Sub-bass stadium impact + triumphant rarity anthem chord
   *  - Synthesized arena crowd roar for Iconic (Manifeste §6.2: "son de foule") & God Pack!
   */
  walkoutClimax(rarityRank = 4, isGodPack = false) {
    hapticSuccess();
    const out = this._getWalkoutBus();
    if (!out) return;
    const { ctx, bus } = out;
    const now = ctx.currentTime;
    const rk = Math.min(6, Math.max(4, rarityRank));

    // 1. Monumental sub-bass drop
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.45);
    subGain.gain.setValueAtTime(0.32, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    sub.connect(subGain).connect(bus);
    sub.start(now);
    sub.stop(now + 0.66);

    // 2. Triumphant stadium synth fanfare chord
    const chords = {
      4: [220, 440, 554.37, 659.25, 880, 1108.73],                     // Legendary: A Major 24K Gold
      5: [261.63, 523.25, 659.25, 783.99, 987.77, 1318.5, 1567.98],    // Mythic: C Maj7 Prismatic
      6: [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98, 1760],   // Iconic: D Major Celestial Anthem
    };
    const notes = chords[rk] || chords[4];
    const sustain = rk === 6 || isGodPack ? 1.85 : rk === 5 ? 1.35 : 1.05;

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = i < 2 ? 'sawtooth' : i % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.detune.setValueAtTime((i % 2 === 0 ? 1 : -1) * 5, now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(rk === 6 || isGodPack ? 3800 : 2900, now);
      filter.frequency.exponentialRampToValueAtTime(950, now + sustain);

      const start = now + i * 0.028;
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.09 : 0.068, start + 0.024);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + sustain);

      osc.connect(filter).connect(gain).connect(bus);
      osc.start(start);
      osc.stop(start + sustain + 0.04);
    });

    // 3. Synthesized Stadium Crowd Roar (Iconic & God Pack — Manifeste §6.2)
    if (rk >= 6 || isGodPack) {
      const crowdDur = isGodPack && rk >= 6 ? 3.2 : 2.3;
      const len = Math.floor(ctx.sampleRate * crowdDur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let pink = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        pink = 0.92 * pink + 0.08 * white;
        const u = i / len;
        // Swells in like a stadium erupting, holds, then tapers smoothly
        const env = u < 0.14 ? Math.pow(u / 0.14, 0.7) : Math.pow(1 - (u - 0.14) / 0.86, 1.35);
        const murmur = 0.82 + 0.18 * Math.sin(i * 0.0017) * Math.cos(i * 0.0009);
        data[i] = (pink * 2.2 + white * 0.22) * env * murmur;
      }

      // Dual-formant vocal cheer bands (520Hz chest roar + 1380Hz stadium cheer)
      [
        { freq: 520, q: 1.1, vol: 0.16 },
        { freq: 1380, q: 1.6, vol: 0.11 },
      ].forEach(({ freq, q, vol }) => {
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(freq, now);
        bp.frequency.linearRampToValueAtTime(freq * 1.12, now + 0.45);
        bp.Q.setValueAtTime(q, now);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, now);
        src.connect(bp).connect(g).connect(bus);
        src.start(now);
      });
    }
  }

  // ===========================================================================
  // TAPE REPORT AUDIO — RE-RECORD & ERASED (MANIFESTE §19.6)
  // ===========================================================================

  /** RE-RECORD Step 1: Tactile mechanical REC key press */
  recClick() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    const len = Math.floor(ctx.sampleRate * 0.04);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.006));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1650, now);
    bp.Q.setValueAtTime(2.2, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    noise.connect(bp).connect(ng).connect(ctx.destination);
    noise.start(now);

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(130, now + 0.055);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /** RE-RECORD Step 2: Rewind/record-head sweep across cassette shell (one per level gained) */
  reRecordPass(passIndex = 0, targetRank = 1) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.68;
    const pitchLift = 1 + Math.min(5, passIndex) * 0.12 + Math.min(6, targetRank) * 0.05;

    // Motor whirr sweeping upward as recording head passes
    const motor = ctx.createOscillator();
    const mf = ctx.createBiquadFilter();
    const mg = ctx.createGain();
    motor.type = 'sawtooth';
    motor.frequency.setValueAtTime(190 * pitchLift, now);
    motor.frequency.exponentialRampToValueAtTime(640 * pitchLift, now + dur * 0.85);
    motor.frequency.exponentialRampToValueAtTime(310 * pitchLift, now + dur);
    mf.type = 'bandpass';
    mf.frequency.setValueAtTime(750 * pitchLift, now);
    mf.frequency.exponentialRampToValueAtTime(2300 * pitchLift, now + dur * 0.85);
    mf.Q.setValueAtTime(2.6, now);
    mg.gain.setValueAtTime(0.001, now);
    mg.gain.linearRampToValueAtTime(0.075, now + 0.08);
    mg.gain.setValueAtTime(0.07, now + dur * 0.78);
    mg.gain.exponentialRampToValueAtTime(0.001, now + dur);
    motor.connect(mf).connect(mg).connect(ctx.destination);
    motor.start(now);
    motor.stop(now + dur + 0.03);

    // Subtle analog tracking tape hiss along the sweep
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const u = i / len;
      d[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
    }
    const hiss = ctx.createBufferSource();
    hiss.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(1400, now);
    hp.frequency.exponentialRampToValueAtTime(3600, now + dur);
    hp.Q.setValueAtTime(1.5, now);
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.06, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + dur);
    hiss.connect(hp).connect(hg).connect(ctx.destination);
    hiss.start(now);
  }

  /** Heavy rubber/archival stamp impact on the jewel case ('upgraded' | 'erased') */
  stampSlap(kind = 'upgraded') {
    if (kind === 'erased') {
      hapticWarning();
    } else {
      hapticHeavy();
    }
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const isErased = kind === 'erased';

    // 1. Dry ink-pad & acrylic lid impact transient
    const len = Math.floor(ctx.sampleRate * 0.065);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (isErased ? 0.012 : 0.009)));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isErased ? 1150 : 1750, now);
    bp.Q.setValueAtTime(1.4, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(isErased ? 0.3 : 0.25, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(bp).connect(ng).connect(ctx.destination);
    src.start(now);

    // 2. Heavy physical body thump
    const thump = ctx.createOscillator();
    const tg = ctx.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(isErased ? 165 : 210, now);
    thump.frequency.exponentialRampToValueAtTime(isErased ? 42 : 68, now + (isErased ? 0.16 : 0.12));
    tg.gain.setValueAtTime(isErased ? 0.3 : 0.22, now);
    tg.gain.exponentialRampToValueAtTime(0.001, now + (isErased ? 0.18 : 0.13));
    thump.connect(tg).connect(ctx.destination);
    thump.start(now);
    thump.stop(now + 0.2);

    // 3. Crisp confirmation harmonic for UPGRADED (ERASED stays stark & dry)
    if (!isErased) {
      [587.33, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const st = now + 0.015 + i * 0.035;
        osc.frequency.setValueAtTime(freq, st);
        g.gain.setValueAtTime(0.001, st);
        g.gain.linearRampToValueAtTime(0.07, st + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, st + 0.28);
        osc.connect(g).connect(ctx.destination);
        osc.start(st);
        osc.stop(st + 0.3);
      });
    }
  }

  /** ERASED Step 1: Camcorder static snow burst cutting abruptly to blue-screen silence */
  tapeStaticSnow(durationSec = 0.56) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.15, durationSec);
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const u = i / len;
      const crackle = Math.random() < 0.012 ? 1.8 : 1.0;
      const env = u < 0.06 ? u / 0.06 : u > 0.92 ? (1 - u) / 0.08 : 1.0;
      d[i] = (Math.random() * 2 - 1) * crackle * env;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.Q.setValueAtTime(0.75, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.setValueAtTime(0.1, now + dur * 0.88);
    g.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    src.connect(bp).connect(g).connect(ctx.destination);
    src.start(now);

    // Subtle 15.7kHz-inspired CRT drop click right when blue NO SIGNAL hits
    const cutOsc = ctx.createOscillator();
    const cutGain = ctx.createGain();
    cutOsc.type = 'sine';
    cutOsc.frequency.setValueAtTime(1180, now + dur - 0.03);
    cutOsc.frequency.exponentialRampToValueAtTime(180, now + dur + 0.03);
    cutGain.gain.setValueAtTime(0.06, now + dur - 0.03);
    cutGain.gain.exponentialRampToValueAtTime(0.0008, now + dur + 0.04);
    cutOsc.connect(cutGain).connect(ctx.destination);
    cutOsc.start(now + dur - 0.03);
    cutOsc.stop(now + dur + 0.05);
  }

  /** ERASED Step 2a: Reel screech brake to a dead halt */
  tapeScreechStop() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(135, now + 0.28);
    f.type = 'bandpass';
    f.frequency.setValueAtTime(1600, now);
    f.frequency.exponentialRampToValueAtTime(420, now + 0.28);
    f.Q.setValueAtTime(5.2, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(f).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);

    // Mechanical reel brake clunk
    const clunk = ctx.createOscillator();
    const cg = ctx.createGain();
    clunk.type = 'sine';
    clunk.frequency.setValueAtTime(150, now + 0.22);
    clunk.frequency.exponentialRampToValueAtTime(52, now + 0.3);
    cg.gain.setValueAtTime(0.14, now + 0.22);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    clunk.connect(cg).connect(ctx.destination);
    clunk.start(now + 0.22);
    clunk.stop(now + 0.33);
  }

  /** ERASED Step 2b: Back-and-forth rubber eraser rubbing on archival paper */
  eraserRub(strokes = 4) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    for (let s = 0; s < strokes; s++) {
      const start = now + s * 0.19;
      const dur = 0.14;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const u = i / len;
        d[i] = (Math.random() * 2 - 1) * Math.sin(u * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(s % 2 === 0 ? 1150 : 1480, start);
      bp.frequency.linearRampToValueAtTime(s % 2 === 0 ? 1520 : 980, start + dur);
      bp.Q.setValueAtTime(2.4, start);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.085, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + dur);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(start);
    }
  }

  /** ERASED Step 3: Dry mechanical REC -> SAVE write-protect slider click */
  writeProtectClick() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Two-stage micro-switch snap (slide detent + hard latch)
    [
      { off: 0, freq: 2100, vol: 0.14, decay: 0.018 },
      { off: 0.036, freq: 3100, vol: 0.26, decay: 0.032 },
    ].forEach(({ off, freq, vol, decay }) => {
      const len = Math.floor(ctx.sampleRate * decay);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * (decay * 0.22)));
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(freq, now + off);
      bp.Q.setValueAtTime(3.0, now + off);
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + decay);
      src.connect(bp).connect(g).connect(ctx.destination);
      src.start(now + off);
    });
  }

  /** Le Chat Mouillé accoste : une corde se serre, la vague se retire, la cloche du bord sonne deux coups. */
  chatMouille() {
    hapticLight();
    // La corde : elle accroche et glisse, de plus en plus serrée
    let t = 0;
    for (let i = 0; i < 11; i++) {
      const u = i / 10;
      this._note(150 + u * 130, { type: 'sawtooth', apres: t, duree: 0.05, volume: 0.06 + u * 0.05, vers: 118 + u * 110, filtre: 900, attaque: 0.004 });
      this._souffle({ de: 620 + u * 520, vers: 480 + u * 460, q: 5, duree: 0.05, volume: 0.42 + u * 0.3, apres: t });
      t += 0.062 - u * 0.03 + Math.random() * 0.008;
    }
    // La vague monte contre la coque, puis se retire en laissant sa mousse
    this._souffle({ de: 260, vers: 950, q: 0.6, duree: 0.6, volume: 0.32, apres: 0.12, monte: true });
    this._souffle({ de: 950, vers: 240, q: 0.6, duree: 2.4, volume: 0.42, apres: 0.7 });
    this._souffle({ de: 3600, vers: 2300, q: 0.8, duree: 1.8, volume: 0.07, apres: 0.78 });
    // La cloche, en bronze : des partiels qui ne tombent pas juste
    for (const [apres, force] of [[0.52, 1], [0.86, 0.72]]) {
      for (const [rapport, volume, duree] of [[0.5, 0.02, 1.5], [1, 0.055, 1.7], [1.19, 0.02, 1.1], [2.01, 0.033, 1], [2.74, 0.02, 0.6], [4.1, 0.01, 0.3]])
        this._note(932 * rapport, { apres, duree, volume: volume * force, attaque: 0.002, filtre: 7000 });
    }
  }

  /** La Poste : un colis tombe sur le comptoir. */
  posteTombe() {
    this._note(150, { type: 'triangle', duree: 0.11, volume: 0.13, vers: 62 });
    this._souffle({ de: 900, vers: 420, q: 0.8, duree: 0.06, volume: 0.14 });
  }

  /** La Poste : le colis file vers un bac. */
  posteLance() {
    hapticLight();
    this._souffle({ de: 700, vers: 2400, q: 1, duree: 0.2, volume: 0.2, monte: true });
  }

  /** La Poste : le bras se lève, juste avant le tampon. */
  posteArme() {
    hapticLight();
    this._souffle({ de: 420, vers: 2100, q: 1.1, duree: 0.16, volume: 0.3, monte: true });
  }

  /** La Poste : le colis renvoyé décolle. */
  posteEnvol() {
    this._note(230, { type: 'triangle', duree: 0.2, volume: 0.1, vers: 720 });
    this._souffle({ de: 600, vers: 3000, q: 0.9, duree: 0.3, volume: 0.22 });
  }

  /** La Poste : une seconde de moins, dans les cinq dernières. */
  posteTic() {
    hapticLight();
    this._note(880, { type: 'triangle', duree: 0.05, volume: 0.07 });
  }

  /** La Poste : bonne réponse. La note monte avec la série. */
  posteOk(combo = 1) {
    hapticMedium();
    const f = this._degre(Math.min(14, combo - 1), 523.25);
    this._note(f, { duree: 0.2, volume: 0.13 });
    this._note(f * 1.5, { duree: 0.26, volume: 0.1, apres: 0.06 });
  }

  /** La Poste : le tampon s'abat. Du poids en bas, le bois au milieu, l'encre qui claque et se décolle. */
  posteTampon() {
    hapticHeavy();
    this._note(118, { duree: 0.26, volume: 0.5, vers: 36, attaque: 0.002 });
    this._note(310, { type: 'triangle', duree: 0.07, volume: 0.24, vers: 150, attaque: 0.002 });
    this._note(760, { type: 'triangle', duree: 0.035, volume: 0.09, vers: 420, attaque: 0.001 });
    this._souffle({ de: 1700, vers: 380, q: 0.6, duree: 0.09, volume: 0.62 });
    this._souffle({ de: 2600, vers: 5200, q: 2, duree: 0.07, volume: 0.13, apres: 0.13 });
  }

  /** La Poste : erreur de tri. */
  posteErreur() {
    hapticWarning();
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [220, 175].forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(640, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(lp).connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.14);
    });
  }

  /** La Poste : la cloche du comptoir tinte à chaque nouveau palier de rareté. */
  postePalier(niveau = 0) {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = 1046.5 * 2 ** (Math.min(6, niveau) * 0.1);
    [base, base * 2.02].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(i === 0 ? 0.18 : 0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + (i === 0 ? 0.55 : 0.3));
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    });
  }

  /** La Poste : sonnerie de fin de tournée. */
  posteFin() {
    const ctx = this._ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  /** « En cabine ! » : l'orchestre, les coups d'Émile et ceux du joueur (`musiqueCabine.js`). */
  cabine() {
    return creerSonCabine(() => this._ensure());
  }

  /** Vibrations de la cabine, à part du son : une petite pour un coup juste, une double pour un raté. */
  cabineVibre(rate = false) {
    if (rate) hapticWarning();
    else hapticLight();
  }

  /** Il met son casque : l'arceau qui s'écarte, puis les coussinets qui se posent, sourds. */
  cabineCasque() {
    hapticLight();
    this._souffle({ de: 1700, vers: 2500, q: 2.4, duree: 0.1, volume: 0.12, apres: 0.08, monte: true });
    this._souffle({ de: 620, vers: 260, q: 0.8, duree: 0.14, volume: 0.5, apres: 0.56 });
  }

  /** « Sub-Bad-ger ! » : le jingle de la marque d'Émile. Trois notes qui montent, puis la basse qui tombe. */
  subBadger() {
    const t = performance.now();
    // Deux logos dans la même phrase, ou React qui monte deux fois en développement : un seul thème
    if (t - (this._dernierJingle ?? -1e4) < 80) return;
    this._dernierJingle = t;
    for (const [f, apres, duree] of [[329.6, 0, 0.13], [392, 0.15, 0.13], [493.9, 0.3, 0.55]]) {
      this._note(f, { type: 'square', apres, duree, volume: 0.035, filtre: 2100, attaque: 0.006 });
      this._note(f * 2, { type: 'triangle', apres, duree: duree * 0.8, volume: 0.03, attaque: 0.004 });
    }
    // Un téléphone ne rend pas 41 Hz : ses deux octaves du dessus la font deviner
    for (const [f, volume, duree] of [[41.2, 0.3, 1.5], [82.4, 0.2, 1.2], [164.8, 0.09, 0.7]])
      this._note(f * 1.5, { type: f > 100 ? 'triangle' : 'sine', apres: 0.3, duree, volume, vers: f, attaque: 0.012 });
    for (const [f, apres] of [[1318.5, 0.5], [1975.5, 0.6], [2637, 0.7]]) this._note(f, { apres, duree: 0.5, volume: 0.016, attaque: 0.003 });
    // Sa basse se sent plus qu'elle ne s'entend
    if (this.enabled) window.setTimeout(hapticHeavy, 300);
  }

  /** Petit cliquetis mécanique de bobine VHS qui tourne pendant le rembobinage à l'atelier. */
  rembobinerClic(intensite = 0.5) {
    const k = Math.max(0, Math.min(1, intensite));
    hapticLight();
    this._souffle({ de: 1900 + k * 1400, vers: 900 + k * 500, q: 3.4, duree: 0.026, volume: 0.09 + k * 0.06 });
    this._note(260 + k * 220, { type: 'triangle', duree: 0.032, volume: 0.045, attaque: 0.002 });
  }

  /** Fin du rembobinage : la bande se tend et la coque VHS se verrouille d'un clac sec. */
  clacCassette() {
    hapticMedium();
    this._souffle({ de: 2600, vers: 650, q: 1.8, duree: 0.07, volume: 0.24 });
    this._note(180, { type: 'triangle', duree: 0.09, volume: 0.12, vers: 95, attaque: 0.003 });
    this._note(520, { type: 'sine', duree: 0.12, volume: 0.06, apres: 0.05 });
  }
}

export const sound = new SoundEngine();
