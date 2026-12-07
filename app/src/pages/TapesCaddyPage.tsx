// Lieu village (B3) : La vitrine
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { UserCard } from '../api/types';
import {
  CaddyHoverOverlay3D,
  CaddySpineRow,
  type HoveredSpineTarget,
} from '../components/CaddyShelf3D';
import { useApp } from '../context/AppContext';
import { useVideotheque, type TriVideotheque } from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, Replique } from '../ui';
import s from './V0Screens.module.css';

const MAX_SPINES_PER_RAYON = 36;

interface RayonSection {
  code: string;
  titre: string;
  cassettes: UserCard[];
}

export function TapesCaddyPage({ tutorialMode = false }: { tutorialMode?: boolean } = {}) {
  const navigate = useNavigate();
  const { prefs } = useApp();
  const vid = useVideotheque();

  const [tri, setTri] = useState<TriVideotheque>('rarete');
  const [genre, setGenre] = useState('tous');
  const [doublonsSeulement, setDoublonsSeulement] = useState(false);
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [recherche, setRecherche] = useState('');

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
    const mainEl = document.querySelector('.mm-main');
    mainEl?.addEventListener('scroll', clearHover, { passive: true });
    window.addEventListener('resize', clearHover, { passive: true });
    return () => {
      mainEl?.removeEventListener('scroll', clearHover);
      window.removeEventListener('resize', clearHover);
    };
  }, []);

  const filtrees = useMemo(
    () =>
      vid.filtrer({
        tri,
        genre,
        doublonsSeulement,
        recherche,
      }),
    [vid, tri, genre, doublonsSeulement, recherche],
  );

  const rayons = useMemo<RayonSection[]>(() => {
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
    const hasFilter = genre !== 'tous' || doublonsSeulement || Boolean(recherche.trim());
    return hasFilter ? list.filter((r) => r.cassettes.length > 0) : list;
  }, [filtrees, genre, doublonsSeulement, recherche]);

  const cycleTri = () => {
    sound.click(1.0);
    setTri((prev) => (prev === 'rarete' ? 'az' : prev === 'az' ? 'recents' : 'rarete'));
  };

  const labelTri =
    tri === 'rarete' ? FR.filtres.rarete : tri === 'az' ? FR.filtres.az : FR.filtres.recents;

  return (
    <LieuScreen
      scene={
        <div className={s.bandeauSceneVideotheque}>
          <div>
            <span className={s.sceneTitre}>{FR.videotheque}</span>
            <div className={s.sceneSousTitre}>
              {vid.cassettes.length} {vid.cassettes.length > 1 ? FR.cassettes : FR.cassette}
            </div>
          </div>
          {!tutorialMode && (
            <Bouton
              variante="secondaire"
              compact
              to="/swap"
              onClick={() => sound.click(1.0)}
            >
              <ArrowLeftRight size={14} aria-hidden="true" />
              {FR.echanges}
            </Bouton>
          )}
        </div>
      }
      panneau={
        <>
          {/* Filtres et tris strictement neutres */}
          <div className={s.pucesLigne}>
            <button type="button" className={`${s.filtrePuce} ${s.filtrePuceActif}`} onClick={cycleTri}>
              {labelTri}
            </button>

            <button
              type="button"
              className={`${s.filtrePuce}${rechercheOuverte ? ` ${s.filtrePuceActif}` : ''}`}
              onClick={() => {
                sound.click(1.0);
                setRechercheOuverte((v) => !v);
                if (rechercheOuverte) setRecherche('');
              }}
            >
              {rechercheOuverte ? <X size={13} aria-hidden="true" /> : <Search size={13} aria-hidden="true" />}{' '}
              {FR.filtres.recherche}
            </button>

            <select
              aria-label={FR.filtres.genre}
              className={s.filtreSelect}
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
            >
              <option value="tous">{FR.filtres.genre} ▾</option>
              {vid.genresDisponibles.map((g) => (
                <option key={g.code} value={g.code}>
                  {g.nom}
                </option>
              ))}
            </select>

            <button
              type="button"
              className={`${s.filtrePuce}${doublonsSeulement ? ` ${s.filtrePuceActif}` : ''}`}
              onClick={() => {
                sound.click(1.0);
                setDoublonsSeulement((v) => !v);
              }}
            >
              {FR.filtres.doublons}
            </button>
          </div>

          {rechercheOuverte && (
            <input
              type="search"
              className={s.rechercheChamp}
              placeholder="Titre du film ou réalisateur…"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              autoFocus
              aria-label={FR.filtres.recherche}
            />
          )}

          {vid.chargement ? (
            <div className={s.centreVide}>Chargement des rayons…</div>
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
            <div className={s.centreVide}>Aucune cassette ne correspond à ces filtres.</div>
          ) : (
            rayons.map((rayon) => (
              <Carte
                key={rayon.code}
                categorie={rayon.titre}
                action={<Etiquette ton="neutre">{rayon.cassettes.length}</Etiquette>}
              >
                {rayon.cassettes.length === 0 ? (
                  <div className={s.centreVide}>Rayon vide</div>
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
                        cards={rayon.cassettes.slice(0, MAX_SPINES_PER_RAYON)}
                        active3DCardId={active3DCardId}
                        hoveredBayCode={hoveredTarget?.bayCode ?? null}
                        hoveredIndex={hoveredTarget?.index ?? -1}
                        ownedCountByVideoId={vid.exemplairesParVideo}
                        onHoverCard={handleHoverCard}
                        onSelectCard={(card) => {
                          sound.click(1.05);
                          setHoveredTarget(null);
                          setActive3DCardId(null);
                          navigate(`/tape/${card.id}`);
                        }}
                      />
                    </div>
                    <div className="caddy-lip" aria-hidden="true" />
                  </div>
                )}
              </Carte>
            ))
          )}

          <CaddyHoverOverlay3D
            target={hoveredTarget}
            reducedMotion={Boolean(prefs.reduced_motion)}
            onSettledHidden={handleSettledHidden}
          />
        </>
      }
    />
  );
}
