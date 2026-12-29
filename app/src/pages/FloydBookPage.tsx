// FloydBook : le profil d'un joueur, tenu par Floyd le facteur. Une appli à part, avec ses propres couleurs (M§22.8)
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Plus, Share2, X } from 'lucide-react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { RARITY_LABELS, normalizeRarity } from '../api/cardMapper';
import { ApiError } from '../api/client';
import type { FloydbookProfil } from '../api/types';
import { cleanHandle, FeuilleProgrammation, type ProgrammationJoueur } from '../components/FeuilleProgrammation';
import { FeuilleSouhaits, SOUHAITS_MAX, useSouhaits } from '../components/echange/pieces';
import { LogoFloydbook } from '../components/floydbook/Acces';
import {
  Bloc, Cachet, Cassette, Fait, Floyd, imageTrophee, nomTrophee, numero, Picto, Portrait, PortraitFloyd, Publication, TimbreAbsent, TimbreGeant,
} from '../components/floydbook/pieces';
import { useApp } from '../context/AppContext';
import { useParrainage, type ParrainageEtat } from '../hooks/useParrainage';
import { urlVisiteIle } from '../hooks/useVoyageIle';
import { FLOYD, GENRES_FACHES, HUMEURS, METAUX, replique, TROPHEES } from '../i18n/floydbook';
import { getPublicWebOrigin } from '../native/runtime';
import { shareOrCopyUrl } from '../native/share';
import { GENRE_META } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { formatEntierFr, usePhoneNav } from '../ui';
import s from './FloydBookPage.module.css';

const ONGLETS = [
  ['mur', 'Mur'],
  ['infos', 'Infos'],
  ['album', 'Album'],
  ['trophees', 'Trophées'],
] as const;
type Onglet = (typeof ONGLETS)[number][0];

