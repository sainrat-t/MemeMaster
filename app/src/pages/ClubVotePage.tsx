import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import type { SubmissionItem } from '../api/types';
import { GuestLockWall } from '../components/GuestLockWall';
import { Key, KeyLink, LcdChip, LcdPanel } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { clubLimits, suggestionsLeftToday } from './clubShared';
import s from './ClubVotePage.module.css';

type Tab = 'vote' | 'mine';
type LoadState = 'loading' | 'ready' | 'error';

/** Placeholder covers until the API sends a thumbnail (hf-club palette). */
const THUMBS = [
  'linear-gradient(160deg, #3D7BFF 0%, #1B2952 70%)',
  'linear-gradient(160deg, #F2902A 0%, #5A2410 75%)',
  'linear-gradient(160deg, #A8F07A 0%, #1D2A1B 75%)',
  'linear-gradient(160deg, #9B5CFF 0%, #22123F 75%)',
];

function thumbFor(videoId: string): string {
  let h = 0;
  for (let i = 0; i < videoId.length; i++) h = (h * 31 + videoId.charCodeAt(i)) >>> 0;
  return THUMBS[h % THUMBS.length];
}

function titleOf(sub: SubmissionItem): string {
  return sub.title_preview || sub.video_id;
}

function daysLeft(days: number | undefined): string | null {
  if (days == null || days <= 0) return null;
  return days === 1 ? '1 DAY LEFT' : `${days} DAYS LEFT`;
}

function reachedJury(sub: SubmissionItem, threshold: number | null): boolean {
  if (sub.status === 'pending_review' || sub.status === 'processing') return true;
  return threshold != null && (sub.vote_count ?? 0) >= threshold;
}

function TitleRow() {
  return (
    <div className={s.titleRow}>
      <h1 className={s.title}>CLUB</h1>
      <span className={s.titleSub}>THE NEXT TAPES ARE PICKED HERE</span>
    </div>
  );
}

/** Static cover: opens the Short on YouTube, never mounts a player. */
function ShortThumb({ sub }: { sub: SubmissionItem }) {
  return (
    <a
      className={s.thumb}
      href={`https://www.youtube.com/shorts/${encodeURIComponent(sub.video_id)}`}
      target="_blank"
      rel="noopener noreferrer"
      style={{ background: thumbFor(sub.video_id) }}
      aria-label={`Watch ${titleOf(sub)} on YouTube`}
    >
      <span className={s.play} aria-hidden="true" />
    </a>
  );
}

function VoteMeter({ count, threshold, right }: { count: number; threshold: number | null; right: string | null }) {
  if (threshold == null || threshold <= 0) {
    return (
      <span className={s.counts}>
        <span className={s.countValue}>{count}</span>
        {right && <span className={s.countRight}>{right}</span>}
      </span>
    );
  }
  const lit = Math.min(10, Math.floor((count * 10) / threshold));
  const digits = String(threshold).length;
  return (
    <>
      <span className={s.bar} role="img" aria-label={`${count} of ${threshold} votes`}>
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={i < lit ? s.segOn : s.seg} />
        ))}
      </span>
      <span className={s.counts} aria-hidden="true">
        <span className={s.countValue}>
          {String(count).padStart(digits, '0')} / {threshold}
        </span>
        {right && <span className={s.countRight}>{right}</span>}
      </span>
      {right && <span className={s.srOnly}>{right}</span>}
    </>
  );
}

interface VoteRowProps {
  sub: SubmissionItem;
  threshold: number | null;
  busy: boolean;
  stamped: boolean;
  onVote: (sub: SubmissionItem) => void;
}

