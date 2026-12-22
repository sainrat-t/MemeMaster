// Lieu village : Choisir un film pour une salle 1..5 — vue Vidéothèque bois (CaddyShelf3D + HoverCassette3D)
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Search, Sparkles, Trash2, X } from 'lucide-react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type { RoomNumber, UserCard } from '../api/types';
import {
  CaddyHoverOverlay3D,
  CaddySpineRow,
  type HoveredSpineTarget,
} from '../components/CaddyShelf3D';
import { extractCardCaseAndStickers } from '../components/ProgrammerSalleSheet';
import { useApp } from '../context/AppContext';
import { useProgrammation } from '../hooks/useProgrammation';
import {
  resolvePaysFilm,
  resolveStatutFilm,
  useVideotheque,
  type TriVideotheque,
} from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { resolveFilmGenres, resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Bouton, EnTeteAppli, Etiquette, Feuille } from '../ui';
import d from './DioramaScreens.module.css';
import t from './TapesCaddyPage.module.css';
import s from './V0Screens.module.css';

type ClassementRayons = 'statut' | 'genre';

interface RayonSection {
  code: string;
  titre: string;
  genreCode?: string;
  cassettes: UserCard[];
}

function parseSalleParam(raw: string | undefined): RoomNumber {
  const n = Number(raw);
  if (n === 1 || n === 2 || n === 3 || n === 4 || n === 5) return n;
  return 1;
}

/**
 * Sélection d'une cassette pour une salle fixe 1..5 au format Vidéothèque (rayons bois + tranches VHS 3D).
 * Filtres et tris strictement neutres (statut, genre, pays, A-Z, rareté, récents) — JAMAIS par score/combo (M§0.3 #1).
 */
