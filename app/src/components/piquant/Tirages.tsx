/** Tous les tirages Mythic et Iconic, et leur rediffusion en 3D (« Arrêt sur image » dans le blog). */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Play, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../../api/api';
import { HOLO_LABELS, normalizeRarity } from '../../api/cardMapper';
import type { HallOfFameEntry } from '../../api/types';
import { useApp } from '../../context/AppContext';
import { inferCaseTier, resolveCaseTone } from '../../domain/boitier';
import { parseServerDate } from '../../pages/clubShared';
import s from '../../pages/BoxOfficePage.module.css';
import { resolveTmdbPosterUrl } from '../../poc/cinemaMeta.js';
import type { StudioScene } from '../../poc/scene/StudioScene.js';
import { sound } from '../../poc/sound.js';
import { Feuille } from '../../ui';
import { cleanHandle, formatCaseName } from '../FeuilleProgrammation';
import { PlaqueFloydbook } from '../floydbook/Acces';
import { GameStickerBadge } from '../GameStickerBadge';
import { StudioStage3D, type StudioStage3DHandle } from '../StudioStage3D';
import { Bouton, Panneau } from './pieces';
import p from './piquant.module.css';

export type FiltreTirages = 'pulls' | 'iconic' | 'mythic';
const FILTRES: [FiltreTirages, string][] = [['pulls', 'Tous'], ['iconic', 'Iconic'], ['mythic', 'Mythic']];
const POLL_PULLS_MS = 60_000;

export function formatPullTimeFr(iso: string): string {
  const d = parseServerDate(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86_400_000);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const heure = `${hh}h${mm}`;
  if (diffDays === 0) return `Aujourd'hui · ${heure}`;
  if (diffDays === 1) return `Hier · ${heure}`;
  const jour = d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  return `${jour} · ${heure}`;
}

/** Construit l'objet `tape` attendu par StudioScene / Cassette3D pour rejouer un tirage en 3D. */
function pullToPocTape(entry: HallOfFameEntry) {
  const rarity = normalizeRarity(entry.rarity);
  const finishCode = String(entry.case_finish_code || entry.holo_variant || 'none');
  const holoInfo = HOLO_LABELS[finishCode] || HOLO_LABELS.none;
  const stickers = (entry.stickers || []).map((st, idx) => ({
    id: st.code,
    zone: st.zone || 'case_front',
    x: st.x ?? (idx % 2 === 0 ? 60 : -58),
    y: st.y ?? (idx % 2 === 0 ? -105 : 100),
    rot: st.rot ?? (idx % 2 === 0 ? 0.12 : -0.11),
    scale: st.scale ?? 1.0,
    actor_name: st.actor_name ?? null,
    director_name: st.director_name ?? null,
  }));

  return {
    cardId: entry.id,
    videoId: entry.video_id,
    title: entry.card_title || 'Cassette',
    shortTitle: entry.card_title || 'Cassette',
    posterPath: entry.poster_path ?? null,
    director: entry.director ?? '',
    directors: entry.director ? [entry.director] : [],
    creator: entry.director || '',
    year: entry.release_year ?? null,
    runtimeMinutes: entry.runtime_minutes ?? null,
    genres: entry.genres ?? [],
    country: entry.origin_country ?? '',
    originCountry: entry.origin_country ?? null,
    rarity,
    holo: holoInfo.pocId,
    revealed: true,
    isNew: false,
    isDup: false,
    lost: !entry.card_title,
    serial: entry.serial_number ? String(entry.serial_number).padStart(3, '0') : '',
    stickers,
  };
}

