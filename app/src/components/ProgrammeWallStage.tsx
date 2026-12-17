import React, { useMemo, useRef } from 'react';
import type { TriggeredComboOut } from '../api/playtestApi';
import type { SalleFixe } from '../hooks/useProgrammation';
import { useStageLock } from '../hooks/useStageLock';
import { resolveTmdbPosterUrl, STICKER_FAMILIES, type StickerFamilyMeta } from '../poc/cinemaMeta.js';
import s from './ProgrammeWallStage.module.css';

export interface ProgrammeWallStageProps {
  mode: 'prochaine' | 'en-cours';
  salles: SalleFixe[];
  combos?: TriggeredComboOut[];
  activeComboCode?: string | null;
  upgradeAlertRooms?: Set<number>;
  onSelectCombo?: (code: string | null) => void;
  reducedMotion?: boolean;
  onSelectRoom?: (salle: number) => void;
}

interface SlotBox {
  salle: number;
  left: string;
  top: string;
  width: string;
  height: string;
}

/** Coordonnées mesurées au sous-pixel sur /scenes/le-mur-prochaine.jpg (756×1344) */
const PROCHAINE_SLOTS: readonly SlotBox[] = [
  { salle: 1, left: '12.04%', top: '31.70%', width: '18.25%', height: '16.15%' },
  { salle: 2, left: '40.34%', top: '31.47%', width: '18.65%', height: '16.37%' },
  { salle: 3, left: '68.92%', top: '31.40%', width: '18.78%', height: '16.44%' },
  { salle: 4, left: '26.46%', top: '52.90%', width: '17.99%', height: '16.07%' },
  { salle: 5, left: '54.63%', top: '52.75%', width: '18.39%', height: '16.29%' },
];

/** Coordonnées mesurées au sous-pixel sur /scenes/les-5-portes.jpg (756×1344 · plan rapproché) */
const EN_COURS_SLOTS: readonly SlotBox[] = [
  { salle: 1, left: '8.33%', top: '30.95%', width: '10.71%', height: '11.61%' },
  { salle: 2, left: '26.46%', top: '30.95%', width: '10.85%', height: '11.61%' },
  { salle: 3, left: '44.58%', top: '30.95%', width: '10.98%', height: '11.76%' },
  { salle: 4, left: '62.70%', top: '30.95%', width: '10.85%', height: '11.68%' },
  { salle: 5, left: '80.95%', top: '30.95%', width: '10.71%', height: '11.61%' },
];

type CaseVisualTone = 'standard' | 'foil' | 'prisme' | 'gold' | 'diamant' | 'noir';

function resolveCaseVisual(
  code?: string | null,
  tier?: number | null,
  displayName?: string | null,
): { tone: CaseVisualTone; shortLabel: string | null } {
  const c = String(code || '').toLowerCase();
  const n = String(displayName || '').toLowerCase();
  const t = Number(tier ?? 0);
  if ((!c || c === 'none') && t <= 0) return { tone: 'standard', shortLabel: null };
  if (c.includes('noir') || n.includes('noir')) return { tone: 'noir', shortLabel: 'NOIR' };
  if (c.includes('glitch') || c.includes('diam') || n.includes('diam') || n.includes('glitch') || t >= 4) {
    return { tone: 'diamant', shortLabel: c.includes('glitch') ? 'GLITCH' : 'DIAM' };
  }
  if (c.includes('gold') || n.includes('gold') || n.includes('or') || t === 3) {
    return { tone: 'gold', shortLabel: 'OR' };
  }
  if (c.includes('prism') || c.includes('holo') || n.includes('prism') || t === 2) {
    return { tone: 'prisme', shortLabel: 'PRISME' };
  }
  return { tone: 'foil', shortLabel: 'FOIL' };
}

function comboFamilyTone(family?: string | null): string {
  const f = String(family || '').toLowerCase();
  if (f.includes('lien')) return 'lien';
  if (f.includes('origine')) return 'origine';
  if (f.includes('cal')) return 'cal';
  return 'prog';
}

