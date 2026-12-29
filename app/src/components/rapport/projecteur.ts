/** Met l'écran de la séance dans un état donné. React pose les éléments (`data-p`), ce fichier ne fait que les bouger. */
import type { Foule } from '../../monde/foule';
import { TEINTES } from '../../monde/interieurs';
import type { RangeeVivante, Tenue } from '../../monde/rangee';
import { GRANDE_SALLE } from '../../monde/seance';
import type { Boite } from '../../monde/vues';
import { formatEntierFr } from '../../ui';
import { borner, mix, rebond, type Etat } from './chronologie';

/** Une salle et le mur qui la sépare de la suivante, en unités de la scène (390 × 844). */
export const PAS_SALLE = 539;
const COUPE = { ech: 0.219, x0: 45, pas: 75, y: 196 };
const CASSETTE_Y = 654;
const GRAND = { y: 216, l: 230, h: 122 };

export const multiFr = (m: number) => `×${String(Number(m.toFixed(2))).replace('.', ',')}`;

export interface Decor {
  titres: Record<number, string>;
  /** Image et taille d'un sticker. */
  sticker(code: string, param: string | null): { src: string; l: number; h: number } | null;
  rangee: string[];
  /** Le trio en 3D, absent sans WebGL. */
  trio(): RangeeVivante | null;
  /** Public d'une salle (1 à 5), ou de la grande salle du score final (0). */
  foule(n: number): Foule | null;
  /** Première salle jouée, et son battant dans le hall. */
  premiere: number;
  porte: Boite;
  bornes: { score: number }[];
  max: number;
  textes(total: number, compte: boolean): [place: string, sous: string];
  reduit: boolean;
}

export type Projecteur = (S: Etat, t: number, h: number) => void;

