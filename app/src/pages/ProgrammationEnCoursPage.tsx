// Lieu village : Programme · Les 5 portes verrouillées (En cours · diorama 3D plein écran)
import React, { useMemo, useState } from 'react';
import { ChevronRight, Clock, Lock, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GameStickerBadge } from '../components/GameStickerBadge';
import { ProgrammeWallStage } from '../components/ProgrammeWallStage';
import { useApp } from '../context/AppContext';
import { useCineClub } from '../hooks/useCineClub';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { formatStickerRule, STICKER_CATALOG } from '../poc/catalog.js';
import { getCaseRevealRuleText, STICKER_FAMILIES, type StickerFamilyMeta } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Carte, CompteurScore, Etiquette, Feuille, LigneCarte } from '../ui';
import d from './DioramaScreens.module.css';

function computeWeekProgress(lockedAt?: string | null, weekStartDate?: string | null, targetAt?: string | null) {
  const nowMs = Date.now();
  const targetMs = targetAt ? Date.parse(targetAt) : NaN;
  let startMs = lockedAt ? Date.parse(lockedAt) : NaN;
  if (!Number.isFinite(startMs) && weekStartDate) {
    // Verrouillage le mardi soir (1 jour avant le mercredi d'ouverture)
    const wedMs = Date.parse(`${weekStartDate}T00:00:00Z`);
    if (Number.isFinite(wedMs)) startMs = wedMs - 7 * 3600 * 1000;
  }
  if (!Number.isFinite(targetMs) || !Number.isFinite(startMs) || targetMs <= startMs) {
    return { pct: 50, label: 'Semaine d’exploitation en cours' };
  }
  const pct = Math.max(4, Math.min(100, Math.round(((nowMs - startMs) / (targetMs - startMs)) * 100)));
  let label = 'Début de semaine en salles';
  if (pct >= 92) label = 'Tape Report imminent !';
  else if (pct >= 68) label = 'Fin de semaine · ça arrive bientôt !';
  else if (pct >= 35) label = 'Milieu de semaine en salles';
  return { pct, label };
}

