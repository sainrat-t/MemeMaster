/**
 * Le Ciné-Club : le salon des amis (manifeste §11.3). Un tableau de post-it partagé, les scores du
 * dernier Tape Report, et mes clubs (créer, rejoindre avec un code, partager, quitter).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Plus, Share2 } from 'lucide-react';
import { api } from '../api/api';
import { ApiError } from '../api/client';
import type { ClubMembre, ClubResume, ClubTableau, CineClubInvitePreview, MesClubs } from '../api/types';
import { clubRetenu, retenirClub } from '../components/club/clubActif';
import { TableauClub } from '../components/club/TableauClub';
import {
  FeuilleProgrammation,
  formatWeekLabel,
  type LineupSheetTarget,
  type ProgrammationJoueur,
} from '../components/FeuilleProgrammation';
import { useApp } from '../context/AppContext';
import { getPublicWebOrigin } from '../native/runtime';
import { shareOrCopyUrl } from '../native/share';
import { sound } from '../poc/sound.js';
import { Avatar, BulleBoby, EnTeteAppli, formatEntierFr } from '../ui';
import s from './CineClubPage.module.css';

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const motErreur = (e: unknown, defaut: string) => (e instanceof ApiError && !/^HTTP /.test(e.message) ? e.message : defaut);

export function CineClubPage() {
  const { pathname } = useLocation();
  const { inviteCode } = useParams<{ inviteCode?: string }>();
  const navigate = useNavigate();
  const [mes, setMes] = useState<MesClubs | null>(null);
  const [erreur, setErreur] = useState(false);
  const [clubId, setClubId] = useState<string | null>(clubRetenu);

  const charger = useCallback(async () => {
    setErreur(false);
    try {
      setMes(await api.getMesClubs());
    } catch {
      setErreur(true);
    }
  }, []);
  useEffect(() => {
    void charger();
  }, [charger]);

  const ouvrir = useCallback(
    async (id: string, recharger = false) => {
      retenirClub(id);
      setClubId(id);
      if (recharger) await charger();
      navigate('/cinema', { replace: true });
    },
    [charger, navigate],
  );

  if (pathname.startsWith('/cinema/rejoindre'))
    return <Rejoindre codeInitial={inviteCode ?? ''} mes={mes} onEntrer={(id) => ouvrir(id, true)} />;
  if (pathname === '/cinema/creer') return <Creer onCree={(id) => ouvrir(id, true)} />;

  if (!mes)
    return (
      <div className={s.page}>
        <EnTeteAppli appId="cineclub" titre="Ciné-Club" />
        <main className={s.corps}>
          {erreur ? (
            <>
              <p className={s.message}>Ton Ciné-Club ne se charge pas.</p>
              <button type="button" className="ilec-chip" onClick={() => void charger()}>Réessayer</button>
            </>
          ) : (
            <p className={s.message}>Chargement…</p>
          )}
        </main>
      </div>
    );

  if (mes.clubs.length === 0) return <Rejoindre codeInitial="" mes={mes} onEntrer={(id) => ouvrir(id, true)} />;
  const actif = mes.clubs.find((c) => c.club_id === clubId) ?? mes.clubs[0];
  if (pathname === '/cinema/clubs')
    return <MesClubsVue mes={mes} actif={actif} onOuvrir={(id) => void ouvrir(id)} onQuitte={charger} />;
  return <Club key={actif.club_id} resume={actif} autresNeufs={mes.clubs.some((c) => c !== actif && c.new_notes > 0)} />;
}

// --- Le club : tableau et classement -----------------------------------------------------------

function Club({ resume, autresNeufs }: { resume: ClubResume; autresNeufs: boolean }) {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [tab, setTab] = useState<ClubTableau | null>(null);
  const [neufs, setNeufs] = useState<ReadonlySet<string>>(new Set());
  const [erreur, setErreur] = useState(false);
  const [vue, setVue] = useState<'tableau' | 'classement'>('tableau');
  const lus = useRef(new Set<string>());

  const charger = useCallback(async () => {
    try {
      const t = await api.getClubTableau(resume.club_id);
      setErreur(false);
      setTab(t);
      setNeufs((avant) => new Set(t.notes.filter((n) => !lus.current.has(n.id) && (n.is_new || avant.has(n.id))).map((n) => n.id)));
      if (t.notes.some((n) => n.is_new)) api.marquerTableauLu(resume.club_id).catch(() => undefined);
    } catch {
      setErreur(true);
    }
  }, [resume.club_id]);

  // Le tableau est partagé : on relit quand le joueur revient dans l'appli, et de temps en temps
  useEffect(() => {
    void charger();
    const relire = () => {
      if (document.visibilityState === 'visible') void charger();
    };
    const id = window.setInterval(relire, 30_000);
    document.addEventListener('visibilitychange', relire);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', relire);
    };
  }, [charger]);

  const onLu = useCallback((id: string) => {
    lus.current.add(id);
    setNeufs((a) => {
      if (!a.has(id)) return a;
      const b = new Set(a);
      b.delete(id);
      return b;
    });
  }, []);

  const epingler = async (x: number, y: number, message: string) => {
    try {
      const n = await api.epinglerPostIt(resume.club_id, { x, y, message });
      setTab((t) => t && { ...t, notes: [...t.notes.filter((o) => o.id !== n.id), n].slice(-100) });
      return true;
    } catch (e) {
      showToast(motErreur(e, 'Ton post-it n’est pas parti. Réessaie.'));
      return false;
    }
  };

  const retirer = async (id: string) => {
    try {
      await api.retirerPostIt(resume.club_id, id);
      setTab((t) => t && { ...t, notes: t.notes.filter((n) => n.id !== id) });
    } catch (e) {
      showToast(motErreur(e, 'Ton post-it est resté au tableau. Réessaie.'));
    }
  };

  const moi = tab?.members.find((m) => m.is_me);
  return (
    <div className={s.page}>
      <EnTeteAppli
        appId="cineclub"
        titre="Ciné-Club"
        sousTitre={resume.name}
        droite={
          <button type="button" className={`ilec-chip ${s.clubs}`} onClick={() => navigate('/cinema/clubs')}>
            Clubs
            {autresNeufs && <span className="ilec-dot ilec-dot--right" role="img" aria-label="Nouveaux post-it" />}
          </button>
        }
      />
      <div className={s.vues} role="group" aria-label="Affichage">
        <button type="button" className="ilec-chip" aria-pressed={vue === 'tableau'} onClick={() => setVue('tableau')}>Tableau</button>
        <button type="button" className="ilec-chip" aria-pressed={vue === 'classement'} onClick={() => setVue('classement')}>Classement</button>
      </div>
      {!tab || !moi ? (
        <main className={s.corps}>
          <p className={s.message}>{erreur ? 'Le tableau ne se charge pas.' : 'Chargement…'}</p>
          {erreur && <button type="button" className="ilec-chip" onClick={() => void charger()}>Réessayer</button>}
        </main>
      ) : vue === 'tableau' ? (
        <TableauClub notes={tab.notes} neufs={neufs} moi={moi} onLu={onLu} onEpingler={epingler} onRetirer={(id) => void retirer(id)} />
      ) : (
        <Classement tab={tab} />
      )}
    </div>
  );
}

function jourCourt(iso: string | null): string | null {
  if (!iso) return null;
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function Classement({ tab }: { tab: ClubTableau }) {
  const [cible, setCible] = useState<ClubMembre | null>(null);
  const jour = jourCourt(tab.published_at);
  return (
    <main className={s.corps}>
      <div className="ilec-section">
        <h2 className={s.titre}>{jour ? `Tape Report du ${jour}` : 'Membres'}</h2>
        <span className="ilec-section__count">{pluriel(tab.members.length, 'membre')}</span>
      </div>
      {tab.members.map((m, i) => {
        return (
          <button key={m.user_id} type="button" className={`ilec-row ${s.membre}`} onClick={() => { sound.click(1); setCible(m); }}>
            {m.score != null && <span className={s.rang}>{i + 1}</span>}
            <Avatar playerId={m.user_id} pseudo={m.handle} avatar={m.avatar} />
            <span className="ilec-row__text">
              <span className={`ilec-row__title ${s.ligne}`}>{m.is_me ? 'Toi' : m.handle}</span>
              {m.first_film && <span className={`ilec-row__meta ${s.ligne}`}>Salle 1 : {m.first_film}</span>}
            </span>
            {m.score != null && <span className={s.score}>{formatEntierFr(m.score)}</span>}
            <ChevronRight size={20} strokeWidth={3} aria-hidden="true" />
          </button>
        );
      })}
      <ProgrammationMembre tab={tab} membre={cible} onFermer={() => setCible(null)} />
    </main>
  );
}

/** La feuille du Box Office, avec le choix entre la semaine jugée et celle à l'affiche. */
function ProgrammationMembre({ tab, membre, onFermer }: { tab: ClubTableau; membre: ClubMembre | null; onFermer: () => void }) {
  const [semaine, setSemaine] = useState<'passee' | 'encours'>('passee');
  const [data, setData] = useState<ProgrammationJoueur | null>(null);
  const [charge, setCharge] = useState(false);
  const [vide, setVide] = useState<string | undefined>();
  const uid = membre?.user_id;

  useEffect(() => {
    if (uid) setSemaine(tab.week_key ? 'passee' : 'encours');
  }, [uid, tab.week_key]);

  useEffect(() => {
    if (!uid) return;
    let actif = true;
    setData(null);
    setVide(undefined);
    const wk = semaine === 'passee' ? tab.week_key : tab.live_week_key;
    if (!wk) {
      setVide(`Les programmations se dévoilent ${new Date(tab.fog_lifted_at).toLocaleDateString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}.`);
      return;
    }
    setCharge(true);
    const lecture: Promise<ProgrammationJoueur> =
      semaine === 'passee'
        ? api.getBoxOfficePlayerLineup(uid, wk)
        : api.getCineClubMemberLineup(tab.club_id, uid, wk).then((l) => ({
            week_key: l.week_key,
            user_id: l.member_user_id,
            handle: l.handle,
            avatar: l.avatar,
            rank: null,
            final_score: null,
            total_chips: 0,
            total_multi: 0,
            is_auto_renewed: l.is_auto_renewed,
            combos: [],
            rooms: l.rooms.map((r) => ({
              room_number: r.room_number,
              title: r.title,
              poster_path: r.poster_path,
              rarity: r.rarity,
              case_finish_code: r.case_finish_code,
              case_display_name: r.case_display_name ?? 'Standard',
              case_tier: r.case_tier ?? 0,
              stickers: r.stickers ?? [],
            })),
          }));
    lecture
      .then((l) => {
        if (!actif) return;
        if (l.rooms.length) setData(l);
        else setVide('Aucun film cette semaine-là.');
      })
      .catch((e) => {
        if (actif && e instanceof ApiError && e.status === 404) setVide('Aucun film cette semaine-là.');
      })
      .finally(() => {
        if (actif) setCharge(false);
      });
    return () => {
      actif = false;
    };
  }, [uid, semaine, tab.week_key, tab.live_week_key, tab.club_id, tab.fog_lifted_at]);

  const joueur = useMemo<LineupSheetTarget | null>(() => (membre ? { userId: membre.user_id, handle: membre.handle } : null), [membre]);
  return (
    <FeuilleProgrammation
      joueur={joueur}
      programmation={data}
      chargement={charge}
      onFermer={onFermer}
      vide={vide}
      entete={
        <div className={s.semaines} role="group" aria-label="Semaine">
          {tab.week_key && (
            <button type="button" className="ilec-chip" aria-pressed={semaine === 'passee'} onClick={() => setSemaine('passee')}>
              {formatWeekLabel(tab.week_key)}
            </button>
          )}
          <button type="button" className="ilec-chip" aria-pressed={semaine === 'encours'} onClick={() => setSemaine('encours')}>
            Cette semaine
          </button>
        </div>
      }
    />
  );
}

