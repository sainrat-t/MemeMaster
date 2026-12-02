// Modèle de stress-test — pivot Fantasy Box-Office (01/12/2026)
// node design/pivot-boxoffice/model.mjs            → tous les tableaux
// node design/pivot-boxoffice/model.mjs scoring     → chantier 1 seul
// node design/pivot-boxoffice/model.mjs boosters    → chantier 2 seul
//
// Tout est synthétique : le pool est généré à partir d'ordres de grandeur France
// (≈ 8,5 M séances/an ≈ 165 000/semaine, 6 à 8 sorties ≥ 100 copies/semaine,
// part FR ≈ 40 %). À recaler sur 4 semaines réelles d'api-cinema dès qu'on les a.

// ---------- aléa reproductible ----------
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const pct = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s[Math.floor(p * (s.length - 1))]; };
const mean = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;

const RARITIES = ['C', 'U', 'R', 'E', 'L', 'M', 'I'];
const GENRES = ['Comédie', 'Drame', 'Action', 'Animation', 'Horreur', 'Thriller', 'SF', 'Aventure', 'Romance', 'Documentaire'];
const OTHER = ['UK', 'JP', 'KR', 'IT', 'ES', 'BE', 'DE', 'DK', 'IR', 'IN'];
// têtes d'affiche : 60 acteurs FR qui tournent beaucoup + un réservoir de 3 000 autres
const FR_STARS = Array.from({ length: 60 }, (_, i) => `fr${i}`);
const ACTORS = Array.from({ length: 3000 }, (_, i) => `a${i}`);

// ---------- génération d'un film ----------
let fid = 0;
function makeFilm() {
  const copies0 = Math.round(clamp(260 * Math.exp(0.65 * gauss()), 100, 980));
  const big = copies0 / 980;
  const r = rnd();
  const country = r < 0.42 - 0.2 * big ? 'FR' : r < 0.80 ? 'US' : pick(OTHER);
  const g1 = country === 'US' && big > 0.5 ? pick(['Action', 'Aventure', 'SF', 'Animation']) : pick(GENRES);
  const genres = rnd() < 0.5 ? [g1, pick(GENRES)].filter((v, i, a) => a.indexOf(v) === i) : [g1];
  const runtime = Math.round(clamp(106 + 14 * gauss() + 35 * big * (country === 'US' ? 1 : 0.4), 78, 195));
  const critic = Math.round(clamp(62 + 12 * gauss(), 25, 92));
  // rareté prédictive = combinaison de sortie + bruit (les signaux pré-sortie se trompent)
  const pred = copies0 * Math.exp(0.25 * gauss());
  const rarity = pred < 170 ? 'C' : pred < 260 ? 'U' : pred < 400 ? 'R' : pred < 580 ? 'E' : pred < 780 ? 'L' : pred < 930 ? 'M' : 'I';
  // ~1 réal sur 3 a deux films ? Non : en vrai quasi jamais. 1 % de doublon de réal.
  const director = rnd() < 0.01 ? 'dShared' : `d${fid}`;
  const cast = [country === 'FR' && rnd() < 0.7 ? pick(FR_STARS) : pick(ACTORS), pick(ACTORS), pick(ACTORS), pick(ACTORS)];
  const spd = clamp(3.0 + 2.2 * big + 0.4 * gauss(), 1.6, 5.8); // séances/jour/copie en S1
  const hold = clamp(0.58 + 0.25 * (critic - 60) / 30 + (country === 'FR' ? 0.04 : 0) + 0.06 * gauss(), 0.38, 0.88);
  const hype = Math.exp(0.35 * gauss()) * (0.8 + 0.6 * big);
  return { id: fid++, copies0, country, genres, runtime, critic, rarity, director, cast, spd, hold, hype };
}

// état d'un film à sa semaine n (1 = semaine de sortie)
function weekState(f, n) {
  const copies = Math.round(f.copies0 * Math.pow(f.hold, 0.65 * (n - 1)));
  const seances = Math.round(f.copies0 * f.spd * 7 * Math.pow(f.hold, n - 1));
  const admissions = seances * 22 * f.hype * Math.exp(0.15 * gauss()) * (n === 1 ? 1.15 : 1);
  return { copies, seances, admissions };
}

// ---------- génération d'une semaine (pool actif de 35) ----------
function makeWeek(size = 35) {
  const cohorts = [];
  for (let age = 1; age <= 9; age++) {
    const n = 6 + Math.floor(rnd() * 3);
    for (let k = 0; k < n; k++) cohorts.push({ f: makeFilm(), age });
  }
  let pool = cohorts.map(({ f, age }) => ({ ...f, week: age, ...weekState(f, age) }));
  pool.sort((a, b) => b.seances - a.seances);
  pool = pool.slice(0, size);
  [...pool].sort((a, b) => b.admissions - a.admissions).forEach((f, i) => (f.rank = i + 1));
  if (QUOTAS) assignQuotas(pool);
  return pool;
}

