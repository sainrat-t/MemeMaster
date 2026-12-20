import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, Clapperboard, Film, Sparkles } from 'lucide-react';
import { HOLO_LABELS, normalizeRarity, RARITY_LABELS } from '../../../api/cardMapper';
import type { RoomNumber, UserCard } from '../../../api/types';
import { ProgrammeWallStage } from '../../ProgrammeWallStage';
import { useApp } from '../../../context/AppContext';
import { useProgrammation } from '../../../hooks/useProgrammation';
import { useVideotheque } from '../../../hooks/useVideotheque';
import { resolveFilmGenres, resolveTmdbPosterUrl } from '../../../poc/cinemaMeta.js';
import { getBobyPortraitUrl } from '../../../poc/scene/village/portraitRenderer.js';
import { sound } from '../../../poc/sound.js';
import { Bouton, Etiquette, Feuille } from '../../../ui';
import { trackEvent } from '../../../utils/analytics';
import s from './TutorialSteps.module.css';

export interface TutorialProgrammeStepProps {
  onNext: () => void;
  onSkip: () => void;
}

/**
 * Étape 2/4 du tutoriel : programmer au moins un film dans une salle sur le vrai Mur « Prochainement ».
 */
export function TutorialProgrammeStep({ onNext, onSkip }: TutorialProgrammeStepProps) {
  const { prefs } = useApp();
  const prog = useProgrammation();
  const vid = useVideotheque();

  const [targetRoom, setTargetRoom] = useState<RoomNumber>(1);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 2, name: 'programme_film' });
  }, []);

  const eligibleCards = useMemo(() => {
    const alignables = vid.filtrer({ alignablesSeulement: true, tri: 'rarete' });
    return alignables.length > 0 ? alignables : vid.cassettes;
  }, [vid]);

  const programmedRooms = useMemo(
    () => prog.sallesProchaines.filter((r) => Boolean(r.slot)),
    [prog.sallesProchaines],
  );
  const hasProgrammed = programmedRooms.length > 0;
  const firstProgrammed = programmedRooms[0] ?? null;

  const firstEmptyRoom = useMemo<RoomNumber>(() => {
    const empty = prog.sallesProchaines.find((r) => !r.slot);
    return empty ? empty.salle : 1;
  }, [prog.sallesProchaines]);

  const roomByVideoId = useMemo(() => {
    const map = new Map<string, RoomNumber>();
    for (const r of prog.sallesProchaines) {
      if (r.slot?.video_id) map.set(r.slot.video_id, r.salle);
    }
    return map;
  }, [prog.sallesProchaines]);

  const bobyPortrait = useMemo(
    () => getBobyPortraitUrl(hasProgrammed ? 'fier' : 'accueil'),
    [hasProgrammed],
  );

  const openPickerForRoom = (roomNum: number) => {
    sound.click(1.04);
    const validRoom = (roomNum >= 1 && roomNum <= 5 ? roomNum : 1) as RoomNumber;
    setTargetRoom(validRoom);
    setPickerOpen(true);
  };

  const handleAssignFilm = async (card: UserCard) => {
    if (prog.enregistrement) return;
    sound.click(1.08);
    const existingRoom = roomByVideoId.get(card.video_id);
    const ok = await prog.assignerSalle(
      targetRoom,
      card.id,
      existingRoom && existingRoom !== targetRoom ? existingRoom : undefined,
      card,
    );
    if (ok) {
      sound.revealChord(2, false);
      setPickerOpen(false);
    }
  };

  return (
    <div className={s.dioramaScreen}>
      {/* Mur 3D/2.5D réel des 5 salles */}
      <div className={s.stageLayer}>
        <ProgrammeWallStage
          mode="prochaine"
          salles={prog.sallesProchaines}
          combos={prog.prochaineProgrammation?.preview?.combos ?? []}
          reducedMotion={prefs.reduced_motion}
          onSelectRoom={openPickerForRoom}
        />
      </div>

      {/* En-tête progression 2/4 */}
      <header className={s.topHud}>
        <div className={s.topHudRow}>
          <span className={s.stepPill}>
            <Clapperboard size={14} aria-hidden="true" />
            ÉTAPE 2/4 · PROGRAMMER UN FILM
          </span>
          <button type="button" className={s.skipBtn} onClick={onSkip}>
            PASSER
          </button>
        </div>
        <div
          className={s.track}
          role="progressbar"
          aria-label="Progression du tutoriel"
          aria-valuemin={1}
          aria-valuemax={4}
          aria-valuenow={2}
        >
          <span className={`${s.trackSeg} ${s.trackSegDone}`} />
          <span className={`${s.trackSeg} ${s.trackSegNow}`} />
          <span className={s.trackSeg} />
          <span className={s.trackSeg} />
        </div>
      </header>

      {/* Dock Boby */}
      <div className={s.bottomDock}>
        <div className={s.bobyCard}>
          <div className={s.bobyRow}>
            {bobyPortrait && <img src={bobyPortrait} alt="Boby" className={s.bobyAvatar} />}
            <div className={s.bobyCopy}>
              <span className={s.bobyBadge}>
                <Sparkles size={11} aria-hidden="true" />
                {hasProgrammed ? 'BOBY · À L’AFFICHE !' : 'BOBY · NOS 5 SALLES'}
              </span>
              <p className={s.bobyText}>
                {hasProgrammed ? (
                  <>
                    Super choix ! <strong>{firstProgrammed?.slot?.title}</strong> est programmé en{' '}
                    <strong>Salle {firstProgrammed?.salle}</strong>. Chaque semaine, tes 5 films
                    scorent sur le vrai box-office !
                  </>
                ) : (
                  <>
                    Voici le mur de nos <strong>5 salles</strong> ! Touche une affiche vide ou le
                    bouton ci-dessous pour mettre un premier film à l’affiche.
                  </>
                )}
              </p>
            </div>
          </div>

          {hasProgrammed && (
            <div className={s.statusPillBar}>
              <span>Programmation démarrée</span>
              <Etiquette ton="succes">{programmedRooms.length}/5 salle{programmedRooms.length > 1 ? 's' : ''}</Etiquette>
            </div>
          )}

          <div className={s.ctaGroup}>
            {hasProgrammed ? (
              <Bouton
                variante="principal"
                plein
                onClick={() => {
                  sound.click(1.06);
                  onNext();
                }}
              >
                Visiter ma Vidéothèque
                <ChevronRight size={17} aria-hidden="true" />
              </Bouton>
            ) : (
              <>
                <Bouton
                  variante="principal"
                  plein
                  disabled={vid.chargement || prog.chargement}
                  onClick={() => openPickerForRoom(firstEmptyRoom)}
                >
                  <Clapperboard size={16} aria-hidden="true" />
                  {vid.chargement ? 'Chargement de tes films…' : `Programmer un film (Salle ${firstEmptyRoom})`}
                </Bouton>
                {!vid.chargement && eligibleCards.length === 0 && (
                  <button
                    type="button"
                    className={s.secondaryBtn}
                    onClick={() => {
                      sound.click(1.0);
                      onNext();
                    }}
                  >
                    Continuer vers la Vidéothèque
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Feuille de sélection rapide parmi les cassettes du joueur */}
      <Feuille
        ouverte={pickerOpen}
        titre={`CHOISIR UN FILM · SALLE ${targetRoom}`}
        onFermer={() => setPickerOpen(false)}
      >
        {eligibleCards.length === 0 ? (
          <p className={s.bobyText}>
            Aucune cassette disponible pour le moment. Tu pourras programmer tes films dès ton
            retour à l’accueil.
          </p>
        ) : (
          <div className={s.filmList}>
            {eligibleCards.map((card) => {
              const posterUrl = resolveTmdbPosterUrl(card.short.poster_path);
              const norm = normalizeRarity(card.current_rarity);
              const rarityLabel = RARITY_LABELS[norm]?.name || card.current_rarity;
              const holoCode = card.case_finish_code || card.holo_variant;
              const holoLabel =
                holoCode && holoCode !== 'none'
                  ? HOLO_LABELS[holoCode]?.name || holoCode
                  : null;
              const primaryGenre = resolveFilmGenres({
                genres: card.short.genres,
                theme: card.short.theme,
              })[0];
              const assignedRoom = roomByVideoId.get(card.video_id);
              const isInTargetRoom = assignedRoom === targetRoom;

              return (
                <button
                  key={card.id}
                  type="button"
                  className={`${s.filmRow}${isInTargetRoom ? ` ${s.filmRowSelected}` : ''}`}
                  disabled={prog.enregistrement}
                  onClick={() => void handleAssignFilm(card)}
                >
                  {posterUrl ? (
                    <img
                      src={posterUrl}
                      alt={card.short.clean_title}
                      className={s.filmPoster}
                      loading="lazy"
                    />
                  ) : (
                    <span className={s.filmPosterFallback} aria-hidden="true">
                      <Film size={18} />
                    </span>
                  )}

                  <div className={s.filmInfo}>
                    <span className={s.filmTitle}>{card.short.clean_title}</span>
                    <div className={s.filmMeta}>
                      <Etiquette ton="neutre">{rarityLabel}</Etiquette>
                      {holoLabel && <Etiquette ton="or">{holoLabel}</Etiquette>}
                      {primaryGenre && (
                        <Etiquette genreCode={primaryGenre.code}>{primaryGenre.name}</Etiquette>
                      )}
                    </div>
                  </div>

                  <span
                    className={`${s.filmActionChip}${assignedRoom ? ` ${s.filmActionChipDone}` : ''}`}
                  >
                    {assignedRoom ? (
                      <>
                        <Check size={13} aria-hidden="true" />
                        Salle {assignedRoom}
                      </>
                    ) : (
                      'Choisir'
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Feuille>
    </div>
  );
}
