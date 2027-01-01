import React, { useEffect, useRef, useState } from 'react';
import { api } from '../../../api/api';
import { Key } from '../Key';
import { LcdPanel } from '../Lcd';
import s from './onboarding.module.css';

export const NAME_MIN = 3;
export const NAME_MAX = 15;

/** Names the dice can roll (easter egg + quick start). */
const LEXICON = [
  'rewind_kid', 'vhs_goblin', 'pause_legend', 'lowres_hero', 'skip_intro', 'tape_wizard',
  'buffering_bob', 'tracking_error', 'fast_forward', 'mixtape_mo', 'static_sam', 'reel_deal',
  'blank_tape', 'auto_play', 'side_b', 'play_record',
];

/** Pseudo réservés (réponse dédiée plutôt que "déjà pris"). */
const RESERVED: Record<string, string> = {
  admin: 'BIEN ESSAYÉ',
  filmisland: 'C’EST NOUS',
};

export type NameStatus = 'empty' | 'short' | 'chars' | 'reserved' | 'checking' | 'free' | 'taken';

function localStatus(name: string): NameStatus | null {
  if (!name) return 'empty';
  if (name.length < NAME_MIN) return 'short';
  if (!/^[a-z0-9_]+$/.test(name)) return 'chars';
  if (RESERVED[name]) return 'reserved';
  return null;
}

function statusText(status: NameStatus, name: string): string {
  switch (status) {
    case 'short': return '✕ TROP COURT';
    case 'chars': return '✕ A-Z 0-9 _ UNIQUEMENT';
    case 'reserved': return `✕ ${RESERVED[name]}`;
    case 'checking': return '… VÉRIFICATION';
    case 'free': return '▶ DISPONIBLE';
    case 'taken': return '✕ DÉJÀ PRIS';
    default: return '';
  }
}

function suggestionsFor(name: string): string[] {
  const base = name.slice(0, NAME_MAX - 3);
  const n = String(10 + Math.floor(Math.random() * 89));
  return [`${base}_${n}`, `${base.slice(0, NAME_MAX - 2)}_x`, `the_${base}`.slice(0, NAME_MAX)];
}

interface NameEntryProps {
  value: string;
  onChange: (name: string) => void;
  onStatus: (status: NameStatus) => void;
  /** Hidden collector number placeholder (revealed once the account is saved). */
  showNumberTeaser?: boolean;
}

/** Username picker on the camcorder LCD: live availability, dice, suggestions when taken. */
export function NameEntry({ value, onChange, onStatus, showNumberTeaser = true }: NameEntryProps) {
  const [status, setStatus] = useState<NameStatus>('empty');
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const reqId = useRef(0);

  useEffect(() => {
    onStatus(status);
  }, [status, onStatus]);

  useEffect(() => {
    const local = localStatus(value);
    setSuggestions([]);
    if (local) {
      setStatus(local);
      return;
    }
    setStatus('checking');
    const id = ++reqId.current;
    const t = window.setTimeout(async () => {
      try {
        const res = await api.checkUsernameAvailable(value);
        if (id !== reqId.current) return;
        if (res.available) {
          setStatus('free');
          return;
        }
        setStatus('taken');
        const free: string[] = [];
        for (const candidate of suggestionsFor(value)) {
          try {
            const r = await api.checkUsernameAvailable(candidate);
            if (r.available) free.push(candidate);
          } catch {
            // ignore a failed suggestion check
          }
        }
        if (id === reqId.current) setSuggestions(free);
      } catch {
        if (id === reqId.current) setStatus('free');
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [value]);

  const roll = () => {
    const pool = LEXICON.filter((n) => n !== value);
    onChange(pool[Math.floor(Math.random() * pool.length)]);
  };

  const ok = status === 'free';
  const warn = status === 'taken' || status === 'chars' || status === 'reserved';

  return (
    <>
      <div className={s.nameRow}>
        <LcdPanel className={[s.nameLcd, warn ? s.nameLcdWarn : ''].join(' ')}>
          <div className={s.nameTop}>
            <label htmlFor="mm-name">CHOISIS UN PSEUDO</label>
            {showNumberTeaser && <span aria-hidden="true">No. ??????</span>}
          </div>
          <div className={s.nameInputRow}>
            <span aria-hidden="true" className={s.at}>@</span>
            <input
              id="mm-name"
              className={s.nameInput}
              value={value}
              maxLength={NAME_MAX}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby="mm-name-status"
              aria-invalid={warn}
              onChange={(e) => onChange(e.target.value.toLowerCase().replace(/\s/g, '').slice(0, NAME_MAX))}
            />
          </div>
          <div className={s.nameBottom}>
            <span id="mm-name-status" role="status" className={ok ? s.statusOk : s.statusWarn}>
              {statusText(status, value)}
            </span>
            <span>
              {value.length}/{NAME_MAX}
            </span>
          </div>
        </LcdPanel>
        <Key variant="alu" className={s.dice} onClick={roll} aria-label="Tirer un pseudo au hasard">
          <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
            <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" />
            <circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" />
            <circle cx="12" cy="12" r="1.3" fill="currentColor" />
            <circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" />
            <circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" />
          </svg>
          HASARD
        </Key>
      </div>
      {status === 'taken' && suggestions.length > 0 && (
        <div className={s.suggestions} role="group" aria-label="Free names">
          {suggestions.map((n) => (
            <button key={n} type="button" className={s.suggestion} onClick={() => onChange(n)}>
              @{n}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
