// Choisir un film pour une salle : les étagères de la Vidéothèque, puis la feuille de confirmation
import React, { useCallback, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import type { RoomNumber, UserCard } from '../api/types';
import { extractCardCaseAndStickers } from '../components/ProgrammerSalleSheet';
import { setTutorialStage } from '../components/ui/onboarding/tutorialStage';
import { useProgrammation } from '../hooks/useProgrammation';
import { resolvePaysFilm, resolveStatutFilm } from '../hooks/useVideotheque';
import { FR } from '../i18n/fr';
import { resolveFilmGenres, resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Bouton, Etiquette, Feuille } from '../ui';
import d from './DioramaScreens.module.css';
import { TapesCaddyPage, type ChoixSalleEtat } from './TapesCaddyPage';
import s from './V0Screens.module.css';

function parseSalleParam(raw: string | undefined): RoomNumber {
  const n = Number(raw);
  if (n === 1 || n === 2 || n === 3 || n === 4 || n === 5) return n;
  return 1;
}

/**
 * Choisir la cassette d'une salle, sur les étagères de la Vidéothèque (`TapesCaddyPage`, `pourSalle`).
 * L'ordre reste neutre : jamais par score ni par combo (manifeste §0.3).
 */
export function ChoisirFilmPage() {
  const { salle: salleParam } = useParams<{ salle: string }>();
  const salle = parseSalleParam(salleParam);
  const navigate = useNavigate();
  // Ouvert depuis une affiche du cinéma ou l'ordinateur du bureau : on y revient, film changé
  const { retour = '/programme' } = (useLocation().state as { retour?: string } | null) ?? {};
  const depuisTuto = retour === '/tutorial';
  const prog = useProgrammation();
  const [carteSelectionnee, setCarteSelectionnee] = useState<UserCard | null>(null);

  const salleCourante = prog.sallesProchaines.find((r) => r.salle === salle);
  const videoIdActuelDansCetteSalle = salleCourante?.slot?.video_id ?? null;

  const salleParVideo = useMemo(() => {
    const map = new Map<string, RoomNumber>();
    for (const r of prog.sallesProchaines) {
      if (r.slot?.video_id) map.set(r.slot.video_id, r.salle);
    }
    return map;
  }, [prog.sallesProchaines]);

  const revenir = useCallback(() => navigate(retour), [navigate, retour]);
  const convient = useCallback((c: UserCard) => {
    const statut = resolveStatutFilm(c);
    return statut !== 'ARCHIVED' && statut !== 'POSTPONED';
  }, []);
  /** Un film ne passe que dans une salle à la fois. */
  const empechement = useCallback(
    (c: UserCard) => {
      const occupee = salleParVideo.get(c.video_id);
      if (occupee && occupee !== salle) return FR.salle(occupee);
      return c.locked_by_trade_id ? 'En échange' : null;
    },
    [salleParVideo, salle],
  );

  const handleConfirmerChoix = async (card: UserCard) => {
    sound.click(1.06);
    if (depuisTuto && salleCourante?.cardId === card.id) {
      setTutorialStage('collection');
      setCarteSelectionnee(null);
      navigate(retour, {
        replace: true,
        state: { filmChoisi: { titre: card.short.clean_title, salle } },
      });
      return;
    }
    const ok = await prog.assignerSalle(salle, card.id, undefined, card);
    if (ok) {
      if (depuisTuto) setTutorialStage('collection');
      setCarteSelectionnee(null);
      navigate(retour, {
        replace: depuisTuto,
        state: depuisTuto ? { filmChoisi: { titre: card.short.clean_title, salle } } : undefined,
      });
    }
  };

  const handleRetirerCourant = async () => {
    sound.click(0.92);
    const ok = await prog.retirerSalle(salle);
    if (ok) {
      navigate(retour);
    }
  };

  const combos = (prog.comboProgress || []).filter((g) => g.triggered || g.current > 0).slice(0, 3);
  const pourSalle: ChoixSalleEtat = {
    titre: FR.salle(salle),
    sousTitre: salleCourante?.slot ? salleCourante.slot.title : `${prog.nbSallesRemplies} sur 5 programmés`,
    multi: `×${(prog.prochaineProgrammation?.preview?.static_total_multi ?? 1).toFixed(2).replace('.', ',')}`,
    onRetour: revenir,
    convient,
    empechement,
    choisir: setCarteSelectionnee,
    onRetirer: salleCourante?.slot ? () => void handleRetirerCourant() : undefined,
    bandeau: combos.length
      ? combos.map((g) => (
          <Etiquette key={g.code} ton={g.triggered ? 'or' : 'neutre'}>
            {g.display_name} · {g.triggered ? `+${g.multi_add.toFixed(1).replace('.', ',')}` : g.label}
          </Etiquette>
        ))
      : undefined,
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
    <>
      <TapesCaddyPage pourSalle={pourSalle} />

      {/* Feuille d'aperçu boîtier + stickers & confirmation pour Salle X */}
      <Feuille
        ouverte={Boolean(selectionInfo)}
        titre={selectionInfo ? selectionInfo.card.short.clean_title : FR.salle(salle)}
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
                (!depuisTuto && selectionInfo.estExemplaireCourant) ||
                prog.enregistrement
              }
              onClick={() => void handleConfirmerChoix(selectionInfo.card)}
            >
              {selectionInfo.estExemplaireCourant
                ? depuisTuto
                  ? `Garder en ${FR.salle(salle)}`
                  : `Déjà en ${FR.salle(salle)}`
                : prog.enregistrement
                  ? 'Enregistrement…'
                  : `Programmer en ${FR.salle(salle)}`}
            </Bouton>
          </div>
        )}
      </Feuille>
    </>
  );
}
