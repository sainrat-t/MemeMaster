/**
 * Bruits de pas, calculés en code comme le reste des sons. Très courts : à pleine vitesse, un pas dure 0,19 s.
 * Le moteur (`sound.pas`) en garde quelques versions par sol, pour que deux pas de suite ne sonnent jamais pareil.
 */

/** Hasard à graine, pour des versions stables d'une session à l'autre. */
function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Attaque linéaire puis chute exponentielle ; `t` en secondes depuis le début du bruit. */
const enveloppe = (t, attaque, chute) => (t < 0 ? 0 : t < attaque ? t / attaque : Math.exp(-(t - attaque) / chute));

/** Petite table de mixage : chaque appel ajoute une couche au même pas. */
function table(sr, duree, r) {
  const d = new Float32Array(Math.ceil(sr * duree));
  return {
    d,
    r,
    /** Bruit filtré entre deux fréquences. `grain` : 0 lisse, 1 très irrégulier. */
    souffle({ de, a, apres = 0, attaque = 0.003, chute = 0.03, volume = 1, grain = 0 }) {
      const kh = Math.exp((-2 * Math.PI * de) / sr);
      const kb = 1 - Math.exp((-2 * Math.PI * a) / sr);
      let b1 = 0;
      let b2 = 0;
      let grave = 0;
      let remous = 1;
      let cible = 1;
      for (let i = Math.floor(apres * sr); i < d.length; i++) {
        // Le remous change de force toutes les 4 ms environ : des brins, des grains, plutôt qu'un « chhh »
        if (r() < 250 / sr) cible = 1 - grain * r();
        remous += (cible - remous) * 0.02;
        b1 += (r() * 2 - 1 - b1) * kb;
        b2 += (b1 - b2) * kb;
        grave = grave * kh + b2 * (1 - kh);
        d[i] += (b2 - grave) * enveloppe(i / sr - apres, attaque, chute) * remous * volume;
      }
    },
    /** Corps qui résonne brièvement : talon, planche, dalle. */
    coup({ f, apres = 0, attaque = 0.0015, chute = 0.015, volume = 1, glisse = 0 }) {
      let phase = 0;
      for (let i = Math.floor(apres * sr); i < d.length; i++) {
        const t = i / sr - apres;
        phase += (2 * Math.PI * f * (1 + glisse * Math.exp(-t / 0.008))) / sr;
        d[i] += Math.sin(phase) * enveloppe(t, attaque, chute) * volume;
      }
    },
    /** Planche frappée : un choc de bruit dans une caisse très amortie. Aucune note tenue, donc un « poc » et pas un xylophone. */
    planche({ f, q = 2.5, apres = 0, chute = 0.004, volume = 1 }) {
      const w = (2 * Math.PI * f) / sr;
      const al = Math.sin(w) / (2 * q);
      const a0 = 1 + al;
      let x1 = 0;
      let x2 = 0;
      let y1 = 0;
      let y2 = 0;
      for (let i = Math.floor(apres * sr); i < d.length; i++) {
        const x = (r() * 2 - 1) * enveloppe(i / sr - apres, 0.0005, chute);
        const y = (al * (x - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0;
        x2 = x1;
        x1 = x;
        y2 = y1;
        y1 = y;
        d[i] += y * volume;
      }
    },
  };
}

/** Les planches : `f` leur hauteur, `q` leur sécheresse (bas : sec), `jeu` le retard d'une planche mal clouée qui retombe. */
const PLANCHES = [
  { f: 300, q: 2.4, jeu: 0 },
  { f: 385, q: 2, jeu: 0 },
  { f: 255, q: 2.6, jeu: 0.021 },
  { f: 340, q: 1.8, jeu: 0 },
  { f: 430, q: 2.2, jeu: 0.016 },
  { f: 275, q: 2, jeu: 0 },
  { f: 360, q: 2.6, jeu: 0 },
  { f: 315, q: 1.7, jeu: 0.026 },
];

/** Une recette par sol. `k` décale un peu la hauteur d'une version à l'autre. */
const RECETTES = {
  /** Petits cailloux qui roulent sous la patte. */
  gravier(m, k) {
    m.coup({ f: 170 * k, chute: 0.014, volume: 0.08, glisse: 0.5 });
    m.souffle({ de: 900, a: 3200 * k, chute: 0.022, volume: 0.7, grain: 0.8 });
    const n = 6 + Math.floor(m.r() * 4);
    for (let i = 0; i < n; i++) {
      const f = (1500 + m.r() * 2300) * k;
      // Les premiers cailloux sont les plus forts : on entend la pose, puis la fin du roulement
      const u = m.r();
      m.souffle({ de: f * 0.7, a: f * 1.3, apres: 0.002 + u * 0.075, attaque: 0.0008, chute: 0.003 + m.r() * 0.004, volume: (0.8 + m.r()) * (1.3 - u) });
    }
  },
  /** Un froissement de brins, presque pas de choc. */
  herbe(m, k) {
    m.coup({ f: 140 * k, chute: 0.016, volume: 0.015 });
    m.souffle({ de: 1700, a: 5200 * k, attaque: 0.016, chute: 0.03, volume: 1, grain: 1 });
    m.souffle({ de: 2600, a: 7000 * k, apres: 0.035 + m.r() * 0.02, attaque: 0.012, chute: 0.022, volume: 0.6, grain: 1 });
  },
  /** La patte s'enfonce : sourd, doux, un peu traînant. */
  sable(m, k) {
    m.coup({ f: 120 * k, attaque: 0.004, chute: 0.018, volume: 0.05 });
    m.souffle({ de: 350, a: 1500 * k, attaque: 0.012, chute: 0.034, volume: 1, grain: 0.45 });
    m.souffle({ de: 1400, a: 3400 * k, apres: 0.02, attaque: 0.018, chute: 0.026, volume: 0.35, grain: 0.7 });
  },
  /** Parquet : un petit « poc » mat, une planche par version. */
  bois(m, k, version) {
    const { f, q, jeu } = PLANCHES[version % PLANCHES.length];
    m.planche({ f, q, chute: 0.005 });
    m.planche({ f: f * 2.3, q: 1.5, chute: 0.002, volume: 0.5 });
    if (jeu) m.planche({ f: f * 1.25, q: 1.5, apres: jeu, chute: 0.003, volume: 0.35 });
  },
  /** Ponton, quai, ponts : des planches plus épaisses avec du vide dessous, plus graves que le parquet. */
  ponton(m, k, version) {
    const { f, q, jeu } = PLANCHES[version % PLANCHES.length];
    m.planche({ f: f * 0.72, q: q * 1.1, chute: 0.008 });
    m.planche({ f: f * 1.7, q: 1.5, chute: 0.003, volume: 0.5 });
    if (jeu) m.planche({ f: f * 0.95, q: 1.6, apres: jeu * 1.3, chute: 0.004, volume: 0.45 });
  },
  /** Moquette et tapis : un « pouf » étouffé. */
  moquette(m, k) {
    m.coup({ f: 150 * k, attaque: 0.005, chute: 0.018, volume: 0.45, glisse: 0.2 });
    m.souffle({ de: 160, a: 620 * k, attaque: 0.006, chute: 0.022, volume: 1.4 });
    m.souffle({ de: 900, a: 2200, apres: 0.01, attaque: 0.01, chute: 0.016, volume: 0.12, grain: 0.5 });
  },
  /** Pavés de la place, carrelage, dalles : un tap plus sec et plus clair. */
  pierre(m, k) {
    m.coup({ f: 310 * k, chute: 0.009, volume: 0.4, glisse: 0.4 });
    m.coup({ f: 1150 * k, chute: 0.006, volume: 0.28 });
    m.coup({ f: 1900 * k, chute: 0.004, volume: 0.12 });
    m.souffle({ de: 700, a: 3600, attaque: 0.0006, chute: 0.006, volume: 0.8 });
  },
};

/** Étouffement, en Hz : rien de clair ne dépasse. Plus c'est bas, plus le pas est sourd. */
const SOURDINE = { gravier: 1900, herbe: 2300, sable: 1300, bois: 650, ponton: 520, moquette: 300, pierre: 420 };
/** Montée de chaque pas, en secondes : assez douce pour qu'aucun sol ne claque. */
const MONTEE = 0.007;
/** Le bois garde une pose plus nette, sinon le « poc » devient un « pouf ». */
const MONTEE_BOIS = 0.003;

/** Quatre filtres passe-bas à la suite, puis une attaque arrondie. */
function etouffer(d, sr, f, duree) {
  const k = 1 - Math.exp((-2 * Math.PI * f) / sr);
  for (let n = 0; n < 4; n++) {
    let b = 0;
    for (let i = 0; i < d.length; i++) d[i] = b += (d[i] - b) * k;
  }
  const montee = sr * duree;
  for (let i = 0; i < montee; i++) d[i] *= Math.sin((Math.PI / 2) * (i / montee)) ** 2;
}

const enBois = (surface) => surface === 'bois' || surface === 'ponton';

/** Nombre de versions d'un sol : une par planche sur le bois. */
export const versionsDe = (surface) => (enBois(surface) ? PLANCHES.length : VERSIONS);

const VERSIONS = 5;
const DUREE = 0.16;

/** Sonie approchée : l'oreille (et le haut-parleur d'un téléphone) entend mal les graves. */
function force(d, sr) {
  const k = Math.exp((-2 * Math.PI * 500) / sr);
  let grave = 0;
  let e = 0;
  for (const v of d) {
    grave = grave * k + v * (1 - k);
    e += (v - grave * 0.8) ** 2;
  }
  return Math.sqrt(e / (sr * DUREE));
}

/** Un pas prêt à jouer, tous sols ramenés à la même force. */
export function rendrePas(surface, version, sr) {
  const recette = RECETTES[surface] ?? RECETTES.pierre;
  const m = table(sr, DUREE, hasard(version * 7919 + surface.length * 131 + surface.charCodeAt(0)));
  recette(m, 0.94 + (0.12 * version) / (VERSIONS - 1), version);
  etouffer(m.d, sr, SOURDINE[surface] ?? SOURDINE.pierre, enBois(surface) ? MONTEE_BOIS : MONTEE);
  const crete = m.d.reduce((c, v) => Math.max(c, Math.abs(v)), 0) || 1;
  // Les sols très sourds seraient trop poussés à force égale : leur crête est bornée
  const g = Math.min(0.05 / (force(m.d, sr) || 1), 0.6 / crete);
  const fin = Math.floor(sr * 0.012);
  for (let i = 0; i < m.d.length; i++) m.d[i] *= g * Math.min(1, (m.d.length - i) / fin);
  return m.d;
}
