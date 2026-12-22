// Lieu village : Cinéma · Le Hall 3D (diorama plein écran + feuilles Ciné-Club / Box-Office)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DecorMonde } from '../monde/DecorMonde';
import { Award, CalendarRange, ChevronRight, Copy, Hammer, MessageSquare, Plus, Send, Swords, Trophy, UserPlus, Users } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import type { MonthlyEventSummary } from '../api/types';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useCineClub } from '../hooks/useCineClub';
import { getPublicWebOrigin, isNativeCapacitor } from '../native/runtime';
import { shareOrCopyUrl } from '../native/share';
import { useSemaine } from '../hooks/useSemaine';
import { useStageLock } from '../hooks/useStageLock';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import {
  HallVillagersOverlay3D,
  type HallOverlayLabel,
  type HallOverlayMember,
} from '../poc/scene/village/HallVillagersOverlay3D.js';
import { sound } from '../poc/sound.js';
import {
  Avatar,
  Bouton,
  Carte,
  EnTeteAppli,
  Etiquette,
  Feuille,
  LigneCarte,
  PlaceSalle,
  Replique,
  Segment,
  Toast,
} from '../ui';
import d from './DioramaScreens.module.css';
import s from './V0Screens.module.css';

type OngletTableau = 'cine-club' | 'box-office' | 'hall-of-fame';

interface HallVisitorPreset {
  handle: string;
  avatar: {
    espece: string;
    fourrure: number;
    tenue: string;
    chapeau: string | null;
    accessoire: string | null;
  };
}

const HALL_VISITOR_PRESETS: readonly HallVisitorPreset[] = [
  {
    handle: '@nina_pellicule',
    avatar: { espece: 'chat', fourrure: 1, tenue: 'ouvreur', chapeau: 'beret', accessoire: 'ticket' },
  },
  {
    handle: '@lucas_scope',
    avatar: { espece: 'renard', fourrure: 0, tenue: 'projectionniste', chapeau: 'casquette', accessoire: 'cassette' },
  },
  {
    handle: '@milo_35mm',
    avatar: { espece: 'ours', fourrure: 0, tenue: 'confiseur', chapeau: null, accessoire: 'popcorn' },
  },
  {
    handle: '@chloe_popcorn',
    avatar: { espece: 'heron', fourrure: 0, tenue: 'ouvreur', chapeau: 'beret', accessoire: 'popcorn' },
  },
  {
    handle: '@enzo_velours',
    avatar: { espece: 'chien', fourrure: 1, tenue: 'projectionniste', chapeau: null, accessoire: 'ticket' },
  },
  {
    handle: '@jade_marquise',
    avatar: { espece: 'mouton', fourrure: 0, tenue: 'confiseur', chapeau: 'casquette', accessoire: 'cassette' },
  },
];

const HALL_EMOJIS = ['🎬', '🍿', '🔥', '👀', '🏆', '😈', '👏', '💀'] as const;

