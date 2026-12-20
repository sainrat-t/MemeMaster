// Lieu village : Programme · Ma programmation (semaine en cours, feeling Balatro, verrouillage dim. 20h00)
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, BookOpen, Eye, Lock, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { HOLO_LABELS, normalizeRarity, RARITY_LABELS } from '../api/cardMapper';
import type { RoomNumber, UserCard } from '../api/types';
import { GameStickerBadge } from '../components/GameStickerBadge';
import { ProgrammeWallStage } from '../components/ProgrammeWallStage';
import { ProgrammationEnCoursPage } from './ProgrammationEnCoursPage';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { resolveStatutFilm, useVideotheque } from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { formatStickerRule, STICKER_CATALOG } from '../poc/catalog.js';
import {
  formatCountryNameFr,
  formatDirectorsShort,
  formatFilmRuntime,
  getCaseRevealRuleText,
  resolveFilmGenres,
  resolveTmdbPosterUrl,
  STICKER_FAMILIES,
  type StickerFamilyMeta,
} from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import {
  Bouton,
  Carte,
  CompteurBobines,
  CompteurScore,
  Etiquette,
  Feuille,
  LigneCarte,
  Replique,
} from '../ui';
import d from './DioramaScreens.module.css';
import s from './V0Screens.module.css';

function inferCaseTier(finishCode?: string | null, explicitTier?: number | null): number {
  if (typeof explicitTier === 'number' && Number.isFinite(explicitTier)) return explicitTier;
  const c = String(finishCode || '').toLowerCase();
  if (!c || c === 'none') return 0;
  if (c.includes('glitch') || c.includes('diam')) return 4;
  if (c.includes('gold')) return 3;
  if (c.includes('prism') || c.includes('holo')) return 2;
  return 1;
}

function resolveCaseTone(
  finishCode?: string | null,
  explicitTier?: number | null,
  displayName?: string | null,
): 'standard' | 'foil' | 'prisme' | 'gold' | 'diamant' | 'noir' {
  const c = String(finishCode || '').toLowerCase();
  const n = String(displayName || '').toLowerCase();
  const t = inferCaseTier(finishCode, explicitTier);
  if ((!c || c === 'none') && t <= 0) return 'standard';
  if (c.includes('noir') || n.includes('noir')) return 'noir';
  if (c.includes('glitch') || c.includes('diam') || n.includes('diam') || n.includes('glitch') || t >= 4) {
    return 'diamant';
  }
  if (c.includes('gold') || n.includes('gold') || n.includes('or') || t === 3) return 'gold';
  if (c.includes('prism') || c.includes('holo') || n.includes('prism') || t === 2) return 'prisme';
  return 'foil';
}

function getStickerTriggerHint(family?: string | null): string {
  switch (family) {
    case 'pari':
      return 'Déclenchement : évalué au Tape Report selon la performance en salle.';
    case 'surcharge':
      return 'Déclenchement : aide à activer ou renforcer un combo entre tes films.';
    case 'joker':
      return 'Déclenchement : effet spécial appliqué automatiquement au calcul final.';
    default:
      return 'Déclenchement : bonus fixe actif dès le verrouillage du Top 5.';
  }
}