const SEMAINE_MS = 7 * 864e5;
const multi = (n: number) => n.toFixed(2).replace('.', ',');
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
/** Dimanche, 20h01 */
function jourHeure(t: number): string {
  const d = new Date(t);
  const jour = d.toLocaleDateString('fr-FR', { weekday: 'long' });
  return `${jour.charAt(0).toUpperCase()}${jour.slice(1)}, ${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
}

// L'écran d'ouverture ne passe qu'une fois par visite de l'appli
let dejaOuvert = false;

export function FloydBookPage() {
  const { username } = useParams<{ username?: string }>();
  const { handle } = useParams<{ handle?: string }>();
  const cible = handle || username ? cleanHandle(handle || username || '') : null;
  const { user, prefs, showToast } = useApp();
  const [params] = useSearchParams();
  const onglet = (ONGLETS.find(([id]) => id === params.get('onglet'))?.[0] ?? 'mur') as Onglet;
  const [profil, setProfil] = useState<FloydbookProfil | null>(null);
  const [panne, setPanne] = useState<'introuvable' | 'reseau' | null>(null);
  const reduit = prefs.reduced_motion || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const [ouverture, setOuverture] = useState(!dejaOuvert && !reduit);
  const demande = useRef(0);

  const charger = useCallback(async () => {
    const n = ++demande.current;
    setPanne(null);
    try {
      const p = await api.getFloydbook(cible);
      if (demande.current === n) setProfil(p);
    } catch (e) {
      if (demande.current === n) setPanne(e instanceof ApiError && e.status === 404 ? 'introuvable' : 'reseau');
    }
  }, [cible]);

  useEffect(() => {
    setProfil(null);
    void charger();
  }, [charger, user?.id]);

  useEffect(() => {
    if (!ouverture) return;
    const t = window.setTimeout(() => {
      dejaOuvert = true;
      setOuverture(false);
    }, 1300);
    return () => window.clearTimeout(t);
  }, [ouverture]);

  const partager = async () => {
    if (!profil?.username) return;
    sound.click(1.04);
    const url = `${getPublicWebOrigin()}/@${profil.username}`;
    const fait = await shareOrCopyUrl({
      title: `@${profil.username} sur FloydBook`,
      text: profil.is_me ? 'Mon profil FloydBook, sur filmarena.' : `Le profil FloydBook de @${profil.username}, sur filmarena.`,
      url,
    });
    if (fait === 'copied') showToast('Lien du profil copié');
    else if (fait === 'failed') showToast(url);
  };

  if (ouverture) return <Ouverture />;
  return (
    <div className={s.appli}>
      <Barre chezMoi={!cible} partager={profil?.username ? () => void partager() : undefined} />
      {profil ? (
        <>
          <Tete profil={profil} onChange={(p) => setProfil((avant) => avant && { ...avant, ...p })} />
          <nav className={s.onglets} aria-label="Rubriques">
            {ONGLETS.map(([id, nom]) => (
              <Link key={id} to={`?onglet=${id}`} replace aria-current={id === onglet ? 'page' : undefined} onClick={() => sound.click(1)}>
                {nom}
              </Link>
            ))}
          </nav>
          <main className={s.corps}>
            {profil.is_me && profil.is_guest && (
              <Bloc titre="Profil d’invité">
                <p className={s.phrase}>Lie ton compte pour garder tes cassettes et partager ton profil.</p>
                <Link to="/account" className={s.lien}>Lier mon compte</Link>
              </Bloc>
            )}
            {onglet === 'mur' && <Mur profil={profil} />}
            {onglet === 'infos' && <Infos profil={profil} />}
            {onglet === 'album' && <Album profil={profil} />}
            {onglet === 'trophees' && <Trophees profil={profil} />}
          </main>
        </>
      ) : panne ? (
        <main className={s.attente}>
          <p>{panne === 'introuvable' ? `Retour à l’expéditeur : @${cible} n’habite pas au village.` : 'Le courrier n’est pas passé.'}</p>
          {panne === 'reseau' && <button type="button" className={s.bouton} onClick={() => void charger()}>Réessayer</button>}
        </main>
      ) : (
        <main className={s.attente} aria-busy="true"><p>Tri du courrier…</p></main>
      )}
    </div>
  );
}

/** Un invité n'a pas encore de pseudo */
const nomDe = (p: FloydbookProfil) => (p.username ? `@${p.username}` : 'Invité');

function Ouverture() {
  return (
    <div className={s.ouverture} role="status" aria-label="Ouverture de FloydBook">
      <div>
        <div className={s.enseigne}>
          <strong>floydbook</strong>
          <span>Tout le village, à portée de bec</span>
        </div>
        <img src="/floydbook/floyd-salue.png" alt="" />
        <div className={s.tri}>
          <div><span /></div>
          Tri du courrier…
        </div>
      </div>
    </div>
  );
}

function Barre({ chezMoi, partager }: { chezMoi: boolean; partager?: () => void }) {
  const navigate = useNavigate();
  const { closeToPlace } = usePhoneNav();
  // Chez un autre joueur, on revient d'où l'on vient ; un lien reçu n'a rien derrière lui
  const revenir = !chezMoi && (window.history.state?.idx ?? 0) > 0;
  return (
    <header className={s.barre}>
      <button
        type="button"
        aria-label={revenir ? 'Revenir en arrière' : 'Quitter FloydBook, retour au village'}
        onClick={() => {
          sound.click(0.96);
          if (revenir) navigate(-1);
          else closeToPlace();
        }}
      >
        {revenir ? <ArrowLeft size={22} strokeWidth={2.8} aria-hidden="true" /> : <X size={22} strokeWidth={2.8} aria-hidden="true" />}
      </button>
      <LogoFloydbook taille={38} />
      <span className={s.mot}>floydbook</span>
      {partager && (
        <button type="button" className={s.partage} aria-label="Partager ce profil" onClick={partager}>
          <Share2 size={21} strokeWidth={2.6} aria-hidden="true" />
        </button>
      )}
    </header>
  );
}

function Tete({ profil, onChange }: { profil: FloydbookProfil; onChange: (p: Partial<FloydbookProfil>) => void }) {
  const { user, showToast } = useApp();
  const [choix, setChoix] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const coupDeBec = async () => {
    if (!profil.username) return;
    setEnvoi(true);
    sound.click(1.12);
    try {
      await api.coupDeBec(profil.username);
      onChange({ poked_today: true });
      showToast(`Floyd prévient @${profil.username}`);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) onChange({ poked_today: true });
      showToast(e instanceof Error ? e.message : 'Le coup de bec n’est pas parti');
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <div className={s.tete}>
      <TimbreGeant avatar={profil.avatar} pseudo={profil.username ?? '?'} semaine={numero(profil.week_key)} />
      <div>
        <h1>{nomDe(profil)}</h1>
        {profil.mood && HUMEURS[profil.mood] && <p>{HUMEURS[profil.mood]}</p>}
        {profil.is_me ? (
          <>
            <button type="button" className={s.lien} onClick={() => setChoix(true)}>
              {profil.mood ? 'Changer d’humeur' : 'Choisir une humeur'}
            </button>
            <Link to="/me" state={{ gardeRobe: true, retour: '/floydbook' }} className={s.lien}>Ouvrir la garde-robe</Link>
          </>
        ) : !user ? (
          <Link to="/welcome" className={s.bouton}>Rejoindre le village</Link>
        ) : user.is_guest ? null : (
          <>
            <button type="button" className={s.bouton} disabled={profil.poked_today || envoi} onClick={() => void coupDeBec()}>
              {profil.poked_today ? 'Coup de bec donné' : 'Coup de bec'}
            </button>
            {profil.username && (
              <Link to={urlVisiteIle(profil.username)} className={s.lien} onClick={() => sound.click(1.04)}>
                Visiter son île
              </Link>
            )}
          </>
        )}
      </div>
      {profil.is_me && <Humeur ouverte={choix} profil={profil} onFermer={() => setChoix(false)} onChange={onChange} />}
    </div>
  );
}

function Humeur({ ouverte, profil, onFermer, onChange }: { ouverte: boolean; profil: FloydbookProfil; onFermer: () => void; onChange: (p: Partial<FloydbookProfil>) => void }) {
  const { showToast } = useApp();
  const boite = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (ouverte) boite.current?.showModal();
    else boite.current?.close();
  }, [ouverte]);

  const choisir = async (mood: string | null) => {
    sound.click(1.06);
    const avant = profil.mood;
    onChange({ mood });
    onFermer();
    try {
      await api.setFloydbookMood(mood);
    } catch (e) {
      onChange({ mood: avant });
      showToast(e instanceof Error ? e.message : 'L’humeur n’a pas changé');
    }
  };

  return (
    <dialog
      ref={boite}
      className={s.humeur}
      aria-label="Ton humeur"
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
      onClick={(e) => e.target === boite.current && onFermer()}
    >
      <div className={s.humeurTitre}>
        <h2>{nomDe(profil)}…</h2>
        <button type="button" aria-label="Fermer" onClick={onFermer}><X size={20} strokeWidth={3} aria-hidden="true" /></button>
      </div>
      <ul>
        {Object.entries(HUMEURS).map(([code, texte]) => (
          <li key={code}>
            <button type="button" aria-pressed={profil.mood === code} onClick={() => void choisir(code)}>{texte}</button>
          </li>
        ))}
        {profil.mood && <li><button type="button" onClick={() => void choisir(null)}>Ne rien afficher</button></li>}
      </ul>
    </dialog>
  );
}

function useInvitation(profil: FloydbookProfil) {
  const { showToast } = useApp();
  const { etat } = useParrainage(profil.is_me && !profil.is_guest);
  const inviter = async () => {
    if (!etat) return;
    sound.click(1.04);
    const url = `${getPublicWebOrigin()}/?ref=${etat.referral_code}`;
    const fait = await shareOrCopyUrl({ title: 'Rejoins-moi sur filmarena', text: `Rejoins filmarena avec mon code ${etat.referral_code} !`, url });
    if (fait === 'copied') showToast('Lien d’invitation copié');
    else if (fait === 'failed') showToast(url);
  };
  return { etat, inviter: () => void inviter() };
}

const plafonne = (e: ParrainageEtat) => e.monthly_rewarded_count >= e.monthly_limit;

function Mur({ profil }: { profil: FloydbookProfil }) {
  const navigate = useNavigate();
  const { etat, inviter } = useInvitation(profil);
  const [feuille, setFeuille] = useState<ProgrammationJoueur | null>(null);
  const [ouverte, setOuverte] = useState(false);
  const [charge, setCharge] = useState(false);
  const { programmation: prog, record, letter } = profil;
  const moi = nomDe(profil);
  const portrait = <Portrait avatar={profil.avatar} pseudo={profil.username ?? '?'} />;
  const trophees = [...profil.trophies].sort((a, b) => b.earned_at.localeCompare(a.earned_at)).slice(0, 3);
  const ouvre = new Date(letter.opens_at).getTime();

  const voirProgramme = () => {
    if (!prog) return;
    sound.click(1);
    setFeuille({
      week_key: prog.week_key, user_id: profil.user_id, handle: profil.username ?? '', avatar: profil.avatar,
      rank: null, final_score: null, total_chips: 0, total_multi: 1, combos: [], rooms: prog.rooms,
    });
    setOuverte(true);
  };
  // Chez soi, le télégramme mène au Tape Report ; chez un autre, à ses salles de la semaine
  const voirRecord = async () => {
    if (!record) return;
    sound.click(1);
    if (profil.is_me) {
      navigate(`/tape-report/${record.week_key}`, { state: { retour: '/floydbook' } });
      return;
    }
    setFeuille(null);
    setOuverte(true);
    setCharge(true);
    try {
      setFeuille(await api.getBoxOfficePlayerLineup(profil.user_id, record.week_key));
    } catch {
      setFeuille(null);
    } finally {
      setCharge(false);
    }
  };

  const timbre = (t: FloydbookProfil['trophies'][number], i: number) => (
    <Publication
      key={t.family}
      image={<PortraitFloyd />}
      qui="Floyd"
      quoi={`a remis un timbre à ${moi}`}
      quand={t.week_key ? `Semaine ${numero(t.week_key)}` : new Date(t.earned_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
    >
      <div className={s.recu}>
        <img src={imageTrophee(t)} alt={nomTrophee(t)} />
      </div>
      <Floyd>{FLOYD.timbre[i % FLOYD.timbre.length]}</Floyd>
    </Publication>
  );

  // Le mur se lit comme un fil : la publication la plus récente en haut. À date égale, le score passe avant ses timbres.
  const publications: { date: number; vue: React.ReactNode }[] = trophees.map((t, i) => ({ date: Date.parse(t.earned_at), vue: timbre(t, i) }));
  if (record) {
    publications.unshift({
      date: Date.parse(record.published_at),
      vue: (
        <Publication key="telegramme" image={portrait} qui={moi} quoi="a reçu un télégramme" quand={`Tape Report de la semaine ${numero(record.week_key)}`}>
          <button type="button" className={s.telegramme} onClick={() => void voirRecord()}>
            <span className={s.bandeau}><span>TÉLÉGRAMME</span><span>SEMAINE {numero(record.week_key)}</span></span>
            <span>RECORD BATTU STOP</span>
            <span className={s.points}>{formatEntierFr(record.final_score)} POINTS</span>
            <span>{formatEntierFr(record.total_chips)} JETONS × {multi(record.total_multi)}</span>
            {record.percentile_rank != null && <span>TOP {Math.max(1, Math.ceil(record.percentile_rank))} % STOP</span>}
          </button>
          <button type="button" className={s.lien} onClick={() => void voirRecord()}>{profil.is_me ? 'Voir le Tape Report' : 'Voir les 5 salles'}</button>
        </Publication>
      ),
    });
  }
  if (prog) {
    publications.push({
      date: ouvre - SEMAINE_MS,
      vue: (
        <Publication key="programme" image={portrait} qui={moi} quoi={`a affiché sa semaine ${numero(prog.week_key)}`} quand={jourHeure(ouvre - SEMAINE_MS)}>
          <div className={s.salles}>
            {prog.rooms.map((r) => <Cassette key={r.room_number} carte={r.card} titre={r.title} affiche={r.poster_path} />)}
          </div>
          <button type="button" className={s.lien} onClick={voirProgramme}>Voir les 5 salles</button>
          <Floyd>{replique(FLOYD.programme, prog.week_key)}</Floyd>
        </Publication>
      ),
    });
  }
  publications.sort((x, y) => y.date - x.date);

  return (
    <>
      {!profil.is_me && (
        <Publication image={<PortraitFloyd />} qui="Floyd" quoi={`garde une lettre de ${moi}`} quand={`Programmation de la semaine ${numero(letter.week_key)}`}>
          <div className={s.enveloppe}>
            <div>
              <Cachet haut={`${jourHeure(ouvre).slice(0, 3).toUpperCase()}.`} bas={jourHeure(ouvre).split(', ')[1]} className={s.cachet} />
              <span>Semaine {numero(letter.week_key)}<br />À ouvrir {jourHeure(ouvre).toLowerCase()}</span>
            </div>
          </div>
          <Floyd>{FLOYD.lettre}</Floyd>
        </Publication>
      )}
      {publications.map((p) => p.vue)}
      {!prog && !record && trophees.length === 0 && (
        <>
          <Floyd>{FLOYD.murVide}</Floyd>
          {profil.is_me && <Link to="/programme" className={s.bouton}>Programmer mes salles</Link>}
        </>
      )}
      {etat && !plafonne(etat) && (
        <section aria-label="Publicité de Boby">
          <div className={s.mention}>Publicité</div>
          <div className={s.pub}>
            <div>
              <img src="/floydbook/boby.png" alt="Boby" />
              <div>
                <strong>1 voisin =<br />{pluriel(etat.referrer_boosters, 'pack')} !</strong>
                <span>Et {pluriel(etat.referee_boosters, 'pack')} pour lui.</span>
              </div>
            </div>
            <button type="button" className={`${s.bouton} ${s.clair}`} onClick={inviter}>Inviter un voisin</button>
          </div>
        </section>
      )}
      <div className={s.compteur}>
        <span>Visites du profil</span>
        <span role="img" aria-label={String(profil.visits)}>
          {[...String(profil.visits).padStart(6, '0')].map((c, i) => <b key={i} aria-hidden="true">{c}</b>)}
        </span>
      </div>
      <FeuilleProgrammation
        joueur={ouverte ? { userId: profil.user_id, handle: profil.username ?? '' } : null}
        programmation={feuille}
        chargement={charge}
        depuisFloydbook
        onFermer={() => setOuverte(false)}
      />
    </>
  );
}

const K7 = ({ carte, titre }: { carte?: Parameters<typeof Cassette>[0]['carte']; titre: string }) => (
  <span className="fb-k7"><Cassette carte={carte} titre={titre} /></span>
);
const rarete = (r: string) => RARITY_LABELS[normalizeRarity(r)]?.name ?? r;

/** Les films recherchés. Chez un autre, la rubrique n'existe que s'il en a ; chez soi, elle invite à en ajouter. */
function SesSouhaits({ profil }: { profil: FloydbookProfil }) {
  const [ouverte, setOuverte] = useState(false);
  const souhaits = useSouhaits(profil.is_me && !profil.is_guest, profil.wishes);
  const { liste } = souhaits;
  if (!profil.is_me && liste.length === 0) return null;
  const ouvrir = () => {
    sound.click(1.04);
    setOuverte(true);
  };
  return (
    <>
      <Bloc titre={profil.is_me ? 'Mes souhaits' : 'Ses souhaits'}>
        {profil.is_guest ? (
          <p className={s.phrase}>Lie ton compte pour dire quels films tu cherches.</p>
        ) : (
          <ul className={s.souhaits}>
            {liste.slice(0, SOUHAITS_MAX).map((w) => (
              <li key={w.video_id}>
                <Cassette affiche={w.poster_path} titre={w.clean_title} />
                <b>{w.clean_title}</b>
                <span>{rarete(w.current_rarity)}</span>
              </li>
            ))}
            {profil.is_me && liste.length < SOUHAITS_MAX && (
              <li>
                <button type="button" className={s.ajout} aria-label="Ajouter un souhait" onClick={ouvrir}>
                  <Plus size={28} strokeWidth={2.6} aria-hidden="true" />
                </button>
                <span>{liste.length} sur {SOUHAITS_MAX}</span>
              </li>
            )}
          </ul>
        )}
        {profil.is_me && liste.length > 0 && <button type="button" className={s.lien} onClick={ouvrir}>Changer mes souhaits</button>}
      </Bloc>
      <FeuilleSouhaits ouverte={ouverte} onFermer={() => setOuverte(false)} souhaits={souhaits} />
    </>
  );
}

function Infos({ profil }: { profil: FloydbookProfil }) {
  const { user } = useApp();
  const { etat, inviter } = useInvitation(profil);
  const { facts: f, common: c } = profil;
  const relations = f.couple || f.complicated || f.fan;
  const armes = f.best_shot || f.nose || f.signature;
  const teintes = ['var(--fb-rose)', 'var(--fb-jaune)', '#8fd3ca'];
  return (
    <>
      {c && (
        <Bloc titre="En commun">
          {c.my_record != null && c.record != null && user && (
            <div className={s.duo}>
              <Portrait avatar={user.avatar} pseudo={user.username ?? ''} taille={48} />
              <b>{formatEntierFr(c.my_record)}</b>
              <span>Records</span>
              <b>{formatEntierFr(c.record)}</b>
              <Portrait avatar={profil.avatar} pseudo={profil.username ?? '?'} taille={48} />
            </div>
          )}
          {c.same_week && (
            <Fait
              visuel={<K7 carte={c.same_week.card} titre={c.same_week.title} />}
              libelle={`Dans vos salles en semaine ${numero(c.same_week.week_key)}`}
              nom={c.same_week.title}
              detail={c.same_week.count === 1 ? 'Le seul film que vous partagez' : `Et ${pluriel(c.same_week.count - 1, 'autre')}`}
            />
          )}
          {c.films > 0 && <p className={s.phrase}><b>{pluriel(c.films, 'film')}</b> en commun dans vos Vidéothèques</p>}
          <Floyd>{c.films > 0 || c.same_week ? FLOYD.commun : FLOYD.rienEnCommun}</Floyd>
        </Bloc>
      )}
      {relations && (
        <Bloc titre="Relations">
          {f.couple && <Fait visuel={<K7 carte={f.couple.card} titre={f.couple.title} />} libelle="En couple avec" nom={f.couple.title} detail={`${f.couple.weeks} semaines à l’affiche`} />}
          {f.complicated && <Fait visuel={<Picto de="coeur" />} libelle="C’est compliqué avec" nom={GENRES_FACHES[f.complicated.genre] ?? f.complicated.genre} detail={`${f.complicated.films} films, aucun programmé`} />}
          {f.fan && <Fait visuel={<Picto de="etoile" />} libelle="Fan de" nom={f.fan.name} detail={`${f.fan.times} passages à l’affiche`} />}
          {f.couple && f.couple.weeks > 2 && <Floyd>{FLOYD.couple(f.couple.weeks)}</Floyd>}
        </Bloc>
      )}
      {armes && (
        <Bloc titre="Faits d’armes">
          {f.best_shot && <Fait visuel={<K7 carte={f.best_shot.card} titre={f.best_shot.title} />} libelle="Plus gros coup" nom={f.best_shot.title} detail={`${formatEntierFr(f.best_shot.chips)} jetons en semaine ${numero(f.best_shot.week_key)}`} />}
          {f.nose && <Fait visuel={<K7 carte={f.nose.card} titre={f.nose.title} />} libelle="Nez creux" nom={f.nose.title} detail={`Tirée ${rarete(f.nose.from)}, devenue ${rarete(f.nose.to)}`} />}
          {f.signature && <Fait visuel={<Picto de="idee" />} libelle="Combo signature" nom={f.signature.name} detail={`${f.signature.weeks} semaines sur ${f.signature.out_of}`} />}
        </Bloc>
      )}
      {f.genres && f.genres.length > 0 && (
        <Bloc titre={profil.is_me ? 'Dans mes salles' : 'Dans ses salles'}>
          <div className={s.barres}>
            {f.genres.map((g, i) => (
              <div key={g.genre}>
                <div><span>{GENRE_META[g.genre]?.name ?? g.genre}</span><b>{g.pct} %</b></div>
                <div><span style={{ width: `${g.pct}%`, background: teintes[i] }} /></div>
              </div>
            ))}
          </div>
          {(f.countries ?? 0) > 1 && <p className={s.phrase}>Films venus de <b>{f.countries} pays</b></p>}
        </Bloc>
      )}
      {!c && !relations && !armes && !f.genres?.length && (profil.is_me || !profil.wishes.length) && <Floyd>{FLOYD.infosVides}</Floyd>}
      {etat && (
        <Bloc titre="Mes voisins invités">
          <p className={s.phrase}>
            {profil.neighbours ? <><b>{pluriel(profil.neighbours, 'voisin')}</b> au village</> : `${pluriel(etat.referrer_boosters, 'pack')} pour toi à chaque voisin installé`}
          </p>
          {plafonne(etat) && <p className={s.phrase}>Tes packs du mois sont pris. Les suivants arrivent le mois prochain.</p>}
          <button type="button" className={s.bouton} onClick={inviter}>Inviter un voisin</button>
        </Bloc>
      )}
      <SesSouhaits profil={profil} />
    </>
  );
}

const INCLINE = [-4, 3, -2, 3, -3, 2];

function Album({ profil }: { profil: FloydbookProfil }) {
  const { cards } = profil.album;
  return (
    <>
      {cards.length > 0 && (
        <div className={s.album}>
          {cards.map(({ card, on_screen }, i) => (
            <figure key={card.id} style={{ rotate: `${INCLINE[i]}deg` }}>
              <div>
                <Cassette carte={card} titre="" />
                {on_screen && <span className={s.fronton}><span>À l’affiche<br />en ce moment</span></span>}
              </div>
              <figcaption>{card.short.clean_title}</figcaption>
            </figure>
          ))}
        </div>
      )}
      {profil.is_me && <Link to={cards.length > 0 ? '/tapes?album=1' : '/open'} className={s.bouton}>{cards.length > 0 ? 'Changer les cassettes' : 'Ouvrir un pack'}</Link>}
      <Floyd>{cards.length > 0 ? FLOYD.album : FLOYD.albumVide}</Floyd>
    </>
  );
}

function Trophees({ profil }: { profil: FloydbookProfil }) {
  const niveaux = profil.trophies.reduce((n, t) => n + t.level, 0);
  const restants = Object.keys(TROPHEES).length - profil.trophies.length;
  const legende = (t: FloydbookProfil['trophies'][number]) => {
    const { fait, total = String } = TROPHEES[t.family];
    return t.count != null ? `${fait(t.goal)} (${total(t.count)})` : fait(t.goal);
  };
  return (
    <>
      <div className={s.recus}>
        <h2>Timbres reçus</h2>
        <span>{niveaux} sur {Object.keys(TROPHEES).length * 3}</span>
      </div>
      {profil.trophies.length > 0 && (
        <ul className={s.planche}>
          {profil.trophies.map((t) => (
            <li key={t.family}>
              <img src={imageTrophee(t)} alt={nomTrophee(t)} />
              <span>{legende(t)}</span>
              {t.progress != null && (
                <div
                  className={s.jauge}
                  role="progressbar"
                  aria-label={t.level < 3 ? `Vers le timbre en ${METAUX[t.level]}` : 'Dernier timbre reçu'}
                  aria-valuenow={Math.round(t.progress * 100)}
                  data-metal={METAUX[Math.min(t.level, 2)]}
                >
                  <i style={{ width: `${t.progress * 100}%` }} />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {profil.is_me && restants > 0 && (
        <p className={s.restants}>
          <TimbreAbsent />
          {restants > 1 ? `${restants} timbres` : '1 timbre'} à découvrir
        </p>
      )}
      <Floyd>{profil.trophies.length === 0 ? FLOYD.murVide : profil.is_me ? FLOYD.trophees : FLOYD.tropheesAutre}</Floyd>
    </>
  );
}
