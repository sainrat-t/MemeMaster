import React, { useEffect, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type { NotificationItem } from '../api/types';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, LigneCarte } from '../ui';
import { isSameDay, timeAgo, useNow } from './homeKit';
import s from './NotificationsPage.module.css';

type Kind = NotificationItem['kind'];

const KIND: Record<Kind, { label: string; tone: string; icon: string }> = {
  trade_offer: { label: 'ÉCHANGE', tone: s.toneSwap, icon: 'M4 8h15l-3.5-3.5M20 16H5l3.5 3.5' },
  early_pull: { label: 'MONTÉE', tone: s.toneEarly, icon: 'M12 19V5M5 12l7-7 7 7' },
  recharge: { label: 'PACKS', tone: s.tonePacks, icon: 'M12 5l8 9H4zM4 18h16' },
  lost_media: { label: 'ARCHIVÉ', tone: s.toneLost, icon: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6' },
  submission_votes: { label: 'CINÉMA', tone: s.toneClub, icon: 'M5 12l4.5 4.5L19 7' },
  event: {
    label: 'ÉVÉNEMENT',
    tone: s.toneEvent,
    icon: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  },
  box_complete: {
    label: 'COFFRET',
    tone: s.toneEvent,
    icon: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z',
  },
  admin_gift: {
    label: 'CADEAU',
    tone: s.toneEvent,
    icon: 'M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  },
  system: { label: 'SYSTÈME', tone: s.toneClub, icon: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 11v6M12 7.5v.5' },
};

export function NotificationsPage() {
  const navigate = useNavigate();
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
      showToast(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  };

  const groups = items
    ? [
        { title: 'AUJOURD’HUI', list: items.filter((n) => isSameDay(n.created_at, now)) },
        { title: 'PLUS TÔT', list: items.filter((n) => !isSameDay(n.created_at, now)) },
      ].filter((g) => g.list.length > 0)
    : [];

  return (
    <LieuScreen
      titre="NOTIFICATIONS"
      onRetour={() => navigate('/')}
      actionEntete={
        unread > 0 ? (
          <Bouton variante="secondaire" compact disabled={busy} onClick={markAll}>
            TOUT LU ({unread})
          </Bouton>
        ) : caughtUp ? (
          <Etiquette ton="succes">TOUT EST LU</Etiquette>
        ) : undefined
      }
      panneau={
        <div className={s.page}>
          {items === null ? (
            <Carte categorie="NOTIFICATIONS">
              <LigneCarte dim libelle="Chargement des notifications…" />
            </Carte>
          ) : groups.length === 0 ? (
            <Carte categorie="NOTIFICATIONS">
              <LigneCarte dim libelle="Aucune notification pour le moment." />
            </Carte>
          ) : (
            groups.map((g) => (
              <section key={g.title} aria-labelledby={`notifs-${g.title}`} className={s.group}>
                <h2 id={`notifs-${g.title}`} className={s.groupTitle}>
                  {g.title}
                </h2>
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
                          aria-label={`${meta.label}, ${when}${n.is_read ? '' : ', non lue'}: ${text}`}
                          onClick={() => sound.click(1.0)}
                        >
                          <span aria-hidden="true" className={s.tile}>
                            <svg
                              width="20"
                              height="20"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            >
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
                          <ChevronRight size={14} strokeWidth={2.5} aria-hidden="true" className={s.chev} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))
          )}

          {items && groups.length > 0 && (
            <div aria-hidden="true" className={s.end}>
              <span className={s.rule} />
              <span className={s.endLabel}>
                <span className={s.endSquare} />
                FIN DE BOBINE
              </span>
              <span className={s.rule} />
            </div>
          )}
        </div>
      }
    />
  );
}