export function CineClubPage() {
  const { inviteCode: routeInviteCode } = useParams<{ inviteCode?: string }>();
  const navigate = useNavigate();
  const { user, prefs } = useApp();
  const { solde } = useBobines();
  const club = useCineClub(routeInviteCode);
  const semaine = useSemaine();

  const [tableauOuvert, setTableauOuvert] = useState(false);
  const [wipOuvert, setWipOuvert] = useState(false);
  const [onglet, setOnglet] = useState<OngletTableau>('cine-club');
  const [creerOuvert, setCreerOuvert] = useState(false);
  const [rejoindreOuvert, setRejoindreOuvert] = useState(Boolean(routeInviteCode));
  const [nomClub, setNomClub] = useState('');
  const [codeInvite, setCodeInvite] = useState((routeInviteCode || '').toUpperCase());
  const [membreSelectionne, setMembreSelectionne] = useState<{
    player_id: string;
    handle: string;
  } | null>(null);
  const [noteEmoji, setNoteEmoji] = useState<string>('🎬');
  const [noteMessage, setNoteMessage] = useState('');
  const [noteTargetId, setNoteTargetId] = useState<string>('');
  const [noteEnvoi, setNoteEnvoi] = useState(false);
  const [activeEvent, setActiveEvent] = useState<MonthlyEventSummary | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [labels3D, setLabels3D] = useState<HallOverlayLabel[]>([]);
  const [randomVisitorIdx] = useState(() => Math.floor(Math.random() * HALL_VISITOR_PRESETS.length));
  const [webglFailed, setWebglFailed] = useState(false);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneRef = useRef<HallVillagersOverlay3D | null>(null);
  const stageDims = useStageLock(wrapRef);

  useEffect(() => {
    api
      .listMonthlyEvents()
      .then((list) => setActiveEvent(list.find((ev) => ev.is_active) ?? list[0] ?? null))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!noteTargetId && club.classement.length > 0) {
      const firstOther = club.classement.find((r) => !r.is_me) ?? club.classement[0];
      if (firstOther) setNoteTargetId(firstOther.player_id);
    }
  }, [club.classement, noteTargetId]);

  useEffect(() => {
    if (routeInviteCode) {
      setCodeInvite(routeInviteCode.toUpperCase());
      setRejoindreOuvert(true);
    }
  }, [routeInviteCode]);

  const afficherToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 2600);
  };

  const copierLienInvitation = async () => {
    if (!club.data?.invite_code) return;
    const url = `${getPublicWebOrigin()}/cinema/rejoindre/${club.data.invite_code}`;
    sound.click(1.06);
    if (isNativeCapacitor()) {
      const outcome = await shareOrCopyUrl({
        title: `Rejoins mon Ciné-Club sur filmarena`,
        url,
      });
      if (outcome === 'copied') afficherToast(FR.cineClub.lienCopie);
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      afficherToast(FR.cineClub.lienCopie);
    } catch {
      afficherToast(`Code : ${club.data.invite_code}`);
    }
  };

  const handleCreer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nomClub.trim().length < 2) return;
    try {
      await club.creerClub(nomClub);
      sound.click(1.08);
      setNomClub('');
      setCreerOuvert(false);
      afficherToast('Ciné-Club créé ! Partage le lien à tes amis.');
    } catch {
      // erreur affichée via club.erreur
    }
  };

  const handleRejoindre = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInvite.trim().toUpperCase();
    if (clean.length < 4) return;
    try {
      await club.rejoindreClub(clean);
      sound.click(1.08);
      setRejoindreOuvert(false);
      setCodeInvite('');
      if (routeInviteCode) {
        navigate('/cinema', { replace: true });
      }
      afficherToast('Bienvenue dans le Ciné-Club !');
    } catch {
      // erreur affichée via club.erreur
    }
  };

  const ouvrirMembre = useCallback(
    (playerId: string, handle: string) => {
      sound.click(1.0);
      setMembreSelectionne({ player_id: playerId, handle });
      void club.consulterProgrammationMembre(playerId);
    },
    [club],
  );

  const fermerMembre = () => {
    setMembreSelectionne(null);
    club.fermerProgrammationMembre();
  };

  // Construit les villageois 3D affichés dans Le Hall (le joueur + amis du Ciné-Club ou un visiteur aléatoire)
  const hallMembers = useMemo<HallOverlayMember[]>(() => {
    if (club.hasClub && club.classement.length >= 3) {
      return club.classement.slice(0, 3).map((row) => ({
        playerId: row.player_id,
        label: row.is_me ? 'Toi' : row.handle,
        avatar: (row.avatar ?? null) as Record<string, unknown> | null,
      }));
    }

    const myHandleNorm = (user?.username || '').replace(/^@/, '').toLowerCase();
    const otherPlayers = (club.hallOfFame || []).filter(
      (row) => row.handle && row.handle.replace(/^@/, '').toLowerCase() !== myHandleNorm,
    );
    const preset = HALL_VISITOR_PRESETS[randomVisitorIdx % HALL_VISITOR_PRESETS.length];
    const visitorFromBoard =
      otherPlayers.length > 0 ? otherPlayers[randomVisitorIdx % otherPlayers.length] : null;
    const visitorHandle = visitorFromBoard
      ? visitorFromBoard.handle.startsWith('@')
        ? visitorFromBoard.handle
        : `@${visitorFromBoard.handle}`
      : preset.handle;
    const visitorMember: HallOverlayMember = {
      playerId: `visitor:${visitorHandle}`,
      label: visitorHandle,
      avatar: preset.avatar as Record<string, unknown>,
    };

    if (club.hasClub && club.classement.length > 0) {
      const clubRows: HallOverlayMember[] = club.classement.slice(0, 2).map((row) => ({
        playerId: row.player_id,
        label: row.is_me ? 'Toi' : row.handle,
        avatar: (row.avatar ?? null) as Record<string, unknown> | null,
      }));
      return [...clubRows, visitorMember];
    }

    return [
      {
        playerId: null,
        label: 'Boby',
        isBoby: true,
        avatar: null,
      },
      ...(user
        ? [
            {
              playerId: user.id,
              label: 'Toi',
              avatar: (user.avatar ?? null) as Record<string, unknown> | null,
            },
          ]
        : []),
      visitorMember,
    ];
  }, [club.hasClub, club.classement, club.hallOfFame, randomVisitorIdx, user]);

  const clubTitle = club.hasClub && club.data?.club_name ? club.data.club_name : 'CINÉ-CLUB';

  const handleTapBoard = useCallback(() => {
    sound.click(1.04);
    setOnglet('cine-club');
    setTableauOuvert(true);
  }, []);

  const handleSelectMember3D = useCallback(
    (playerId: string | null, label: string) => {
      if (playerId && playerId.startsWith('visitor:')) {
        sound.click(1.04);
        afficherToast(`${label} passe visiter ton cinéma !`);
        return;
      }
      if (club.hasClub && playerId) {
        ouvrirMembre(playerId, label);
      } else if (playerId) {
        setTableauOuvert(true);
      }
    },
    [club.hasClub, ouvrirMembre],
  );

  // Monte le calque 3D transparent du Hall sur le décor pré-rendu 9:16
  useEffect(() => {
    if (webglFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let scene: HallVillagersOverlay3D;
    try {
      scene = new HallVillagersOverlay3D(canvas, {
        members: hallMembers,
        reducedMotion: prefs.reduced_motion,
        onSelectMember: handleSelectMember3D,
        onLabelsUpdate: setLabels3D,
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
      members: hallMembers,
      reducedMotion: prefs.reduced_motion,
      onSelectMember: handleSelectMember3D,
      onLabelsUpdate: setLabels3D,
    });
  }, [hallMembers, prefs.reduced_motion, handleSelectMember3D]);

  const minMembres = club.data?.min_members ?? 2;
  const maxMembres = club.data?.max_members ?? 20;
  const bestN = club.data?.best_weeks_count ?? 6;
  const totalWeeks = club.data?.season_total_weeks ?? 8;

  const handleEnvoyerMot = async (targetUid: string, e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const clean = noteMessage.trim();
    if (!clean || noteEnvoi || !targetUid) return;
    setNoteEnvoi(true);
    try {
      await club.posterMotDansHall(targetUid, noteEmoji, clean);
      sound.click(1.08);
      setNoteMessage('');
      afficherToast('Mot déposé dans le Hall !');
    } catch (err) {
      afficherToast(err instanceof Error ? err.message : "Impossible d'envoyer ce mot.");
    } finally {
      setNoteEnvoi(false);
    }
  };

  const rowsClassement = useMemo(() => {
    if (club.data?.display_mode === 'duels' && club.duelClassement.length > 0) {
      return club.duelClassement;
    }
    return club.classement;
  }, [club.data?.display_mode, club.duelClassement, club.classement]);

  const statutSaisonBadge =
    club.data?.season_status === 'completed' ? (
      <Etiquette ton="or">{FR.cineClub.saisonTerminee}</Etiquette>
    ) : club.data?.season_status === 'recruiting' ? (
      <Etiquette ton="accent">{FR.cineClub.inscriptionsOuvertes}</Etiquette>
    ) : (
      <Etiquette ton="succes">{FR.cineClub.saisonEnCours}</Etiquette>
    );

  return (
    <div className={d.dioramaViewport} data-moment={semaine.moment}>
      {/* Scène 2.5D plein écran : Le Hall du Cinéma (décor 9:16 + tableau + amis villageois 3D) */}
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
            vue="club"
            secours="/scenes/le-hall.jpg"
            alt={`Le Hall du ${clubTitle}`}
            className={d.stageBackdropImg}
            draggable={false}
          />

          {/* Tableau Ciné-Club cliquable calé dans le cadre bois du mur */}
          <button
            type="button"
            className={d.hallNoticeBoard}
            onClick={handleTapBoard}
            aria-label={`Ouvrir le classement ${clubTitle}`}
          >
            <span className={d.hallBoardTitle}>{clubTitle}</span>
            {club.hasClub && club.classement.length > 0 ? (
              club.classement.slice(0, 3).map((row) => (
                <span key={row.player_id} className={d.hallBoardRow}>
                  <span className={d.hallBoardName}>
                    {row.rank}. {row.is_me ? 'Toi' : row.handle}
                  </span>
                  <span className={d.hallBoardScore}>
                    {row.best_n_score.toLocaleString('fr-FR')}
                  </span>
                </span>
              ))
            ) : (
              <span className={d.hallBoardRow} style={{ justifyContent: 'center', margin: 'auto 0' }}>
                Duels entre amis · 2–20
              </span>
            )}
          </button>

          {!webglFailed && (
            <canvas
              ref={canvasRef}
              className={d.stageOverlayCanvas}
              style={{ touchAction: 'manipulation' }}
              aria-label={`Les villageois 3D dans Le Hall du ${clubTitle}`}
            />
          )}

          {/* Étiquettes de pseudo flottantes au-dessus des villageois 3D (bornées dans le viewport visible) */}
          {!webglFailed &&
            labels3D.map((lbl, idx) => {
              const wrapW = wrapRef.current?.clientWidth || 390;
              const stageW = stageDims?.width || wrapW;
              const cropX = Math.max(0, (stageW - wrapW) / 2);
              const pad = 8;
              const edgeThreshold = 68;
              let leftPos = lbl.x;
              let transform = 'translate(-50%, -100%)';
              if (lbl.x < cropX + edgeThreshold) {
                leftPos = Math.max(cropX + pad, lbl.x - 24);
                transform = 'translate(0, -100%)';
              } else if (lbl.x > stageW - cropX - edgeThreshold) {
                leftPos = Math.min(stageW - cropX - pad, lbl.x + 24);
                transform = 'translate(-100%, -100%)';
              }
              return (
                <button
                  key={`${lbl.label}-${idx}`}
                  type="button"
                  className={d.hallNameTag}
                  style={{ left: leftPos, top: lbl.y, transform, zIndex: 5 }}
                  onClick={() => {
                    if (lbl.playerId?.startsWith('visitor:')) {
                      sound.click(1.04);
                      afficherToast(`${lbl.label} passe visiter ton cinéma !`);
                    } else if (lbl.playerId && club.hasClub) {
                      ouvrirMembre(lbl.playerId, lbl.label);
                    } else if (lbl.label === 'Boby') {
                      sound.click(1.02);
                      afficherToast('Boby veille sur l’accueil du cinéma !');
                    } else {
                      sound.click(1.0);
                      setTableauOuvert(true);
                    }
                  }}
                >
                  {lbl.label}
                </button>
              );
            })}
        </div>
      </div>

      {/* En-tête Île C : pas de bandeau */}
      <EnTeteAppli
        appId="cineclub"
        titre="Ciné-Club"
        sousTitre={
          club.hasClub && club.data
            ? `${clubTitle} · ${club.data.members_count}/${maxMembres}`
            : clubTitle
        }
        droite={
          <button
            type="button"
            className="ilec-chip"
            onClick={() => {
              sound.click(1.02);
              setOnglet('cine-club');
              setTableauOuvert(true);
            }}
          >
            <Users size={15} aria-hidden="true" />
            <span style={{ marginLeft: 6 }}>Club</span>
          </button>
        }
      />

      {/* HUD inférieur flottant : panneau Work in Progress + Classement / Box-Office */}
      <div className={`${d.hudBottom} ilec-hud-beside-phone`}>
        <div className={d.hudBottomCenter}>
          <button
            type="button"
            className={d.wipSignBtn}
            onClick={() => {
              sound.click(1.02);
              setWipOuvert(true);
            }}
          >
            <Hammer size={13} aria-hidden="true" />
            <span>WORK IN PROGRESS</span>
          </button>
        </div>

        <div className={`${d.hudBottomActions} ilec-diorama-bottom-actions`}>
          {club.hasClub ? (
            <>
              <button
                type="button"
                className={d.hallActionBtn}
                onClick={() => {
                  sound.click(1.02);
                  setOnglet('cine-club');
                  setTableauOuvert(true);
                }}
              >
                <Trophy size={15} aria-hidden="true" />
                <span>Classement</span>
              </button>
              <button
                type="button"
                className={d.hallActionBtn}
                onClick={() => {
                  sound.click(1.02);
                  setOnglet('box-office');
                  setTableauOuvert(true);
                }}
              >
                <Award size={15} aria-hidden="true" />
                <span>Box-Office</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className={`${d.hallActionBtn} ${d.hallActionBtnPrimary}`}
                onClick={() => {
                  sound.click(1.04);
                  setCreerOuvert(true);
                }}
              >
                <Plus size={15} aria-hidden="true" />
                <span>Créer un club</span>
              </button>
              <button
                type="button"
                className={d.hallActionBtn}
                onClick={() => {
                  sound.click(1.0);
                  setRejoindreOuvert(true);
                }}
              >
                <UserPlus size={15} aria-hidden="true" />
                <span>Rejoindre</span>
              </button>
            </>
          )}
        </div>
      </div>

      <Toast message={toastMsg} />

      {/* Feuille Tableau complet Ciné-Club / Box-Office / Hall of Fame (100 % préservé) */}
      <Feuille
        ouverte={tableauOuvert}
        titre={clubTitle}
        onFermer={() => setTableauOuvert(false)}
      >
        <Segment
          ariaLabel="Tableau du Ciné-Club"
          valeur={onglet}
          options={[
            { value: 'cine-club', label: FR.segments.cineClub },
            { value: 'box-office', label: FR.segments.boxOffice },
            { value: 'hall-of-fame', label: FR.segments.hallOfFame },
          ]}
          onChange={setOnglet}
        />

        {club.erreur && <div className={s.alerteCarte}>{club.erreur}</div>}

        {club.chargement ? (
          <div className={s.centreVide}>Chargement du tableau…</div>
        ) : onglet === 'cine-club' ? (
          !club.hasClub ? (
            <>
              <Replique
                qui={REPLIQUES.cineClubVide.qui}
                expression={REPLIQUES.cineClubVide.expression}
                texte={REPLIQUES.cineClubVide.texte}
              />

              <Carte categorie="LIGUE PRIVÉE ENTRE AMIS">
                <LigneCarte
                  libelle="Format"
                  valeur="Duels 1v1 hebdomadaires"
                  sousTexte="Victoire +3 · Nul +1 · Défaite 0 (entrée libre en cours de route)"
                />
                <LigneCarte dim libelle="Taille du club" valeur={`${minMembres} à ${maxMembres} amis`} />
                <LigneCarte dim libelle="Brouillard levé" valeur="Dimanche 20h01" />
                <LigneCarte dim libelle="Récompense" valeur={FR.cineClub.champion} />
              </Carte>

              <div className={s.grille2}>
                <Bouton
                  variante="principal"
                  plein
                  onClick={() => {
                    sound.click(1.04);
                    setTableauOuvert(false);
                    setCreerOuvert(true);
                  }}
                >
                  <Plus size={15} aria-hidden="true" /> {FR.cineClub.creer}
                </Bouton>
                <Bouton
                  variante="secondaire"
                  plein
                  onClick={() => {
                    sound.click(1.0);
                    setTableauOuvert(false);
                    setRejoindreOuvert(true);
                  }}
                >
                  <UserPlus size={15} aria-hidden="true" /> Rejoindre
                </Bouton>
              </div>
            </>
          ) : (
            <>
              {club.clubs.length > 1 && (
                <div className={s.pucesLigne}>
                  {club.clubs.map((c) => (
                    <button
                      key={c.club_id}
                      type="button"
                      className={`${s.filtrePuce}${
                        c.club_id === club.data?.club_id ? ` ${s.filtrePuceActif}` : ''
                      }`}
                      onClick={() => {
                        sound.click(1.0);
                        void club.selectionnerClub(c.club_id);
                      }}
                    >
                      {c.club_name}
                    </button>
                  ))}
                </div>
              )}

              {club.duel && (
                <Carte
                  categorie={`DUEL 1V1 · ${club.duel.week_key}`}
                  action={
                    <Etiquette
                      ton={
                        club.duel.outcome === 'win'
                          ? 'succes'
                          : club.duel.outcome === 'draw'
                            ? 'or'
                            : club.duel.outcome === 'loss'
                              ? 'danger'
                              : 'accent'
                      }
                    >
                      {club.duel.outcome === 'win'
                        ? FR.duel.victoire
                        : club.duel.outcome === 'draw'
                          ? FR.duel.nul
                          : club.duel.outcome === 'loss'
                            ? FR.duel.defaite
                            : 'En jeu'}
                    </Etiquette>
                  }
                >
                  <LigneCarte
                    libelle={
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <Swords size={14} aria-hidden="true" />
                        <strong>
                          Toi vs{' '}
                          {club.duel.is_ghost
                            ? club.duel.opponent_handle
                            : `@${club.duel.opponent_handle}`}
                        </strong>
                      </span>
                    }
                    sousTexte={
                      club.duel.my_score != null && club.duel.opponent_score != null
                        ? `Score : ${club.duel.my_score.toLocaleString('fr-FR')} vs ${club.duel.opponent_score.toLocaleString('fr-FR')} pts`
                        : club.duel.fog_lifted
                          ? 'Programmations visibles'
                          : FR.duel.cacheJusqua
                    }
                    valeur={
                      !club.duel.is_ghost && club.duel.opponent_player_id ? (
                        <Bouton
                          variante="secondaire"
                          compact
                          onClick={() => {
                            setTableauOuvert(false);
                            ouvrirMembre(
                              club.duel!.opponent_player_id!,
                              club.duel!.opponent_handle,
                            );
                          }}
                        >
                          Voir prog
                        </Bouton>
                      ) : undefined
                    }
                  />
                </Carte>
              )}

              <Carte
                categorie={`${club.data?.season_name || 'SAISON'} · DUELS 1V1`}
                action={statutSaisonBadge}
              >
                <LigneCarte
                  libelle="Code d'invitation"
                  valeur={<strong>{club.data?.invite_code || '—'}</strong>}
                  sousTexte={`Entrée libre à tout moment (${minMembres}–${maxMembres} amis)`}
                />
                <LigneCarte
                  dim
                  libelle={`${FR.tapeReportPrefix} ${semaine.libelleTapeReport}`}
                  valeur={club.fogLifted ? 'Programmations visibles' : FR.duel.cacheJusqua}
                />
                <div className={s.pucesLigne}>
                  {club.data?.invite_code && (
                    <Bouton variante="secondaire" compact onClick={copierLienInvitation}>
                      <Copy size={13} aria-hidden="true" /> {FR.cineClub.copierLien}
                    </Bouton>
                  )}
                  <Bouton
                    variante="fantome"
                    compact
                    onClick={() => {
                      sound.click(1.0);
                      setTableauOuvert(false);
                      setCreerOuvert(true);
                    }}
                  >
                    <Plus size={13} aria-hidden="true" /> Créer
                  </Bouton>
                  <Bouton
                    variante="fantome"
                    compact
                    onClick={() => {
                      sound.click(1.0);
                      setTableauOuvert(false);
                      setRejoindreOuvert(true);
                    }}
                  >
                    <UserPlus size={13} aria-hidden="true" /> Rejoindre
                  </Bouton>
                </div>
              </Carte>

              <Carte
                categorie={`${CATEGORIES.classement} · ${club.data?.club_name || 'CINÉ-CLUB'}`}
                action={<Etiquette ton="or">Duels 3/1/0</Etiquette>}
              >
                {rowsClassement.map((row) => (
                  <button
                    key={row.player_id}
                    type="button"
                    className={`${s.rangLigne} ${s.ligneActionBouton}${
                      row.is_me ? ` ${s.rangLigneMoi}` : ''
                    }`}
                    onClick={() => {
                      setTableauOuvert(false);
                      ouvrirMembre(row.player_id, row.is_me ? 'Toi' : row.handle);
                    }}
                  >
                    <div className={s.rangGauche}>
                      <span className={s.rangNumero}>{row.rank}.</span>
                      <Avatar
                        playerId={row.player_id}
                        pseudo={row.handle}
                        avatar={row.avatar ?? null}
                        taille="sm"
                      />
                      <span>
                        <strong>
                          {row.is_me ? 'Toi' : `@${row.handle}`}
                          {row.is_champion ? ' 🏆' : ''}
                        </strong>
                        <small className={s.sceneSousTitre} style={{ display: 'block' }}>
                          {row.wins}V · {row.draws}N · {row.losses}D · cumul{' '}
                          {row.cumulative_score.toLocaleString('fr-FR')} pts
                        </small>
                      </span>
                    </div>
                    <div className={s.ligneActionDroite}>
                      <Etiquette ton={row.is_me ? 'accent' : 'neutre'}>
                        {row.points} pts
                      </Etiquette>
                      <ChevronRight size={15} aria-hidden="true" />
                    </div>
                  </button>
                ))}
              </Carte>

              <Carte
                categorie="MOTS DANS LE HALL"
                action={<Etiquette ton="neutre">{club.hallNotes.length}</Etiquette>}
              >
                <form
                  onSubmit={(e) => void handleEnvoyerMot(noteTargetId, e)}
                  className={s.listeChoix}
                >
                  <div className={s.pucesLigne}>
                    {HALL_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        className={`${s.filtrePuce}${noteEmoji === em ? ` ${s.filtrePuceActif}` : ''}`}
                        onClick={() => {
                          sound.click(1.0);
                          setNoteEmoji(em);
                        }}
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                  {club.classement.length > 0 && (
                    <select
                      aria-label="Destinataire du mot"
                      className={s.rechercheChamp}
                      value={noteTargetId}
                      onChange={(e) => setNoteTargetId(e.target.value)}
                    >
                      {club.classement.map((m) => (
                        <option key={m.player_id} value={m.player_id}>
                          Hall de {m.is_me ? 'Toi' : `@${m.handle}`}
                        </option>
                      ))}
                    </select>
                  )}
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="text"
                      className={s.rechercheChamp}
                      maxLength={140}
                      placeholder="Un petit mot pour chambrer ou féliciter…"
                      value={noteMessage}
                      onChange={(e) => setNoteMessage(e.target.value)}
                    />
                    <Bouton
                      type="submit"
                      variante="principal"
                      compact
                      disabled={noteEnvoi || !noteMessage.trim() || !noteTargetId}
                    >
                      <Send size={13} aria-hidden="true" />
                    </Bouton>
                  </div>
                </form>

                {club.hallNotes.length === 0 ? (
                  <LigneCarte
                    dim
                    libelle="Aucun mot laissé pour le moment."
                    sousTexte="Envoie un petit mot à ton adversaire du week-end !"
                  />
                ) : (
                  club.hallNotes.slice(0, 8).map((n) => (
                    <LigneCarte
                      key={n.id}
                      libelle={`${n.emoji} @${n.author_handle} → @${n.target_handle}`}
                      sousTexte={n.message}
                      valeur={<Etiquette ton="neutre">{n.week_key}</Etiquette>}
                    />
                  ))
                )}
              </Carte>

              {activeEvent && (
                <Carte
                  categorie="ÉVÉNEMENT MENSUEL"
                  action={
                    <Etiquette ton={activeEvent.joined ? 'succes' : 'or'}>
                      {activeEvent.joined ? 'Inscrit' : 'Rejoindre'}
                    </Etiquette>
                  }
                >
                  <LigneCarte
                    libelle={activeEvent.title}
                    sousTexte={activeEvent.subtitle || `${activeEvent.week_keys.length} semaines · cumulatif`}
                    valeur={
                      <Bouton
                        variante="secondaire"
                        compact
                        onClick={() => {
                          setTableauOuvert(false);
                          navigate(`/event/${activeEvent.slug}`);
                        }}
                      >
                        <CalendarRange size={13} aria-hidden="true" /> Voir
                      </Bouton>
                    }
                  />
                </Carte>
              )}

              <Replique
                qui={REPLIQUES.cineClubAccueil.qui}
                expression={REPLIQUES.cineClubAccueil.expression}
                texte={REPLIQUES.cineClubAccueil.texte}
              />
            </>
          )
        ) : onglet === 'box-office' ? (
          <>
            <Carte
              categorie="BOX-OFFICE HEBDO"
              action={
                club.boxOffice?.my_tier_label ? (
                  <Etiquette ton="or">{club.boxOffice.my_tier_label}</Etiquette>
                ) : club.boxOffice?.my_percentile != null ? (
                  <Etiquette ton="or">Top {club.boxOffice.my_percentile} %</Etiquette>
                ) : null
              }
            >
              <LigneCarte
                libelle="Ton dernier score"
                valeur={
                  club.boxOffice?.my_score != null
                    ? `${club.boxOffice.my_score.toLocaleString('fr-FR')} pts`
                    : '—'
                }
              />
              {club.boxOffice?.is_auto_renewed ? (
                <div className={s.alerteCarte}>
                  Ta programmation était reconduite automatiquement : elle compte dans ton Ciné-Club mais n’entre pas dans les percentiles du Box-Office Hebdo.
                </div>
              ) : (
                club.boxOffice?.my_rank != null && (
                  <LigneCarte
                    dim
                    libelle="Position hebdomadaire"
                    valeur={`#${club.boxOffice.my_rank} / ${club.boxOffice.active_players_count}`}
                  />
                )
              )}
            </Carte>

            <Carte categorie="PALIERS EN PERCENTILES">
              {(club.boxOffice?.tiers || []).map((tier) => (
                <LigneCarte
                  key={tier.label}
                  libelle={tier.label}
                  valeur={
                    tier.min_score > 0
                      ? `≥ ${tier.min_score.toLocaleString('fr-FR')} pts`
                      : 'En attente du Tape Report'
                  }
                />
              ))}
            </Carte>

            <Replique
              qui="boby"
              expression="calcul"
              texte="Remis à zéro chaque mercredi au Tape Report. Récompenses cosmétiques uniquement, jamais de packs ni de Bobines au rang."
            />
          </>
        ) : (
          <>
            {club.hallOfFame.length === 0 ? (
              <Replique
                qui="boby"
                expression="accueil"
                texte="Le Hall of Fame hebdomadaire s'allume dès la publication du prochain Tape Report."
              />
            ) : (
              club.hallOfFame.map((entry) => (
                <Carte
                  key={entry.category}
                  categorie={entry.category_label}
                  action={
                    <Etiquette ton="or">
                      <Trophy size={11} aria-hidden="true" /> {entry.score_label}
                    </Etiquette>
                  }
                >
                  <LigneCarte
                    libelle={`@${entry.handle}`}
                    sousTexte={`${entry.subtitle} · ${entry.detail}`}
                  />
                </Carte>
              ))
            )}
          </>
        )}
      </Feuille>

      {/* Feuille : Programmation d'un membre du Ciné-Club */}
      <Feuille
        ouverte={Boolean(membreSelectionne)}
        titre={
          membreSelectionne
            ? `${FR.duel.saProgrammation} · ${
                membreSelectionne.handle === 'Toi' ? 'Toi' : `@${membreSelectionne.handle}`
              }`
            : FR.duel.saProgrammation
        }
        onFermer={fermerMembre}
      >
        {club.membreChargement ? (
          <div className={s.centreVide}>Chargement de la programmation…</div>
        ) : club.membreErreur ? (
          <div className={s.alerteCarte}>{club.membreErreur}</div>
        ) : club.membreLineup && club.membreLineup.rooms.length > 0 ? (
          <>
            <div className={s.grille5}>
              {club.membreLineup.rooms.map((room) => (
                <PlaceSalle
                  key={room.room_number}
                  salle={room.room_number}
                  etat="verrouillee"
                  film={{
                    title: room.title,
                    posterPath: room.poster_path,
                    rarity: room.rarity,
                    caseDisplayName: room.case_display_name,
                  }}
                />
              ))}
            </div>
            <LigneCarte
              dim
              libelle={FR.aucunChiffreAvantReport}
              valeur={club.membreLineup.week_key}
            />
          </>
        ) : (
          <div className={s.centreVide}>Aucune programmation verrouillée cette semaine.</div>
        )}

        {membreSelectionne && (
          <Carte
            categorie="LAISSER UN MOT DANS SON HALL"
            action={<MessageSquare size={14} aria-hidden="true" />}
          >
            <form
              onSubmit={(e) => void handleEnvoyerMot(membreSelectionne.player_id, e)}
              className={s.listeChoix}
            >
              <div className={s.pucesLigne}>
                {HALL_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`${s.filtrePuce}${noteEmoji === em ? ` ${s.filtrePuceActif}` : ''}`}
                    onClick={() => {
                      sound.click(1.0);
                      setNoteEmoji(em);
                    }}
                  >
                    {em}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  className={s.rechercheChamp}
                  maxLength={140}
                  placeholder={`Un mot pour ${membreSelectionne.handle}…`}
                  value={noteMessage}
                  onChange={(e) => setNoteMessage(e.target.value)}
                />
                <Bouton
                  type="submit"
                  variante="principal"
                  compact
                  disabled={noteEnvoi || !noteMessage.trim()}
                >
                  <Send size={13} aria-hidden="true" />
                </Bouton>
              </div>
            </form>
          </Carte>
        )}
      </Feuille>

      {/* Feuille : Créer un Ciné-Club */}
      <Feuille
        ouverte={creerOuvert}
        titre={FR.cineClub.creer}
        onFermer={() => setCreerOuvert(false)}
      >
        <form onSubmit={handleCreer} className={s.listeChoix}>
          <label className={s.kpiLabel} htmlFor="cineclub-nom">
            Nom du Ciné-Club
          </label>
          <input
            id="cineclub-nom"
            type="text"
            className={s.rechercheChamp}
            placeholder="Ex. Les Projos du 11e"
            minLength={2}
            maxLength={64}
            required
            value={nomClub}
            onChange={(e) => setNomClub(e.target.value)}
          />
          <LigneCarte
            dim
            libelle="Duels 1v1 hebdomadaires · entrée libre"
            valeur={`${minMembres}–${maxMembres} amis`}
          />
          <Bouton
            type="submit"
            variante="principal"
            plein
            disabled={club.actionEnCours || nomClub.trim().length < 2}
          >
            {club.actionEnCours ? 'Création…' : FR.cineClub.creer}
          </Bouton>
        </form>
      </Feuille>

      {/* Feuille : Rejoindre un Ciné-Club par code ou lien */}
      <Feuille
        ouverte={rejoindreOuvert}
        titre={FR.cineClub.rejoindre}
        onFermer={() => {
          setRejoindreOuvert(false);
          if (routeInviteCode) navigate('/cinema', { replace: true });
        }}
      >
        <form onSubmit={handleRejoindre} className={s.listeChoix}>
          <label className={s.kpiLabel} htmlFor="cineclub-code">
            Code d'invitation
          </label>
          <input
            id="cineclub-code"
            type="text"
            className={s.rechercheChamp}
            placeholder="EX. AB12CD34"
            minLength={4}
            maxLength={16}
            required
            value={codeInvite}
            onChange={(e) => setCodeInvite(e.target.value.toUpperCase())}
            onBlur={() => {
              if (codeInvite.trim().length >= 4) {
                void club.chargerInvitation(codeInvite);
              }
            }}
          />

          {club.inviteChargement && (
            <div className={s.centreVide}>Vérification du lien d'invitation…</div>
          )}
          {club.inviteErreur && <div className={s.alerteCarte}>{club.inviteErreur}</div>}
          {club.invitePreview && (
            <Carte
              categorie={club.invitePreview.club_name}
              action={
                <Etiquette ton={club.invitePreview.registrations_open ? 'succes' : 'danger'}>
                  {club.invitePreview.members_count}/{club.invitePreview.max_members}
                </Etiquette>
              }
            >
              <LigneCarte
                libelle={`Fondé par @${club.invitePreview.owner_handle}`}
                valeur={club.invitePreview.season_name}
              />
              {!club.invitePreview.registrations_open && (
                <div className={s.alerteCarte}>
                  Inscriptions closes pour cette saison ou club complet.
                </div>
              )}
            </Carte>
          )}

          <Bouton
            type="submit"
            variante="principal"
            plein
            disabled={
              club.actionEnCours ||
              codeInvite.trim().length < 4 ||
              (club.invitePreview != null && !club.invitePreview.registrations_open)
            }
          >
            {club.actionEnCours ? 'Adhésion…' : 'Rejoindre ce Ciné-Club'}
          </Bouton>
        </form>
      </Feuille>
      {/* Feuille Work in Progress : Design & Personnalisation du Cinéma */}
      <Feuille
        ouverte={wipOuvert}
        titre="DESIGN DU CINÉMA · WORK IN PROGRESS"
        onFermer={() => setWipOuvert(false)}
      >
        <Carte categorie="BIENTÔT DISPONIBLE">
          <LigneCarte
            libelle="Personnalisation du cinéma"
            sousTexte="Toute la partie design et décoration de ton cinéma (façade, hall, guichet, salles et mobilier) sera disponible dans une version ultérieure."
            valeur={<Etiquette ton="or">Bientôt</Etiquette>}
          />
        </Carte>
        <Replique
          qui="boby"
          expression="fier"
          texte="Les travaux avancent bien ! Bientôt tu pourras décorer chaque recoin de ton cinéma à ton goût."
        />
        <Bouton variante="principal" plein onClick={() => setWipOuvert(false)}>
          Compris !
        </Bouton>
      </Feuille>
    </div>
  );
}
