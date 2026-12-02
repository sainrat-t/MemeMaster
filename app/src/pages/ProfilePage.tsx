import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import { ARCHETYPE_META, normalizeTheme } from '../api/cardMapper';
import type { AchievementItem, CollectionStats, ShowcaseData } from '../api/types';
import { CassetteFace, KeyLink, LcdPanel, SectionLabel, SectionRow, TextLink, cardToCassette } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import s from './ProfilePage.module.css';

const BADGE_ICON = {
  pull: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  early: 'M12 20V5M6 11l6-6 6 6',
  swap: 'M4 8h15l-3.5-3.5M20 16H5l3.5 3.5',
  god: 'M4 18h16M5 18l-1-9 5 4 3-7 3 7 5-4-1 9',
  archivist: 'M3 6h18v4H3zM5 10v9h14v-9M9 14h6',
};

function badgeIcon(code: string): string {
  if (code.includes('archivist')) return BADGE_ICON.archivist;
  if (code.includes('god')) return BADGE_ICON.god;
  if (code.includes('early')) return BADGE_ICON.early;
  if (code.includes('trade') || code.includes('swap')) return BADGE_ICON.swap;
  return BADGE_ICON.pull;
}

const BADGE_COLS = 6;

/** Navy caddy glyph used on ME and public profiles. */
export function CaddyGlyph({ className }: { className?: string }) {
  return (
    <span aria-hidden="true" className={[s.caddy, className || ''].join(' ')}>
      <span className={s.caddyHandle} />
      <span className={s.caddyBody} />
      <span className={s.caddyStripe} />
      <span className={s.caddyLatch} />
    </span>
  );
}

export function ShareGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 15V3M7 8l5-5 5 5M5 13v7h14v-7" />
    </svg>
  );
}