function VoteRow({ sub, threshold, busy, stamped, onVote }: VoteRowProps) {
  const thr = sub.vote_threshold ?? threshold;
  const count = sub.vote_count ?? 0;
  const voted = Boolean(sub.user_has_voted);
  const title = titleOf(sub);
  const atJury = reachedJury(sub, thr);
  return (
    <li>
      <article className={s.card}>
        <ShortThumb sub={sub} />
        <div className={s.body}>
          <h3 className={s.cardTitle}>{title}</h3>
          {sub.submitted_by_username && (
            <Link to={`/@${sub.submitted_by_username}`} className={s.by}>
              suggested by&nbsp;<span className={s.byName}>@{sub.submitted_by_username}</span>
            </Link>
          )}
          <VoteMeter count={count} threshold={thr} right={atJury ? 'JURY NEXT' : daysLeft(sub.days_remaining)} />
        </div>
        <button
          type="button"
          className={s.voteKey}
          aria-pressed={voted}
          aria-busy={busy || undefined}
          disabled={voted || busy}
          aria-label={voted ? `You voted for ${title}` : `Vote for ${title}`}
          onClick={() => {
            sound.click(1.1);
            onVote(sub);
          }}
        >
          <span className={s.led} aria-hidden="true" />
          {voted ? 'VOTED' : 'VOTE'}
        </button>
        {stamped && (
          <span className={s.stamp} aria-hidden="true">
            TO THE JURY
          </span>
        )}
      </article>
    </li>
  );
}

function pickChip(sub: SubmissionItem, threshold: number | null): { label: string; tone: 'green' | 'amber' | 'red' | 'dim' } | null {
  switch (sub.status) {
    case 'approved':
      return { label: 'APPROVED', tone: 'green' };
    case 'rejected':
      return { label: 'REJECTED', tone: 'red' };
    case 'processing':
    case 'pending_review':
      return { label: 'AI JURY', tone: 'amber' };
    default:
      if (reachedJury(sub, threshold)) return { label: 'AI JURY', tone: 'amber' };
      if (sub.days_remaining === 0) return { label: 'VOTE CLOSED', tone: 'dim' };
      return null;
  }
}

function PickRow({ sub, threshold }: { sub: SubmissionItem; threshold: number | null }) {
  const thr = sub.vote_threshold ?? threshold;
  const chip = pickChip(sub, thr);
  const inVote = sub.status === 'queued' || sub.status === 'pending_review' || sub.status === 'processing';
  const open = sub.status === 'queued' && !reachedJury(sub, thr);
  return (
    <li>
      <article className={s.card}>
        <ShortThumb sub={sub} />
        <div className={s.body}>
          <h3 className={s.cardTitle}>{titleOf(sub)}</h3>
          {chip && (
            <LcdChip tone={chip.tone} className={s.pickChip}>
              {chip.label}
            </LcdChip>
          )}
          {sub.status === 'approved' && sub.reward_granted && <span className={s.note}>REWARD SENT</span>}
          {sub.status === 'rejected' && sub.rejection_reason && <span className={s.reason}>{sub.rejection_reason}</span>}
          {inVote && <VoteMeter count={sub.vote_count ?? 0} threshold={thr} right={open ? daysLeft(sub.days_remaining) : null} />}
        </div>
      </article>
    </li>
  );
}

function SkeletonList() {
  return (
    <ul className={s.list} aria-busy="true" aria-label="Loading">
      {[0, 1, 2].map((i) => (
        <li key={i} className={s.skeleton} aria-hidden="true" />
      ))}
    </ul>
  );
}

