// Lieu village (B3) : Le magnétoscope
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, ChevronRight, Clapperboard, LayoutGrid, RefreshCw, Share2, Trash2, TriangleAlert } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import {
  normalizeRarity,
  resolveMmDvNumber,
  userCardToPocTape,
} from '../api/cardMapper';
import type { UserCard } from '../api/types';
import { CamcorderPlayer } from '../components/CamcorderPlayer';
import { ProgrammerSalleSheet } from '../components/ProgrammerSalleSheet';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import {
  finishName,
  Key,
  KeyLink,
  labelBg,
  LcdPanel,
  Panel,
  rarityBg,
  rarityFg,
  rarityName,
  ScreenHeader,
  SectionLabel,
  ShardIcon,
  shareOrCopy,
  Sheet,
  TextLink,
} from '../components/ui';
import { useApp } from '../context/AppContext';
import { useProgrammation } from '../hooks/useProgrammation';
import { CATEGORIES, FR } from '../i18n/fr';
import { formatStickerRule, RARITIES, STICKER_CATALOG } from '../poc/catalog.js';
import {
  formatCountryNameFr,
  formatDirectorsFull,
  formatFilmRuntime,
  formatFrenchInt,
  formatFrenchStampDate,
  getCaseRevealRuleText,
  hasPreReleaseTag,
  resolveFilmGenres,
} from '../poc/cinemaMeta.js';
import { createSingleStickerTexture } from '../poc/scene/CassetteTextures.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { sound } from '../poc/sound.js';
import { Carte, Etiquette, LigneCarte } from '../ui';
import { trackEvent } from '../utils/analytics';
import { getLastCopyBoxWarnings } from '../utils/boxSetGuard';
import { hasSeenPostTutoHint, markPostTutoHintSeen, POST_TUTO_HINT_COPY } from '../utils/postTutoHints';
import s from './TapeDetailPage.module.css';

type CardDetail = UserCard & { trade_history?: Array<{ from_username: string; to_username: string; traded_at: string }> };
type StageState = 'in_case' | 'transitioning' | 'out_of_case';

const STAGE_HEIGHT = 'clamp(360px, 48dvh, 460px)';

function hasFinish(c: UserCard) {
  return Boolean(c.holo_variant) && c.holo_variant !== 'none';
}

interface StickerMeta {
  id: string;
  name: string;
  rarity: string;
  poolType: string;
}

const STICKERS = STICKER_CATALOG as Record<string, StickerMeta>;

/** Catalogued stickers slapped on this copy's case, in placement order. */
function caseStickers(c: UserCard): StickerMeta[] {
  return (c.stickers || []).map((st) => STICKERS[st.id]).filter((m): m is StickerMeta => Boolean(m));
}

/** "A", "A and B", "A, B and C". */
function joinList(items: string[]) {
  return items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0] || '';
}

function isPlain(c: UserCard) {
  return !hasFinish(c) && !c.is_early_pull && !c.serial_number && caseStickers(c).length === 0;
}

function serialText(c: UserCard) {
  return c.serial_number ? `No. ${String(c.serial_number).padStart(3, '0')}${c.edition_max_supply ? `/${c.edition_max_supply}` : ''}` : '';
}

function ordinal(n: number) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
}

function glowFor(rarity: string) {
  const table = RARITIES as Record<string, { glowHex: string; rank: number }>;
  return (table[normalizeRarity(rarity)] || table.common).glowHex;
}

function rankFor(rarity: string) {
  const table = RARITIES as Record<string, { glowHex: string; rank: number }>;
  return (table[normalizeRarity(rarity)] || table.common).rank;
}

function tapeA11y(card: UserCard, copies: number) {
  const isArchived = Boolean(
    card.is_lost_media ||
      card.short.status === 'lost_media' ||
      String(card.short.film_status || '').toUpperCase() === 'ARCHIVED',
  );
  const parts = [card.short.clean_title, `cassette ${rarityName(card.current_rarity)}`];
  if (hasFinish(card)) parts.push(`boîtier ${finishName(card.holo_variant)}`);
  if (copies > 1) parts.push(`${copies} exemplaires`);
  if (card.is_early_pull) parts.push(`montée depuis ${rarityName(card.rarity_at_pull)}`);
  if (isArchived) parts.push('ARCHIVED');
  const stickers = caseStickers(card);
  if (stickers.length) parts.push(`${joinList(stickers.map((m) => m.name))}`);
  return parts.join(', ');
}