// --- Mes clubs ---------------------------------------------------------------------------------

function Tetes({ membres, grand }: { membres: { user_id: string; handle: string; avatar?: ClubMembre['avatar'] }[]; grand?: boolean }) {
  return (
    <span className={s.tetes} aria-hidden="true">
      {membres.slice(0, 5).map((m) => (
        <Avatar key={m.user_id} playerId={m.user_id} pseudo={m.handle} avatar={m.avatar} taille={grand ? 'md' : 'sm'} />
      ))}
    </span>
  );
}

function Entree({ titre, meta, vers }: { titre: string; meta?: string; vers: string }) {
  const navigate = useNavigate();
  return (
    <button type="button" className="ilec-row ilec-row--empty" onClick={() => { sound.click(1); navigate(vers); }}>
      <span className="ilec-row__num"><Plus size={20} strokeWidth={3} aria-hidden="true" /></span>
      <span className="ilec-row__text">
        <span className={`ilec-row__title ${s.bloc}`}>{titre}</span>
        {meta && <span className={`ilec-row__meta ${s.bloc}`}>{meta}</span>}
      </span>
    </button>
  );
}

function MesClubsVue({ mes, actif, onOuvrir, onQuitte }: { mes: MesClubs; actif: ClubResume; onOuvrir: (id: string) => void; onQuitte: () => Promise<void> }) {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [confirme, setConfirme] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const seul = actif.members.length === 1;

  const partager = async () => {
    sound.click(1.05);
    const r = await shareOrCopyUrl({
      url: `${getPublicWebOrigin()}/cinema/rejoindre/${actif.invite_code}`,
      title: actif.name,
      text: `Rejoins mon Ciné-Club « ${actif.name} » avec le code ${actif.invite_code}.`,
    });
    if (r === 'copied') showToast('Lien du club copié');
    else if (r === 'failed') showToast('Le partage n’a pas marché. Donne le code.');
  };

  const quitter = async () => {
    setOccupe(true);
    try {
      await api.quitterClub(actif.club_id);
      showToast(`Tu as quitté ${actif.name}`);
      setConfirme(false);
      await onQuitte();
    } catch (e) {
      showToast(motErreur(e, 'Tu es toujours dans le club. Réessaie.'));
    } finally {
      setOccupe(false);
    }
  };

  return (
    <div className={s.page}>
      <EnTeteAppli appId="cineclub" titre="Mes clubs" onRetour={() => navigate('/cinema')} />
      <main className={s.corps}>
        <section className={s.actif} aria-label={actif.name}>
          <div className={s.actifHaut}>
            <span className="ilec-row__text">
              <span className={`ilec-row__title ${s.bloc}`}>{actif.name}</span>
              <span className={`ilec-row__meta ${s.bloc}`}>{pluriel(actif.members.length, 'membre')}</span>
            </span>
            <Tetes membres={actif.members} />
          </div>
          <div className={s.code}>
            <span>
              <span className={s.codeLibelle}>Code du club</span>
              <span className={s.codeValeur}>{actif.invite_code}</span>
            </span>
            <button type="button" className={`ilec-btn ilec-btn--s ${s.partager}`} onClick={() => void partager()}>
              <Share2 size={18} strokeWidth={2.8} aria-hidden="true" />
              Partager
            </button>
          </div>
          {confirme ? (
            <div className={s.confirme}>
              <p>
                {seul ? 'Tu es la dernière personne : le club ferme et son tableau disparaît.' : 'Tes post-it restent au tableau. Tu pourras revenir avec le code.'}
                {actif.has_trade_offer && ' Ton offre d’échange au club est annulée.'}
              </p>
              <div className={s.boutons}>
                <button type="button" className="ilec-chip" onClick={() => setConfirme(false)}>Rester</button>
                <button type="button" className={`ilec-chip ${s.danger}`} disabled={occupe} onClick={() => void quitter()}>Quitter le club</button>
              </div>
            </div>
          ) : (
            <button type="button" className={s.quitter} onClick={() => setConfirme(true)}>Quitter ce club</button>
          )}
        </section>
        {mes.clubs.filter((c) => c !== actif).map((c) => (
          <button key={c.club_id} type="button" className={`ilec-row ${s.membre}`} onClick={() => { sound.click(1); onOuvrir(c.club_id); }}>
            <span className="ilec-row__text">
              <span className={`ilec-row__title ${s.ligne}`}>{c.name}</span>
              <span className={`ilec-row__meta ${s.ligne}`}>
                {pluriel(c.members.length, 'membre')}
                {c.new_notes > 0 && ` · ${c.new_notes > 1 ? `${c.new_notes} nouveaux` : '1 nouveau'} post-it`}
              </span>
            </span>
            <Tetes membres={c.members} />
          </button>
        ))}
        <Entree titre="Rejoindre avec un code" vers="/cinema/rejoindre" />
        <Entree titre="Créer un club" vers="/cinema/creer" />
      </main>
    </div>
  );
}

