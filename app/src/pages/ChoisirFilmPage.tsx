// Lieu village (B3) : La vitrine Vidéothèque
import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { RoomNumber, UserCard } from '../api/types';
import { useProgrammation } from '../hooks/useProgrammation';
import {
  resolvePaysFilm,
  useVideotheque,
  type TriVideotheque,
} from '../hooks/useVideotheque';
import { FR } from '../i18n/fr';
import { resolveFilmGenres, resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Etiquette, LieuScreen } from '../ui';
import s from './V0Screens.module.css';

function parseSalleParam(raw: string | undefined): RoomNumber {
  const n = Number(raw);
  if (n === 1 || n === 2 || n === 3 || n === 4 || n === 5) return n;
  return 1;
}

/**
 * Sélection d'une cassette pour une salle fixe 1..5.
 * Filtres et tris strictement neutres (genre, pays, A-Z, rareté) — JAMAIS par score/combo (M§0.3 #1).
 */
export function ChoisirFilmPage() {
  const { salle: salleParam } = useParams<{ salle: string }>();
  const salle = parseSalleParam(salleParam);
  const navigate = useNavigate();

  const prog = useProgrammation();
  const vid = useVideotheque();

  const [genre, setGenre] = useState('tous');
  const [pays, setPays] = useState('tous');
  const [tri, setTri] = useState<TriVideotheque>('az');
  const [recherche, setRecherche] = useState('');

  const salleCourante = prog.sallesProchaines.find((r) => r.salle === salle);
  const videoIdActuelDansCetteSalle = salleCourante?.slot?.video_id ?? null;

  const filmsEligibles = useMemo(
    () =>
      vid.filtrer({
        alignablesSeulement: true,
        genre,
        pays,
        tri,
        recherche,
      }),
    [vid, genre, pays, tri, recherche],
  );

  const handleChoisir = async (card: UserCard) => {
    sound.click(1.06);
    const ok = await prog.assignerSalle(salle, card.id);
    if (ok) {
      navigate('/programme');
    }
  };

  return (
    <LieuScreen
      titre={FR.cadre(salle).toUpperCase()}
      onRetour={() => {
        sound.click(0.95);
        navigate('/programme');
      }}
      scene={
        <div className={s.bandeauSceneVideotheque}>
          <span className={s.sceneTitre}>{FR.videotheque}</span>
          <Etiquette ton="neutre">{filmsEligibles.length} disponibles</Etiquette>
        </div>
      }
      panneau={
        <>
          <input
            type="search"
            className={s.rechercheChamp}
            placeholder="Rechercher un film ou un réalisateur…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            aria-label={FR.filtres.recherche}
          />

          {/* Filtres et tris strictement neutres */}
          <div className={s.pucesLigne}>
            <button
              type="button"
              className={`${s.filtrePuce}${genre === 'tous' && pays === 'tous' ? ` ${s.filtrePuceActif}` : ''}`}
              onClick={() => {
                setGenre('tous');
                setPays('tous');
              }}
            >
              {FR.filtres.tous}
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

            <select
              aria-label={FR.filtres.pays}
              className={s.filtreSelect}
              value={pays}
              onChange={(e) => setPays(e.target.value)}
            >
              <option value="tous">{FR.filtres.pays} ▾</option>
              {vid.paysDisponibles.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              aria-label="Tri neutre"
              className={s.filtreSelect}
              value={tri}
              onChange={(e) => setTri(e.target.value as TriVideotheque)}
            >
              <option value="az">{FR.filtres.az} ▾</option>
              <option value="rarete">{FR.filtres.rarete} ▾</option>
              <option value="recents">{FR.filtres.recents} ▾</option>
            </select>
          </div>

          {vid.chargement ? (
            <div className={s.centreVide}>Chargement de ta vidéothèque…</div>
          ) : filmsEligibles.length === 0 ? (
            <div className={s.centreVide}>Aucun film disponible avec ces filtres.</div>
          ) : (
            <div className={s.grilleChoix}>
              {filmsEligibles.map((card) => {
                const dejaDansAutreSalle =
                  prog.videoIdsProgrammes.has(card.video_id) &&
                  card.video_id !== videoIdActuelDansCetteSalle;
                const poster = resolveTmdbPosterUrl(card.short.poster_path || null);
                const genres = resolveFilmGenres({ genres: card.short.genres, theme: card.short.theme });
                const country = resolvePaysFilm(card);

                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={dejaDansAutreSalle || prog.enregistrement}
                    className={`${s.tuileFilm}${dejaDansAutreSalle ? ` ${s.tuileFilmDesactivee}` : ''}`}
                    onClick={() => void handleChoisir(card)}
                  >
                    <div className={s.tuilePosterWrap}>
                      {poster ? (
                        <img src={poster} alt={card.short.clean_title} className={s.tuilePoster} loading="lazy" />
                      ) : (
                        <span className={s.centreVide}>{card.short.clean_title}</span>
                      )}
                      <div className={s.tuileBadgeHaut}>
                        <Etiquette rarete={card.current_rarity}>
                          {card.current_rarity.slice(0, 1).toUpperCase()}
                        </Etiquette>
                        {(card.case_tier ?? 0) > 0 && card.case_impact?.display_name ? (
                          <Etiquette ton="or">{card.case_impact.display_name}</Etiquette>
                        ) : null}
                      </div>
                    </div>

                    <div className={s.tuileCorps}>
                      <span className={s.tuileTitre}>{card.short.clean_title}</span>
                      <div className={s.tuileMeta}>
                        <Etiquette ton="neutre">{country}</Etiquette>
                        {genres[0] && <Etiquette genreCode={genres[0].code}>{genres[0].code}</Etiquette>}
                        {dejaDansAutreSalle && <Etiquette ton="accent">Déjà programmé</Etiquette>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      }
    />
  );
}
