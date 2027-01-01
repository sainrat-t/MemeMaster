// Lieu : Moi · La Loge 3D plein écran + garde-robe du personnage + feuille profil
import { accessoireValide, chapeauValide, tenueValide } from '../poc/scene/village/vestiaire.js';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DecorMonde } from '../monde/DecorMonde';
import { Shirt } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type {
  AccessoireJoueurId,
  AvatarConfig,
  ChapeauJoueurId,
  EspeceJoueurId,
  TenueJoueurId,
  VillageoisAvatarConfig,
} from '../api/types';
import { BoutonFloydbook } from '../components/floydbook/Acces';
import { GardeRobeSheet } from '../components/GardeRobeSheet';
import { useApp } from '../context/AppContext';
import { useSemaine } from '../hooks/useSemaine';
import { useStageLock } from '../hooks/useStageLock';
import { LogeVillagerOverlay3D } from '../poc/scene/village/LogeVillagerOverlay3D.js';
import { getEspecesLancementList, getEspeceSpec, isEspeceLancement } from '../poc/scene/village/especes.js';
import { getVillagerPortraitUrl } from '../poc/scene/village/portraitRenderer.js';
import { sound } from '../poc/sound.js';
import { EnTeteAppli } from '../ui';
import d from './DioramaScreens.module.css';

const DEFAULT_AVATAR: VillageoisAvatarConfig = {
  espece: 'lapin',
  fourrure: 0,
  tenue: 'ouvreur',
  chapeau: null,
  accessoire: null,
};

function sanitizeInitialAvatar(raw: AvatarConfig | null): VillageoisAvatarConfig {
  if (!raw || !isEspeceLancement(raw.espece)) {
    return { ...DEFAULT_AVATAR };
  }
  const spec = getEspeceSpec(raw.espece);
  const maxFur = Math.max(0, (spec.fourrures?.length || 1) - 1);
  const fourrure = Math.max(0, Math.min(maxFur, Number.isFinite(raw.fourrure) ? raw.fourrure : 0));
  const tenue = tenueValide(raw.tenue);
  const chapeau = chapeauValide(raw.chapeau);
  const accessoire = accessoireValide(raw.accessoire);

  return {
    espece: raw.espece as EspeceJoueurId,
    fourrure,
    tenue,
    chapeau,
    accessoire,
  };
}

