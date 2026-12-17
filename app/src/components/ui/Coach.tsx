import React, { useEffect, useState } from 'react';
import { LcdChip } from './Lcd';
import { Key } from './Key';
import s from './ui.module.css';

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Tracks the on-screen rect of the first element matching `selector` (re-measured every frame while mounted). */
export function useTargetRect(selector: string | null): Rect | null {
  const [rect, setRect] = useState<Rect | null>(null);
  useEffect(() => {
    if (!selector) {
      setRect(null);
      return;
    }
    let raf = 0;
    let last = '';
    const tick = () => {
      const el = document.querySelector(selector);
      if (el) {
        const r = el.getBoundingClientRect();
        const key = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`;
        if (key !== last) {
          last = key;
          setRect(r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, width: r.width, height: r.height } : null);
        }
      } else if (last !== 'none') {
        last = 'none';
        setRect(null);
      }
      raf = window.requestAnimationFrame(tick);
    };
    tick();
    return () => window.cancelAnimationFrame(raf);
  }, [selector]);
  return rect;
}

interface CoachProps {
  /** CSS selector of the element to spotlight; null shows the bubble alone. */
  target: string | null;
  /** Bubble text, 12 words max (manifest §16.4). */
  text: string;
  /** Extra room around the target, in px. */
  pad?: number;
}

/** Spotlight + yellow bubble. Clicks pass through to the highlighted element. */
export function Coach({ target, text, pad = 8 }: CoachProps) {
  const rect = useTargetRect(target);
  const vh = typeof window !== 'undefined' ? window.innerHeight : 844;

  const hole = rect
    ? { left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }
    : null;
  const below = hole ? hole.top + hole.height / 2 < vh * 0.45 : false;
  const bubbleTop = hole ? (below ? hole.top + hole.height + 18 : undefined) : vh * 0.3;
  const bubbleBottom = hole && !below ? vh - hole.top + 18 : undefined;
  const arrowLeft = hole ? Math.min(Math.max(hole.left + hole.width / 2, 40), window.innerWidth - 40) : null;

  return (
    <div className={s.coachLayer} aria-live="polite">
      {hole && (
        <span className={s.spotlight} style={hole} aria-hidden="true">
          <span className={s.spotRing} />
          <span className={s.spotRingPulse} />
        </span>
      )}
      <div
        role="note"
        className={s.bubble}
        style={{ top: bubbleTop, bottom: bubbleBottom }}
      >
        {text}
        {arrowLeft !== null && (
          <span
            aria-hidden="true"
            className={s.bubbleArrow}
            style={{
              left: `calc(${arrowLeft}px - (50vw - min(155px, (100vw - 48px) / 2)))`,
              ...(below ? { top: -9 } : { bottom: -9 }),
            }}
          />
        )}
      </div>
    </div>
  );
}

interface StepBarProps {
  step: number;
  total?: number;
  title: string;
  onSkip?: () => void;
}

/** Tutorial header: LCD step label, PASSER key and progress segments. */
export function StepBar({ step, total = 4, title, onSkip }: StepBarProps) {
  return (
    <div className={s.stepBar}>
      <div className={s.stepRow}>
        <LcdChip>
          ÉTAPE {step}/{total} · {title}
        </LcdChip>
        {onSkip && (
          <Key variant="dark" size="sm" onClick={onSkip}>
            PASSER
          </Key>
        )}
      </div>
      <div
        className={s.stepTrack}
        role="progressbar"
        aria-label="Progression du tutoriel"
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={step}
      >
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={[s.stepSeg, i + 1 < step ? s.stepDone : '', i + 1 === step ? s.stepNow : ''].join(' ')} />
        ))}
      </div>
    </div>
  );
}