// Quotas proposés pour un pool de 35 : I/M 1 · L 3 · E 5 · R 7 · U 9 · C 10
// (la rareté reste prédictive : on classe sur la combinaison de sortie bruitée, pas sur le résultat)
let QUOTAS = true;
const QUOTA = [['M', 1], ['L', 3], ['E', 5], ['R', 7], ['U', 9], ['C', 10]];
function assignQuotas(pool) {
  const order = [...pool].sort((a, b) => b.copies0 * Math.exp(0.25 * gauss()) - a.copies0 * Math.exp(0.25 * gauss()));
  let i = 0;
  for (const [r, n] of QUOTA) for (let k = 0; k < n && i < order.length; k++) order[i++].rarity = r;
  for (; i < order.length; i++) order[i].rarity = i % 2 ? 'C' : 'U'; // au-delà de 35 : petits films en fin de carrière
  if (rnd() < 0.2) order[0].rarity = 'I'; // ~1 semaine sur 5 : un film-événement Iconic
}

// ---------- barèmes ----------
const TOP20_BRIEF = (r) => (r === 1 ? 350 : r <= 3 ? 250 : r <= 10 ? 160 : r <= 20 ? 90 : 0);
const CASE_BRIEF = { S: 0, F: 120, P: 250, G: 450, X: 700 };

// Proposition : paliers de séances (+~50 pts à chaque doublement), Top 20 resserré, case plate et petite
const SEANCE_TIERS = [[24000, 400], [16000, 350], [11000, 300], [7500, 250], [5000, 200], [3200, 160], [2000, 120], [1200, 90], [0, 60]];
const seancePts = (s) => SEANCE_TIERS.find(([min]) => s >= min)[1];
const TOP20_NEW = (r) => (r === 1 ? 200 : r <= 3 ? 150 : r <= 10 ? 100 : r <= 20 ? 50 : 0);
const CASE_NEW = { S: 0, F: 25, P: 50, G: 80, X: 120 };

// ---------- synergies (proposition, cf. NOTE §3) ----------
// fam : 1 seule synergie par famille (la meilleure), familles additives, plafond deck +60 %
const SYNERGIES = [
  { code: 'exception', fam: 'origine', mult: 0.30, test: (d) => d.filter((c) => has(c, 'FR')).length >= 5 },
  { code: 'nuit_us', fam: 'origine', mult: 0.10, test: (d) => d.filter((c) => has(c, 'US')).length >= 5 },
  { code: 'tour_du_monde', fam: 'origine', mult: 0.25, test: (d) => new Set(d.flatMap((c) => countries(c))).size >= 5 && distinctAssign(d) },
  { code: 'circuit_inde', fam: 'programme', mult: 0.50, test: (d) => d.filter((c) => c.copies0 < 300 || c.surch?.includes('inde')).length >= 5 },
  { code: 'marathon', fam: 'programme', mult: 0.10, test: (d) => d.reduce((s, c) => s + c.runtime + (c.surch?.includes('45') ? 45 : 0), 0) >= 660 },
  { code: 'genre_trio', fam: 'programme', mult: 0.10, test: (d) => GENRES.some((g) => d.filter((c) => c.genres.includes(g)).length >= 3) },
  { code: 'genre_quinte', fam: 'programme', mult: 0.30, test: (d) => GENRES.some((g) => d.filter((c) => c.genres.includes(g)).length >= 5) },
  // express : testée, écartée (optimale 1 semaine sur 60) — gardée ici pour la trace
  { code: 'express', fam: 'programme', mult: 0.15, test: (d) => d.reduce((s, c) => s + c.runtime, 0) <= 480 },
  { code: 'increvables', fam: 'calendrier', mult: 0.20, test: (d) => d.filter((c) => c.week >= 4).length >= 3 },
  { code: 'cycle_acteur', fam: 'lien', mult: 0.15, test: (d) => sharedActor(d) },
  { code: 'double_real', fam: 'lien', mult: 0.20, test: (d) => new Set(d.map((c) => c.director)).size < d.length },
];
const has = (c, cc) => c.country === cc || c.surch?.includes(cc);
const countries = (c) => [c.country, ...(c.surch || []).filter((s) => s.length === 2 && s !== '45')];
const distinctAssign = (d) => new Set(d.map((c) => c.country)).size >= 4 || d.some((c) => c.surch?.includes('PAYS'));
const sharedActor = (d) => { const m = {}; d.forEach((c) => c.cast.slice(0, 3).forEach((a) => (m[a] = (m[a] || 0) + 1))); return Object.values(m).some((v) => v >= 2); };
const DECK_CAP = 0.70;

function synergyMult(deck) {
  const best = {};
  for (const s of SYNERGIES) if (s.test(deck)) best[s.fam] = Math.max(best[s.fam] || 0, s.mult);
  return Math.min(DECK_CAP, Object.values(best).reduce((a, b) => a + b, 0));
}

