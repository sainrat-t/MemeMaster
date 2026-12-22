/** Au Tape Report : les scores du club, juste après le sien. */
import React from 'react';
import { Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { ClubResume } from '../../api/types';
import { sound } from '../../poc/sound.js';
import { Avatar, formatEntierFr } from '../../ui';
import { retenirClub } from './clubActif';
import s from './ScoresClub.module.css';

export function ScoresClub({ club }: { club: ClubResume }) {
  const navigate = useNavigate();
  const meilleur = Math.max(1, ...club.members.map((m) => m.score ?? 0));
  return (
    <section className={s.carte} aria-label={club.name}>
      <div className="ilec-section">
        <h2 className={s.titre}>{club.name}</h2>
        <span className="ilec-section__count">{club.members.length} membres</span>
      </div>
      {club.members.map((m) => (
        <div key={m.user_id} className={s.rang}>
          <Avatar playerId={m.user_id} pseudo={m.handle} avatar={m.avatar} />
          <div className={s.mesure}>
            <div className={s.ligne}>
              <span className={s.nom}>{m.is_me ? 'Toi' : m.handle}</span>
              <span className={m.score == null ? s.absent : s.score}>{m.score == null ? 'Pas de film' : formatEntierFr(m.score)}</span>
            </div>
            <div className={s.piste}>
              {m.score != null && (
                <div className={m.is_me ? `${s.barre} ${s.moi}` : s.barre} style={{ width: `${Math.max(4, (m.score / meilleur) * 100)}%` }} />
              )}
            </div>
          </div>
        </div>
      ))}
      <button
        type="button"
        className={`ilec-row ilec-row--empty ${s.poser}`}
        onClick={() => {
          sound.click(1.02);
          retenirClub(club.club_id);
          navigate('/cinema');
        }}
      >
        <Plus size={20} strokeWidth={3} aria-hidden="true" />
        <span className="ilec-row__title">Poser un post-it</span>
      </button>
    </section>
  );
}
