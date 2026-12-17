// Lieu : Moi · La Loge 3D plein écran + garde-robe du personnage + feuille profil
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Lock, Settings, Share2, User, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import type {
  AccessoireJoueurId,
  AvatarConfig,
  ChapeauJoueurId,
  EspeceJoueurId,
  TenueJoueurId,
  VillageoisAvatarConfig,
} from '../api/types';
import { useApp } from '../context/AppContext';
import { getPublicWebOrigin } from '../native/runtime';
import { shareOrCopyUrl } from '../native/share';
import { useBobines } from '../hooks/useBobines';
import { useParrainage } from '../hooks/useParrainage';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { useStageLock } from '../hooks/useStageLock';
import { useVideotheque } from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { LogeVillagerOverlay3D } from '../poc/scene/village/LogeVillagerOverlay3D.js';
import { CHAPEAUX_CATALOG } from '../poc/scene/village/chapeaux.js';
import { getEspecesLancementList, getEspeceSpec, isEspeceLancement } from '../poc/scene/village/especes.js';
import { OBJETS_CATALOG } from '../poc/scene/village/objets.js';
import { getVillagerPortraitUrl } from '../poc/scene/village/portraitRenderer.js';
import { TENUES_JOUEUR } from '../poc/scene/village/tenues.js';
import { sound } from '../poc/sound.js';
import {
  Avatar,
  Bouton,
  Carte,
  CompteurBobines,
  Etiquette,
  Feuille,
  LigneCarte,
  Replique,
} from '../ui';
import d from './DioramaScreens.module.css';
import s from './V0Screens.module.css';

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
  const allowedTenues = new Set<string>(['aucune', 'ouvreur', 'projectionniste', 'confiseur']);
  const tenue = (allowedTenues.has(raw.tenue) ? raw.tenue : 'ouvreur') as TenueJoueurId;
  const chapeau =
    raw.chapeau === 'casquette' || raw.chapeau === 'beret' ? (raw.chapeau as ChapeauJoueurId) : null;
  const accessoire =
    raw.accessoire === 'popcorn' || raw.accessoire === 'ticket' || raw.accessoire === 'cassette'
      ? (raw.accessoire as AccessoireJoueurId)
      : null;

  return {
    espece: raw.espece as EspeceJoueurId,
    fourrure,
    tenue,
    chapeau,
    accessoire,
  };
}

type OngletLoge = 'tenue' | 'robe' | 'chapeau' | 'objet';

