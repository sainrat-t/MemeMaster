// Lieu village (B3) : La vitrine Vidéothèque
import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { RoomNumber, UserCard } from '../api/types';
import { extractCardCaseAndStickers } from '../components/ProgrammerSalleSheet';
import { useProgrammation } from '../hooks/useProgrammation';
import {
  resolvePaysFilm,
  resolveStatutFilm,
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
 * Affiche clairement le boîtier (palier + multi) et les stickers bonus de chaque exemplaire.
 * Filtres et tris strictement neutres (genre, pays, A-Z, rareté, récents) — JAMAIS par score/combo (M§0.3 #1).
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

  const salleParVideo = useMemo(() => {
    const map = new Map<string, RoomNumber>();
    for (const r of prog.sallesProchaines) {
      if (r.slot?.video_id) map.set(r.slot.video_id, r.salle);
    }
    return map;
  }, [prog.sallesProchaines]);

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
          <Etiquette ton="neutre">{filmsEligibles.length} exemplaires disponibles</Etiquette>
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
            <div className={s.listeChoix}>
              {filmsEligibles.map((card) => {
                const salleOccupee = salleParVideo.get(card.video_id) ?? null;
                const dejaDansAutreSalle =
                  salleOccupee !== null && card.video_id !== videoIdActuelDansCetteSalle;
                const estExemplaireCourant = salleCourante?.cardId === card.id;

                const poster = resolveTmdbPosterUrl(card.short.poster_path || null);
                const genres = resolveFilmGenres({ genres: card.short.genres, theme: card.short.theme });
                const country = resolvePaysFilm(card);
                const statut = resolveStatutFilm(card);
                const { tier, caseName, caseMultiLabel, stickers } = extractCardCaseAndStickers(card);

                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={dejaDansAutreSalle || prog.enregistrement}
                    className={[
                      s.carteChoix,
                      estExemplaireCourant ? s.carteChoixActuel : '',
                      dejaDansAutreSalle ? s.carteChoixDesactivee : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => void handleChoisir(card)}
                  >
                    <div className={s.carteChoixPosterWrap}>
                      {poster ? (
                        <img
                          src={poster}
                          alt={card.short.clean_title}
                          className={s.carteChoixPoster}
                          loading="lazy"
                        />
                      ) : (
                        <span className={s.centreVide}>{card.short.clean_title}</span>
                      )}
                    </div>

                    <div className={s.carteChoixCorps}>
                      <div className={s.carteChoixEntete}>
                        <span className={s.carteChoixTitre}>{card.short.clean_title}</span>
                        <Etiquette rarete={card.current_rarity}>{card.current_rarity}</Etiquette>
                      </div>

                      <div className={s.pucesLigne}>
                        <Etiquette ton="neutre">{country}</Etiquette>
                        {genres.map((g) => (
                          <Etiquette key={g.code} genreCode={g.code}>
                            {g.name}
                          </Etiquette>
                        ))}
                        {statut === 'UPCOMING' ? (
                          <Etiquette ton="accent">Mer. prochain</Etiquette>
                        ) : card.short.week_number ? (
                          <Etiquette ton="neutre">S{card.short.week_number}</Etiquette>
                        ) : null}
                        {dejaDansAutreSalle && salleOccupee && (
                          <Etiquette ton="accent">Déjà en {FR.salle(salleOccupee)}</Etiquette>
                        )}
                        {estExemplaireCourant && (
                          <Etiquette ton="succes">En {FR.salle(salle)}</Etiquette>
                        )}
                      </div>

                      {/* Boîtier & stickers bonus immédiatement lisibles */}
                      <div className={s.carteChoixImpact}>
                        <div className={s.pucesLigne}>
                          <Etiquette ton={tier > 0 ? 'or' : 'neutre'}>
                            Boîtier {caseName} · {caseMultiLabel}
                          </Etiquette>
                          {stickers.length === 0 && (
                            <Etiquette ton="neutre">Aucun sticker</Etiquette>
                          )}
                        </div>

                        {stickers.map((st) => (
                          <div key={st.code} className={s.stickerLigne}>
                            <span>
                              <strong>{st.name}</strong>
                              {st.familyName ? ` (${st.familyName})` : ''}
                            </span>
                            <span className={s.stickerRegle}>{st.ruleText}</span>
                          </div>
                        ))}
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
