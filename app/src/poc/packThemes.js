/**
 * MemeMasters — Pack colorways, one per archetype (design source of truth, v1 · 2026-11-23).
 *
 * Read with design/packs/CONSIGNES_PACKS.md. The reference drawing code is design/packs/packArt.js.
 * Keys are the backend theme codes (backend/app/core/constants.py · ThemeCode). Legacy codes:
 * 'arts' -> 'music', 'skills' -> 'irl' (same mapping as normalizeTheme in app/src/api/cardMapper.ts).
 *
 * Token roles (where each one goes on the 3D caddy and in the app):
 *   body          caddy plastic (plasticMat), lid art + front plate background, shop tile top
 *   bodyDeep      shop tile gradient bottom, darker plastic (optional)
 *   trim          corner pillars, slot dividers, latch grip ridges (trimMat)
 *   accent        latch clasp + carry handle (latchMat), front plate frame and band
 *   plateBandInk  text inside the front plate accent band
 *   stripes       the 3 diagonal bands, top to bottom (brand signature, same angle on every pack).
 *                 Exception: profile 'tiger' uses stripes[1] as the tiger-stripe ink over one amber field.
 *   inkMain       lid title
 *   inkSub        lid small texts and lid border
 *   profile       how the 3 bands are drawn (edge shape) — see packArt.js
 *   motif         tone-on-tone background pattern — see packArt.js
 *   motifInk      motif colour (alpha included)
 *   glow          idle spotlight on the caddy in StudioScene.showBooster (never the reveal lights)
 *   text          printed copy (lid + front plate)
 */

export const PACK_STRIPE_ANGLE = -0.22; // radians, identical for every pack (from createBoosterLidTexture)

