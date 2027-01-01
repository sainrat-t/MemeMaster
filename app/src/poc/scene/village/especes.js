/**
 * Table unique des 10 espèces de villageois jouables + fiche de Boby (rapport 7/9e).
 *
 * Toutes les mesures sont exprimées en H (1 unité Three.js = 1 H = hauteur standard
 * du joueur du sol au sommet du crâne).
 * - Souris : buste et jambes raccourcis pour que le sommet des grandes oreilles arrive à 1,00 H.
 * - Boby   : rapport 7/9e (même taille de tête 0,45 H, buste et jambes plus petits -> crâne à 7/9 H).
 */

export const GABARIT = Object.freeze({
  hauteur: 1.0,
  bassinY: 0.25,
  teteBaseY: 0.55,
  teteCentreY: 0.775,
  teteRayon: 0.24,
  teteEchelle: [1.0, 0.9375, 0.92],
  torseBaseY: 0.25,
  torseHauteur: 0.31,
  torseProfondeur: 0.85,
  epauleX: 0.13,
  epauleY: 0.50,
  brasLongueur: 0.18,
  brasRayon: 0.035,
  brasAngleDeg: 20,
  mainRayon: 0.04,
  hancheX: 0.06,
  jambeHauteur: 0.22,
  jambeRayonBas: 0.05,
  jambeRayonHaut: 0.045,
  piedCentreY: 0.025,
  piedCentreZ: 0.015,
  piedRayons: [0.045, 0.025, 0.055],
  queuePos: [0, 0.28, -0.12],
  museauPos: [0, 0.70, 0.21],
  museauRayonsDefaut: [0.09, 0.06, 0.05],
  truffeRayon: 0.025,
  coqueTenueDelta: 0.012,
});