export function TapeDetailPage() {
  const { cardId = '' } = useParams();
  const navigate = useNavigate();
  const { user, prefs, refreshAll, showToast } = useApp();
  const prog = useProgrammation();
  const stageRef = useRef<StudioStage3DHandle>(null);
  const [programmerOpen, setProgrammerOpen] = useState(false);

  const [card, setCard] = useState<CardDetail | null>(null);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [copies, setCopies] = useState<UserCard[]>([]);
  const [stage, setStage] = useState<StageState>('in_case');
  const [playing, setPlaying] = useState(false);
  const [vcrExtractOnPlay, setVcrExtractOnPlay] = useState(false);
  const [recycleOpen, setRecycleOpen] = useState(false);
  const [recycling, setRecycling] = useState(false);
  const [recycleResult, setRecycleResult] = useState<{
    id: string;
    gain: number;
    before: number;
    after: number;
    copiesLeftAfter?: number;
  } | null>(null);
  const [harvestBurst, setHarvestBurst] = useState<{ id: number; amount: number; color: string } | null>(null);
  const [dupHintOpen, setDupHintOpen] = useState(false);
  const harvestTimerRef = useRef<number | undefined>(undefined);
  const shownRef = useRef<{ scene: StudioScene; cardId: string } | null>(null);

  useEffect(() => {
    return () => {
      window.clearTimeout(harvestTimerRef.current);
    };
  }, []);

  useEffect(() => {
    shownRef.current = null;
    setStage('in_case');
    setPlaying(false);
    setRecycleOpen(false);
    setRecycling(false);
    setRecycleResult(null);
    setLoadState('loading');
    api
      .getCardDetail(cardId)
      .then((c) => {
        setCard(c);
        setLoadState('ready');
      })
      .catch(() => {
        setCard(null);
        setLoadState('missing');
      });
  }, [cardId]);

  const loadCopies = useCallback((c: UserCard) => {
    api
      .getInventory({ theme: c.short.theme, limit: 500 })
      .then((inv) => {
        const same = inv.filter((x) => x.video_id === c.video_id && !x.is_recycled);
        setCopies(same.some((x) => x.id === c.id) ? same : [c, ...same]);
      })
      .catch(() => setCopies([c]));
  }, []);

  useEffect(() => {
    if (card) loadCopies(card);
  }, [card, loadCopies]);

  useEffect(() => {
    if (!user?.tutorial_completed || copies.length < 2 || playing) return;
    if (hasSeenPostTutoHint(user.id, 'first_duplicate')) return;
    markPostTutoHintSeen(user.id, 'first_duplicate');
    setDupHintOpen(true);
  }, [user?.id, user?.tutorial_completed, copies.length, playing]);

  const mountCardOnScene = useCallback(
    (scene: StudioScene, c: CardDetail) => {
      if (shownRef.current?.scene === scene && shownRef.current.cardId === c.id) return;
      shownRef.current = { scene, cardId: c.id };
      const pocTape = userCardToPocTape(c);
      const hasStickers =
        (Array.isArray(pocTape.stickers) && pocTape.stickers.length > 0) ||
        Boolean(pocTape.serial) ||
        hasPreReleaseTag(pocTape);
      scene.showCassette(pocTape, {
        direction: 0,
        rarityGlow: glowFor(c.current_rarity),
        deferStickers: hasStickers,
        hideCase: true,
      });
      void scene.playThreeStageReveal({
        fastMode: prefs.fast_mode,
        finalHold: false,
        onCassetteStage: (info) => sound.cassetteReveal(info.rank),
        onCaseApproach: (info) => sound.caseApproach(info.rank, info.holo),
        onCaseClose: (info) => sound.caseClose(info.rank, info.holo),
        onStickerEnter: (item) => sound.stickerWhoosh(item.rank),
        onStickerSlap: (item) => sound.stickerSlap(item.rank),
      });
    },
    [prefs.fast_mode],
  );

  // Navigating from one tape to another re-dresses the 3D stage in place.
  useEffect(() => {
    if (!card || !stageRef.current?.scene) return;
    mountCardOnScene(stageRef.current.scene, card);
  }, [card, mountCardOnScene]);

  const markWatched = useCallback(
    (c: UserCard) =>
      api
        .markCardWatched(c.id)
        .then((r) => {
          if (r.shards_awarded > 0) {
            showToast(`+${r.shards_awarded} Bobines · premier visionnage`);
            refreshAll();
          }
        })
        .catch(() => {}),
    [refreshAll, showToast],
  );

  /** Stage tap skips an active 3-stage reveal, opens the case, or starts the 3D VCR + TV trailer sequence. */
  const handleStageTap = async (mode?: string) => {
    const scene = stageRef.current?.scene;
    if (!scene || !card || stage === 'transitioning' || playing) return;
    if (mode === 'revealing' || scene.mode === 'revealing') {
      scene.skipActiveReveal();
      return;
    }
    if (stage === 'in_case') {
      setStage('transitioning');
      await scene.extractCassetteFromCase({ onLidOpen: () => sound.lidOpen(), onSlideOut: () => sound.tapeSlide(true) });
      setStage('out_of_case');
      return;
    }
    const trailerKey = String(card.short.trailer_youtube_key || card.video_id || '').trim();
    if (!trailerKey) return;
    setVcrExtractOnPlay(false);
    setPlaying(true);
  };

  /** ▶ LECTURE mounts the hidden YouTube player at t=0 and drives the 3D VCR + 4:3 CRT TV sequence. */
  const handlePlay = () => {
    const scene = stageRef.current?.scene;
    if (!card) return;
    const trailerKey = String(card.short.trailer_youtube_key || card.video_id || '').trim();
    if (!trailerKey) return;
    if (!scene) {
      navigate(`/tape/${card.id}/play`);
      return;
    }
    if (stage === 'transitioning' || playing) return;
    if (scene.mode === 'revealing') {
      scene.skipActiveReveal();
    }
    setVcrExtractOnPlay(stage === 'in_case');
    setPlaying(true);
  };

  const handleEjectPlayer = () => {
    setPlaying(false);
    setStage('out_of_case');
  };

  const handleFlip = () => {
    const scene = stageRef.current?.scene;
    if (scene?.mode === 'revealing') {
      scene.skipActiveReveal();
    }
    sound.click(0.95);
    scene?.flipCassetteBack();
  };

  /**
   * Confirms recycle via API, closes sheet so the 3D stage is unobstructed,
   * plays the full 3D reel-rip & spool-harvest animation, then re-opens the receipt sheet.
   */
  const handleConfirmRecycle = async (selectedCopy: UserCard) => {
    if (!card || recycling) return;
    setRecycling(true);
    setStage('transitioning');
    sound.click(0.85);
    try {
      const res = await api.recycleCard(selectedCopy.id);
      const resultData = {
        id: selectedCopy.id,
        gain: res.shards_awarded,
        before: res.new_shards_balance - res.shards_awarded,
        after: res.new_shards_balance,
        copiesLeftAfter: res.copies_left_after,
      };
      if (selectedCopy.is_lost_media || res.was_lost_media) {
        trackEvent('lost_media_recycled', {
          video_id: selectedCopy.video_id,
          rarity: selectedCopy.current_rarity,
          copies_left_after: res.copies_left_after ?? null,
        });
      }
      // Drop the sheet so the user watches the 3D reels get ripped & harvested in full view
      setRecycleOpen(false);

      const scene = stageRef.current?.scene;
      const glow = glowFor(selectedCopy.current_rarity);
      const rk = rankFor(selectedCopy.current_rarity);

      if (scene) {
        if (selectedCopy.id !== card.id) {
          scene.showCassette(userCardToPocTape(selectedCopy), { direction: 0, rarityGlow: glow });
        }
        await scene.playRecycleAnimation({
          rarityGlow: glow,
          rarityRank: rk,
          shardsAwarded: res.shards_awarded,
          onLidOpen: () => sound.lidOpen(),
          onSlideOut: () => sound.tapeSlide(true),
          onStrain: () => sound.recycleStrain(),
          onReelRip: () => sound.reelTear(),
          onShatter: () => sound.tapeSnap(rk),
          onHarvest: () => {
            sound.shardHarvest(rk);
            window.clearTimeout(harvestTimerRef.current);
            setHarvestBurst({ id: Date.now(), amount: res.shards_awarded, color: glow });
            harvestTimerRef.current = window.setTimeout(() => setHarvestBurst(null), 1300);
          },
        });
      } else {
        sound.shardsGain();
      }

      refreshAll();
      setRecycleResult(resultData);
      setRecycleOpen(true);
    } catch (err) {
      showToast(err instanceof Error && err.message ? err.message : 'Recycle failed');
    } finally {
      setStage('in_case');
      setRecycling(false);
    }
  };

  const handleShareTape = async () => {
    if (!card) return;
    sound.click(1.0);
    const url = `${window.location.origin}/library/${encodeURIComponent(card.video_id)}`;
    const outcome = await shareOrCopy({
      url,
      title: `${card.short.clean_title} · ${rarityName(card.current_rarity)}`,
    });
    if (outcome === 'copied') showToast('LIEN COPIÉ');
  };

  const flipKey = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <button
        type="button"
        className={s.flipBtn}
        onClick={() => void handleShareTape()}
        disabled={!card || stage === 'transitioning' || playing || recycling}
        aria-label="Partager le lien de cette cassette"
      >
        <span className={s.flipInner}>
          <Share2 size={14} strokeWidth={2.4} aria-hidden="true" />
        </span>
      </button>
      <button type="button" className={s.flipBtn} onClick={handleFlip} disabled={!card || stage === 'transitioning' || playing || recycling}>
        <span className={s.flipInner}>
          <RefreshCw size={14} strokeWidth={2.4} aria-hidden="true" />
          {FR.flip}
        </span>
      </button>
    </div>
  );

  if (loadState !== 'ready' || !card) {
    return (
      <div className={s.page}>
        <ScreenHeader title="CASSETTE" />
        {loadState === 'missing' ? (
          <LcdPanel tone="dim" className={s.missing} role="alert">
            CASSETTE INTROUVABLE
          </LcdPanel>
        ) : (
          <div className={s.stage} aria-busy="true">
            <div className={s.stagePlaceholder} />
          </div>
        )}
      </div>
    );
  }

  const copyCount = Math.max(1, copies.length);
  const filmStatus = String(card.short.film_status || '').toUpperCase();
  const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media' || filmStatus === 'ARCHIVED');
  const archivedDate = isLost
    ? formatFrenchStampDate(card.short.last_showing_date || card.erased_at || card.short.erased_at)
    : '';
  const filmGenres = resolveFilmGenres({ genres: card.short.genres, theme: card.short.theme });
  const countryRaw = Array.isArray(card.short.origin_country)
    ? card.short.origin_country[0]
    : card.short.origin_country;
  const countryFr = countryRaw ? formatCountryNameFr(countryRaw) : '';
  const directorsFull = formatDirectorsFull({
    directors: card.short.directors,
    director: card.short.director || card.short.channel_title,
  });
  const runtimeFr = formatFilmRuntime(card.short.runtime_minutes ?? null);
  const caseDisplayName = card.case_impact?.display_name || finishName(card.holo_variant);
  const caseRule = card.case_impact?.rule_text || getCaseRevealRuleText(card.holo_variant);
  const bonusStickers =
    card.sticker_impacts && card.sticker_impacts.length > 0
      ? card.sticker_impacts.filter((st) => !st.is_decorative)
      : (card.stickers || [])
          .filter((st) => st.id !== 'god_pull')
          .map((st) => {
            const def = STICKERS[st.id];
            const param = st.actor_name || st.director_name || st.name || null;
            return {
              code: st.id,
              name: def?.name || st.id,
              rule_text: st.rule_text || formatStickerRule(st.id, param),
            };
          });
  const lockedInProgramme = Boolean(card.locked_in_top5_week || card.is_locked_for_trade_or_recycle);
  const recyclable = copies.filter((c) => !c.locked_by_trade_id && !c.is_locked_for_trade_or_recycle);
  const locked = Boolean(card.locked_by_trade_id || lockedInProgramme);
  const tradedFrom = card.traded_from_username?.replace(/^@/, '');
  const hasTrailer = Boolean(String(card.short.trailer_youtube_key || card.video_id || '').trim());
  const estAlignable = !isLost && filmStatus !== 'POSTPONED' && filmStatus !== 'SORTIE_REPORTEE';
  const salleProgrammee = prog.sallesProchaines.find((r) => r.cardId === card.id) ?? null;

  return (
    <div className={s.page}>
      <ScreenHeader title={card.short.clean_title} right={flipKey} />

      <section className={s.stage} aria-label={tapeA11y(card, copyCount)}>
        <StudioStage3D
          ref={stageRef}
          height={STAGE_HEIGHT}
          vcrPlaybackActive={playing}
          reducedMotion={prefs.reduced_motion}
          onReady={(scene) => {
            mountCardOnScene(scene, card);
          }}
          onTapObject={handleStageTap}
        >
          {playing && (
            <CamcorderPlayer
              card={card}
              scene={stageRef.current?.scene ?? null}
              extractFromCase={vcrExtractOnPlay}
              onEject={handleEjectPlayer}
              onFirstWatch={() => markWatched(card)}
            />
          )}
          {!playing && copyCount > 1 && (
            <span className={s.dupBadge} aria-hidden="true">
              ×{copyCount}
            </span>
          )}
          {!playing && harvestBurst && (
            <div
              key={harvestBurst.id}
              className="stage-harvest-pop"
              style={{ '--harvest-color': harvestBurst.color } as React.CSSProperties}
              aria-live="polite"
            >
              +{harvestBurst.amount} {FR.bobines.toUpperCase()}
            </div>
          )}
        </StudioStage3D>
      </section>

      <div className={s.info}>
        <h2 className={s.tapeTitle}>{card.short.clean_title}</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginTop: 4 }}>
          <Etiquette rarete={card.current_rarity}>{rarityName(card.current_rarity)}</Etiquette>
          {filmGenres.map((g) => (
            <Etiquette key={g.code} genreCode={g.code}>
              {g.name}
            </Etiquette>
          ))}
          {isLost && <Etiquette ton="danger">ARCHIVED</Etiquette>}
          {card.serial_number ? <Etiquette ton="or">{serialText(card)}</Etiquette> : null}
          {lockedInProgramme && <Etiquette ton="accent">Verrouillée</Etiquette>}
        </div>
      </div>

      {dupHintOpen && (
        <button
          type="button"
          onClick={() => setDupHintOpen(false)}
          style={{
            margin: '0 16px 8px',
            padding: '11px 14px',
            borderRadius: 12,
            border: 0,
            background: 'var(--gold)',
            color: 'var(--on-gold)',
            fontFamily: 'var(--font-body)',
            fontSize: 14,
            fontWeight: 700,
            textAlign: 'center',
            cursor: 'pointer',
          }}
        >
          {POST_TUTO_HINT_COPY.first_duplicate}
        </button>
      )}

      {/* Trois catégories fixes M§0.3 #5 : IMPACT · FILM · RÉSULTATS */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '0 14px 12px' }}>
        <Carte categorie={CATEGORIES.impact}>
          <LigneCarte
            libelle={`Boîtier ${caseDisplayName}`}
            valeur={caseRule || '+0 multi'}
          />
          {bonusStickers.length > 0 ? (
            bonusStickers.map((st) => (
              <LigneCarte key={st.code} libelle={st.name} sousTexte={st.rule_text} />
            ))
          ) : (
            <LigneCarte dim libelle="Aucun sticker bonus sur ce boîtier." />
          )}
          {card.pulled_before_release && (
            <LigneCarte
              dim
              libelle="Étiquette avant-sortie"
              valeur="Tirée avant la sortie officielle"
            />
          )}
          {(card.decorative_stickers || []).map((dec, idx) => (
            <LigneCarte
              key={`${String(dec.code || 'deco')}-${idx}`}
              dim
              libelle="Sticker décoratif"
              valeur={String(dec.label || dec.code || 'Décoratif')}
            />
          ))}
          {card.is_early_pull &&
            !(card.decorative_stickers || []).some((d) => d.code === 'upgraded') && (
              <LigneCarte
                dim
                libelle="Sticker décoratif"
                valeur={`UPGRADED — was ${rarityName(card.rarity_at_pull)}`}
              />
            )}
          {isLost &&
            archivedDate &&
            !(card.decorative_stickers || []).some((d) => d.code === 'derniere_seance') && (
              <LigneCarte dim libelle="Sticker décoratif" valeur={`DERNIÈRE SÉANCE ${archivedDate}`} />
            )}
        </Carte>

        <Carte categorie={CATEGORIES.film}>
          <LigneCarte
            libelle={[countryFr || countryRaw, filmGenres.map((g) => g.name).join(', '), runtimeFr]
              .filter(Boolean)
              .join(' · ')}
            valeur={card.short.week_number ? `S${card.short.week_number}` : undefined}
          />
          {directorsFull && <LigneCarte dim libelle={`Réal. ${directorsFull}`} />}
          {card.short.cast && card.short.cast.length > 0 && (
            <LigneCarte dim libelle={`Avec ${card.short.cast.slice(0, 3).join(', ')}`} />
          )}
          {card.short.release_copies != null && (
            <LigneCarte dim libelle="Combinaison S1" valeur={`${card.short.release_copies} salles`} />
          )}
          {tradedFrom && (
            <LigneCarte
              dim
              libelle="Échangé avec"
              valeur={<Link to={`/@${tradedFrom}`}>@{tradedFrom}</Link>}
            />
          )}
        </Carte>

        <Carte categorie={CATEGORIES.resultats}>
          {isLost ? (
            <>
              <LigneCarte
                libelle="Meilleur rang"
                valeur={card.short.career_best_rank ? `#${card.short.career_best_rank}` : '—'}
              />
              <LigneCarte
                libelle="Carrière en salle"
                valeur={
                  card.short.career_total_entrees != null
                    ? `${formatFrenchInt(card.short.career_total_entrees)} entrées`
                    : card.short.career_total_screenings != null
                      ? `${formatFrenchInt(card.short.career_total_screenings)} séances`
                      : '—'
                }
              />
              {card.short.career_weeks != null && (
                <LigneCarte dim libelle="Semaines en salle" valeur={`${card.short.career_weeks} sem.`} />
              )}
            </>
          ) : (
            <>
              <LigneCarte
                libelle="Dernière semaine publiée"
                valeur={
                  card.short.last_week_entrees != null
                    ? `${formatFrenchInt(card.short.last_week_entrees)} entrées`
                    : card.short.last_week_screenings != null
                      ? `${formatFrenchInt(card.short.last_week_screenings)} séances`
                      : 'En attente du Tape Report'
                }
              />
              {card.short.last_week_rank != null && (
                <LigneCarte dim libelle="Top 20 du box-office" valeur={`#${card.short.last_week_rank}`} />
              )}
              {card.short.critic_score != null && (
                <LigneCarte dim libelle="Score Critique" valeur={`${card.short.critic_score}/100`} />
              )}
            </>
          )}
        </Carte>
      </div>

      <CaseStickers card={card} />

      <div className={s.actions}>
        {estAlignable && (
          <Key
            variant="alu"
            size="lg"
            block
            disabled={prog.enregistrement || stage === 'transitioning' || playing}
            onClick={() => {
              sound.click(1.04);
              setProgrammerOpen(true);
            }}
            icon={<Clapperboard size={16} strokeWidth={2.4} aria-hidden="true" />}
          >
            {salleProgrammee
              ? `PROGRAMMÉE · ${FR.salle(salleProgrammee.salle).toUpperCase()}`
              : 'PROGRAMMER · PROCHAINE SEMAINE'}
          </Key>
        )}
        <Key
          variant={estAlignable ? 'navy' : 'alu'}
          size="lg"
          block
          onClick={handlePlay}
          disabled={!hasTrailer || stage === 'transitioning' || playing}
          icon={<PlayGlyph />}
        >
          LECTURE
        </Key>
        <div className={s.actionRow}>
          {locked ? (
            <KeyLink variant="navy" className={s.smallKey} to="/swap" icon={<ArrowLeftRight size={14} strokeWidth={2.4} aria-hidden="true" />}>
              {lockedInProgramme ? 'VERROUILLÉE' : 'EN ÉCHANGE'}
            </KeyLink>
          ) : (
            <KeyLink
              variant="navy"
              className={s.smallKey}
              to={`/swap/new?cardId=${card.id}`}
              icon={<ArrowLeftRight size={14} strokeWidth={2.4} aria-hidden="true" />}
            >
              ÉCHANGER
            </KeyLink>
          )}
          <KeyLink
            variant="navy"
            className={s.smallKey}
            to={user?.is_guest ? '/account' : '/me/showcase'}
            icon={<LayoutGrid size={14} strokeWidth={2.4} aria-hidden="true" />}
          >
            VITRINE
          </KeyLink>
          <Key
            variant="dark"
            className={s.smallKey}
            disabled={recyclable.length === 0 || recycling || stage === 'transitioning'}
            onClick={() => {
              setRecycleResult(null);
              setRecycleOpen(true);
            }}
            icon={<Trash2 size={14} strokeWidth={2.4} aria-hidden="true" />}
          >
            {recycling ? 'RECYCLAGE…' : 'RECYCLER'}
          </Key>
        </div>
      </div>

      <ProgrammerSalleSheet
        card={card}
        ouverte={programmerOpen}
        salles={prog.sallesProchaines}
        enregistrement={prog.enregistrement}
        onAssigner={prog.assignerSalle}
        onRetirer={prog.retirerSalle}
        onFermer={() => setProgrammerOpen(false)}
      />

      <RecycleSheet
        open={recycleOpen}
        card={card}
        copies={copies}
        busy={recycling}
        result={recycleResult}
        onConfirm={handleConfirmRecycle}
        onClose={(recycledId, copiesLeftAfter) => {
          setRecycleOpen(false);
          setRecycleResult(null);
          if (!recycledId) return;
          if (recycledId === card.id) {
            navigate('/tapes', { replace: true });
          } else {
            setCopies((list) => list.filter((c) => c.id !== recycledId));
            const updatedCard: CardDetail =
              copiesLeftAfter != null
                ? {
                    ...card,
                    copies_left: copiesLeftAfter,
                    short: { ...card.short, copies_left: copiesLeftAfter },
                  }
                : card;
            if (copiesLeftAfter != null) {
              setCard(updatedCard);
            }
            // Respawn the remaining tape back on the 3D stage after recycling a spare duplicate
            stageRef.current?.scene?.showCassette(userCardToPocTape(updatedCard), {
              direction: 1,
              rarityGlow: glowFor(updatedCard.current_rarity),
            });
          }
        }}
      />
    </div>
  );
}

