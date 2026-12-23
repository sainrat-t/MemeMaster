// Lieu village : La Vitrine bois (Vidéothèque · philosophie CaddyShelf3D + HoverCassette3D conservée)
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Clapperboard, Hammer, Search, X } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { UserCard } from '../api/types';
import {
  CaddyHoverOverlay3D,
  CaddySpineRow,
  type HoveredSpineTarget,
} from '../components/CaddyShelf3D';
import { ProgrammerSalleSheet } from '../components/ProgrammerSalleSheet';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useProgrammation } from '../hooks/useProgrammation';
import { useVideotheque, type TriVideotheque } from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { resolveFilmGenres } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Bouton, EnTeteAppli, Etiquette, formatEntierFr, Replique } from '../ui';
import { ChoixAlbum, useChoixAlbum } from './ChoixAlbum';
import { ChoixEchange, useChoixEchange } from './ChoixEchange';
import t from './TapesCaddyPage.module.css';

/** Une cassette posée au comptoir des échanges ne se programme pas. */
const enEchange = (c: UserCard) => (c.locked_by_trade_id ? 'En échange' : null);

type ClassementRayons = 'statut' | 'genre';

interface RayonSection {
  code: string;
  titre: string;
  genreCode?: string;
  cassettes: UserCard[];
}