// --- Rejoindre, créer --------------------------------------------------------------------------

const LONGUEUR_CODE = 8;
/** Les premiers clubs ont parfois un code plus court. */
const LONGUEUR_MIN = 4;

function Rejoindre({ codeInitial, mes, onEntrer }: { codeInitial: string; mes: MesClubs | null; onEntrer: (id: string) => Promise<void> }) {
  const navigate = useNavigate();
  const [code, setCode] = useState(codeInitial.toUpperCase());
  const [apercu, setApercu] = useState<CineClubInvitePreview | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const sansClub = mes != null && mes.clubs.length === 0;

  useEffect(() => {
    setApercu(null);
    setErreur(null);
    if (code.length < LONGUEUR_MIN) return;
    let actif = true;
    const id = window.setTimeout(() => {
      api.previewCineClubInvite(code).then(
        (p) => actif && setApercu(p),
        (e) => actif && setErreur(e instanceof ApiError && e.status === 404 ? 'Aucun club n’a ce code.' : 'Impossible de vérifier ce code. Réessaie.'),
      );
    }, code.length < LONGUEUR_CODE ? 700 : 0);
    return () => {
      actif = false;
      window.clearTimeout(id);
    };
  }, [code]);

  const dejaDedans = Boolean(apercu && mes?.clubs.some((c) => c.club_id === apercu.club_id));
  const complet = Boolean(apercu && !dejaDedans && apercu.members_count >= apercu.max_members);

  const entrer = async () => {
    if (!apercu || occupe) return;
    setOccupe(true);
    try {
      if (!dejaDedans) await api.joinCineClub(code);
      sound.click(1.08);
      await onEntrer(apercu.club_id);
    } catch (e) {
      setErreur(motErreur(e, 'Tu n’as pas pu entrer dans le club. Réessaie.'));
      setOccupe(false);
    }
  };

  return (
    <div className={s.page}>
      <EnTeteAppli
        appId="cineclub"
        titre={sansClub ? 'Ciné-Club' : 'Rejoindre un club'}
        onRetour={sansClub ? undefined : () => navigate(mes ? '/cinema/clubs' : '/cinema')}
      />
      <main className={`${s.corps} ${s.aere}`}>
        <BulleBoby texte="Un ami t’a donné un code ? Tape-le ici, je t’ouvre la porte." />
        <label className={s.champ}>
          Code du club
          <input
            className={s.saisieCode}
            value={code}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, LONGUEUR_CODE))}
          />
        </label>
        {erreur && <p className={s.message} role="alert">{erreur}</p>}
        {apercu && (
          <section className={s.apercu} aria-label={apercu.club_name}>
            <span className={s.apercuNom}>{apercu.club_name}</span>
            <span className="ilec-row__meta">Créé par {apercu.owner_handle.replace(/^@/, '')} · {pluriel(apercu.members_count, 'membre')}</span>
            {apercu.members && <Tetes membres={apercu.members} grand />}
            <button type="button" className="ilec-btn ilec-btn--block" disabled={occupe || complet} onClick={() => void entrer()}>
              {dejaDedans ? 'Ouvrir le club' : complet ? 'Club complet' : 'Rejoindre le club'}
            </button>
          </section>
        )}
        <Entree titre="Créer un club" meta="Tu reçois un code à partager" vers="/cinema/creer" />
      </main>
    </div>
  );
}