export function ProfilePage() {
  const { user, prefs, setUserDirect, refreshAll, showToast } = useApp();
  const { solde } = useBobines();
  const vid = useVideotheque();
  const prog = useProgrammation();
  const semaine = useSemaine();
  const parrainage = useParrainage(Boolean(user && !user.is_guest));

  const especes = useMemo(() => getEspecesLancementList(), []);
  const identityLocked = Boolean(user?.avatar?.espece);
  const [draft, setDraft] = useState<VillageoisAvatarConfig>(() =>
    sanitizeInitialAvatar(user?.avatar ?? null),
  );
  const [ongletLoge, setOngletLoge] = useState<OngletLoge>('tenue');

  useEffect(() => {
    if (identityLocked && ongletLoge === 'robe') {
      setOngletLoge('tenue');
    }
  }, [identityLocked, ongletLoge]);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);

  const [profilOuvert, setProfilOuvert] = useState(false);
  const [codeOuvert, setCodeOuvert] = useState(false);
  const [codeSaisi, setCodeSaisi] = useState('');
  const [codeErreur, setCodeErreur] = useState<string | null>(null);
  const [envoiCode, setEnvoiCode] = useState(false);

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
    });
  }, [draft, prefs.reduced_motion]);

  const currentSpec = useMemo(() => getEspeceSpec(draft.espece), [draft.espece]);
  const currentFur = currentSpec.fourrures?.[draft.fourrure] ?? currentSpec.fourrures?.[0];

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
  const plafondAtteint =
    parrainage.etat !== null &&
    parrainage.etat.monthly_rewarded_count >= parrainage.etat.monthly_limit;

  const partagerLien = async () => {
    if (!parrainage.etat) return;
    sound.click(1.0);
    const url = `${getPublicWebOrigin()}/?ref=${parrainage.etat.referral_code}`;
    const outcome = await shareOrCopyUrl({
      title: 'Rejoins-moi sur filmarena',
      text: `Rejoins filmarena avec mon code ${parrainage.etat.referral_code} !`,
      url,
    });
    if (outcome === 'copied') {
      showToast('Lien de parrainage copié');
    } else if (outcome === 'failed') {
      showToast(url);
    }
  };

  const validerCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeSaisi.trim() || envoiCode) return;
    setEnvoiCode(true);
    setCodeErreur(null);
    try {
      await parrainage.appliquerCode(codeSaisi);
      await refreshAll();
      setCodeOuvert(false);
      setCodeSaisi('');
      showToast('Code de parrainage appliqué');
    } catch (err) {
      setCodeErreur(err instanceof Error ? err.message : 'Code invalide');
    } finally {
      setEnvoiCode(false);
    }
  };

  const peutSaisirCode =
    Boolean(user) &&
    (user?.is_guest || (parrainage.etat !== null && !parrainage.etat.referred_by_user_id));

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
          <img
            src="/scenes/la-loge.jpg"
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

      {/* HUD supérieur flottant : profil + Bobines + réglages */}
      <div className={d.hudTop}>
        <button
          type="button"
          className={d.hudPill}
          onClick={() => {
            sound.click(1.02);
            setProfilOuvert(true);
          }}
        >
          <User size={14} aria-hidden="true" />
          <span>{handle}</span>
        </button>

        <div className={d.hudRight}>
          <CompteurBobines solde={solde} to="/shop" onClick={() => sound.click(1.05)} />
          <Link
            to="/settings"
            className={d.hudIconBtn}
            aria-label={FR.a11y.reglages}
            onClick={() => sound.click(0.95)}
          >
            <Settings size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* HUD inférieur flottant : garde-robe (espèce/couleur verrouillées après 1er choix) */}
      <div className={d.hudBottom}>
        <div className={d.logeControlsPanel}>
          {identityLocked ? (
            <div className={d.hudRow} style={{ justifyContent: 'center' }}>
              <span className={`${d.hudPill} ${d.hudPillCompact}`} aria-label="Identité définitive">
                <Lock size={12} aria-hidden="true" />
                <span>
                  {currentSpec.nom}
                  {currentFur?.nom ? ` · ${currentFur.nom}` : ''}
                </span>
              </span>
            </div>
          ) : (
            <>
              <div className={d.hudRow} style={{ justifyContent: 'center' }}>
                <span className={`${d.hudPill} ${d.hudPillCompact}`}>
                  Choix unique · espèce &amp; couleur définitives après validation
                </span>
              </div>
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
            </>
          )}

          {/* Mini-onglets catégorie (Tenues / Chapeau / Accessoire + Couleur si non verrouillé) */}
          <div className={d.hudRow} style={{ justifyContent: 'center' }}>
            {(
              (identityLocked
                ? [
                    ['tenue', 'Tenues'],
                    ['chapeau', 'Chapeau'],
                    ['objet', 'Accessoire'],
                  ]
                : [
                    ['robe', 'Couleur'],
                    ['tenue', 'Tenues'],
                    ['chapeau', 'Chapeau'],
                    ['objet', 'Accessoire'],
                  ]) as [OngletLoge, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`${d.hudPill} ${d.hudPillCompact}${
                  ongletLoge === key ? ` ${d.hudPillGold}` : ''
                }`}
                onClick={() => {
                  sound.click(0.98);
                  setOngletLoge(key);
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Barre basse bois sombre : options de l'onglet actif + bouton vert sapin Enregistrer */}
          <div className={d.logeBottomBar}>
            <div className={d.logeChipScroll}>
              {ongletLoge === 'tenue' &&
                TENUES_JOUEUR.map((t) => {
                  const actif = draft.tenue === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      className={`${d.logeChip}${actif ? ` ${d.logeChipActif}` : ''}`}
                      onClick={() => {
                        sound.click(1.02);
                        setDraft((prev) => ({ ...prev, tenue: t.id as TenueJoueurId }));
                      }}
                    >
                      {t.nom}
                    </button>
                  );
                })}

              {ongletLoge === 'robe' &&
                currentSpec.fourrures.map((fur, idx) => {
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

              {ongletLoge === 'chapeau' && (
                <>
                  <button
                    type="button"
                    className={`${d.logeChip}${!draft.chapeau ? ` ${d.logeChipActif}` : ''}`}
                    onClick={() => {
                      sound.click(0.98);
                      setDraft((prev) => ({ ...prev, chapeau: null }));
                    }}
                  >
                    Aucun
                  </button>
                  {CHAPEAUX_CATALOG.map((hat) => {
                    const actif = draft.chapeau === hat.id;
                    return (
                      <button
                        key={hat.id}
                        type="button"
                        className={`${d.logeChip}${actif ? ` ${d.logeChipActif}` : ''}`}
                        onClick={() => {
                          sound.click(1.02);
                          setDraft((prev) => ({ ...prev, chapeau: hat.id as ChapeauJoueurId }));
                        }}
                      >
                        {hat.nom}
                      </button>
                    );
                  })}
                </>
              )}

              {ongletLoge === 'objet' && (
                <>
                  <button
                    type="button"
                    className={`${d.logeChip}${!draft.accessoire ? ` ${d.logeChipActif}` : ''}`}
                    onClick={() => {
                      sound.click(0.98);
                      setDraft((prev) => ({ ...prev, accessoire: null }));
                    }}
                  >
                    Mains libres
                  </button>
                  {OBJETS_CATALOG.map((obj) => {
                    const actif = draft.accessoire === obj.id;
                    return (
                      <button
                        key={obj.id}
                        type="button"
                        className={`${d.logeChip}${actif ? ` ${d.logeChipActif}` : ''}`}
                        onClick={() => {
                          sound.click(1.02);
                          setDraft((prev) => ({
                            ...prev,
                            accessoire: obj.id as AccessoireJoueurId,
                          }));
                        }}
                      >
                        {obj.nom}
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            <button
              type="button"
              className={d.logeSaveBtn}
              disabled={savingAvatar || !isDirty}
              onClick={() => void sauvegarderAvatar()}
            >
              {savingAvatar ? '…' : isDirty ? 'Enregistrer' : 'Prêt'}
            </button>
          </div>
        </div>
      </div>

      {/* Feuille Mon Profil, Parrainage, Vitrine & Compte (100 % des fonctionnalités préservées) */}
      <Feuille
        ouverte={profilOuvert}
        titre="MON PROFIL & COMPTE"
        onFermer={() => setProfilOuvert(false)}
      >
        <div className={s.profilEntete}>
          <Avatar
            playerId={user?.id}
            pseudo={user?.username || 'Invité'}
            avatar={user?.avatar ?? null}
            taille="lg"
          />
          <div className={s.profilInfos}>
            <h2 className={s.profilPseudo}>{handle}</h2>
            <div className={s.pucesLigne}>
              <Etiquette ton={user?.is_guest ? 'or' : 'succes'}>
                {user?.is_guest ? 'Compte invité' : 'Compte lié'}
              </Etiquette>
              <Etiquette ton="neutre">
                {solde.toLocaleString('fr-FR')} {FR.bobines}
              </Etiquette>
            </div>
          </div>
        </div>

        <div className={s.grille2}>
          <div className={s.kpi}>
            <span className={s.kpiLabel}>{FR.videotheque}</span>
            <span className={s.kpiValeur}>{vid.cassettes.length}</span>
          </div>
          <div className={s.kpi}>
            <span className={s.kpiLabel}>{CATEGORIES.prochaineProgrammation}</span>
            <span className={s.kpiValeur}>{prog.nbSallesRemplies}/5</span>
          </div>
        </div>

        {user?.is_guest && (
          <Carte categorie="SAUVEGARDE">
            <LigneCarte
              libelle="Lier ton compte"
              sousTexte="Indispensable pour sauvegarder ta vidéothèque, échanger et rejoindre un Ciné-Club."
            />
            <Bouton variante="principal" plein to="/account" onClick={() => sound.click(1.0)}>
              Lier mon compte
            </Bouton>
          </Carte>
        )}

        <Carte categorie="PARRAINAGE">
          {parrainage.etat ? (
            <>
              <LigneCarte
                libelle={`Code : ${parrainage.etat.referral_code}`}
                sousTexte={
                  plafondAtteint
                    ? 'Plafond mensuel atteint : tes prochains filleuls compteront le mois prochain.'
                    : `Récompense (+${parrainage.etat.referrer_boosters} packs / +${parrainage.etat.referee_boosters} pack ami) créditée dès que ton ami termine le tutoriel et lie son compte.`
                }
                valeur={
                  <Etiquette ton={plafondAtteint ? 'or' : 'accent'}>
                    {parrainage.etat.monthly_rewarded_count}/{parrainage.etat.monthly_limit} ce mois
                  </Etiquette>
                }
              />
              <Bouton variante="principal" plein onClick={() => void partagerLien()}>
                <Share2 size={15} aria-hidden="true" />
                Partager mon lien d’invitation
              </Bouton>
            </>
          ) : (
            <LigneCarte
              libelle="Invite tes amis sur filmarena"
              sousTexte="Lie ton compte pour obtenir ton lien personnel."
            />
          )}

          {peutSaisirCode && (
            <Bouton
              variante="secondaire"
              plein
              onClick={() => {
                sound.click(1.0);
                setCodeErreur(null);
                setCodeOuvert(true);
              }}
            >
              <UserPlus size={15} aria-hidden="true" />
              Saisir un code d’invitation
            </Bouton>
          )}
        </Carte>

        <Carte categorie="RACCOURCIS">
          <Link
            to="/shop"
            className={s.ligneAction}
            onClick={() => {
              sound.click(1.0);
              setProfilOuvert(false);
            }}
          >
            <span>Boutique (packs en Bobines)</span>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
          <Link
            to="/settings"
            className={s.ligneAction}
            onClick={() => {
              sound.click(1.0);
              setProfilOuvert(false);
            }}
          >
            <span>Réglages (son, mode rapide, thème)</span>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        </Carte>

        <Replique
          qui="boby"
          expression="fier"
          texte="Bienvenue dans ta loge ! Choisis ton espèce et ta tenue de staff — tes amis te reconnaîtront dans le Ciné-Club."
        />
      </Feuille>

      <Feuille
        ouverte={codeOuvert}
        titre="CODE D'INVITATION"
        onFermer={() => setCodeOuvert(false)}
      >
        <form
          onSubmit={(e) => void validerCode(e)}
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <input
            type="text"
            className={s.rechercheChamp}
            value={codeSaisi}
            onChange={(e) => {
              setCodeSaisi(e.target.value.replace(/\s/g, '').toUpperCase());
              setCodeErreur(null);
            }}
            placeholder="Ex. FILM2026"
            aria-label="Code de parrainage"
            maxLength={16}
            autoCapitalize="characters"
            autoFocus
          />
          {codeErreur && <div className={s.alerteCarte}>{codeErreur}</div>}
          <Bouton
            variante="principal"
            plein
            type="submit"
            disabled={envoiCode || codeSaisi.trim().length < 4}
          >
            {envoiCode ? 'Validation…' : 'Appliquer le code'}
          </Bouton>
        </form>
      </Feuille>
    </div>
  );
}