export const ESPECES_JOUEUR = {
  lapin: {
    id: 'lapin',
    nom: 'Lapin',
    formeTete: [0.99, 0.98, 1],
    jouable: true,
    fourrures: [
      { id: 'creme', nom: 'Crème', principal: '#F4EBDD', clair: '#FFFFFF', truffe: '#8A5B4B' },
      { id: 'blanc', nom: 'Blanc', principal: '#FFFFFF', clair: '#F4EBDD', truffe: '#A66B63' },
      { id: 'gris', nom: 'Gris', principal: '#B9BFC9', clair: '#E8ECF1', truffe: '#5A555B' },
      { id: 'brun', nom: 'Brun', principal: '#A0785A', clair: '#E3C9A2', truffe: '#4E3426' },
    ],
    oreilles: {
      type: 'lapin',
      rayon: 0.05,
      longueur: 0.30,
      x: 0.072,
      y: 0.96,
      z: -0.01,
      inclinaisonZDeg: 8,
      inclinaisonXDeg: -4,
      interieurCouleur: '#F4A6A0',
    },
    museau: {
      rayons: [0.088, 0.056, 0.044],
      pos: [0, 0.692, 0.195],
      truffeOffset: [0, 0.022, 0.039],
    },
    queue: {
      type: 'pompon',
      rayon: 0.054,
      pos: [0, 0.29, -0.135],
    },
    visage: {
      type: 'standard',
      moustaches: false,
    },
    chapeau: {
      offset: [0, 0.422, 0.008],
      echelle: 0.96,
      inclinaisonXDeg: -4,
    },
  },

  chat: {
    id: 'chat',
    nom: 'Chat',
    formeTete: [1.05, 0.95, 1],
    jouable: true,
    fourrures: [
      { id: 'creme', nom: 'Crème', principal: '#F2DDB8', clair: '#FFF8EC', truffe: '#D8827A', rayures: '#C69E68' },
      { id: 'roux', nom: 'Roux', principal: '#E3A35B', clair: '#F8E3C4', truffe: '#B86250', rayures: '#B66F2C' },
      { id: 'gris', nom: 'Gris', principal: '#9AA3AE', clair: '#E3E7EC', truffe: '#5D5A62', rayures: '#6E7784' },
      { id: 'noir', nom: 'Noir', principal: '#3A3436', clair: '#8A8285', truffe: '#251F21', rayures: '#221E20' },
    ],
    oreilles: {
      // Base bien ancrée dans la courbure du crâne (zéro décollement sous tous les angles)
      type: 'chat',
      rayon: 0.082,
      hauteur: 0.165,
      x: 0.126,
      y: 0.902,
      z: -0.004,
      inclinaisonZDeg: 14,
      inclinaisonXDeg: 2,
      interieurCouleur: '#F4A6A0',
    },
    museau: {
      rayons: [0.078, 0.050, 0.040],
      pos: [0, 0.690, 0.196],
      truffeOffset: [0, 0.020, 0.036],
    },
    queue: {
      type: 'chat',
      rayon: 0.025,
      longueur: 0.28,
      pos: [0, 0.28, -0.125],
    },
    visage: {
      type: 'chat',
      moustaches: true,
    },
    chapeau: {
      offset: [0, 0.424, 0.012],
      echelle: 0.88,
      inclinaisonXDeg: -2,
    },
  },

  chien: {
    id: 'chien',
    nom: 'Chien',
    formeTete: [1, 0.99, 1.02],
    jouable: true,
    fourrures: [
      { id: 'sable', nom: 'Sable', principal: '#D9A066', clair: '#F1E2BF', oreilles: '#8F5B36', truffe: '#3E261A' },
      { id: 'brun', nom: 'Brun', principal: '#7D5336', clair: '#D9A066', oreilles: '#4C2E1B', truffe: '#2C1B12' },
      { id: 'blanc', nom: 'Blanc', principal: '#FFFFFF', clair: '#F1E2BF', oreilles: '#C49260', truffe: '#3E261A' },
    ],
    oreilles: {
      // Grandes oreilles tombantes (-Y) : inclinaisonZDeg négative pour écarter le bas vers l'extérieur !
      type: 'chien',
      rayons: [0.082, 0.2, 0.036],
      x: 0.196,
      y: 0.912,
      z: 0.012,
      inclinaisonZDeg: -17,
      inclinaisonXDeg: 4,
    },
    museau: {
      rayons: [0.096, 0.064, 0.070],
      pos: [0, 0.688, 0.218],
      truffeOffset: [0, 0.026, 0.064],
    },
    queue: {
      type: 'chien',
      rayon: 0.030,
      longueur: 0.14,
      pos: [0, 0.29, -0.13],
    },
    visage: {
      type: 'chien',
      moustaches: false,
    },
    chapeau: {
      offset: [0, 0.426, 0.012],
      echelle: 1.0,
      inclinaisonXDeg: -2,
    },
  },

  ours: {
    id: 'ours',
    nom: 'Ours',
    formeTete: [1.05, 0.99, 1.03],
    jouable: true,
    fourrures: [
      { id: 'brun', nom: 'Brun', principal: '#B07A4C', clair: '#E3C9A2', truffe: '#3B2316' },
      { id: 'chocolat', nom: 'Chocolat', principal: '#5E4330', clair: '#B08A68', truffe: '#261710' },
      { id: 'polaire', nom: 'Polaire', principal: '#F5F0E6', clair: '#FFFFFF', truffe: '#3B2E2A' },
    ],
    oreilles: {
      type: 'ours',
      rayon: 0.068,
      x: 0.172,
      y: 0.955,
      z: -0.005,
      inclinaisonZDeg: 22,
    },
    museau: {
      rayons: [0.112, 0.072, 0.062],
      pos: [0, 0.692, 0.205],
      truffeOffset: [0, 0.028, 0.056],
    },
    queue: {
      type: 'pompon',
      rayon: 0.042,
      useMainFur: true,
      pos: [0, 0.285, -0.135],
    },
    visage: {
      type: 'ours',
      moustaches: false,
    },
    chapeau: {
      offset: [0, 0.424, 0.012],
      echelle: 0.95,
      inclinaisonXDeg: -3,
    },
  },

  renard: {
    id: 'renard',
    nom: 'Renard',
    formeTete: [1.03, 0.95, 1],
    jouable: true,
    fourrures: [
      { id: 'roux', nom: 'Roux', principal: '#E68034', clair: '#FFF5E2', membres: '#462B1D', pointes: '#3B2318', truffe: '#2A1912' },
      { id: 'polaire', nom: 'Polaire', principal: '#F2EFE9', clair: '#FFFFFF', membres: '#A7B0BC', pointes: '#8C95A2', truffe: '#3A3438' },
      { id: 'argente', nom: 'Argenté', principal: '#6C7380', clair: '#EDF0F5', membres: '#2E3138', pointes: '#23252B', truffe: '#1F1D22' },
    ],
    oreilles: {
      type: 'renard',
      rayon: 0.084,
      hauteur: 0.205,
      x: 0.132,
      y: 0.900,
      z: -0.004,
      inclinaisonZDeg: 13,
      inclinaisonXDeg: 2,
    },
    museau: {
      type: 'pointu',
      rayons: [0.088, 0.056, 0.086],
      pos: [0, 0.692, 0.214],
      truffeOffset: [0, 0.016, 0.082],
    },
    queue: {
      type: 'renard',
      rayon: 0.068,
      longueur: 0.34,
      pos: [0.02, 0.28, -0.12],
    },
    visage: {
      type: 'renard',
      touffesJoues: 'renard',
      moustaches: false,
    },
    chapeau: {
      offset: [0, 0.424, 0.012],
      echelle: 0.86,
      inclinaisonXDeg: -2,
    },
  },

  mouton: {
    id: 'mouton',
    nom: 'Mouton',
    formeTete: [0.98, 1, 1],
    jouable: true,
    fourrures: [
      { id: 'blanc', nom: 'Blanc', principal: '#FFFBEF', clair: '#F4D2C4', visage: '#F4D2C4', cornes: '#D8C29A', truffe: '#B06A5E', sabots: '#7A5A43' },
      { id: 'beige', nom: 'Beige', principal: '#E9D9C0', clair: '#F4D2C4', visage: '#F4D2C4', cornes: '#C8AF82', truffe: '#9A5B50', sabots: '#6E503B' },
      { id: 'noir', nom: 'Noir', principal: '#3B342F', clair: '#DFC0B2', visage: '#DFC0B2', cornes: '#C8B088', truffe: '#5A3A34', sabots: '#4B382E' },
    ],
    oreilles: {
      type: 'mouton',
      x: 0.215,
      y: 0.805,
      z: 0.005,
      inclinaisonZDeg: 22,
      cornesPos: [0.29, 0.812, 0.02],
    },
    museau: {
      rayons: [0.068, 0.046, 0.036],
      pos: [0, 0.688, 0.194],
      truffeOffset: [0, 0.016, 0.032],
    },
    queue: {
      type: 'laine',
      pos: [0, 0.285, -0.135],
    },
    visage: {
      type: 'mouton',
      moustaches: false,
    },
    chapeau: {
      offset: [0, 0.446, 0.012],
      echelle: 1.14,
      inclinaisonXDeg: -4,
    },
  },

  souris: {
    id: 'souris',
    nom: 'Souris',
    formeTete: [0.97, 0.97, 1],
    jouable: true,
    // Buste et jambes raccourcis : teteBaseY = 0,55 * 0,776 = 0,427 ; centre oreille local 0,447 ; rayon 0,126 -> sommet oreilles = 1,000 H exact !
    corpsEchelle: { y: 0.776, xz: 0.88 },
    fourrures: [
      { id: 'gris', nom: 'Gris', principal: '#A9AFB8', clair: '#E6E9ED', truffe: '#4A464C', queueCouleur: '#E5A8AC' },
      { id: 'blanc', nom: 'Blanc', principal: '#F0E6D8', clair: '#FFFFFF', truffe: '#8A5C5C', queueCouleur: '#EEB5B9' },
      { id: 'brun', nom: 'Brun', principal: '#8A6A55', clair: '#D9C2AE', truffe: '#3D271E', queueCouleur: '#D89E9A' },
    ],
    oreilles: {
      type: 'souris',
      rayon: 0.126,
      epaisseur: 0.026,
      x: 0.198,
      y: 0.997, // local tête = 0.447 ; + 0.427 + 0.126 = 1.000 H au sommet des oreilles !
      z: -0.012,
      inclinaisonZDeg: 16,
      interieurCouleur: '#F4A6A0',
    },
    museau: {
      type: 'pointu',
      rayons: [0.072, 0.050, 0.072],
      pos: [0, 0.692, 0.212],
      truffeOffset: [0, 0.014, 0.068],
    },
    queue: {
      type: 'souris',
      rayon: 0.013,
      longueur: 0.35,
      pos: [0, 0.28, -0.125],
    },
    visage: {
      type: 'standard',
      moustaches: false,
    },
    chapeau: {
      offset: [0, 0.425, 0.016],
      echelle: 0.84,
      inclinaisonXDeg: -2,
    },
  },

  crocodile: {
    id: 'crocodile',
    nom: 'Crocodile',
    formeTete: [1.02, 0.95, 1],
    jouable: true,
    fourrures: [
      { id: 'vert', nom: 'Vert', principal: '#5FA845', clair: '#DCEB9E', crete: '#3B7D34', truffe: '#2D5E26' },
      { id: 'sapin', nom: 'Sapin', principal: '#3B854F', clair: '#B9D98A', crete: '#245B35', truffe: '#1D4729' },
      { id: 'bleu_vert', nom: 'Bleu-vert', principal: '#4E9C8E', clair: '#C9E6D6', crete: '#2F6F65', truffe: '#20524A' },
    ],
    oreilles: {
      type: 'aucune',
    },
    museau: {
      type: 'crocodile',
      rayons: [0.138, 0.068, 0.135],
      pos: [0, 0.702, 0.215],
    },
    queue: {
      type: 'crocodile',
      rayon: 0.072,
      longueur: 0.32,
      pos: [0, 0.275, -0.11],
    },
    visage: {
      type: 'crocodile',
      bossesYeux: true,
      moustaches: false,
    },
    // Ses yeux sont sur deux bosses, en haut du crâne
    lunettes: { y: 0.41, z: 0.138, ecart: 1.05, branches: false },
    chapeau: {
      offset: [0, 0.426, -0.056],
      echelle: 0.88,
      inclinaisonXDeg: -12,
    },
  },

  oiseau: {
    id: 'oiseau',
    nom: 'Oiseau',
    formeTete: [1.03, 1, 1.03],
    jouable: true,
    membresType: 'oiseau',
    // Même gabarit compact que la Souris (buste et jambes raccourcis, crâne à ~0,88 H)
    corpsEchelle: { y: 0.776, xz: 0.88 },
    fourrures: [
      { id: 'creme', nom: 'Crème', principal: '#FBF6EA', clair: '#FFFFFF', ailes: '#EAE2D0', bec: '#E8963C', pattes: '#E68D35' },
      { id: 'bleu', nom: 'Bleu', principal: '#7BAFD4', clair: '#EFF6FB', ailes: '#5C8EB3', bec: '#E89B3E', pattes: '#E08C34' },
      { id: 'jaune', nom: 'Canari', principal: '#F4CF5B', clair: '#FFF8DC', ailes: '#DEB33F', bec: '#E0802E', pattes: '#DA7B2B' },
      { id: 'rouge_gorge', nom: 'Rouge-gorge', principal: '#C95E46', clair: '#FAF2E4', ailes: '#9E4633', bec: '#DE8B34', pattes: '#D27D2A' },
    ],
    oreilles: {
      type: 'aucune',
    },
    museau: {
      type: 'bec_oiseau',
      pos: [0, 0.706, 0.215],
    },
    queue: {
      type: 'plumes',
      pos: [0, 0.29, -0.125],
    },
    visage: {
      type: 'oiseau',
      houppe: 'oiseau',
      moustaches: false,
    },
    chapeau: {
      offset: [0, 0.426, 0.008],
      echelle: 0.98,
      inclinaisonXDeg: -4,
    },
  },

  heron: {
    id: 'heron',
    nom: 'Héron',
    jouable: true,
    membresType: 'heron',
    // Long cou gracieux (0,16 H) + tête légèrement plus fine (0,76×) -> sommet du crâne ~1,04 H (élancé façon planche 1 #5)
    couHauteur: 0.155,
    teteEchelleGlobale: 0.78,
    lunettes: { branches: false },
    fourrures: [
      { id: 'blanc', nom: 'Blanc', principal: '#F4F6F8', clair: '#FFFFFF', ailes: '#8B98A8', bec: '#E3853B', pattes: '#DF8238' },
      { id: 'cendre', nom: 'Cendré', principal: '#BCC8D4', clair: '#F2F6FA', ailes: '#6D7D90', bec: '#DF8638', pattes: '#D67C32' },
      { id: 'creme', nom: 'Sable', principal: '#F4EBD8', clair: '#FFFBF2', ailes: '#B39F7D', bec: '#D97E34', pattes: '#CF762E' },
    ],
    oreilles: {
      type: 'aucune',
    },
    museau: {
      type: 'bec_heron',
      pos: [0, 0.715, 0.205],
    },
    queue: {
      type: 'plumes',
      pos: [0, 0.29, -0.125],
    },
    visage: {
      type: 'heron',
      houppe: 'heron',
      moustaches: false,
    },
    chapeau: {
      offset: [0, 0.422, 0.006],
      echelle: 0.96,
      inclinaisonXDeg: -4,
    },
  },
};