export const PACK_THEMES = {
  // Global pack: unchanged colours, reference for the system.
  global: {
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
      code: 'MM-DV 60 · SP',
      corner: 'ALL 9 THEMES',
      title: '5-PACK',
      tagline: '5 SEALED MYSTERY TAPES INSIDE',
      plateTitle: 'CASSETTE · 5-PACK',
      jp: 'カセット 5本入',
    },
  },

  // Comic print: yolk yellow body, CMYK bands, Ben-Day dots.
  humor: {
    code: 'humor',
    body: '#FFC72C',
    bodyDeep: '#E5A50C',
    trim: '#141518',
    accent: '#FF3E8A',
    plateBandInk: '#141518',
    stripes: ['#FF3E8A', '#1FB0E8', '#141518'],
    inkMain: '#141518',
    inkSub: '#5E3D00',
    profile: 'zigzag',
    motif: 'halftone',
    motifInk: 'rgba(170, 104, 0, 0.30)',
    glow: '#FFD45E',
    text: {
      code: 'MM-HA 60 · LOL',
      corner: '5-PACK',
      title: 'HUMOR',
      tagline: 'YOU WILL LAUGH. PROBABLY.',
      plateTitle: 'HUMOR · 5-PACK',
      jp: 'ユーモア 5本入',
    },
  },

  // Arcade CRT: ultraviolet body, RGB sub-pixel bands, 8-bit staircase, scanlines.
  gaming: {
    code: 'gaming',
    body: '#2B0F6B',
    bodyDeep: '#1A0845',
    trim: '#4A26A0',
    accent: '#2BFF88',
    plateBandInk: '#141518',
    stripes: ['#FF2E63', '#2BFF88', '#2E9BFF'],
    inkMain: '#FFFFFF',
    inkSub: '#BCAEF0',
    profile: 'pixel',
    motif: 'scanlines',
    motifInk: 'rgba(0, 0, 0, 0.30)',
    glow: '#8F6BFF',
    text: {
      code: 'MM-GG 60 · 8-BIT',
      corner: '5-PACK',
      title: 'GAMING',
      tagline: 'INSERT COIN. 5 LIVES.',
      plateTitle: 'GAMING · 5-PACK',
      jp: 'ゲーム 5本入',
    },
  },

  // Track & jersey: crimson body, white / medal gold / black bands breaking into speed dashes.
  sports: {
    code: 'sports',
    body: '#C8203A',
    bodyDeep: '#96142A',
    trim: '#141518',
    accent: '#FFFFFF',
    plateBandInk: '#C8203A',
    stripes: ['#FFFFFF', '#FFB21E', '#141518'],
    inkMain: '#FFFFFF',
    inkSub: '#FFDDE2',
    profile: 'dash',
    motif: 'lanes',
    motifInk: 'rgba(255, 255, 255, 0.14)',
    glow: '#FF5A6A',
    text: {
      code: 'MM-GO 60 · MVP',
      corner: '5-PACK',
      title: 'SPORTS',
      tagline: 'NO WARM-UP NEEDED.',
      plateTitle: 'SPORTS · 5-PACK',
      jp: 'スポーツ 5本入',
    },
  },

  // Lab & oscilloscope: petrol teal body, acid lime / white / deep petrol sine bands, graph paper.
  science: {
    code: 'science',
    body: '#0F6E82',
    bodyDeep: '#0A4F5E',
    trim: '#082A33',
    accent: '#C8FF3D',
    plateBandInk: '#082A33',
    stripes: ['#C8FF3D', '#FFFFFF', '#082A33'],
    inkMain: '#FFFFFF',
    inkSub: '#CFF1F7',
    profile: 'wave',
    motif: 'grid',
    motifInk: 'rgba(255, 255, 255, 0.10)',
    glow: '#3FD8F0',
    text: {
      code: 'MM-LAB 60 · Hz',
      corner: '5-PACK',
      title: 'SCIENCE',
      tagline: 'RESULTS MAY BE REPRODUCIBLE.',
      plateTitle: 'SCIENCE · 5-PACK',
      jp: 'サイエンス 5本入',
    },
  },

  // Jungle: forest body, tiger amber / black blades / sand bands, paw prints.
  animals: {
    code: 'animals',
    body: '#1D6A3C',
    bodyDeep: '#134A29',
    trim: '#0F2A18',
    accent: '#F2992E',
    plateBandInk: '#141518',
    stripes: ['#F2992E', '#141518', '#F4E3B5'],
    inkMain: '#FFFFFF',
    inkSub: '#F4E3B5',
    profile: 'tiger',
    motif: 'paws',
    motifInk: 'rgba(0, 0, 0, 0.14)',
    glow: '#5FD68A',
    text: {
      code: 'MM-ZOO 60 · WILD',
      corner: '5-PACK',
      title: 'ANIMALS',
      tagline: 'NO ANIMALS WERE REWOUND.',
      plateTitle: 'ANIMALS · 5-PACK',
      jp: 'アニマル 5本入',
    },
  },

  // Vinyl & VU meter: magenta body, vinyl black / pink / yellow equaliser bars, record grooves.
  music: {
    code: 'music',
    body: '#A8296F',
    bodyDeep: '#7A1A50',
    trim: '#141518',
    accent: '#FFE45C',
    plateBandInk: '#141518',
    stripes: ['#141518', '#FF9BD0', '#FFE45C'],
    inkMain: '#FFFFFF',
    inkSub: '#FFD3EA',
    profile: 'eq',
    motif: 'grooves',
    motifInk: 'rgba(0, 0, 0, 0.18)',
    glow: '#FF5FB0',
    text: {
      code: 'MM-BPM 120 · HI-FI',
      corner: '5-PACK',
      title: 'MUSIC',
      tagline: 'PLAY IT LOUD.',
      plateTitle: 'MUSIC · 5-PACK',
      jp: 'ミュージック 5本入',
    },
  },

  // Toolbox: safety orange body, black / hazard tape / black bands with ruler ticks, pegboard.
  irl: {
    code: 'irl',
    body: '#E0661A',
    bodyDeep: '#B04E10',
    trim: '#141518',
    accent: '#FFD21F',
    plateBandInk: '#141518',
    stripes: ['#141518', '#FFD21F', '#141518'],
    inkMain: '#141518',
    inkSub: '#3F1D00',
    profile: 'hazard',
    motif: 'pegboard',
    motifInk: 'rgba(0, 0, 0, 0.15)',
    glow: '#FF9A3D',
    text: {
      code: 'MM-DIY 60 · PRO',
      corner: '5-PACK',
      title: 'DIY',
      tagline: 'SOME ASSEMBLY REQUIRED.',
      plateTitle: 'DIY · 5-PACK',
      jp: '手作り 5本入',
    },
  },

  // Archive & cinema: parchment body, indigo / cinema red / film-strip bands, ruled index card.
  culture: {
    code: 'culture',
    body: '#EADCB9',
    bodyDeep: '#D2C095',
    trim: '#2E3699',
    accent: '#E5484D',
    plateBandInk: '#FFF6E0',
    stripes: ['#3A44B5', '#E5484D', '#141518'],
    inkMain: '#2E3699',
    inkSub: '#5B5345',
    profile: 'film',
    motif: 'ruled',
    motifInk: 'rgba(46, 54, 153, 0.16)',
    glow: '#8C95FF',
    text: {
      code: 'MM-DOC 60 · LORE',
      corner: '5-PACK',
      title: 'CULTURE',
      tagline: 'BASED ON TRUE STORIES.',
      plateTitle: 'CULTURE · 5-PACK',
      jp: 'カルチャー 5本入',
    },
  },

  // Retro kitchen: appliance mint body, ketchup / mustard / chocolate bands with drips, gingham cloth.
  cooking: {
    code: 'cooking',
    body: '#79D1BE',
    bodyDeep: '#58B6A2',
    trim: '#3B2418',
    accent: '#E23D2D',
    plateBandInk: '#FFF6E3',
    stripes: ['#E23D2D', '#FFC23D', '#3B2418'],
    inkMain: '#3B2418',
    inkSub: '#2A5446',
    profile: 'drip',
    motif: 'gingham',
    motifInk: 'rgba(20, 84, 70, 0.11)',
    glow: '#8FF0D6',
    text: {
      code: 'MM-YUM 60 · CHEF',
      corner: '5-PACK',
      title: 'COOKING',
      tagline: 'SERVES 5. NO LEFTOVERS.',
      plateTitle: 'COOKING · 5-PACK',
      jp: '料理 5本入',
    },
  },
};

