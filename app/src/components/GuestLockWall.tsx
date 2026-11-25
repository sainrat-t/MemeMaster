import React from 'react';
import { KeyLink, LockIcon, TextLink } from './ui';
import s from './GuestLockWall.module.css';

interface GuestLockWallProps {
  /** Short headline, e.g. "SAVE YOUR TAPES TO SWAP". */
  title: string;
  /** One line: what the feature does once unlocked. */
  description: string;
  secondaryLink?: { label: string; to: string };
  /** Optional personal hook (e.g. "3 DUPLICATES READY TO SWAP"). */
  children?: React.ReactNode;
}

/** pc-swap-verrou: a locked shutter over the feature, one action to save the tapes. */
export function GuestLockWall({ title, description, secondaryLink, children }: GuestLockWallProps) {
  return (
    <div className={s.wall}>
      <div className={s.desk} aria-hidden="true">
        <span className={s.ghostTape} />
        <svg className={s.arrows} width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5" />
        </svg>
        <span className={s.ghostSlot}>?</span>
        <span className={s.stripe} />
        <span className={s.shutter} />
        <span className={s.lock}>
          <LockIcon size={16} />
        </span>
      </div>

      <div className={s.text}>
        <h2 className={s.title}>{title}</h2>
        <p className={s.desc}>{description}</p>
      </div>

      {children}

      <div className={s.actions}>
        <KeyLink to="/account" variant="alu" size="lg" block icon={<LockIcon />}>
          SAVE MY TAPES
        </KeyLink>
        {secondaryLink && (
          <TextLink to={secondaryLink.to} className={s.secondary}>
            {secondaryLink.label}
          </TextLink>
        )}
      </div>
    </div>
  );
}
