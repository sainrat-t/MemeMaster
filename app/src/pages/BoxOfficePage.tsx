/**
 * Le Piquant, le blog d'Erickson (M§11.2) : la page Box Office. Le numéro 1 de la semaine, les exploits, le top 10
 * et ses gains, les beaux tirages et le journal de voyage. Une appli hors d'Île C, comme FloydBook.
 * Il ne parle jamais des vrais films en salle : son sujet, ce sont les cinémas de l'archipel.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { BlogPiquant, BoxOfficePlayerLineup, HallOfFameEntry, MonthlyEventSummary } from '../api/types';
import { FeuilleProgrammation, formatCaseName, type LineupSheetTarget } from '../components/FeuilleProgrammation';
import { TimbreProfil } from '../components/floydbook/Acces';
import { EvenementDuMois } from '../components/piquant/Evenements';
import { article, jour, texteBraquage, texteInde } from '../components/piquant/histoire';
import { ApercuJournal, JournalPlein, resume } from '../components/piquant/Journal';
import { Bobines, Bouton, carteVignette, Entete, Panneau, pseudo, Rond } from '../components/piquant/pieces';
import s from '../components/piquant/piquant.module.css';
import { nb, pts, tonCinema } from '../components/piquant/textes';
import { FeuilleTirage, formatPullTimeFr, TousLesTirages, type FiltreTirages } from '../components/piquant/Tirages';
import { voyage as tracerVoyage, type Voyage } from '../components/piquant/voyage';
import { useApp } from '../context/AppContext';
import { vignetteCassette } from '../monde/cassettesEchange';
import { photoUne } from '../monde/reportage';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';

type Programme = (qui: LineupSheetTarget) => void;
/** Une programmation publiée ne change plus : la une, les exploits et la feuille se partagent la même. */
type LireProgramme = (userId: string) => Promise<BoxOfficePlayerLineup>;

const SECOURS = '/scenes/la-place-jour.jpg';

/** La photo est faite sur place, avec le vrai cinéma et le vrai villageois du gagnant. */
function PhotoUne({ blog, lire }: { blog: BlogPiquant; lire: LireProgramme }) {
  const [src, setSrc] = useState<string | null>(null);
  const semaine = blog.weeks[blog.weeks.length - 1];
  const w = semaine.winner!;
  useEffect(() => {
    let actif = true;
    lire(w.user_id)
      .then((l) => l.rooms.map((r) => ({ salle: r.room_number, titre: r.title, url: resolveTmdbPosterUrl(r.poster_path) })), () => [])
      .then((films) => actif ? photoUne(`${semaine.week_key}-${w.user_id}-${films.length}`, w.handle.replace(/^@/, ''), w.avatar ?? null, films) : null)
      .then((url) => actif && url && setSrc(url), () => actif && setSrc(SECOURS));
    return () => {
      actif = false;
    };
  }, [semaine, w, lire]);
  return src && <img src={src} alt={`Erickson et ${pseudo(w.handle)} devant son cinéma`} draggable={false} />;
}

/** Une cassette en 3D, ou l'affiche du film sans WebGL. */
function Vignette({ carte }: { carte: Parameters<typeof carteVignette>[0] | null }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!carte) return;
    let actif = true;
    void vignetteCassette(carteVignette(carte), 1.5).then((v) => actif && setSrc(v ?? resolveTmdbPosterUrl(carte.poster_path)));
    return () => {
      actif = false;
    };
  }, [carte]);
  return src ? <img src={src} alt="" draggable={false} loading="lazy" /> : null;
}

