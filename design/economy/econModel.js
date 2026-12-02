// MemeMasters — economy model (expected values, no randomness).
// Used by run-model.mjs (Node) and inlined into economie.html by build-economie.mjs.
// Sources: manifesto §3.3–3.4 (drops, God Pack), §4.2–4.3 (finishes), Annexe A (catalogue),
// backend/app/core/constants.py (current values), §20 proposal (quests, achievements).

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'iconic'];
export const RARITY_SHORT = { common: 'C', uncommon: 'U', rare: 'R', epic: 'E', legendary: 'L', mythic: 'M', iconic: 'I' };
export const FINISHES = ['none', 'foil', 'prisma', 'gold', 'glitch'];

export const WORLD = {
  dropRates: { common: 0.52, uncommon: 0.28, rare: 0.12, epic: 0.055, legendary: 0.018, mythic: 0.0055, iconic: 0.0015 },
  godPackChance: 0.0015,
  godPack: [
    { w: 0.450, slots: { epic: 5 } },
    { w: 0.300, slots: { epic: 3, legendary: 2 } },
    { w: 0.150, slots: { epic: 4, legendary: 1 } },
    { w: 0.070, slots: { epic: 4, mythic: 1 } },
    { w: 0.020, slots: { epic: 1, legendary: 3, mythic: 1 } },
    { w: 0.008, slots: { legendary: 4, iconic: 1 } },
    { w: 0.002, slots: { legendary: 3, mythic: 1, iconic: 1 } },
  ],
  finishStandard: {
    common: { none: 1 }, uncommon: { none: 1 },
    rare: { none: 0.85, foil: 0.15 },
    epic: { none: 0.70, foil: 0.20, prisma: 0.10 },
    legendary: { none: 0.55, foil: 0.25, prisma: 0.15, gold: 0.05 },
    mythic: { none: 0.40, foil: 0.30, prisma: 0.20, gold: 0.10 },
    iconic: { none: 0.25, foil: 0.30, prisma: 0.25, gold: 0.18, glitch: 0.02 },
  },
  finishGod: {
    epic: { none: 0.50, foil: 0.30, prisma: 0.15, gold: 0.05 },
    legendary: { none: 0.35, foil: 0.30, prisma: 0.22, gold: 0.13 },
    mythic: { none: 0.20, foil: 0.30, prisma: 0.28, gold: 0.22 },
    iconic: { none: 0.10, foil: 0.25, prisma: 0.30, gold: 0.30, glitch: 0.05 },
  },
  // Annexe A: 5 000 cards at launch, Pareto split; core pipeline +20–50 cards/week.
  catalogueSize: 5000,
  catalogueShare: { common: 0.60, uncommon: 0.25, rare: 0.10, epic: 0.035, legendary: 0.01, mythic: 0.004, iconic: 0.001 },
  catalogueGrowthPerWeek: 35,
  tutorialPacks: 5,
};

// Current = what backend/app/core/constants.py and db/seed.py do today.
// Proposal = the 25/11/2026 revision.
export const PRESETS = {
  current: {
    label: 'Code actuel',
    packPrice: 250,
    recycle: { common: 10, uncommon: 25, rare: 60, epic: 200, legendary: 1000, mythic: 2500, iconic: 5000 },
    finishMult: { none: 1, foil: 1.5, prisma: 2.5, gold: 5, glitch: 10 },
    dailyQuestSpools: 50, dailyQuestCount: 3, dailySetSpools: 0,
    weeklyQuestSpools: 123, weeklyQuestCount: 3, weeklySetPacks: 0, weeklyQuestPacks: 2 / 3,
    loginSpools: 50, streak7Spools: 200, watchCap: 20,
    tradeBonusSpools: 50, tradeBonusFragments: 1,
    boughtPackCap: Infinity,
    craft: { rare: 1200, epic: 4000, legendary: 20000 },
    achievements: true,
  },
  proposal: {
    label: 'Proposition',
    packPrice: 250,
    recycle: { common: 5, uncommon: 10, rare: 25, epic: 50, legendary: 125, mythic: 500, iconic: 1250 },
    finishMult: { none: 1, foil: 1.5, prisma: 2.5, gold: 5, glitch: 10 },
    dailyQuestSpools: 50, dailyQuestCount: 3, dailySetSpools: 50,
    weeklyQuestSpools: 100, weeklyQuestCount: 3, weeklySetPacks: 1, weeklyQuestPacks: 0,
    loginSpools: 50, streak7Spools: 200, watchCap: 20,
    tradeBonusSpools: 50, tradeBonusFragments: 1,
    boughtPackCap: Infinity, // 30/11: no cap, decided by Thibaut
    craft: { rare: 500, epic: 1000, legendary: 2500 },
    achievements: true,
  },
};