function PullReplayStage({
  entry,
  fastMode,
  reducedMotion,
}: {
  entry: HallOfFameEntry;
  fastMode: boolean;
  reducedMotion: boolean;
}) {
  const stageRef = useRef<StudioStage3DHandle>(null);
  const [replaying, setReplaying] = useState(false);

  const runReveal = useCallback(
    (scene: StudioScene) => {
      const pocTape = pullToPocTape(entry);
      const hasStickers = pocTape.stickers.length > 0;
      const glowHex = normalizeRarity(entry.rarity) === 'iconic' ? '#cbe6ff' : '#ff2e5b';
      setReplaying(true);
      scene.showCassette(pocTape, {
        direction: 0,
        rarityGlow: glowHex,
        deferStickers: hasStickers,
        hideCase: true,
      });
      void scene
        .playThreeStageReveal({
          fastMode,
          finalHold: false,
          onCassetteStage: (info) => sound.cassetteReveal(info.rank),
          onCaseApproach: (info) => sound.caseApproach(info.rank, info.holo),
          onCaseClose: (info) => sound.caseClose(info.rank, info.holo),
          onStickerEnter: (item) => sound.stickerWhoosh(item.rank),
          onStickerSlap: (item) => sound.stickerSlap(item.rank),
        })
        .finally(() => {
          setReplaying(false);
        });
    },
    [entry, fastMode],
  );

  const handleReady = useCallback(
    (scene: StudioScene) => {
      scene.setStageAmbience?.('dark');
      runReveal(scene);
    },
    [runReveal],
  );

  const handleReplay = () => {
    const scene = stageRef.current?.scene;
    if (!scene) return;
    sound.click(1.06);
    scene.skipActiveReveal();
    runReveal(scene);
  };

  return (
    <div className={s.sheetContent}>
      <div className={s.stageWrap}>
        <StudioStage3D
          ref={stageRef}
          height={310}
          reducedMotion={reducedMotion}
          onReady={handleReady}
          onTapObject={() => {
            const scene = stageRef.current?.scene;
            if (!scene) return;
            if (scene.skipActiveReveal()) return;
            scene.toggleLidPeek();
          }}
        />
      </div>

      <div className={s.stageTapHint}>
        Glisse pour tourner la cassette · touche le boîtier pour l'entrouvrir
      </div>

      <div className={s.sheetActions}>
        <button
          type="button"
          className="ilec-btn ilec-btn--s"
          disabled={replaying}
          onClick={handleReplay}
        >
          <RotateCcw size={16} strokeWidth={2.5} style={{ marginRight: 7 }} aria-hidden="true" />
          {replaying ? 'Animation en cours…' : "Rejouer l'animation"}
        </button>

      </div>
      <PlaqueFloydbook pseudo={entry.username} />
    </div>
  );
}