export function ProfilePage() {
  const { user, prefs, setUserDirect, showToast } = useApp();
  const semaine = useSemaine();

  const especes = useMemo(() => getEspecesLancementList(), []);
  const identityLocked = Boolean(user?.avatar?.espece);
  const [draft, setDraft] = useState<VillageoisAvatarConfig>(() =>
    sanitizeInitialAvatar(user?.avatar ?? null),
  );
  // Depuis l'armoire de la maison, la garde-robe est déjà ouverte ; la refermer ramène dans la pièce (ou à FloydBook)
  const navigate = useNavigate();
  const venu = useLocation().state as { gardeRobe?: boolean; retour?: string } | null;
  const depuisArmoire = Boolean(venu?.gardeRobe) && identityLocked;
  const [gardeRobeOuverte, setGardeRobeOuverte] = useState(depuisArmoire);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<LogeVillagerOverlay3D | null>(null);
  const stageDims = useStageLock(wrapRef);

  useEffect(() => {
    if (user?.avatar) {
      setDraft(sanitizeInitialAvatar(user.avatar));
    }
  }, [user?.avatar]);

  // Monte le calque 3D transparent de La Loge sur le décor pré-rendu 9:16
  useEffect(() => {
    if (webglFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let scene: LogeVillagerOverlay3D;
    try {
      scene = new LogeVillagerOverlay3D(canvas, {
        avatar: draft as unknown as Record<string, unknown>,
        reducedMotion: prefs.reduced_motion,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    sceneRef.current = scene;
    return () => {
      scene.dispose();
      sceneRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webglFailed]);

  useEffect(() => {
    if (stageDims) {
      sceneRef.current?.resize();
    }
  }, [stageDims]);

  useEffect(() => {
    sceneRef.current?.updateProps({
      avatar: draft as unknown as Record<string, unknown>,
      reducedMotion: prefs.reduced_motion,
      shiftLeft: gardeRobeOuverte,
    });
  }, [draft, prefs.reduced_motion, gardeRobeOuverte]);

  const currentSpec = useMemo(() => getEspeceSpec(draft.espece), [draft.espece]);

  const isDirty = useMemo(() => {
    if (!user?.avatar) return true;
    const cleanInit = sanitizeInitialAvatar(user.avatar);
    return (
      cleanInit.espece !== draft.espece ||
      cleanInit.fourrure !== draft.fourrure ||
      cleanInit.tenue !== draft.tenue ||
      (cleanInit.chapeau ?? null) !== (draft.chapeau ?? null) ||
      (cleanInit.accessoire ?? null) !== (draft.accessoire ?? null)
    );
  }, [user?.avatar, draft]);

  const fallbackPortrait = useMemo(() => {
    if (!webglFailed) return null;
    return getVillagerPortraitUrl(draft);
  }, [webglFailed, draft]);

  const sauvegarderAvatar = async () => {
    if (savingAvatar) return;
    setSavingAvatar(true);
    try {
      const res = await api.updateMyAvatar(draft);
      if (user) {
        setUserDirect({ ...user, avatar: res.avatar });
      }
      sound.click(1.08);
      showToast(identityLocked ? 'Ta tenue a été enregistrée !' : 'Ton personnage a été enregistré !');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible d’enregistrer ton personnage');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handle = user?.username ? `@${user.username}` : 'Invité';
  return (
    <div className={d.dioramaViewport} data-moment={semaine.moment}>
      {/* Scène 2.5D plein écran : La Loge (décor pré-rendu 9:16 + villageois 3D orientable) */}
      <div ref={wrapRef} className={d.dioramaCanvasLayer}>
        <div
          className={d.stageLock}
          style={
            stageDims
              ? { width: `${stageDims.width}px`, height: `${stageDims.height}px` }
              : { width: '100%', height: '100%' }
          }
        >
          <DecorMonde
            vue="loge"
            moment={semaine.moment}
            secours="/scenes/la-loge.jpg"
            alt="La Loge du cinéma"
            className={d.stageBackdropImg}
            draggable={false}
          />
          {webglFailed ? (
            fallbackPortrait ? (
              <img
                src={fallbackPortrait}
                alt={currentSpec.nom}
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '56%',
                  transform: 'translate(-50%, -50%)',
                  width: 140,
                  height: 140,
                  borderRadius: '50%',
                  zIndex: 2,
                }}
              />
            ) : null
          ) : (
            <canvas
              ref={canvasRef}
              className={d.stageOverlayCanvas}
              style={{ touchAction: 'none' }}
              aria-label={`La Loge 3D de ton personnage (${currentSpec.nom}) — glisser pour tourner`}
            />
          )}
        </div>
      </div>

      {/* En-tête Île C : pas de bandeau */}
      <EnTeteAppli
        appId="loge"
        titre="Ma loge"
        sousTitre={handle}
        droite={
          <BoutonFloydbook>Mon profil</BoutonFloydbook>
        }
      />

      {/* HUD inférieur flottant : accès Garde-robe (et choix initial espèce/couleur uniquement tant que non verrouillé) */}
      {!gardeRobeOuverte && (
        <div className={`${d.hudBottom} ${identityLocked ? 'ilec-hud-beside-phone' : 'ilec-hud-above-phone'}`}>
          {identityLocked ? (
            <div className={`${d.hudBottomActions} ilec-diorama-bottom-actions`}>
              <button
                type="button"
                className="ilec-btn ilec-btn--block"
                onClick={() => {
                  sound.click(1.04);
                  setGardeRobeOuverte(true);
                }}
              >
                <Shirt size={20} className="ilec-loge-btn-icon" aria-hidden="true" />
                <span>Garde-robe</span>
              </button>
            </div>
          ) : (
            <div className={d.logeControlsPanel}>
              <div className={d.logeSpeciesStrip} role="radiogroup" aria-label="Choisir une espèce">
                {especes.map((esp) => {
                  const actif = draft.espece === esp.id;
                  return (
                    <button
                      key={esp.id}
                      type="button"
                      role="radio"
                      aria-checked={actif}
                      className={`${d.logeSpeciesBtn}${actif ? ` ${d.logeSpeciesBtnActif}` : ''}`}
                      onClick={() => {
                        sound.click(1.02);
                        setDraft((prev) => ({
                          ...prev,
                          espece: esp.id as EspeceJoueurId,
                          fourrure: 0,
                        }));
                      }}
                    >
                      {esp.nom}
                    </button>
                  );
                })}
              </div>

              <div className={d.logeBottomBar}>
                <div className={d.logeChipScroll}>
                  {currentSpec.fourrures.map((fur, idx) => {
                    const actif = draft.fourrure === idx;
                    return (
                      <button
                        key={fur.nom}
                        type="button"
                        className={`${d.logeChip}${actif ? ` ${d.logeChipActif}` : ''}`}
                        onClick={() => {
                          sound.click(1.0);
                          setDraft((prev) => ({ ...prev, fourrure: idx }));
                        }}
                      >
                        <span className={d.logeFurDot} style={{ background: fur.principal }} aria-hidden="true" />
                        {fur.nom}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  className={d.logeSaveBtn}
                  onClick={() => {
                    sound.click(1.02);
                    setGardeRobeOuverte(true);
                  }}
                >
                  Tenue
                </button>

                <button
                  type="button"
                  className={d.logeSaveBtn}
                  disabled={savingAvatar || !isDirty}
                  onClick={() => void sauvegarderAvatar()}
                >
                  {savingAvatar ? '…' : 'Valider'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Composant Garde-robe : inventaire Tenue + Chapeau + Accessoire avec aperçu 3D en direct */}
      <GardeRobeSheet
        open={gardeRobeOuverte}
        draft={draft}
        isDirty={isDirty}
        saving={savingAvatar}
        onChange={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
        onSave={() => void sauvegarderAvatar()}
        onClose={() => (depuisArmoire ? navigate(venu?.retour ?? '/') : setGardeRobeOuverte(false))}
      />
    </div>
  );
}
