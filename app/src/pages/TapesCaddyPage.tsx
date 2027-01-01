// La Vidéothèque : trois étagères par statut, qu'on balaie à gauche et à droite
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Clapperboard, Search, Trash2, X } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { rarityRank } from '../api/cardMapper';
import type { UserCard } from '../api/types';
import { CaddyHoverOverlay3D, CaddySpineRow, type HoveredSpineTarget } from '../components/CaddyShelf3D';
import { ProgrammerSalleSheet } from '../components/ProgrammerSalleSheet';
import { Etagere } from '../components/videotheque/Etagere';
import { groupeDe, ordonner, unParExemplaire, unParFilm, type Ordre } from '../components/videotheque/rangement';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useProgrammation } from '../hooks/useProgrammation';
import { resolveStatutFilm, useVideotheque } from '../hooks/useVideotheque';
import { urlVisiteIle, useVoyageIle } from '../hooks/useVoyageIle';
import { FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { sound } from '../poc/sound.js';
import { Bouton, CompteurBobines, EnTeteAppli, Replique } from '../ui';
import { ChoixAlbum, useChoixAlbum } from './ChoixAlbum';
import { ChoixEchange, useChoixEchange } from './ChoixEchange';
import t from './Videotheque.module.css';

/** Une cassette posée au comptoir des échanges ne se programme pas. */
const enEchange = (c: UserCard) => (c.locked_by_trade_id ? 'En échange' : null);

const ORDRES: Array<{ id: Ordre; nom: string }> = [
  { id: 'rarete', nom: FR.filtres.rarete },
  { id: 'genre', nom: FR.filtres.genre },
  { id: 'recents', nom: 'Récentes' },
];

const ETAGERES = [
  { code: 'upcoming', titre: 'Mercredi prochain' },
  { code: 'in_theaters', titre: 'En salle' },
  { code: 'archived', titre: 'Archived' },
] as const;

const etagereDe = (c: UserCard): (typeof ETAGERES)[number]['code'] => {
  const statut = resolveStatutFilm(c);
  return statut === 'UPCOMING' ? 'upcoming' : statut === 'ARCHIVED' ? 'archived' : 'in_theaters';
};

/** Ordre et position des étagères, retrouvés en revenant d'une cassette. */
const souvenir: { joueur: string | null; ordre: Ordre; cle: string; positions: Record<string, number> } = {
  joueur: null,
  ordre: 'rarete',
  cle: '',
  positions: {},
};

export interface VisiteVideothequeProps {
  /** Pseudo de l'hôte (sans @). */
  hote: string;
  /** Code d'invitation éventuel. */
  code?: string | null;
}

/** Choisir la cassette d'une salle (`ChoisirFilmPage`) : les mêmes étagères, un toucher la propose. */
export interface ChoixSalleEtat {
  titre: string;
  sousTitre: string;
  multi: string;
  onRetour: () => void;
  convient: (c: UserCard) => boolean;
  empechement: (c: UserCard) => string | null;
  choisir: (c: UserCard) => void;
  /** Sorti de la salle sans rien y mettre, si elle a déjà un film. */
  onRetirer?: () => void;
  /** Sous les filtres : les combos en cours. */
  bandeau?: React.ReactNode;
}

export function TapesCaddyPage({
  tutorialMode = false,
  visite,
  onFermer,
  pourSalle,
}: {
  pourSalle?: ChoixSalleEtat;
  tutorialMode?: boolean;
  /** Où mène la croix, si ce n'est pas au village. */
  onFermer?: () => void;
  visite?: VisiteVideothequeProps;
} = {}) {
  const navigate = useNavigate();
  const voyage = useVoyageIle();
  const { prefs, user } = useApp();
  const { solde } = useBobines();
  const vid = useVideotheque();
  const prog = useProgrammation();
  const [params] = useSearchParams();
  const estVisite = Boolean(visite);

  // En mode visite : chargement dédié de la collection de l'hôte (100 % lecture seule)
  const [cassettesHote, setCassettesHote] = useState<UserCard[]>([]);
  const [chargementHote, setChargementHote] = useState(estVisite);
  const [erreurHote, setErreurHote] = useState<string | null>(null);

  useEffect(() => {
    if (!visite) return;
    let actif = true;
    setChargementHote(true);
    setErreurHote(null);
    api
      .getIslandInventory(visite.hote, { code: visite.code, limit: 500 })
      .then((list) => {
        if (!actif) return;
        setCassettesHote(list);
        setChargementHote(false);
      })
      .catch((err) => {
        if (!actif) return;
        setCassettesHote([]);
        setErreurHote(err instanceof Error ? err.message : 'Impossible de charger cette vidéothèque.');
        setChargementHote(false);
      });
    return () => {
      actif = false;
    };
  }, [visite?.hote, visite?.code]);

  const echange = useChoixEchange(tutorialMode || estVisite || pourSalle ? null : params.get('echange'), params.get('want'), prog);
  const modeAlbum = !tutorialMode && !estVisite && !pourSalle && !echange && params.get('album') === '1';
  const album = useChoixAlbum(modeAlbum, vid.cassettes, vid.actualiser);
  const choix = Boolean(echange) || Boolean(pourSalle) || modeAlbum;

  const libre = !tutorialMode && !estVisite && !choix;
  if (libre && souvenir.joueur !== (user?.id ?? null)) Object.assign(souvenir, { joueur: user?.id ?? null, ordre: 'rarete', positions: {} });
  const [ordre, setOrdre] = useState<Ordre>(libre ? souvenir.ordre : 'rarete');
  const [doublonsSeulement, setDoublonsSeulement] = useState(false);
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [recherche, setRecherche] = useState('');

  // Mode rapide pour programmer une cassette directement depuis la Vidéothèque (désactivé en visite)
  const [modeProgrammer, setModeProgrammer] = useState(false);
  const [carteAProgrammer, setCarteAProgrammer] = useState<UserCard | null>(null);

  const [sortie, setSortie] = useState<HoveredSpineTarget | null>(null);
  /** Garde sa place vide sur l'étagère jusqu'à ce que la cassette soit rentrée. */
  const [sortieId, setSortieId] = useState<string | null>(null);
  const sortir = useCallback((cible: HoveredSpineTarget | null) => {
    setSortie(cible);
    if (cible) setSortieId(cible.card.id);
  }, []);
  const rentree = useCallback(() => setSortieId(null), []);
  const ranger = useCallback(() => {
    setSortie(null);
    setSortieId(null);
  }, []);

  // La cassette sortie est posée par-dessus la page : elle rentre dès qu'on touche ailleurs ou que la page bouge
  useEffect(() => {
    const ailleurs = (e: PointerEvent) => {
      if (!(e.target as HTMLElement | null)?.closest('.caddy-spine-v2, .caddy-hover-3d-pill')) ranger();
    };
    const page = document.querySelector('.mm-main');
    page?.addEventListener('scroll', ranger, { passive: true });
    window.addEventListener('resize', ranger, { passive: true });
    document.addEventListener('pointerdown', ailleurs, { passive: true });
    return () => {
      page?.removeEventListener('scroll', ranger);
      window.removeEventListener('resize', ranger);
      document.removeEventListener('pointerdown', ailleurs);
    };
  }, [ranger]);

  const cassettesSource = estVisite ? cassettesHote : vid.cassettes;
  const chargement = estVisite ? chargementHote : vid.chargement;

  const filtrees = useMemo(() => {
    if (!estVisite) {
      return ordonner(
        vid
          .filtrer({ tri: ordre === 'recents' ? 'recents' : 'rarete', doublonsSeulement, recherche })
          .filter((c) => (echange ?? pourSalle)?.convient(c) ?? true),
        ordre,
      );
    }
    const comptes = new Map<string, number>();
    for (const c of cassettesHote) comptes.set(c.video_id, (comptes.get(c.video_id) || 0) + 1);
    const needle = recherche.trim().toLowerCase();
    const list = cassettesHote.filter((c) => {
      if (doublonsSeulement && (comptes.get(c.video_id) || 0) <= 1) return false;
      if (needle) {
        const title = c.short.clean_title.toLowerCase();
        const dir = (c.short.director || c.short.channel_title || '').toLowerCase();
        if (!title.includes(needle) && !dir.includes(needle)) return false;
      }
      return true;
    });
    const byDate = (a: UserCard, b: UserCard) => new Date(b.pulled_at).getTime() - new Date(a.pulled_at).getTime();
    const sorted = [...list].sort((a, b) =>
      ordre === 'recents' ? byDate(a, b) : rarityRank(b.current_rarity) - rarityRank(a.current_rarity) || byDate(a, b),
    );
    return ordonner(sorted, ordre);
    // `vid` change à chaque rendu, pas `filtrer`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estVisite, cassettesHote, vid.filtrer, ordre, doublonsSeulement, recherche, echange?.convient, pourSalle?.convient]);

  /** Exemplaires qui servent déjà : en salle, en échange ou dans l'Album. */
  const occupees = useMemo(() => {
    if (estVisite) return new Set<string>();
    const ids = new Set([...prog.sallesEnCours, ...prog.sallesProchaines].flatMap((x) => (x.cardId ? [x.cardId] : [])));
    for (const c of vid.cassettes) if (c.locked_by_trade_id || (c.in_album && !modeAlbum)) ids.add(c.id);
    return ids;
  }, [estVisite, vid.cassettes, prog.sallesEnCours, prog.sallesProchaines, modeAlbum]);

  const precise = choix || modeProgrammer;
  /** Pour une salle, les deux étagères programmables restent en place, même vides. */
  const deuxEtageres = Boolean(pourSalle);

  const grouper = useMemo(() => {
    const recuLe = new Map<string, string>();
    if (!choix) for (const c of filtrees) if (c.pulled_at > (recuLe.get(c.video_id) ?? '')) recuLe.set(c.video_id, c.pulled_at);
    return (c: UserCard) => groupeDe(c, ordre, recuLe.get(c.video_id));
  }, [filtrees, ordre, choix]);
  const rangs = album?.rangs;
  const empechement = echange?.empechement ?? pourSalle?.empechement ?? album?.empechement ?? (modeProgrammer ? enEchange : undefined);
  const etageres = useMemo(() => {
    const { tranches, comptes } = choix
      ? unParExemplaire(filtrees, { aPart: (c) => occupees.has(c.id), devant: (c) => Boolean(rangs?.has(c.id)) })
      : unParFilm(filtrees, modeProgrammer ? (c) => Boolean(enEchange(c)) : undefined);
    return ETAGERES.map((e) => ({
      ...e,
      comptes,
      tranches: tranches.filter((c) => etagereDe(c) === e.code),
      nombre: filtrees.filter((c) => etagereDe(c) === e.code).length,
    })).filter((e) => (deuxEtageres ? e.code !== 'archived' : !choix || e.nombre > 0));
  }, [filtrees, occupees, modeProgrammer, rangs, choix, deuxEtageres]);

  const cle = `${ordre}|${doublonsSeulement}|${recherche}`;
  const total = cassettesSource.length;
  const nbCassettes = `${total} ${total > 1 ? FR.cassettes : FR.cassette}`;

  // Près d'un bord, les voisines s'écartent toutes du même côté : aucune ne sort de l'écran
  const ecart = useMemo(() => {
    const { rect, shellRect } = sortie ?? {};
    if (!rect || !shellRect) return undefined;
    const gauche = rect.left - shellRect.left < 80 ? 0 : shellRect.right - rect.right < 80 ? 68 : 34;
    return { '--gauche': `${-gauche}px`, '--droite': `${68 - gauche}px` } as React.CSSProperties;
  }, [sortie]);

  const prendre = (card: UserCard) => {
    sound.click(1.05);
    ranger();
    if (visite) {
      voyage.ouvrirCassette(visite.hote, card.id, visite.code);
      return;
    }
    if (echange) echange.choisir(card);
    else if (pourSalle) pourSalle.choisir(card);
    else if (modeAlbum) album?.basculer(card);
    else if (modeProgrammer) setCarteAProgrammer(card);
    else navigate(`/tape/${card.id}`);
  };

  return (
    <div className={`${t.page}${pourSalle ? ` ${t.salle}` : ''}`} style={echange?.choisie || album ? { paddingBottom: 240 } : undefined}>
      <EnTeteAppli
        appId={pourSalle ? 'programme' : 'videotheque'}
        titre={pourSalle ? pourSalle.titre : visite ? `Vidéothèque · @${visite.hote}` : echange ? 'Quelle cassette ?' : modeAlbum ? 'Mon Album' : FR.videotheque}
        conversation={choix || estVisite}
        onFermer={visite ? () => navigate(urlVisiteIle(visite.hote, visite.code)) : onFermer}
        onRetour={pourSalle?.onRetour ?? (choix ? () => navigate(-1) : undefined)}
        sousTitre={(echange ?? pourSalle)?.sousTitre ?? nbCassettes}
        droite={
          pourSalle ? (
            <span className="ilec-pill ilec-pill--multi">{pourSalle.multi}</span>
          ) : libre ? (
            <CompteurBobines solde={solde} to="/shop" onClick={() => sound.click(1.05)} />
          ) : undefined
        }
      />

      <div className={t.filtres}>
        <button
          type="button"
          className="ilec-chip ilec-chip--icon"
          aria-pressed={rechercheOuverte}
          aria-label={rechercheOuverte ? 'Fermer la recherche' : 'Chercher'}
          onClick={() => {
            sound.click(1.0);
            ranger();
            setRechercheOuverte((v) => !v);
            if (rechercheOuverte) setRecherche('');
          }}
        >
          {rechercheOuverte ? <X size={20} strokeWidth={3} aria-hidden="true" /> : <Search size={20} strokeWidth={2.6} aria-hidden="true" />}
        </button>
        {ORDRES.map((o) => (
          <button
            key={o.id}
            type="button"
            className="ilec-chip"
            aria-pressed={ordre === o.id}
            onClick={() => {
              sound.click(1.0);
              ranger();
              setOrdre(o.id);
              if (libre) souvenir.ordre = o.id;
            }}
          >
            {o.nom}
          </button>
        ))}
        <button
          type="button"
          className="ilec-chip"
          aria-pressed={doublonsSeulement}
          onClick={() => {
            sound.click(1.0);
            ranger();
            setDoublonsSeulement((v) => !v);
          }}
        >
          {FR.filtres.doublons}
        </button>

        {pourSalle?.onRetirer && (
          <>
            <span className={t.trait} aria-hidden="true" />
            <button type="button" className="ilec-chip" disabled={prog.enregistrement} onClick={pourSalle.onRetirer}>
              <Trash2 size={18} aria-hidden="true" />
              Vider la salle
            </button>
          </>
        )}

        {libre && (
          <>
            <span className={t.trait} aria-hidden="true" />
            <button
              type="button"
              className="ilec-chip"
              aria-pressed={modeProgrammer}
              onClick={() => {
                sound.click(1.04);
                ranger();
                setModeProgrammer((v) => !v);
              }}
            >
              <Clapperboard size={18} aria-hidden="true" />
              {modeProgrammer ? 'Terminé' : `${FR.programmer} ${prog.nbSallesRemplies}/5`}
            </button>
            <Link to="/swap" className="ilec-chip" onClick={() => sound.click(1.0)}>
              <ArrowLeftRight size={18} aria-hidden="true" />
              {FR.echanges}
            </Link>
          </>
        )}
      </div>

      {rechercheOuverte && (
        <input
          type="search"
          className={t.champ}
          placeholder="Titre ou réalisateur"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          autoFocus
          aria-label={FR.filtres.recherche}
        />
      )}

      {pourSalle?.bandeau && <div className={t.combos}>{pourSalle.bandeau}</div>}

      {modeProgrammer && libre && (
        <div className={t.bulle}>
          <Replique qui="boby" expression="accueil" texte="Touche une cassette pour la placer dans une salle de ta prochaine programmation." />
        </div>
      )}

      {chargement ? (
        <p className={t.message}>Chargement…</p>
      ) : erreurHote ? (
        <p className={t.message} role="alert">{erreurHote}</p>
      ) : total === 0 ? (
        estVisite ? (
          <p className={t.message}>@{visite!.hote} n’a pas encore de cassette.</p>
        ) : (
          <div className={t.bulle}>
            <Replique
              qui={REPLIQUES.videothequeVide.qui}
              texte={REPLIQUES.videothequeVide.texte}
              action={
                <Bouton variante="principal" compact to="/open">
                  {FR.open}
                </Bouton>
              }
            />
          </div>
        )
      ) : filtrees.length === 0 ? (
        <p className={t.message}>{echange?.vide ?? 'Aucune cassette ne correspond.'}</p>
      ) : (
        <div className={t.meuble} style={ecart}>
          {etageres.map((e, i) => (
            <Etagere
              key={e.code}
              titre={e.titre}
              nombre={e.nombre}
              tranches={e.tranches}
              groupeDe={grouper}
              derniere={i === etageres.length - 1}
              cle={cle}
              depart={libre && souvenir.cle === cle ? souvenir.positions[e.code] : undefined}
              onDefile={(x) => {
                if (sortie) ranger();
                if (!libre) return;
                if (souvenir.cle !== cle) Object.assign(souvenir, { cle, positions: {} });
                souvenir.positions[e.code] = x;
              }}
            >
              <CaddySpineRow
                allegee
                bayCode={e.code}
                cards={e.tranches}
                comptes={e.comptes}
                active3DCardId={sortieId}
                hoveredBayCode={sortie?.bayCode ?? null}
                hoveredIndex={sortie?.index ?? -1}
                immediateTouchSelect={precise}
                empechement={empechement}
                choisieId={echange?.choisie?.id}
                rangs={rangs}
                onHoverCard={sortir}
                onSelectCard={prendre}
              />
            </Etagere>
          ))}
        </div>
      )}

      <CaddyHoverOverlay3D
        target={sortie}
        reducedMotion={Boolean(prefs.reduced_motion)}
        onSettledHidden={rentree}
        onOpenCard={prendre}
      />

      {echange && <ChoixEchange echange={echange} exemplaires={vid.exemplairesParVideo} />}

      {album && <ChoixAlbum album={album} />}

      {!estVisite && (
        <ProgrammerSalleSheet
          card={carteAProgrammer}
          ouverte={Boolean(carteAProgrammer)}
          salles={prog.sallesProchaines}
          enregistrement={prog.enregistrement}
          onAssigner={prog.assignerSalle}
          onRetirer={prog.retirerSalle}
          onFermer={() => setCarteAProgrammer(null)}
        />
      )}
    </div>
  );
}