/** La cassette telle que son propriétaire l'a tirée, rejouée en 3D. */
export function FeuilleTirage({ tirage: replayPull, onFermer }: { tirage: HallOfFameEntry | null; onFermer: () => void }) {
  const { prefs } = useApp();
  return (
    <Feuille
      ouverte={Boolean(replayPull)}
      titre={
        replayPull
          ? `${replayPull.card_title || 'Cassette'} · @${cleanHandle(replayPull.username)}`
          : 'Tirage'
      }
      onFermer={onFermer}
    >
      {replayPull && (
        <div className={s.sheetContent}>
          <PullReplayStage
            key={replayPull.id}
            entry={replayPull}
            fastMode={prefs.fast_mode}
            reducedMotion={prefs.reduced_motion}
          />

          <div className={s.card}>
            <div className={s.pullBadges}>
              <span
                className={`ilec-pill ${
                  normalizeRarity(replayPull.rarity) === 'iconic'
                    ? 'ilec-pill--iconic'
                    : 'ilec-pill--mythic'
                }`}
              >
                {normalizeRarity(replayPull.rarity) === 'iconic' ? 'Iconic' : 'Mythic'}
              </span>
              <span
                className={`ilec-pill ${
                  inferCaseTier(
                    replayPull.case_finish_code || replayPull.holo_variant,
                    replayPull.case_tier,
                  ) > 0
                    ? s.casePillSpecial
                    : s.casePill
                }`}
              >
                Boîtier{' '}
                {formatCaseName(
                  replayPull.case_finish_code || replayPull.holo_variant,
                  replayPull.case_display_name,
                )}
              </span>
              <span className={`ilec-pill ${s.infoPill}`}>
                {formatPullTimeFr(replayPull.pulled_at)}
              </span>
            </div>

            {(replayPull.stickers?.length ?? 0) > 0 && (
              <div className={s.stickersRow}>
                {replayPull.stickers!.map((st, idx) => {
                  const param = st.actor_name || st.director_name || null;
                  const label = param ? `${st.name} · ${param}` : st.name;
                  return (
                    <span key={`${st.code}-${idx}`} className={s.stickerItem}>
                      <GameStickerBadge
                        code={st.code}
                        paramName={param}
                        family={st.family}
                        size="sm"
                      />
                      <span className={s.stickerLabel}>{label}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </Feuille>
  );
}

export function TousLesTirages({ filtre, onFiltre }: { filtre: FiltreTirages; onFiltre: (f: FiltreTirages) => void }) {
  const { user } = useApp();
  const [pulls, setPulls] = useState<HallOfFameEntry[] | null>(null);
  const [erreur, setErreur] = useState(false);
  const [replayPull, setReplayPull] = useState<HallOfFameEntry | null>(null);
  const myHandleLower = user && !user.is_guest && user.username ? cleanHandle(user.username).toLowerCase() : null;

  const charger = useCallback(() => {
    api.getTirages(filtre).then(
      (l) => {
        setPulls(l);
        setErreur(false);
      },
      () => setErreur(true),
    );
  }, [filtre]);

  useEffect(() => {
    charger();
    const id = window.setInterval(() => document.visibilityState === 'visible' && charger(), POLL_PULLS_MS);
    return () => window.clearInterval(id);
  }, [charger]);

  return (
    <section className={p.carte}>
      <Panneau titre="Arrêt sur image" sous="Les plus beaux tirages de l’archipel" />
      <div className={p.liste}>
        <div className={s.subTabs} role="group" aria-label="Filtrer les tirages par rareté">
          {FILTRES.map(([f, nom]) => (
            <button key={f} type="button" className="ilec-chip" aria-pressed={filtre === f} onClick={() => { sound.click(1.0); onFiltre(f); }}>
              {nom}
            </button>
          ))}
        </div>
        {!pulls && !erreur && <p className={p.attente}>Je cherche mes photos…</p>}
        {!pulls && erreur && (
          <div className={p.attente}>
            <p style={{ marginBottom: 14 }}>Les tirages ne sont pas arrivés.</p>
            <Bouton onClick={charger}>Réessayer</Bouton>
          </div>
        )}
        {pulls?.length === 0 && <p className={p.attente}>Aucun tirage pour le moment.</p>}
        {pulls && pulls.length > 0 && (
          <ul className={s.list} aria-label="Tirages Mythic et Iconic récents">
            {pulls.map((entry) => {
              const handle = cleanHandle(entry.username);
              const isMe = myHandleLower != null && handle.toLowerCase() === myHandleLower;
              const rarity = normalizeRarity(entry.rarity);
              const isIconic = rarity === 'iconic';
              const finishCode = entry.case_finish_code || entry.holo_variant;
              const caseName = formatCaseName(finishCode, entry.case_display_name);
              const caseTier = inferCaseTier(finishCode, entry.case_tier);
              const caseTone = resolveCaseTone(finishCode, caseTier, caseName);
              const posterUrl = entry.poster_path
                ? resolveTmdbPosterUrl(entry.poster_path)
                : null;
              const stickers = entry.stickers ?? [];
              const title = entry.card_title || 'Cassette archivée';

              return (
                <li key={entry.id}>
                  <button
                    type="button"
                    className={`${s.pullCard}${isMe ? ` ${s.pullCardMe}` : ''}`}
                    aria-label={`Rejouer l'animation de ${title} tirée par @${handle}`}
                    onClick={() => {
                      sound.click(1.05);
                      setReplayPull(entry);
                    }}
                  >
                    <div className={s.cassetteWrap}>
                      <div className={s.cassetteShell} data-case-tone={caseTone}>
                        {posterUrl ? (
                          <img
                            src={posterUrl}
                            alt={title}
                            className={s.cassettePoster}
                            loading="lazy"
                          />
                        ) : (
                          <span className={s.cassetteFallback}>{title}</span>
                        )}
                      </div>
                    </div>

                    <div className={s.pullBody}>
                      <div className={s.pullHead}>
                        <span className={s.pullTitle}>{title}</span>
                        <span
                          className={`ilec-pill ${
                            isIconic ? 'ilec-pill--iconic' : 'ilec-pill--mythic'
                          }`}
                        >
                          {isIconic ? 'Iconic' : 'Mythic'}
                        </span>
                      </div>

                      <div className={s.pullBadges}>
                        <span
                          className={`ilec-pill ${
                            caseTier > 0 ? s.casePillSpecial : s.casePill
                          }`}
                        >
                          <Sparkles
                            size={13}
                            strokeWidth={2.4}
                            style={{ marginRight: 4 }}
                            aria-hidden="true"
                          />
                          Boîtier {caseName}
                        </span>
                      </div>

                      {stickers.length > 0 && (
                        <div className={s.stickersRow} aria-label="Stickers sur la cassette">
                          {stickers.map((st, idx) => {
                            const param = st.actor_name || st.director_name || null;
                            const fullLabel = param ? `${st.name} · ${param}` : st.name;
                            return (
                              <span key={`${st.code}-${idx}`} className={s.stickerItem}>
                                <GameStickerBadge
                                  code={st.code}
                                  paramName={param}
                                  family={st.family}
                                  size="sm"
                                />
                                <span className={s.stickerLabel}>{fullLabel}</span>
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <div className={s.pullFooter}>
                        <span className={s.pullPlayer}>
                          @{handle}
                          {isMe && <span className={`ilec-pill ${s.mePill}`}>Toi</span>}
                        </span>
                        <span className={s.pullTime}>
                          {formatPullTimeFr(entry.pulled_at)}
                        </span>
                      </div>

                      <span className={s.exploitHint}>
                        <Play size={13} strokeWidth={2.6} aria-hidden="true" />
                        Rejouer la cassette en 3D
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <FeuilleTirage tirage={replayPull} onFermer={() => setReplayPull(null)} />
    </section>
  );
}
