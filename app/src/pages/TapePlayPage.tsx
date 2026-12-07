import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import type { UserCard } from '../api/types';
import { CamcorderPlayer } from '../components/CamcorderPlayer';
import { useApp } from '../context/AppContext';

/** Full-screen playback route. CamcorderPlayer (Antigravity) is used as a black box. */
export function TapePlayPage() {
  const { cardId = '' } = useParams();
  const navigate = useNavigate();
  const { refreshAll, showToast } = useApp();
  const [card, setCard] = useState<UserCard | null>(null);

  useEffect(() => {
    api.getCardDetail(cardId).then(setCard).catch(() => navigate('/tapes', { replace: true }));
  }, [cardId, navigate]);

  if (!card) {
    return <div className="cam-player" aria-busy="true" />;
  }

  return (
    <CamcorderPlayer
      card={card}
      onEject={() => {
        // A deep link has no history to go back to: land on the tape itself.
        if (window.history.state?.idx > 0) navigate(-1);
        else navigate(`/tape/${card.id}`, { replace: true });
      }}
      onFirstWatch={() => {
        api
          .markCardWatched(card.id)
          .then((r) => {
            if (r.shards_awarded > 0) {
              showToast(`+${r.shards_awarded} Bobines · premier visionnage`);
              refreshAll();
            }
          })
          .catch(() => {});
      }}
    />
  );
}
