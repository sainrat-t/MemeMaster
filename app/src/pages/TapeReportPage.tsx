// Lieu village (B3) : La grande salle
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Flame, Share2, Zap } from 'lucide-react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { normalizeRarity, RARITY_LABELS, userCardToPocTape } from '../api/cardMapper';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import { useApp } from '../context/AppContext';
import { useSemaine } from '../hooks/useSemaine';
import { useTapeReport } from '../hooks/useTapeReport';
import { useVideotheque } from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { RARITIES } from '../poc/catalog.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { sound } from '../poc/sound.js';
import {
  Avatar,
  Bouton,
  Carte,
  CompteurScore,
  Etiquette,
  Feuille,
  formatEntierFr,
  formatMultiFr,
  LieuScreen,
  LigneCarte,
  Replique,
} from '../ui';
import s from './TapeReportPage.module.css';

type EtapeReport = 'jetons' | 'multi' | 'score' | 'duel' | 'classement' | 'collection' | 'recap';

const ORDRE_ETAPES: readonly EtapeReport[] = [
  'jetons',
  'multi',
  'score',
  'duel',
  'classement',
  'collection',
  'recap',
];

const TITRES_ETAPES: Record<EtapeReport, string> = {
  jetons: '1 · JETONS',
  multi: '2 · MULTI',
  score: '3 · SCORE',
  duel: '4 · DUEL',
  classement: '5 · CLASSEMENT',
  collection: '6 · TA COLLECTION',
  recap: 'RÉCAPITULATIF',
};

interface MultiBeat {
  id: string;
  label: string;
  sub?: string;
  valueLabel: string;
  kind: 'add' | 'times' | 'missed';
  addValue: number;
  timesValue: number;
}

/**
 * Compteur à rouleaux animé (billetterie / score).
 */