// ---------- score d'un deck ----------
// mode 'brief_real'  : formule du brief, séances hebdo réalistes
// mode 'brief_scale' : formule du brief, séances à l'échelle de l'exemple du brief (3 100 = blockbuster ≈ ÷7)
// mode 'new'         : proposition
function cardScore(c, mode) {
  const st = 1 + (c.stk || 0);
  if (mode === 'new') return (seancePts(c.seances) + TOP20_NEW(c.rank) + CASE_NEW[c.fin || 'S']) * Math.min(st, 2.0);
  const s = mode === 'brief_scale' ? c.seances / 7 : c.seances;
  return (s / 10 + TOP20_BRIEF(c.rank) + CASE_BRIEF[c.fin || 'S']) * st;
}
function deckScore(deck, mode, synOverride) {
  const syn = synOverride ?? (mode === 'new' ? synergyMult(deck) : 0.30 * (synergyMult(deck) > 0 ? 1 : 0));
  const parts = deck.map((c) => cardScore(c, mode));
  return { total: parts.reduce((a, b) => a + b, 0) * (1 + syn), syn };
}

// part du score qui vient de la case (à stickers/synergies constants)
function caseShare(deck, mode) {
  const full = deckScore(deck, mode).total;
  const bare = deckScore(deck.map((c) => ({ ...c, fin: 'S' })), mode).total;
  return 1 - bare / full;
}

// ---------- archétypes ----------
const by = (k) => (a, b) => b[k] - a[k];
function archetypes(pool) {
  const blk = [...pool].sort(by('seances')).slice(0, 5);
  const smalls = pool.filter((c) => c.copies0 < 300).sort(by('seances'));
  const fr = pool.filter((c) => c.country === 'FR').sort(by('seances')).slice(0, 5);
  const A = {};
  A['1 · Blockbusters nus (Top 5 séances, Standard, 0 sticker)'] = blk;
  A['2 · 5 petits films Gold/Glitch + 1 sticker +20 % chacun'] = smalls.slice(0, 5).map((c, i) => ({ ...c, fin: i < 2 ? 'X' : 'G', stk: 0.2 }));
  A['2b · 5 petits films Standard + 1 sticker +20 % (indé réaliste)'] = smalls.slice(0, 5).map((c) => ({ ...c, stk: 0.2 }));
  A['3 · Cheval de Troie : 3 indés + 2 blockbusters « <300 salles »'] = [
    ...smalls.slice(0, 3),
    ...blk.slice(0, 2).map((c) => ({ ...c, surch: ['inde'] })),
  ];
  A['4 · Exception culturelle (5 FR les plus programmés)'] = fr;
  A['5 · Plafond « God Roll » : blockbusters Glitch + 3 stickers (+100 %)'] = blk.map((c) => ({ ...c, fin: 'X', stk: 1.0, surch: ['FR'] }));
  A['6 · Blockbusters + 1 Gold + 1 sticker (joueur actif réaliste)'] = blk.map((c, i) => ({ ...c, fin: i === 0 ? 'G' : 'S', stk: i === 1 ? 0.3 : 0 }));
  return A;
}

