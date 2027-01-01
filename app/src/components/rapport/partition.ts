/**
 * La partition du Tape Report : le score du serveur, découpé en temps joués un par un.
 * Chaque gain garde sa source (salle, sticker, boîtier, combo) pour sortir de l'objet qui le produit.
 * Rien n'est recalculé ici : à la fin, les totaux affichés sont ceux du serveur.
 */
import type { SlotBreakdownOut, StickerEvalOut, WeeklyTapeReportResponse } from '../../api/playtestApi';
import { resolveGenre } from '../../poc/cinemaMeta.js';

export type ScoreSemaine = NonNullable<WeeklyTapeReportResponse['lineup_score']>;

export type SorteTemps = 'film' | 'jetons' | 'question' | 'rate' | 'multi' | 'trait' | 'combo' | 'silence' | 'fois';

export interface Temps {
  sorte: SorteTemps;
  /** Salles concernées : une seule, ou celles d'un combo. */
  salles: number[];
  /** Place du sticker sur sa cassette ; absent si le gain vient du film ou du boîtier. */
  sticker?: number;
  /** Combo : ce que chaque film a en commun, affiché dans sa salle avant le nom du combo. */
  motifs?: Record<number, string>;
  /** Stickers qui ont rendu un combo possible, en `salle:place`. */
  complices?: string[];
  /** Les deux lignes projetées à l'écran. */
  titre: string;
  detail?: string;
  gain?: string;
  jetons: number;
  plus: number;
  fois: number;
}

const virgule = (n: number) => String(Number(n.toFixed(2))).replace('.', ',');
const entier = (n: number) => Math.round(n).toLocaleString('fr-FR');
const ieme = (n: number) => (n === 1 ? '1er' : `${n}e`);

/** Le combo que chaque surcharge peut aider. */
const AIDE: Record<string, RegExp> = {
  visa_cnc: /exception/,
  version_us: /us/,
  passeport: /monde/,
  frisson: /genre/,
  label_art_essai: /ind/,
  director_cut: /marathon/,
  prime_time: /express/,
  marquee_cameo: /acteur/,
  cyanotype_auteur: /real/,
};

const TRAITS: Record<string, string> = {
  visa_cnc: 'Compte aussi comme français',
  version_us: 'Compte aussi comme américain',
  passeport: 'Un pays de plus',
  frisson: 'Compte aussi comme horreur',
  label_art_essai: 'Compte aussi comme petite sortie',
  director_cut: '45 min de plus',
  prime_time: '45 min de moins',
  marquee_cameo: 'Un acteur de plus au casting',
  cyanotype_auteur: 'Un cinéaste de plus',
};

