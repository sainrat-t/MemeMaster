import { useEffect } from 'react';
import { sound } from '../../poc/sound.js';
import { LETTRES, LOGO, MARQUE, ONDE, TONS_LOGO } from './traceSubBadger';
import s from './LogoSubBadger.module.css';

/** Le SubBadger™ dans un texte : sa plaque de marque, et son jingle dès qu'elle apparaît. */
export function LogoSubBadger() {
  useEffect(() => sound.subBadger(), []);
  return (
    <span className={s.plaque}>
      <svg viewBox={`0 0 ${LOGO.l} ${LOGO.h}`} role="img" aria-label="SubBadger, marque déposée" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {LETTRES.map((q) => <path key={q.x} d={q.d} transform={`translate(${q.x + 6} 4)`} stroke={TONS_LOGO[q.ton]} strokeWidth={LOGO.trait} />)}
        <path d={MARQUE} stroke={TONS_LOGO.sub} strokeWidth="3.2" />
        <path className={s.onde} d={ONDE} stroke={TONS_LOGO.onde} strokeWidth="5" />
      </svg>
    </span>
  );
}