export function TapesCaddyPage({ tutorialMode = false }: { tutorialMode?: boolean } = {}) {
  const navigate = useNavigate();
  const { prefs } = useApp();
  const { solde } = useBobines();
  const vid = useVideotheque();
  const prog = useProgrammation();
  const [params] = useSearchParams();
  const echange = useChoixEchange(tutorialMode ? null : params.get('echange'), params.get('want'), prog);
  const modeAlbum = !tutorialMode && !echange && params.get('album') === '1';
  const album = useChoixAlbum(modeAlbum, vid.cassettes, vid.actualiser);
  const choix = Boolean(echange) || modeAlbum;

  const [classement, setClassement] = useState<ClassementRayons>('statut');
  const [tri, setTri] = useState<TriVideotheque>('rarete');
  const [genre, setGenre] = useState('tous');
  const [doublonsSeulement, setDoublonsSeulement] = useState(false);
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [recherche, setRecherche] = useState('');

  // Mode rapide pour programmer une cassette directement depuis la Vidéothèque
  const [modeProgrammer, setModeProgrammer] = useState(false);
  const [carteAProgrammer, setCarteAProgrammer] = useState<UserCard | null>(null);

  const [hoveredTarget, setHoveredTarget] = useState<HoveredSpineTarget | null>(null);
  const [active3DCardId, setActive3DCardId] = useState<string | null>(null);

  const handleHoverCard = useCallback((next: HoveredSpineTarget | null) => {
    setHoveredTarget(next);
    if (next) setActive3DCardId(next.card.id);
  }, []);

  const handleSettledHidden = useCallback(() => {
    setActive3DCardId(null);
  }, []);

  useEffect(() => {
    const clearHover = () => {
      setHoveredTarget(null);
      setActive3DCardId(null);
    };
    const onDocPointerDown = (e: PointerEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el?.closest('.caddy-spine-v2') && !el?.closest('.caddy-hover-3d-pill')) {
        clearHover();
      }
    };
    const mainEl = document.querySelector('.mm-main');
    mainEl?.addEventListener('scroll', clearHover, { passive: true });
    window.addEventListener('resize', clearHover, { passive: true });
    document.addEventListener('pointerdown', onDocPointerDown, { passive: true });
    return () => {
      mainEl?.removeEventListener('scroll', clearHover);
      window.removeEventListener('resize', clearHover);
      document.removeEventListener('pointerdown', onDocPointerDown);
    };
  }, []);

  const filtrees = useMemo(
    () =>
      vid
        .filtrer({
          tri,
          genre,
          doublonsSeulement,
          recherche,
        })
        .filter((c) => !echange || echange.convient(c)),
    [vid, tri, genre, doublonsSeulement, recherche, echange],
  );

  const rayons = useMemo<RayonSection[]>(() => {
    if (classement === 'genre') {
      const byGenre = new Map<string, { nom: string; code: string; cassettes: UserCard[] }>();
      for (const c of filtrees) {
        const primary = resolveFilmGenres({ genres: c.short.genres, theme: c.short.theme })[0];
        const code = primary?.code || 'DRA';
        const nom = primary?.name || 'Drame';
        const bucket = byGenre.get(code) || { nom, code, cassettes: [] };
        bucket.cassettes.push(c);
        byGenre.set(code, bucket);
      }
      return Array.from(byGenre.values())
        .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'))
        .map((b) => ({
          code: `genre-${b.code}`,
          titre: b.nom.toUpperCase(),
          genreCode: b.code,
          cassettes: b.cassettes,
        }));
    }

    const upcoming: UserCard[] = [];
    const inTheaters: UserCard[] = [];
    const archived: UserCard[] = [];

    for (const c of filtrees) {
      const st = String(c.short.film_status || '').toUpperCase();
      if (c.is_lost_media || c.short.status === 'lost_media' || st === 'ARCHIVED') {
        archived.push(c);
      } else if (st === 'UPCOMING' || st === 'MERCREDI_PROCHAIN') {
        upcoming.push(c);
      } else {
        inTheaters.push(c);
      }
    }

    const list: RayonSection[] = [
      { code: 'upcoming', titre: CATEGORIES.mercrediProchain, cassettes: upcoming },
      { code: 'in_theaters', titre: CATEGORIES.enSalle, cassettes: inTheaters },
      { code: 'archived', titre: CATEGORIES.archived, cassettes: archived },
    ];
    const hasFilter = Boolean(echange) || genre !== 'tous' || doublonsSeulement || Boolean(recherche.trim());
    return hasFilter ? list.filter((r) => r.cassettes.length > 0) : list;
  }, [classement, filtrees, genre, doublonsSeulement, recherche, echange]);

  const cycleTri = () => {
    sound.click(1.0);
    setTri((prev) => (prev === 'rarete' ? 'az' : prev === 'az' ? 'recents' : 'rarete'));
  };

  const labelTri =
    tri === 'rarete' ? FR.filtres.rarete : tri === 'az' ? FR.filtres.az : FR.filtres.recents;

  return (
    <div className={t.vitrinePage} style={echange?.choisie || album ? { paddingBottom: 240 } : undefined}>
      {/* En-tête Île C : pas de bandeau */}
      <EnTeteAppli
        appId="videotheque"
        titre={echange ? 'Quelle cassette ?' : modeAlbum ? 'Mon Album' : FR.videotheque}
        conversation={choix}
        onRetour={choix ? () => navigate(-1) : undefined}
        sousTitre={echange ? echange.sousTitre : `${vid.cassettes.length} ${vid.cassettes.length > 1 ? FR.cassettes : FR.cassette}`}
        droite={
          !tutorialMode && !choix ? (
            <Link
              to="/shop"
              className="ilec-reels ilec-reels--header"
              aria-label={`${formatEntierFr(solde)} Bobines, aller à la Boutique`}
              onClick={() => sound.click(1.05)}
            >
              <img src="/ile-c/bobine.svg" alt="" width={26} height={26} draggable={false} />
              <span>{formatEntierFr(solde)}</span>
            </Link>
          ) : undefined
        }
      />
      <header className={t.vitrineHeader}>

        {/* Pastilles filtres & actions compactes sur une seule rangée scrollable */}
        <div className={t.vitrineActionsRow}>
          <button
            type="button"
            className={`${t.woodPill}${classement === 'statut' ? ` ${t.woodPillActif}` : ''}`}
            onClick={() => {
              sound.click(1.0);
              setClassement((c) => (c === 'statut' ? 'genre' : 'statut'));
            }}
          >
            {classement === 'statut' ? 'Statut' : 'Par genre'}
          </button>

          <button type="button" className={t.woodPill} onClick={cycleTri}>
            {labelTri}
          </button>

          <button
            type="button"
            className={`${t.woodPill}${rechercheOuverte ? ` ${t.woodPillActif}` : ''}`}
            onClick={() => {
              sound.click(1.0);
              setRechercheOuverte((v) => !v);
              if (rechercheOuverte) setRecherche('');
            }}
            aria-label={FR.filtres.recherche}
          >
            {rechercheOuverte ? <X size={13} aria-hidden="true" /> : <Search size={13} aria-hidden="true" />}
            <span>Chercher</span>
          </button>

          <select
            aria-label={FR.filtres.genre}
            className={t.woodSelect}
            value={genre}
            onChange={(e) => setGenre(e.target.value)}
          >
            <option value="tous">{FR.filtres.genre}</option>
            {vid.genresDisponibles.map((g) => (
              <option key={g.code} value={g.code}>
                {g.nom}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`${t.woodPill}${doublonsSeulement ? ` ${t.woodPillActif}` : ''}`}
            onClick={() => {
              sound.click(1.0);
              setDoublonsSeulement((v) => !v);
            }}
          >
            {FR.filtres.doublons}
          </button>

          {!tutorialMode && !choix && (
            <>
              <button
                type="button"
                className={`${t.woodPill}${modeProgrammer ? ` ${t.woodPillActif}` : ''}`}
                onClick={() => {
                  sound.click(1.04);
                  setModeProgrammer((v) => !v);
                }}
              >
                <Clapperboard size={13} aria-hidden="true" />
                <span>{modeProgrammer ? 'Terminé' : `${FR.programmer} ${prog.nbSallesRemplies}/5`}</span>
              </button>

              <Link to="/craft" className={t.woodPill} onClick={() => sound.click(1.0)}>
                <Hammer size={13} aria-hidden="true" />
                <span>Craft</span>
              </Link>

              <Link to="/swap" className={t.woodPill} onClick={() => sound.click(1.0)}>
                <ArrowLeftRight size={13} aria-hidden="true" />
                <span>{FR.echanges}</span>
              </Link>
            </>
          )}
        </div>

        {rechercheOuverte && (
          <input
            type="search"
            className={t.searchInput}
            placeholder="Titre du film ou réalisateur…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            autoFocus
            aria-label={FR.filtres.recherche}
          />
        )}
      </header>

      {/* Étagères bois de noyer — philosophie CaddyShelf3D + HoverCassette3D 100 % préservée */}
      <div className={t.vitrineBody}>
        {modeProgrammer ? (
          <Replique
            qui="boby"
            expression="accueil"
            texte="Touche une cassette sur un rayon pour la placer dans une salle (1 à 5) de ta prochaine programmation."
          />
        ) : choix ? null : (
          <p
            style={{
              margin: '0 2px',
              fontSize: 11.5,
              fontWeight: 700,
              color: 'var(--ink-dim)',
              textAlign: 'center',
            }}
          >
            Appui long et glisse sur une étagère (ou double-tap) pour sortir la cassette en 3D
          </p>
        )}

        {vid.chargement ? (
          <div className={t.shelfEmpty}>Chargement des rayons…</div>
        ) : vid.cassettes.length === 0 ? (
          <Replique
            qui={REPLIQUES.videothequeVide.qui}
            texte={REPLIQUES.videothequeVide.texte}
            action={
              <Bouton variante="principal" compact to="/open">
                {FR.open}
              </Bouton>
            }
          />
        ) : rayons.length === 0 ? (
          <div className={t.shelfEmpty}>{echange?.vide ?? 'Aucune cassette ne correspond à ces filtres.'}</div>
        ) : (
          rayons.map((rayon) => (
            <section key={rayon.code} className={t.shelfCabinet} aria-label={rayon.titre}>
              <div className={t.shelfHead}>
                <span className={t.shelfPlaque}>{rayon.titre}</span>
                {rayon.genreCode ? (
                  <Etiquette genreCode={rayon.genreCode}>{rayon.cassettes.length}</Etiquette>
                ) : (
                  <span className={t.shelfCount}>{rayon.cassettes.length}</span>
                )}
              </div>

              {rayon.cassettes.length === 0 ? (
                <div className={t.shelfEmpty}>Rayon vide</div>
              ) : (
                <div className="caddy-bay">
                  <div
                    className="caddy-tray caddy-tray-hybrid"
                    onScroll={() => {
                      setHoveredTarget(null);
                      setActive3DCardId(null);
                    }}
                  >
                    <CaddySpineRow
                      bayCode={rayon.code}
                      cards={rayon.cassettes}
                      active3DCardId={active3DCardId}
                      hoveredBayCode={hoveredTarget?.bayCode ?? null}
                      hoveredIndex={hoveredTarget?.index ?? -1}
                      ownedCountByVideoId={vid.exemplairesParVideo}
                      immediateTouchSelect={modeProgrammer || choix}
                      empechement={echange?.empechement ?? album?.empechement ?? (modeProgrammer ? enEchange : undefined)}
                      choisieId={echange?.choisie?.id}
                      rangs={album?.rangs}
                      onHoverCard={handleHoverCard}
                      onSelectCard={(card) => {
                        sound.click(1.05);
                        setHoveredTarget(null);
                        setActive3DCardId(null);
                        if (echange) {
                          echange.choisir(card);
                        } else if (modeAlbum) {
                          album?.basculer(card);
                        } else if (modeProgrammer) {
                          setCarteAProgrammer(card);
                        } else {
                          navigate(`/tape/${card.id}`);
                        }
                      }}
                    />
                  </div>
                  <div className="caddy-lip" aria-hidden="true" />
                </div>
              )}
            </section>
          ))
        )}
      </div>

      <CaddyHoverOverlay3D
        target={hoveredTarget}
        reducedMotion={Boolean(prefs.reduced_motion)}
        onSettledHidden={handleSettledHidden}
        onOpenCard={(card) => {
          sound.click(1.05);
          setHoveredTarget(null);
          setActive3DCardId(null);
          if (echange) {
            if (!echange.empechement(card)) echange.choisir(card);
          } else if (modeAlbum) {
            if (album && !album.empechement(card)) album.basculer(card);
          } else if (modeProgrammer) {
            setCarteAProgrammer(card);
          } else {
            navigate(`/tape/${card.id}`);
          }
        }}
      />

      {echange && <ChoixEchange echange={echange} exemplaires={vid.exemplairesParVideo} />}

      {album && <ChoixAlbum album={album} />}

      <ProgrammerSalleSheet
        card={carteAProgrammer}
        ouverte={Boolean(carteAProgrammer)}
        salles={prog.sallesProchaines}
        enregistrement={prog.enregistrement}
        onAssigner={prog.assignerSalle}
        onRetirer={prog.retirerSalle}
        onFermer={() => setCarteAProgrammer(null)}
      />
    </div>
  );
}
