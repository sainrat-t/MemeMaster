import React, { useEffect, useId, useRef, useState } from 'react';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { BoxReward, BoxSetDetail, BoxSetTrack } from '../api/types';
import { Key, LcdPanel, ShardIcon, rarityBg, rarityCode, rarityFg } from './ui';
import s from './BoxSetCompleteSheet.module.css';

interface BoxSetCompleteSheetProps {
  reward: BoxReward | null;
  reducedMotion: boolean;
  onViewBox: (slug: string) => void;
  onDone: () => void;
}

/**
 * Fullscreen native <dialog> celebration shown when leaving the pack recap after a 100% box completion (§3.4).
 * Uses Modern Web Guidance:
 * - Native <dialog> opened with showModal() (no role="dialog" / aria-modal / manual focus trap)
 * - Staggered 12-spine reveal (~1.2s) via CSS sibling-index() gated in @supports with --sibling-index fallback
 * - Immediate static lit state when reducedMotion or prefers-reduced-motion: reduce is active
 */
export function BoxSetCompleteSheet({
  reward,
  reducedMotion,
  onViewBox,
  onDone,
}: BoxSetCompleteSheetProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const spinesRef = useRef<HTMLOListElement | null>(null);
  const titleId = useId();
  const [detail, setDetail] = useState<BoxSetDetail | null>(null);

  const open = Boolean(reward);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
    } else if (!open && d.open) {
      d.close();
    }
  }, [open]);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const handleClose = () => {
      d.returnValue = '';
    };
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onDone();
    };
    d.addEventListener('close', handleClose);
    d.addEventListener('cancel', handleCancel);
    return () => {
      d.removeEventListener('close', handleClose);
      d.removeEventListener('cancel', handleCancel);
    };
  }, [onDone]);

  useEffect(() => {
    if (!reward) {
      setDetail(null);
      return;
    }
    let alive = true;
    api
      .getBoxSet(reward.slug)
      .then((res) => {
        if (alive) setDetail(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [reward]);

  // Fallback for browsers without CSS sibling-index() (Modern Web Guidance: dynamic-sibling-animations)
  useEffect(() => {
    if (!open || reducedMotion) return;
    if (typeof CSS !== 'undefined' && CSS.supports('animation-delay: calc(sibling-index() * 0.1s)')) {
      return;
    }
    const list = spinesRef.current;
    if (!list) return;
    Array.from(list.children).forEach((el, idx) => {
      (el as HTMLElement).style.setProperty('--sibling-index', String(idx + 1));
    });
  }, [open, reducedMotion, detail]);

  const tracks: BoxSetTrack[] = (detail?.tracks || []).filter((t) => !t.is_bonus).slice(0, 12);
  const fallbackCount = Math.max(1, Math.min(12, reward?.counted ?? 12));

  return (
    <dialog
      ref={dialogRef}
      className={[s.dialog, reducedMotion ? s.reduced : ''].join(' ')}
      aria-labelledby={titleId}
    >
      {reward && (
        <div className={s.body}>
          <div className={s.header}>
            <span className={s.kicker}>★ {reward.owned}/{reward.counted}</span>
            <h1 id={titleId} className={s.title}>
              BOX SET COMPLETE
            </h1>
            <p className={s.boxName}>{reward.name}</p>
          </div>

          <ol ref={spinesRef} className={s.spines} aria-label={`${reward.name} completed spines`}>
            {tracks.length > 0
              ? tracks.map((t) => {
                  const r = normalizeRarity(t.current_rarity);
                  return (
                    <li
                      key={t.position}
                      className={s.spine}
                      style={{ background: rarityBg(r), color: rarityFg(r) }}
                    >
                      <span className={s.spinePos}>{t.position}</span>
                      <span className={s.spineLabel} aria-hidden="true" />
                      <span className={s.spineCode}>{rarityCode(r)}</span>
                    </li>
                  );
                })
              : Array.from({ length: fallbackCount }, (_, idx) => (
                  <li
                    key={idx}
                    className={s.spine}
                    style={{ background: 'var(--lcd-green)', color: 'var(--bg)' }}
                  >
                    <span className={s.spinePos}>{idx + 1}</span>
                    <span className={s.spineLabel} aria-hidden="true" />
                    <span className={s.spineCode}>★</span>
                  </li>
                ))}
          </ol>

          <LcdPanel className={s.rewardPanel} role="status">
            <span className={s.rewardAmount} aria-label={`+${reward.shards.toLocaleString('fr-FR')} Bobines`}>
              <ShardIcon size={24} />+{reward.shards.toLocaleString('fr-FR')}
            </span>
          </LcdPanel>

          <div className={s.actions}>
            <Key
              variant="alu"
              size="lg"
              block
              autoFocus
              onClick={() => onViewBox(reward.slug)}
            >
              VIEW BOX
            </Key>
            <Key variant="navy" size="md" block onClick={onDone}>
              DONE
            </Key>
          </div>
        </div>
      )}
    </dialog>
  );
}