// ---------- chantier 1 ----------
function runScoring() {
  const N = 400;
  const names = Object.keys(archetypes(makeWeek()));
  const res = { brief_scale: {}, brief_real: {}, new: {} };
  const shares = { brief_scale: {}, brief_real: {}, new: {} };
  const poolStats = { seancesTop: [], seancesMed: [], seancesMin: [], total: [], fr: [], smalls: [], rar: Object.fromEntries(RARITIES.map((r) => [r, 0])) };
  for (let w = 0; w < N; w++) {
    const pool = makeWeek();
    const s = pool.map((c) => c.seances).sort((a, b) => b - a);
    poolStats.seancesTop.push(s[0]); poolStats.seancesMed.push(s[17]); poolStats.seancesMin.push(s[34]);
    poolStats.total.push(s.reduce((a, b) => a + b, 0));
    poolStats.fr.push(pool.filter((c) => c.country === 'FR').length);
    poolStats.smalls.push(pool.filter((c) => c.copies0 < 300).length);
    pool.forEach((c) => poolStats.rar[c.rarity]++);
    const A = archetypes(pool);
    for (const mode of Object.keys(res)) {
      const base = deckScore(A[names[0]], mode).total;
      for (const n of names) {
        if (A[n].length < 5) continue;
        (res[mode][n] ||= []).push(deckScore(A[n], mode).total / base);
        (shares[mode][n] ||= []).push(caseShare(A[n], mode));
      }
    }
  }
  console.log('\n=== Pool synthétique (400 semaines) ===');
  console.log(`Séances/semaine  #1 : ${Math.round(mean(poolStats.seancesTop))} · médiane (#18) : ${Math.round(mean(poolStats.seancesMed))} · #35 : ${Math.round(mean(poolStats.seancesMin))} · total pool : ${Math.round(mean(poolStats.total))}`);
  console.log(`Films FR dans le pool : ${mean(poolStats.fr).toFixed(1)} · films < 300 copies (sortie) : ${mean(poolStats.smalls).toFixed(1)}`);
  console.log('Rareté moyenne du pool :', Object.fromEntries(Object.entries(poolStats.rar).map(([k, v]) => [k, (v / N).toFixed(1)])));
  for (const mode of Object.keys(res)) {
    console.log(`\n=== Formule ${mode} — score relatif au deck 1 (médiane [p10–p90]) · part due à la case ===`);
    for (const n of names) {
      const r = res[mode][n]; if (!r) continue;
      console.log(`${n.padEnd(70)} ×${pct(r, 0.5).toFixed(2)} [${pct(r, 0.1).toFixed(2)}–${pct(r, 0.9).toFixed(2)}]   case ${(100 * mean(shares[mode][n])).toFixed(0)} %`);
    }
  }
  // illustration : un film moyen et un petit film
  console.log('\n=== Points par carte, formule proposée ===');
  for (const [lab, s, r] of [['Blockbuster S1 (24 000 séances, #1)', 24000, 1], ['Gros film S2 (12 000, #3)', 12000, 3], ['Comédie FR moyenne (5 000, #8)', 5000, 8], ['Film installé S4 (2 500, #16)', 2500, 16], ['Art & essai (1 400, #24)', 1400, 24], ['Fin de carrière (700, #33)', 700, 33]]) {
    const base = seancePts(s) + TOP20_NEW(r);
    console.log(`${lab.padEnd(40)} base ${String(base).padStart(3)} · Gold ${base + 80} (+${Math.round((80 / base) * 100)} %) · Glitch ${base + 120} (+${Math.round((120 / base) * 100)} %)`);
  }
}

// ---------- chantier 2 : boosters ----------
const DROP = { C: 0.52, U: 0.28, R: 0.12, E: 0.055, L: 0.018, M: 0.0055, I: 0.0015 };
function drawCard(pool, opts) {
  if (opts.newSlot && opts.slot === 0) {
    const nf = pool.filter((c) => c.isNew);
    return weightedRarityPick(nf.length ? nf : pool);
  }
  return weightedRarityPick(pool);
}
let UNIFORM = false; // true = pas de rareté : chaque film a la même chance
function weightedRarityPick(pool) {
  if (UNIFORM) return pick(pool);
  // tirage de la rareté puis film uniforme dans la rareté ; si rareté vide, on descend
  let x = rnd(), r = 'C';
  for (const k of RARITIES) { if (x < DROP[k]) { r = k; break; } x -= DROP[k]; }
  let idx = RARITIES.indexOf(r);
  while (idx >= 0) {
    const cand = pool.filter((c) => c.rarity === RARITIES[idx]);
    if (cand.length) return pick(cand);
    idx--;
  }
  return pick(pool);
}

function runBoosters(size = 35) {
  const CADENCES = [
    ['Brief : 5 cartes × 3 packs/j', 5, 3, false],
    ['Actuel, joueur actif (modèle 30/11) : 5 × 7,3/j', 5, 7.3, false],
    ['Actuel, occasionnel : 5 × 3/j, 5 j sur 7', 5, 3 * 5 / 7, false],
    ['Alternative brief : 3 × 2/j', 3, 2, false],
    ['Proposé actif : 5 × 3/j (2 gratuits + routine) + slot', 5, 3, true],
    ['Proposé actif + 2 packs achetés/j (plafond) + slot', 5, 5, true],
    ['Proposé occasionnel : 5 × 2/j, 5 j sur 7 + slot', 5, 2 * 5 / 7, true],
  ];
  const DAYS = 6; // fenêtre mercredi 15h → mardi 17h
  console.log(`\n=== Chantier 2 — sur une fenêtre de 6 jours, ${size} films encore en salle + 7 nouveautés S+1 droppables ===`);
  console.log('Cadence'.padEnd(52), 'cartes', '% pool vu', 'P(nouv. C/U)', 'P(nouv. E)', 'P(nouv. L)', 'P(nouv. M)', 'doublons', 'P(top5 possédé)');
  for (const [lab, perPack, packs, newSlot] of CADENCES) {
    const R = { cards: [], seen: [], dupe: [], top5: [], newC: [], newE: [], newL: [], newM: [] };
    for (let t = 0; t < 300; t++) {
      const pool = makeWeek(size);
      const fresh = Array.from({ length: 7 }, () => ({ ...makeFilm(), isNew: true }));
      // forcer une sortie majeure par semaine de nouveautés pour mesurer L/M
      fresh[0].rarity = 'L'; fresh[1].rarity = 'M'; fresh[2].rarity = 'E'; fresh[3].rarity = 'C';
      const droppable = [...pool, ...fresh];
      const own = new Map();
      const nCards = Math.round(perPack * packs * DAYS);
      for (let i = 0; i < nCards; i++) {
        const c = drawCard(droppable, { newSlot, slot: i % perPack });
        own.set(c.id, (own.get(c.id) || 0) + 1);
      }
      R.cards.push(nCards);
      R.seen.push(own.size / droppable.length);
      R.dupe.push(1 - own.size / nCards);
      const top5 = [...pool].sort(by('seances')).slice(0, 5);
      R.top5.push(top5.filter((c) => own.has(c.id)).length / 5);
      R.newC.push(own.has(fresh[3].id) ? 1 : 0);
      R.newE.push(own.has(fresh[2].id) ? 1 : 0);
      R.newL.push(own.has(fresh[0].id) ? 1 : 0);
      R.newM.push(own.has(fresh[1].id) ? 1 : 0);
    }
    const f = (a) => `${Math.round(100 * mean(a))} %`.padStart(9);
    console.log(lab.padEnd(52), String(Math.round(mean(R.cards))).padStart(6), f(R.seen), f(R.newC).padStart(12), f(R.newE).padStart(10), f(R.newL).padStart(10), f(R.newM).padStart(10), f(R.dupe).padStart(8), f(R.top5).padStart(14));
  }
}

