/**
 * MemeMasters Fantasy Box-Office — Booster pack 3D case skin resolver.
 *
 * The 9 YouTube Shorts archetype colorways (`packThemes.js`) were archived in
 * `archive/shorts/app/src/poc/packThemes.js` during Lot 0. This module keeps the
 * global 5-pack skin and the God Pack gold master skin for the 3D scene.
 */

export const PACK_STRIPE_ANGLE = -0.22;

export const GLOBAL_PACK_SKIN = {
  code: 'global',
  body: '#131B3D',
  bodyDeep: '#0D1330',
  trim: '#243366',
  accent: '#FF453A',
  plateBandInk: '#141518',
  stripes: ['#FF453A', '#FF9F1C', '#FFD43B'],
  inkMain: '#FFFFFF',
  inkSub: '#C9CCE0',
  profile: 'straight',
  motif: null,
  motifInk: null,
  glow: '#4E8EFF',
  text: {
    code: 'FA-BO 60 · FR',
    corner: 'BOX-OFFICE',
    title: 'PACK ×5',
    tagline: '5 FILMS EN SALLE',
    plateTitle: 'FilmIsland · PACK',
    jp: 'カセット 5本入',
  },
};

export const GOD_PACK_SKIN = {
  body: '#261C0A',
  bodyGradient: ['#1B160B', '#33260F', '#141008'],
  bodyDeep: '#141008',
  trim: '#F7DF91',
  accent: '#FFD43B',
  plateBandInk: '#141518',
  stripes: ['#FFD43B', '#FFF3C4', '#FF9F1C'],
  inkMain: '#FFFFFF',
  inkSub: '#FFD43B',
  motifInk: 'rgba(255, 212, 59, 0.12)',
  glow: '#FFD43B',
  metal: true,
};

/** Resolve the colourway for a booster pack ('global' + optional God Pack flag). */
export function resolvePackSkin(_boosterType = 'global', isGodPack = false) {
  const base = GLOBAL_PACK_SKIN;
  if (!isGodPack) {
    return base;
  }

  return {
    ...base,
    ...GOD_PACK_SKIN,
    code: base.code,
    profile: base.profile,
    motif: base.motif,
    text: {
      code: 'FA-BO 60 · GOLD MASTER',
      corner: 'GOD PACK',
      title: 'GOD PACK',
      tagline: '5 CASSETTES · EPIC+',
      plateTitle: 'FilmIsland GOLD',
      jp: 'ゴッドパック',
    },
  };
}
