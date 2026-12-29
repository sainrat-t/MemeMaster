/**
 * Le Tape Report joué au cinéma : on attend devant les cinq portes, puis on file de salle en salle, chaque sticker monte sur l'écran et s'explique,
 * les combos se lisent sur les cinq salles côte à côte, puis JETONS × MULTI dépasse les amis un par un.
 * Le déroulé est dans `chronologie.ts`, le mouvement dans `projecteur.ts`, les images dans `monde/seance.ts`,
 * le public dans `monde/foule.ts` et le trio du joueur dans `monde/rangee.ts`.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { SlotBreakdownOut } from '../../api/playtestApi';
import type { AvatarConfig, ClubResume } from '../../api/types';
import { vignetteCassette } from '../../monde/cassettesEchange';
import { TEINTES } from '../../monde/interieurs';
import { DecorMonde } from '../../monde/DecorMonde';
import { BANDE, HAUTEUR_BANDE, IMAGE, type Foule } from '../../monde/foule';
import { RangeeVivante, piedsHall } from '../../monde/rangee';
import { GRANDE_SALLE, photographierSeance, type Figure } from '../../monde/seance';
import { boiteSeance, boitesHall } from '../../monde/vues';
import { resolveTmdbPosterUrl } from '../../poc/cinemaMeta.js';
import { sound } from '../../poc/sound.js';
import { Avatar, BoutonFermer, formatEntierFr } from '../../ui';
import { dessinSticker } from '../cassette/apports';
import { versCarte } from './carte';
import { ecrireChronologie, parametre, type Regie } from './chronologie';
import { Effets } from './effets';
import type { ScoreSemaine } from './partition';
import { creerProjecteur, multiFr, PAS_SALLE, type Projecteur } from './projecteur';
import { SALLES, tirerPublic, type Spectateur } from './public';
import s from './Spectacle.module.css';

type Phase = 'attente' | 'joue' | 'fin';

export interface SpectacleProps {
  score: ScoreSemaine;
  /** « Semaine 51 ». */
  semaine: string;
  club: ClubResume | null;
  /** L'avatar du joueur, s'il n'a pas de club. */
  monAvatar: AvatarConfig | null;
  /** Meilleur score des semaines d'avant, 0 s'il n'y en a pas. */
  record: number;
  rapide: boolean;
  reduit: boolean;
  onRapide: () => void;
  suite: string;
  onSuite: () => void;
  onFermer: () => void;
}

interface Borne {
  id: string;
  nom: string;
  score: number;
  avatar?: ClubResume['members'][number]['avatar'];
}

const NUMEROS = Array.from({ length: SALLES }, (_, i) => i + 1);
const X_RANGEE = [108.5, 237.5, 366.5];
const SECOURS = '/scenes/le-hall.jpg';
const teinte = (n: number) => TEINTES[n as keyof typeof TEINTES];

/** Au plus 5 repères sur la piste : les 2 juste au-dessus, puis ceux qu'on dépasse, du plus haut au plus bas. */
function trouverBornes(score: number, club: ClubResume | null, record: number): Borne[] {
  const tous: Borne[] = (club?.members ?? [])
    .filter((m) => !m.is_me && m.score != null && m.score > 0)
    .map((m) => ({ id: m.user_id, nom: m.handle, score: m.score!, avatar: m.avatar }));
  if (record > 0) tous.push({ id: 'record', nom: 'Ton record', score: record });
  const devant = tous.filter((b) => b.score >= score).sort((a, b) => a.score - b.score).slice(0, 2);
  const derriere = tous.filter((b) => b.score < score).sort((a, b) => b.score - a.score).slice(0, 5 - devant.length);
  return [...devant, ...derriere].sort((a, b) => a.score - b.score);
}

/** Nombre de séances où chaque sticker a été expliqué au joueur, sur cet appareil. */
const CLE_CONNUS = 'filmarena.seance.stickers';
function lireConnus(): Record<string, number> {
  try {
    const lu: unknown = JSON.parse(localStorage.getItem(CLE_CONNUS) ?? '{}');
    return lu && typeof lu === 'object' && !Array.isArray(lu) ? (lu as Record<string, number>) : {};
  } catch {
    return {};
  }
}
function retenir(codes: string[]): void {
  try {
    const vus = lireConnus();
    for (const c of codes) vus[c] = (vus[c] ?? 0) + 1;
    localStorage.setItem(CLE_CONNUS, JSON.stringify(vus));
  } catch {
    /* Sans stockage, chaque séance explique tout */
  }
}