export function creerProjecteur(racine: HTMLElement, decor: Decor): Projecteur {
  const vus = new WeakMap<Element, Record<string, string>>();
  const un = (p: string, d: ParentNode = racine) => d.querySelector<HTMLElement>(`[data-p="${p}"]`)!;
  const tous = (p: string, d: ParentNode = racine) => [...d.querySelectorAll<HTMLElement>(`[data-p="${p}"]`)];
  const memoire = (e: Element) => {
    let m = vus.get(e);
    if (!m) vus.set(e, (m = {}));
    return m;
  };
  const style = (e: HTMLElement | null, cle: string, v: string | number) => {
    if (!e) return;
    const [m, x] = [memoire(e), String(v)];
    if (m[cle] === x) return;
    m[cle] = x;
    e.style.setProperty(cle, x);
  };
  const texte = (e: HTMLElement | null, v: string) => {
    if (!e) return;
    const m = memoire(e);
    if (m.texte === v) return;
    m.texte = v;
    e.textContent = v;
  };
  const etat = (e: HTMLElement | null, cle: string, v: string | false | undefined) => {
    if (!e) return;
    const [m, x] = [memoire(e), v || ''];
    if (m[`data-${cle}`] === x) return;
    m[`data-${cle}`] = x;
    if (x) e.dataset[cle] = x;
    else delete e.dataset[cle];
  };
  const vu = (e: HTMLElement | null, oui: unknown) => style(e, 'visibility', oui ? 'visible' : 'hidden');

  const salles = tous('salle').map((e) => ({
    e, ecran: un('ecran', e), titre: un('titre', e), effet: un('effet', e), tag: un('tag', e), tape: un('tape', e), brille: un('brille', e), stickers: tous('sticker', e),
  }));
  const pieces = tous('piece').map((e) => ({ e, motif: un('motif', e) }));
  const minis = tous('mini').map((e) => ({ e, stickers: tous('sticker', e) }));
  const numeros = tous('numero');
  const noms = tous('nom');
  /** Le public ne se repeint que s'il est à l'écran ; `elan` le fait se lever et se rasseoir sans à-coup. */
  const publics = [...tous('foule').map((e, i) => ({ e, n: i + 1 })), ...tous('petite-foule').map((e, i) => ({ e, n: i + 1 })), { e: un('foule-finale'), n: 0 }].map((x) => ({
    ...x, c: (x.e as HTMLCanvasElement).getContext('2d')!, elan: 0, peint: null as Foule | null,
  }));
  let avant = 0;
  /** Chacun de la rangée se lève et se rassoit sans à-coup. */
  const leves = decor.rangee.map(() => 0);
  const pct = (v: string, de: number) => (parseFloat(v) / 100) * de;
  const porte = { x: pct(decor.porte.left, 475), y: pct(decor.porte.top, 844), l: pct(decor.porte.width, 475), h: pct(decor.porte.height, 844) };
  const bornes = tous('borne');
  const e = {
    monde: un('monde'), file: un('file'), vent: un('vent'), coupe: un('coupe'), nuit: un('nuit'), rang: un('rang'), fil: racine.querySelector<SVGGElement>('[data-p="fil"]')!, combo: un('combo'), comboTitre: un('combo-titre'), comboDetail: un('combo-detail'),
    vol: un('vol'), gain: un('gain'), jetons: un('jetons'), multi: un('multi'), nJetons: un('n-jetons'), nMulti: un('n-multi'), score: un('score'), nScore: un('n-score'), compteurs: un('compteurs'),
    fois: un('fois'), finale: un('finale'), hall: un('hall'), nomsHall: un('noms-hall'), trio: un('trio'), dossiers: un('dossiers'), place: un('place'), sous: un('sous'), barre: un('barre'), public: un('public'),
  };

  return (S, t, h) => {
    const secoue = S.choc ? `translate(${Math.sin(t / 17) * 9 * S.choc}px,${Math.cos(t / 13) * 7 * S.choc}px) ` : '';
    const dt = avant ? Math.min(0.08, Math.max(0, (h - avant) / 1000)) : 0;
    avant = h;

    // Du hall au fauteuil : la porte s'ouvre sur la salle, le trio la passe, la caméra le suit
    const E = S.entree;
    const dedans = E >= 1;
    const v0 = borner((E - 0.8) / 0.2);
    let seuil = '';
    vu(e.hall, !dedans);
    if (!dedans) {
      const a = borner((E - 0.36) / 0.56);
      const pousse = a * a * (3 - 2 * a);
      const s = Math.exp(Math.log(11) * pousse);
      const d = { x: porte.x + porte.l / 2, y: porte.y + porte.h / 2 };
      const c0 = { x: mix(d.x, 237.5, pousse), y: mix(d.y, 422, pousse) };
      // La salle dépasse toujours un peu du battant, puis elle est à sa taille quand il sort de l'écran
      const m = Math.min(1, (1.12 * porte.h * s) / 844);
      const o = rebond(borner(E / 0.16)) * (E > 0 ? 1 : 0);
      const [x0, x1, y1] = [d.x - (porte.l / 2) * Math.min(1, o), d.x + (porte.l / 2) * Math.min(1, o), porte.y + porte.h];
      const recul = `translate(${(c0.x - d.x * s).toFixed(1)}px,${(c0.y - d.y * s).toFixed(1)}px) scale(${s.toFixed(4)})`;
      style(e.hall, 'transform', recul);
      style(e.hall, 'opacity', (1 - v0).toFixed(3));
      style(e.hall, 'clip-path', E ? `polygon(evenodd,0 0,475px 0,475px 844px,0 844px,0 0,${x0.toFixed(1)}px ${porte.y.toFixed(1)}px,${x1.toFixed(1)}px ${porte.y.toFixed(1)}px,${x1.toFixed(1)}px ${y1.toFixed(1)}px,${x0.toFixed(1)}px ${y1.toFixed(1)}px,${x0.toFixed(1)}px ${porte.y.toFixed(1)}px)` : 'none');
      style(e.trio, 'transform', v0 ? 'none' : recul);
      style(e.nomsHall, 'opacity', borner(1 - E * 12));
      // Les salles sont dans le repère de 390 de large, le hall dans celui de 475
      seuil = E ? `translate(${(c0.x - 42.5 - 195 * m).toFixed(1)}px,${(c0.y - 422 * m).toFixed(1)}px) scale(${m.toFixed(4)}) ` : '';
    } else style(e.trio, 'transform', 'none');
    style(e.dossiers, 'transform', `translateY(${((1 - v0) * 130).toFixed(1)}px)`);
    vu(e.dossiers, v0);
    vu(e.compteurs, dedans);

    // Caméra : la file des salles, puis le recul jusqu'aux cinq salles côte à côte
    const ech = Math.exp(Math.log(COUPE.ech) * S.zoom);
    const q = (1 - ech) / (1 - COUPE.ech);
    const vise = COUPE.x0 + S.cam * COUPE.pas;
    const centre = mix(195, vise, q);
    style(e.monde, 'transform', `${seuil}translate(${(centre - (S.cam * PAS_SALLE + 237.5) * ech).toFixed(2)}px,${(COUPE.y * q).toFixed(2)}px) scale(${ech.toFixed(4)})`);
    vu(e.monde, S.zoom < 1);
    const c = ech / COUPE.ech;
    style(e.coupe, 'transform', `${secoue}translate(${(centre - vise * c).toFixed(2)}px,${(COUPE.y * (q - c)).toFixed(2)}px) scale(${c.toFixed(4)})`);
    const fondu = borner((S.zoom - 0.12) / 0.4);
    for (const x of [e.coupe, e.nuit]) {
      style(x, 'opacity', fondu);
      vu(x, S.zoom > 0 && S.finale < 1);
    }
    const file = decor.reduit ? 0 : S.vit;
    style(e.file, 'opacity', borner(file * 1.25).toFixed(3));
    style(e.vent, 'opacity', (file * 0.8).toFixed(3));

    // Sur un écran large, le numéro du mur dépasserait dans la salle
    for (const n of numeros) vu(n, S.vit > 0);
    salles.forEach((sa, i) => {
      style(sa.e, 'visibility', S.zoom < 1 && Math.abs(i - S.cam) < 1.3 ? 'inherit' : 'hidden');
      const ici = i === S.salle;
      const sticker = ici && S.mode === 'sticker';
      if (!sa.tape) return;
      etat(sa.ecran, 'mode', sticker && 'sticker');
      texte(sa.titre, sticker ? S.titre : decor.titres[i + 1] ?? '');
      texte(sa.effet, sticker ? S.effet : '');
      const tag = ici ? S.tag : i > S.salle ? `Salle ${i + 1}` : '';
      texte(sa.tag, tag);
      etat(sa.tag, 'ton', ici ? S.ton : 'neutre');
      etat(sa.tag, 'vide', !tag && 'oui');
      style(sa.tag, 'transform', ici ? `scale(${mix(0.8, 1, rebond(S.pt)).toFixed(3)})` : 'none');
      style(sa.tape, 'opacity', borner(1 - S.zoom * 2.4));
      style(sa.tape, 'transform', ici ? `scale(${(1 + S.claque * 0.07 + (S.gain ? Math.sin(borner(S.gain.u * 3) * Math.PI) * 0.06 : 0)).toFixed(3)}) rotate(${(S.claque * -2.5).toFixed(2)}deg)` : 'none');
      style(sa.brille, 'opacity', ici && S.brille > 0 && S.brille < 1 ? 1 : 0);
      style(sa.brille, 'background-position', `${mix(-160, 160, S.brille).toFixed(0)}px 0`);
      sa.stickers.forEach((im, j) => etat(im, 'etat', S.stickers[`${i}:${j}`]));
    });

    // Le sticker en l'air
    const v = S.vol;
    const image = v && decor.sticker(v.code, v.param);
    vu(e.vol, image);
    if (v && image) {
      const case_ = Math.min(84, 190 / v.sur);
      const m = mix(Math.min(case_ / image.l, 60 / image.h), Math.min(GRAND.l / image.l, GRAND.h / image.h), v.u);
      const memo = memoire(e.vol);
      if (memo.src !== image.src) (e.vol as HTMLImageElement).src = memo.src = image.src;
      style(e.vol, 'width', `${image.l}px`);
      style(e.vol, 'height', `${image.h}px`);
      const flotte = v.u === 1 && !decor.reduit ? Math.sin(t / 420) * 3 : 0;
      const tr = v.tremble ? Math.sin(t / 16) * 5 * v.tremble : 0;
      const x = mix(195 + (v.rang - (v.sur - 1) / 2) * case_, 195, v.u) + tr;
      style(e.vol, 'transform', `translate(${x.toFixed(1)}px,${(mix(CASSETTE_Y, GRAND.y, v.u) + flotte).toFixed(1)}px) translate(-50%,-50%) rotate(${(v.rot + tr * 0.5).toFixed(1)}deg) scale(${(m * v.tour).toFixed(4)},${m.toFixed(4)})`);
      style(e.vol, 'filter', v.gris ? `grayscale(${v.gris}) brightness(${1 - v.gris * 0.35})` : 'none');
    }

    const g = S.gain;
    vu(e.gain, g);
    if (g) {
      texte(e.gain, g.texte);
      etat(e.gain, 'genre', g.genre);
      const m = borner((g.u - 0.45) / 0.55) ** 2;
      style(e.gain, 'transform', `translate(${mix(195, g.genre === 'jetons' ? 100 : 290, m).toFixed(1)}px,${mix(S.zoom ? 190 : 540, 424, m).toFixed(1)}px) translate(-50%,-50%) scale(${mix(rebond(borner(g.u * 3.4)) * 1.35, 0.7, m).toFixed(3)})`);
    }

    // Compteurs
    texte(e.nJetons, formatEntierFr(S.jetons));
    texte(e.nMulti, multiFr(S.multi));
    texte(e.nScore, formatEntierFr(S.total));
    style(e.jetons, 'transform', `translateX(${(S.duel * 92).toFixed(1)}px) scale(${(1 + S.pj * 0.09).toFixed(3)})`);
    style(e.multi, 'transform', `translateX(${(-S.duel * 92).toFixed(1)}px) scale(${(1 + S.pm * 0.09).toFixed(3)})`);
    etat(e.compteurs, 'etat', S.compte ? 'score' : S.silence && 'silence');

    // Les cinq salles côte à côte
    style(e.rang, 'opacity', S.finale ? 1 - S.finale : borner((S.zoom - 0.6) / 0.4));
    vu(e.rang, S.zoom > 0 && S.finale < 1);
    pieces.forEach((p, i) => {
      const on = S.allumees.includes(i);
      const vibre = i === S.cible && !decor.reduit ? S.charge : 0;
      etat(p.e, 'etat', on ? 'on' : S.eteint && i !== S.cible && 'off');
      if (on) texte(p.motif, S.motifs[i + 1] ?? '');
      const mini = minis[i];
      etat(mini.e, 'etat', S.eteint && !on && i !== S.cible && (S.silence ? 'noir' : 'off'));
      style(mini.e, 'transform', vibre ? `translate(${(Math.sin(t / 15) * 5 * vibre).toFixed(1)}px,${(-10 * vibre).toFixed(1)}px) scale(${(1 + 0.35 * vibre).toFixed(3)})` : on ? 'translateY(-7px)' : 'none');
      mini.stickers.forEach((im, j) => {
        etat(im, 'etat', S.stickers[`${i}:${j}`] === 'rate' && 'rate');
        style(im, 'transform', S.complices.includes(`${i + 1}:${j}`) ? `scale(${(1.5 + Math.sin(t / 130) * 0.12).toFixed(3)})` : '');
      });
    });
    const pts = S.fil ? [...S.allumees].sort((a, b) => a - b).map((i) => COUPE.x0 + i * COUPE.pas) : [];
    const d = pts.slice(1).map((b, j) => `M${pts[j]} 330 Q${(pts[j] + b) / 2} ${352 + (b - pts[j]) / 8} ${b} 330`).join(' ');
    const fil = pts.length ? `<path pathLength="1" stroke-dasharray="${S.fil.toFixed(3)} 1" d="${d}"/>${pts.map((x, j) => (j / Math.max(1, pts.length - 1) <= S.fil ? `<circle cx="${x}" cy="330" r="8"/>` : '')).join('')}` : '';
    const mf = memoire(e.fil);
    if (mf.fil !== fil) e.fil.innerHTML = mf.fil = fil;
    vu(e.combo, S.combo);
    if (S.combo) {
      texte(e.comboTitre, S.combo.titre);
      texte(e.comboDetail, S.combo.detail);
      style(e.combo, 'transform', `scale(${mix(1.8, 1, S.combo.u).toFixed(3)})`);
    }
    vu(e.fois, S.fois);
    if (S.fois) {
      texte(e.fois, S.fois.texte);
      style(e.fois, 'opacity', S.fois.o);
      style(e.fois, 'transform', `${secoue}scale(${S.fois.e.toFixed(3)}) rotate(-5deg)`);
    }

    // Le score final
    style(e.finale, 'opacity', S.finale);
    vu(e.finale, S.finale > 0);
    style(e.finale, 'transform', `${secoue}scale(${mix(0.86, 1, S.finale).toFixed(3)})`);
    style(e.barre, 'width', `${((S.total / decor.max) * 100).toFixed(2)}%`);
    const [place, sous] = decor.textes(S.total, S.compte);
    texte(e.place, place);
    texte(e.sous, sous);
    bornes.forEach((b, i) => etat(b, 'passe', S.compte && S.total > decor.bornes[i].score && 'oui'));

    // La rangée du joueur
    const [fonce, clair] = TEINTES[((S.finale > 0.5 ? 3 : Math.round(S.cam)) + 1) as 1 | 2 | 3 | 4 | 5];
    style(e.public, '--fonce', fonce);
    style(e.public, '--clair', clair);
    style(e.public, 'transform', `translateX(${(-S.vit * 16).toFixed(1)}px)`);
    const trio = decor.trio();
    if (trio && !v0) trio.devantLesPortes(dt, borner(E / 0.62), decor.premiere);
    else if (trio) {
      trio.dansLaRangee(dt, decor.rangee.map((id, i): Tenue => {
        const [sorte, depuis] = S.depasse && S.depasse[0] === id ? (['oh', S.depasse[1]] as const) : S.humeur ?? (['', 0] as const);
        const d = Math.max(0, t - depuis - i * 90);
        const T: Tenue = { pose: 'assis', y: Math.sin(h / 900 + i * 2) * 1.5 + (1 - v0) * 190, r: S.vit * -5, sy: 1 };
        const debout = (sorte === 'bravo' || sorte === 'fete') && d > 0;
        leves[i] = borner(leves[i] + (debout ? dt / 0.22 : -dt / 0.26));
        const l = debout ? rebond(leves[i]) : leves[i] ** 2;
        T.y -= 32 * l;
        if (sorte === 'bravo' && d > 0) {
          T.pose = 'saluer';
          T.y -= Math.abs(Math.sin(d / 150)) * 11 * l;
        } else if (sorte === 'fete' && d > 0) {
          T.pose = 'danser';
          T.y -= Math.abs(Math.sin(d / 168)) * 24 * l;
          T.r = Math.sin(d / 168) * 5;
        } else if (sorte === 'oh') {
          const u = borner(d / 180);
          T.y = 9 * u;
          T.sy = 1 - 0.07 * u;
          T.r = Math.sin(d / 90) * 4 * borner(1 - d / 700);
        }
        if (decor.reduit) [T.y, T.r, T.sy] = [T.pose === 'assis' ? 0 : -30, 0, 1];
        return T;
      }));
    }
    for (const n of noms) style(n, 'opacity', S.noms * v0);

    // Le public des salles
    publics.forEach((p, j) => {
      const grande = p.n === 0;
      const petite = !grande && j >= 5;
      const i = p.n - 1;
      const debout = S.vivats?.[0].includes(grande ? GRANDE_SALLE - 1 : i) ? 1 : 0;
      p.elan = decor.reduit ? 0 : borner(p.elan + (debout ? dt / 0.42 : -dt / 0.5));
      const foule = decor.foule(p.n);
      if (!foule || foule.vide) return;
      const visible = grande ? S.finale > 0 : petite ? S.zoom > 0 && S.finale < 1 : S.zoom < 1 && Math.abs(i - S.cam) < 1.3 && E > 0;
      if (!visible) return;
      // En plein travelling ou en miniature, un public assis reste tel qu'il est
      if (p.peint === foule && !p.elan && (petite || S.vit > 0 || decor.reduit)) {
        if (!petite || !memoire(p.e).leve) return;
      }
      memoire(p.e).leve = p.elan ? 'oui' : '';
      foule.peindre(p.c, h, p.elan);
      p.peint = foule;
    });
  };
}
