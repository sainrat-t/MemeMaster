import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import type { NotificationItem } from '../api/types';
import { useApp } from '../context/AppContext';
import { usePacks } from '../hooks/usePacks';
import { getLazarePortraitUrl } from '../poc/scene/village/portraitRenderer.js';
import { sound } from '../poc/sound.js';
import { EnTeteAppli } from '../ui';

type SenderId = 'guichet' | 'boby' | 'cineclub' | 'boxoffice' | 'floyd' | 'lazare';

interface SenderMeta {
  id: SenderId;
  nom: string;
  sousTitre: string;
  avatarSrc: string;
  isBoby?: boolean;
}

const SENDERS: Record<SenderId, SenderMeta> = {
  guichet: {
    id: 'guichet',
    nom: 'Le Guichet',
    sousTitre: 'Packs et cadeaux',
    avatarSrc: '/ile-c/icones/boutique.svg',
  },
  boby: {
    id: 'boby',
    nom: 'Boby',
    sousTitre: 'Conseils et système',
    avatarSrc: '/ile-c/boby-portrait.png',
    isBoby: true,
  },
  floyd: {
    id: 'floyd',
    nom: 'Floyd',
    sousTitre: 'Le facteur, sur FloydBook',
    avatarSrc: '/ile-c/icones/floydbook.svg',
  },
  lazare: {
    id: 'lazare',
    nom: 'Lazare',
    sousTitre: 'Le capitaine, au port',
    // Secours sans WebGL : son portrait est rendu en 3D
    avatarSrc: '/ile-c/icones/courrier.svg',
  },
  cineclub: {
    id: 'cineclub',
    nom: 'Ciné-Club',
    sousTitre: 'Échanges et défis',
    avatarSrc: '/ile-c/icones/cineclub.svg',
  },
  boxoffice: {
    id: 'boxoffice',
    nom: 'Le Piquant',
    sousTitre: 'Résultats et classements',
    avatarSrc: '/ile-c/icones/boxoffice.svg',
  },
};

function resolveSender(item: NotificationItem): SenderId {
  switch (item.kind) {
    case 'admin_gift':
    case 'recharge':
    case 'box_complete':
      return 'guichet';
    case 'trade_offer':
    case 'submission_votes':
      return 'cineclub';
    case 'floydbook':
      return 'floyd';
    case 'island':
      return 'lazare';
    case 'early_pull':
    case 'lost_media':
    case 'event':
    case 'system':
    default:
      if (
        item.link_path?.includes('box-office') ||
        item.link_path?.includes('hall-of-fame') ||
        item.link_path?.includes('tape-report') ||
        /box[- ]office|tape report/i.test(item.title || '')
      ) {
        return 'boxoffice';
      }
      return 'boby';
  }
}

/** Don de packs envoyé par l'équipe : seul message à porter l'emballage cadeau. */
const CADEAU_SRC = '/ile-c/objets/cadeau.svg';
const estCadeau = (n: NotificationItem) => n.kind === 'admin_gift';

function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Autre';
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function formatDayLabel(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return "Aujourd'hui";
  if (diffDays === 1) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' });
}

