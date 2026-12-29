/**
 * La séance sur une ligne de temps : `etatA(t)` donne tout l'écran à l'instant `t`, donc on peut sauter,
 * accélérer ou passer sans rien perdre. Les sons et les étincelles sont à part : ils ne jouent qu'en avançant.
 */
import type { SlotBreakdownOut } from '../../api/playtestApi';
import { sound } from '../../poc/sound.js';
import { effetEnSeance } from '../cassette/apports';
import type { Effets } from './effets';
import { cumuler, ecrirePartition, type ScoreSemaine, type Temps } from './partition';

export type Humeur = 'bravo' | 'fete' | 'oh';

export interface StickerEnVol {
  code: string;
  param: string | null;
  /** Place de départ sur la cassette. */
  rang: number;
  sur: number;
  /** 0 : sur la cassette ; 1 : en grand sur l'écran. */
  u: number;
  rot: number;
  tour: number;
  tremble: number;
  gris: number;
}

export interface Etat {
  cam: number;
  vit: number;
  salle: number;
  mode: 'film' | 'sticker';
  titre: string;
  effet: string;
  tag: string;
  ton: 'neutre' | 'oui' | 'non';
  pt: number;
  jetons: number;
  multi: number;
  pj: number;
  pm: number;
  /** Stickers absents de leur cassette, ou ratés, par `salle:place`. */
  stickers: Record<string, 'parti' | 'rate' | ''>;
  vol: StickerEnVol | null;
  gain: { texte: string; genre: 'jetons' | 'multi'; u: number } | null;
  brille: number;
  claque: number;
  zoom: number;
  allumees: number[];
  motifs: Record<number, string>;
  fil: number;
  eteint: boolean;
  complices: string[];
  combo: { titre: string; detail: string; u: number } | null;
  silence: boolean;
  cible: number | null;
  charge: number;
  fois: { texte: string; e: number; o: number } | null;
  choc: number;
  finale: number;
  duel: number;
  compte: boolean;
  total: number;
  feu: boolean;
  humeur: [Humeur, number] | null;
  /** Un ami de la rangée vient d'être dépassé. */
  depasse: [id: string, t: number] | null;
  /** Salles dont le public se lève, et depuis quand. */
  vivats: [number[], number] | null;
  noms: number;
  /** 0 : devant les cinq portes ; 1 : assis dans la première salle. */
  entree: number;
}

/** Ce que les sons et les étincelles ont besoin de viser. */
export interface Regie {
  effets: Effets | null;
  ou(quoi: 'jetons' | 'multi' | 'score' | 'combo' | 'fois' | 'cassette' | `borne-${number}`): DOMRect | null;
}

export interface Chronologie {
  fin: number;
  /** Débuts de temps : un toucher saute au suivant. */
  reperes: number[];
  etatA(t: number): Etat;
  signaux: { a: number; f: (r: Regie) => void }[];
  /** Stickers expliqués pendant la séance. */
  codes: string[];
}

interface Options {
  score: ScoreSemaine;
  slots: SlotBreakdownOut[];
  bornes: { id: string; score: number }[];
  /** Score à dépasser pour que le feu prenne, 0 s'il n'y en a pas. */
  cible: number;
  /** Nombre de séances où chaque sticker a déjà été expliqué : plus il est connu, moins il reste à l'écran. */
  connus: Readonly<Record<string, number>>;
  reduit: boolean;
}

export const borner = (x: number) => Math.max(0, Math.min(1, x));
export const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export const rebond = (u: number) => 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2;
/** Traversée du hall jusqu'au fauteuil. */
export const ENTREE = 2000;
/** Temps de lecture d'un sticker, à la 1re, 2e, 3e séance où on le voit, puis toutes les suivantes. */
const LECTURE = [1250, 900, 650, 420];
const doux = (u: number) => u * u * (3 - 2 * u);
const sortie = (u: number) => 1 - (1 - u) ** 3;
/** Départ franc, freinage qui dépasse un peu l'écran suivant puis revient. */
const freine = (u: number) => (u < 0.76 ? 1.03 * doux(u / 0.76) : mix(1.03, 1, doux((u - 0.76) / 0.24)));

export const parametre = (raison: string) => raison.match(/\(([^)\d]+)\)/)?.[1] ?? null;

const depart = (salle: number): Etat => ({
  cam: salle, vit: 0, salle, mode: 'film', titre: '', effet: '', tag: `Salle ${salle + 1}`, ton: 'neutre', pt: 1, jetons: 0, multi: 1, pj: 0, pm: 0, stickers: {}, vol: null, gain: null, brille: 0, claque: 0,
  zoom: 0, allumees: [], motifs: {}, fil: 0, eteint: false, complices: [], combo: null, silence: false, cible: null, charge: 0, fois: null, choc: 0, finale: 0, duel: 0, compte: false, total: 0, feu: false,
  humeur: null, depasse: null, vivats: null, noms: 1, entree: 0,
});