function useRollingNumber(target: number, durationMs: number, disabled: boolean): number {
  const [shown, setShown] = useState(disabled ? target : 0);
  const prevRef = useRef(disabled ? target : 0);

  useEffect(() => {
    if (disabled || durationMs <= 0) {
      prevRef.current = target;
      setShown(target);
      return;
    }
    const startVal = prevRef.current;
    const startTs = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const p = Math.min(1, (now - startTs) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = startVal + (target - startVal) * eased;
      setShown(val);
      if (p < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
        setShown(target);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [target, durationMs, disabled]);

  return shown;
}

const RARITY_MAP = RARITIES as Record<string, { name: string; code: string; rank: number; glowHex: string }>;

export function TapeReportPage() {
  const { weekKey } = useParams<{ weekKey?: string }>();
  const [searchParams] = useSearchParams();
  const forceDemo = searchParams.get('demo') === '1';
  const navigate = useNavigate();
  const { prefs, showToast, markTapeReportSeen } = useApp();
  const semaine = useSemaine();
  const { semaines, report, duel, estRecord, chargement, erreur } = useTapeReport(weekKey, forceDemo);
  const { cassettes } = useVideotheque();

  const stageRef = useRef<StudioStage3DHandle>(null);
  const reRecordTokenRef = useRef(0);

  const [modeRapide, setModeRapide] = useState(() => Boolean(prefs.fast_mode));
  const [etape, setEtape] = useState<EtapeReport>('jetons');
  const [ticketsVisibles, setTicketsVisibles] = useState(0);
  const [multiVisibles, setMultiVisibles] = useState(0);
  const [secousse, setSecousse] = useState(false);
  const [detailOuvert, setDetailOuvert] = useState(false);

  // État de l'animation 3D RE-RECORD existante pour les montées de rareté (étape 6)
  const [upgradeIdx, setUpgradeIdx] = useState(0);
  const [stage3DReady, setStage3DReady] = useState(false);
  const [reRecordAnimating, setReRecordAnimating] = useState(false);
  const [reRecordBanner, setReRecordBanner] = useState<string>('');
  const [reRecordRarityTone, setReRecordRarityTone] = useState<string>('rare');

  const reduced = Boolean(prefs.reduced_motion);
  const score = report?.lineup_score ?? null;
  const slots = useMemo(() => score?.breakdown?.slots ?? [], [score]);
  const upgrades = useMemo(() => report?.collection_events?.upgrades ?? [], [report]);
  const archives = useMemo(() => report?.collection_events?.archives ?? [], [report]);

  // Liste ordonnée des beats du temps MULTI (combos -> boîtiers -> stickers +multi -> paris ratés -> ×multi en dernier)
  const multiBeats = useMemo<MultiBeat[]>(() => {
    if (!score) return [];
    const beats: MultiBeat[] = [];
    for (const c of score.combos) {
      beats.push({
        id: `combo-${c.code}`,
        label: c.display_name,
        sub: c.detail,
        valueLabel: `+${c.multi_add.toFixed(1).replace('.', ',')}`,
        kind: 'add',
        addValue: c.multi_add,
        timesValue: 1,
      });
    }
    const casesAdd = score.breakdown.case_multi_add;
    if (casesAdd > 0) {
      beats.push({
        id: 'cases-add',
        label: 'Boîtiers spéciaux',
        sub: slots
          .filter((sl) => sl.case_tier > 0 && sl.case_multi_add > 0)
          .map((sl) => sl.case_display_name)
          .join(' · '),
        valueLabel: `+${casesAdd.toFixed(2).replace('.', ',')}`,
        kind: 'add',
        addValue: casesAdd,
        timesValue: 1,
      });
    }
    const timesBeats: MultiBeat[] = [];
    for (const sl of slots) {
      if (sl.case_multi_times > 1) {
        timesBeats.push({
          id: `case-times-${sl.room_number}`,
          label: `Boîtier ${sl.case_display_name}`,
          sub: sl.title,
          valueLabel: `×${sl.case_multi_times.toFixed(1).replace('.', ',')}`,
          kind: 'times',
          addValue: 0,
          timesValue: sl.case_multi_times,
        });
      }
      for (const st of sl.stickers) {
        if (!st.triggered) {
          beats.push({
            id: `st-miss-${sl.room_number}-${st.code}`,
            label: st.name,
            sub: `${sl.title} · ${st.reason}`,
            valueLabel: 'raté',
            kind: 'missed',
            addValue: 0,
            timesValue: 1,
          });
        } else if (st.multi_times > 1) {
          timesBeats.push({
            id: `st-times-${sl.room_number}-${st.code}`,
            label: st.name,
            sub: sl.title,
            valueLabel: `×${st.multi_times.toFixed(1).replace('.', ',')}`,
            kind: 'times',
            addValue: 0,
            timesValue: st.multi_times,
          });
        } else if (st.multi_add > 0) {
          beats.push({
            id: `st-add-${sl.room_number}-${st.code}`,
            label: st.name,
            sub: sl.title,
            valueLabel: `+${st.multi_add.toFixed(2).replace('.', ',')}`,
            kind: 'add',
            addValue: st.multi_add,
            timesValue: 1,
          });
        }
      }
    }
    // ×multi toujours en dernier (M§15)
    return [...beats, ...timesBeats];
  }, [score, slots]);

  // Réinitialise la séquence au changement de semaine
  useEffect(() => {
    setEtape('jetons');
    setTicketsVisibles(0);
    setMultiVisibles(0);
    setUpgradeIdx(0);
    setStage3DReady(false);
    setReRecordAnimating(false);
    setSecousse(false);
  }, [report?.week_key]);

  // Construit le pocTape 3D pour une montée de rareté donnée (depuis l'inventaire réel ou fallback)
  const buildUpgradePocTape = useCallback(
    (up: { film_id: string; title: string; old_rarity: string; new_rarity: string }) => {
      const matched =
        cassettes.find((c) => c.film_id === up.film_id || c.video_id === up.film_id) ||
        cassettes.find((c) => c.short.clean_title.toLowerCase() === up.title.toLowerCase());
      if (matched) {
        return userCardToPocTape(matched);
      }
      const matchedSlot = slots.find(
        (sl) => sl.film_id === up.film_id || sl.title.toLowerCase() === up.title.toLowerCase(),
      );
      return {
        cardId: up.film_id,
        videoId: matchedSlot?.video_id || up.film_id,
        num: '0001',
        title: up.title,
        shortTitle: up.title,
        posterPath: matchedSlot?.poster_path ?? null,
        rarity: normalizeRarity(up.old_rarity),
        holo: 'none',
        earlyFrom: RARITY_LABELS[normalizeRarity(up.old_rarity)]?.code || 'C',
        lost: false,
        stickers: [],
      };
    },
    [cassettes, slots],
  );

  const activeUpgrade = etape === 'collection' ? upgrades[upgradeIdx] ?? null : null;

  // Déclenche la vraie animation 3D RE-RECORD (StudioScene.playReRecordAnimation) à l'étape 6
  useEffect(() => {
    if (etape !== 'collection' || !stage3DReady || !activeUpgrade) return;
    const scene = stageRef.current?.scene;
    if (!scene) return;

    const token = ++reRecordTokenRef.current;
    const fromId = normalizeRarity(activeUpgrade.old_rarity);
    const toId = normalizeRarity(activeUpgrade.new_rarity);
    const fromMeta = RARITY_MAP[fromId] || RARITY_MAP.common;
    const toMeta = RARITY_MAP[toId] || RARITY_MAP.rare;
    const pocTape = buildUpgradePocTape(activeUpgrade);

    setReRecordAnimating(true);
    setReRecordBanner(`RE-RECORD · ${fromMeta.name}`);
    setReRecordRarityTone(fromId);

    void scene
      .playReRecordAnimation({
        tape: pocTape,
        fromRarity: fromId,
        toRarity: toId,
        earlyFrom: fromMeta.code,
        fastMode: modeRapide,
        reducedMotion: reduced,
        onRecClick: () => sound.recClick(),
        onPassStart: ({ passIndex, toRarity: passTo }) => {
          if (reRecordTokenRef.current !== token) return;
          const pm = RARITY_MAP[passTo] || toMeta;
          sound.reRecordPass(passIndex, pm.rank);
        },
        onPassReveal: ({ rank }) => {
          if (reRecordTokenRef.current !== token) return;
          sound.cassetteReveal(rank);
        },
        onStampSlap: () => {
          if (reRecordTokenRef.current !== token) return;
          sound.stampSlap('upgraded');
        },
        onStageChange: ({ stage, banner }) => {
          if (reRecordTokenRef.current !== token) return;
          setReRecordBanner(banner);
          setReRecordRarityTone(stage === 'old' ? fromId : toId);
        },
      })
      .then((res) => {
        if (reRecordTokenRef.current !== token || res?.cancelled) return;
        setReRecordAnimating(false);
      });

    return () => {
      reRecordTokenRef.current += 1;
      scene.skipActiveTapeReport();
    };
  }, [etape, stage3DReady, activeUpgrade, buildUpgradePocTape, modeRapide, reduced]);

  const handleStage3DReady = useCallback((_scene: StudioScene) => {
    setStage3DReady(true);
  }, []);

  // Marque le Tape Report comme vu dès l'entrée dans le récap
  useEffect(() => {
    if (etape === 'recap' && report?.published) {
      void markTapeReportSeen(report.published_at ?? null);
    }
  }, [etape, report?.published, report?.published_at, markTapeReportSeen]);

  // Cadence animée pour Étape 1 : impression ticket par ticket
  useEffect(() => {
    if (etape !== 'jetons' || !report?.published || slots.length === 0) return;
    if (ticketsVisibles >= slots.length) return;
    const delay = reduced ? 60 : modeRapide ? 180 : 520;
    const t = window.setTimeout(() => {
      setTicketsVisibles((prev) => {
        const next = Math.min(slots.length, prev + 1);
        sound.click(0.95 + next * 0.05);
        return next;
      });
    }, delay);
    return () => window.clearTimeout(t);
  }, [etape, report?.published, slots.length, ticketsVisibles, modeRapide, reduced]);

  // Cadence animée pour Étape 2 : allumage lettres de marquise + secousse sur ×multi
  useEffect(() => {
    if (etape !== 'multi' || !report?.published || multiBeats.length === 0) return;
    if (multiVisibles >= multiBeats.length) return;
    const delay = reduced ? 60 : modeRapide ? 170 : 480;
    const t = window.setTimeout(() => {
      setMultiVisibles((prev) => {
        const next = Math.min(multiBeats.length, prev + 1);
        const beat = multiBeats[next - 1];
        if (beat?.kind === 'times') {
          sound.revealChord(5, true);
          if (!reduced) {
            setSecousse(true);
            window.setTimeout(() => setSecousse(false), 380);
          }
        } else if (beat?.kind === 'add') {
          sound.click(1.05 + next * 0.04);
        } else {
          sound.click(0.75);
        }
        return next;
      });
    }, delay);
    return () => window.clearTimeout(t);
  }, [etape, report?.published, multiBeats, multiVisibles, modeRapide, reduced]);

  // Impact sonore à l'entrée du temps SCORE
  useEffect(() => {
    if (etape === 'score' && score) {
      sound.revealChord(estRecord || duel?.outcome === 'win' ? 6 : 4, estRecord);
      if (!reduced) {
        setSecousse(true);
        const t = window.setTimeout(() => setSecousse(false), 380);
        return () => window.clearTimeout(t);
      }
    }
  }, [etape, score, estRecord, duel?.outcome, reduced]);

  const jetonsCourants = useMemo(() => {
    if (!score) return 0;
    if (etape !== 'jetons') return score.total_chips;
    return slots.slice(0, ticketsVisibles).reduce((acc, sl) => acc + sl.slot_total_chips, 0);
  }, [score, etape, slots, ticketsVisibles]);

  const multiCourant = useMemo(() => {
    if (!score) return 1;
    if (etape === 'jetons') return 1;
    if (etape !== 'multi') return score.total_multi;
    let base = 1;
    let times = 1;
    for (const beat of multiBeats.slice(0, multiVisibles)) {
      if (beat.kind === 'add') base += beat.addValue;
      if (beat.kind === 'times') times *= beat.timesValue;
    }
    return Number((base * times).toFixed(2));
  }, [score, etape, multiBeats, multiVisibles]);

  const jetonsAffiches = useRollingNumber(jetonsCourants, modeRapide ? 150 : 380, reduced);
  const scoreAffiche = useRollingNumber(
    etape === 'score' || etape === 'recap' ? (score?.final_score ?? 0) : 0,
    modeRapide ? 240 : 720,
    reduced,
  );

  const pelliculeEnFeu = Boolean(
    !reduced && (etape === 'score' || etape === 'recap') && (estRecord || duel?.outcome === 'win'),
  );

  const indexEtape = ORDRE_ETAPES.indexOf(etape);

  const passerEtapeSuivante = () => {
    sound.click(1.06);
    if (etape === 'jetons' && ticketsVisibles < slots.length) {
      setTicketsVisibles(slots.length);
      return;
    }
    if (etape === 'multi' && multiVisibles < multiBeats.length) {
      setMultiVisibles(multiBeats.length);
      return;
    }
    if (etape === 'collection' && upgrades.length > 0) {
      if (reRecordAnimating) {
        stageRef.current?.scene?.skipActiveTapeReport();
        setReRecordAnimating(false);
        return;
      }
      if (upgradeIdx + 1 < upgrades.length) {
        setUpgradeIdx((prev) => prev + 1);
        return;
      }
    }
    const next = ORDRE_ETAPES[Math.min(ORDRE_ETAPES.length - 1, indexEtape + 1)];
    if (next === 'collection') {
      setUpgradeIdx(0);
      setStage3DReady(false);
    }
    setEtape(next);
  };

  const skipAll = () => {
    sound.click(1.1);
    reRecordTokenRef.current += 1;
    stageRef.current?.scene?.skipActiveTapeReport();
    setReRecordAnimating(false);
    setTicketsVisibles(slots.length);
    setMultiVisibles(multiBeats.length);
    setEtape('recap');
  };

  const partagerRecap = async () => {
    if (!score || !report?.week_key) return;
    sound.click(1.05);
    const lignes = [
      `filmarena · Tape Report ${report.week_key}`,
      `Ma programmation : ${formatEntierFr(score.final_score)} pts (${formatEntierFr(score.total_chips)} jetons × ${formatMultiFr(score.total_multi)})`,
      score.percentile_rank != null ? `Box-Office Hebdo : Top ${score.percentile_rank} %` : null,
      duel ? `Duel contre @${duel.opponent_handle} : ${duel.outcome === 'win' ? 'Victoire' : duel.outcome === 'draw' ? 'Nul' : 'Défaite'}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (navigator.share) {
        await navigator.share({ title: `filmarena · Tape Report ${report.week_key}`, text: lignes });
      } else {
        await navigator.clipboard.writeText(lignes);
        showToast('Récapitulatif copié');
      }
    } catch {
      showToast('Partage annulé');
    }
  };

  // État étanche d'attente avant publication
  if (!chargement && (!report || !report.published)) {
    return (
      <LieuScreen
        sombre
        titre={CATEGORIES.tapeReport}
        onRetour={() => navigate('/')}
        panneau={
          <>
            <Carte categorie="EN ATTENTE DE PUBLICATION">
              <LigneCarte
                libelle={semaine.libelleTapeReport}
                sousTexte={report?.message || FR.enAttenteReport}
                valeur={<Etiquette ton="accent">{semaine.compteAReboursTapeReport}</Etiquette>}
              />
            </Carte>
            <Replique
              qui={REPLIQUES.tapeReportAttente.qui}
              texte={REPLIQUES.tapeReportAttente.texte}
            />
            <Bouton variante="principal" plein to="/programme">
              Voir ma programmation
            </Bouton>
          </>
        }
      />
    );
  }

  // Scène de la grande salle (100 % pilotée par props/état calculé ; 3D RE-RECORD sur montées de rareté)
  const sceneGrandeSalle = (
    <div className={`${s.grandeSalle}${secousse ? ` ${s.grandeSalleSecousse}` : ''}`}>
      {etape === 'collection' && activeUpgrade ? (
        <div
          className={s.stageReRecord}
          onClick={() => {
            if (reRecordAnimating) {
              stageRef.current?.scene?.skipActiveTapeReport();
              setReRecordAnimating(false);
            }
          }}
        >
          <StudioStage3D
            ref={stageRef}
            height="clamp(250px, 36dvh, 330px)"
            reducedMotion={reduced}
            onReady={handleStage3DReady}
          />
          <div className={s.reRecordOverlay} aria-live="polite">
            <span
              className={s.reRecordBanniere}
              style={{ color: `var(--rarity-${reRecordRarityTone}, var(--gold))` }}
            >
              {reRecordBanner || `${activeUpgrade.old_rarity} → ${activeUpgrade.new_rarity}`}
            </span>
            <span className={s.reRecordCompteur}>
              {upgradeIdx + 1}/{upgrades.length}
            </span>
          </div>
        </div>
      ) : (
        <div className={`${s.ecranCinema}${pelliculeEnFeu ? ` ${s.ecranCinemaFeu}` : ''}`}>
        <div className={s.ampoules} aria-hidden="true">
          {Array.from({ length: 11 }).map((_, idx) => (
            <span
              key={idx}
              className={`${s.ampoule}${
                etape === 'score' || etape === 'recap' || idx <= (etape === 'multi' ? multiVisibles * 2 : ticketsVisibles * 2)
                  ? ` ${s.ampouleAllumee}`
                  : ''
              }`}
            />
          ))}
        </div>

        <div className={s.ecranKicker}>
          {TITRES_ETAPES[etape]} {report?.week_key ? `· ${report.week_key}` : ''}
        </div>

        {etape === 'jetons' && (
          <>
            <div className={s.ecranChiffre}>{formatEntierFr(jetonsAffiches)}</div>
            <div className={s.ecranSousLigne}>JETONS DE BILLETTERIE</div>
          </>
        )}

        {etape === 'multi' && (
          <>
            <div className={s.ecranChiffre}>{formatMultiFr(multiCourant)}</div>
            <div className={s.ecranSousLigne}>{formatEntierFr(score?.total_chips ?? 0)} JETONS</div>
          </>
        )}

        {(etape === 'score' || etape === 'recap') && score && (
          <>
            <div className={`${s.ecranChiffre} ${s.ecranChiffreChoc}`}>
              {formatEntierFr(scoreAffiche)}
            </div>
            <div className={s.ecranSousLigne}>
              {formatEntierFr(score.total_chips)} JETONS × {formatMultiFr(score.total_multi)}
              {pelliculeEnFeu ? ' · RECORD / VICTOIRE' : ''}
            </div>
          </>
        )}

        {etape === 'duel' && (
          <>
            <div className={s.ecranChiffre}>
              {duel?.outcome === 'win'
                ? 'VICTOIRE'
                : duel?.outcome === 'draw'
                  ? 'NUL'
                  : duel?.outcome === 'loss'
                    ? 'DÉFAITE'
                    : 'DUEL'}
            </div>
            <div className={s.ecranSousLigne}>
              {duel ? `Contre @${duel.opponent_handle}` : 'Hors Ciné-Club cette semaine'}
            </div>
          </>
        )}

        {etape === 'classement' && (
          <>
            <div className={s.ecranChiffre}>
              {score?.percentile_rank != null ? `TOP ${score.percentile_rank} %` : 'HORS PERCENTILE'}
            </div>
            <div className={s.ecranSousLigne}>BOX-OFFICE HEBDO</div>
          </>
        )}

        {etape === 'collection' && (
          <>
            <div className={s.ecranChiffre}>
              {upgrades.length + archives.length > 0 ? `${upgrades.length} ↑ · ${archives.length} ⏹` : 'STABLE'}
            </div>
            <div className={s.ecranSousLigne}>MONTÉES &amp; ARCHIVAGES</div>
          </>
        )}

        {pelliculeEnFeu && <div className={s.pelliculeFlammes} aria-hidden="true" />}
        </div>
      )}

      {/* Progression sur les 6 temps nommés */}
      <div className={s.etapesBarre} aria-label={`Étape ${Math.min(6, indexEtape + 1)} sur 6`}>
        {ORDRE_ETAPES.slice(0, 6).map((stepKey, idx) => (
          <span
            key={stepKey}
            className={`${s.etapeSegment}${
              idx < indexEtape
                ? ` ${s.etapeSegmentFait}`
                : idx === indexEtape
                  ? ` ${s.etapeSegmentActif}`
                  : ''
            }`}
          />
        ))}
      </div>
    </div>
  );

  return (
    <LieuScreen
      sombre
      titre={CATEGORIES.tapeReport}
      onRetour={() => navigate('/')}
      actionEntete={
        <div className={s.enteteControles}>
          <Bouton
            variante="secondaire"
            compact
            ariaLabel={FR.modeRapide}
            onClick={() => {
              sound.click(1.0);
              setModeRapide((v) => !v);
            }}
          >
            <Zap size={13} aria-hidden="true" />
            {modeRapide ? '×2' : '×1'}
          </Bouton>

          {etape !== 'recap' ? (
            <Bouton variante="fantome" compact onClick={skipAll}>
              <FastForward size={13} aria-hidden="true" />
              {FR.skipAll}
            </Bouton>
          ) : semaines.length > 1 ? (
            <select
              aria-label="Choisir une semaine"
              className={s.selectSemaine}
              value={report?.week_key || ''}
              onChange={(e) => {
                if (e.target.value) navigate(`/tape-report/${e.target.value}`);
              }}
            >
              {semaines.map((w) => (
                <option key={w.week_key} value={w.week_key}>
                  {w.week_key}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      }
      scene={!chargement && score ? sceneGrandeSalle : undefined}
      panneau={
        chargement ? (
          <Carte categorie={CATEGORIES.tapeReport}>
            <LigneCarte dim libelle="Ouverture de la grande salle…" />
          </Carte>
        ) : erreur ? (
          <Carte categorie="ERREUR">
            <LigneCarte libelle={erreur} />
          </Carte>
        ) : !score ? (
          <Carte categorie={CATEGORIES.tapeReport}>
            <LigneCarte libelle="Tu n’avais pas de programmation verrouillée pour cette semaine." />
            <Bouton variante="principal" plein to="/programme">
              Composer ma prochaine programmation
            </Bouton>
          </Carte>
        ) : (
          <>
            {(report?.recalc_count || 0) > 0 && (
              <Carte categorie="CORRECTION OFFICIELLE">
                <LigneCarte
                  libelle={`Recalculé ${report?.recalc_count} fois après correction du box-office.`}
                />
              </Carte>
            )}

            {/* 1 · JETONS (tickets de caisse imprimés film par film) */}
            {etape === 'jetons' && (
              <>
                <Carte
                  categorie={CATEGORIES.jetons}
                  action={<Etiquette ton="accent">{ticketsVisibles}/{slots.length} films</Etiquette>}
                >
                  {slots.slice(0, ticketsVisibles).map((sl) => (
                    <div key={sl.room_number} className={s.ticket}>
                      <div className={s.ticketEntete}>
                        <span>
                          SALLE {sl.room_number} · {sl.title}
                        </span>
                        <span>+{formatEntierFr(sl.slot_total_chips)}</span>
                      </div>
                      <div className={s.ticketMeta}>
                        {sl.metric_value != null
                          ? `${formatEntierFr(sl.metric_value)} ${score.metric_used === 'seances' ? 'séances' : 'entrées'}`
                          : 'Hors classement'}
                        {sl.rank != null ? ` · Top 20 du box-office #${sl.rank}` : ''}
                      </div>
                      <div className={s.ticketLigne}>
                        <span>Palier +{sl.metric_chips}{sl.top20_chips > 0 ? ` · Top 20 +${sl.top20_chips}` : ''}{sl.echo_chips > 0 ? ` · Écho +${sl.echo_chips}` : ''}</span>
                        <span>{sl.is_dead ? '0 pt' : 'OK'}</span>
                      </div>
                    </div>
                  ))}
                </Carte>

                <Bouton variante="principal" plein onClick={passerEtapeSuivante}>
                  {ticketsVisibles < slots.length ? 'IMPRIMER TOUS LES TICKETS' : 'PASSER AU MULTI ›'}
                </Bouton>
              </>
            )}

            {/* 2 · MULTI (lettres de marquise + secousse sur ×multi) */}
            {etape === 'multi' && (
              <>
                <Carte
                  categorie={CATEGORIES.multi}
                  action={<Etiquette ton="or">{formatMultiFr(multiCourant)}</Etiquette>}
                >
                  {multiBeats.slice(0, multiVisibles).map((beat) => (
                    <div
                      key={beat.id}
                      className={`${s.marquiseLigne}${
                        beat.kind === 'times'
                          ? ` ${s.marquiseLigneTimes}`
                          : beat.kind === 'missed'
                            ? ` ${s.marquiseLigneRate}`
                            : ''
                      }`}
                    >
                      <span>
                        <strong>{beat.label}</strong>
                        {beat.sub ? (
                          <small style={{ display: 'block', opacity: 0.74, fontSize: '11.5px' }}>
                            {beat.sub}
                          </small>
                        ) : null}
                      </span>
                      <strong>{beat.valueLabel}</strong>
                    </div>
                  ))}
                  {multiBeats.length === 0 && (
                    <LigneCarte dim libelle="Multi de base ×1,00" />
                  )}
                </Carte>

                <Bouton variante="principal" plein onClick={passerEtapeSuivante}>
                  {multiVisibles < multiBeats.length ? 'ALLUMER LA MARQUISE' : 'CHOC FINAL : SCORE ›'}
                </Bouton>
              </>
            )}

            {/* 3 · SCORE (choc Jetons × Multi + pellicule qui brûle) */}
            {etape === 'score' && (
              <>
                <CompteurScore
                  mode="formule"
                  jetons={score.total_chips}
                  multi={score.total_multi}
                  score={score.final_score}
                  marquise
                />
                {pelliculeEnFeu && (
                  <Replique
                    qui={REPLIQUES.tapeReportRecord.qui}
                    texte={REPLIQUES.tapeReportRecord.texte}
                    action={<Flame size={18} aria-hidden="true" />}
                  />
                )}
                <Bouton variante="principal" plein onClick={passerEtapeSuivante}>
                  VOIR LE DUEL ›
                </Bouton>
              </>
            )}

            {/* 4 · DUEL */}
            {etape === 'duel' && (
              <>
                <Carte
                  categorie={CATEGORIES.duel}
                  action={
                    duel ? (
                      <Etiquette
                        ton={
                          duel.outcome === 'win'
                            ? 'succes'
                            : duel.outcome === 'draw'
                              ? 'or'
                              : 'danger'
                        }
                      >
                        {duel.outcome === 'win'
                          ? FR.duel.victoire
                          : duel.outcome === 'draw'
                            ? FR.duel.nul
                            : FR.duel.defaite}
                      </Etiquette>
                    ) : null
                  }
                >
                  {duel ? (
                    <>
                      <LigneCarte
                        libelle={
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <Avatar playerId="me" pseudo="Toi" taille="sm" />
                            Toi
                          </span>
                        }
                        valeur={`${formatEntierFr(score.final_score)} pts`}
                      />
                      <LigneCarte
                        libelle={
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                            <Avatar playerId={duel.opponent_player_id} pseudo={duel.opponent_handle} taille="sm" />
                            @{duel.opponent_handle}
                          </span>
                        }
                        valeur={
                          duel.opponent_score != null ? `${formatEntierFr(duel.opponent_score)} pts` : '—'
                        }
                      />
                    </>
                  ) : (
                    <LigneCarte dim libelle="Rejoins un Ciné-Club pour jouer des duels hebdo." />
                  )}
                </Carte>

                <Bouton variante="principal" plein onClick={passerEtapeSuivante}>
                  VOIR LE CLASSEMENT ›
                </Bouton>
              </>
            )}

            {/* 5 · CLASSEMENT */}
            {etape === 'classement' && (
              <>
                <Carte
                  categorie={CATEGORIES.classement}
                  action={
                    score.percentile_rank != null ? (
                      <Etiquette ton="or">Top {score.percentile_rank} %</Etiquette>
                    ) : null
                  }
                >
                  <LigneCarte
                    libelle="Box-Office Hebdo"
                    valeur={
                      score.rank_position != null && score.active_players_count != null
                        ? `#${score.rank_position} / ${score.active_players_count}`
                        : score.is_auto_renewed
                          ? 'Reconduite auto'
                          : '—'
                    }
                    sousTexte={
                      score.is_auto_renewed
                        ? 'Les programmations reconduites automatiquement n’entrent pas dans les percentiles.'
                        : 'Classement hebdomadaire remis à zéro chaque mercredi.'
                    }
                  />
                </Carte>

                <Bouton variante="principal" plein onClick={passerEtapeSuivante}>
                  VOIR TA COLLECTION ›
                </Bouton>
              </>
            )}

            {/* 6 · TA COLLECTION (RE-RECORD montées + SAVE archivages) */}
            {etape === 'collection' && (
              <>
                <Carte categorie={CATEGORIES.collection}>
                  {upgrades.map((up) => (
                    <div key={up.film_id} className={s.bandeReRecord}>
                      <LigneCarte
                        libelle={`RE-RECORD · ${up.title}`}
                        valeur={`${up.old_rarity} → ${up.new_rarity}`}
                      />
                      <LigneCarte
                        dim
                        libelle={up.upgraded_label || `UPGRADED — was ${up.old_rarity}`}
                        valeur={`Top 20 #${up.rank}`}
                      />
                    </div>
                  ))}

                  {archives.map((ar) => (
                    <div key={ar.film_id} className={s.bandeArchive}>
                      <LigneCarte
                        libelle={`SAVE · ${ar.title}`}
                        valeur={<Etiquette ton="danger">ARCHIVED</Etiquette>}
                      />
                      <LigneCarte
                        dim
                        libelle={ar.label || `${FR.collection.derniereSeance} ${ar.last_showing_date}`}
                        valeur={
                          ar.career_stats?.weeks_in_theaters
                            ? `${ar.career_stats.weeks_in_theaters} sem.`
                            : undefined
                        }
                      />
                    </div>
                  ))}

                  {upgrades.length === 0 && archives.length === 0 && (
                    <LigneCarte dim libelle="Aucune montée de rareté ni archivage cette semaine." />
                  )}
                </Carte>

                <Bouton variante="principal" plein onClick={passerEtapeSuivante}>
                  {upgrades.length > 0 && reRecordAnimating
                    ? 'TERMINER L’ANIMATION'
                    : upgrades.length > 0 && upgradeIdx + 1 < upgrades.length
                      ? `MONTÉE SUIVANTE (${upgradeIdx + 2}/${upgrades.length}) ›`
                      : 'VOIR LE RÉCAPITULATIF ›'}
                </Bouton>
              </>
            )}

            {/* 7 · RÉCAPITULATIF (4 catégories dans l'ordre exact wireframe v3) */}
            {etape === 'recap' && (
              <>
                <Carte categorie={CATEGORIES.score}>
                  <LigneCarte
                    libelle={FR.maProgrammation}
                    sousTexte={`${formatEntierFr(score.total_chips)} jetons × ${formatMultiFr(score.total_multi)}`}
                    valeur={formatEntierFr(score.final_score)}
                  />
                </Carte>

                <Carte categorie={CATEGORIES.duel}>
                  {duel ? (
                    <LigneCarte
                      libelle={`Contre @${duel.opponent_handle} · ${duel.opponent_score != null ? formatEntierFr(duel.opponent_score) : '—'}`}
                      valeur={
                        duel.outcome === 'win'
                          ? FR.duel.victoire
                          : duel.outcome === 'draw'
                            ? FR.duel.nul
                            : FR.duel.defaite
                      }
                    />
                  ) : (
                    <LigneCarte dim libelle="Pas de duel cette semaine" />
                  )}
                </Carte>

                <Carte categorie={CATEGORIES.classement}>
                  <LigneCarte
                    libelle="Box-Office Hebdo"
                    valeur={score.percentile_rank != null ? `Top ${score.percentile_rank} %` : '—'}
                  />
                </Carte>

                <Carte categorie={CATEGORIES.collection}>
                  {upgrades.map((up) => (
                    <LigneCarte
                      key={up.film_id}
                      libelle={up.title}
                      valeur={`${up.old_rarity} → ${up.new_rarity}`}
                    />
                  ))}
                  {archives.length > 0 && (
                    <LigneCarte
                      libelle={`${archives.length} film${archives.length > 1 ? 's' : ''} ARCHIVED`}
                      valeur="DERNIÈRE SÉANCE"
                    />
                  )}
                  {upgrades.length === 0 && archives.length === 0 && (
                    <LigneCarte dim libelle="Aucun changement dans ta collection." />
                  )}
                </Carte>

                <div className={s.actionsLigne}>
                  <Bouton
                    variante="fantome"
                    onClick={() => {
                      sound.click(1.0);
                      setDetailOuvert(true);
                    }}
                  >
                    {FR.detail}
                  </Bouton>
                  <Bouton variante="principal" onClick={() => void partagerRecap()}>
                    <Share2 size={14} aria-hidden="true" />
                    {FR.partager}
                  </Bouton>
                </div>

                <Bouton variante="secondaire" plein to="/">
                  RETOUR ACCUEIL
                </Bouton>
              </>
            )}

            {/* Feuille d'audit ligne par ligne (barème versionné, salles 1..5, stickers & Lama) */}
            <Feuille
              ouverte={detailOuvert}
              titre={`DÉTAIL · ${report?.week_key || ''}`}
              onFermer={() => setDetailOuvert(false)}
            >
              <Carte categorie="BARÈME">
                <LigneCarte libelle="Version" valeur={score.config_version} />
                <LigneCarte
                  libelle="Mesure"
                  valeur={score.metric_used === 'seances' ? 'Séances' : 'Entrées'}
                />
                <LigneCarte
                  libelle="Formule"
                  valeur={`${formatEntierFr(score.total_chips)} × ${formatMultiFr(score.total_multi)} = ${formatEntierFr(score.final_score)}`}
                />
              </Carte>

              {score.combos.length > 0 && (
                <Carte categorie="COMBOS">
                  {score.combos.map((c) => (
                    <LigneCarte
                      key={c.code}
                      libelle={c.display_name}
                      sousTexte={c.detail}
                      valeur={`+${c.multi_add.toFixed(1).replace('.', ',')}`}
                    />
                  ))}
                </Carte>
              )}

              {slots.map((sl) => (
                <Carte
                  key={sl.room_number}
                  categorie={`SALLE ${sl.room_number} · ${sl.title}`}
                  action={<Etiquette ton="accent">+{sl.slot_total_chips} jetons</Etiquette>}
                >
                  <LigneCarte
                    libelle={sl.metric_value != null ? `${formatEntierFr(sl.metric_value)} ${score.metric_used === 'seances' ? 'séances' : 'entrées'}` : 'Hors classement'}
                    valeur={`+${sl.metric_chips}`}
                  />
                  {sl.top20_chips > 0 && (
                    <LigneCarte libelle={`Top 20 du box-office (#${sl.rank})`} valeur={`+${sl.top20_chips}`} />
                  )}
                  {sl.echo_chips > 0 && <LigneCarte libelle="Écho" valeur={`+${sl.echo_chips}`} />}
                  {sl.case_tier > 0 && (
                    <LigneCarte
                      libelle={`Boîtier ${sl.case_display_name}`}
                      valeur={
                        sl.case_multi_times > 1
                          ? `×${sl.case_multi_times}`
                          : `+${sl.case_multi_add.toFixed(1).replace('.', ',')}`
                      }
                    />
                  )}
                  {sl.stickers.map((st) => (
                    <LigneCarte
                      key={`${sl.room_number}-${st.code}`}
                      dim={!st.triggered}
                      libelle={st.copied_name ? `${st.name} (copie ${st.copied_name})` : st.name}
                      sousTexte={st.reason}
                      valeur={
                        !st.triggered
                          ? 'raté'
                          : st.multi_times > 1
                            ? `×${st.multi_times}`
                            : st.multi_add > 0
                              ? `+${st.multi_add}`
                              : st.chips_add > 0
                                ? `+${st.chips_add} jetons`
                                : 'OK'
                      }
                    />
                  ))}
                </Carte>
              ))}
            </Feuille>
          </>
        )
      }
    />
  );
}