function Creer({ onCree }: { onCree: (id: string) => Promise<void> }) {
  const navigate = useNavigate();
  const [nom, setNom] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);
  const net = nom.trim();

  const creer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (net.length < 2 || occupe) return;
    setOccupe(true);
    setErreur(null);
    try {
      const club = await api.createCineClub(net);
      sound.click(1.08);
      if (club.club_id) await onCree(club.club_id);
      // Le code à partager est la suite naturelle d'un club tout neuf
      navigate('/cinema/clubs', { replace: true });
    } catch (err) {
      setErreur(motErreur(err, 'Le club n’est pas créé. Réessaie.'));
      setOccupe(false);
    }
  };

  return (
    <div className={s.page}>
      <EnTeteAppli appId="cineclub" titre="Créer un club" onRetour={() => navigate(-1)} />
      <main className={s.corps}>
        <form className={s.formulaire} onSubmit={(e) => void creer(e)}>
          <label className={s.champ}>
            Nom du club
            <input className={s.saisieNom} value={nom} maxLength={32} autoComplete="off" autoFocus onChange={(e) => setNom(e.target.value)} />
          </label>
          {erreur && <p className={s.message} role="alert">{erreur}</p>}
          <button type="submit" className="ilec-btn ilec-btn--block" disabled={net.length < 2 || occupe}>Créer le club</button>
        </form>
      </main>
    </div>
  );
}