export function ClubVotePage() {
  const { user, config, showToast } = useApp();
  const isMember = Boolean(user && !user.is_guest);
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('tab') === 'mine' ? 'mine' : 'vote';

  const [publicSubs, setPublicSubs] = useState<SubmissionItem[]>([]);
  const [mySubs, setMySubs] = useState<SubmissionItem[] | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [stamped, setStamped] = useState<Set<string>>(() => new Set());
  const [announce, setAnnounce] = useState('');

  const limits = clubLimits(config);
  const leftToday = suggestionsLeftToday(mySubs, limits.dailySubmissions);

  const load = useCallback(async () => {
    setLoadState('loading');
    try {
      const [pub, mine] = await Promise.all([
        api.getPublicSubmissions(),
        api.getMySubmissions().catch(() => null),
      ]);
      setPublicSubs(pub);
      setMySubs(mine);
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    if (isMember) {
      load();
      return;
    }
    // Guests only get the count, as the hook on the lock wall.
    api.getPublicSubmissions().then(setPublicSubs).catch(() => {});
  }, [isMember, load]);

  if (!isMember) {
    return (
      <>
        <div className={s.guestHead}>
          <TitleRow />
        </div>
        <GuestLockWall
          title="SAVE YOUR TAPES TO VOTE"
          description="Vote on the next tapes. Suggest your own."
          secondaryLink={{ label: 'Hall of Fame', to: '/club/hall-of-fame' }}
        >
          {publicSubs.length > 0 && (
            <LcdPanel className={s.guestHook}>
              {publicSubs.length} {publicSubs.length === 1 ? 'SHORT' : 'SHORTS'} IN THE VOTE
            </LcdPanel>
          )}
        </GuestLockWall>
      </>
    );
  }

  const setTab = (next: Tab) => {
    sound.click(1.0);
    setParams(next === 'mine' ? { tab: 'mine' } : {}, { replace: true });
  };

  const handleVote = async (sub: SubmissionItem) => {
    if (busyId) return;
    setBusyId(sub.id);
    const before = sub.vote_count ?? 0;
    try {
      const updated = await api.voteSubmission(sub.id);
      const merge = (x: SubmissionItem) => (x.id === sub.id ? { ...x, ...updated } : x);
      setPublicSubs((prev) => prev.map(merge));
      setMySubs((prev) => (prev ? prev.map(merge) : prev));
      const thr = updated.vote_threshold ?? sub.vote_threshold ?? limits.voteThreshold;
      if (thr != null && before < thr && (updated.vote_count ?? 0) >= thr) {
        setStamped((prev) => new Set(prev).add(sub.id));
        sound.latchPop();
        setAnnounce(`${titleOf(sub)}: to the jury`);
      } else {
        setAnnounce(`Voted for ${titleOf(sub)}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Vote failed');
    } finally {
      setBusyId(null);
    }
  };

  const renderList = () => {
    if (loadState === 'loading') return <SkeletonList />;
    if (loadState === 'error' || (tab === 'mine' && mySubs == null)) {
      return (
        <div className={s.stateBox}>
          <LcdPanel tone="amber">LOAD FAILED</LcdPanel>
          <Key variant="dark" onClick={load}>
            RETRY
          </Key>
        </div>
      );
    }
    if (tab === 'vote') {
      if (publicSubs.length === 0) return <LcdPanel tone="dim" className={s.empty}>NOTHING TO VOTE ON</LcdPanel>;
      return (
        <ul className={s.list} aria-label="Shorts in the vote">
          {publicSubs.map((sub) => (
            <VoteRow
              key={sub.id}
              sub={sub}
              threshold={limits.voteThreshold}
              busy={busyId === sub.id}
              stamped={stamped.has(sub.id)}
              onVote={handleVote}
            />
          ))}
        </ul>
      );
    }
    const mine = mySubs || [];
    if (mine.length === 0) return <LcdPanel tone="dim" className={s.empty}>NO PICKS YET</LcdPanel>;
    return (
      <ul className={s.list} aria-label="My picks">
        {mine.map((sub) => (
          <PickRow key={sub.id} sub={sub} threshold={limits.voteThreshold} />
        ))}
      </ul>
    );
  };

  return (
    <div className={s.page}>
      <TitleRow />

      <div role="group" aria-label="Club sections" className={s.tabs}>
        <button type="button" className={s.tab} aria-pressed={tab === 'vote'} onClick={() => setTab('vote')}>
          VOTE
        </button>
        <button type="button" className={s.tab} aria-pressed={tab === 'mine'} onClick={() => setTab('mine')}>
          MY PICKS
          {mySubs && mySubs.length > 0 && <span className={s.tabCount}>{mySubs.length}</span>}
        </button>
        <Link to="/club/hall-of-fame" className={s.tab} onClick={() => sound.click(1.0)}>
          HALL OF FAME
        </Link>
      </div>

      <KeyLink
        to="/club/suggest"
        variant="alu"
        size="lg"
        block
        className={s.suggest}
        icon={
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        }
      >
        <span className={s.suggestLabel}>SUGGEST A SHORT</span>
        {leftToday != null && (
          <span className={leftToday === 0 ? s.keyChipEmpty : s.keyChip}>{leftToday} LEFT TODAY</span>
        )}
      </KeyLink>

      {renderList()}

      <span className={s.srOnly} role="status" aria-live="polite">
        {announce}
      </span>
    </div>
  );
}