/** Le public occupe une bande de l'image, au même endroit en grand et en miniature. */
const bande = { top: `${BANDE.haut * 100}%`, height: `${(BANDE.bas - BANDE.haut) * 100}%` };
const figure = (x: Spectateur): Figure => ({ id: x.id, avatar: x.avatar as Record<string, unknown> | null, club: x.nom != null });

const charger = (src: string) =>
  new Promise<HTMLImageElement | null>((f) => {
    const im = new Image();
    im.onload = () => f(im);
    im.onerror = () => f(null);
    im.src = src;
  });

/** Le filé du travelling : la rangée de salles étirée à l'horizontale, dessinée une seule fois. */
async function filer(toile: HTMLCanvasElement, salles: Record<number, string>, slots: SlotBreakdownOut[], cassettes: Record<number, string>): Promise<void> {
  const k = 0.33;
  const net = document.createElement('canvas');
  net.width = toile.width = PAS_SALLE * SALLES * k;
  net.height = toile.height = 844 * k;
  const g = net.getContext('2d');
  const o = toile.getContext('2d');
  if (!g || !o) return;
  g.scale(k, k);
  g.fillStyle = getComputedStyle(toile).color;
  g.fillRect(0, 0, PAS_SALLE * SALLES, 844);
  for (const n of NUMEROS) {
    const x = (n - 1) * PAS_SALLE;
    const slot = slots.find((sl) => sl.room_number === n);
    const affiche = slot && resolveTmdbPosterUrl(slot.poster_path);
    const [salle, film, cassette] = await Promise.all([salles[n], affiche, cassettes[n]].map((u) => {
      return u ? charger(u) : null;
    }));
    if (salle) g.drawImage(salle, x, 0, 475, 844);
    if (film) g.drawImage(film, x + 77, 185, 321, 189);
    if (cassette) g.drawImage(cassette, x + 146, 446, 182, 258);
    if (n < SALLES) {
      g.fillStyle = teinte(n + 1)[1];
      g.beginPath();
      g.arc(x + 507, 282, 46, 0, 7);
      g.fill();
    }
  }
  for (let i = 0; i < 40; i++) {
    o.globalAlpha = 1 / (i + 1);
    o.drawImage(net, (((i * 17) % 40) - 20) * 1.7, 0);
  }
}

function Stickers({ slot }: { slot: SlotBreakdownOut }) {
  return (
    <div className={s.stickers} style={{ '--sur': slot.stickers.length } as React.CSSProperties}>
      {slot.stickers.map((st, j) => (
        <img key={j} data-p="sticker" src={dessinSticker(st.code, st.copied_code ? null : parametre(st.reason))} alt={st.name} draggable={false} />
      ))}
    </div>
  );
}

