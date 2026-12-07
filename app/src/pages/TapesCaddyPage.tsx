// Lieu village (B3) : La vitrine
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Clapperboard, Hammer, Search, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { UserCard } from '../api/types';
import {
  CaddyHoverOverlay3D,
  CaddySpineRow,
  type HoveredSpineTarget,
} from '../components/CaddyShelf3D';
import { ProgrammerSalleSheet } from '../components/ProgrammerSalleSheet';
import { useApp } from '../context/AppContext';
import { useProgrammation } from '../hooks/useProgrammation';
import { useVideotheque, type TriVideotheque } from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { resolveFilmGenres } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, Replique, Segment } from '../ui';
import s from './V0Screens.module.css';

const MAX_SPINES_PER_RAYON = 36;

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
  const vid = useVideotheque();
  const prog = useProgrammation();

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
    const hasFilter = genre !== 'tous' || doublonsSeulement || Boolean(recherche.trim());
    return hasFilter ? list.filter((r) => r.cassettes.length > 0) : list;
  }, [classement, filtrees, genre, doublonsSeulement, recherche]);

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
            <div className={s.actionsBandeau}>
              <Bouton
                variante={modeProgrammer ? 'principal' : 'secondaire'}
                compact
                onClick={() => {
                  sound.click(1.04);
                  setModeProgrammer((v) => !v);
                }}
              >
                <Clapperboard size={14} aria-hidden="true" />
                {modeProgrammer ? 'TERMINÉ' : `${FR.programmer} (${prog.nbSallesRemplies}/5)`}
              </Bouton>
              <Bouton
                variante="secondaire"
                compact
                to="/craft"
                onClick={() => sound.click(1.0)}
              >
                <Hammer size={14} aria-hidden="true" />
                Craft
              </Bouton>
              <Bouton
                variante="secondaire"
                compact
                to="/swap"
                onClick={() => sound.click(1.0)}
              >
                <ArrowLeftRight size={14} aria-hidden="true" />
                {FR.echanges}
              </Bouton>
            </div>
          )}
        </div>
      }
      panneau={
        <>
          {modeProgrammer && (
            <Replique
              qui="staff"
              texte="Touche une cassette sur un rayon pour la placer dans une salle (1 à 5) de ta prochaine programmation."
            />
          )}

          {/* Classement neutre des rayons : Par statut ou Par genre */}
          <Segment
            ariaLabel="Classement des rayons"
            valeur={classement}
            options={[
              { value: 'statut', label: 'PAR STATUT' },
              { value: 'genre', label: 'PAR GENRE' },
            ]}
            onChange={setClassement}
          />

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
                action={
                  rayon.genreCode ? (
                    <Etiquette genreCode={rayon.genreCode}>{rayon.cassettes.length}</Etiquette>
                  ) : (
                    <Etiquette ton="neutre">{rayon.cassettes.length}</Etiquette>
                  )
                }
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
                          if (modeProgrammer) {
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
              </Carte>
            ))
          )}

          <CaddyHoverOverlay3D
            target={hoveredTarget}
            reducedMotion={Boolean(prefs.reduced_motion)}
            onSettledHidden={handleSettledHidden}
          />

          <ProgrammerSalleSheet
            card={carteAProgrammer}
            ouverte={Boolean(carteAProgrammer)}
            salles={prog.sallesProchaines}
            enregistrement={prog.enregistrement}
            onAssigner={prog.assignerSalle}
            onRetirer={prog.retirerSalle}
            onFermer={() => setCarteAProgrammer(null)}
          />
        </>
      }
    />
  );
}
