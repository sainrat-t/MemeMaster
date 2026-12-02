import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import type { NotificationItem } from '../api/types';
import { Key, ScreenHeader, SectionLabel } from '../components/ui';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { isSameDay, timeAgo, useNow } from './homeKit';
import s from './NotificationsPage.module.css';

type Kind = NotificationItem['kind'];

const KIND: Record<Kind, { label: string; tone: string; icon: string }> = {
  trade_offer: { label: 'SWAP', tone: s.toneSwap, icon: 'M4 8h15l-3.5-3.5M20 16H5l3.5 3.5' },
  early_pull: { label: 'EARLY PULL', tone: s.toneEarly, icon: 'M12 19V5M5 12l7-7 7 7' },
  recharge: { label: 'BOOSTERS', tone: s.tonePacks, icon: 'M12 5l8 9H4zM4 18h16' },
  lost_media: { label: 'LOST MEDIA', tone: s.toneLost, icon: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6' },
  submission_votes: { label: 'CLUB', tone: s.toneClub, icon: 'M5 12l4.5 4.5L19 7' },
  event: {
    label: 'EVENT',
    tone: s.toneEvent,
    icon: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  },
  box_complete: {
    label: 'BOX SET',
    tone: s.toneEvent,
    icon: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  },
  system: { label: 'SYSTEM', tone: s.toneClub, icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 11v6M12 7.5v.5' },
};

export function NotificationsPage() {
  const { refreshAll, showToast } = useApp();
  const now = useNow(30000);
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [caughtUp, setCaughtUp] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .getNotifications()
      .then((list) => setItems([...list].sort((a, b) => b.created_at.localeCompare(a.created_at))))
      .catch(() => setItems([]));
  }, []);

  const unread = items ? items.filter((n) => !n.is_read).length : 0;

  const markAll = async () => {
    setBusy(true);
    try {
      await api.markNotificationsRead();
      setItems((list) => (list ? list.map((n) => ({ ...n, is_read: true })) : list));
      setCaughtUp(true);
      refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed');
    } finally {
      setBusy(false);
    }
  };

  const sub =
    unread > 0 ? (
      <span role="status">{unread} NEW</span>
    ) : caughtUp ? (
      <span role="status" className={s.caughtUp}>
        ALL CAUGHT UP
      </span>
    ) : undefined;

  const groups = items
    ? [
        { title: 'TODAY', list: items.filter((n) => isSameDay(n.created_at, now)) },
        { title: 'EARLIER', list: items.filter((n) => !isSameDay(n.created_at, now)) },
      ].filter((g) => g.list.length > 0)
    : [];

  return (
    <>
      <ScreenHeader
        title="NOTIFICATIONS"
        sub={sub}
        right={
          <Key variant="dark" size="sm" className={s.markAll} disabled={busy || unread === 0} onClick={markAll}>
            MARK ALL READ
          </Key>
        }
      />

      <div className={s.page}>
        {groups.map((g) => (
          <section key={g.title} aria-labelledby={`notifs-${g.title}`} className={s.group}>
            <SectionLabel id={`notifs-${g.title}`}>{g.title}</SectionLabel>
            <ul className={s.list}>
              {g.list.map((n) => {
                const meta = KIND[n.kind] ?? KIND.system;
                const when = timeAgo(n.created_at, now);
                const text = n.body || n.title;
                return (
                  <li key={n.id}>
                    <Link
                      to={n.link_path || '/'}
                      className={[s.item, meta.tone, n.is_read ? '' : s.unread].join(' ')}
                      aria-label={`${meta.label}, ${when}${n.is_read ? '' : ', unread'}: ${text}`}
                      onClick={() => sound.click(1.0)}
                    >
                      <span aria-hidden="true" className={s.tile}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d={meta.icon} />
                        </svg>
                      </span>
                      <span className={s.body}>
                        <span className={s.meta}>
                          <span className={s.kind}>{meta.label}</span>
                          <span className={s.when}>{when}</span>
                        </span>
                        <span className={s.text}>{text}</span>
                      </span>
                      <span aria-hidden="true" className={s.dot} />
                      <ChevronRight size={12} strokeWidth={2.6} aria-hidden="true" className={s.chev} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}

        {items && (
          <div aria-hidden="true" className={s.end}>
            <span className={s.rule} />
            <span className={s.endLabel}>
              <span className={s.endSquare} />
              END OF TAPE
            </span>
            <span className={s.rule} />
          </div>
        )}
      </div>
    </>
  );
}
