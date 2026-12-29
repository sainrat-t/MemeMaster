/** L'événement du mois : les scores des Tape Reports s'additionnent dans un classement à part (M§11.4). */
import React, { useCallback, useEffect, useState } from 'react';
import { CalendarRange, Trophy, Users } from 'lucide-react';
import { api } from '../../api/api';
import type { MonthlyEventDetail } from '../../api/types';
import { useApp } from '../../context/AppContext';
import s from '../../pages/BoxOfficePage.module.css';
import { sound } from '../../poc/sound.js';
import { formatEntierFr } from '../../ui';
import { cleanHandle, formatWeekLabel } from '../FeuilleProgrammation';
import { LigneJoueur } from '../floydbook/Acces';
import { Bouton, Panneau } from './pieces';
import p from './piquant.module.css';

export function EvenementDuMois() {
  const { user, showToast } = useApp();
  const [eventDetail, setEventDetail] = useState<MonthlyEventDetail | null>(null);
  const [etat, setEtat] = useState<'attente' | 'pret' | 'erreur'>('attente');
  const [joiningEvent, setJoiningEvent] = useState(false);
  const myHandleLower = user && !user.is_guest && user.username ? cleanHandle(user.username).toLowerCase() : null;

  const charger = useCallback(async () => {
    setEtat('attente');
    try {
      const l = await api.listMonthlyEvents();
      const choix = l.find((e) => e.is_active) ?? l[0];
      setEventDetail(choix ? await api.getMonthlyEvent(choix.slug) : null);
      setEtat('pret');
    } catch {
      setEtat('erreur');
    }
  }, []);
  useEffect(() => {
    void charger();
  }, [charger]);

  const handleJoinEvent = async () => {
    if (!eventDetail || joiningEvent) return;
    setJoiningEvent(true);
    sound.click(1.08);
    try {
      const updated = await api.joinMonthlyEvent(eventDetail.slug);
      setEventDetail(updated);
      showToast(`Inscrit à « ${updated.title} »`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Impossible de rejoindre l'événement.");
    } finally {
      setJoiningEvent(false);
    }
  };

  return (
    <section className={p.carte}>
      <Panneau titre="L’événement du mois" />
      <div className={p.liste}>
        {etat === 'attente' && <p className={p.attente}>Je cherche mes notes…</p>}
        {etat === 'erreur' && (
          <div className={p.attente}>
            <p style={{ marginBottom: 14 }}>L’événement n’est pas arrivé.</p>
            <Bouton onClick={() => void charger()}>Réessayer</Bouton>
          </div>
        )}
        {etat === 'pret' && !eventDetail && <p className={p.attente}>Pas d’événement en ce moment.</p>}
        {etat === 'pret' && eventDetail && (
          <>
            <section className={s.card} aria-labelledby="bo-event-title">
              <div className={s.eventMetaRow}>
                <span
                  className={`ilec-pill ${
                    eventDetail.is_active ? s.statusPillLive : s.statusPillDone
                  }`}
                >
                  <CalendarRange
                    size={14}
                    strokeWidth={2.4}
                    style={{ marginRight: 5 }}
                    aria-hidden="true"
                  />
                  {eventDetail.is_active ? 'En cours' : 'Terminé'} ·{' '}
                  {eventDetail.week_keys.length} sem.
                </span>
                <span className={`ilec-pill ${s.infoPill}`}>
                  <Users
                    size={14}
                    strokeWidth={2.4}
                    style={{ marginRight: 5 }}
                    aria-hidden="true"
                  />
                  {formatEntierFr(eventDetail.participants_count)} inscrit
                  {eventDetail.participants_count > 1 ? 's' : ''}
                </span>
              </div>

              <h2 id="bo-event-title" className={s.cardTitle}>
                {eventDetail.title}
              </h2>

              {(eventDetail.subtitle || eventDetail.description) && (
                <p className={s.eventDesc}>
                  {eventDetail.subtitle || eventDetail.description}
                </p>
              )}

              {eventDetail.week_keys.length > 0 && (
                <div className={s.weeksRow} aria-label="Semaines comptabilisées">
                  {eventDetail.week_keys.map((wk) => (
                    <span key={wk} className={s.weekChip}>
                      {formatWeekLabel(wk)}
                    </span>
                  ))}
                </div>
              )}

              {eventDetail.reward_title && (
                <div className={s.rewardRow}>
                  <Trophy size={18} strokeWidth={2.4} aria-hidden="true" />
                  <span>Récompense : {eventDetail.reward_title}</span>
                </div>
              )}

              <div className={s.eventParticipation}>
                {eventDetail.joined ? (
                  <>
                    <div>
                      <div className={s.cardEyebrow}>Ta position cumulée</div>
                      <div className={s.heroScore}>
                        {formatEntierFr(eventDetail.my_total_score)} pts
                      </div>
                    </div>
                    <div className={s.heroRank}>
                      {eventDetail.my_rank != null ? `#${eventDetail.my_rank}` : 'Inscrit'} ·{' '}
                      {eventDetail.my_weeks_played} sem.
                    </div>
                  </>
                ) : eventDetail.is_active ? (
                  <>
                    <div className={s.exploitDetail}>
                      Cumule tes scores de Tape Report pendant tout l'événement.
                    </div>
                    <button
                      type="button"
                      className="ilec-btn ilec-btn--s"
                      disabled={joiningEvent}
                      onClick={() => void handleJoinEvent()}
                    >
                      {joiningEvent ? 'Inscription…' : "Rejoindre l'événement"}
                    </button>
                  </>
                ) : (
                  <div className={s.exploitDetail}>Cet événement est terminé.</div>
                )}
              </div>
            </section>

            <section className={s.sectionBlock} aria-labelledby="bo-event-leaders">
              <div className="ilec-section">
                <span id="bo-event-leaders">En tête de l'événement</span>
                <span className="ilec-section__count">{eventDetail.leaderboard.length}</span>
              </div>

              {eventDetail.leaderboard.length === 0 ? (
                <div className={s.emptyBox}>
                  <div className={s.emptyTitle}>Aucun participant classé</div>
                  <p className={s.emptyText}>
                    Le classement cumulé se remplit dès le premier Tape Report de l'événement.
                  </p>
                </div>
              ) : (
                <ol className={s.list} aria-label="Classement cumulé de l'événement">
                  {eventDetail.leaderboard.slice(0, 20).map((row) => {
                    const handle = cleanHandle(row.handle);
                    const isMe =
                      row.is_me ||
                      (myHandleLower != null && handle.toLowerCase() === myHandleLower);

                    return (
                      <li key={row.user_id}>
                        <LigneJoueur
                          pseudo={handle}
                          avatar={row.avatar ?? null}
                          rang={row.rank}
                          className={`${s.rankRow}${isMe ? ` ${s.rankRowMe}` : ''}`}
                        >
                          <div className="ilec-row__text">
                            <div className={s.handleLine}>
                              <span className="ilec-row__title">@{handle}</span>
                              {isMe && (
                                <span className={`ilec-pill ${s.mePill}`}>Toi</span>
                              )}
                            </div>
                            <div className="ilec-row__meta">
                              {row.weeks_played} sem. jouée{row.weeks_played > 1 ? 's' : ''}
                              {row.best_week_score > 0
                                ? ` · pic ${formatEntierFr(row.best_week_score)} pts`
                                : ''}
                            </div>
                          </div>
                          <span className={s.scoreCol}>
                            {formatEntierFr(row.total_score)} pts
                          </span>
                        </LigneJoueur>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>
          </>
        )}
      </div>
    </section>
  );
}