// ---------- optimiseur : quel deck gagne quand on possède tout (Standard, 0 sticker) ? ----------
function runOptimizer(ownRate = 1, weeks = 40) {
  const wins = {}; const margins = [];
  for (let w = 0; w < weeks; w++) {
    let pool = makeWeek();
    if (ownRate < 1) pool = pool.filter((c) => rnd() < ownRate * { C: 1, U: 1, R: 0.95, E: 0.8, L: 0.55, M: 0.35, I: 0.25 }[c.rarity] / 1);
    const base = pool.map((c) => cardScore(c, 'new'));
    const idx = pool.map((_, i) => i);
    let best = -1, bestDeck = null;
    const n = pool.length;
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
      const deck = [pool[a], pool[b], pool[c], pool[d], pool[e]];
      const sum = base[a] + base[b] + base[c] + base[d] + base[e];
      if (sum * (1 + DECK_CAP) <= best) continue;
      const sc = sum * (1 + synergyMult(deck));
      if (sc > best) { best = sc; bestDeck = deck; }
    }
    const top5 = [...pool].sort((x, y) => cardScore(y, 'new') - cardScore(x, 'new')).slice(0, 5);
    const t5 = deckScore(top5, 'new').total;
    const syns = SYNERGIES.filter((s) => s.test(bestDeck)).map((s) => s.code).join('+') || 'aucune';
    wins[syns] = (wins[syns] || 0) + 1;
    margins.push(best / t5);
  }
  console.log(`\n=== Optimiseur (possession ${ownRate === 1 ? '100 %' : 'partielle, pondérée par rareté'}) — synergies du deck optimal sur ${weeks} semaines ===`);
  Object.entries(wins).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`${k.padEnd(40)} ${v}`));
  console.log(`Gain du deck optimal vs « top 5 bruts + leurs synergies » : médiane ×${pct(margins, 0.5).toFixed(2)} · p90 ×${pct(margins, 0.9).toFixed(2)}`);
}

const arg = process.argv[2];
if (!arg || arg === 'scoring') runScoring();
if (!arg || arg === 'boosters') runBoosters();
if (arg === 'uniform') { UNIFORM = true; runBoosters(50); }
if (arg === 'boosters50') { runBoosters(35); runBoosters(50); }
if (arg === 'opt') { runOptimizer(1, 30); runOptimizer(0.7, 30); }

