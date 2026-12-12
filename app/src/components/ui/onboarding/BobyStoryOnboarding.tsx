import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Lock, Sparkles } from 'lucide-react';
import { api } from '../../../api/api';
import type { EspeceJoueurId, VillageoisAvatarConfig } from '../../../api/types';
import { useApp } from '../../../context/AppContext';
import { useStageLock } from '../../../hooks/useStageLock';
import { LogeVillagerOverlay3D } from '../../../poc/scene/village/LogeVillagerOverlay3D.js';
import { getEspecesLancementList, getEspeceSpec } from '../../../poc/scene/village/especes.js';
import { getBobyPortraitUrl } from '../../../poc/scene/village/portraitRenderer.js';
import { sound } from '../../../poc/sound.js';
import { Bouton } from '../../../ui';
import { trackEvent } from '../../../utils/analytics';
import s from './BobyStoryOnboarding.module.css';

interface StoryBeat {
  title: string;
  body: React.ReactNode;
  expression: 'accueil' | 'calcul' | 'fier';
  cta: string;
  sceneSrc: string;
  sceneAlt: string;
  lift?: boolean;
}

const STORY_BEATS: StoryBeat[] = [
  {
    title: 'UN CINÉMA TOUT NEUF',
    expression: 'accueil',
    sceneSrc: '/scenes/tuto-boby-1-cinema.jpg',
    sceneAlt: 'Boby tenant la clé devant son cinéma fraîchement retapé',
    body: (
      <>
        Salut ! Moi c&apos;est <strong>Boby</strong>. Je viens de retaper ce cinéma de fond en comble :
        façade, guichet, 5 salles… tout brille pour la réouverture !
      </>
    ),
    cta: 'Continuer',
  },
  {
    title: 'CHERCHE CO-FONDATEUR',
    expression: 'calcul',
    sceneSrc: '/scenes/tuto-boby-2-salles.jpg',
    sceneAlt: 'Boby dans la salle de cinéma avec son bloc-notes et ses cassettes',
    body: (
      <>
        Mais je ne peux pas tout gérer seul : je cherche un <strong>co-fondateur</strong> pour
        piloter la stratégie de diffusion. Chaque semaine, tu choisis nos 5 films à l&apos;affiche,
        et le vrai box-office décide de notre succès !
      </>
    ),
    cta: 'Continuer',
  },
  {
    title: 'OBJECTIF : MAGNAT DU CINÉMA',
    expression: 'fier',
    sceneSrc: '/scenes/tuto-boby-3-magnat.jpg',
    sceneAlt: 'Boby sur le tapis rouge devant le cinéma illuminé avec des bobines d’or',
    lift: true,
    body: (
      <>
        À nous deux, on va remplir les salles et bâtir un vrai empire du cinéma. Avant d&apos;ouvrir
        notre premier pack de cassettes, passe en loge pour te présenter !
      </>
    ),
    cta: 'Entrer dans La Loge',
  },
];

const CONTRACT_SCENE_SRC = '/scenes/tuto-boby-4-contrat.jpg';

export interface BobyStoryOnboardingProps {
  mode: 'story' | 'character';
  previewOnly?: boolean;
  onAdvanceToCharacter: () => void;
  onCompleteCharacter: () => void;
  onSkip: () => void;
}

/**
 * Parcours narratif incarné avec Boby :
 *  - `story`     : 3 scènes illustrées dédiées avec Boby (cinéma retapé -> salle -> rêve de magnat)
 *  - `character` : choix unique de ton petit animal (10 espèces + couleur définitive) en 3D dans La Loge,
 *                  suivi de la scène illustrée de signature du contrat au guichet avec Boby.
 */
