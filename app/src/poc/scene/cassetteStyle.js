/**
 * Presets de style 3D pour la Cassette & la Case dans /lab.
 *
 * Par défaut (`'retro'`), rien ne change pour l'application joueur (rendu Norelco PBR/Toon actuel).
 * Les 3 propositions « style jouet » déclinent l'univers « Vinyle doux + contours bruns »
 * validé sur Boby et les villageois 3D, tout en conservant 100 % des éléments de la cassette :
 * affiche de cinéma, fiche verso (J-card), tranche, étiquette, bobines, stickers et niveaux de rareté.
 */

export const CASSETTE_STYLES = {
  retro: {
    id: 'retro',
    label: 'Actuel · Rétro',
    shortLabel: 'Actuel',
    tagline: 'Boîtier cristal Norelco anguleux (DA d’origine)',
    isToy: false,
    defaultAmbience: 'dark',
    caseW: 2.28,
    caseH: 3.46,
    caseD: 0.46,
    tapeW: 2.02,
    tapeH: 3.04,
    tapeD: 0.24,
    caseRadius: 0.0,
    tapeRadius: 0.0,
    frameThickness: 0.048,
    bevel: 0.0,
    hingeRadius: 0.055,
    earRadius: 0.0,
    windowRadius: 0.0,
    outlineThickness: 0.0,
    outlineColor: '#543728',
    shellRoughness: 0.24,
    shellClearcoat: 0.72,
    solidCaseFrame: false,
    cozyLatch: false,
    chunkyReels: false,
  },
  toy_vinyl_crisp: {
    id: 'toy_vinyl_crisp',
    label: 'Prop. A2 · Vinyle Anguleux',
    shortLabel: 'A2 · Vinyle Anguleux',
    tagline: 'Prop. A plus tendue : arêtes chanfreinées nettes, boîtier plus fin + vinyle mat & contour brun cacao',
    isToy: true,
    defaultAmbience: 'village',
    caseW: 2.31,
    caseH: 3.48,
    caseD: 0.49,
    tapeW: 2.03,
    tapeH: 3.05,
    tapeD: 0.26,
    caseRadius: 0.042,
    tapeRadius: 0.036,
    frameThickness: 0.062,
    bevel: 0.011,
    hingeRadius: 0.062,
    earRadius: 0.014,
    windowRadius: 0.032,
    outlineThickness: 0.019,
    outlineColor: '#543728',
    shellRoughness: 0.80,
    shellClearcoat: 0.06,
    solidCaseFrame: false,
    cozyLatch: false,
    chunkyReels: true,
  },
  toy_vinyl: {
    id: 'toy_vinyl',
    label: 'Prop. A · Vinyle Jouet',
    shortLabel: 'A · Vinyle Jouet',
    tagline: 'Coque vinyle mat doux + coins arrondis + fin contour brun cacao (cohérent Boby)',
    isToy: true,
    defaultAmbience: 'village',
    caseW: 2.34,
    caseH: 3.50,
    caseD: 0.52,
    tapeW: 2.04,
    tapeH: 3.06,
    tapeD: 0.28,
    caseRadius: 0.11,
    tapeRadius: 0.10,
    frameThickness: 0.078,
    bevel: 0.024,
    hingeRadius: 0.085,
    earRadius: 0.035,
    windowRadius: 0.09,
    outlineThickness: 0.022,
    outlineColor: '#543728',
    shellRoughness: 0.80,
    shellClearcoat: 0.06,
    solidCaseFrame: false,
    cozyLatch: false,
    chunkyReels: true,
  },
  toy_coffret: {
    id: 'toy_coffret',
    label: 'Prop. B · Écrin Cosy',
    shortLabel: 'B · Écrin Cosy',
    tagline: 'Coffret vidéoclub de village à cadre épais (crème/bois → raretés) + fenêtre cristal + fermoir',
    isToy: true,
    defaultAmbience: 'village',
    caseW: 2.54,
    caseH: 3.68,
    caseD: 0.56,
    tapeW: 2.04,
    tapeH: 3.06,
    tapeD: 0.28,
    caseRadius: 0.14,
    tapeRadius: 0.10,
    frameThickness: 0.125,
    bevel: 0.024,
    hingeRadius: 0.085,
    earRadius: 0.035,
    windowRadius: 0.09,
    outlineThickness: 0.021,
    outlineColor: '#543728',
    shellRoughness: 0.82,
    shellClearcoat: 0.04,
    solidCaseFrame: true,
    cozyLatch: true,
    chunkyReels: true,
  },
  toy_chubby: {
    id: 'toy_chubby',
    label: 'Prop. C · Pop Résine',
    shortLabel: 'C · Pop Résine',
    tagline: 'Silhouette potelée ultra-arrondie, coque résine satinée bonbon & boîtier cristal épais',
    isToy: true,
    defaultAmbience: 'village',
    caseW: 2.42,
    caseH: 3.56,
    caseD: 0.62,
    tapeW: 2.08,
    tapeH: 3.10,
    tapeD: 0.34,
    caseRadius: 0.17,
    tapeRadius: 0.15,
    frameThickness: 0.105,
    bevel: 0.036,
    hingeRadius: 0.09,
    earRadius: 0.038,
    windowRadius: 0.10,
    outlineThickness: 0.028,
    outlineColor: '#543728',
    shellRoughness: 0.38,
    shellClearcoat: 0.62,
    solidCaseFrame: false,
    cozyLatch: true,
    chunkyReels: true,
  },
};

export const CASSETTE_STYLE_LIST = Object.values(CASSETTE_STYLES);

let currentCassetteStyle = 'retro';
let toyOutlinesEnabled = true;

export function getCassetteStyle() {
  return currentCassetteStyle;
}

export function getCassetteStyleConfig(styleId = currentCassetteStyle) {
  return CASSETTE_STYLES[styleId] || CASSETTE_STYLES.retro;
}

export function setCassetteStyle(styleId) {
  currentCassetteStyle = CASSETTE_STYLES[styleId] ? styleId : 'retro';
  return currentCassetteStyle;
}

export function getToyOutlinesEnabled() {
  return toyOutlinesEnabled;
}

export function setToyOutlinesEnabled(enabled) {
  toyOutlinesEnabled = Boolean(enabled);
  return toyOutlinesEnabled;
}
