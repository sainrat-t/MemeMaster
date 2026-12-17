import React from 'react';
import { Gift, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import s from './GiftNoticeBanner.module.css';

/**
 * Bandeau flottant affiché dans la navigation lorsqu'un joueur reçoit
 * des packs bonus offerts par l'équipe avec un message personnalisé.
 */
export function GiftNoticeBanner() {
  const navigate = useNavigate();
  const { unreadGifts, dismissGiftNotification } = useApp();

  if (unreadGifts.length === 0) return null;

  const gift = unreadGifts[0];
  const remaining = unreadGifts.length - 1;

  const handleOpen = () => {
    sound.click(1.08);
    void dismissGiftNotification(gift.id);
    navigate(gift.link_path || '/open');
  };

  const handleDismiss = () => {
    sound.click(0.95);
    void dismissGiftNotification(gift.id);
  };

  return (
    <aside className={s.wrap} role="status" aria-live="polite" aria-label={gift.title}>
      <div className={s.card}>
        <span className={s.iconTile} aria-hidden="true">
          <Gift size={18} />
        </span>

        <div className={s.content}>
          <div className={s.titleRow}>
            <span className={s.title}>{gift.title}</span>
            {remaining > 0 && <span className={s.moreTag}>+{remaining}</span>}
          </div>
          <p className={s.body}>{gift.body}</p>
        </div>

        <div className={s.actions}>
          <button type="button" className={s.openBtn} onClick={handleOpen}>
            OUVRIR
          </button>
          <button
            type="button"
            className={s.closeBtn}
            onClick={handleDismiss}
            aria-label="Fermer le message cadeau"
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