/**
 * God Pack: gold colours override the theme, but the theme keeps its band profile and motif,
 * so a gold Humor pack still has zigzag bands and Ben-Day dots.
 */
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
  metal: true, // keep the existing God Pack metalness / roughness values in BoosterCase3D
};

const LEGACY = { arts: 'music', skills: 'irl' };

/** Resolve the colourway for a booster type ('global' or 'theme:<code>') and the God Pack flag. */
export function resolvePackSkin(boosterType = 'global', isGodPack = false, themeCount) {
  const raw = boosterType.startsWith('theme:') ? boosterType.slice(6) : 'global';
  const code = LEGACY[raw] || raw;
  const base = PACK_THEMES[code] || PACK_THEMES.global;
  if (!isGodPack) {
    if (base.code === 'global' && Number.isFinite(themeCount) && themeCount > 0) {
      return {
        ...base,
        text: {
          ...base.text,
          corner: `ALL ${themeCount} THEMES`,
        },
      };
    }
    return base;
  }

  const t = base.text;
  const isTheme = base.code !== 'global';
  return {
    ...base,
    ...GOD_PACK_SKIN,
    code: base.code,
    profile: base.profile,
    motif: base.motif,
    text: {
      code: `${t.code.split(' · ')[0]} · GOLD MASTER`,
      corner: 'GOD PACK',
      title: 'GOD PACK',
      tagline: isTheme ? `5 ${t.title} TAPES · EPIC OR BETTER` : '5 TAPES · EPIC OR BETTER',
      plateTitle: isTheme ? `GOD PACK · ${t.title}` : 'MEMEMASTERS GOLD',
      jp: 'ゴッドパック',
    },
  };
}