// Expected behaviour per player type, per day played.
export const PROFILES = {
  casual: {
    label: 'Occasionnel', note: '1 session/jour, 5 jours sur 7',
    daysPerWeek: 5, freePacks: 3, dailyQuests: 2, dailySetRate: 0.4, streakWeeks: 0,
    watchSpools: 10, weeklyQuests: 1.5, weeklySetRate: 0.2, tradesPerWeek: 0,
  },
  active: {
    label: 'Actif', note: '2 sessions/jour, tous les jours',
    daysPerWeek: 7, freePacks: 5, dailyQuests: 2.8, dailySetRate: 0.85, streakWeeks: 0.8,
    watchSpools: 20, weeklyQuests: 2.7, weeklySetRate: 0.7, tradesPerWeek: 2,
  },
  hardcore: {
    label: 'Acharné', note: 'toutes les recharges, tout fini',
    daysPerWeek: 7, freePacks: 6, dailyQuests: 3, dailySetRate: 1, streakWeeks: 1,
    watchSpools: 20, weeklyQuests: 3, weeklySetRate: 1, tradesPerWeek: 7,
  },
};

// §20.5 achievements, the ones a simulation can follow (Spools only).
const ACHIEVEMENTS = [
  { key: 'collector', on: 'distinct', tiers: [[100, 100], [500, 300], [1500, 500]] },
  { key: 'first_legendary', on: 'pulled.legendary', tiers: [[1, 150]] },
  { key: 'first_mythic', on: 'pulled.mythic', tiers: [[1, 300]] },
  { key: 'first_iconic', on: 'pulled.iconic', tiers: [[1, 500]] },
  { key: 'legend_shelf', on: 'distinct.legendary', tiers: [[10, 300]] },
  { key: 'first_prisma', on: 'finish.prisma', tiers: [[1, 100]] },
  { key: 'first_gold', on: 'finish.gold', tiers: [[1, 300]] },
  { key: 'regular', on: 'setDays', tiers: [[7, 100], [30, 300], [100, 500]] },
  { key: 'projectionist', on: 'played', tiers: [[50, 100], [500, 300], [1500, 500]] },
  { key: 'trader', on: 'trades', tiers: [[1, 100], [10, 150], [100, 500]] },
];

const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);

// Expected cards of each rarity and each finish in one global pack.
export function packContents(world = WORLD) {
  const g = world.godPackChance;
  const godCounts = {};
  for (const c of world.godPack) for (const [r, n] of Object.entries(c.slots)) godCounts[r] = (godCounts[r] || 0) + c.w * n;
  const cards = {};
  const finishes = {};
  for (const r of RARITIES) {
    const std = (1 - g) * 5 * world.dropRates[r];
    const god = g * (godCounts[r] || 0);
    cards[r] = std + god;
    finishes[r] = {};
    for (const f of FINISHES) {
      const a = std * (world.finishStandard[r][f] || 0);
      const b = god * ((world.finishGod[r] || world.finishStandard[r])[f] || 0);
      finishes[r][f] = a + b;
    }
  }
  return { cards, finishes };
}

// Average finish multiplier of a card of rarity r, and expected recycle value of that card.
export function recycleValueByRarity(preset, world = WORLD) {
  const { cards, finishes } = packContents(world);
  const out = {};
  for (const r of RARITIES) {
    let m = 0;
    for (const f of FINISHES) m += finishes[r][f] * preset.finishMult[f];
    const avgMult = cards[r] > 0 ? m / cards[r] : 1;
    out[r] = { base: preset.recycle[r], avgMult, expected: preset.recycle[r] * avgMult };
  }
  return out;
}