export function BobyStoryOnboarding({
  mode,
  previewOnly = false,
  onAdvanceToCharacter,
  onCompleteCharacter,
  onSkip,
}: BobyStoryOnboardingProps) {
  const { user, prefs, setUserDirect, showToast } = useApp();
  const especes = useMemo(() => getEspecesLancementList(), []);

  const [beatIdx, setBeatIdx] = useState(0);
  const [espece, setEspece] = useState<EspeceJoueurId>('renard');
  const [fourrure, setFourrure] = useState<number>(0);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [signed, setSigned] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logeRef = useRef<LogeVillagerOverlay3D | null>(null);
  const stageDims = useStageLock(wrapRef);

  const currentSpec = useMemo(() => getEspeceSpec(espece), [espece]);
  const currentFur = currentSpec.fourrures?.[fourrure] ?? currentSpec.fourrures?.[0];

  const draftAvatar = useMemo<VillageoisAvatarConfig>(
    () => ({
      espece,
      fourrure,
      tenue: 'ouvreur',
      chapeau: null,
      accessoire: null,
    }),
    [espece, fourrure],
  );

  const currentBeat = STORY_BEATS[beatIdx] || STORY_BEATS[0];
  const bobyPortrait = useMemo(
    () => getBobyPortraitUrl(mode === 'story' ? currentBeat.expression : signed ? 'fier' : 'accueil'),
    [mode, currentBeat.expression, signed],
  );

  // Précharge les 4 illustrations Boby + La Loge pour des transitions instantanées sans flash
  useEffect(() => {
    const urls = [
      ...STORY_BEATS.map((b) => b.sceneSrc),
      '/scenes/la-loge.jpg',
      CONTRACT_SCENE_SRC,
    ];
    urls.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  }, []);

  useEffect(() => {
    trackEvent('tuto_step_view', { step: mode === 'story' ? 0 : 1, name: `boby_${mode}` });
  }, [mode]);

  // Monte le calque 3D orientable de La Loge uniquement pendant le choix du personnage
  const showLoge3D = mode === 'character' && !signed && !webglFailed;

  useEffect(() => {
    if (!showLoge3D) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let overlay: LogeVillagerOverlay3D;
    try {
      overlay = new LogeVillagerOverlay3D(canvas, {
        avatar: draftAvatar as unknown as Record<string, unknown>,
        reducedMotion: prefs.reduced_motion,
      });
    } catch {
      setWebglFailed(true);
      return;
    }
    logeRef.current = overlay;
    return () => {
      overlay.dispose();
      logeRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLoge3D]);

  useEffect(() => {
    if (!stageDims) return;
    logeRef.current?.resize();
  }, [stageDims]);

  useEffect(() => {
    if (showLoge3D) {
      logeRef.current?.updateProps({
        avatar: draftAvatar as unknown as Record<string, unknown>,
        reducedMotion: prefs.reduced_motion,
      });
    }
  }, [showLoge3D, draftAvatar, prefs.reduced_motion]);

  const handleNextBeat = () => {
    sound.click(1.04);
    if (beatIdx < STORY_BEATS.length - 1) {
      setBeatIdx((i) => i + 1);
    } else {
      onAdvanceToCharacter();
    }
  };

  const handleConfirmIdentity = async () => {
    if (saving) return;
    setSaving(true);
    try {
      if (!previewOnly) {
        const res = await api.updateMyAvatar(draftAvatar);
        if (user) {
          setUserDirect({ ...user, avatar: res.avatar });
        }
      }
      sound.click(1.12);
      setConfirming(false);
      setSigned(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de sauvegarder ton personnage');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={s.viewport}>
      {/* Scène 2.5D plein écran synchronisée (illustrations dédiées Boby + La Loge 3D) */}
      <div ref={wrapRef} className={s.backdropLayer}>
        <div
          className={s.stageLock}
          style={
            stageDims
              ? { width: `${stageDims.width}px`, height: `${stageDims.height}px` }
              : { width: '100%', height: '100%' }
          }
        >
          {mode === 'story' &&
            STORY_BEATS.map((beat, idx) => (
              <img
                key={beat.sceneSrc}
                src={beat.sceneSrc}
                alt={beat.sceneAlt}
                className={`${s.backdropImg} ${
                  idx === beatIdx ? s.backdropVisible : s.backdropHidden
                }${beat.lift ? ` ${s.backdropLift}` : ''}`}
                draggable={false}
              />
            ))}

          {mode === 'character' && !signed && (
            <>
              <img
                src="/scenes/la-loge.jpg"
                alt="La Loge du cinéma"
                className={s.backdropImg}
                draggable={false}
              />
              {showLoge3D && (
                <canvas
                  ref={canvasRef}
                  className={s.canvas3d}
                  aria-label={`Aperçu 3D de ton personnage (${currentSpec.nom})`}
                />
              )}
            </>
          )}

          {mode === 'character' && signed && (
            <img
              src={CONTRACT_SCENE_SRC}
              alt="Boby au guichet avec ton contrat de co-fondateur et ton premier pack de cassettes"
              className={s.backdropImg}
              draggable={false}
            />
          )}
        </div>
      </div>

      {/* Barre haute */}
      <div className={s.topBar}>
        <span className={s.stepPill}>
          <Sparkles size={13} aria-hidden="true" />
          {mode === 'story'
            ? `PROLOGUE · ${beatIdx + 1}/${STORY_BEATS.length}`
            : signed
              ? 'CONTRAT SIGNÉ · AU GUICHET'
              : 'CO-FONDATEUR · TON PERSONNAGE'}
        </span>
        <button
          type="button"
          className={s.skipBtn}
          onClick={() => {
            sound.click(0.95);
            onSkip();
          }}
        >
          Passer
        </button>
      </div>

      {/* Mode 1 : Dialogue incarné illustré avec Boby */}
      {mode === 'story' && (
        <div className={s.bottomDock}>
          <div className={s.dialogueCard}>
            <div className={s.speakerRow}>
              <span className={s.speakerBadge}>
                {bobyPortrait && (
                  <img src={bobyPortrait} alt="Boby" className={s.speakerAvatar} />
                )}
                <span>BOBY · FONDATEUR</span>
              </span>
              <span className={s.beatDots} aria-hidden="true">
                {STORY_BEATS.map((_, idx) => (
                  <span
                    key={idx}
                    className={`${s.beatDot}${idx === beatIdx ? ` ${s.beatDotActive}` : ''}`}
                  />
                ))}
              </span>
            </div>

            <h2 className={s.dialogueTitle}>{currentBeat.title}</h2>
            <p className={s.dialogueText}>{currentBeat.body}</p>

            <Bouton variante="principal" plein onClick={handleNextBeat}>
              {currentBeat.cta}
              <ChevronRight size={16} aria-hidden="true" />
            </Bouton>
          </div>
        </div>
      )}

      {/* Mode 2 : Choix unique de ton personnage (10 espèces + couleur définitive) */}
      {mode === 'character' && !signed && (
        <>
          <div className={s.creatorWhisper}>
            {bobyPortrait && (
              <img src={bobyPortrait} alt="Boby" className={s.creatorWhisperImg} />
            )}
            <span>
              <strong>Boby :</strong> « Choisis qui tu es ! Ton espèce et ta couleur sont
              définitives — tu changeras ensuite de tenues et d&apos;accessoires à volonté dans La
              Loge. »
            </span>
          </div>

          <div className={s.bottomDock}>
            <div className={s.creatorPanel}>
              <div className={s.selectorHeader}>
                <span className={s.selectorLabel}>Espèce ({especes.length})</span>
                <span className={s.lockNotice}>
                  <Lock size={11} aria-hidden="true" />
                  Choix définitif
                </span>
              </div>

              <div className={s.speciesGrid} role="radiogroup" aria-label="Choisir ton espèce">
                {especes.map((esp) => {
                  const active = espece === esp.id;
                  return (
                    <button
                      key={esp.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${s.speciesChip}${active ? ` ${s.speciesChipActive}` : ''}`}
                      onClick={() => {
                        sound.click(1.02);
                        setConfirming(false);
                        setEspece(esp.id as EspeceJoueurId);
                        setFourrure(0);
                      }}
                    >
                      {esp.nom}
                    </button>
                  );
                })}
              </div>

              <div className={s.selectorHeader}>
                <span className={s.selectorLabel}>Couleur</span>
                <span className={s.lockNotice}>Glisse le personnage pour le tourner</span>
              </div>

              <div className={s.colorRow} role="radiogroup" aria-label="Choisir ta couleur">
                {currentSpec.fourrures.map((fur, idx) => {
                  const active = fourrure === idx;
                  return (
                    <button
                      key={fur.nom}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      className={`${s.colorChip}${active ? ` ${s.colorChipActive}` : ''}`}
                      onClick={() => {
                        sound.click(1.0);
                        setConfirming(false);
                        setFourrure(idx);
                      }}
                    >
                      <span
                        className={s.colorDot}
                        style={{ background: fur.principal }}
                        aria-hidden="true"
                      />
                      <span>{fur.nom}</span>
                    </button>
                  );
                })}
              </div>

              {!confirming ? (
                <Bouton
                  variante="principal"
                  plein
                  onClick={() => {
                    sound.click(1.05);
                    setConfirming(true);
                  }}
                >
                  Choisir {currentSpec.nom} · {currentFur?.nom ?? ''}
                </Bouton>
              ) : (
                <div className={s.confirmCard}>
                  <p className={s.confirmText}>
                    <strong>
                      {currentSpec.nom} ({currentFur?.nom})
                    </strong>{' '}
                    sera ton apparence définitive. Ensuite, tu pourras changer librement tes tenues,
                    chapeaux et accessoires. On signe ?
                  </p>
                  <div className={s.confirmActions}>
                    <Bouton
                      variante="secondaire"
                      compact
                      disabled={saving}
                      onClick={() => {
                        sound.click(0.95);
                        setConfirming(false);
                      }}
                    >
                      Modifier
                    </Bouton>
                    <Bouton
                      variante="principal"
                      plein
                      disabled={saving}
                      onClick={() => void handleConfirmIdentity()}
                    >
                      {saving ? 'Signature…' : 'Oui, on signe !'}
                    </Bouton>
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Célébration illustrée au guichet après signature -> départ vers le 1er pack */}
      {mode === 'character' && signed && (
        <div className={s.bottomDock}>
          <div className={s.dialogueCard}>
            <div className={s.speakerRow}>
              <span className={s.speakerBadge}>
                {bobyPortrait && (
                  <img src={bobyPortrait} alt="Boby" className={s.speakerAvatar} />
                )}
                <span>BOBY · FONDATEUR</span>
              </span>
            </div>
            <h2 className={s.dialogueTitle}>BIENVENUE, CO-FONDATEUR !</h2>
            <p className={s.dialogueText}>
              Contrat signé ! File au guichet : j&apos;ai gardé de côté notre tout premier{' '}
              <strong>pack de 5 cassettes</strong> pour lancer la programmation de nos 5 salles.
            </p>
            <Bouton
              variante="principal"
              plein
              onClick={() => {
                sound.click(1.08);
                onCompleteCharacter();
              }}
            >
              Ouvrir mon premier pack
              <ChevronRight size={16} aria-hidden="true" />
            </Bouton>
          </div>
        </div>
      )}
    </div>
  );
}
