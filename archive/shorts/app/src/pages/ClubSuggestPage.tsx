import React, { useEffect, useId, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { ApiError } from '../api/client';
import type { SubmissionItem } from '../api/types';
import { GuestLockWall } from '../components/GuestLockWall';
import { Key, LcdChip, ScreenHeader, ShardIcon } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { clubLimits, parseShortLink, suggestionsLeftToday, type ParsedLink } from './clubShared';
import s from './ClubSuggestPage.module.css';

type Tone = 'idle' | 'ok' | 'wait' | 'fail';

interface Check {
  label: string;
  state: string;
  tone: Tone;
}

type Outcome =
  | { kind: 'none' }
  | { kind: 'ok' }
  | { kind: 'fail'; check: 'vertical' | 'catalog' | null; state: string; status: string };

interface Status {
  glyph: '▶' | '✕';
  text: string;
  tone: Tone;
}

const TONE_CLASS: Record<Tone, string> = {
  idle: s.toneIdle,
  ok: s.toneOk,
  wait: s.toneWait,
  fail: s.toneFail,
};

/** Only the checks the server really runs on submit are listed (no creator check yet). */
function buildChecks(link: ParsedLink, outcome: Outcome): Check[] {
  const hasLink = link.kind !== 'empty' && link.kind !== 'invalid';
  const vertical: Check = { label: 'Vertical Short', state: hasLink ? '—' : 'WAITING FOR A LINK', tone: 'idle' };
  const catalog: Check = { label: 'Not in the catalog yet', state: '—', tone: 'idle' };
  const original: Check = {
    label: 'Original, no react or compilation',
    state: 'AI JURY, AFTER THE VOTE',
    tone: hasLink ? 'wait' : 'idle',
  };

  if (link.kind === 'long') Object.assign(vertical, { state: 'TOO LONG FOR A MINI TAPE', tone: 'wait' });
  if (link.kind === 'rickroll') Object.assign(catalog, { state: 'SEEN IT. EVERYONE HAS.', tone: 'wait' });

  if (outcome.kind === 'ok') {
    Object.assign(vertical, { state: 'OK · 9:16', tone: 'ok' });
    Object.assign(catalog, { state: 'OK · NEW TO US', tone: 'ok' });
  } else if (outcome.kind === 'fail' && outcome.check) {
    const target = outcome.check === 'vertical' ? vertical : catalog;
    Object.assign(target, { state: outcome.state, tone: 'fail' });
    if (outcome.check === 'catalog') Object.assign(vertical, { state: 'OK · 9:16', tone: 'ok' });
  }
  return [vertical, catalog, original];
}

function buildStatus(link: ParsedLink, outcome: Outcome, left: number | null): Status | null {
  if (outcome.kind === 'ok') return { glyph: '▶', text: 'IN THE VOTE', tone: 'ok' };
  if (outcome.kind === 'fail') return { glyph: '✕', text: outcome.status, tone: 'fail' };
  if (left === 0) return { glyph: '✕', text: 'DAILY LIMIT REACHED', tone: 'wait' };
  switch (link.kind) {
    case 'empty':
      return null;
    case 'invalid':
      return { glyph: '✕', text: 'NOT A YOUTUBE LINK', tone: 'wait' };
    case 'rickroll':
      return { glyph: '▶', text: 'NICE TRY. WE KNOW THAT ONE.', tone: 'wait' };
    case 'long':
      return { glyph: '✕', text: 'SHORTS ONLY, NOT FULL VIDEOS', tone: 'wait' };
    default:
      return { glyph: '▶', text: 'LINK READ', tone: 'ok' };
  }
}

function failureFrom(err: unknown): Outcome {
  if (err instanceof ApiError) {
    switch (err.status) {
      case 400:
        return { kind: 'fail', check: null, state: '', status: 'NOT A YOUTUBE SHORT LINK' };
      case 409:
        return {
          kind: 'fail',
          check: 'catalog',
          state: /catalog/i.test(err.detail) ? 'ALREADY IN THE CATALOG' : 'ALREADY SUGGESTED',
          status: 'NOT ACCEPTED',
        };
      case 422:
        return { kind: 'fail', check: 'vertical', state: 'NOT A 9:16 SHORT', status: 'NOT ACCEPTED' };
      case 429:
        return { kind: 'fail', check: null, state: '', status: 'DAILY LIMIT REACHED' };
      default:
        return { kind: 'fail', check: null, state: '', status: err.detail || 'SUBMIT FAILED' };
    }
  }
  return { kind: 'fail', check: null, state: '', status: 'SUBMIT FAILED' };
}

export function ClubSuggestPage() {
  const navigate = useNavigate();
  const { user, config } = useApp();
  const isMember = Boolean(user && !user.is_guest);
  const inputId = useId();
  const statusId = useId();
  const rewardId = useId();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const leaveTimer = useRef<number | null>(null);

  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>({ kind: 'none' });
  const [mySubs, setMySubs] = useState<SubmissionItem[] | null>(null);

  useEffect(() => {
    if (!isMember) return;
    api.getMySubmissions().then(setMySubs).catch(() => setMySubs(null));
  }, [isMember]);

  useEffect(
    () => () => {
      if (leaveTimer.current) window.clearTimeout(leaveTimer.current);
    },
    [],
  );

  if (!isMember) {
    return (
      <>
        <ScreenHeader title="SUGGEST A SHORT" />
        <GuestLockWall
          title="SAVE YOUR TAPES TO SUGGEST"
          description="Your name goes on every tape you bring in."
          secondaryLink={{ label: 'Hall of Fame', to: '/club/hall-of-fame' }}
        />
      </>
    );
  }

  const limits = clubLimits(config);
  const left = outcome.kind === 'fail' && outcome.status === 'DAILY LIMIT REACHED' ? 0 : suggestionsLeftToday(mySubs, limits.dailySubmissions);
  const link = parseShortLink(url);
  const checks = buildChecks(link, outcome);
  const status = buildStatus(link, outcome, left);
  const hasCandidate = link.kind === 'short' || link.kind === 'long';
  // A failed check needs a new link; a failure without a check (network…) can be retried as is.
  const canSubmit =
    hasCandidate && left !== 0 && !busy && (outcome.kind === 'none' || (outcome.kind === 'fail' && outcome.check === null));
  const linkId = link.kind === 'empty' || link.kind === 'invalid' ? null : link.id;

  const changeUrl = (next: string) => {
    setUrl(next);
    if (outcome.kind !== 'none') setOutcome({ kind: 'none' });
  };

  const canPaste = typeof navigator !== 'undefined' && typeof navigator.clipboard?.readText === 'function';
  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) changeUrl(text.trim());
    } catch {
      inputRef.current?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    try {
      const created = await api.submitShort(url.trim());
      setOutcome({ kind: 'ok' });
      setMySubs((prev) => (prev ? [created, ...prev] : prev));
      sound.latchPop();
      leaveTimer.current = window.setTimeout(() => navigate('/club/vote?tab=mine', { replace: true }), 1200);
    } catch (err) {
      setOutcome(failureFrom(err));
    } finally {
      setBusy(false);
    }
  };

  const threshold = limits.voteThreshold;
  const windowDays = limits.voteWindowDays;
  const boosters = limits.rewardBoosters;
  const shards = limits.rewardShards;
  const packName = limits.cardsPerBooster ? `${limits.cardsPerBooster}-pack` : 'pack';
  const stepOneOn = hasCandidate || outcome.kind === 'ok';

  return (
    <div className={s.page}>
      <ScreenHeader
        title="SUGGEST A SHORT"
        right={
          left != null && limits.dailySubmissions != null ? (
            <LcdChip
              tone={left === 0 ? 'amber' : 'green'}
              role="img"
              aria-label={`${left} of ${limits.dailySubmissions} suggestions left today`}
              className={s.todayChip}
            >
              {left}/{limits.dailySubmissions} TODAY
            </LcdChip>
          ) : undefined
        }
      />

      <form className={s.form} onSubmit={handleSubmit} noValidate>
        <div className={s.field}>
          <label htmlFor={inputId} className={s.label}>
            YouTube Short link
          </label>
          <div className={s.inputRow}>
            <input
              ref={inputRef}
              id={inputId}
              className={s.input}
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              placeholder="youtube.com/shorts/…"
              value={url}
              onChange={(e) => changeUrl(e.target.value)}
              aria-describedby={statusId}
              aria-invalid={outcome.kind === 'fail' || link.kind === 'invalid' || undefined}
            />
            {canPaste && (
              <Key variant="dark" className={s.paste} onClick={paste}>
                PASTE
              </Key>
            )}
          </div>
          <span id={statusId} role="status" className={[s.status, status ? TONE_CLASS[status.tone] : ''].join(' ')}>
            {status && (
              <>
                <span aria-hidden="true">{status.glyph} </span>
                {status.text}
              </>
            )}
          </span>
        </div>

        <div className={s.checksRow}>
          <span
            className={[s.preview, linkId ? '' : s.previewEmpty].join(' ')}
            role={linkId ? 'img' : undefined}
            aria-label={linkId ? `Short ${linkId}` : undefined}
            aria-hidden={linkId ? undefined : true}
          >
            {busy && <span className={s.scan} aria-hidden="true" />}
            <span className={s.previewPlay} aria-hidden="true" />
            {linkId && (
              <span className={s.previewId} aria-hidden="true">
                {linkId}
              </span>
            )}
          </span>
          <ul className={s.checks} aria-label="Automatic checks">
            {checks.map((c) => (
              <li key={c.label} className={s.check}>
                <span className={[s.checkLed, TONE_CLASS[c.tone]].join(' ')} aria-hidden="true" />
                <span className={s.checkText}>
                  <span className={s.checkLabel}>{c.label}</span>
                  <span className={[s.checkState, TONE_CLASS[c.tone]].join(' ')}>{c.state}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <ol className={s.steps} aria-label="What happens next">
          <li className={s.step}>
            <span className={stepOneOn ? s.stepBarOn : s.stepBar} aria-hidden="true" />
            <span className={s.stepName}>1 · CHECKS</span>
            <span className={stepOneOn ? s.stepValueOn : s.stepValue}>INSTANT</span>
          </li>
          <li className={s.step}>
            <span className={outcome.kind === 'ok' ? s.stepBarOn : s.stepBar} aria-hidden="true" />
            <span className={s.stepName}>2 · VOTES</span>
            {threshold != null && windowDays != null && (
              <span className={outcome.kind === 'ok' ? s.stepValueOn : s.stepValue}>
                {threshold} IN {windowDays} DAYS
              </span>
            )}
          </li>
          <li className={s.step}>
            <span className={s.stepBar} aria-hidden="true" />
            <span className={s.stepName}>3 · AI JURY</span>
            <span className={s.stepValue}>ORIGINALS ONLY</span>
          </li>
        </ol>

        <section className={s.reward} aria-labelledby={rewardId}>
          <span
            className={s.sticker}
            role="img"
            aria-label={user?.username ? `Suggested by @${user.username}, printed on the tape` : 'Your name, printed on the tape'}
          >
            <span className={s.stickerHead}>SUGGESTED BY</span>
            {user?.username && <span className={s.stickerName}>@{user.username}</span>}
            <span className={s.stickerRule} />
            <span className={s.stickerFoot}>PRINTED ON THE TAPE</span>
          </span>
          <span className={s.rewardText}>
            <h2 id={rewardId} className={s.rewardTitle}>
              IF IT GETS IN
            </h2>
            {boosters != null && boosters > 0 && (
              <span className={s.rewardLine}>
                {boosters} free {packName}
                {boosters > 1 ? 's' : ''}
              </span>
            )}
            {shards != null && shards > 0 && (
              <span className={s.rewardLine}>
                <ShardIcon size={10} color="var(--lcd-green)" />
                {shards} Spools
              </span>
            )}
          </span>
        </section>

        <div className={s.footer}>
          <Key
            type="submit"
            variant="alu"
            size="lg"
            block
            disabled={!canSubmit}
            aria-busy={busy || undefined}
            icon={
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12l4.5 4.5L19 7" />
              </svg>
            }
          >
            {busy ? 'CHECKING…' : 'SUBMIT FOR THE VOTE'}
          </Key>
        </div>
      </form>
    </div>
  );
}