// Static checks: the numbers a designer reads first.
export function invariants(preset, world = WORLD) {
  const { cards } = packContents(world);
  const rv = recycleValueByRarity(preset, world);
  let packRecycle = 0;
  const share = {};
  for (const r of RARITIES) { share[r] = cards[r] * rv[r].expected; packRecycle += share[r]; }
  const P = preset.packPrice;
  const routine = preset.dailyQuestCount * preset.dailyQuestSpools + preset.dailySetSpools + preset.loginSpools;
  const perPack = {};
  for (const r of RARITIES) perPack[r] = P / preset.recycle[r];
  const craft = {};
  for (const r of ['rare', 'epic', 'legendary']) {
    craft[r] = { cost: preset.craft[r], overRecycle: preset.craft[r] / preset.recycle[r], routineDays: preset.craft[r] / routine, packs: preset.craft[r] / P };
  }
  return {
    packRecycle,            // Spools from recycling every card of one pack
    returnRate: packRecycle / P, // f: must stay < 1, target ≈ 0.5
    shareByRarity: share,
    perPack,                // standard copies of rarity r needed for one pack
    routine,                // 3 dailies + set bonus + login
    routinePacks: routine / P,
    craft,
    craftAboveRecycle: ['rare', 'epic', 'legendary'].every((r) => preset.craft[r] > preset.recycle[r] * preset.finishMult.glitch),
  };
}

