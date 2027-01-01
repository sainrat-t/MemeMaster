/** node design/blog-erickson/tester_textes.mjs : passe tous les cas, puis rejoue les vraies semaines de test. */
import { readFileSync, writeFileSync } from 'node:fs';
import * as T from './textes.mjs';

const fautes = [], vus = new Set(); let cas = 0;
const PERSONNE = /\b(il|elle|ils|elles|gagnante?|joueu(r|se)|heureu(x|se)|premi[eè]re? joueur)\b/i;
const verifier = (nom, s, max) => { cas++; if (s == null) return; if (/undefined|NaN|\{|null/.test(s)) fautes.push(`${nom} : trou dans « ${s} »`); if (s.length > max) fautes.push(`${nom} : ${s.length} signes « ${s} »`); };

// La une : toutes les combinaisons de faits, avec chaque combo
const codes = [[], ...Object.keys(T.COMBOS).map((c) => [c]), ['combo_inconnu']];
for (const second of [null, 0, 400, 980, 999, 1000]) for (const record of [500, 1000, 90000]) for (const semaines of [1, 12]) for (const serie of [1, 2, 3, 11]) for (const dejaGagne of [false, true]) for (const combos of codes) {
  if (serie > 1 && !dejaGagne) continue;
  const m = []; for (let i = 0; i < 4; i++) { const u = T.une({ score: 1000, second, record, semaines, serie, dejaGagne, combos, ...(i % 2 ? { iles: 15, fois: 3, inscrits: 34 } : {}) }, m); vus.add(u.angle); verifier('titre', u.titre, 40); verifier('une', u.texte, 175); }
}
verifier('relâche', T.une({}).texte, 175); vus.add('relache');
for (const a of T.UNE) if (!vus.has(a.id)) fautes.push(`angle jamais atteint : ${a.id}`);
// Rien sur la personne
for (const s of [...T.UNE, ...Object.values(T.COMBOS)].flatMap((a) => [...a.t, ...a.p])) if (PERSONNE.test(s) && !/Il (fallait|était temps|a suffi|n’y a|restait|passe|revient)/.test(s)) fautes.push(`parle du joueur : « ${s} »`);
// Exploits, ton cinéma, festival
for (const titre of ['Billie', 'Les Aventures extraordinaires de la petite fille au ballon']) for (const boitier of [null, 'Glitch', 'Prismatique']) for (let i = 0; i < 2; i++) verifier('braquage', T.braquage({ titre, boitier, sans: i * 900, total: 1000 }, []), 190);
for (const combos of codes) verifier('indé', T.inde({ combos: [...combos, 'trio_de_genre'] }), 130), verifier('indé', T.inde({ combos }), 130);
for (const rang of [null, 1, 2, 3, 4, 10, 11, 900]) for (const e of [0, 1, 25000]) for (const reconduit of [false, true]) verifier('ton cinéma', T.tonCinema({ rang, score: 100, premier: 100 + e, podium: 100 + e, dixieme: 100 + e, reconduit }), 44);
const suivant = { nom: 'Costume de minuit', reste: 1 };
for (const etat of ['annonce', 'ouvert', 'encours', 'fini']) for (const seances of [0, 1, 4]) for (const rang of [null, 1, 7]) for (const s of [null, suivant]) for (const inscrits of [1, 34, 5000]) for (const jours of [1, 6]) verifier('festival', T.festival({ etat, seances, rang, suivant: s, inscrits, jours, points: 14870, gagnes: 2, rare: 'La Grande Horloge', cadeau: 'le Haut-de-forme de minuit' }), 140);

// Les neuf vraies semaines de la base de test
const V = { 43: [['jeanpipou', 1919]], 44: [['jeanpipou', 2044, 495]], 45: [['jeanpipou', 1638, 451]], 46: [['thibaut_test', 451, 253]], 47: [['jeanpipou', 2379, 605]], 48: [['jeanpipou', 2613, 1111]], 49: [['lea_cinema', 4077, 2925]], 50: [['lea_cinema', 5249, 3630]], 51: [['jeanpipou', 11532, 5792]] };
const C = { 43: ['trio_de_genre', 'les_increvables'], 44: ['trio_de_genre'], 45: ['trio_de_genre'], 46: [], 47: ['trio_de_genre'], 48: ['trio_de_genre'], 49: ['trio_de_genre'], 50: ['seance_express'], 51: ['quinte_de_genre', 'cycle_acteur_3'] };
const memoire = [], gagnants = []; let record = 0; const reelles = [];
for (const [sem, [[qui, score, second = null]]] of Object.entries(V)) {
  let serie = 1; while (gagnants[gagnants.length - serie] === qui) serie++;
  const u = T.une({ score, second, record, semaines: gagnants.length + 1, serie, dejaGagne: gagnants.includes(qui), combos: C[sem], iles: new Set([...gagnants, qui]).size, fois: gagnants.filter((g) => g === qui).length + 1 }, memoire);
  reelles.push({ sem: +sem, qui, ...u }); gagnants.push(qui); record = Math.max(record, score);
}
// La suite, inventée, pour les maquettes du Nouvel An
const suite = {};
for (const [sem, qui, score, second, combos] of [[52, 'lea_cinema', 9240, 7815, ['cycle_acteur_2']], [53, 'lea_cinema', 8900, 7815, ['seance_express']], [1, 'jeanpipou', 8125, 7410, ['tour_du_monde']]]) {
  let serie = 1; while (gagnants[gagnants.length - serie] === qui) serie++;
  suite[sem] = T.une({ score, second, record, semaines: 12, serie, dejaGagne: gagnants.includes(qui), combos, fois: gagnants.filter((g) => g === qui).length + 1 }, memoire); gagnants.push(qui); console.log(sem, qui, suite[sem].angle, suite[sem].titre, '|', suite[sem].texte);
}
const chapeau = { etat: 'ouvert', cadeau: 'le Haut-de-forme de minuit' };
const maquettes = {
  braquage: T.braquage({ titre: 'Billie', boitier: 'Glitch', sans: 4124, total: 11532 }), braquage52: T.braquage({ titre: 'Astérix', boitier: null, sans: 4110, total: 9240 }, ['x']), inde: T.inde({ combos: ['tour_du_monde', 'trio_de_genre'] }), inde52: T.inde({ combos: ['circuit_inde'] }, ['Un petit film, mais un bon score.']),
  ouvert: T.festival(chapeau), encours: T.festival({ etat: 'encours', seances: 2, points: 4870, rang: 7, inscrits: 34, suivant: { nom: 'Machine à confettis', reste: 130 } }),
};
// Les cas courants : les premières victoires et les semaines sans fait marquant, six fois de suite chacune
const base = { score: 6240, second: 4100, record: 11532, semaines: 12, serie: 1, dejaGagne: false, inscrits: 34, combos: [] };
const scores = [[6240, 4100], [5870, 5210], [7015, 6330], [6480, 4950], [5390, 4720], [7260, 5880]], CB = [[], ['trio_de_genre'], [], ['tour_du_monde'], ['trio_de_genre'], []];
const six = (plus) => { const m = []; return scores.map(([score, second], i) => { m.push('angle:x', 'angle:y'); return T.une({ ...base, score, second, combos: CB[i], ...plus(i) }, m); }); };
const premieres = six((i) => ({ iles: 10 + i })), ordinaires = six(() => ({ semaines: 2, combos: [] }));
// Quelques cas rares, pour les voir écrits
const m2 = [], rares = [['Deux cinémas à égalité', { ...base, second: 6240, combos: ['double_real'] }], ['Moins de 3 % d’avance', { ...base, second: 6203, combos: ['nuit_us'] }], ['Troisième victoire de suite', { ...base, serie: 3, dejaGagne: true, combos: ['marathon'] }], ['Personne n’a joué', {}]].map(([nom, f]) => ({ nom, ...T.une(f, m2) }));

// Une année entière : au bout de combien de semaines la même phrase revient-elle ?
const A = JSON.parse(readFileSync(new URL('./prototype/voyage.json', import.meta.url))).semaines; let g = 5; const alea = () => (g = (g * 16807) % 2147483647) / 2147483647;
const CODES = Object.keys(T.COMBOS), an = [], ma = [], vu = { titre: new Map(), texte: new Map() }, mini = { titre: 99, texte: 99 }, compte = {}; let rec = 0;
for (let k = 0; k < A.length; k++) {
  const q = A[k].q, av = an.slice(); let serie = 1; while (av[k - serie] === q) serie++;
  const score = 4000 + Math.round(alea() * 4000), second = Math.round(score * (0.4 + alea() * 0.59)), x = alea(), combos = x < 0.25 ? [] : x < 0.65 ? ['trio_de_genre'] : [CODES[Math.floor(alea() * 11)]];
  const n0 = ma.length, u = T.une({ score, second, record: rec, semaines: k + 1, serie, dejaGagne: av.includes(q), combos, iles: new Set([...av, q]).size, fois: av.filter((z) => z === q).length + 1, inscrits: 60 }, ma);
  const [, t0, p0] = ma.slice(n0); for (const [cle, s] of [['titre', t0], ['texte', p0]]) { if (vu[cle].has(s)) mini[cle] = Math.min(mini[cle], k - vu[cle].get(s)); vu[cle].set(s, k); }
  compte[u.angle] = (compte[u.angle] ?? 0) + 1; an.push(q); rec = Math.max(rec, score); verifier('année', u.texte, 175);
}
console.log('Une année :', compte, `| un titre revient au plus tôt après ${mini.titre} semaines, une phrase après ${mini.texte}`);
writeFileSync(new URL('./textes.json', import.meta.url), JSON.stringify({ reelles, rares, premieres, ordinaires, suite, maquettes }, null, 1));
const n = [...T.UNE, ...Object.values(T.COMBOS)].reduce((s, a) => s + a.t.length + a.p.length, 0);
console.log(`${cas} textes vérifiés, ${n} phrases pour la une, ${fautes.length} faute(s)`); for (const f of [...new Set(fautes)].slice(0, 20)) console.log(' -', f);
for (const r of [...reelles, ...rares, ...premieres, ...ordinaires]) console.log(r.sem ?? r.nom ?? '-', r.qui ?? '', `[${r.angle}]`, r.titre, '|', r.texte);