export function ProgrammationEnCoursPage() {
  const navigate = useNavigate();
  const { prefs } = useApp();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const club = useCineClub();
  const [multiOuvert, setMultiOuvert] = useState(false);

  const enCours = prog.programmationEnCours;
  const brouillardLeve = Boolean(enCours?.fog_lifted ?? club.fogLifted);

  const staticPreview = useMemo(() => {
    if (enCours?.preview) return enCours.preview;
    const filled = prog.sallesEnCours.map((it) => it.slot).filter((s): s is NonNullable<typeof s> => Boolean(s));
    const caseAdd = filled.reduce((acc, s) => acc + (s.case_multi_add || 0), 0);
    const stAdd = filled.reduce(
      (acc, s) => acc + s.stickers.filter((st) => st.family === 'acquis').length * 0.1,
      0,
    );
    const base = Number((1 + caseAdd + stAdd).toFixed(2));
    const times = Number(
      filled
        .reduce(
          (acc, s) =>
            acc * (s.case_multi_times > 1 ? s.case_multi_times : 1) * (s.stickers.some((st) => st.code === 'copie_zero') ? 1.5 : 1),
          1,
        )
        .toFixed(2),
    );
    const parisCount = filled.reduce(
      (acc, s) => acc + s.stickers.filter((st) => st.family === 'pari').length,
      0,
    );
    return {
      filled_rooms_count: filled.length,
      combos: [],
      combo_multi_add: 0,
      case_multi_add: Number(caseAdd.toFixed(2)),
      static_sticker_multi_add: Number(stAdd.toFixed(2)),
      static_base_multi: base,
      static_times_multi: times,
      static_total_multi: Number((base * times).toFixed(2)),
      pending_paris_count: parisCount,
      has_llama: false,
      alerts: [],
    };
  }, [enCours?.preview, prog.sallesEnCours]);

  const multiStr = staticPreview.static_total_multi.toFixed(2).replace('.', ',');
  const weekProg = computeWeekProgress(
    enCours?.locked_at,
    enCours?.week_start_date,
    enCours?.tape_report_target_at,
  );

  return (
    <div className={d.dioramaViewport} data-moment={semaine.moment}>
      {/* Scène 3D plein écran : Les 5 portes bois + cadenas laiton + boîtiers & liens */}
      <div className={d.dioramaCanvasLayer}>
        <ProgrammeWallStage
          mode="en-cours"
          salles={prog.sallesEnCours}
          combos={staticPreview.combos}
          reducedMotion={prefs.reduced_motion}
        />
      </div>

      {/* En-tête parchemin fin */}
      <header className={d.parchmentHeader}>
        <div>
          <h1 className={d.parchmentTitle}>{FR.segments.enCours}</h1>
          <span className={d.parchmentSub}>
            {enCours?.week_key ? `${enCours.week_key} · ` : ''}
            {CATEGORIES.tapeReport} : {semaine.compteAReboursTapeReport}
          </span>
        </div>

        <div className={d.hudRight}>
          <button
            type="button"
            className={`${d.hudPill} ${d.hudPillCompact} ${d.hudPillGold}`}
            onClick={() => {
              sound.click(1.02);
              setMultiOuvert(true);
            }}
            aria-label="Voir le multiplicateur connu de cette session"
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>×{multiStr}</span>
          </button>

          <button
            type="button"
            className={`${d.hudPill} ${d.hudPillCompact}`}
            onClick={() => {
              sound.click(1.0);
              navigate('/programme');
            }}
          >
            {FR.segments.prochaine}
          </button>
        </div>
      </header>

      {/* Liste parchemin + barre d'avancement semaine + revêtements de cassettes (zéro score partiel, M§0.3 #2) */}
      <div className={d.hudBottom}>
        <div className={d.programmeSlotStrip}>
          <div className={d.weekProgressBlock}>
            <div className={d.weekProgressHead}>
              <span className={d.weekProgressLabel}>
                <Clock size={12} aria-hidden="true" />
                <span>{weekProg.label}</span>
              </span>
              <span className={d.weekProgressCountdown}>
                {semaine.compteAReboursTapeReport}
              </span>
            </div>
            <div
              className={d.weekProgressTrack}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={weekProg.pct}
              aria-label="Avancement de la semaine d'exploitation"
            >
              <div className={d.weekProgressFill} style={{ width: `${weekProg.pct}%` }} />
            </div>
            <div className={d.weekProgressMarks} aria-hidden="true">
              <span>Mer. sortie</span>
              <span>Week-end</span>
              <span>Tape Report</span>
            </div>
          </div>

          {prog.sallesEnCours.map((item) => {
            const slot = item.slot;
            const hasCase = Boolean(slot && slot.case_tier > 0 && slot.case_finish_code !== 'none');
            return (
              <div key={item.salle} className={d.programmeSlotRow}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
                  <span className={d.programmeSlotNum}>{item.salle}</span>
                  <span
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {slot ? slot.title : 'Salle libre'}
                  </span>
                </div>

                {slot ? (
                  <div className={d.slotCoatings}>
                    {hasCase && (
                      <span className={d.coatingBadge} title={slot.case_display_name}>
                        {slot.case_display_name}
                      </span>
                    )}
                    {slot.stickers.slice(0, 3).map((st, idx) => {
                      const fam = (st.family || 'acquis') as StickerFamilyMeta['id'];
                      const iconSvg =
                        STICKER_FAMILIES[fam]?.iconSvg || STICKER_FAMILIES.acquis.iconSvg;
                      return (
                        <span
                          key={`${st.code}-${idx}`}
                          className={d.coatingSticker}
                          title={st.code}
                          dangerouslySetInnerHTML={{ __html: iconSvg }}
                        />
                      );
                    })}
                    <Lock size={12} aria-hidden="true" style={{ flex: 'none', color: 'var(--brass-deep)' }} />
                  </div>
                ) : null}
              </div>
            );
          })}

          {club.hasClub && club.data?.club_name && (
            <button
              type="button"
              className={d.programmeSlotRow}
              style={{ cursor: 'pointer', background: 'var(--bobines-bg)', borderColor: 'var(--bobines-border)' }}
              onClick={() => {
                sound.click(1.02);
                navigate('/cinema');
              }}
            >
              <span>Ciné-Club · {club.data.club_name}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Etiquette ton="or">
                  {brouillardLeve ? 'Voir les salles' : FR.duel.cacheJusqua}
                </Etiquette>
                <ChevronRight size={14} aria-hidden="true" />
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Feuille Multiplicateur connu de la session en cours (Boîtiers -> Stickers -> Combos, zéro score, M§0.3 #2) */}
      <Feuille
        ouverte={multiOuvert}
        titre="MULTIPLICATEUR DE LA SESSION"
        onFermer={() => setMultiOuvert(false)}
      >
        <CompteurScore
          mode="multi"
          etiquette={CATEGORIES.multi}
          multi={staticPreview.static_total_multi}
          detail={`Base ${staticPreview.static_base_multi.toFixed(2).replace('.', ',')}${
            staticPreview.static_times_multi > 1
              ? ` × ${staticPreview.static_times_multi.toFixed(2).replace('.', ',')}`
              : ''
          }${staticPreview.pending_paris_count > 0 ? ` · ${staticPreview.pending_paris_count} pari(s) en attente` : ''}`}
        />

        <Carte categorie="1 · BOÎTIERS ACTIFS">
          {prog.sallesEnCours.some((it) => it.slot && it.slot.case_tier > 0 && it.slot.case_finish_code !== 'none') ? (
            prog.sallesEnCours.map((it) => {
              const sl = it.slot;
              if (!sl || sl.case_tier <= 0 || sl.case_finish_code === 'none') return null;
              const codeL = sl.case_finish_code.toLowerCase();
              const tone = codeL.includes('gold')
                ? 'gold'
                : codeL.includes('glitch') || codeL.includes('diam')
                  ? 'diamant'
                  : codeL.includes('prism')
                    ? 'prisme'
                    : codeL.includes('noir')
                      ? 'noir'
                      : 'foil';
              const val =
                sl.case_multi_times > 1
                  ? `×${sl.case_multi_times.toFixed(1).replace('.', ',')}`
                  : `+${sl.case_multi_add.toFixed(2).replace('.', ',')}`;
              const rule = getCaseRevealRuleText(sl.case_finish_code) || `Bonus ${val} sur la session`;
              return (
                <div key={`enc-case-${it.salle}`} className={d.caseShowcaseCard} data-case={tone}>
                  <div className={d.caseShowcaseInfo}>
                    <div className={d.caseShowcaseTitle}>Boîtier {sl.case_display_name}</div>
                    <div className={d.caseShowcaseRule}>{rule}</div>
                    <div className={d.caseShowcaseFilm}>
                      Salle {it.salle} · {sl.title}
                    </div>
                  </div>
                  <span className={d.caseShowcaseValue}>{val}</span>
                </div>
              );
            })
          ) : (
            <LigneCarte dim libelle="Tous les films sont en boîtier Standard." valeur="×1,00" />
          )}
        </Carte>

        <Carte categorie="2 · STICKERS ACTIFS">
          {prog.sallesEnCours.some((it) => it.slot && it.slot.stickers.length > 0) ? (
            prog.sallesEnCours.flatMap((it) =>
              (it.slot?.stickers || []).map((st, idx) => {
                const def = (
                  STICKER_CATALOG as Record<string, { name?: string; family?: string; desc?: string }>
                )[st.code];
                const fam = (st.family || def?.family || 'acquis') as StickerFamilyMeta['id'];
                const famMeta = STICKER_FAMILIES[fam] || STICKER_FAMILIES.acquis;
                const paramName = st.actor_name || st.director_name || null;
                return (
                  <div key={`enc-st-${it.salle}-${st.code}-${idx}`} className={d.stickerGuideRow} data-family={fam}>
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
                      <div className={d.stickerGuideMeta}>
                        Salle {it.salle} · {it.slot?.title}
                      </div>
                    </div>
                  </div>
                );
              }),
            )
          ) : (
            <LigneCarte dim libelle="Aucun sticker posé sur cette session." />
          )}
        </Carte>

        <Carte categorie="3 · COMBOS VERROUILLÉS">
          {staticPreview.combos.length > 0 ? (
            staticPreview.combos.map((combo) => (
              <LigneCarte
                key={combo.code}
                libelle={combo.display_name}
                sousTexte={`Salles ${combo.room_numbers.join(', ')} · ${combo.detail}`}
                valeur={`+${combo.multi_add.toFixed(1).replace('.', ',')}`}
              />
            ))
          ) : (
            <LigneCarte dim libelle="Aucun combo fixe sur cette sélection." />
          )}
        </Carte>
      </Feuille>
    </div>
  );
}
