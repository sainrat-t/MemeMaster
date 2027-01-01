import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DecorMonde } from '../../../monde/DecorMonde';
import { obtenirVue } from '../../../monde/vues';
import { Lock } from 'lucide-react';
import { api } from '../../../api/api';
import type { EspeceJoueurId, VillageoisAvatarConfig } from '../../../api/types';
import { useApp } from '../../../context/AppContext';
import { useStageLock } from '../../../hooks/useStageLock';
import { LogeVillagerOverlay3D } from '../../../poc/scene/village/LogeVillagerOverlay3D.js';
import { getEspecesLancementList, getEspeceSpec } from '../../../poc/scene/village/especes.js';
import { sound } from '../../../poc/sound.js';
import { Bouton, BulleBoby } from '../../../ui';
import { trackEvent } from '../../../utils/analytics';
import s from './ChoixPersonnage.module.css';

export interface ChoixPersonnageProps {
  previewOnly?: boolean;
  onChoisi: () => void;
}

/** Le joueur choisit son personnage : 10 espèces et une couleur, définitives, essayées en 3D dans la loge. */
export function ChoixPersonnage({ previewOnly = false, onChoisi }: ChoixPersonnageProps) {
  const { user, prefs, setUserDirect, showToast } = useApp();
  const especes = useMemo(() => getEspecesLancementList(), []);

  const [espece, setEspece] = useState<EspeceJoueurId>('renard');
  const [fourrure, setFourrure] = useState<number>(0);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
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

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 1, name: 'boby_character' });
  }, []);

  const showLoge3D = !webglFailed;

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
      onChoisi();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de sauvegarder ton personnage');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={s.viewport}>
      <div ref={wrapRef} className={s.backdropLayer}>
        <div
          className={s.stageLock}
          style={
            stageDims
              ? { width: `${stageDims.width}px`, height: `${stageDims.height}px` }
              : { width: '100%', height: '100%' }
          }
        >
          <DecorMonde
            vue="loge"
            secours="/scenes/la-loge.jpg"
            alt="La loge du cinéma"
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
        </div>
      </div>

      <div className={s.topBar}>
        <h1 className={s.stepPill}>Ton personnage</h1>
      </div>

      <div className={s.creatorWhisper}>
        <BulleBoby expression="accueil"
          texte="Choisis qui tu es ! Ton espèce et ta couleur sont définitives. Ta tenue, ton chapeau et ton accessoire se changent à volonté dans Ma loge."
        />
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
                chapeaux et accessoires. C&apos;est bien toi ?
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
                  {saving ? 'Un instant…' : 'Oui, c’est moi !'}
                </Bouton>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
