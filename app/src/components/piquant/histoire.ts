/**
 * L'histoire des unes, rejouée depuis la première semaine : tous les joueurs lisent le même article,
 * et une phrase ne revient qu'une fois les autres servies. Rien n'est enregistré.
 */
import type { SemainePiquant } from '../../api/types';
import { braquage, inde, une } from './textes';

const annee = (s: SemainePiquant) => s.date.slice(0, 4);

/** L'article de la dernière semaine. */
export function article(semaines: readonly SemainePiquant[]): { titre: string; texte: string } {
  const memoire: string[] = [];
  const gagnants: (string | null)[] = [];
  let record = 0;
  let sortie = { titre: '', texte: '' };
  for (const [i, s] of semaines.entries()) {
    const qui = s.winner?.user_id ?? null;
    if (!qui || s.score == null) {
      sortie = une(null);
    } else {
      let serie = 1;
      while (gagnants[i - serie] === qui) serie++;
      const cetteAnnee = semaines.slice(0, i + 1).filter((x) => annee(x) === annee(s) && x.winner).map((x) => x.winner!.user_id);
      sortie = une(
        {
          score: s.score, second: s.second, record, semaines: i + 1, serie, dejaGagne: gagnants.includes(qui), combos: s.combos,
          iles: new Set(cetteAnnee).size, fois: cetteAnnee.filter((x) => x === qui).length, inscrits: s.players,
        },
        memoire,
      );
      record = Math.max(record, s.score);
    }
    gagnants.push(qui);
  }
  return sortie;
}

/** Les exploits des semaines d'avant ne sont pas connus : on avance d'une phrase par semaine publiée. */
function tour(fois: number, f: (memoire: string[]) => string): string {
  const memoire: string[] = [];
  let s = f(memoire);
  for (let i = 1; i < fois; i++) s = f(memoire);
  return s;
}
export const texteBraquage = (e: Parameters<typeof braquage>[0], semaines: number) => tour(semaines, (m) => braquage(e, m));
export const texteInde = (combos: string[], semaines: number) => tour(semaines, (m) => inde(combos, m));

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function jour(date: string, court = false): string {
  const [, m, j] = date.split('-').map(Number);
  return `${j === 1 ? '1er' : j}\u00a0${(court ? COURT : MOIS)[m - 1]}`;
}