// ---------- pool large (02/12) : ~20 sorties/semaine, ~200 films tournants ----------
function makeSmallFilm() {
  const f = makeFilm();
  f.copies0 = Math.round(clamp(28 * Math.exp(0.8 * gauss()), 3, 99));
  f.spd = clamp(2.2 + 0.5 * gauss(), 1, 4);
  f.hold = clamp(0.80 + 0.07 * gauss() + 0.1 * (f.critic - 60) / 30, 0.6, 0.97);
  f.country = rnd() < 0.5 ? 'FR' : rnd() < 0.35 ? 'US' : pick(OTHER);
  return f;
}
function makeBigPool(floor) {
  const all = [];
  for (let age = 1; age <= 30; age++) {
    const nBig = 6 + Math.floor(rnd() * 3), nSmall = 11 + Math.floor(rnd() * 4);
    for (let k = 0; k < nBig; k++) all.push({ f: makeFilm(), age });
    for (let k = 0; k < nSmall; k++) all.push({ f: makeSmallFilm(), age });
  }
  const pool = all.map(({ f, age }) => ({ ...f, week: age, ...weekState(f, age) })).filter((c) => c.seances >= floor);
  pool.sort((a, b) => b.seances - a.seances);
  [...pool].sort((a, b) => b.admissions - a.admissions).forEach((f, i) => (f.rank = i + 1));
  return pool;
}
function runBigPool() {
  for (const floor of [30, 50, 80]) {
    const S = { n: [], tot: [], top35: [], ranks: {}, tiers: {}, newPerWeek: [] };
    for (let t = 0; t < 200; t++) {
      const pool = makeBigPool(floor);
      S.n.push(pool.length);
      const tot = pool.reduce((a, c) => a + c.seances, 0);
      S.tot.push(tot);
      S.top35.push(pool.slice(0, 35).reduce((a, c) => a + c.seances, 0) / tot);
      S.newPerWeek.push(pool.filter((c) => c.week === 1).length);
      for (const r of [1, 10, 35, 50, 100, 150, 200]) if (pool[r - 1]) (S.ranks[r] ||= []).push(pool[r - 1].seances);
      for (const c of pool) { const p = seancePts(c.seances); S.tiers[p] = (S.tiers[p] || 0) + 1; }
    }
    console.log(`\n=== Plancher de sortie : ${floor} séances/semaine ===`);
    console.log(`Films dans le pool : ${Math.round(mean(S.n))} · entrées/semaine encore présentes : ${mean(S.newPerWeek).toFixed(1)} · séances totales : ${Math.round(mean(S.tot))} · part du top 35 : ${Math.round(100 * mean(S.top35))} %`);
    console.log('Séances par rang :', Object.entries(S.ranks).map(([r, v]) => `#${r} ${Math.round(mean(v))}`).join(' · '));
    const n = S.n.reduce((a, b) => a + b, 0);
    console.log('Films par palier de points :', Object.entries(S.tiers).sort((a, b) => b[0] - a[0]).map(([p, k]) => `${p} pts : ${Math.round((100 * k) / n)} %`).join(' · '));
  }
}
if (process.argv[2] === 'big') runBigPool();

// Emplacement Pépite : 1 place sur 5 réservée à une petite sortie (< 100 copies), séances × 10 pour le barème
function runPepite() {
  const P = { nSmall: [], nBigOld: [], best: [], p90: [], med: [], ge200: [], newBest: [], top10film: [] };
  for (let t = 0; t < 200; t++) {
    const pool = makeBigPool(80);
    const small = pool.filter((c) => c.copies0 < 100);
    P.nSmall.push(small.length);
    P.nBigOld.push(pool.length - small.length);
    const pts = small.map((c) => ({ c, p: seancePts(c.seances * 10) })).sort((a, b) => b.p - a.p);
    P.best.push(pts[0].p); P.med.push(pts[Math.floor(pts.length / 2)].p); P.p90.push(pts[Math.floor(pts.length / 10)].p);
    P.ge200.push(pts.filter((x) => x.p >= 200).length);
    P.newBest.push(pts.findIndex((x) => x.c.week === 1) < 5 ? 1 : 0);
    P.top10film.push(seancePts(pool[9].seances) + TOP20_NEW(pool[9].rank));
  }
  console.log(`\n=== Emplacement Pépite (pool à 80 séances de plancher) ===`);
  console.log(`Petites sorties dans le pool : ${Math.round(mean(P.nSmall))} · grandes sorties (toutes semaines) : ${Math.round(mean(P.nBigOld))}`);
  console.log(`Pts de la meilleure pépite : ${Math.round(mean(P.best))} · 10e centile haut : ${Math.round(mean(P.p90))} · médiane : ${Math.round(mean(P.med))} · pépites ≥ 200 pts : ${mean(P.ge200).toFixed(1)}`);
  console.log(`Pour comparaison, le 10e film du pool vaut ${Math.round(mean(P.top10film))} pts (séances + Top 20)`);
  console.log(`Une nouveauté de la semaine est dans le top 5 des pépites : ${Math.round(100 * mean(P.newBest))} % des semaines`);
}
if (process.argv[2] === 'pepite') runPepite();