export function ProgrammeWallStage({
  mode,
  salles,
  combos = [],
  activeComboCode = null,
  upgradeAlertRooms,
  onSelectRoom,
}: ProgrammeWallStageProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const stageDims = useStageLock(wrapRef);

  const slotDefs = mode === 'en-cours' ? EN_COURS_SLOTS : PROCHAINE_SLOTS;
  const backdropUrl = mode === 'en-cours' ? '/scenes/les-5-portes.jpg' : '/scenes/le-mur-prochaine.jpg';

  const centerByRoom = useMemo(() => {
    const map = new Map<number, { cx: number; cy: number }>();
    for (const def of slotDefs) {
      map.set(def.salle, {
        cx: parseFloat(def.left) + parseFloat(def.width) / 2,
        cy: parseFloat(def.top) + parseFloat(def.height) / 2,
      });
    }
    return map;
  }, [slotDefs]);

  const highlightedRooms = useMemo(() => {
    if (!activeComboCode) return null;
    const found = combos.find((c) => c.code === activeComboCode);
    return found ? new Set(found.room_numbers) : null;
  }, [combos, activeComboCode]);

  const linkedRoomNumbers = useMemo(() => {
    const set = new Set<number>();
    for (const c of combos) {
      for (const r of c.room_numbers || []) set.add(r);
    }
    return set;
  }, [combos]);

  const comboPaths = useMemo(() => {
    const out: Array<{
      id: string;
      code: string;
      tone: string;
      active: boolean;
      dimmed: boolean;
      points: Array<{ cx: number; cy: number }>;
      d: string;
    }> = [];

    combos.forEach((combo, cIdx) => {
      const pts = (combo.room_numbers || [])
        .slice()
        .sort((a, b) => a - b)
        .map((r) => centerByRoom.get(r))
        .filter((p): p is { cx: number; cy: number } => Boolean(p));
      if (pts.length < 2) return;

      const isActive = activeComboCode ? combo.code === activeComboCode : false;
      const isDimmed = Boolean(activeComboCode && combo.code !== activeComboCode);
      const tone = comboFamilyTone(combo.family);
      const liftDir = cIdx % 2 === 0 ? -1 : 1;

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const mx = (a.cx + b.cx) / 2;
        const dist = Math.hypot(b.cx - a.cx, b.cy - a.cy);
        const arc = Math.min(11, Math.max(4.5, dist * 0.22)) * liftDir;
        const my = (a.cy + b.cy) / 2 + arc;
        out.push({
          id: `${combo.code}-${i}`,
          code: combo.code,
          tone,
          active: isActive,
          dimmed: isDimmed,
          points: [a, b],
          d: `M ${a.cx.toFixed(2)} ${a.cy.toFixed(2)} Q ${mx.toFixed(2)} ${my.toFixed(2)} ${b.cx.toFixed(2)} ${b.cy.toFixed(2)}`,
        });
      }
    });

    return out;
  }, [combos, centerByRoom, activeComboCode]);

  const mapped = useMemo(
    () =>
      slotDefs.map((def) => {
        const found = salles.find((it) => it.salle === def.salle);
        const slotData = found?.slot ?? null;
        const caseVis = slotData
          ? resolveCaseVisual(slotData.case_finish_code, slotData.case_tier, slotData.case_display_name)
          : { tone: 'standard' as CaseVisualTone, shortLabel: null };
        const stickers = (slotData?.stickers || []).slice(0, 3);
        return {
          ...def,
          title: slotData?.title ?? null,
          posterUrl: slotData?.poster_path ? resolveTmdbPosterUrl(slotData.poster_path) : null,
          caseTone: caseVis.tone,
          caseBadge: caseVis.shortLabel,
          stickers,
          inLinkedCombo: linkedRoomNumbers.has(def.salle),
          hasUpgradeAlert: Boolean(mode === 'prochaine' && upgradeAlertRooms?.has(def.salle)),
          isComboFocus: highlightedRooms ? highlightedRooms.has(def.salle) : false,
          isComboMuted: highlightedRooms ? !highlightedRooms.has(def.salle) : false,
        };
      }),
    [slotDefs, salles, linkedRoomNumbers, highlightedRooms, mode, upgradeAlertRooms],
  );

  return (
    <div ref={wrapRef} className={s.wrap}>
      <div
        className={s.stageLock}
        style={
          stageDims
            ? { width: `${stageDims.width}px`, height: `${stageDims.height}px` }
            : { width: '100%', height: '100%' }
        }
      >
        <img
          src={backdropUrl}
          alt={
            mode === 'en-cours'
              ? 'Les 5 portes verrouillées de la programmation en cours'
              : 'Le mur des 5 cadres de la prochaine programmation'
          }
          className={s.backdrop}
          draggable={false}
        />

        {/* Liens visuels de combos entre les affiches liées (ex. Zendaya S1 ↔ S3) */}
        {comboPaths.length > 0 && (
          <svg
            className={s.comboLinksSvg}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {comboPaths.map((cp) => (
              <g
                key={cp.id}
                className={s.comboPathGroup}
                data-tone={cp.tone}
                data-active={cp.active ? 'true' : undefined}
                data-dimmed={cp.dimmed ? 'true' : undefined}
              >
                <path d={cp.d} className={s.comboLinkGlow} vectorEffect="non-scaling-stroke" />
                <path d={cp.d} className={s.comboLinkLine} vectorEffect="non-scaling-stroke" />
                {cp.points.map((pt, pIdx) => (
                  <circle
                    key={pIdx}
                    cx={pt.cx}
                    cy={pt.cy}
                    r={cp.active ? 1.45 : 1.05}
                    className={s.comboNode}
                  />
                ))}
              </g>
            ))}
          </svg>
        )}

        {mapped.map((slot) => (
          <button
            key={slot.salle}
            type="button"
            className={`${s.posterSlot}${slot.isComboFocus ? ` ${s.posterComboFocus}` : ''}${slot.isComboMuted ? ` ${s.posterComboMuted}` : ''}${slot.inLinkedCombo ? ` ${s.posterInCombo}` : ''}`}
            data-case={slot.caseTone}
            disabled={mode === 'en-cours' || !onSelectRoom}
            style={{
              left: slot.left,
              top: slot.top,
              width: slot.width,
              height: slot.height,
            }}
            aria-label={
              slot.title
                ? `Salle ${slot.salle} : ${slot.title}`
                : mode === 'en-cours'
                  ? `Salle ${slot.salle} libre`
                  : `Salle ${slot.salle} libre — programmer un film`
            }
            onClick={() => onSelectRoom?.(slot.salle)}
          >
            <span className={s.posterInner}>
              {slot.posterUrl ? (
                <>
                  <img src={slot.posterUrl} alt={slot.title || ''} className={s.posterImg} />
                  <span className={s.posterGlass} aria-hidden="true" />
                </>
              ) : (
                <span
                  className={`${s.posterEmpty}${mode === 'en-cours' ? ` ${s.posterEmptyDoor}` : ''}`}
                  aria-hidden="true"
                >
                  {mode === 'en-cours' ? '—' : '+'}
                </span>
              )}
            </span>

            {slot.caseBadge && (
              <span className={s.caseRibbon} data-case={slot.caseTone} aria-hidden="true">
                {slot.caseBadge}
              </span>
            )}

            {slot.stickers.length > 0 && (
              <span className={s.stickerCluster} aria-hidden="true">
                {slot.stickers.map((st, sIdx) => {
                  const fam = (st.family || 'acquis') as StickerFamilyMeta['id'];
                  const iconSvg = STICKER_FAMILIES[fam]?.iconSvg || STICKER_FAMILIES.acquis.iconSvg;
                  return (
                    <span
                      key={`${st.code}-${sIdx}`}
                      className={s.stickerPip}
                      data-family={fam}
                      dangerouslySetInnerHTML={{ __html: iconSvg }}
                    />
                  );
                })}
              </span>
            )}

            {slot.hasUpgradeAlert && (
              <span
                className={s.upgradeAlertBadge}
                title="Meilleure version disponible dans ta vidéothèque"
                aria-label="Meilleure version disponible"
              >
                !
              </span>
            )}

            <span
              className={mode === 'en-cours' ? s.doorMedallion : s.roomMedallion}
              aria-hidden="true"
            >
              {slot.salle}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