export function ProchaineProgrammationPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { prefs } = useApp();
  const { solde } = useBobines();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const vid = useVideotheque();

  const [combosOuvert, setCombosOuvert] = useState(false);
  const [stickersOuvert, setStickersOuvert] = useState(false);
  const [noticeOuverte, setNoticeOuverte] = useState(false);
  const [sallesOuvert, setSallesOuvert] = useState(false);
  const [detailSalle, setDetailSalle] = useState<RoomNumber | null>(null);
  const [activeComboCode, setActiveComboCode] = useState<string | null>(null);
  const [multiPop, setMultiPop] = useState(false);
  const [celebrateCombo, setCelebrateCombo] = useState<string | null>(null);

  const prevMultiRef = useRef<number | null>(null);
  const prevComboCodesRef = useRef<Set<string> | null>(null);

  const preview = prog.prochaineProgrammation?.preview;
  const totalMultiVal = preview?.static_total_multi ?? 1;
  const triggeredComboKey = (preview?.combos ?? []).map((c) => c.code).join(',');

  // Feedback Balatro : pop visuel + ping sonore à chaque hausse du Multi ou allumage de combo
  useEffect(() => {
    if (prog.chargement || !preview) return;
    const currentCodes = new Set(preview.combos.map((c) => c.code));
    if (prevMultiRef.current !== null && totalMultiVal > prevMultiRef.current + 0.001) {
      setMultiPop(true);
      sound.click(1.22);
      const t = window.setTimeout(() => setMultiPop(false), 560);
      prevMultiRef.current = totalMultiVal;
      if (prevComboCodesRef.current) {
        const newlyLit = preview.combos.find((c) => !prevComboCodesRef.current!.has(c.code));
        if (newlyLit) {
          setCelebrateCombo(`${newlyLit.display_name} (+${newlyLit.multi_add.toFixed(1).replace('.', ',')})`);
          window.setTimeout(() => setCelebrateCombo(null), 2600);
        }
      }
      prevComboCodesRef.current = currentCodes;
      return () => window.clearTimeout(t);
    }
    prevMultiRef.current = totalMultiVal;
    prevComboCodesRef.current = currentCodes;
  }, [prog.chargement, preview, totalMultiVal, triggeredComboKey]);

  const forceNextDraft = searchParams.get('next') === '1';

  const manquantes = Math.max(0, 5 - prog.nbSallesRemplies);
  const replique =
    manquantes === 0
      ? REPLIQUES.programmationComplete
      : REPLIQUES.programmationIncomplete(manquantes);

  const highlightedCombos = useMemo(() => {
    if (preview?.combos && preview.combos.length > 0 && (!activeComboCode || preview.combos.some((c) => c.code === activeComboCode))) {
      return preview.combos;
    }
    if (activeComboCode) {
      const gp = (prog.comboProgress || []).find((g) => g.code === activeComboCode && g.matching_rooms.length >= 2);
      if (gp) {
        return [
          {
            family: gp.family,
            code: gp.code,
            display_name: gp.display_name,
            multi_add: gp.multi_add,
            surcharges_used: gp.surcharges_used,
            room_numbers: gp.matching_rooms,
            detail: gp.label,
          },
        ];
      }
    }
    return preview?.combos ?? [];
  }, [preview?.combos, activeComboCode, prog.comboProgress]);

  const visibleGauges = useMemo(() => {
    const all = prog.comboProgress || [];
    const triggered = all.filter((g) => g.triggered);
    const building = all.filter((g) => !g.triggered && g.current > 0).slice(0, 3);
    return [...triggered, ...building];
  }, [prog.comboProgress]);

  // Détecte si le joueur possède dans sa vidéothèque une meilleure copie (boîtier supérieur ou plus de stickers)
  const betterCopyByRoom = useMemo(() => {
    const usedIds = new Set(
      prog.sallesProchaines.map((r) => r.cardId).filter((id): id is string => Boolean(id)),
    );
    const map = new Map<RoomNumber, UserCard>();

    for (const item of prog.sallesProchaines) {
      const slot = item.slot;
      if (!slot) continue;
      const curTier = inferCaseTier(slot.case_finish_code, slot.case_tier);
      const curStickers = slot.stickers.length;

      let best: UserCard | null = null;
      let bestTier = curTier;
      let bestStickers = curStickers;

      for (const cand of vid.cassettes) {
        if (cand.video_id !== slot.video_id) continue;
        if (cand.id === slot.user_card_id || usedIds.has(cand.id)) continue;
        const st = resolveStatutFilm(cand);
        if (st === 'ARCHIVED' || st === 'POSTPONED') continue;
        const tier = inferCaseTier(cand.case_finish_code || cand.holo_variant, cand.case_tier);
        const stickersCount =
          cand.sticker_impacts && cand.sticker_impacts.length > 0
            ? cand.sticker_impacts.filter((x) => !x.is_decorative).length
            : (cand.stickers || []).filter((x) => x.id !== 'god_pull').length;

        if (tier > bestTier || (tier === bestTier && stickersCount > bestStickers)) {
          best = cand;
          bestTier = tier;
          bestStickers = stickersCount;
        }
      }

      if (best) {
        map.set(item.salle, best);
      }
    }
    return map;
  }, [prog.sallesProchaines, vid.cassettes]);

  const upgradeAlertRooms = useMemo(
    () => new Set<number>(Array.from(betterCopyByRoom.keys())),
    [betterCopyByRoom],
  );

  // Planche complète des stickers actifs sur les 5 salles (explique effet + déclenchement)
  const activeStickersList = useMemo(() => {
    const out: Array<{
      key: string;
      roomNumber: RoomNumber;
      filmTitle: string;
      code: string;
      paramName: string | null;
      name: string;
      family: StickerFamilyMeta['id'];
      familyName: string;
      ruleText: string;
      triggerHint: string;
    }> = [];

    for (const item of prog.sallesProchaines) {
      const slot = item.slot;
      if (!slot) continue;
      for (let i = 0; i < slot.stickers.length; i++) {
        const st = slot.stickers[i];
        const def = (
          STICKER_CATALOG as Record<string, { name?: string; family?: string; desc?: string }>
        )[st.code];
        const fam = ((st.family || def?.family || 'acquis') as StickerFamilyMeta['id']);
        const famMeta = STICKER_FAMILIES[fam] || STICKER_FAMILIES.acquis;
        const paramName = st.actor_name || st.director_name || null;
        out.push({
          key: `${item.salle}-${st.code}-${i}`,
          roomNumber: item.salle,
          filmTitle: slot.title,
          code: st.code,
          paramName,
          name: def?.name || st.code,
          family: fam,
          familyName: famMeta.name,
          ruleText: formatStickerRule(st.code, paramName) || def?.desc || st.code,
          triggerHint: getStickerTriggerHint(fam),
        });
      }
    }
    return out;
  }, [prog.sallesProchaines]);

  const activeCasesList = useMemo(() => {
    return prog.sallesProchaines
      .filter((it) => it.slot && inferCaseTier(it.slot.case_finish_code, it.slot.case_tier) > 0)
      .map((it) => {
        const slot = it.slot!;
        const caseTone = resolveCaseTone(slot.case_finish_code, slot.case_tier, slot.case_display_name);
        const valueLabel =
          slot.case_multi_times > 1
            ? `×${slot.case_multi_times.toFixed(1).replace('.', ',')}`
            : `+${slot.case_multi_add.toFixed(2).replace('.', ',')}`;
        const ruleText =
          getCaseRevealRuleText(slot.case_finish_code) ||
          (slot.case_multi_times > 1
            ? `Multiplie par ${slot.case_multi_times.toFixed(1).replace('.', ',')} le multi total`
            : `+${slot.case_multi_add.toFixed(2).replace('.', ',')} bonus fixe garanti`);
        return {
          roomNumber: it.salle,
          filmTitle: slot.title,
          displayName: slot.case_display_name,
          caseTone,
          valueLabel,
          ruleText,
        };
      });
  }, [prog.sallesProchaines]);

  const handleSelectRoom = useCallback(
    (salle: number) => {
      sound.click(1.04);
      const found = prog.sallesProchaines.find((it) => it.salle === salle);
      if (found?.slot) {
        setDetailSalle(salle as RoomNumber);
      } else {
        navigate(`/programme/choisir/${salle}`);
      }
    },
    [prog.sallesProchaines, navigate],
  );

  const handleProgrammerCta = () => {
    sound.click(1.06);
    const premiereVide = prog.sallesProchaines.find((it) => !it.slot);
    if (premiereVide) {
      navigate(`/programme/choisir/${premiereVide.salle}`);
    } else {
      setSallesOuvert(true);
    }
  };

  const multiStr = (preview?.static_total_multi ?? 1).toFixed(2).replace('.', ',');

  // Modèle programmation unique : une fois verrouillée dim. 20h00, on affiche la semaine verrouillée jusqu'au Tape Report
  if (!prog.chargement && prog.semaineVerrouillee && !forceNextDraft) {
    return <ProgrammationEnCoursPage />;
  }

  return (
    <div className={d.dioramaViewport} data-moment={semaine.moment}>
      {/* Scène 3D plein écran : Mur lambrissé + 5 cadres 3D sous spots laiton */}
      <div className={d.dioramaCanvasLayer}>
        <ProgrammeWallStage
          mode="prochaine"
          salles={prog.sallesProchaines}
          combos={highlightedCombos}
          activeComboCode={activeComboCode}
          upgradeAlertRooms={upgradeAlertRooms}
          reducedMotion={prefs.reduced_motion}
          onSelectRoom={handleSelectRoom}
        />
      </div>

      {/* En-tête parchemin fin (programmation unique semaine en cours) */}
      <header className={d.parchmentHeader}>
        <div>
          <h1 className={d.parchmentTitle}>MA PROGRAMMATION</h1>
          <span className={d.parchmentSub}>
            {prog.prochaineProgrammation?.week_key
              ? `${prog.prochaineProgrammation.week_key} · `
              : ''}
            {prog.nbSallesRemplies}/5 salles · {semaine.compteAReboursVerrouillage}
          </span>
        </div>

        <div className={d.hudRight}>
          <CompteurBobines solde={solde} to="/shop" onClick={() => sound.click(1.05)} />
          <button
            type="button"
            className={`${d.hudPill} ${d.hudPillCompact} ${d.hudPillGold}${multiPop ? ` ${d.multiPop}` : ''}`}
            onClick={() => {
              sound.click(1.02);
              setCombosOuvert(true);
            }}
            aria-label="Voir le multiplicateur et les jauges de combos"
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>×{multiStr}</span>
          </button>
          {forceNextDraft && prog.semaineVerrouillee && (
            <button
              type="button"
              className={`${d.hudPill} ${d.hudPillCompact}`}
              onClick={() => {
                sound.click(1.0);
                navigate('/programme');
              }}
            >
              <Lock size={11} aria-hidden="true" />
              <span>Verrouillée</span>
            </button>
          )}
        </div>
      </header>

      {/* Zone basse flottante : jauges Balatro + synergies actives + CTA programmation */}
      <div className={d.hudBottom}>
        <div className={d.hudBottomCenter}>
          {celebrateCombo && (
            <div className={d.comboCelebrateBanner} role="status" aria-live="polite">
              <Sparkles size={13} aria-hidden="true" />
              <span>Combo allumé : {celebrateCombo}</span>
            </div>
          )}

          {visibleGauges.length > 0 && (
            <div className={d.comboGaugeStrip} aria-label="Jauges de progression des combos">
              {visibleGauges.map((g) => {
                const isSelected = activeComboCode === g.code;
                return (
                  <button
                    key={g.code}
                    type="button"
                    className={`${d.comboGaugePill}${g.triggered ? ` ${d.comboGaugePillOn}` : ''}${isSelected ? ` ${d.comboGaugePillActif}` : ''}`}
                    onClick={() => {
                      sound.click(g.triggered ? 1.12 : 1.02);
                      if (g.matching_rooms.length >= 2) {
                        setActiveComboCode((prev) => (prev === g.code ? null : g.code));
                      } else {
                        setCombosOuvert(true);
                      }
                    }}
                  >
                    <span className={d.comboGaugeRow}>
                      <span>{g.display_name}</span>
                      <span>
                        {g.triggered
                          ? `+${g.multi_add.toFixed(1).replace('.', ',')}`
                          : g.label}
                      </span>
                    </span>
                    <span className={d.comboGaugeBar} aria-hidden="true">
                      <span
                        className={`${d.comboGaugeFill}${g.triggered ? ` ${d.comboGaugeFillOn}` : ''}`}
                        style={{ width: `${g.pct}%` }}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {preview &&
            (preview.case_multi_add > 0 ||
              preview.static_sticker_multi_add > 0 ||
              preview.static_times_multi > 1 ||
              preview.pending_paris_count > 0 ||
              activeStickersList.length > 0 ||
              activeCasesList.length > 0) && (
              <div className={d.synergyStrip} aria-label="Stickers et boîtiers actifs">
                <button
                  type="button"
                  className={`${d.synergyPill}${preview.static_times_multi > 1 ? ` ${d.synergyPillTimes}` : ''}`}
                  onClick={() => {
                    sound.click(1.02);
                    setStickersOuvert(true);
                  }}
                >
                  <Sparkles size={11} aria-hidden="true" />
                  <span>
                    Boîtiers &amp; Stickers ({activeCasesList.length + activeStickersList.length})
                    {preview.static_times_multi > 1
                      ? ` · ×${preview.static_times_multi.toFixed(1).replace('.', ',')}`
                      : preview.case_multi_add + preview.static_sticker_multi_add > 0
                        ? ` +${(preview.case_multi_add + preview.static_sticker_multi_add).toFixed(2).replace('.', ',')}`
                        : ''}
                  </span>
                </button>
              </div>
            )}

          <span className={d.programmeCaption}>
            {FR.verrouillagePrefix} {semaine.libelleVerrouillageCourt}
          </span>

          {manquantes > 0 && (
            <div className={d.hudBottomActions}>
              <button type="button" className={d.programmeCta} onClick={handleProgrammerCta}>
                Programmer un film
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Feuille Détails Multi & Combos allumés (zéro suggestion, M§0.3 #1) */}
      <Feuille
        ouverte={combosOuvert}
        titre="MULTI & COMBOS ALLUMÉS"
        onFermer={() => setCombosOuvert(false)}
      >
        <CompteurScore
          mode="multi"
          etiquette={CATEGORIES.multi}
          multi={preview?.static_total_multi ?? 1}
          detail={
            preview
              ? `Base ${preview.static_base_multi.toFixed(2).replace('.', ',')}${
                  preview.static_times_multi > 1
                    ? ` × ${preview.static_times_multi.toFixed(2).replace('.', ',')}`
                    : ''
                }${preview.pending_paris_count > 0 ? ` · ${preview.pending_paris_count} pari(s)` : ''}`
              : undefined
          }
        />

        {/* Ordre demandé : 1. Boîtiers (fixes) -> 2. Stickers actifs -> 3. Combos de liens */}
        <Carte
          categorie="1 · BOÎTIERS ACTIFS"
          action={<Etiquette ton="or">{activeCasesList.length}</Etiquette>}
        >
          {activeCasesList.length > 0 ? (
            activeCasesList.map((cs) => (
              <div key={`case-${cs.roomNumber}`} className={d.caseShowcaseCard} data-case={cs.caseTone}>
                <div className={d.caseShowcaseInfo}>
                  <div className={d.caseShowcaseTitle}>Boîtier {cs.displayName}</div>
                  <div className={d.caseShowcaseRule}>{cs.ruleText}</div>
                  <div className={d.caseShowcaseFilm}>
                    Salle {cs.roomNumber} · {cs.filmTitle}
                  </div>
                </div>
                <span className={d.caseShowcaseValue}>{cs.valueLabel}</span>
              </div>
            ))
          ) : (
            <LigneCarte dim libelle="Tous les films sont en boîtier Standard." valeur="×1,00" />
          )}
        </Carte>

        <Carte
          categorie="2 · STICKERS ACTIFS"
          action={<Etiquette ton="accent">{activeStickersList.length}</Etiquette>}
        >
          {activeStickersList.length > 0 ? (
            activeStickersList.map((st) => (
              <div key={st.key} className={d.stickerGuideRow} data-family={st.family}>
                <div className={d.stickerArtTray}>
                  <GameStickerBadge code={st.code} paramName={st.paramName} family={st.family} size="md" />
                </div>
                <div className={d.stickerGuideBody}>
                  <div className={d.stickerGuideHead}>
                    <strong>{st.name}</strong>
                    <Etiquette ton="or">{st.familyName}</Etiquette>
                  </div>
                  <div className={d.stickerGuideRule}>{st.ruleText}</div>
                  <div className={d.stickerGuideMeta}>
                    Salle {st.roomNumber} · {st.filmTitle}
                  </div>
                  <div className={d.stickerGuideTrigger}>{st.triggerHint}</div>
                </div>
              </div>
            ))
          ) : (
            <LigneCarte dim libelle="Aucun sticker posé sur tes cassettes programmées." />
          )}
        </Carte>

        <Carte
          categorie="3 · JAUGES DE COMBOS (BALATRO)"
          action={<Etiquette ton="neutre">{preview?.combos.length ?? 0} allumé(s)</Etiquette>}
        >
          {(prog.comboProgress || []).length > 0 ? (
            prog.comboProgress.map((g) => (
              <LigneCarte
                key={g.code}
                dim={!g.triggered && g.current === 0}
                libelle={`${g.triggered ? '✓ ' : ''}${g.display_name}`}
                sousTexte={
                  g.triggered && g.matching_rooms.length > 0
                    ? `Allumé · Salles ${g.matching_rooms.join(', ')}`
                    : `Progression : ${g.label}${g.matching_rooms.length > 0 ? ` (S${g.matching_rooms.join(', S')})` : ''}`
                }
                valeur={
                  g.triggered ? `+${g.multi_add.toFixed(1).replace('.', ',')}` : g.label
                }
              />
            ))
          ) : (
            <LigneCarte dim libelle="Pose des films dans tes 5 salles pour voir tes combos progresser." />
          )}
        </Carte>

        {preview && preview.alerts.length > 0 && (
          <Carte categorie="ALERTES">
            {preview.alerts.map((al, i) => (
              <div key={`${al.code}-${i}`} className={s.alerteCarte}>
                {al.message}
              </div>
            ))}
          </Carte>
        )}

        <Bouton
          variante="secondaire"
          plein
          onClick={() => {
            sound.click(1.0);
            setCombosOuvert(false);
            setNoticeOuverte(true);
          }}
        >
          <BookOpen size={15} aria-hidden="true" />
          {FR.reglesCombos}
        </Bouton>

        <Replique
          qui={replique.qui}
          expression={replique.expression}
          texte={replique.texte}
        />
      </Feuille>

      {/* Feuille Gestion rapide des 5 salles (changer / retirer un film) */}
      <Feuille
        ouverte={sallesOuvert}
        titre="MES 5 SALLES"
        onFermer={() => setSallesOuvert(false)}
      >
        <div className={s.listeSallesSheet}>
          {prog.sallesProchaines.map((item) => (
            <div
              key={item.salle}
              className={`${s.salleChoixLigne}${item.slot ? ` ${s.salleChoixActuel}` : ''}`}
            >
              <button
                type="button"
                className={s.salleChoixBtn}
                onClick={() => {
                  sound.click(1.04);
                  setSallesOuvert(false);
                  if (item.slot) {
                    setDetailSalle(item.salle);
                  } else {
                    navigate(`/programme/choisir/${item.salle}`);
                  }
                }}
              >
                <span className={s.salleChoixNum}>Salle {item.salle}</span>
                <span className={s.salleChoixTexte}>
                  {item.slot ? item.slot.title : 'Choisir un film…'}
                </span>
              </button>
              {item.slot && (
                <button
                  type="button"
                  className={s.salleChoixRetirer}
                  aria-label={`Retirer le film de la salle ${item.salle}`}
                  onClick={() => {
                    sound.click(0.92);
                    void prog.retirerSalle(item.salle as RoomNumber);
                  }}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </Feuille>

      {/* Feuille Planche des Stickers Actifs sur le Top 5 */}
      <Feuille
        ouverte={stickersOuvert}
        titre="STICKERS & BOÎTIERS ACTIFS"
        onFermer={() => setStickersOuvert(false)}
      >
        {activeCasesList.length > 0 && (
          <Carte
            categorie="1 · BOÎTIERS SPÉCIAUX"
            action={<Etiquette ton="or">{activeCasesList.length}</Etiquette>}
          >
            {activeCasesList.map((cs) => (
              <div key={`st-case-${cs.roomNumber}`} className={d.caseShowcaseCard} data-case={cs.caseTone}>
                <div className={d.caseShowcaseInfo}>
                  <div className={d.caseShowcaseTitle}>Boîtier {cs.displayName}</div>
                  <div className={d.caseShowcaseRule}>{cs.ruleText}</div>
                  <div className={d.caseShowcaseFilm}>
                    Salle {cs.roomNumber} · {cs.filmTitle}
                  </div>
                </div>
                <span className={d.caseShowcaseValue}>{cs.valueLabel}</span>
              </div>
            ))}
          </Carte>
        )}

        <Carte
          categorie="2 · STICKERS ACTIFS"
          action={<Etiquette ton="accent">{activeStickersList.length} actif{activeStickersList.length > 1 ? 's' : ''}</Etiquette>}
        >
          {activeStickersList.length > 0 ? (
            activeStickersList.map((st) => (
              <div key={st.key} className={d.stickerGuideRow} data-family={st.family}>
                <div className={d.stickerArtTray}>
                  <GameStickerBadge code={st.code} paramName={st.paramName} family={st.family} size="md" />
                </div>
                <div className={d.stickerGuideBody}>
                  <div className={d.stickerGuideHead}>
                    <strong>{st.name}</strong>
                    <Etiquette ton="or">{st.familyName}</Etiquette>
                  </div>
                  <div className={d.stickerGuideRule}>{st.ruleText}</div>
                  <div className={d.stickerGuideMeta}>
                    Salle {st.roomNumber} · {st.filmTitle}
                  </div>
                  <div className={d.stickerGuideTrigger}>{st.triggerHint}</div>
                </div>
              </div>
            ))
          ) : (
            <LigneCarte dim libelle="Aucun sticker actif sur les films programmés." />
          )}
        </Carte>
      </Feuille>

      {/* Feuille Détail complet du film programmé dans la salle (style collector Gold + vrais stickers) */}
      {(() => {
        const roomItem =
          detailSalle != null
            ? prog.sallesProchaines.find((it) => it.salle === detailSalle) ?? null
            : null;
        const slot = roomItem?.slot ?? null;
        const betterCopy = detailSalle != null ? betterCopyByRoom.get(detailSalle) ?? null : null;
        const rarityKey = slot ? normalizeRarity(slot.current_rarity) : 'common';
        const rInfo = RARITY_LABELS[rarityKey] || RARITY_LABELS.common;
        const caseTone = slot
          ? resolveCaseTone(slot.case_finish_code, slot.case_tier, slot.case_display_name)
          : 'standard';
        const posterUrl = slot?.poster_path ? resolveTmdbPosterUrl(slot.poster_path) : null;
        const genresStr = slot
          ? resolveFilmGenres({ genres: slot.genres }).map((g) => g.name).join(' · ')
          : '';
        const dirsStr = slot ? formatDirectorsShort({ directors: slot.directors }) : '';
        const countryStr = slot?.origin_country ? formatCountryNameFr(slot.origin_country) : '';
        const runtimeStr = slot ? formatFilmRuntime(slot.runtime_minutes) : '';
        const caseRule = slot
          ? getCaseRevealRuleText(slot.case_finish_code) ||
            (slot.case_multi_times > 1
              ? `Multiplicateur ×${slot.case_multi_times.toFixed(1).replace('.', ',')}`
              : slot.case_multi_add > 0
                ? `+${slot.case_multi_add.toFixed(2).replace('.', ',')} multi fixe`
                : 'Boîtier cristal standard')
          : '';
        const linkedCombos = (preview?.combos || []).filter((c) =>
          detailSalle != null ? c.room_numbers.includes(detailSalle) : false,
        );
        const betterCaseLabel = betterCopy
          ? betterCopy.case_impact?.display_name ||
            HOLO_LABELS[betterCopy.holo_variant]?.name ||
            betterCopy.case_finish_code ||
            'Spécial'
          : '';

        return (
          <Feuille
            ouverte={Boolean(detailSalle && slot)}
            titre={detailSalle ? `SALLE ${detailSalle} · FICHE FILM` : 'FICHE FILM'}
            onFermer={() => setDetailSalle(null)}
          >
            {slot && detailSalle != null && (
              <>
                <div className={d.filmDetailHero} data-case={caseTone}>
                  {posterUrl ? (
                    <img src={posterUrl} alt={slot.title} className={d.filmDetailPoster} />
                  ) : (
                    <div className={d.filmDetailPosterFallback}>S{detailSalle}</div>
                  )}
                  <div className={d.filmDetailInfo}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Etiquette ton="or">{rInfo.name}</Etiquette>
                      {caseTone !== 'standard' && (
                        <Etiquette ton="accent">{slot.case_display_name}</Etiquette>
                      )}
                      <Etiquette ton="neutre">Sem. {slot.week_number}</Etiquette>
                    </div>
                    <h3 className={d.filmDetailTitle}>{slot.title}</h3>
                    <div className={d.filmDetailMeta}>
                      {[dirsStr, genresStr, countryStr, runtimeStr].filter(Boolean).join(' · ')}
                    </div>
                  </div>
                </div>

                {betterCopy && (
                  <div className={d.upgradeAlertBanner}>
                    <div className={d.upgradeAlertHead}>
                      <AlertCircle size={16} aria-hidden="true" />
                      <span>Meilleure cassette disponible dans ta vidéothèque</span>
                    </div>
                    <p className={d.upgradeAlertText}>
                      Tu possèdes un autre exemplaire de ce film en boîtier{' '}
                      <strong>{betterCaseLabel}</strong>
                      {(betterCopy.sticker_impacts?.length || betterCopy.stickers?.length || 0) > 0
                        ? ` avec ${betterCopy.sticker_impacts?.length || betterCopy.stickers?.length} sticker(s)`
                        : ''}
                      .
                    </p>
                    <Bouton
                      variante="principal"
                      plein
                      disabled={prog.enregistrement}
                      onClick={async () => {
                        sound.click(1.08);
                        const ok = await prog.assignerSalle(detailSalle, betterCopy.id, undefined, betterCopy);
                        if (ok) setDetailSalle(null);
                      }}
                    >
                      <RefreshCw size={14} aria-hidden="true" />
                      Passer sur l’exemplaire {betterCaseLabel}
                    </Bouton>
                  </div>
                )}

                <Carte categorie="1 · BOÎTIER & REVÊTEMENT">
                  <div className={d.caseShowcaseCard} data-case={caseTone}>
                    <div className={d.caseShowcaseInfo}>
                      <div className={d.caseShowcaseTitle}>Boîtier {slot.case_display_name}</div>
                      <div className={d.caseShowcaseRule}>{caseRule}</div>
                    </div>
                    <span className={d.caseShowcaseValue}>
                      {slot.case_multi_times > 1
                        ? `×${slot.case_multi_times.toFixed(1).replace('.', ',')}`
                        : slot.case_multi_add > 0
                          ? `+${slot.case_multi_add.toFixed(2).replace('.', ',')}`
                          : 'Standard'}
                    </span>
                  </div>
                </Carte>

                <Carte
                  categorie="2 · STICKERS SUR LA CASSETTE"
                  action={<Etiquette ton="neutre">{slot.stickers.length}</Etiquette>}
                >
                  {slot.stickers.length > 0 ? (
                    slot.stickers.map((st, idx) => {
                      const def = (
                        STICKER_CATALOG as Record<string, { name?: string; family?: string; desc?: string }>
                      )[st.code];
                      const fam = ((st.family || def?.family || 'acquis') as StickerFamilyMeta['id']);
                      const famMeta = STICKER_FAMILIES[fam] || STICKER_FAMILIES.acquis;
                      const paramName = st.actor_name || st.director_name || null;
                      return (
                        <div key={`${st.code}-${idx}`} className={d.stickerGuideRow} data-family={fam}>
                          <div className={d.stickerArtTray}>
                            <GameStickerBadge code={st.code} paramName={paramName} family={fam} size="md" />
                          </div>
                          <div className={d.stickerGuideBody}>
                            <div className={d.stickerGuideHead}>
                              <strong>{def?.name || st.code}</strong>
                              <Etiquette ton="or">{famMeta.name}</Etiquette>
                            </div>
                            <div className={d.stickerGuideRule}>
                              {formatStickerRule(st.code, paramName) || def?.desc || st.code}
                            </div>
                            <div className={d.stickerGuideTrigger}>{getStickerTriggerHint(fam)}</div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <LigneCarte dim libelle="Aucun sticker bonus sur cette cassette." />
                  )}
                </Carte>

                {linkedCombos.length > 0 && (
                  <Carte categorie="3 · COMBOS ALLUMÉS AVEC CE FILM">
                    {linkedCombos.map((c) => (
                      <LigneCarte
                        key={c.code}
                        libelle={c.display_name}
                        sousTexte={`Salles ${c.room_numbers.join(' · ')} — ${c.detail}`}
                        valeur={`+${c.multi_add.toFixed(1).replace('.', ',')}`}
                      />
                    ))}
                  </Carte>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <Bouton
                    variante="principal"
                    plein
                    onClick={() => {
                      sound.click(1.04);
                      const room = detailSalle;
                      setDetailSalle(null);
                      navigate(`/programme/choisir/${room}`);
                    }}
                  >
                    <RefreshCw size={15} aria-hidden="true" />
                    Changer de film
                  </Bouton>

                  {slot.user_card_id && (
                    <Bouton
                      variante="secondaire"
                      plein
                      onClick={() => {
                        sound.click(1.0);
                        const cid = slot.user_card_id;
                        setDetailSalle(null);
                        navigate(`/tape/${cid}`);
                      }}
                    >
                      <Eye size={15} aria-hidden="true" />
                      Inspecter la cassette 3D
                    </Bouton>
                  )}

                  <Bouton
                    variante="fantome"
                    plein
                    onClick={async () => {
                      sound.click(0.92);
                      const room = detailSalle;
                      setDetailSalle(null);
                      await prog.retirerSalle(room);
                    }}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                    Retirer de la salle {detailSalle}
                  </Bouton>
                </div>
              </>
            )}
          </Feuille>
        );
      })()}

      {/* Feuille Règles complètes des combos */}
      <Feuille
        ouverte={noticeOuverte}
        titre={FR.reglesCombos}
        onFermer={() => setNoticeOuverte(false)}
      >
        <Replique qui="boby" expression="calcul" texte={FR.aucuneAideCombos} />
        {(prog.reglesCombos?.combos || []).map((rule) => (
          <Carte key={rule.code} categorie={rule.family}>
            <LigneCarte
              libelle={rule.display_name}
              sousTexte={rule.condition}
              valeur={`+${rule.multi_add.toFixed(1).replace('.', ',')}`}
            />
          </Carte>
        ))}
      </Feuille>
    </div>
  );
}