// Rareté par quota sur chaque vague de ~20 sorties, classée sur l'attente (ici : copies bruitées)
function slateRarity(cohort) {
  const order = [...cohort].sort((a, b) => b.copies0 * Math.exp(0.3 * gauss()) - a.copies0 * Math.exp(0.3 * gauss()));
  order.forEach((f, i) => (f.rarity = i === 0 ? (f.copies0 > 850 ? 'M' : 'L') : i === 1 ? 'E' : i <= 3 ? 'R' : i <= 7 ? 'U' : 'C'));
  return cohort;
}
function makeBigPoolRar(floor = 80) {
  const all = [];
  for (let age = 1; age <= 30; age++) {
    const cohort = [];
    const nBig = 6 + Math.floor(rnd() * 3), nSmall = 11 + Math.floor(rnd() * 4);
    for (let k = 0; k < nBig; k++) cohort.push(makeFilm());
    for (let k = 0; k < nSmall; k++) cohort.push(makeSmallFilm());
    slateRarity(cohort).forEach((f) => all.push({ f, age }));
  }
  return all.map(({ f, age }) => ({ ...f, week: age, ...weekState(f, age) })).filter((c) => c.seances >= floor);
}
// ageWeight : poids de drop d'un film selon sa semaine (tête de gondole)
function pickAged(cands, ageWeight) {
  const w = cands.map((c) => ageWeight(c.week)); const tot = w.reduce((a, b) => a + b, 0);
  let x = rnd() * tot; for (let i = 0; i < cands.length; i++) { x -= w[i]; if (x <= 0) return cands[i]; } return cands[cands.length - 1];
}
function drawBig(pool, ageWeight) {
  let x = rnd(), r = 'C';
  for (const k of RARITIES) { if (x < DROP[k]) { r = k; break; } x -= DROP[k]; }
  let idx = RARITIES.indexOf(r);
  while (idx >= 0) { const cand = pool.filter((c) => c.rarity === RARITIES[idx]); if (cand.length) return pickAged(cand, ageWeight); idx--; }
  return pick(pool);
}
function runBigBoosters() {
  const AGE = { 'Poids égal': () => 1, 'Tête de gondole (S+1 et S1 ×3, S2–S3 ×2)': (w) => (w <= 1 ? 3 : w <= 3 ? 2 : 1) };
  console.log('\n=== Boosters sur ~200 films (vagues de 20, quota de rareté), joueur à 5 × 3/jour + slot nouveauté, 6 jours ===');
  for (const [lab, ageW] of Object.entries(AGE)) {
    const R = { L: [], E: [], R: [], C: [], tierL: [], tierC: [] };
    for (let t = 0; t < 150; t++) {
      const pool = makeBigPoolRar(80).map((c) => ({ ...c, week: c.week + 1 })); // le pool actuel vieillit d'une semaine : les S+1 arrivent
      const fresh = slateRarity(Array.from({ length: 20 }, (_, k) => (k < 7 ? makeFilm() : makeSmallFilm()))).map((f) => ({ ...f, week: 0, isNew: true }));
      const droppable = [...pool, ...fresh];
      R.tierL.push(droppable.filter((c) => c.rarity === 'L').length); R.tierC.push(droppable.filter((c) => c.rarity === 'C').length);
      const own = new Set();
      for (let i = 0; i < 90; i++) own.add((i % 5 === 0 ? drawBig(fresh, () => 1) : drawBig(droppable, ageW)).id);
      const has = (r) => { const f = fresh.filter((c) => c.rarity === r); return f.length ? f.filter((c) => own.has(c.id)).length / f.length : null; };
      for (const r of ['L', 'E', 'R', 'C']) { const v = has(r); if (v !== null) R[r].push(v); }
    }
    console.log(`${lab.padEnd(46)} films L dans le pool : ${Math.round(mean(R.tierL))} · films C : ${Math.round(mean(R.tierC))} · P(nouv. L) ${Math.round(100 * mean(R.L))} % · E ${Math.round(100 * mean(R.E))} % · R ${Math.round(100 * mean(R.R))} % · C ${Math.round(100 * mean(R.C))} %`);
  }
}
if (process.argv[2] === 'bigboosters') runBigBoosters();