/* ==========================================================================
   Stickers slapped on the case
   ========================================================================== */

const stickerArtCache = new Map<string, string>();

/** 2D art drawn by the same routine as the 3D case lid, cached as a data URL. */
function stickerArt(id: string, pulledAt?: string): string {
  const key = id === 'first_tape' && pulledAt ? `${id}:${pulledAt.slice(0, 10)}` : id;
  const cached = stickerArtCache.get(key);
  if (cached !== undefined) return cached;
  let url = '';
  try {
    const tex = createSingleStickerTexture(id, null, pulledAt ? { pulledAt } : null) as {
      image?: HTMLCanvasElement;
      dispose?: () => void;
    };
    url = tex.image?.toDataURL('image/png') || '';
    tex.dispose?.();
  } catch {
    url = '';
  }
  stickerArtCache.set(key, url);
  return url;
}

function CaseStickers({ card }: { card: UserCard }) {
  const stickers = caseStickers(card);
  if (!stickers.length) return null;

  return (
    <section className={s.stickers} aria-labelledby="tape-stickers">
      <SectionLabel as="h3" id="tape-stickers">
        STICKERS
      </SectionLabel>
      <Panel className={s.stickerPanel}>
        <ul className={s.stickerList}>
          {stickers.map((st, i) => {
            const art = stickerArt(st.id, card.pulled_at);
            return (
              <li key={`${st.id}-${i}`} className={s.stickerRow}>
                <span className={s.stickerArt} aria-hidden="true">
                  {art && <img src={art} alt="" width={72} height={54} />}
                </span>
                <span className={s.stickerName}>{st.name}</span>
                <span className={s.stickerTags}>
                  {st.poolType === 'seasonal' && <span className={s.stickerSeason}>SEASONAL</span>}
                  <span className={s.stickerRarity} style={{ background: rarityBg(st.rarity), color: rarityFg(st.rarity) }}>
                    {rarityName(st.rarity)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </Panel>
    </section>
  );
}

function PlayGlyph() {
  return (
    <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24">
      <polygon points="6,4 20,12 6,20" fill="currentColor" />
    </svg>
  );
}

/* ==========================================================================
   Recycle sheet (hf-recycler)
   ========================================================================== */

const FAREWELL_SKIP = new Set(['THE', 'A', 'AN', 'MY', 'WHEN', 'HOW', 'WHY', 'POV', 'I', 'THIS', 'THAT', 'WE', 'YOU', 'OF', 'IN', 'ON', 'TO', 'AND', 'IS']);

/** "SO LONG, GOAT." uses the first meaningful word of the title. */
function farewellWord(title: string) {
  const words = title.toUpperCase().split(/[^A-Z0-9']+/).filter(Boolean);
  return words.find((w) => w.length > 1 && !FAREWELL_SKIP.has(w)) || words[0] || 'CASSETTE';
}

function copyLabel(c: UserCard) {
  const stickers = caseStickers(c);
  const extras = [
    c.is_early_pull ? 'UPGRADED' : '',
    c.serial_number ? `No. ${String(c.serial_number).padStart(3, '0')}` : '',
    stickers.length === 1 ? stickers[0].name.toUpperCase() : stickers.length > 1 ? `${stickers.length} STICKERS` : '',
  ].filter(Boolean);
  // "STANDARD" only names a copy that has nothing else to tell it apart.
  const finish = hasFinish(c) || extras.length === 0 ? [finishName(c.holo_variant).toUpperCase()] : [];
  return [...finish, ...extras].join(' · ');
}

/** How the sheet names the copy the player keeps. */
function keptName(c: UserCard) {
  if (hasFinish(c)) return finishName(c.holo_variant);
  const stickers = caseStickers(c);
  if (stickers.length && !c.is_early_pull && !c.serial_number) return stickers.length === 1 ? stickers[0].name : 'stickered';
  return copyLabel(c);
}

function formatMult(ratio: number) {
  return `×${parseFloat(ratio.toFixed(2))}`;
}

interface RecycleSheetProps {
  open: boolean;
  card: UserCard;
  copies: UserCard[];
  busy: boolean;
  result: { id: string; gain: number; before: number; after: number; copiesLeftAfter?: number } | null;
  onConfirm: (selected: UserCard) => Promise<void>;
  /** Called with the recycled card id (and updated copiesLeft if known) when the sheet closes after a recycle. */
  onClose: (recycledId: string | null, copiesLeftAfter?: number) => void;
}

function RecycleSheet({ open, card, copies, busy, result, onConfirm, onClose }: RecycleSheetProps) {
  const titleId = useId();
  const [selectedId, setSelectedId] = useState<string>(card.id);

  /** One option per distinct copy (finish, sticker, number); the viewed copy represents its kind. */
  const options = useMemo(() => {
    const pool = (copies.length ? copies : [card]).filter(
      (c) =>
        !c.locked_by_trade_id &&
        !c.is_recycled &&
        !c.locked_in_top5_week &&
        !c.is_locked_for_trade_or_recycle,
    );
    const byKind = new Map<string, UserCard>();
    pool.forEach((c) => {
      const stickerKey = caseStickers(c)
        .map((m) => m.id)
        .sort()
        .join(',');
      const kind = `${c.holo_variant}|${c.is_early_pull ? 1 : 0}|${c.serial_number ?? ''}|${stickerKey}`;
      if (!byKind.has(kind) || c.id === card.id) byKind.set(kind, c);
    });
    return Array.from(byKind.values()).sort(
      (a, b) => Number(isPlain(b)) - Number(isPlain(a)) || a.recycle_value_shards - b.recycle_value_shards,
    );
  }, [copies, card]);

  useEffect(() => {
    if (!open || result) return;
    setSelectedId(options.some((o) => o.id === card.id) ? card.id : options[0]?.id ?? card.id);
    // Only when the confirmation sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, result]);

  const selected = options.find((o) => o.id === selectedId) || options[0] || card;
  const plainOpt = options.find(isPlain);
  const gain = selected.recycle_value_shards;
  const total = Math.max(1, copies.length);
  const isLost = Boolean(card.is_lost_media || card.short.status === 'lost_media');
  const copiesLeft = selected.copies_left ?? card.copies_left ?? card.short.copies_left ?? null;
  const copiesAfter = copiesLeft !== null ? Math.max(0, copiesLeft - 1) : null;

  // Breakdown derived from the API values of the copies themselves (no client-side multipliers).
  const showCalc = Boolean(plainOpt) && !isLost && (plainOpt?.recycle_value_shards ?? 0) > 0 && !selected.is_early_pull && !selected.serial_number;
  const lostMeta: string[] = [];
  if (hasFinish(selected)) lostMeta.push(`le boîtier ${finishName(selected.holo_variant)}`);
  if (selected.is_early_pull) lostMeta.push('le sticker UPGRADED');
  if (selected.serial_number) lostMeta.push(`le numéro ${String(selected.serial_number).padStart(3, '0')}`);

  const lostStickers = caseStickers(selected);
  const hasFirstTape = lostStickers.some((m) => m.id === 'first_tape');
  const hasDayOne = lostStickers.some((m) => m.id === 'day_one');
  const hasOtherStickers = lostStickers.some((m) => m.id !== 'first_tape' && m.id !== 'day_one');

  // Manifeste §4.6, §14 & §13.2: avertissements de perte du boîtier et des stickers (barème normal sur ARCHIVED)
  const boxWarnings = getLastCopyBoxWarnings(selected, total);
  const warningLines: string[] = [];
  for (const bw of boxWarnings) {
    warningLines.push(bw.line);
  }
  if (isLost) {
    warningLines.push('Film ARCHIVED : recyclage au barème normal × palier de boîtier (ce film ne se drope plus).');
  }
  if (hasFirstTape) warningLines.push('Ce sticker décoratif sera définitivement perdu.');
  if (hasDayOne) warningLines.push('Ce sticker décoratif sera définitivement perdu.');
  if (hasOtherStickers || (!hasFirstTape && !hasDayOne && lostStickers.length > 0)) {
    warningLines.push('Les stickers bonus collés sur cet exemplaire seront définitivement perdus.');
  }
  if (lostMeta.length > 0) {
    const metaText = joinList(lostMeta);
    warningLines.push(`${metaText.charAt(0).toUpperCase() + metaText.slice(1)} sera définitivement perdu.`);
  }
  const kept = isPlain(selected) ? options.find((o) => !isPlain(o)) : undefined;

  const emitLastCopyChoice = (choice: 'confirmed' | 'cancelled') => {
    for (const bw of boxWarnings) {
      const props = {
        choice,
        context: 'recycle',
        slug: bw.slug,
        position: bw.position,
        video_id: selected.video_id,
      };
      trackEvent('box_last_copy_warning', props);
      api.trackBoxEvent('box_last_copy_warning', bw.slug, props);
    }
  };

  const handleDismiss = () => {
    if (!result && boxWarnings.length > 0) {
      emitLastCopyChoice('cancelled');
    }
    onClose(result?.id ?? null, result?.copiesLeftAfter);
  };

  return (
    <Sheet open={open} onClose={handleDismiss} labelledBy={titleId}>
      {result ? (
        <>
          <h2 id={titleId} className={s.sheetTitle}>
            RECYCLÉE
          </h2>
          <LcdPanel className={s.done} role="status">
            <span className={[s.spark, s.sparkA].join(' ')} aria-hidden="true">
              <ShardIcon size={12} />
            </span>
            <span className={[s.spark, s.sparkB].join(' ')} aria-hidden="true">
              <ShardIcon size={12} />
            </span>
            <span className={s.doneGain}>+{result.gain}</span>
            <span className={s.doneLine}>
              BOBINES · {result.before} → {result.after}
            </span>
            <span className={s.doneBye}>
              {isLost ? 'EXEMPLAIRE ARCHIVED RECYCLÉ.' : `AU REVOIR, ${farewellWord(card.short.clean_title)}.`}
            </span>
          </LcdPanel>
          <KeyLink variant="alu" size="lg" block to="/tapes" replace>
            RETOUR À MA VIDÉOTHÈQUE
          </KeyLink>
          <TextLink to="/shop" className={s.shopLink}>
            Utiliser mes Bobines en boutique
          </TextLink>
        </>
      ) : (
        <>
          <h2 id={titleId} className={s.sheetTitle}>
            RECYCLER CETTE CASSETTE ?
          </h2>

          <div className={s.who}>
            <span className={s.mini} style={{ background: rarityBg(card.current_rarity) }} aria-hidden="true">
              <span className={s.miniLabel} style={{ background: labelBg(selected.holo_variant) }} />
              <span className={s.miniWindow} />
            </span>
            <span className={s.whoText}>
              <span className={s.whoTitle}>{card.short.clean_title}</span>
              <span className={s.whoMeta}>
                {rarityName(card.current_rarity).toUpperCase()}
                {isLost ? ' · ARCHIVED' : ''}
                {total > 1 ? ` · TU EN POSSÈDES ${total}` : ''}
              </span>
            </span>
          </div>

          {options.length > 1 && (
            <div role="radiogroup" aria-label="Exemplaire à recycler" className={s.copies}>
              {options.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  role="radio"
                  aria-checked={o.id === selected.id}
                  className={s.copy}
                  onClick={() => {
                    sound.click(1.0);
                    setSelectedId(o.id);
                  }}
                >
                  <span className={s.swatch} style={{ background: labelBg(o.holo_variant) }} aria-hidden="true" />
                  <span className={s.copyText}>
                    <span className={s.copyLabel}>{copyLabel(o)}</span>
                    <span className={s.copyValue}>
                      <ShardIcon size={10} />
                      {o.recycle_value_shards}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <LcdPanel className={s.calc}>
            {showCalc && plainOpt && (
              <>
                <div className={s.calcLine}>
                  <span>BASE {rarityName(card.current_rarity).toUpperCase()}</span>
                  <span>{plainOpt.recycle_value_shards}</span>
                </div>
                <div className={s.calcLine}>
                  <span>{hasFinish(selected) ? `BOÎTIER ${finishName(selected.holo_variant).toUpperCase()}` : 'STANDARD'}</span>
                  <span>{formatMult(gain / plainOpt.recycle_value_shards)}</span>
                </div>
              </>
            )}
            <div className={s.calcTotal}>
              <span>TU REÇOIS</span>
              <span className={s.calcGain}>
                <ShardIcon size={20} />+{gain}
              </span>
            </div>
          </LcdPanel>

          {warningLines.length > 0 && (
            <p role="note" className={s.warn}>
              <TriangleAlert size={18} strokeWidth={2.2} className={s.warnIcon} aria-hidden="true" />
              <span>
                <b>Le boîtier et les stickers bonus seront perdus au recyclage.</b>
              </span>
            </p>
          )}
          {kept && (
            <p role="note" className={s.keep}>
              Tu gardes ton exemplaire {keptName(kept)}.
            </p>
          )}

          <Link to={`/swap/new?cardId=${selected.id}`} className={s.swapInstead} onClick={() => sound.click(1.0)}>
            <span>Proposer un échange à la place</span>
            <ChevronRight size={14} strokeWidth={2.6} aria-hidden="true" />
          </Link>

          <div className={s.sheetKeys}>
            <Key variant="navy" className={s.sheetKey} onClick={handleDismiss}>
              GARDER
            </Key>
            <Key
              variant="alu"
              className={s.sheetKey}
              disabled={busy}
              onClick={() => {
                if (boxWarnings.length > 0) emitLastCopyChoice('confirmed');
                void onConfirm(selected);
              }}
            >
              RECYCLER{' '}
              <span className={s.gainInline}>
                <ShardIcon size={10} />+{gain}
              </span>
            </Key>
          </div>
        </>
      )}
    </Sheet>
  );
}
