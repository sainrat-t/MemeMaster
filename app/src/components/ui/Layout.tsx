import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { sound } from '../../poc/sound.js';
import { EnTeteAppli, getAppForPath } from '../../ui';
import s from './ui.module.css';

export function Panel({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={[s.panel, className || ''].join(' ')} {...rest} />;
}

interface SectionLabelProps extends React.HTMLAttributes<HTMLHeadingElement> {
  as?: 'h2' | 'h3' | 'span';
}

export function SectionLabel({ as: Tag = 'h2', className, ...rest }: SectionLabelProps) {
  return <Tag className={[s.sectionLabel, className || ''].join(' ')} {...rest} />;
}

/** A section label with something on its right (count, link…). */
export function SectionRow({ className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={[s.sectionRow, className || ''].join(' ')} {...rest} />;
}

interface ScreenHeaderProps {
  title: string;
  /** Short LCD line under the title (state or count only). */
  sub?: React.ReactNode;
  /** Where the back key goes; defaults to history back. */
  backTo?: string;
  backLabel?: string;
  right?: React.ReactNode;
}

const ROOT_APP_PATHS = new Set([
  '/',
  '/programme',
  '/programme/prochaine',
  '/tapes',
  '/cinema',
  '/club',
  '/box-office',
  '/club/hall-of-fame',
  '/tape-report',
  '/shop',
  '/me',
  '/floydbook',
  '/settings',
  '/courrier',
  '/notifications',
]);

/** En-tête Île C unifié pour les écrans et sous-écrans : croix + flèche (sous-niveaux) + icône + titre. */
export function ScreenHeader({ title, sub, backTo, backLabel = 'Revenir en arrière', right }: ScreenHeaderProps) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const appDef = getAppForPath(pathname);
  const showBack = !ROOT_APP_PATHS.has(pathname);

  return (
    <EnTeteAppli
      appId={appDef?.id}
      titre={title}
      sousTitre={sub}
      droite={right}
      onRetour={
        showBack
          ? () => {
              if (backTo) navigate(backTo);
              else if (window.history.length > 1) navigate(-1);
              else navigate('/');
            }
          : undefined
      }
      retourLabel={backLabel}
    />
  );
}

interface SegTabsProps<T extends string> {
  label: string;
  value: T;
  options: Array<{ value: T; label: string; count?: number }>;
  onChange: (v: T) => void;
  className?: string;
}

/** Segmented control (Daily / Weekly…). Uses tab semantics. */
export function SegTabs<T extends string>({ label, value, options, onChange, className }: SegTabsProps<T>) {
  return (
    <div role="tablist" aria-label={label} className={[s.seg, className || ''].join(' ')}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          className={s.segBtn}
          onClick={() => {
            sound.click(1.0);
            onChange(o.value);
          }}
        >
          {o.label}
          {typeof o.count === 'number' && <span className={s.segCount}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}

export function Toggle({ checked, onChange, label, disabled, className }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      className={[s.toggle, className || ''].join(' ')}
      onClick={() => {
        sound.click(checked ? 0.9 : 1.1);
        onChange(!checked);
      }}
    >
      <span className={s.toggleKnob} aria-hidden="true" />
      <span className={s.toggleLed} aria-hidden="true" />
    </button>
  );
}