// ---------- Formule « jetons × multi » (02/12, après retour de Thibaut) ----------
// Jetons = la vraie performance de chaque film (paliers de séances + Top 20).
// Multi  = 1 + synergies + tous les +multi des cases et stickers des 5 films, puis × les ×multi rares.
// Un petit film porte rarement des jetons, mais son genre, son acteur, sa case et ses stickers
// font monter le multi de TOUTE l'affiche.
const FIN_RATES = [['X', 0.0005], ['G', 0.005], ['P', 0.02], ['F', 0.06]];
const FIN_MULT = { S: { add: 0 }, F: { add: 0.1 }, P: { add: 0.2 }, G: { add: 0.4 }, X: { times: 1.5 } };
// 20 stickers, densité 10 %/carte, répartition 54/26/13/5,4/1,5/0,1 %
const STK = [[0.054, { add: 0.1 }], [0.026, { add: 0.2 }], [0.013, { add: 0.3 }], [0.0054, { add: 0.5 }], [0.0015, { times: 1.5 }], [0.0001, { times: 2 }]];
function rollCopy() {
  let fin = 'S'; for (const [f, p] of FIN_RATES) if (rnd() < p) { fin = f; break; }
  const stk = []; for (const [p, v] of STK) if (rnd() < p && stk.length < 3) stk.push(v);
  return { fin, stk };
}
const copyAdd = (cp) => (FIN_MULT[cp.fin].add || 0) + cp.stk.reduce((a, s) => a + (s.add || 0), 0);
const copyTimes = (cp) => (FIN_MULT[cp.fin].times || 1) * cp.stk.reduce((a, s) => a * (s.times || 1), 1);
const chipsOf = (c) => seancePts(c.seances) + TOP20_NEW(c.rank);
// Synergies en +multi, calibrées pour peser autant que les stickers (comme le « type de main » de Balatro)
const SYN_B = { exception: 1.0, tour_du_monde: 0.8, nuit_us: 0.3, circuit_inde: 0.6, genre_quinte: 1.0, genre_trio: 0.3, marathon: 0.3, express: 0, increvables: 0.5, cycle_acteur: 0.6, double_real: 0.6 };
function synAdd(deck) { const best = {}; for (const s of SYNERGIES) if (s.test(deck)) best[s.fam] = Math.max(best[s.fam] || 0, SYN_B[s.code] ?? s.mult); return Object.values(best).reduce((a, b) => a + b, 0); }
function scoreBalatro(deck) {
  const chips = deck.reduce((a, c) => a + chipsOf(c), 0);
  const multi = (1 + synAdd(deck) + deck.reduce((a, c) => a + copyAdd(c.cp), 0)) * deck.reduce((a, c) => a * copyTimes(c.cp), 1);
  return { total: chips * multi, chips, multi };
}
function bestDeck(cands) {
  let best = { total: -1 };
  const n = cands.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let c = b + 1; c < n; c++) for (let d = c + 1; d < n; d++) for (let e = d + 1; e < n; e++) {
    const deck = [cands[a], cands[b], cands[c], cands[d], cands[e]];
    const s = scoreBalatro(deck); if (s.total > best.total) best = { ...s, deck };
  }
  return best;
}
function runBalatro(weeksOfPlay = 3, players = 40) {
  const pool = makeBigPoolRar(80);
  [...pool].sort((a, b) => b.admissions - a.admissions).forEach((f, i) => (f.rank = i + 1));
  const top5 = [...pool].sort((a, b) => chipsOf(b) - chipsOf(a)).slice(0, 5).map((c) => ({ ...c, cp: { fin: 'S', stk: [] } }));
  const ref = scoreBalatro(top5).total;
  const R = { ratio: [], weak: [], multi: [], chipsShare: [], syn: [] };
  for (let p = 0; p < players; p++) {
    const own = new Map(); // film -> meilleure copie (par multi apporté)
    for (let i = 0; i < 90 * weeksOfPlay; i++) {
      const f = drawBig(pool, (w) => (w <= 1 ? 3 : w <= 3 ? 2 : 1));
      const cp = rollCopy();
      const val = (x) => copyAdd(x) + (copyTimes(x) - 1) * 2;
      if (!own.has(f.id) || val(cp) > val(own.get(f.id).cp)) own.set(f.id, { ...f, cp });
    }
    const all = [...own.values()];
    const byChips = [...all].sort((a, b) => chipsOf(b) - chipsOf(a)).slice(0, 12);
    const byMulti = all.filter((c) => copyAdd(c.cp) > 0 || copyTimes(c.cp) > 1).sort((a, b) => copyAdd(b.cp) + copyTimes(b.cp) - copyAdd(a.cp) - copyTimes(a.cp)).slice(0, 14);
    const cands = [...new Map([...byChips, ...byMulti].map((c) => [c.id, c])).values()];
    const b = bestDeck(cands);
    R.ratio.push(b.total / ref);
    R.weak.push(b.deck.filter((c) => chipsOf(c) <= 90).length);
    R.multi.push(b.multi);
    R.syn.push(synAdd(b.deck));
  }
  console.log(`\n=== Jetons × multi — ${players} joueurs après ${weeksOfPlay} semaines de drops (3 packs/jour), pool ~200 ===`);
  console.log(`Score du meilleur deck / top 5 brut sans case ni sticker : médiane ×${pct(R.ratio, 0.5).toFixed(2)} · p10 ×${pct(R.ratio, 0.1).toFixed(2)} · p90 ×${pct(R.ratio, 0.9).toFixed(2)} · max ×${Math.max(...R.ratio).toFixed(2)}`);
  console.log(`Multi du meilleur deck : médiane ${pct(R.multi, 0.5).toFixed(2)} · p90 ${pct(R.multi, 0.9).toFixed(2)} · dont synergies (médiane) +${pct(R.syn, 0.5).toFixed(2)}`);
  console.log(`Petits films (≤ 90 jetons) dans le meilleur deck : moyenne ${mean(R.weak).toFixed(1)} sur 5 · decks qui en contiennent au moins 1 : ${Math.round(100 * R.weak.filter((x) => x > 0).length / R.weak.length)} %`);
}
if (process.argv[2] === 'balatro') { runBalatro(1); runBalatro(3); runBalatro(6); }