export function Spectacle({ score, semaine, club, monAvatar, record, rapide, reduit, onRapide, suite, onSuite, onFermer }: SpectacleProps) {
  const slots = useMemo(() => [...score.breakdown.slots].sort((a, b) => a.room_number - b.room_number), [score]);
  const bornes = useMemo(() => trouverBornes(score.final_score, club, record), [score, club, record]);
  const max = Math.max(score.final_score, ...bornes.map((b) => b.score), 1);
  // Le feu prend quand le score passe le record ou, la première fois, le meilleur ami
  const cible = record || Math.max(0, ...bornes.map((b) => b.score));
  const gagne = cible > 0 && score.final_score > cible;
  // Tiré au sort une fois par ouverture : revoir la séance change les voisins
  const [assistance] = useState(() => tirerPublic(club, monAvatar, slots));
  const [connus] = useState(lireConnus);
  const film = useMemo(() => ecrireChronologie({ score, slots, bornes, cible, connus, reduit }), [score, slots, bornes, cible, connus, reduit]);
  const ecran = useMemo(boiteSeance, []);
  const premiere = slots[0]?.room_number ?? 1;
  const pieds = useMemo(piedsHall, []);
  const portes = useMemo(() => NUMEROS.map(boitesHall), []);

  const [phase, setPhase] = useState<Phase>('attente');
  const [salles, setSalles] = useState<Record<number, string>>({});
  const [cassettes, setCassettes] = useState<Record<number, string>>({});
  const [pret, setPret] = useState(false);

  const racine = useRef<HTMLDivElement>(null);
  const toile = useRef<HTMLCanvasElement>(null);
  const file = useRef<HTMLCanvasElement>(null);
  const toileTrio = useRef<HTMLCanvasElement>(null);
  const trio = useRef<RangeeVivante | null>(null);
  /** Public des salles 1 à 5 ; 0 pour la grande salle du score final. */
  const foules = useRef<Record<number, Foule>>({});
  const effets = useRef<Effets | null>(null);
  const projeter = useRef<Projecteur | null>(null);
  const t = useRef(0);
  const vitesse = useRef(1);
  vitesse.current = (rapide ? 2 : 1) * (reduit ? 1.5 : 1);

  // Les images : salles, public et cassettes. La séance se lance quand tout est là.
  useEffect(() => {
    let actif = true;
    const urls: string[] = [];
    const lesSalles: Record<number, string> = {};
    const lesCassettes: Record<number, string> = {};
    const photos = photographierSeance(
      assistance.salles.map((gens) => gens.map(figure)),
      assistance.finale.map(figure),
      [...new Set([premiere, ...NUMEROS])],
      {
        salle: (n, { fond, foule }) => {
          urls.push(fond);
          lesSalles[n] = fond;
          foules.current[n] = foule;
          if (actif) setSalles((avant) => ({ ...avant, [n]: fond }));
        },
        finale: (foule) => {
          foules.current[0] = foule;
        },
      },
      () => actif,
    ).catch((err) => {
      console.error('[séance] 3D indisponible', err);
      for (const n of NUMEROS) lesSalles[n] ??= SECOURS;
      if (actif) setSalles({ ...lesSalles });
    });
    const boites = slots.map(async (sl) => {
      const u = (await vignetteCassette(versCarte(sl), 2)) ?? resolveTmdbPosterUrl(sl.poster_path);
      if (!u) return;
      lesCassettes[sl.room_number] = u;
      if (actif) setCassettes((avant) => ({ ...avant, [sl.room_number]: u }));
    });
    // Une affiche lente ne retient pas la séance : elle arrive pendant qu'on regarde
    const auPlus = (p: Promise<unknown>, ms: number) => Promise.race([p, new Promise((f) => window.setTimeout(f, ms))]);
    void photos.then(async () => {
      await auPlus(Promise.all(boites), 2500);
      if (actif && file.current && !reduit) await auPlus(filer(file.current, lesSalles, slots, lesCassettes).catch(() => undefined), 1500);
      if (actif) setPret(true);
    });
    return () => {
      actif = false;
      // Une photo en cours arrive encore : on rend les images un peu plus tard
      window.setTimeout(() => urls.forEach((u) => URL.revokeObjectURL(u)), 4000);
    };
  }, [assistance, slots, premiere, reduit]);

  // Le joueur et ses deux voisins, en 3D
  useLayoutEffect(() => {
    try {
      trio.current = new RangeeVivante(toileTrio.current!, assistance.rangee.map((x) => x.avatar as Record<string, unknown> | null));
    } catch (err) {
      console.error('[séance] personnages indisponibles', err);
    }
    return () => {
      trio.current?.detruire();
      trio.current = null;
    };
  }, [assistance]);

  // Le cadre de 390 × 844 suit la taille de l'écran
  useLayoutEffect(() => {
    const el = racine.current!;
    const cadrer = () => {
      const k = Math.min(el.clientHeight / 844, el.clientWidth / 370);
      el.style.setProperty('--k', k.toFixed(4));
      el.style.setProperty('--t', Math.min(1.22, Math.max(1, 1 / k)).toFixed(3));
      trio.current?.tailler();
    };
    const suivi = new ResizeObserver(cadrer);
    suivi.observe(el);
    cadrer();
    return () => suivi.disconnect();
  }, []);

  useEffect(() => {
    if (reduit || !toile.current) return;
    const e = new Effets(toile.current);
    effets.current = e;
    return () => {
      e.detruire();
      effets.current = null;
    };
  }, [reduit]);

  const joues = useMemo(() => club?.members.filter((m) => m.score != null) ?? [], [club]);
  const textes = useCallback(
    (total: number, compte: boolean): [string, string] => {
      const rang = joues.filter((m) => !m.is_me && (m.score ?? 0) > total).length + 1;
      const fini = total >= score.final_score && compte;
      const place = !compte
        ? 'Ton score'
        : joues.length > 1
          ? `${rang === 1 ? '1er' : `${rang}e`} sur ${joues.length}`
          : fini && score.percentile_rank != null ? `Top ${Math.ceil(score.percentile_rank)} %` : 'Ton score';
      const devant = bornes.find((b) => b.id !== 'record' && b.score > score.final_score);
      if (fini && devant) return [place, `${formatEntierFr(devant.score - score.final_score)} points derrière ${devant.nom}`];
      return [place, [joues.length > 1 ? club!.name : null, compte && record > 0 && total > record ? 'Nouveau record' : null].filter(Boolean).join(' · ')];
    },
    [joues, score, bornes, club, record],
  );

  const viser = useCallback((quoi: string): DOMRect | null => {
    const el = racine.current;
    if (!el) return null;
    if (quoi !== 'cassette') return (quoi.startsWith('borne-') ? el.querySelectorAll('[data-p="borne"]')[Number(quoi.slice(6))] : el.querySelector(`[data-p="${quoi}"]`))?.getBoundingClientRect() ?? null;
    const c = el.querySelector('[data-p="scene"]')!.getBoundingClientRect();
    const k = c.width / 390;
    return new DOMRect(c.x + 155 * k, c.y + 520 * k, 80 * k, 40 * k);
  }, []);

  useLayoutEffect(() => {
    const tailles = new Map<string, { src: string; l: number; h: number } | null>();
    const mesurer = (code: string, param: string | null) => {
      const cle = `${code}:${param ?? ''}`;
      const deja = tailles.get(cle);
      if (deja) return deja;
      const src = dessinSticker(code, param);
      if (!src) return null;
      const im = new Image();
      im.onload = () => tailles.set(cle, { src, l: im.naturalWidth, h: im.naturalHeight });
      im.src = src;
      return null;
    };
    for (const sl of slots) for (const st of sl.stickers) {
      mesurer(st.code, st.copied_code ? null : parametre(st.reason));
      if (st.copied_code) mesurer(st.copied_code, parametre(st.reason));
    }
    projeter.current = creerProjecteur(racine.current!, {
      titres: Object.fromEntries(slots.map((sl) => [sl.room_number, sl.title])),
      sticker: mesurer,
      rangee: assistance.rangee.map((x) => x.id),
      trio: () => trio.current,
      foule: (n) => foules.current[n] ?? null,
      premiere,
      porte: portes[premiere - 1].porte,
      bornes,
      max,
      textes,
      reduit,
    });
    projeter.current(film.etatA(t.current), t.current, 0);
  }, [slots, assistance, bornes, max, textes, reduit, film, premiere, portes]);

  // L'horloge. Après la fin, elle continue : le public fait la fête, puis se rassoit.
  useEffect(() => {
    let raf = 0;
    let avant = performance.now();
    let feu = false;
    const regie: Regie = { get effets() { return effets.current; }, ou: viser };
    const pas = (h: number) => {
      const dt = Math.min(80, Math.max(0, h - avant));
      avant = h;
      if (phase !== 'attente') {
        const de = t.current;
        const vers = de + dt * (de < film.fin ? vitesse.current : 1);
        t.current = de < film.fin ? Math.min(vers, film.fin) : vers;
        for (const x of film.signaux) if (x.a >= de && x.a < t.current) x.f(regie);
        if (de < film.fin && t.current >= film.fin) {
          sound.scoreFinal(gagne);
          if (gagne) effets.current?.popcorn();
          retenir(film.codes);
          setPhase('fin');
        }
      }
      const S = film.etatA(t.current);
      projeter.current?.(S, t.current, h);
      if (S.feu !== feu) {
        feu = S.feu;
        effets.current?.feu(feu ? [{ zone: () => viser('score'), force: Math.min(1, 0.3 + (score.final_score / cible - 1) * 0.6) }] : []);
      }
      raf = requestAnimationFrame(pas);
    };
    raf = requestAnimationFrame(pas);
    return () => cancelAnimationFrame(raf);
  }, [phase, film, viser, gagne, score.final_score, cible]);

  const lancer = () => {
    sound.projectorPowerOn();
    setPhase('joue');
  };
  /** Un toucher saute au temps suivant. */
  const presser = () => {
    if (phase === 'joue') t.current = film.reperes.find((r) => r > t.current + 1) ?? film.fin - 1;
  };

  return (
    <div ref={racine} className={s.spectacle} data-phase={phase} onClick={presser}>
      <div className={s.cadre}>
        <div className={s.tel} data-p="scene">
          <div className={s.monde} data-p="monde">
            {NUMEROS.map((n) => {
              const sl = slots.find((x) => x.room_number === n);
              const affiche = sl && resolveTmdbPosterUrl(sl.poster_path);
              return (
                <React.Fragment key={n}>
                  <div className={s.salle} data-p="salle">
                    <img className={s.decor} src={salles[n]} alt="" />
                    <canvas className={s.foule} data-p="foule" width={IMAGE.l} height={HAUTEUR_BANDE} style={bande} aria-hidden="true" />
                    {sl && (
                      <>
                        <div className={s.ecran} style={ecran} data-p="ecran">
                          {affiche && <img src={affiche} alt="" className={s.fond} />}
                          {affiche && <img src={affiche} alt="" className={s.affiche} />}
                          <div className={s.annonce}>
                            <strong data-p="titre" />
                            <span data-p="effet" />
                            <em data-p="tag" />
                          </div>
                        </div>
                        <div className={s.cassette} data-p="tape" data-morte={sl.is_dead || undefined}>
                          <img className={s.vhs} src={cassettes[n]} alt="" draggable={false} />
                          <div className={s.brille} data-p="brille" />
                          <Stickers slot={sl} />
                        </div>
                      </>
                    )}
                  </div>
                  {n < SALLES && (
                    <div className={s.mur}>
                      <b data-p="numero" style={{ background: teinte(n + 1)[0] }}>{n + 1}</b>
                    </div>
                  )}
                </React.Fragment>
              );
            })}
            <canvas ref={file} className={s.file} data-p="file" aria-hidden="true" />
          </div>
          <div className={s.vent} data-p="vent" />

          <div className={s.nuit} data-p="nuit" />
          <div className={s.coupe} data-p="coupe">
            <div className={s.immeuble}>
              {NUMEROS.map((n) => {
                const sl = slots.find((x) => x.room_number === n);
                const affiche = sl && resolveTmdbPosterUrl(sl.poster_path);
                return (
                  <div key={n} className={s.piece} data-p="piece">
                    <div className={s.vueSalle}>
                      <img src={salles[n]} alt="" />
                      <canvas className={s.foule} data-p="petite-foule" width={IMAGE.l / 3} height={HAUTEUR_BANDE / 3} style={bande} aria-hidden="true" />
                    </div>
                    {affiche && <img className={s.toile} src={affiche} alt="" />}
                    <b data-p="motif" />
                  </div>
                );
              })}
            </div>
          </div>

          <div className={s.finale} data-p="finale">
            <img src={salles[GRANDE_SALLE]} alt="" className={s.decor} />
            <canvas className={s.foule} data-p="foule-finale" width={IMAGE.l} height={HAUTEUR_BANDE} style={bande} aria-hidden="true" />
            <div className={`${s.ecran} ${s.tableau}`} style={ecran} aria-live="polite">
              <strong className={s.place} data-p="place" />
              <span className={s.sousPlace} data-p="sous" />
              {bornes.length > 0 && (
                <div className={s.piste}>
                  <div className={s.barre} data-p="barre" />
                  {bornes.map((b) => (
                    <span key={b.id} className={s.borne} data-p="borne" style={{ left: `${(b.score / max) * 100}%` }}>
                      {b.id === 'record' ? <span className={s.record}>Record</span> : <Avatar playerId={b.id} pseudo={b.nom} avatar={b.avatar} taille="sm" />}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className={s.combo} data-p="combo">
            <strong data-p="combo-titre" />
            <span data-p="combo-detail" />
          </div>
          <svg className={s.fils} viewBox="0 0 390 844" aria-hidden="true">
            <g data-p="fil" />
          </svg>

          <div className={s.compteurs} data-p="compteurs">
            <div className={`${s.bloc} ${s.jetons}`} data-p="jetons">
              <span>Jetons</span>
              <b data-p="n-jetons" />
            </div>
            <div className={`${s.bloc} ${s.multi}`} data-p="multi">
              <span>Multi</span>
              <b data-p="n-multi" />
            </div>
            <div className={`${s.bloc} ${s.score}`} data-p="score">
              <b data-p="n-score" />
              <span>{formatEntierFr(score.total_chips)} jetons {multiFr(score.total_multi)}</span>
            </div>
          </div>

          <div className={s.rang} data-p="rang">
            {NUMEROS.map((n) => {
              const sl = slots.find((x) => x.room_number === n);
              return (
                <div key={n} className={s.mini} data-p="mini">
                  <img src={cassettes[n]} alt="" />
                  {sl && <Stickers slot={sl} />}
                  <i>Salle {n}</i>
                </div>
              );
            })}
          </div>

          <div className={s.hall} data-p="hall">
            <DecorMonde vue="hall" secours="/scenes/les-5-portes.jpg" className={s.decor} />
            {NUMEROS.map((n) => {
              const affiche = resolveTmdbPosterUrl(slots.find((x) => x.room_number === n)?.poster_path ?? null);
              return affiche ? <img key={n} src={affiche} alt="" className={s.enPorte} style={portes[n - 1].affiche} /> : null;
            })}
          </div>

          <div className={s.public} data-p="public">
            <canvas ref={toileTrio} className={s.trio} data-p="trio" aria-hidden="true" />
            <div className={s.nomsHall} data-p="noms-hall">
              {assistance.rangee.map((x, i) => x.nom && <span key={x.id} className={s.nom} style={{ left: pieds[i].x, top: pieds[i].y }}>{x.nom}</span>)}
            </div>
            <div className={s.dossiers} data-p="dossiers">
              {assistance.rangee.map((x, i) => (
                <React.Fragment key={x.id}>
                  <div className={s.dossier} style={{ left: X_RANGEE[i] }} />
                  {x.nom && <span className={s.nom} data-p="nom" style={{ left: X_RANGEE[i] }}>{x.nom}</span>}
                </React.Fragment>
              ))}
            </div>
          </div>

          <img className={s.vol} data-p="vol" alt="" />
          <span className={s.gain} data-p="gain" />
          <div className={s.fois} data-p="fois" aria-hidden="true" />
        </div>
      </div>

      <canvas ref={toile} className={s.effets} aria-hidden="true" />

      <div className={s.commandes} onClick={(e) => e.stopPropagation()}>
        <BoutonFermer float onClick={onFermer} />
        {phase === 'attente' && <span className={s.semaine}>{semaine}</span>}
        {phase !== 'fin' && (
          <div className={s.droite}>
            <button type="button" className="ilec-chip" aria-pressed={rapide} aria-label="Vitesse doublée" onClick={onRapide}>×2</button>
            {phase === 'joue' && <button type="button" className="ilec-chip" onClick={() => { t.current = film.fin - 1; }}>Passer</button>}
          </div>
        )}
      </div>
      <div className={s.pied} onClick={(e) => e.stopPropagation()}>
        {phase === 'attente' && <button type="button" className="ilec-btn ilec-btn--block" disabled={!pret} onClick={lancer}>Lancer la séance</button>}
        {phase === 'fin' && <button type="button" className="ilec-btn ilec-btn--block" onClick={onSuite}>{suite}</button>}
      </div>
    </div>
  );
}