function formatTimeHHMM(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

function formatListTime(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return formatTimeHHMM(iso);
  if (diffDays === 1) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function SenderAvatar({ sender, size }: { sender: SenderMeta; size: number }) {
  return (
    <img
      src={(sender.id === 'lazare' && getLazarePortraitUrl()) || sender.avatarSrc}
      alt=""
      width={size}
      height={size}
      draggable={false}
      className={sender.isBoby || sender.id === 'lazare' ? 'ilec-msg__avatar ilec-courrier-avatar-boby' : 'ilec-msg__avatar'}
      style={{ width: size, height: size }}
    />
  );
}

export function CourrierPage() {
  const { refreshAll, showToast } = useApp();
  const packs = usePacks();
  const [items, setItems] = useState<NotificationItem[] | null>(null);
  const [activeSenderId, setActiveSenderId] = useState<SenderId | null>(null);
  const [busy, setBusy] = useState(false);

  const now = useMemo(() => new Date(), []);

  useEffect(() => {
    let cancelled = false;
    api
      .getNotifications()
      .then((list) => {
        if (!cancelled) {
          setItems([...list].sort((a, b) => b.created_at.localeCompare(a.created_at)));
        }
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const threads = useMemo(() => {
    if (!items) return [];
    const grouped = new Map<SenderId, NotificationItem[]>();
    for (const item of items) {
      const sid = resolveSender(item);
      const arr = grouped.get(sid) ?? [];
      arr.push(item);
      grouped.set(sid, arr);
    }
    return Array.from(grouped.entries())
      .map(([senderId, msgs]) => {
        const sortedDesc = [...msgs].sort((a, b) => b.created_at.localeCompare(a.created_at));
        const unreadCount = sortedDesc.filter((m) => !m.is_read).length;
        return {
          sender: SENDERS[senderId],
          messages: sortedDesc,
          latest: sortedDesc[0],
          unreadCount,
          cadeauNonLu: sortedDesc.some((m) => estCadeau(m) && !m.is_read),
        };
      })
      .sort((a, b) => b.latest.created_at.localeCompare(a.latest.created_at));
  }, [items]);

  const totalUnread = items ? items.filter((n) => !n.is_read).length : 0;

  const openThread = (senderId: SenderId) => {
    sound.click(1.02);
    setActiveSenderId(senderId);

    const unreadInThread = (items ?? []).filter(
      (n) => !n.is_read && resolveSender(n) === senderId,
    );
    if (unreadInThread.length > 0) {
      setItems((prev) =>
        prev
          ? prev.map((n) => (resolveSender(n) === senderId ? { ...n, is_read: true } : n))
          : prev,
      );
      void Promise.all(
        unreadInThread.map((n) => api.markNotificationRead(n.id).catch(() => {})),
      ).then(() => refreshAll());
    }
  };

  const markAllRead = async () => {
    setBusy(true);
    sound.click(1.0);
    try {
      await api.markNotificationsRead();
      setItems((prev) => (prev ? prev.map((n) => ({ ...n, is_read: true })) : prev));
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur');
    } finally {
      setBusy(false);
    }
  };

  // Vue conversation (bulles)
  if (activeSenderId) {
    const sender = SENDERS[activeSenderId];
    const msgsAsc = (items ?? [])
      .filter((n) => resolveSender(n) === activeSenderId)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    let prevDay = '';

    return (
      <div className="ilec-courrier-page">
        <EnTeteAppli
          conversation
          avatar={<SenderAvatar sender={sender} size={44} />}
          titre={sender.nom}
          sousTitre={sender.sousTitre}
          onRetour={() => setActiveSenderId(null)}
          retourLabel="Revenir au Courrier"
        />

        <div className="ilec-courrier-thread" role="log" aria-label={`Messages de ${sender.nom}`}>
          {msgsAsc.map((msg) => {
            const dk = dayKey(msg.created_at);
            const showDay = dk !== prevDay;
            prevDay = dk;

            const isGift = estCadeau(msg);
            const isRecharge = msg.kind === 'recharge';
            const target = msg.link_path || (isGift || isRecharge ? '/open' : null);
            const ctaLabel = isGift
              ? 'Ouvrir le cadeau'
              : isRecharge
                ? packs.disponibles > 0
                  ? `OPEN · ${packs.disponibles} prêt${packs.disponibles > 1 ? 's' : ''}`
                  : 'Aller au guichet'
                : msg.kind === 'island'
                  ? 'Embarquer'
                  : 'Voir';

            return (
              <React.Fragment key={msg.id}>
                {showDay && (
                  <span className="ilec-day">{formatDayLabel(msg.created_at, now)}</span>
                )}
                <div className={`ilec-bubble${isGift ? ' ilec-bubble--cadeau' : ''}`}>
                  {isGift && (
                    <span className="ilec-bubble__papier" aria-hidden="true">
                      <img src={CADEAU_SRC} alt="" draggable={false} />
                    </span>
                  )}
                  {isGift && msg.title && msg.body && (
                    <span className="ilec-bubble__titre">{msg.title}</span>
                  )}
                  <span className="ilec-bubble__text">{msg.body || msg.title}</span>
                  {target && (
                    <Link
                      to={target}
                      className={`ilec-btn ilec-btn--s ilec-courrier-cta${isRecharge ? ' ilec-btn--lagoon' : ''}`}
                      onClick={() => sound.click(1.06)}
                    >
                      {ctaLabel}
                    </Link>
                  )}
                  <span className="ilec-bubble__time">{formatTimeHHMM(msg.created_at)}</span>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>
    );
  }

  // Vue liste des conversations par expéditeur
  const subLabel =
    items === null
      ? 'Chargement…'
      : totalUnread > 0
        ? `${totalUnread} non lu${totalUnread > 1 ? 's' : ''}`
        : 'Tout est lu';

  return (
    <div className="ilec-courrier-page">
      <EnTeteAppli
        appId="courrier"
        titre="Courrier"
        sousTitre={subLabel}
        droite={
          totalUnread > 0 ? (
            <button
              type="button"
              className="ilec-chip"
              disabled={busy}
              onClick={() => void markAllRead()}
            >
              Tout lu
            </button>
          ) : undefined
        }
      />

      <div className="ilec-courrier-list">
        {items === null ? (
          <div className="ilec-courrier-empty">Chargement du courrier…</div>
        ) : threads.length === 0 ? (
          <div className="ilec-courrier-empty">Aucun message pour le moment.</div>
        ) : (
          threads.map(({ sender, latest, unreadCount, cadeauNonLu }) => {
            const preview = latest.body || latest.title;
            const timeStr = formatListTime(latest.created_at, now);
            const isUnread = unreadCount > 0;
            return (
              <button
                key={sender.id}
                type="button"
                className={`ilec-msg ilec-courrier-row-btn${isUnread ? ' ilec-msg--unread' : ''}`}
                aria-label={`${sender.nom}${isUnread ? `, ${unreadCount} non lu${unreadCount > 1 ? 's' : ''}` : ''}: ${preview}`}
                onClick={() => openThread(sender.id)}
              >
                <span className="ilec-msg__pile">
                  <SenderAvatar sender={sender} size={52} />
                  {cadeauNonLu && (
                    <img className="ilec-msg__cadeau" src={CADEAU_SRC} alt="" draggable={false} />
                  )}
                </span>
                <span className="ilec-msg__text">
                  <span className="ilec-msg__name">{sender.nom}</span>
                  <span className="ilec-msg__preview">{preview}</span>
                </span>
                <span className="ilec-msg__side">
                  <span className="ilec-msg__time">{timeStr}</span>
                  {isUnread && <span className="ilec-dot ilec-dot--s" aria-hidden="true" />}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
