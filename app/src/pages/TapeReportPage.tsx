/**
 * Tape Report : la séance (components/rapport/Spectacle), puis les cassettes qui changent en 3D, puis le bilan.
 * Un rapport déjà vu s'ouvre sur le bilan.
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FastForward, Zap } from 'lucide-react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { normalizeRarity, userCardToPocTape } from '../api/cardMapper';
import { Bilan, CassettesChangees } from '../components/rapport/Bilan';
import { Spectacle } from '../components/rapport/Spectacle';
import { StudioStage3D, type StudioStage3DHandle } from '../components/StudioStage3D';
import { useApp } from '../context/AppContext';
import { useSemaine } from '../hooks/useSemaine';
import { useTapeReport } from '../hooks/useTapeReport';
import { useVideotheque } from '../hooks/useVideotheque';
import { sharePngBlob } from '../native/share';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { RARITIES } from '../poc/catalog.js';
import { formatFrenchStampDate, resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import type { StudioScene } from '../poc/scene/StudioScene.js';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, LigneCarte, Replique } from '../ui';
import s from './TapeReportPage.module.css';

type Etape = 'spectacle' | 'collection' | 'bilan';

const semaineFr = (cle?: string | null) => (cle ? `Semaine ${Number(cle.split('-W')[1])}` : 'Tape Report');

const RARITY_MAP = RARITIES as Record<string, { name: string; code: string; rank: number; glowHex: string }>;

const jourMois = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });

export function TapeReportPage() {
  const { weekKey } = useParams<{ weekKey?: string }>();
  const [searchParams] = useSearchParams();
  const forceDemo = searchParams.get('demo') === '1';
  const navigate = useNavigate();
  const location = useLocation();
  const retour = (location.state as { retour?: string } | null)?.retour ?? '/';
  const { user, prefs, markTapeReportSeen, showToast } = useApp();
  const semaine = useSemaine();
  const sansProgrammation = forceDemo && searchParams.get('sans') === 'programmation';
  const { semaines, report, clubs, record, chargement, erreur, exporterImagePartage } = useTapeReport(
    weekKey,
    forceDemo,
    sansProgrammation,
  );
  const { cassettes } = useVideotheque();

  const stageRef = useRef<StudioStage3DHandle>(null);
  const reRecordTokenRef = useRef(0);

  const [modeRapide, setModeRapide] = useState(() => Boolean(prefs.fast_mode));
  const [etape, setEtape] = useState<Etape | null>(null);
  const [partageEnCours, setPartageEnCours] = useState(false);

  // État de l'enchaînement 3D plein écran : montées de rareté + archivages (étape 6)
  const [collectionIdx, setCollectionIdx] = useState(0);
  const [stage3DReady, setStage3DReady] = useState(false);
  const [collectionAnimating, setCollectionAnimating] = useState(false);
  const [collectionBanner, setCollectionBanner] = useState<string>('');
  const [collectionTone, setCollectionTone] = useState<string>('gold');

  const reduced = Boolean(prefs.reduced_motion);
  const score = report?.lineup_score ?? null;
  const slots = useMemo(() => score?.breakdown?.slots ?? [], [score]);
  const upgrades = useMemo(() => report?.collection_events?.upgrades ?? [], [report]);
  const archives = useMemo(() => report?.collection_events?.archives ?? [], [report]);

  // File unifiée d'animations 3D plein écran : montées de rareté puis archivages
  const collectionQueue = useMemo(
    () => [
      ...upgrades.map((up) => ({
        kind: 'upgrade' as const,
        key: `up-${up.film_id}`,
        filmId: up.film_id,
        title: up.title,
        oldRarity: up.old_rarity,
        newRarity: up.new_rarity,
        subtitle: `${up.rank === 1 ? '1er' : `${up.rank}e`} du box-office`,
      })),
      ...archives.map((ar) => ({
        kind: 'archive' as const,
        key: `ar-${ar.film_id}`,
        filmId: ar.film_id,
        title: ar.title,
        lastShowingDate: ar.last_showing_date,
        label: ar.label,
        subtitle: ar.career_stats?.weeks_in_theaters
          ? `${ar.career_stats.weeks_in_theaters} sem. en salle${ar.career_stats.best_rank ? ` · ${ar.career_stats.best_rank === 1 ? '1er' : `${ar.career_stats.best_rank}e`} au mieux` : ''}`
          : '',
      })),
    ],
    [upgrades, archives],
  );

  // Un rapport jamais vu se joue, un rapport déjà vu s'ouvre sur le bilan. Lu avant de le marquer comme vu.
  const ouvert = useRef<string | null>(null);
  useEffect(() => {
    if (!report?.published || !report.week_key || (!user && !forceDemo) || ouvert.current === report.week_key) return;
    ouvert.current = report.week_key;
    const vu = Date.parse(user?.last_tape_report_seen_at ?? '') || 0;
    const publie = Date.parse(report.published_at ?? '') || 0;
    setEtape(forceDemo || vu < publie ? 'spectacle' : 'bilan');
    setCollectionIdx(0);
    setStage3DReady(false);
    setCollectionAnimating(false);
    if (!forceDemo) void markTapeReportSeen(report.published_at ?? null);
  }, [report, user, forceDemo, markTapeReportSeen]);

  // Construit le pocTape 3D depuis l'inventaire réel (ou repli depuis le breakdown)
  const buildCollectionPocTape = useCallback(
    (filmId: string, title: string, fallbackRarity = 'common') => {
      const matched =
        cassettes.find((c) => c.film_id === filmId || c.video_id === filmId) ||
        cassettes.find((c) => c.short.clean_title.toLowerCase() === title.toLowerCase());
      if (matched) {
        return userCardToPocTape(matched);
      }
      const matchedSlot = slots.find(
        (sl) => sl.film_id === filmId || sl.title.toLowerCase() === title.toLowerCase(),
      );
      return {
        cardId: filmId,
        videoId: matchedSlot?.video_id || filmId,
        num: '0001',
        title,
        shortTitle: title,
        posterPath: matchedSlot?.poster_path ?? null,
        rarity: normalizeRarity(fallbackRarity),
        holo: 'none',
        earlyFrom: null,
        lost: false,
        stickers: [],
      };
    },
    [cassettes, slots],
  );

  const activeCollectionItem =
    etape === 'collection' ? collectionQueue[collectionIdx] ?? null : null;

  // Précharge toutes les affiches TMDB des animations 3D pour garantir un affichage couleur dès la 1re frame
  useEffect(() => {
    if (!report?.published || collectionQueue.length === 0) return;
    for (const item of collectionQueue) {
      const pocTape = buildCollectionPocTape(item.filmId, item.title);
      const url = resolveTmdbPosterUrl(pocTape.posterPath);
      if (!url) continue;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = url;
    }
  }, [report?.published, collectionQueue, buildCollectionPocTape]);

  // Enchaîne les vraies animations 3D (RE-RECORD pour rareté + DERNIÈRE SÉANCE SAVE pour archivage)
  useEffect(() => {
    if (etape !== 'collection' || !stage3DReady || !activeCollectionItem) return;
    const scene = stageRef.current?.scene;
    if (!scene) return;

    const token = ++reRecordTokenRef.current;
    setCollectionAnimating(true);

    if (activeCollectionItem.kind === 'upgrade') {
      const fromId = normalizeRarity(activeCollectionItem.oldRarity);
      const toId = normalizeRarity(activeCollectionItem.newRarity);
      const fromMeta = RARITY_MAP[fromId] || RARITY_MAP.common;
      const toMeta = RARITY_MAP[toId] || RARITY_MAP.rare;
      const pocTape = buildCollectionPocTape(activeCollectionItem.filmId, activeCollectionItem.title, fromId);

      setCollectionBanner(`RE-RECORD · ${fromMeta.name}`);
      setCollectionTone(`rarity-${fromId}`);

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
            setCollectionBanner(banner);
            setCollectionTone(stage === 'old' ? `rarity-${fromId}` : `rarity-${toId}`);
          },
        })
        .then((res) => {
          if (reRecordTokenRef.current !== token || res?.cancelled) return;
          setCollectionAnimating(false);
        });
    } else {
      const stampDate = formatFrenchStampDate(activeCollectionItem.lastShowingDate) || 'DERNIÈRE SÉANCE';
      const pocTape = buildCollectionPocTape(activeCollectionItem.filmId, activeCollectionItem.title, 'rare');

      setCollectionBanner('FIN D’EXPLOITATION');
      setCollectionTone('danger');

      void scene
        .playErasedAnimation({
          tape: pocTape,
          erasedDate: stampDate,
          archiveMode: true,
          fastMode: modeRapide,
          reducedMotion: reduced,
          onSignalLost: () => sound.tapeStaticSnow(0.38),
          onScreechStop: () => sound.tapeScreechStop(),
          onStampSlap: () => {
            if (reRecordTokenRef.current !== token) return;
            sound.stampSlap('erased');
          },
          onStageChange: ({ banner }) => {
            if (reRecordTokenRef.current !== token) return;
            setCollectionBanner(banner);
            setCollectionTone('danger');
          },
        })
        .then((res) => {
          if (reRecordTokenRef.current !== token || res?.cancelled) return;
          setCollectionAnimating(false);
        });
    }

    return () => {
      reRecordTokenRef.current += 1;
      scene.skipActiveTapeReport();
    };
  }, [etape, stage3DReady, activeCollectionItem, buildCollectionPocTape, modeRapide, reduced]);

  const handleStage3DReady = useCallback((_scene: StudioScene) => {
    setStage3DReady(true);
  }, []);

  const partagerStoryPng = useCallback(async () => {
    if (partageEnCours || !report) return;
    sound.click(1.05);
    setPartageEnCours(true);
    const wk = report.week_key || weekKey || 'hebdo';
    const filename = `filmisland-tape-report-${wk}.png`;
    try {
      const blob = await exporterImagePartage('story');
      const outcome = await sharePngBlob({
        blob,
        filename,
        title: `FilmIsland · Tape Report ${wk}`,
      });
      if (outcome === 'downloaded') {
        showToast('Story PNG téléchargée');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de générer la Story PNG.');
    } finally {
      setPartageEnCours(false);
    }
  }, [partageEnCours, report, weekKey, exporterImagePartage, showToast]);

  const suivante = () => {
    sound.click(1.06);
    if (collectionAnimating) {
      stageRef.current?.scene?.skipActiveTapeReport();
      setCollectionAnimating(false);
    } else if (collectionIdx + 1 < collectionQueue.length) setCollectionIdx((n) => n + 1);
    else setEtape('bilan');
  };

  const finSpectacle = () => {
    sound.click(1.06);
    setCollectionIdx(0);
    setStage3DReady(false);
    setEtape(collectionQueue.length ? 'collection' : 'bilan');
  };

  const passerCollection = () => {
    sound.click(1.1);
    reRecordTokenRef.current += 1;
    stageRef.current?.scene?.skipActiveTapeReport();
    setCollectionAnimating(false);
    setEtape('bilan');
  };

  // État étanche d'attente avant publication
  if (!chargement && !erreur && (!report || !report.published)) {
    return (
      <LieuScreen
        sombre
        appId="tapereport"
        titre="Tape Report"
        onRetour={() => navigate(retour)}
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

  // Plein écran 3D (100dvh) pour enchaîner tous les changements de rareté + archivages avant le récap
  if (!chargement && report?.published && etape === 'collection' && activeCollectionItem) {
    const isLast = collectionIdx + 1 >= collectionQueue.length;
    return (
      <div className={s.fullscreenStage}>
        <header className={s.fullscreenTop}>
          <div className={s.fullscreenTopRow}>
            <span className={s.fullscreenChip}>
              {CATEGORIES.collection} · {collectionIdx + 1}/{collectionQueue.length}
            </span>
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
              <Bouton variante="fantome" compact onClick={passerCollection}>
                <FastForward size={13} aria-hidden="true" />
                Passer
              </Bouton>
            </div>
          </div>

          <div
            className={s.fullscreenProgress}
            aria-label={`Cassette ${collectionIdx + 1} sur ${collectionQueue.length}`}
          >
            {collectionQueue.map((item, idx) => (
              <span
                key={item.key}
                className={`${s.fullscreenSeg}${
                  idx < collectionIdx
                    ? ` ${s.fullscreenSegFait}`
                    : idx === collectionIdx
                      ? ` ${s.fullscreenSegActif}`
                      : ''
                }`}
              />
            ))}
          </div>
        </header>

        <div
          className={s.fullscreenCanvas}
          onClick={() => {
            if (collectionAnimating) {
              suivante();
            }
          }}
        >
          <StudioStage3D
            ref={stageRef}
            fullStage
            reducedMotion={reduced}
            onReady={handleStage3DReady}
          />
        </div>

        <footer className={s.fullscreenBottom} aria-live="polite">
          <span
            className={s.fullscreenBanniere}
            style={{ color: `var(--${collectionTone}, var(--gold))` }}
          >
            {collectionBanner ||
              (activeCollectionItem.kind === 'upgrade'
                ? `${activeCollectionItem.oldRarity} → ${activeCollectionItem.newRarity}`
                : FR.collection.derniereSeance)}
          </span>
          <span className={s.fullscreenTitreFilm}>{activeCollectionItem.title}</span>
          <span className={s.fullscreenSousInfo}>{activeCollectionItem.subtitle}</span>
          {activeCollectionItem.kind === 'archive' && (
            <div className={s.fullscreenExplain}>Le film quitte l’affiche : ta cassette reste à toi, mais ne se programme plus.</div>
          )}
          <div className={s.fullscreenActionWrap}>
            <button type="button" className="ilec-btn ilec-btn--block" onClick={suivante}>
              {collectionAnimating
                ? 'Passer l’animation'
                : isLast
                  ? 'Voir le bilan'
                  : `Cassette suivante (${collectionIdx + 2}/${collectionQueue.length})`}
            </button>
          </div>
        </footer>
      </div>
    );
  }

  if (!chargement && report?.published && score && etape === 'spectacle') {
    const club = [...clubs].sort((a, b) => b.members.filter((m) => m.score != null).length - a.members.filter((m) => m.score != null).length)[0];
    return (
      <Spectacle
        key={report.week_key}
        score={score}
        semaine={semaineFr(report.week_key)}
        club={club ?? null}
        monAvatar={user?.avatar ?? null}
        record={record}
        rapide={modeRapide}
        reduit={reduced}
        onRapide={() => {
          sound.click(1);
          setModeRapide((v) => !v);
        }}
        suite={collectionQueue.length ? 'Voir mes cassettes changer' : 'Voir le bilan'}
        onSuite={finSpectacle}
        onFermer={() => navigate('/')}
      />
    );
  }

  return (
    <LieuScreen
      appId="tapereport"
      titre="Tape Report"
      onRetour={() => navigate(retour)}
      panneau={
        <>
        {semaines.length > 1 && (
          <select
            aria-label="Choisir une semaine"
            className={s.selectSemaine}
            value={report?.week_key || ''}
            onChange={(e) => {
              if (e.target.value) navigate(`/tape-report/${e.target.value}${forceDemo ? window.location.search : ''}`, { state: location.state });
            }}
          >
            {semaines.map((w) => (
              <option key={w.week_key} value={w.week_key}>
                {`Semaine du ${jourMois(w.week_start_date)}`}
              </option>
            ))}
          </select>
        )}
        {chargement || (score && !etape) ? (
          <Carte categorie={CATEGORIES.tapeReport}>
            <LigneCarte dim libelle="Ouverture de la grande salle…" />
          </Carte>
        ) : erreur || !report ? (
          <Carte categorie="Erreur">
            <LigneCarte libelle={erreur ?? 'Impossible de charger le Tape Report.'} />
          </Carte>
        ) : !score ? (
          <>
            <Carte categorie={semaineFr(report.week_key)}>
              <LigneCarte
                libelle="Pas de film programmé cette semaine"
                sousTexte={
                  collectionQueue.length
                    ? collectionQueue.length === 1
                      ? 'Une de tes cassettes a changé'
                      : `${collectionQueue.length} de tes cassettes ont changé`
                    : undefined
                }
              />
            </Carte>
            {etape === 'bilan' && <CassettesChangees report={report} />}
            {collectionQueue.length > 0 && (
              <button
                type="button"
                className={`ilec-btn ilec-btn--block${etape === 'bilan' ? ' ilec-btn--lagoon' : ''}`}
                onClick={finSpectacle}
              >
                {etape === 'bilan' ? 'Revoir mes cassettes changer' : 'Voir mes cassettes changer'}
              </button>
            )}
            {(etape === 'bilan' || collectionQueue.length === 0) && (
              <button type="button" className="ilec-btn ilec-btn--block" onClick={() => navigate('/programme')}>
                Composer ma programmation
              </button>
            )}
          </>
        ) : (
          <Bilan
            report={report}
            score={score}
            clubs={clubs}
            record={record}
            partageEnCours={partageEnCours}
            onPartager={() => void partagerStoryPng()}
            onRevoir={() => {
              sound.click(1);
              setEtape('spectacle');
            }}
          />
        )}
        </>
      }
    />
  );
}
