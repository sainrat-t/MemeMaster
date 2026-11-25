import React from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { sound } from '../../poc/sound.js';
import s from './ui.module.css';

export type KeyVariant = 'alu' | 'navy' | 'dark' | 'red' | 'light';
export type KeySize = 'lg' | 'md' | 'sm';

interface KeyStyleProps {
  variant?: KeyVariant;
  size?: KeySize;
  block?: boolean;
  /** Sentence-case label (used for official OAuth buttons). */
  plain?: boolean;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

function keyClass({ variant = 'alu', size = 'md', block, plain, className }: KeyStyleProps) {
  return [s.key, s[variant], s[size], block ? s.block : '', plain && variant === 'navy' ? s.navySans : '', className || '']
    .filter(Boolean)
    .join(' ');
}

type KeyButtonProps = KeyStyleProps & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'>;

/** Hardware key. Use variant="alu" for the single primary action of a screen. */
export function Key({ variant, size, block, plain, icon, className, children, onClick, type, ...rest }: KeyButtonProps) {
  return (
    <button
      type={type || 'button'}
      className={keyClass({ variant, size, block, plain, className, children })}
      onClick={(e) => {
        sound.click(1.0);
        onClick?.(e);
      }}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

type KeyLinkProps = KeyStyleProps & Omit<LinkProps, 'children' | 'className'>;

export function KeyLink({ variant, size, block, plain, icon, className, children, onClick, ...rest }: KeyLinkProps) {
  return (
    <Link
      className={keyClass({ variant, size, block, plain, className, children })}
      onClick={(e) => {
        sound.click(1.0);
        onClick?.(e);
      }}
      {...rest}
    >
      {icon}
      {children}
    </Link>
  );
}

type TextLinkProps = Omit<LinkProps, 'className'> & { className?: string };

export function TextLink({ className, ...rest }: TextLinkProps) {
  return <Link className={[s.textLink, className || ''].join(' ')} {...rest} />;
}

type TextButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement>;

export function TextButton({ className, type, ...rest }: TextButtonProps) {
  return <button type={type || 'button'} className={[s.textLink, className || ''].join(' ')} {...rest} />;
}

/** Eject glyph from the POC key. */
export function EjectIcon({ color = 'currentColor' }: { color?: string }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24">
      <polygon points="12,4 21,14 3,14" fill={color} />
      <rect x="3" y="17" width="18" height="3" fill={color} />
    </svg>
  );
}

export function LockIcon({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="11" width="14" height="10" rx="1.5" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** Cassette spool + trailing magnetic ribbon glyph ("Spools" / bouts de bobine). */
export function SpoolIcon({ size = 12, color = 'currentColor' }: { size?: number; color?: string }) {
  return (
    <svg aria-hidden="true" className={s.shard} width={size} height={size} viewBox="0 0 24 24">
      <path
        fill={color}
        fillRule="evenodd"
        d="M10.5 2.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 5.4a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 0 1 0-6.2Zm0-3.4a1.35 1.35 0 1 1 0 2.7 1.35 1.35 0 0 1 0-2.7Zm-4.9 8.2a1.35 1.35 0 1 1 0 2.7 1.35 1.35 0 0 1 0-2.7Zm9.8 0a1.35 1.35 0 1 1 0 2.7 1.35 1.35 0 0 1 0-2.7Z"
      />
      <path
        fill={color}
        d="M10.5 16.9h11.3a1.2 1.2 0 0 1 0 2.4H10.5v-2.4Z"
      />
    </svg>
  );
}

/** Portrait cassette, same layout as CassetteFace (label on top, two reels below). Lucide-style stroke. */
export function CassetteIcon({ size = 24, strokeWidth = 2 }: { size?: number; strokeWidth?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="2" width="14" height="20" rx="2" />
      <rect x="8" y="5" width="8" height="5" rx="1" />
      <circle cx="9" cy="15" r="2" />
      <circle cx="15" cy="15" r="2" />
      <path d="M9 17h6" />
    </svg>
  );
}

/** Backwards-compatible alias for SpoolIcon. */
export const ShardIcon = SpoolIcon;