export function ecrireChronologie({ score, slots, bornes, cible, connus, reduit }: Options): Chronologie {
  const partition = ecrirePartition(score);
  const cumuls = cumuler(partition);
  const clips: { a: number; b: number; f: (S: Etat, u: number) => void }[] = [];
  const signaux: Chronologie['signaux'] = [];
  const reperes: number[] = [];
  const codes = new Set<string>();
  const premiere = (slots[0]?.room_number ?? 1) - 1;
  let T = 0;
  let notes = 0;

  const joue = (a: number, d: number, f: (S: Etat, u: number) => void) => clips.push({ a, b: a + Math.max(1, d), f });
  const signal = (a: number, f: (r: Regie) => void) => signaux.push({ a, f });
  const repere = () => reperes.push(T);
  const secousse = (a: number, force: number) => !reduit && joue(a, 480, (S, u) => { S.choc = (1 - u) * force; });
  const compte = (a: number, i: number) => {
    const [de, vers] = [cumuls[i - 1] ?? { jetons: 0, multi: 1 }, cumuls[i]];
    if (de.jetons !== vers.jetons) joue(a, 260, (S, u) => { S.jetons = mix(de.jetons, vers.jetons, sortie(u)); S.pj = Math.sin(u * Math.PI); });
    if (de.multi !== vers.multi) joue(a, 260, (S, u) => { S.multi = mix(de.multi, vers.multi, sortie(u)); S.pm = Math.sin(u * Math.PI); });
  };
  const gagne = (a: number, x: Temps, i: number, source: 'cassette' | 'combo') => {
    const genre = x.jetons ? 'jetons' : 'multi';
    const note = notes++;
    joue(a, 620, (S, u) => { S.gain = u < 1 ? { texte: x.gain ?? '', genre, u } : null; });
    signal(a, ({ effets, ou }) => {
      if (x.jetons) sound.scoreJeton(note % 9);
      else sound.scoreMulti(note % 9);
      const [de, vers] = [ou(source), ou(genre)];
      if (!de || !vers) return;
      effets?.eclat(de, genre, 10);
      effets?.voler(de, vers, genre, 6);
    });
    compte(a + 330, i);
  };
  const vivat = (a: number, salles: number[], d: number) => {
    joue(a, d, (S, u) => { S.vivats = u < 1 ? [salles, a] : null; });
  };

  /** Dans une salle, la rangée du joueur se lève avec le public ; elle danse sur les très gros coups. */
  const joie = (a: number, s: number, x: Temps) => {
    const grosCoup = x.jetons >= 300;
    const d = grosCoup ? 1300 : 950;
    vivat(a, [s], d);
    joue(a, d, (S, u) => { S.humeur = u < 1 ? [grosCoup ? 'fete' : 'bravo', a] : null; });
  };

  // ---- Des cinq portes à la première salle
  joue(0, reduit ? 1 : ENTREE, (S, u) => { S.entree = u; });
  if (!reduit) signal(ENTREE * 0.5, () => sound.seanceRecul());
  T = reduit ? 60 : ENTREE;
  joue(T + 1400, 300, (S, u) => { S.noms = 1 - u; });

  // ---- Salle par salle
  let i = 0;
  let cam = premiere;
  for (; i < partition.length && !['combo', 'silence'].includes(partition[i].sorte); i++) {
    const x = partition[i];
    const s = x.salles[0] - 1;
    const slot = slots.find((sl) => sl.room_number === s + 1)!;
    repere();
    if (x.sorte === 'film') {
      if (s !== cam) {
        const de = cam;
        const trajet = reduit ? 1 : 440 * (1 + 0.35 * (s - de - 1));
        joue(T, trajet, (S, u) => { S.cam = mix(de, s, freine(u)); S.vit = u < 1 ? Math.sin(borner(u / 0.8) * Math.PI) : 0; });
        signal(T, () => sound.seanceTrajet(trajet / 1000));
        signal(T + trajet * 0.76, () => sound.seanceFreine());
        T += trajet + 60;
        cam = s;
      }
      joue(T, 1, (S) => { S.salle = s; S.mode = 'film'; S.tag = slot.is_dead ? x.detail ?? '' : `Salle ${s + 1}`; S.ton = slot.is_dead ? 'non' : 'neutre'; });
      if (slot.is_dead) {
        const t0 = T;
        joue(T, 1000, (S, u) => { S.humeur = u < 1 ? ['oh', t0] : null; });
        signal(T, () => sound.scoreRate());
        T += 700;
      }
      T += 600;
    } else if (x.sticker == null) {
      joue(T, 160, (S, u) => { S.tag = x.titre; S.ton = 'oui'; S.pt = u; });
      if (x.plus) joue(T, 480, (S, u) => { S.brille = u; });
      if (x.jetons >= 150) joie(T + 200, s, x);
      gagne(T + 200, x, i, 'cassette');
      T += 620;
    } else {
      const st = slot.stickers[x.sticker];
      const { sticker: rang } = x;
      const cle = `${s}:${rang}`;
      const param = parametre(st.reason);
      const pari = x.sorte === 'question';
      const reponse = pari ? partition[++i] : x;
      const lire = (code: string) => {
        const vues = (connus[code] ?? 0) + (codes.has(code) ? 1 : 0);
        codes.add(code);
        return LECTURE[Math.min(vues, LECTURE.length - 1)];
      };
      // Il se décolle et monte sur l'écran
      joue(T, 420, (S, u) => {
        S.stickers = { ...S.stickers, [cle]: 'parti' };
        S.vol = { code: st.code, param: st.copied_code ? null : param, rang, sur: slot.stickers.length, u: sortie(u), rot: Math.sin(u * Math.PI) * -16, tour: 1, tremble: 0, gris: 0 };
        S.mode = 'sticker'; S.tag = ''; S.titre = st.name; S.effet = effetEnSeance(st.code, st.copied_code ? null : param); S.pt = borner(u * 1.4 - 0.4);
      });
      signal(T, () => sound.seanceDecolle());
      T += 420 + lire(st.code);
      if (st.copied_code) {
        const copie = st.copied_code;
        joue(T, 360, (S, u) => {
          if (S.vol) S.vol.tour = Math.abs(Math.cos(u * Math.PI));
          if (u > 0.5 && S.vol) { S.vol.code = copie; S.vol.param = param; S.titre = `Copie ${st.copied_name ?? ''}`; S.effet = effetEnSeance(copie, param); }
        });
        signal(T + 180, () => sound.scoreMulti(2));
        T += 360 + lire(copie);
      }
      const rate = reponse.sorte === 'rate';
      if (pari) {
        joue(T, 420, (S, u) => { if (S.vol) S.vol.tremble = u < 1 && !reduit ? u : 0; });
        signal(T, () => sound.scoreSuspense(0.42));
        T += 420;
      }
      if (pari || rate) {
        const t0 = T;
        joue(T, 200, (S, u) => { S.effet = ''; S.tag = reponse.jetons ? `${reponse.gain} jetons repris` : reponse.detail ?? ''; S.ton = rate ? 'non' : 'oui'; S.pt = u; });
        if (rate) {
          joue(T, 300, (S, u) => { if (S.vol) S.vol.gris = u; S.humeur = ['oh', t0]; });
          signal(T, () => sound.scoreRate());
        }
        T += 560;
      }
      if (rate) {
        joue(T, 520, (S, u) => { if (S.vol) { S.vol.u = 1 - u * u; S.vol.rot = u * 34; } if (u === 1) { S.vol = null; S.humeur = null; S.stickers = { ...S.stickers, [cle]: 'rate' }; } });
        T += 620;
      } else {
        joue(T, 260, (S, u) => { if (S.vol) { S.vol.u = 1 - u ** 3; S.vol.rot = 0; } if (u === 1) { S.vol = null; S.stickers = { ...S.stickers, [cle]: '' }; } });
        joue(T + 260, 240, (S, u) => { S.claque = Math.sin(u * Math.PI); });
        signal(T + 250, () => sound.seanceRecolle());
        T += 300;
        if (reponse.jetons || reponse.plus) {
          gagne(T, reponse, i, 'cassette');
          joie(T, s, reponse);
          T += 600;
        } else T += 240;
      }
      joue(T, 1, (S) => { S.mode = 'film'; S.tag = ''; });
    }
  }

  // ---- Le cinéma en coupe : combos, puis ×multi
  if (i < partition.length) {
    repere();
    joue(T, reduit ? 1 : 950, (S, u) => { S.zoom = doux(u); });
    signal(T, () => sound.seanceRecul());
    T += 1000;
  }
  for (; i < partition.length; i++) {
    const x = partition[i];
    const salles = x.salles.map((n) => n - 1);
    repere();
    const t0 = T;
    if (x.sorte === 'combo') {
      joue(T, 1, (S) => { S.allumees = []; S.motifs = x.motifs ?? {}; S.fil = 0; S.eteint = true; S.combo = null; S.complices = []; });
      T += 250;
      salles.forEach((s, j) => {
        joue(T, 1, (S) => { S.allumees = [...S.allumees, s]; S.complices = [...S.complices, ...(x.complices ?? []).filter((c) => Number(c.split(':')[0]) === s + 1)]; });
        signal(T, () => sound.scoreJeton(j * 2));
        T += 230;
      });
      T += 420;
      joue(T, 380, (S, u) => { S.fil = doux(u); });
      T += 380;
      const t1 = T;
      joue(T, 260, (S, u) => { S.combo = { titre: x.titre, detail: x.detail ?? '', u: rebond(u) }; S.humeur = ['bravo', t1]; });
      signal(T, ({ effets, ou }) => {
        sound.scoreCombo(salles.length);
        const r = ou('combo');
        if (r) effets?.eclat(r, 'or', 26);
      });
      gagne(T + 420, x, i, 'combo');
      vivat(T, salles, 1450);
      T += 1500;
      joue(T, 1, (S) => { S.humeur = null; S.fil = 0; });
    } else if (x.sorte === 'silence') {
      joue(T, 1, (S) => {
        S.allumees = []; S.eteint = true; S.cible = salles[0]; S.silence = true; S.combo = { titre: x.titre, detail: 'Multiplie tout ton multi', u: 1 };
        S.complices = x.sticker != null ? [`${salles[0] + 1}:${x.sticker}`] : [];
      });
      joue(T, 1100, (S, u) => { S.charge = u; });
      signal(T + 200, () => sound.scoreAspire(0.9));
      T += 1100;
    } else {
      joue(T, 200, (S, u) => { S.fois = { texte: x.gain ?? '', e: mix(3, 1, sortie(u)), o: 1 }; S.silence = false; S.eteint = false; S.charge = 0; S.complices = []; S.humeur = ['fete', t0]; });
      secousse(T, 1);
      joue(T + 1050, 300, (S, u) => { S.fois = u < 1 ? { texte: x.gain ?? '', e: 1 + u * 0.3, o: 1 - u } : null; });
      signal(T, ({ effets, ou }) => {
        sound.scoreImpact();
        effets?.popcorn(80);
        const r = ou('fois');
        if (r) effets?.eclat(r, 'or', 40);
      });
      vivat(T, [0, 1, 2, 3, 4], 1400);
      compte(T + 80, i);
      T += 1450;
    }
  }

  // ---- Jetons contre multi, puis le score dépasse les repères un par un
  repere();
  const total = score.final_score;
  joue(T, reduit ? 1 : 600, (S, u) => { S.finale = doux(u); S.humeur = null; S.vivats = null; S.combo = null; S.cible = null; S.jetons = score.total_chips; S.multi = score.total_multi; });
  T += 800;
  joue(T, 320, (S, u) => { S.duel = u * u; });
  T += 320;
  joue(T, 1, (S) => { S.compte = true; });
  signal(T, ({ effets, ou }) => {
    sound.scoreImpact();
    const r = ou('score');
    if (r) effets?.eclat(r, 'or', 30);
  });
  secousse(T, 0.7);
  T += 200;
  repere();
  const duree = bornes.length ? 2600 : 1700;
  const debut = T;
  joue(T, duree, (S, u) => { S.total = u === 1 ? total : total * (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2); });
  /** L'instant où le compteur passe `v`. */
  const quand = (v: number) => {
    const u = v / total;
    return debut + duree * (u < 0.5 ? Math.sqrt(u / 2) : 1 - Math.sqrt((1 - u) / 2));
  };
  for (let j = 0; j < 46; j++) signal(debut + (j / 46) * duree, () => sound.scoreTic(j / 46));
  bornes.forEach((b, j) => {
    if (b.score >= total) return;
    const a = quand(b.score);
    signal(a, ({ effets, ou }) => {
      sound.scoreDepasse(j);
      const r = ou(`borne-${j}`);
      if (r) effets?.eclat(r, 'or', 12);
    });
    if (b.id !== 'record') joue(a, 700, (S, u) => { S.depasse = u < 1 ? [b.id, a] : null; });
  });
  const bat = cible > 0 && total > cible;
  if (bat) joue(quand(cible), 1, (S) => { S.feu = true; });
  T += duree;
  const fin = T;
  joue(T, 4200, (S, u) => { S.humeur = u < 1 ? [bat ? 'fete' : 'bravo', fin] : null; S.vivats = u < 1 ? [[0, 1, 2, 3, 4], fin] : null; });

  clips.sort((a, b) => a.a - b.a);
  signaux.sort((a, b) => a.a - b.a);
  return {
    fin,
    reperes,
    signaux,
    codes: [...codes],
    etatA(t) {
      const S = depart(premiere);
      for (const c of clips) {
        if (c.a > t) break;
        c.f(S, borner((t - c.a) / (c.b - c.a)));
      }
      return S;
    },
  };
}