// Day-by-day expected simulation of one player.
export function simulate(preset, profile, opts = {}) {
  const world = opts.world || WORLD;
  const days = opts.days || 365;
  const spendShare = opts.spendShare ?? 1;      // share of Spools spent on packs (rest saved)
  const recycleShare = opts.recycleShare ?? 1;   // share of duplicates recycled
  const runawayCap = 200;                         // safety stop when the economy loops
  // Craft habit: once a rarity is half owned (packs mostly give duplicates of it), the player
  // sets aside craftShare of his Spools each day to craft a missing card of that rarity.
  const craftFrom = opts.craftFrom ?? 0.5;
  const craftShare = opts.craftShare ?? 0.5;
  const { cards: perPack, finishes } = packContents(world);
  const rv = recycleValueByRarity(preset, world);
  const P = preset.packPrice;
  const dayFactor = profile.daysPerWeek / 7;

  const N = {}; const owned = {}; const pulled = {};
  for (const r of RARITIES) { N[r] = world.catalogueSize * world.catalogueShare[r]; owned[r] = 0; pulled[r] = 0; }
  const finishPulled = { prisma: 0, gold: 0 };
  const state = { stock: 0, fund: 0, fragments: 0, setDays: 0, played: 0, trades: 0 };
  const unlocked = new Set();
  const series = [];

  const openPacks = (n) => {
    let dupSpools = 0; let dupCount = 0; let newCount = 0;
    for (const r of RARITIES) {
      const add = n * perPack[r];
      const pNew = Math.max(0, 1 - owned[r] / N[r]);
      const fresh = add * pNew;
      owned[r] += fresh; pulled[r] += add;
      newCount += fresh; dupCount += add - fresh;
      dupSpools += (add - fresh) * rv[r].expected * recycleShare;
    }
    finishPulled.prisma += n * (finishes.epic.prisma + finishes.legendary.prisma + finishes.mythic.prisma + finishes.iconic.prisma);
    finishPulled.gold += n * (finishes.legendary.gold + finishes.mythic.gold + finishes.iconic.gold);
    return { dupSpools, dupCount, newCount };
  };

  const read = (path) => {
    if (path === 'distinct') return sum(owned);
    if (path === 'setDays') return state.setDays;
    if (path === 'played') return state.played;
    if (path === 'trades') return state.trades;
    const [a, b] = path.split('.');
    if (a === 'pulled') return pulled[b];
    if (a === 'distinct') return owned[b];
    if (a === 'finish') return finishPulled[b];
    return 0;
  };

  // Day 0: tutorial packs.
  const t0 = openPacks(world.tutorialPacks);
  state.stock += t0.dupSpools;

  let loop = false;
  for (let day = 1; day <= days; day++) {
    if (day % 7 === 0) for (const r of RARITIES) N[r] += world.catalogueGrowthPerWeek * world.catalogueShare[r];

    const inc = { quests: 0, login: 0, watch: 0, weekly: 0, trades: 0, achievements: 0, recycle: 0 };
    inc.quests = dayFactor * (profile.dailyQuests * preset.dailyQuestSpools + profile.dailySetRate * preset.dailySetSpools);
    inc.login = dayFactor * preset.loginSpools + profile.streakWeeks * preset.streak7Spools / 7;
    inc.watch = dayFactor * Math.min(preset.watchCap, profile.watchSpools);
    inc.weekly = profile.weeklyQuests * preset.weeklyQuestSpools / 7;
    const tradesToday = profile.tradesPerWeek / 7;
    inc.trades = tradesToday * preset.tradeBonusSpools;
    state.trades += tradesToday;
    state.setDays += dayFactor * profile.dailySetRate;

    // Packs that cost nothing: charges, weekly rewards, fragments.
    state.fragments += tradesToday * preset.tradeBonusFragments;
    const fragPacks = Math.floor(state.fragments / 5); state.fragments -= fragPacks * 5;
    const bonusPacks = (profile.weeklySetRate * preset.weeklySetPacks + profile.weeklyQuests * preset.weeklyQuestPacks) / 7 + fragPacks;
    const freePacks = dayFactor * profile.freePacks;
    const a = openPacks(freePacks + bonusPacks);
    inc.recycle += a.dupSpools;
    state.played += Math.min(a.newCount, dayFactor * 4) + 0;

    state.stock += inc.quests + inc.login + inc.watch + inc.weekly + inc.trades + inc.recycle;

    // Craft target (§18.2): the highest rarity half owned with a card still missing.
    const target = opts.craft === false || !preset.craft ? null
      : ['legendary', 'epic', 'rare'].find((r) => owned[r] / N[r] >= craftFrom && N[r] - owned[r] >= 1) || null;
    if (target) { const set = state.stock * craftShare; state.stock -= set; state.fund += set; }

    // Spend: buy packs, recycle their duplicates, buy again while Spools and the cap allow.
    let bought = 0;
    const cap = Math.min(preset.boughtPackCap, runawayCap);
    for (let i = 0; i < 400 && bought < cap - 1e-9; i++) {
      const budget = state.stock * spendShare;
      const n = Math.min(budget / P, cap - bought);
      if (n < 1e-6) break;
      state.stock -= n * P; bought += n;
      const b = openPacks(n);
      state.stock += b.dupSpools; inc.recycle += b.dupSpools;
    }
    if (bought >= runawayCap - 1e-6) loop = true;

    // Craft: 1 per day at most, paid from the fund (Spools left after packs also count).
    let crafted = null;
    if (target) {
      const cost = preset.craft[target];
      if (state.fund + state.stock >= cost) {
        const fromFund = Math.min(state.fund, cost);
        state.fund -= fromFund; state.stock -= cost - fromFund;
        owned[target] += 1; crafted = target; inc.craftSpent = cost;
      }
    } else if (state.fund > 0) { state.stock += state.fund; state.fund = 0; }

    // Achievements crossed today.
    if (preset.achievements) {
      for (const ach of ACHIEVEMENTS) {
        ach.tiers.forEach(([threshold, reward], i) => {
          const id = ach.key + i;
          if (!unlocked.has(id) && read(ach.on) >= threshold) { unlocked.add(id); inc.achievements += reward; state.stock += reward; }
        });
      }
    }

    const totalCards = sum(N);
    series.push({
      day,
      freePacks, bonusPacks, boughtPacks: bought, crafted,
      packs: freePacks + bonusPacks + bought,
      income: inc,
      incomeTotal: inc.quests + inc.login + inc.watch + inc.weekly + inc.trades + inc.recycle + inc.achievements,
      spent: bought * P,
      stock: state.stock + state.fund,
      completion: sum(owned) / totalCards,
      completionByRarity: Object.fromEntries(RARITIES.map((r) => [r, owned[r] / N[r]])),
      dupRate: (a.dupCount) / Math.max(1e-9, (freePacks + bonusPacks) * 5),
      loop,
    });
  }
  return { series, loop };
}

// Steady-state reading of one day of a simulation.
export function snapshot(series, day) {
  const d = series[Math.min(series.length, day) - 1];
  return d;
}