export const BOBY_SPEC = {
  id: 'boby',
  nom: 'Boby',
  jouable: false,
  especeLabel: 'Panda roux',
  formeTete: [1.03, 0.93, 0.99],
  tenueFixe: 'groom',
  corpsEchelle: { y: 0.652, xz: 0.9 },
  fourrures: [
    {
      id: 'boby',
      nom: 'Panda roux',
      principal: '#D4622F',
      clair: '#FFF4DC',
      membres: '#4B2C22',
      queueSombre: '#7C3A24',
      truffe: '#2E1C16',
    },
  ],
  oreilles: {
    type: 'panda_roux',
    rayon: 0.108,
    hauteur: 0.18,
    x: 0.178,
    y: 0.892,
    z: -0.01,
    inclinaisonZDeg: 30,
  },
  museau: {
    rayons: [0.108, 0.080, 0.056],
    pos: [0, 0.672, 0.196],
    truffeOffset: [0, 0.044, 0.046],
    truffeEchelle: 1.3,
  },
  queue: {
    type: 'annelee',
    rayon: 0.098,
    longueur: 0.28,
    segments: 5,
    pos: [0.03, 0.28, -0.11],
  },
  visage: {
    type: 'panda_roux',
    moustaches: false,
  },
  chapeau: {
    offset: [0, 0.424, 0.006],
    echelle: 1.06,
    inclinaisonXDeg: 2,
  },
};