export function ProfilePage() {
  const { user, showToast } = useApp();
  const [stats, setStats] = useState<CollectionStats | null>(null);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [showcase, setShowcase] = useState<ShowcaseData | null>(null);
  const [taps, setTaps] = useState(0);
  const [rattleMsg, setRattleMsg] = useState(false);
  const msgTimer = useRef<number | undefined>(undefined);

  const userId = user?.id;
  const username = user?.username;

  useEffect(() => {
    if (!userId) return;
    api.getInventoryStats().then(setStats).catch(() => {});
    api.getAchievements().then(setAchievements).catch(() => {});
    if (username) {
      api.getShowcase(username).then(setShowcase).catch(() => {});
    }
  }, [userId, username]);

  useEffect(() => () => window.clearTimeout(msgTimer.current), []);

  if (!user) return null;

  const isGuest = user.is_guest || !user.username;
  const maxSlots = user.showcase_max_slots ?? showcase?.max_slots;
  const slots = showcase?.slots ?? [];
  const emptySlots = maxSlots ? Math.max(0, maxSlots - slots.length) : 0;

  const earned = achievements.filter((a) => a.unlocked);
  const locked = achievements.length - earned.length;
  const rowRemainder = earned.length === 0 ? BADGE_COLS : (BADGE_COLS - (earned.length % BADGE_COLS)) % BADGE_COLS;
  const hiddenTiles = Math.min(locked, rowRemainder);

  const themes = [...(stats?.by_theme ?? [])].sort((a, b) => b.owned_unique - a.owned_unique);

  const rattle = () => {
    const next = taps + 1;
    setTaps(next);
    sound.click(0.8);
    window.clearTimeout(msgTimer.current);
    if (next % 3 === 0) {
      setRattleMsg(true);
      msgTimer.current = window.setTimeout(() => setRattleMsg(false), 2500);
    } else {
      setRattleMsg(false);
    }
  };

  const share = async () => {
    if (!user.username) return;
    sound.click(1.0);
    const url = `${window.location.origin}/@${user.username}`;
    if (navigator.share) {
      await navigator.share({ title: `@${user.username}`, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('LINK COPIED');
    } catch {
      showToast(url);
    }
  };

  const rattleClass = taps === 0 ? '' : taps % 2 ? s.rattleA : s.rattleB;

  return (
    <div className={s.page}>
      <section aria-label="Identity" className={s.identity}>
        <span aria-hidden="true" className={s.stripe} />
        <button type="button" className={s.caddyBtn} aria-label="Your caddy" onClick={rattle}>
          <CaddyGlyph className={rattleClass} />
        </button>
        <div className={s.idText}>
          <h1 className={s.handle}>{user.username ? `@${user.username}` : 'GUEST CADDY'}</h1>
          <div aria-live="polite" className={s.idLine}>
            {rattleMsg ? (
              <span className={s.lcdLine}>RATTLE RATTLE... EMPTY</span>
            ) : isGuest ? (
              <Link to="/account" state={{ from: 'me' }} className={s.saveBanner} onClick={() => sound.click(1.0)}>
                <span className={s.notSaved}>
                  <span aria-hidden="true" className={s.amberDot} />
                  NOT SAVED
                </span>
                <span className={s.saveCta}>
                  SAVE MY TAPES
                  <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                </span>
              </Link>
            ) : null}
          </div>
        </div>
        {!isGuest && (
          <button type="button" className={s.shareBtn} aria-label="Share my profile" onClick={share}>
            <ShareGlyph />
          </button>
        )}
      </section>

      {stats && (
        <ul aria-label="Stats" className={s.stats}>
          <li>
            <LcdPanel className={s.stat}>
              <span className={s.statValue}>{stats.total_cards}</span>
              <span className={s.statKey}>TAPES</span>
            </LcdPanel>
          </li>
        </ul>
      )}

      <section aria-labelledby="pf-show" className={s.section}>
        <SectionRow>
          <SectionLabel id="pf-show">
            SHOWCASE{' '}
            {maxSlots ? (
              <span className={s.labelCount}>
                {slots.length}/{maxSlots}
              </span>
            ) : null}
          </SectionLabel>
          <KeyLink to="/me/showcase" variant="dark" size="sm" className={s.smallKey}>
            EDIT
          </KeyLink>
        </SectionRow>
        <ul className={s.shelf} style={{ '--cols': Math.max(6, maxSlots ?? 6) } as React.CSSProperties}>
          {slots.map((c) => (
            <li key={c.id}>
              <Link to={`/tape/${c.id}`} className={s.shelfLink} onClick={() => sound.click(1.0)}>
                <CassetteFace data={cardToCassette(c)} asStatic />
              </Link>
            </li>
          ))}
          {Array.from({ length: emptySlots }, (_, i) => (
            <li key={`empty-${i}`} aria-label="Empty slot" className={s.emptySlot} />
          ))}
        </ul>
      </section>

      {achievements.length > 0 && (
        <section aria-labelledby="pf-badges" className={s.section}>
          <SectionRow className={s.baseline}>
            <SectionLabel id="pf-badges">BADGES</SectionLabel>
            <span className={s.lcdText}>{earned.length} FOUND · ?? STILL HIDDEN</span>
          </SectionRow>
          <ul className={s.badges}>
            {earned.map((b) => (
              <li key={b.code} aria-label={`${b.title}, earned`} title={b.description} className={s.badge}>
                <span aria-hidden="true" className={[s.badgeDisc, s.badgeEarned].join(' ')}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <path d={badgeIcon(b.code)} />
                  </svg>
                </span>
                <span aria-hidden="true" className={s.badgeLabel}>
                  {b.title}
                </span>
              </li>
            ))}
            {Array.from({ length: hiddenTiles }, (_, i) => (
              <li key={`hidden-${i}`} aria-label="Hidden badge" className={s.badge}>
                <span aria-hidden="true" className={[s.badgeDisc, s.badgeHidden].join(' ')}>
                  ?
                </span>
                <span aria-hidden="true" className={[s.badgeLabel, s.badgeLabelDim].join(' ')}>
                  HIDDEN
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {themes.length > 0 && (
        <section aria-labelledby="pf-comp" className={s.sectionTight}>
          <SectionRow className={s.baseline}>
            <SectionLabel id="pf-comp">COMPLETION BY COMPARTMENT</SectionLabel>
            <TextLink to="/tapes" className={s.openCaddy}>
              Open caddy
            </TextLink>
          </SectionRow>
          <ul className={s.compList}>
            {themes.map((t) => {
              const code = normalizeTheme(t.theme);
              const name = ARCHETYPE_META[code]?.short ?? t.display_name.toUpperCase();
              const pct = t.total_active > 0 ? (t.owned_unique / t.total_active) * 100 : 0;
              const width = t.owned_unique > 0 ? Math.max(2, Math.min(100, pct)) : 0;
              return (
                <li key={t.theme}>
                  <Link
                    to={`/tapes/${code}`}
                    className={s.compRow}
                    aria-label={`${name}, ${t.owned_unique} of ${t.total_active} tapes`}
                    onClick={() => sound.click(1.0)}
                  >
                    <span className={s.compTab}>{name}</span>
                    <span aria-hidden="true" className={s.compBar}>
                      <span className={s.compFill} style={{ width: `${width}%` }} />
                    </span>
                    <span className={s.compValue}>
                      {String(t.owned_unique).padStart(3, '0')}/{t.total_active}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
