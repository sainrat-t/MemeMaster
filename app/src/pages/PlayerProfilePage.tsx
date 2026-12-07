import React, { useEffect, useMemo, useState } from 'react';
import { Library, Share2 } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { api } from '../api/api';
import { ARCHETYPE_META, normalizeTheme, resolveMmDvNumber } from '../api/cardMapper';
import type { ShowcaseData, UserCard } from '../api/types';
import { CassetteFace, KeyLink, LcdPanel, ScreenHeader, SectionLabel, SectionRow, cardToCassette, rarityBg, rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import s from './PlayerProfilePage.module.css';

function SwapGlyph() {
  return (
    <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5" />
    </svg>
  );
}

/** The copy you would give away first: no finish, no serial, not upgraded, not in an open offer. */
function spareScore(c: UserCard): number {
  return (
    (c.holo_variant && c.holo_variant !== 'none' ? 4 : 0) +
    (c.serial_number ? 8 : 0) +
    (c.is_early_pull ? 2 : 0) +
    (c.locked_by_trade_id ? 100 : 0)
  );
}

export function PlayerProfilePage({ handleProp }: { handleProp?: string }) {
  const params = useParams();
  const { user, showToast } = useApp();
  const raw = handleProp || params.username || '';
  const username = raw.startsWith('@') ? raw.slice(1) : raw;

  const [showcase, setShowcase] = useState<ShowcaseData | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [mine, setMine] = useState<UserCard[] | null>(null);

  const isMe = Boolean(user?.username && user.username.toLowerCase() === username.toLowerCase());
  const viewerId = user?.id;

  useEffect(() => {
    if (!username) return;
    let active = true;
    setShowcase(null);
    setNotFound(false);
    api
      .getShowcase(username)
      .then((d) => active && setShowcase(d))
      .catch(() => active && setNotFound(true));
    return () => {
      active = false;
    };
  }, [username]);

  useEffect(() => {
    if (!viewerId || isMe) return;
    let active = true;
    api
      .getInventory({ limit: 300 })
      .then((cards) => active && setMine(cards))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [viewerId, isMe]);

  const copiesByVideo = useMemo(() => {
    const m = new Map<string, UserCard[]>();
    mine?.forEach((c) => {
      if (c.is_recycled) return;
      const list = m.get(c.video_id) || [];
      list.push(c);
      m.set(c.video_id, list);
    });
    return m;
  }, [mine]);

  const share = async () => {
    sound.click(1.0);
    const url = `${window.location.origin}/@${showcase?.username ?? username}`;
    if (navigator.share) {
      await navigator.share({ title: `@${showcase?.username ?? username}`, url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('LINK COPIED');
    } catch {
      showToast(url);
    }
  };

  if (notFound) {
    return (
      <div className={s.screen}>
        <ScreenHeader title="PLAYER" />
        <div className={s.body}>
          <LcdPanel tone="dim" className={s.notFound}>
            @{username.toUpperCase()} · NOT FOUND
          </LcdPanel>
        </div>
      </div>
    );
  }

  if (!showcase) {
    return (
      <div className={s.screen}>
        <ScreenHeader title="PLAYER" />
      </div>
    );
  }

  const wishlist = showcase.wishlist ?? [];
  const rows = wishlist.map((w) => {
    const copies = copiesByVideo.get(w.video_id) ?? [];
    return { short: w, copies };
  });
  const matches = rows.filter((r) => r.copies.length >= 2);
  const firstMatch = matches[0];
  const spare = firstMatch ? [...firstMatch.copies].sort((a, b) => spareScore(a) - spareScore(b))[0] : undefined;
  const canSwap = Boolean(user && !user.is_guest);
  const offerable = canSwap && spare && !spare.locked_by_trade_id ? spare : undefined;

  // Guests land on the locked SWAP screen; visitors without a session on /welcome.
  const swapTo = !user
    ? '/welcome'
    : !canSwap
      ? '/swap'
      : offerable
        ? `/swap/new?cardId=${encodeURIComponent(offerable.id)}`
        : '/swap/new';
  const knowsMine = Boolean(user && !isMe && mine);

  return (
    <div className={s.screen}>
      <ScreenHeader title="PLAYER" />

      <div className={s.body}>
        <section aria-label="Identity" className={s.identity}>
          <span aria-hidden="true" className={s.stripe} />
          <span aria-hidden="true" className={s.caddyBox}>
            <Library size={22} aria-hidden="true" />
          </span>
          <div className={s.idText}>
            <h2 className={s.handle}>@{showcase.username}</h2>
          </div>
        </section>

        <ul aria-label="Stats" className={s.stats}>
          <li>
            <LcdPanel className={s.stat}>
              <span className={s.statValue}>{showcase.total_cards}</span>
              <span className={s.statKey}>CASSETTES</span>
            </LcdPanel>
          </li>
        </ul>

        {showcase.slots.length > 0 && (
          <section aria-labelledby="jr-show" className={s.section}>
            <SectionLabel id="jr-show">SHOWCASE</SectionLabel>
            <ul className={s.shelf} style={{ '--cols': Math.max(6, showcase.slots.length) } as React.CSSProperties}>
              {showcase.slots.map((c) => (
                <li key={c.id}>
                  <CassetteFace data={{ ...cardToCassette(c), isNew: false }} asStatic />
                </li>
              ))}
            </ul>
          </section>
        )}

        {rows.length > 0 && (
          <section aria-labelledby="jr-wish" className={s.section}>
            <SectionRow className={s.baseline}>
              <SectionLabel id="jr-wish">LOOKING FOR</SectionLabel>
              {knowsMine && matches.length > 0 && (
                <span className={s.matchCount}>
                  {matches.length} {matches.length === 1 ? 'DOUBLON' : 'DOUBLONS'} DANS TA VIDÉOTHÈQUE
                </span>
              )}
            </SectionRow>
            <ul className={s.wishList}>
              {rows.map(({ short, copies }) => {
                const theme = ARCHETYPE_META[normalizeTheme(short.theme)]?.short;
                const isMatch = knowsMine && copies.length >= 2;
                const isLost = short.status === 'lost_media' || Boolean(short.trade_only);
                const mmDv = `MM-DV #${resolveMmDvNumber(short.mm_dv_number, short.video_id)}`;
                return (
                  <li key={short.video_id} className={[s.wish, isMatch ? s.wishMatch : ''].join(' ')}>
                    <span aria-hidden="true" className={s.wishShell} style={{ background: rarityBg(short.current_rarity) }} />
                    <span className={s.wishText}>
                      <span
                        className={s.wishTitle}
                        style={isLost ? { color: '#e5484d', fontFamily: 'var(--font-display)', fontSize: 10, letterSpacing: '0.12em' } : undefined}
                      >
                        {isLost ? `ERASED · ${mmDv}` : short.clean_title}
                      </span>
                      <span className={s.wishMeta}>
                        {rarityName(short.current_rarity)}
                        {theme ? ` · ${theme}` : ''}
                        {isLost ? ' · TRADE ONLY' : ''}
                        {isLost && short.copies_left != null ? ` · ${short.copies_left} COPIES LEFT` : ''}
                      </span>
                    </span>
                    {knowsMine &&
                      (copies.length >= 2 ? (
                        <span className={[s.tag, s.tagMatch].join(' ')}>YOU HAVE ×{copies.length}</span>
                      ) : copies.length === 1 ? (
                        <span className={[s.tag, s.tagOne].join(' ')}>YOU HAVE 1</span>
                      ) : (
                        <span className={[s.tag, s.tagNone].join(' ')}>NONE YET</span>
                      ))}
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      <div className={s.dock}>
        <div className={s.dockRow}>
          {isMe ? (
            <KeyLink to="/me/showcase" variant="alu" size="lg" block>
              EDIT SHOWCASE
            </KeyLink>
          ) : (
            <KeyLink to={swapTo} variant="alu" size="lg" block icon={<SwapGlyph />}>
              PROPOSER UN ÉCHANGE
            </KeyLink>
          )}
          <button type="button" className={s.shareBtn} aria-label={`Share @${showcase.username}'s shelf`} onClick={share}>
            <Share2 size={18} aria-hidden="true" />
          </button>
        </div>
        {!isMe && offerable && (
          <p className={s.consequence}>
            L’offre commence avec ton exemplaire {offerable.short.clean_title}.
          </p>
        )}
      </div>
    </div>
  );
}
