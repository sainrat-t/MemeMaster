// Prints the model's key numbers: node design/economy/run-model.mjs [presetOverridesJson]
import { PRESETS, PROFILES, RARITIES, RARITY_SHORT, invariants, simulate, packContents } from './econModel.js';

const fmt = (x, d = 0) => (Number.isFinite(x) ? x.toLocaleString('fr-FR', { maximumFractionDigits: d, minimumFractionDigits: d }) : '∞');
const override = process.argv[2] ? JSON.parse(process.argv[2]) : {};
const presets = { current: PRESETS.current, proposal: { ...PRESETS.proposal, ...override } };

const { cards } = packContents();
console.log('Cartes par pack:', RARITIES.map((r) => `${RARITY_SHORT[r]} ${fmt(cards[r], 3)}`).join(' · '));

for (const [key, p] of Object.entries(presets)) {
  const inv = invariants(p);
  console.log(`\n=== ${p.label} ===`);
  console.log(`Recycler un pack entier: ${fmt(inv.packRecycle)} Spools, soit ${fmt(inv.returnRate * 100)} % du prix (${p.packPrice})`);
  console.log('  part par rareté:', RARITIES.map((r) => `${RARITY_SHORT[r]} ${fmt(inv.shareByRarity[r], 1)}`).join(' · '));
  console.log('  copies standard pour 1 pack:', RARITIES.map((r) => `${RARITY_SHORT[r]} ${fmt(inv.perPack[r], 1)}`).join(' · '));
  console.log(`Routine (3 quêtes + bonus + login): ${inv.routine} = ${fmt(inv.routinePacks, 2)} pack`);
  for (const r of ['rare', 'epic', 'legendary']) {
    const c = inv.craft[r];
    console.log(`  craft ${r}: ${c.cost} = ${fmt(c.overRecycle, 1)}× recyclage, ${fmt(c.routineDays, 1)} jours de routine, ${fmt(c.packs, 1)} packs`);
  }
  for (const [pk, prof] of Object.entries(PROFILES)) {
    const { series, loop } = simulate(p, prof);
    const rows = [7, 30, 90, 180, 365].map((d) => {
      const s = series[d - 1];
      const w = series.slice(Math.max(0, d - 7), d);
      const avg = (f) => w.reduce((a, x) => a + f(x), 0) / w.length;
      const crafts = series.slice(0, d).filter((x) => x.crafted).length;
      return `J${d}: packs/j ${fmt(avg((x) => x.packs), 1)} (gratuits ${fmt(avg((x) => x.freePacks + x.bonusPacks), 1)}, achetés ${fmt(avg((x) => x.boughtPacks), 1)}) · Spools/j ${fmt(avg((x) => x.incomeTotal))} dont recyclage ${fmt(avg((x) => x.income.recycle))} · stock ${fmt(s.stock)} · crafts ${crafts} · collection ${fmt(s.completion * 100, 1)} % (L ${fmt(s.completionByRarity.legendary * 100)} %)`;
    });
    console.log(`  -- ${prof.label}${loop ? '  ⚠ BOUCLE (plafond de sécurité atteint)' : ''}`);
    rows.forEach((r) => console.log('    ' + r));
    const firstLoop = series.find((x) => x.loop);
    if (firstLoop) console.log(`    boucle dès J${firstLoop.day}`);
  }
}