export function ChoisirFilmPage() {
  const { salle: salleParam } = useParams<{ salle: string }>();
  const salle = parseSalleParam(salleParam);
  const navigate = useNavigate();
  // Ouvert depuis une affiche du cinéma ou l'ordinateur du bureau : on y revient, film changé
  const { retour = '/programme', retourLabel = 'Revenir au Programme' } =
    (useLocation().state as { retour?: string; retourLabel?: string } | null) ?? {};
  const { prefs } = useApp();

  const prog = useProgrammation();
  const vid = useVideotheque();

  const [classement, setClassement] = useState<ClassementRayons>('statut');
  const [genre, setGenre] = useState('tous');
  const [pays, setPays] = useState('tous');
  const [tri, setTri] = useState<TriVideotheque>('rarete');
  const [rechercheOuverte, setRechercheOuverte] = useState(false);
  const [recherche, setRecherche] = useState('');

  const [hoveredTarget, setHoveredTarget] = useState<HoveredSpineTarget | null>(null);
  const [active3DCardId, setActive3DCardId] = useState<string | null>(null);
  const [carteSelectionnee, setCarteSelectionnee] = useState<UserCard | null>(null);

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

  const rayons = useMemo<RayonSection[]>(() => {
    if (classement === 'genre') {
      const byGenre = new Map<string, { nom: string; code: string; cassettes: UserCard[] }>();
      for (const c of filmsEligibles) {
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

    const inTheaters: UserCard[] = [];
    const upcoming: UserCard[] = [];
    for (const c of filmsEligibles) {
      const st = String(c.short.film_status || '').toUpperCase();
      if (st === 'UPCOMING' || st === 'MERCREDI_PROCHAIN') {
        upcoming.push(c);
      } else {
        inTheaters.push(c);
      }
    }

    const list: RayonSection[] = [
      { code: 'upcoming', titre: CATEGORIES.mercrediProchain, cassettes: upcoming },
      { code: 'in_theaters', titre: CATEGORIES.enSalle, cassettes: inTheaters },
    ];
    const hasFilter = genre !== 'tous' || pays !== 'tous' || Boolean(recherche.trim());
    return hasFilter ? list.filter((r) => r.cassettes.length > 0) : list;
  }, [classement, filmsEligibles, genre, pays, recherche]);

  const cycleTri = () => {
    sound.click(1.0);
    setTri((prev) => (prev === 'rarete' ? 'az' : prev === 'az' ? 'recents' : 'rarete'));
  };

  const labelTri =
    tri === 'rarete' ? FR.filtres.rarete : tri === 'az' ? FR.filtres.az : FR.filtres.recents;

  const handleConfirmerChoix = async (card: UserCard) => {
    sound.click(1.06);
    const ok = await prog.assignerSalle(salle, card.id, undefined, card);
    if (ok) {
      setCarteSelectionnee(null);
      navigate(retour);
    }
  };

  const handleRetirerCourant = async () => {
    sound.click(0.92);
    const ok = await prog.retirerSalle(salle);
    if (ok) {
      navigate(retour);
    }
  };

  // Données de la cassette en cours d'inspection dans la Feuille de confirmation
  const selectionInfo = useMemo(() => {
    if (!carteSelectionnee) return null;
    const salleOccupee = salleParVideo.get(carteSelectionnee.video_id) ?? null;
    const dejaDansAutreSalle =
      salleOccupee !== null && carteSelectionnee.video_id !== videoIdActuelDansCetteSalle;
    const estExemplaireCourant = salleCourante?.cardId === carteSelectionnee.id;
    const poster = resolveTmdbPosterUrl(carteSelectionnee.short.poster_path || null);
    const genres = resolveFilmGenres({
      genres: carteSelectionnee.short.genres,
      theme: carteSelectionnee.short.theme,
    });
    const country = resolvePaysFilm(carteSelectionnee);
    const statut = resolveStatutFilm(carteSelectionnee);
    const { tier, caseName, caseMultiLabel, stickers } = extractCardCaseAndStickers(carteSelectionnee);

    return {
      card: carteSelectionnee,
      salleOccupee,
      dejaDansAutreSalle,
      estExemplaireCourant,
      poster,
      genres,
      country,
      statut,
      tier,
      caseName,
      caseMultiLabel,
      stickers,
    };
  }, [carteSelectionnee, salleParVideo, videoIdActuelDansCetteSalle, salleCourante]);

  return (
    <div className={t.vitrinePage}>
      {/* En-tête Île C sous-niveau : croix + flèche retour + icône Programme */}
      <EnTeteAppli
        appId="programme"
        titre={FR.cadre(salle)}
        sousTitre={`${filmsEligibles.length} cassette${filmsEligibles.length > 1 ? 's' : ''} programmable${filmsEligibles.length > 1 ? 's' : ''}`}
        retourTo={retour}
        retourLabel={retourLabel}
        droite={
          salleCourante?.slot ? (
            <button
              type="button"
              className="ilec-chip"
              onClick={() => void handleRetirerCourant()}
              disabled={prog.enregistrement}
              aria-label={`Vider la salle ${salle}`}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span style={{ marginLeft: 6 }}>Retirer</span>
            </button>
          ) : undefined
        }
      />
      <header className={t.vitrineHeader}>

        {/* Filtres neutres identiques à la Vidéothèque */}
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

          <select
            aria-label={FR.filtres.pays}
            className={t.woodSelect}
            value={pays}
            onChange={(e) => setPays(e.target.value)}
          >
            <option value="tous">{FR.filtres.pays}</option>
            {vid.paysDisponibles.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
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

        {/* Mini-bandeau Balatro : Multi actuel + top 3 jauges de combos en cours */}
        {(() => {
          const totalMult = (prog.prochaineProgrammation?.preview?.static_total_multi ?? 1)
            .toFixed(2)
            .replace('.', ',');
          const topGauges = (prog.comboProgress || [])
            .filter((g) => g.triggered || g.current > 0)
            .slice(0, 3);
          return (
            <div className={d.balatroChooserBar} aria-label="État actuel de ta programmation">
              <span className={`${d.balatroChooserChip} ${d.balatroChooserChipOn}`}>
                <Sparkles size={11} aria-hidden="true" />
                Multi ×{totalMult}
              </span>
              {topGauges.map((g) => (
                <span
                  key={g.code}
                  className={`${d.balatroChooserChip}${g.triggered ? ` ${d.balatroChooserChipOn}` : ''}`}
                >
                  {g.display_name} · {g.triggered ? `+${g.multi_add.toFixed(1).replace('.', ',')}` : g.label}
                </span>
              ))}
              {topGauges.length === 0 && (
                <span style={{ opacity: 0.78 }}>
                  {prog.nbSallesRemplies}/5 salles · choisis tes 5 films
                </span>
              )}
            </div>
          );
        })()}
      </header>

      {/* Rayons bois Vidéothèque avec tranches VHS & survol 3D HoverCassette3D */}
      <div className={t.vitrineBody}>
        {vid.chargement ? (
          <div className={t.shelfEmpty}>Chargement de ta vidéothèque…</div>
        ) : rayons.length === 0 ? (
          <div className={t.shelfEmpty}>Aucun film disponible avec ces filtres.</div>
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
                      empechement={(c) => (c.locked_by_trade_id ? 'En échange' : null)}
                      onHoverCard={handleHoverCard}
                      onSelectCard={(card) => {
                        sound.click(1.05);
                        setHoveredTarget(null);
                        setActive3DCardId(null);
                        setCarteSelectionnee(card);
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
      />

      {/* Feuille d'aperçu boîtier + stickers & confirmation pour Salle X */}
      <Feuille
        ouverte={Boolean(selectionInfo)}
        titre={selectionInfo ? selectionInfo.card.short.clean_title : FR.cadre(salle)}
        onFermer={() => setCarteSelectionnee(null)}
      >
        {selectionInfo && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className={s.carteChoix} style={{ cursor: 'default' }}>
              <div className={s.carteChoixPosterWrap}>
                {selectionInfo.poster ? (
                  <img
                    src={selectionInfo.poster}
                    alt={selectionInfo.card.short.clean_title}
                    className={s.carteChoixPoster}
                  />
                ) : (
                  <span className={s.centreVide}>{selectionInfo.card.short.clean_title}</span>
                )}
              </div>

              <div className={s.carteChoixCorps}>
                <div className={s.carteChoixEntete}>
                  <span className={s.carteChoixTitre}>{selectionInfo.card.short.clean_title}</span>
                  <Etiquette rarete={selectionInfo.card.current_rarity}>
                    {selectionInfo.card.current_rarity}
                  </Etiquette>
                </div>

                <div className={d.balatroSplitGrid}>
                  <div className={d.balatroBucketTraits}>
                    <span className={d.balatroBucketLabel}>Traits du film (Combos)</span>
                    <div className={s.pucesLigne}>
                      <Etiquette ton="neutre">{selectionInfo.country}</Etiquette>
                      {selectionInfo.genres.map((g) => (
                        <Etiquette key={g.code} genreCode={g.code}>
                          {g.name}
                        </Etiquette>
                      ))}
                      {selectionInfo.statut === 'UPCOMING' ? (
                        <Etiquette ton="accent">Mer. prochain</Etiquette>
                      ) : selectionInfo.card.short.week_number ? (
                        <Etiquette ton="neutre">S{selectionInfo.card.short.week_number}</Etiquette>
                      ) : null}
                      {selectionInfo.card.short.runtime_minutes ? (
                        <Etiquette ton="neutre">{selectionInfo.card.short.runtime_minutes} min</Etiquette>
                      ) : null}
                      {typeof selectionInfo.card.short.first_day_seances === 'number' ? (
                        selectionInfo.card.short.first_day_seances < 500 ? (
                          <Etiquette ton="succes">Indé &lt;500</Etiquette>
                        ) : null
                      ) : typeof selectionInfo.card.short.release_copies === 'number' &&
                        selectionInfo.card.short.release_copies < 300 ? (
                        <Etiquette ton="succes">Indé &lt;300</Etiquette>
                      ) : null}
                    </div>
                  </div>

                  <div className={d.balatroBucketMulti}>
                    <span className={d.balatroBucketLabel}>Bonus Multi (Boîtier &amp; Stickers)</span>
                    <div className={s.pucesLigne}>
                      <Etiquette ton={selectionInfo.tier > 0 ? 'or' : 'neutre'}>
                        Boîtier {selectionInfo.caseName} · {selectionInfo.caseMultiLabel}
                      </Etiquette>
                      {selectionInfo.stickers.length === 0 && (
                        <Etiquette ton="neutre">Aucun sticker</Etiquette>
                      )}
                    </div>

                    {selectionInfo.stickers.map((st) => (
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
              </div>
            </div>

            {selectionInfo.dejaDansAutreSalle && selectionInfo.salleOccupee ? (
              <div className={s.alerteCarte}>
                Ce film est déjà programmé en <strong>{FR.salle(selectionInfo.salleOccupee)}</strong>.
                Retire-le d&apos;abord pour le placer ici.
              </div>
            ) : null}

            <Bouton
              variante="principal"
              plein
              disabled={
                selectionInfo.dejaDansAutreSalle ||
                selectionInfo.estExemplaireCourant ||
                prog.enregistrement
              }
              onClick={() => void handleConfirmerChoix(selectionInfo.card)}
            >
              {selectionInfo.estExemplaireCourant
                ? `Déjà en ${FR.salle(salle)}`
                : prog.enregistrement
                  ? 'Enregistrement…'
                  : `Programmer en ${FR.salle(salle)}`}
            </Bouton>
          </div>
        )}
      </Feuille>
    </div>
  );
}