/** Les gens de métier du village (22/12) : pièces et tenues dans pnj.js. Espèces réservées, comme Boby. */
export const PNJ_SPECS = {
  // Le facteur : cou en S, bec coudé, longues pattes
  flamant: {
    id: 'flamant',
    nom: 'Flamant rose',
    jouable: false,
    tenueFixe: 'facteur',
    membresType: 'heron',
    corpsEchelle: { y: 1.08, xz: 0.9 },
    couHauteur: 0.2,
    couCourbe: 0.035,
    couEvase: 0.55,
    teteEchelleGlobale: 0.74,
    fourrures: [
      { id: 'rose', nom: 'Rose', principal: '#F59AAE', clair: '#FFDCE0', ailes: '#E8708C', pattes: '#E77D8C', bec: '#F2A29B', becClair: '#FFE9DC', becPointe: '#33282F' },
    ],
    oreilles: { type: 'aucune' },
    museau: { type: 'bec_flamant' },
    queue: { type: 'plumes', pos: [0, 0.29, -0.125] },
    visage: { type: 'heron', moustaches: false },
    chapeau: { offset: [0, 0.408, 0.004], echelle: 1.2, inclinaisonXDeg: -4 },
  },
  // Le gérant du vidéoclub : petit et rond, piquants en bataille
  herisson: {
    id: 'herisson',
    nom: 'Hérisson',
    formeTete: [1.04, 0.95, 1],
    jouable: false,
    tenueFixe: 'gerant',
    corpsEchelle: { y: 0.79, xz: 0.98 },
    fourrures: [
      { id: 'brun', nom: 'Brun', principal: '#8A5F47', clair: '#FFF6E6', visageClair: '#F6DDBB', membres: '#EBC9A0', piquantBase: '#5B3B2D', piquantBout: '#F3DDB8', truffe: '#2E1F1C' },
    ],
    oreilles: { type: 'ours', rayon: 0.062, x: 0.19, y: 0.856, z: 0.136, inclinaisonZDeg: 32 },
    museau: { type: 'pointu', rayons: [0.082, 0.056, 0.088], pos: [0, 0.688, 0.212], truffeOffset: [0, 0.022, 0.082], truffeEchelle: 1.3 },
    queue: { type: 'pompon', rayon: 0.034, useMainFur: true, pos: [0, 0.285, -0.135] },
    visage: { type: 'herisson', moustaches: false },
    chapeau: { offset: [0, 0.424, 0.01], echelle: 1, inclinaisonXDeg: 0 },
  },
  // Le capitaine, Lazare : trapu, large mâchoire, rosettes et sourcils froncés (lazare.js)
  jaguar: {
    id: 'jaguar',
    nom: 'Jaguar',
    formeTete: [1.1, 0.96, 1.03],
    jouable: false,
    tenueFixe: 'capitaine',
    corpsEchelle: { y: 1.02, xz: 1.13 },
    fourrures: [
      { id: 'dore', nom: 'Doré', principal: '#E9A94C', clair: '#FFF2DA', rayures: '#4B2D20', coeur: '#C98336', oreille: '#F3C3A6', truffe: '#84483F' },
    ],
    oreilles: { type: 'jaguar', rayon: 0.066, x: 0.196, y: 0.89, z: -0.012, inclinaisonZDeg: 30 },
    museau: { rayons: [0.112, 0.07, 0.066], pos: [0, 0.682, 0.2], truffeOffset: [0, 0.034, 0.055], truffeEchelle: 1.42 },
    queue: { type: 'jaguar', rayon: 0.033, pos: [0, 0.27, -0.125] },
    visage: { type: 'jaguar', moustaches: true },
    chapeau: { offset: [0, 0.412, 0.008], echelle: 1.08, inclinaisonXDeg: -3, inclinaisonZDeg: -5 },
  },
  // Le pêcheur, Joseph : lové au sol, sans bras ni jambes, lunettes rondes et langue fourchue (joseph.js)
  serpent: {
    id: 'serpent',
    nom: 'Serpent',
    formeTete: [1.05, 0.86, 1.04],
    jouable: false,
    tenueFixe: 'pecheur',
    corpsEchelle: { y: 1, xz: 0.88 },
    couHauteur: 0.05,
    couRayon: 0.07,
    couEvase: 0.05,
    fourrures: [
      { id: 'lagon', nom: 'Lagon', principal: '#7CC4A4', clair: '#FFF3D3', motif: '#2F8078', coeur: '#F2CF74', narine: '#2C5B55', langue: '#E2566A' },
    ],
    oreilles: { type: 'aucune' },
    museau: { rayons: [0.135, 0.076, 0.082], pos: [0, 0.668, 0.206] },
    visage: { type: 'serpent', moustaches: false },
    chapeau: { offset: [0, 0.418, -0.006], echelle: 1, inclinaisonXDeg: -7, inclinaisonZDeg: 4 },
  },
  // Le projectionniste, Émile : blaireau trapu et bricoleur, masque noir et blanc, salopette olive, casque sur les oreilles et gants blancs (emile.js)
  blaireau: {
    id: 'blaireau',
    nom: 'Blaireau',
    formeTete: [1.06, 0.94, 1.03],
    jouable: false,
    tenueFixe: 'cabine_emile',
    corpsEchelle: { y: 0.92, xz: 1.08 },
    fourrures: [
      { id: 'emile', nom: 'Poivre et sel', principal: '#6E727D', clair: '#FAF5E8', bande: '#323540', membres: '#323540', oreille: '#D8A89A', truffe: '#252328' },
    ],
    oreilles: { type: 'blaireau', rayon: 0.062, x: 0.194, y: 0.886, z: -0.025, inclinaisonZDeg: 28 },
    museau: { rayons: [0.098, 0.066, 0.084], pos: [0, 0.678, 0.204], truffeOffset: [0, 0.032, 0.072], truffeEchelle: 1.38 },
    queue: { type: 'blaireau', pos: [0, 0.272, -0.125] },
    visage: { type: 'blaireau', moustaches: true },
    // Son casque est construit dans le repère de la tête
    chapeau: { offset: [0, 0, 0] },
  },
  // Le méchant : un canard colvert, faussaire de timbres (faussaire.js). Pas encore au village.
  canard: {
    id: 'canard',
    nom: 'Canard',
    formeTete: [1, 0.97, 1],
    jouable: false,
    tenueFixe: 'faussaire',
    membresType: 'oiseau',
    corpsEchelle: { y: 0.9, xz: 0.98 },
    couHauteur: 0.045,
    couRayon: 0.07,
    couEvase: 0.1,
    teteEchelleGlobale: 0.9,
    fourrures: [
      { id: 'colvert', nom: 'Colvert', principal: '#2F7A63', reflet: '#3F9A79', sombre: '#215B4C', clair: '#FFFDF4', ailes: '#215B4C', bec: '#F4B335', becSombre: '#D08A26', pattes: '#EE8A3C' },
    ],
    oreilles: { type: 'aucune' },
    museau: { type: 'bec_canard' },
    queue: { type: 'canard', pos: [0, 0.3, -0.172] },
    visage: { type: 'canard', moustaches: false },
    chapeau: { offset: [0, 0.372, -0.004], echelle: 1.1, inclinaisonXDeg: -2 },
  },
};

export const TOUTES_ESPECES = {
  ...ESPECES_JOUEUR,
  boby: BOBY_SPEC,
  ...PNJ_SPECS,
};

/**
 * Toutes les 10 espèces animales jouables (aucune restriction entre joueurs).
 * Le panda roux et la tenue de groom sont strictement réservés à Boby.
 */
export const ESPECES_LANCEMENT_IDS = Object.freeze([
  'lapin',
  'chat',
  'chien',
  'ours',
  'renard',
  'mouton',
  'souris',
  'crocodile',
  'oiseau',
  'heron',
]);

export function isEspeceLancement(especeId) {
  return ESPECES_LANCEMENT_IDS.includes(especeId);
}

export function getEspecesLancementList() {
  return ESPECES_LANCEMENT_IDS.map((id) => ESPECES_JOUEUR[id]).filter(Boolean);
}

export function getEspecesJoueurList() {
  return Object.values(ESPECES_JOUEUR);
}

export function getToutesEspecesList() {
  return [...Object.values(ESPECES_JOUEUR), BOBY_SPEC, ...Object.values(PNJ_SPECS)];
}

export function getEspeceSpec(especeId) {
  return TOUTES_ESPECES[especeId] || ESPECES_JOUEUR.lapin;
}