/** La condition d'un pari en question, et sa réponse avec le vrai chiffre. */
function pari(code: string, sl: SlotBreakdownOut, raison: string): { question: string; reponse: string } {
  const rang = sl.rank != null ? `${ieme(sl.rank)} du box-office` : 'Hors du Top 20';
  const [a, b] = [...raison.matchAll(/\((\d+)\)/g)].map((m) => Number(m[1]));
  switch (code) {
    case 'premiere_seance':
      return { question: 'Semaine de sortie ?', reponse: `Semaine ${sl.week_number}` };
    case 'prolongation':
      return { question: 'Mieux que la semaine d’avant ?', reponse: a != null && b != null ? `${entier(a)} contre ${entier(b)}` : 'Pas de chiffre la semaine d’avant' };
    case 'seance_privee':
      return { question: 'Presque seul à l’avoir programmé ?', reponse: raison.replace(/\s*\(.*$/, '') };
    case 'file_attente': {
      const m = raison.match(/#(\d+).*\((\d+)/);
      return { question: 'Dans les 3 plus programmés ?', reponse: m ? `${ieme(Number(m[1]))}, avec ${m[2]} joueur${m[2] === '1' ? '' : 's'}` : raison };
    }
    case 'ventre_mou':
      return { question: 'Entre la 11e et la 20e place ?', reponse: rang };
    case 'echo':
      return { question: 'Déjà en salle la semaine d’avant ?', reponse: `Semaine ${sl.week_number}` };
    case 'increvable':
      return { question: 'En salle depuis 3 semaines ?', reponse: `Semaine ${sl.week_number}` };
    case 'plaisir_coupable':
      return { question: 'Hors du Top 10 ?', reponse: /epic|legendary|mythic|iconic/i.test(sl.rarity_at_pull) ? `${rang}, semaine ${sl.week_number}` : `Tirée ${majuscule(sl.rarity_at_pull)}` };
    case 'outsider':
      return { question: 'Common ou Uncommon dans le Top 20 ?', reponse: /common/i.test(sl.rarity_at_pull) ? rang : `Tirée ${majuscule(sl.rarity_at_pull)}` };
    default:
      return { question: 'Pari…', reponse: raison };
  }
}

const majuscule = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

function detailCombo(detail: string): string {
  const genre = detail.match(/^(\d+) films? ([A-Z]{2,3})\b/);
  if (genre) return `${genre[1]} films · ${resolveGenre(genre[2])?.name ?? genre[2]}`;
  return detail.replace(/\((\d)\+? films\)/, '· $1 films');
}

/** La raison d'un combo, telle qu'on la lit dans une salle : quelques mots. */
function motifCombo(code: string, detail: string, sl: SlotBreakdownOut | undefined): string {
  if (/genre/.test(code)) return resolveGenre(detail.match(/films? ([A-Z]{2,3})\b/)?.[1] ?? '')?.name ?? 'Même genre';
  if (/acteur|real/.test(code)) return detail.replace(/\s*\(.*$/, '');
  if (/exception/.test(code)) return 'Français';
  if (/nuit_us/.test(code)) return 'Américain';
  if (/monde/.test(code)) return 'Un pays de plus';
  if (/inde/.test(code)) return 'Petite sortie';
  if (/increvables/.test(code)) return `Semaine ${sl?.week_number ?? ''}`.trim();
  if (/marathon|express/.test(code)) return 'Sa durée';
  return 'En commun';
}

/** Le code réellement joué : celui que le Lama a copié, sinon le sien. */
const codeJoue = (st: StickerEvalOut) => st.copied_code ?? st.code;

export function ecrirePartition(score: ScoreSemaine): Temps[] {
  const t: Temps[] = [];
  const foisEnDernier: Temps[] = [];
  const pose = (x: Partial<Temps> & Pick<Temps, 'sorte' | 'salles' | 'titre'>, dans = t) => dans.push({ jetons: 0, plus: 0, fois: 1, ...x });
  const mesure = score.metric_used === 'seances' ? 'séances' : 'entrées';
  const slots = [...score.breakdown.slots].sort((a, b) => a.room_number - b.room_number);

  for (const sl of slots) {
    const salles = [sl.room_number];
    pose({ sorte: 'film', salles, titre: sl.title, detail: sl.is_dead ? sl.dead_reason ?? 'Pas à l’affiche' : `Salle ${sl.room_number}` });
    if (sl.is_dead) continue;

    pose({ sorte: 'jetons', salles, jetons: sl.metric_chips, gain: `+${sl.metric_chips}`, titre: sl.metric_value != null ? `${entier(sl.metric_value)} ${mesure}` : 'Hors classement' });
    if (sl.top20_chips > 0) {
      const titre = sl.immunite_floor_applied ? 'Laissez-passer' : `${ieme(sl.rank ?? 20)} du box-office`;
      pose({ sorte: 'jetons', salles, jetons: sl.top20_chips, gain: `+${sl.top20_chips}`, titre });
    }
    if (sl.case_multi_add > 0) {
      pose({ sorte: 'multi', salles, plus: sl.case_multi_add, gain: `+${virgule(sl.case_multi_add)}`, titre: `Boîtier ${sl.case_display_name}` });
    }
    if (sl.case_multi_times > 1) {
      pose({ sorte: 'silence', salles, titre: `Boîtier ${sl.case_display_name}` }, foisEnDernier);
      pose({ sorte: 'fois', salles, fois: sl.case_multi_times, gain: `×${virgule(sl.case_multi_times)}`, titre: `Boîtier ${sl.case_display_name}` }, foisEnDernier);
    }

    sl.stickers.forEach((st, sticker) => {
      const code = codeJoue(st);
      const nom = st.copied_name ? `${st.name} : ${st.copied_name}` : st.name;
      const deja = { salles, sticker, titre: nom };
      if (st.family === 'pari' || (st.copied_code && !TRAITS[code] && !/^(ticket_stub|copie_zero|immunite_cut)$/.test(code))) {
        const { question, reponse } = pari(code, sl, st.reason);
        pose({ ...deja, sorte: 'question', detail: question });
        if (!st.triggered) pose({ ...deja, sorte: 'rate', detail: reponse, gain: 'Raté' });
        else if (st.chips_add > 0) pose({ ...deja, sorte: 'jetons', detail: 'Repris de la semaine d’avant', jetons: st.chips_add, gain: `+${st.chips_add}` });
        else pose({ ...deja, sorte: 'multi', detail: reponse, plus: st.multi_add, gain: `+${virgule(st.multi_add)}` });
      } else if (st.multi_times > 1) {
        pose({ ...deja, sorte: 'silence' }, foisEnDernier);
        pose({ ...deja, sorte: 'fois', fois: st.multi_times, gain: `×${virgule(st.multi_times)}` }, foisEnDernier);
      } else if (st.multi_add > 0) {
        pose({ ...deja, sorte: 'multi', plus: st.multi_add, gain: `+${virgule(st.multi_add)}` });
      } else if (st.triggered && TRAITS[code]) {
        const qui = st.reason.match(/\(([^)]+)\)/)?.[1];
        pose({ ...deja, sorte: 'trait', detail: qui ? (code === 'marquee_cameo' ? `${qui} entre au casting` : `Réalisé aussi par ${qui}`) : TRAITS[code] });
      } else {
        pose({ ...deja, sorte: 'rate', detail: 'Rien à copier', gain: 'Raté' });
      }
    });
  }

  // Les combos du plus petit au plus gros, puis les ×multi
  for (const c of [...score.combos].sort((a, b) => a.multi_add - b.multi_add)) {
    const complices = slots
      .filter((sl) => c.surcharges_used > 0 && c.room_numbers.includes(sl.room_number))
      .flatMap((sl) => sl.stickers.map((st, i) => (st.code === 'carte_blanche' || AIDE[codeJoue(st)]?.test(c.code) ? `${sl.room_number}:${i}` : '')))
      .filter(Boolean);
    pose({ sorte: 'combo', salles: c.room_numbers, complices, motifs: Object.fromEntries(c.room_numbers.map((n) => [n, motifCombo(c.code, c.detail, slots.find((x) => x.room_number === n))])), titre: c.display_name.replace(/ \(×\d\)$/, ''), detail: detailCombo(c.detail), plus: c.multi_add, gain: `+${virgule(c.multi_add)}` });
  }
  return [...t, ...foisEnDernier];
}

export interface Cumul {
  jetons: number;
  multi: number;
}

/** Ce que montrent les deux compteurs après chaque temps. */
export function cumuler(partition: Temps[]): Cumul[] {
  let [jetons, plus, fois] = [0, 1, 1];
  return partition.map((t) => {
    jetons += t.jetons;
    plus += t.plus;
    fois *= t.fois;
    return { jetons, multi: Number((plus * fois).toFixed(4)) };
  });
}

export interface Coup {
  cle: string;
  nom: string;
  /** Pourquoi ces points, en une phrase. */
  raison: string;
  /** Points perdus sans lui, tout le reste étant égal. */
  points: number;
  /** Ce qu'on montre : la cassette du boîtier, le sticker, ou les films du combo. */
  objet: { sorte: 'boitier' | 'combo'; slots: SlotBreakdownOut[] } | { sorte: 'sticker'; sticker: StickerEvalOut };
}

/** Ce que les films d'un combo ont en commun, à lire après « grâce à ». */
function liensCombo(code: string, detail: string, films: SlotBreakdownOut[]): string {
  const n = films.length;
  const nom = detail.replace(/\s*\(.*$/, '');
  if (/genre/.test(code)) return `${n} films du genre ${resolveGenre(detail.match(/films? ([A-Z]{2,3})\b/)?.[1] ?? '')?.name ?? 'commun'}`;
  if (/acteur/.test(code)) return `${n} films avec ${nom}`;
  if (/real/.test(code)) return `${n} films de ${nom}`;
  if (/exception/.test(code)) return `${n} films français`;
  if (/nuit_us/.test(code)) return `${n} films américains`;
  if (/monde/.test(code)) return `${n} films de pays différents`;
  if (/inde/.test(code)) return `${n} petites sorties`;
  if (/increvables/.test(code)) return `${n} films à l’affiche depuis longtemps`;
  if (/marathon/.test(code)) return `une programmation de ${detail.match(/^\d+/)?.[0] ?? ''} minutes`;
  if (/express/.test(code)) return `une programmation de ${detail.match(/^\d+/)?.[0] ?? ''} minutes seulement`;
  return `${n} films réunis`;
}

/** Ce que chaque combo, sticker et boîtier a rapporté, converti en points. */
export function meilleursCoups(score: ScoreSemaine, combien = 3): Coup[] {
  const { total_chips: jetons, times_multi: fois, total_multi: multi, final_score: total } = score;
  const { slots } = score.breakdown;
  const parPlus = (m: number) => Math.round(jetons * m * fois);
  const parFois = (m: number) => Math.round(total - total / m);
  const coups: Coup[] = score.combos.map((c) => {
    const films = slots.filter((sl) => c.room_numbers.includes(sl.room_number));
    return {
      cle: c.code, nom: c.display_name.replace(/\s*\(×\d\)$/, ''), raison: `Multi +${virgule(c.multi_add)} grâce à ${liensCombo(c.code, c.detail, films)}`,
      points: parPlus(c.multi_add), objet: { sorte: 'combo', slots: films },
    };
  });
  for (const sl of slots) {
    const boitier = (gain: string, points: number): Coup => ({
      cle: `b${sl.room_number}${gain}`, nom: `Boîtier ${sl.case_display_name}`, raison: `Multi ${gain} grâce au boîtier du film ${sl.title}`, points, objet: { sorte: 'boitier', slots: [sl] },
    });
    if (sl.case_multi_add > 0) coups.push(boitier(`+${virgule(sl.case_multi_add)}`, parPlus(sl.case_multi_add)));
    if (sl.case_multi_times > 1) coups.push(boitier(`×${virgule(sl.case_multi_times)}`, parFois(sl.case_multi_times)));
    sl.stickers.forEach((st, i) => {
      const sticker = (gain: string, points: number): Coup => ({
        cle: `s${sl.room_number}-${i}${gain}`, nom: st.name, raison: `${gain} grâce au sticker posé sur ${sl.title}`, points, objet: { sorte: 'sticker', sticker: st },
      });
      if (st.multi_add > 0) coups.push(sticker(`Multi +${virgule(st.multi_add)}`, parPlus(st.multi_add)));
      if (st.multi_times > 1) coups.push(sticker(`Multi ×${virgule(st.multi_times)}`, parFois(st.multi_times)));
      if (st.chips_add > 0) coups.push(sticker(`+${entier(st.chips_add)} jetons`, Math.round(st.chips_add * multi)));
    });
  }
  return coups.sort((a, b) => b.points - a.points).slice(0, combien);
}
