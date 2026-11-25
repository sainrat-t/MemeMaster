import React from 'react';
import s from './ui.module.css';

type Tone = 'green' | 'dim' | 'amber' | 'red';

const toneClass: Record<Tone, string> = {
  green: s.toneGreen,
  dim: s.toneDim,
  amber: s.toneAmber,
  red: s.toneRed,
};

interface LcdChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: Tone;
  /** Glowing status dot before the text. */
  dot?: boolean;
  blink?: boolean;
}

export function LcdChip({ tone = 'green', dot, blink, className, children, ...rest }: LcdChipProps) {
  return (
    <span className={[s.lcdChip, toneClass[tone], className || ''].join(' ')} {...rest}>
      {dot && <span aria-hidden="true" className={[s.dot, blink ? s.blink : ''].join(' ')} />}
      {children}
    </span>
  );
}

interface LcdPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  tone?: Tone;
}

export function LcdPanel({ tone = 'green', className, children, ...rest }: LcdPanelProps) {
  return (
    <div className={[s.lcdPanel, toneClass[tone], className || ''].join(' ')} {...rest}>
      {children}
    </div>
  );
}

/** Two-digit time display for a countdown in seconds: 02:14 (h:mm) or 14:02 (mm:ss when under an hour). */
export function formatCountdown(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const ss = sec % 60;
  if (h > 0) return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