function Exploits({ blog, lire, onProgramme }: { blog: BlogPiquant; lire: LireProgramme; onProgramme: Programme }) {
  const coup = blog.exploits.find((e) => e.category === 'plus_gros_braquage');
  const inde = blog.exploits.find((e) => e.category === 'meilleur_coup_inde');
  const m = (coup?.metadata ?? {}) as { title?: string; room_number?: number; poster_path?: string; case_display_name?: string; score_with?: number; score_without?: number };
  const [cassette, setCassette] = useState<Parameters<typeof carteVignette>[0] | null>(null);
  const [auteur, salle] = [coup?.user_id, m.room_number];
  useEffect(() => {
    if (!auteur) return;
    let actif = true;
    lire(auteur).then((l) => {
      const r = l.rooms.find((x) => x.room_number === salle);
      if (actif && r) setCassette({ id: `braquage-${l.week_key}`, video_id: `braquage-${l.week_key}`, titre: r.title, rarity: r.rarity, case_finish_code: r.case_finish_code, stickers: r.stickers, poster_path: r.poster_path });
    }, () => undefined);
    return () => {
      actif = false;
    };
  }, [auteur, salle, lire]);
  if (!coup && !inde) return null;
  const n = blog.weeks.length;
  const boitier = m.case_display_name ? formatCaseName(null, m.case_display_name) : 'Standard';
  return (
    <section className={s.carte}>
      <Panneau titre="Les scènes cultes" sous="Les exploits de la semaine" />
      {coup && (
        <div className={s.exploit}>
          <div className={s.boite}><Vignette carte={cassette} /></div>
          <div>
            <p className={s.sur}>Plus Gros Braquage</p>
            <p className={s.points}>+{pts(coup.score_value ?? 0)}</p>
            <p><b>{pseudo(coup.handle)}</b><br />{texteBraquage({ titre: m.title ?? '', boitier: boitier === 'Standard' ? null : boitier, sans: m.score_without ?? 0, total: m.score_with ?? 0 }, n)}</p>
            {coup.user_id && (
              <button type="button" className={s.lien} onClick={() => onProgramme({ userId: coup.user_id!, handle: coup.handle, badge: 'Plus Gros Braquage', highlightRoom: m.room_number, highlightTitle: m.title })}>
                Voir la programmation
              </button>
            )}
          </div>
        </div>
      )}
      {inde && (
        <div className={s.exploit}>
          <Rond qui={inde.handle} avatar={inde.avatar} className={s.indeRond} />
          <div>
            <p className={s.sur}>Meilleur Coup Indé</p>
            <p className={s.points}>{pts(inde.score_value ?? 0)}</p>
            <p><b>{pseudo(inde.handle)}</b><br />{texteInde(inde.combos ?? [], n)}</p>
            {inde.user_id && (
              <button type="button" className={s.lien} onClick={() => onProgramme({ userId: inde.user_id!, handle: inde.handle, badge: 'Meilleur Coup Indé' })}>
                Voir la programmation
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

const plus = (d: number) => (d === 1 ? '1er' : `${d}e`);

function Blog({ blog, onVue }: { blog: BlogPiquant; onVue: (v: string) => void }) {
  const { user, showToast, setShardsBalanceDirect } = useApp();
  const [feuille, setFeuille] = useState<LineupSheetTarget | null>(null);
  const [programme, setProgramme] = useState<BoxOfficePlayerLineup | null>(null);
  const [chargement, setChargement] = useState(false);
  const [tout, setTout] = useState(false);
  const [gains, setGains] = useState(blog.pending);
  const [prise, setPrise] = useState(false);
  const [tirages, setTirages] = useState<HallOfFameEntry[]>([]);
  const [tirage, setTirage] = useState<HallOfFameEntry | null>(null);
  const [evenement, setEvenement] = useState<MonthlyEventSummary | null>(null);
  const [params] = useSearchParams();
  const [voyage, setVoyage] = useState<Voyage | null>(null);

  const { week, weeks, rewards } = blog;
  const semaine = weeks[weeks.length - 1];
  const une = useMemo(() => article(weeks), [weeks]);
  const w = semaine.winner;

  const lire = useMemo<LireProgramme>(() => {
    const deja = new Map<string, Promise<BoxOfficePlayerLineup>>();
    return (id) => {
      let p = deja.get(id);
      if (!p) {
        p = api.getProgrammationPubliee(id, week.week_key);
        deja.set(id, p);
        p.catch(() => deja.delete(id));
      }
      return p;
    };
  }, [week.week_key]);

  const ouvrir = useCallback<Programme>((qui) => {
    sound.click(1.04);
    setFeuille(qui);
    setProgramme(null);
    setChargement(true);
    lire(qui.userId).then(setProgramme, () => undefined).finally(() => setChargement(false));
  }, [lire]);

  // La carte se calcule après le premier affichage : un an de trajets prend un peu de temps sur un téléphone
  useEffect(() => {
    const id = window.setTimeout(() => setVoyage(tracerVoyage(weeks)), 60);
    return () => window.clearTimeout(id);
  }, [weeks]);

  useEffect(() => {
    let actif = true;
    api.getTirages().then((l) => actif && setTirages(l.slice(0, 8)), () => undefined);
    api.listMonthlyEvents().then((l) => actif && setEvenement(l.find((e) => e.is_active) ?? null), () => undefined);
    return () => {
      actif = false;
    };
  }, []);

  // À égalité, deux cinémas ont la même place, donc le même gain
  const top = [...(week.top_players ?? [])].sort((a, b) => b.score - a.score);
  const place = (score: number) => 1 + top.filter((x) => x.score > score).length;
  const moi = top.find((x) => x.is_me);
  const score = week.my_score ?? 0;
  const rang = moi ? place(moi.score) : week.is_auto_renewed || !score ? null : week.my_rank;
  const total = gains.reduce((a, g) => a + g.bobines, 0);
  const cestMoi = Boolean(user && w && w.user_id === user.id);
  const gainUne = cestMoi && gains.some((g) => g.week_key === semaine.week_key);

  const prendre = async () => {
    if (prise) return;
    setPrise(true);
    try {
      const r = await api.claimBoxOfficeRewards();
      setShardsBalanceDirect(r.shards_balance);
      setGains([]);
      if (r.bobines) {
        sound.shardsGain();
        showToast(`+${nb(r.bobines)} Bobines`);
      }
    } catch {
      showToast('Récompense pas encore prise. Réessaie dans un instant.');
    } finally {
      setPrise(false);
    }
  };

  return (
    <>
      <article className={s.carte}>
        {w ? (
          <div className={s.photo}><PhotoUne blog={blog} lire={lire} /><span className={s.critique}>Critique</span></div>
        ) : (
          <img className={s.portrait} src="/piquant/erickson-surpris.png" alt="Erickson, surpris" />
        )}
        <div className={s.corps}>
          {w && <p className={s.qui}>Le cinéma de {pseudo(w.handle)}</p>}
          <h1>{une.titre}</h1>
          <p>{une.texte}</p>
          <p className={s.signature}>Par Erickson, {jour(semaine.date)}</p>
          {w && w.user_id !== user?.id && <Bouton onClick={() => ouvrir({ userId: w.user_id, handle: w.handle, badge: 'Numéro 1 de la semaine' })}>Voir sa programmation</Bouton>}
        </div>
        {w && rewards.length > 0 && (
          <div className={s.prix}>
            <p className={s.sur}>1er sur {nb(semaine.players)} cinéma{semaine.players > 1 ? 's' : ''}</p>
            <p className={s.qui}>{cestMoi ? 'Tu gagnes' : `${pseudo(w.handle)} gagne`}</p>
            <p className={s.somme}><img src="/ile-c/bobine.svg" alt="" width={34} height={34} draggable={false} />{nb(rewards[0])} Bobines</p>
            {gainUne && <Bouton disabled={prise} onClick={() => void prendre()}>{total > rewards[0] ? `Prendre mes ${nb(total)} Bobines` : 'Prendre ma récompense'}</Bouton>}
          </div>
        )}
      </article>

      {user && (
        <section className={`${s.carte} ${s.moi}`}>
          <div className={s.moiLigne}>
            <Rond qui={user.username ?? ''} avatar={user.avatar} taille={60} />
            <div>
              <b>Ton cinéma</b>
              {score > 0 && <><br />{pts(score)}</>}
              <br />
              {tonCinema({ rang: rang ?? null, score, premier: top[0]?.score ?? 0, podium: top[2]?.score ?? 0, dixieme: top[9]?.score ?? 0, reconduit: Boolean(week.is_auto_renewed), enPhoto: cestMoi })}
            </div>
            {rang != null && <span className={s.rangMoi}>{plus(rang)}</span>}
          </div>
          {total > 0 && !gainUne && (
            <div className={s.moiGain}>
              <span>
                <Bobines n={total} taille={28} />
                {(gains.length > 1 || gains[0].week_key !== semaine.week_key) && <small>{gains.length > 1 ? `Tes gains de ${gains.length} semaines` : `Semaine ${Number(gains[0].week_key.split('W')[1])}, ${plus(gains[0].place)}`}</small>}
              </span>
              <Bouton court disabled={prise} onClick={() => void prendre()}>Prendre</Bouton>
            </div>
          )}
        </section>
      )}

      {evenement && (
        <section className={s.carte}>
          <Panneau titre="L’événement du mois" sous={evenement.title} />
          <div className={s.piedCarte} style={{ borderTop: 0 }}><Bouton onClick={() => onVue('evenements')}>{evenement.joined ? 'Voir mon classement' : 'Voir l’événement'}</Bouton></div>
        </section>
      )}

      <Exploits blog={blog} lire={lire} onProgramme={ouvrir} />

      {top.length > 0 && (
        <section className={s.carte}>
          <Panneau titre="Le top 10 des cinémas" sous={rewards.length ? 'Chacun gagne des Bobines' : undefined} />
          <ol className={s.top}>
            {top.slice(0, tout ? 10 : 3).map((x) => (
              <li key={x.user_id} data-moi={x.is_me}>
                <span className={s.place}>{place(x.score)}</span>
                <TimbreProfil pseudo={x.handle} avatar={x.avatar} />
                <button type="button" className={s.ligne} aria-label={`Programmation de ${pseudo(x.handle)}`} onClick={() => ouvrir({ userId: x.user_id, handle: x.handle, badge: `${plus(place(x.score))} de la semaine` })}>
                  <span>{pseudo(x.handle)}{rewards.length > 0 && <Bobines n={rewards[place(x.score) - 1] ?? 0} taille={18} />}</span>
                  <span className={s.score}>{nb(x.score)}</span>
                </button>
              </li>
            ))}
          </ol>
          {top.length > 3 && !tout && <div className={s.pied}><Bouton clair onClick={() => setTout(true)}>Voir le top 10 complet</Bouton></div>}
        </section>
      )}

      {tirages.length > 0 && (
        <section className={`${s.carte} ${s.nuit}`}>
          <Panneau titre="Arrêt sur image" sous="Les plus beaux tirages de l’archipel" />
          <ul className={s.etagere}>
            {tirages.map((t) => {
              const r = normalizeRarity(t.rarity);
              return <Tirage key={t.id} t={t} rarete={r === 'iconic' ? 'iconic' : 'mythic'} onRevoir={() => { sound.click(1.05); setTirage(t); }} />;
            })}
          </ul>
          <div className={s.pied}><Bouton clair onClick={() => onVue('tirages')}>Tous les tirages</Bouton></div>
        </section>
      )}

      {voyage && voyage.etapes.length > 0 && (
        <section className={s.carte}>
          <Panneau titre="Journal de voyage" sous={resume(voyage)} />
          <ApercuJournal voyage={voyage} onOuvrir={() => onVue('carte')} />
          <div className={s.piedCarte}><Bouton onClick={() => onVue('carte')}>Ouvrir la carte de l’année</Bouton></div>
        </section>
      )}

      {params.get('vue') === 'carte' && voyage && voyage.etapes.length > 0 && <JournalPlein voyage={voyage} moi={user?.id ?? null} onFermer={() => onVue('')} />}
      <FeuilleProgrammation joueur={feuille} programmation={programme} chargement={chargement} onFermer={() => setFeuille(null)} />
      <FeuilleTirage tirage={tirage} onFermer={() => setTirage(null)} />
    </>
  );
}

function Tirage({ t, rarete, onRevoir }: { t: HallOfFameEntry; rarete: 'iconic' | 'mythic'; onRevoir: () => void }) {
  const carte = useMemo(() => ({ ...t, titre: t.card_title || 'Cassette' }), [t]);
  return (
    <li>
      <button type="button" className={s.tirage} aria-label={`Revoir le tirage de ${pseudo(t.username)}`} onClick={onRevoir}>
        <Vignette carte={carte} />
        <span className={s.lecture} aria-hidden="true"><svg width="18" height="18" viewBox="0 0 18 18"><path d="M5 2.5v13L16 9z" fill="currentColor" /></svg></span>
      </button>
      <div className={s.planche} />
      <span className={`ilec-pill ilec-pill--${rarete}`}>{rarete === 'iconic' ? 'Iconic' : 'Mythic'}</span>
      <p>{pseudo(t.username)}</p>
      <small>{formatPullTimeFr(t.pulled_at)}</small>
    </li>
  );
}

/** Erickson garde le résultat pour lui tant que la séance n'est pas vue. */
function Ferry({ onVoir }: { onVoir: () => void }) {
  return (
    <section className={`${s.carte} ${s.avis} ${s.ferry}`}>
      <div className={s.quai}>
        <svg width="430" height="300" viewBox="-39 0 430 300" aria-hidden="true">
          <circle cx="292" cy="58" r="26" fill="#ffcf3f" /><path d="M36 76c4-16 26-20 36-8 14-8 32 0 32 14H34z" fill="#fff" /><rect x="-39" y="196" width="430" height="104" fill="#5fb6c4" /><path d="M238 196c8-30 30-42 52-36 20 6 34 20 40 36z" fill="#2c6a4c" />
          <g stroke="#1f2a4d" strokeWidth="4" strokeLinejoin="round"><path d="M168 150h84v52h-84z" fill="#fff" /><path d="M206 112h26v38h-26z" fill="#c8322a" /><path d="M44 200h252l-34 58H78z" fill="#c8322a" /><path d="M49 209h242l-6 11H56z" fill="#fff" /></g>
          <g fill="#1f2a4d"><circle cx="190" cy="176" r="8" /><circle cx="228" cy="176" r="8" /></g>
          <path d="M-44 252q22-14 44 0t44 0 44 0 44 0 44 0 44 0 44 0 44 0 44 0 44 0v48H-44z" fill="#3f9aab" />
        </svg>
        <img src="/piquant/erickson.png" alt="Erickson sur le pont du ferry" draggable={false} />
      </div>
      <div>
        <h1>Attention, spoiler</h1>
        <p>Tu n’as pas encore vu ta séance. Je reste sur le ferry et je ne dis rien.</p>
        <Bouton onClick={onVoir}>Voir mon Tape Report</Bouton>
      </div>
    </section>
  );
}

function Avis({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className={`${s.carte} ${s.avis}`}>
      <img className={s.portrait} src="/piquant/erickson-surpris.png" alt="Erickson, surpris" draggable={false} />
      <div>
        <h1>{titre}</h1>
        {children}
      </div>
    </section>
  );
}

export function BoxOfficePage() {
  const { user, refreshTapeReport } = useApp();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [blog, setBlog] = useState<BlogPiquant | null>(null);
  const [panne, setPanne] = useState(false);
  const [aVoir, setAVoir] = useState<string | null>(null);
  const vue = params.get('vue');
  const joueur = user?.tutorial_completed ? user.id : null;

  const charger = useCallback(async () => {
    setPanne(false);
    try {
      const [b, rapport] = await Promise.all([api.getBlogPiquant(), joueur ? refreshTapeReport() : null]);
      setAVoir(rapport?.has_pending ? rapport.pending_week_key ?? null : null);
      setBlog(b);
    } catch {
      setBlog(null);
      setPanne(true);
    }
  }, [joueur, refreshTapeReport]);
  useEffect(() => {
    void charger();
  }, [charger]);

  // Fermer la carte ou une page du blog ne la laisse pas dans l'historique
  const aller = (v: string) => setParams(v ? { vue: v } : {}, { replace: !v });
  const sousPage = vue === 'tirages' || vue === 'evenements';
  const rarete = params.get('rarete');
  const filtre: FiltreTirages = rarete === 'iconic' || rarete === 'mythic' ? rarete : 'pulls';

  let contenu: React.ReactNode;
  if (vue === 'tirages') contenu = <TousLesTirages filtre={filtre} onFiltre={(f) => setParams({ vue: 'tirages', ...(f === 'pulls' ? {} : { rarete: f }) }, { replace: true })} />;
  else if (vue === 'evenements') contenu = <EvenementDuMois />;
  else if (panne) contenu = <Avis titre="Blog hors ligne"><p>La pellicule a cassé. J’ai du scotch, donne-moi deux minutes.</p><Bouton onClick={() => void charger()}>Réessayer</Bouton></Avis>;
  else if (!blog) contenu = <section className={s.carte}><p className={s.attente}>Le ferry arrive…</p></section>;
  else if (!blog.weeks.length) contenu = <Avis titre="Bientôt la première une"><p>Elle sort après le prochain Tape Report, mercredi à 15h.</p></Avis>;
  else if (aVoir && aVoir === blog.week.week_key) contenu = <Ferry onVoir={() => navigate(`/tape-report/${aVoir}`, { state: { retour: '/box-office' } })} />;
  else contenu = <Blog blog={blog} onVue={aller} />;

  return (
    <div className={s.blog}>
      <Entete retour={sousPage} onQuitter={() => (sousPage ? aller('') : navigate('/'))} />
      {contenu}
    </div>
  );
}
