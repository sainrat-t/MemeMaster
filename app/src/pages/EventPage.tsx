// Lieu village (B3) : Événements mensuels (mini-saisons de 3–4 semaines opt-in)
import React, { useCallback, useEffect, useState } from 'react';
import { CalendarRange, CheckCircle2, Sparkles, Trophy, Users } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import type { MonthlyEventDetail, MonthlyEventSummary } from '../api/types';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useSemaine } from '../hooks/useSemaine';
import { sound } from '../poc/sound.js';
import {
  Avatar,
  Bouton,
  Carte,
  CompteurBobines,
  Etiquette,
  LieuScreen,
  LigneCarte,
  Replique,
} from '../ui';
import v from './V0Screens.module.css';
import s from './EventPage.module.css';

export function EventPage() {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const { user, showToast } = useApp();
  const { solde } = useBobines();
  const semaine = useSemaine();

  const [events, setEvents] = useState<MonthlyEventSummary[]>([]);
  const [detail, setDetail] = useState<MonthlyEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const list = await api.listMonthlyEvents();
      setEvents(list);
      const targetSlug =
        slug || list.find((ev) => ev.is_active)?.slug || list[0]?.slug || null;
      if (targetSlug) {
        const d = await api.getMonthlyEvent(targetSlug);
        setDetail(d);
      } else {
        setDetail(null);
      }
    } catch {
      setDetail(null);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleJoin = async () => {
    if (!detail || joining) return;
    setJoining(true);
    sound.click(1.08);
    try {
      const updated = await api.joinMonthlyEvent(detail.slug);
      setDetail(updated);
      showToast(`Inscrit à « ${updated.title} » !`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Impossible de rejoindre l'événement");
    } finally {
      setJoining(false);
    }
  };

  return (
    <LieuScreen
      titre="ÉVÉNEMENTS"
      onRetour={() => navigate('/')}
      actionEntete={<CompteurBobines solde={solde} to="/shop" />}
      scene={
        <div className={v.sceneBloc} data-moment={semaine.moment}>
          <div className={v.sceneEntete}>
            <span className={v.sceneTitre}>MINI-SAISONS MENSUELLES</span>
            <span className={v.sceneSousTitre}>
              Rejoins librement un événement de 3 à 4 semaines pour cumuler tes scores sans jamais
              alourdir le classement hebdo.
            </span>
          </div>
          {events.length > 1 && (
            <div className={s.eventListRow}>
              {events.map((ev) => (
                <Bouton
                  key={ev.slug}
                  variante={detail?.slug === ev.slug ? 'principal' : 'secondaire'}
                  compact
                  onClick={() => {
                    sound.click(1.0);
                    navigate(`/event/${ev.slug}`);
                  }}
                >
                  {ev.title}
                </Bouton>
              ))}
            </div>
          )}
        </div>
      }
      panneau={
        loading ? (
          <Carte categorie="CHARGEMENT">
            <LigneCarte dim libelle="Chargement de l'événement en cours…" />
          </Carte>
        ) : !detail ? (
          <>
            <Carte categorie="AUCUN ÉVÉNEMENT ACTIF">
              <LigneCarte
                dim
                libelle="Aucun événement mensuel n'est ouvert pour le moment."
                sousTexte="Le prochain festival ouvrira bientôt ses portes !"
              />
            </Carte>
            <Replique
              qui="boby"
              expression="accueil"
              texte="Entre deux festivals, chaque mercredi remet les compteurs du Box-Office Hebdo à zéro."
            />
          </>
        ) : (
          <>
            <div
              className={s.heroBanner}
              style={{
                borderColor: detail.accent_color || 'var(--brass)',
              }}
            >
              <div className={s.heroTop}>
                <Etiquette ton={detail.is_active ? 'or' : 'neutre'}>
                  <CalendarRange size={11} aria-hidden="true" />{' '}
                  {detail.is_active ? 'En cours' : 'Terminé'} · {detail.week_keys.length} sem.
                </Etiquette>
                <Etiquette ton="accent">
                  <Users size={11} aria-hidden="true" /> {detail.participants_count} inscrit
                  {detail.participants_count > 1 ? 's' : ''}
                </Etiquette>
              </div>
              <h2 className={s.heroTitle}>{detail.title}</h2>
              {detail.subtitle && <p className={s.heroSub}>{detail.subtitle}</p>}
              {detail.description && <p className={s.heroSub}>{detail.description}</p>}
              <div className={s.weeksStrip}>
                {detail.week_keys.map((wk) => (
                  <span key={wk} className={s.weekPill}>
                    {wk}
                  </span>
                ))}
              </div>
            </div>

            <Carte
              categorie="TA PARTICIPATION"
              action={
                detail.joined ? (
                  <Etiquette ton="succes">
                    <CheckCircle2 size={11} aria-hidden="true" /> Inscrit
                  </Etiquette>
                ) : (
                  <Etiquette ton="neutre">Optionnel</Etiquette>
                )
              }
            >
              {detail.reward_title && (
                <LigneCarte
                  libelle="Récompense du podium"
                  sousTexte="Titre & cosmétique collector sans impact sur le score"
                  valeur={<Etiquette ton="or">{detail.reward_title}</Etiquette>}
                />
              )}

              {detail.joined ? (
                <>
                  <LigneCarte
                    libelle="Ton classement dans l'événement"
                    valeur={detail.my_rank ? `#${detail.my_rank} / ${detail.participants_count}` : '—'}
                  />
                  <LigneCarte
                    dim
                    libelle={`Total cumulé (${detail.my_weeks_played} semaine${detail.my_weeks_played > 1 ? 's' : ''})`}
                    valeur={`${detail.my_total_score.toLocaleString('fr-FR')} pts`}
                  />
                </>
              ) : (
                <Bouton
                  variante="principal"
                  plein
                  disabled={!detail.is_active || joining || !user}
                  onClick={() => void handleJoin()}
                >
                  <Sparkles size={15} aria-hidden="true" />
                  {joining ? 'Inscription…' : "Rejoindre l'événement"}
                </Bouton>
              )}
            </Carte>

            <Carte
              categorie="CLASSEMENT CUMULATIF"
              action={
                <Etiquette ton="or">
                  <Trophy size={11} aria-hidden="true" /> Top {detail.leaderboard.length}
                </Etiquette>
              }
            >
              {detail.leaderboard.length === 0 ? (
                <LigneCarte
                  dim
                  libelle="Personne n'est encore inscrit."
                  sousTexte="Sois le premier à rejoindre le classement du festival !"
                />
              ) : (
                detail.leaderboard.map((row) => (
                  <LigneCarte
                    key={row.user_id}
                    libelle={
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <strong>#{row.rank}</strong>
                        <Avatar
                          playerId={row.user_id}
                          pseudo={row.handle}
                          avatar={row.avatar ?? null}
                          taille="sm"
                        />
                        <span>{row.is_me ? 'Toi' : `@${row.handle}`}</span>
                      </span>
                    }
                    sousTexte={`${row.weeks_played} sem. jouée${row.weeks_played > 1 ? 's' : ''} · record ${row.best_week_score.toLocaleString('fr-FR')} pts`}
                    valeur={
                      <Etiquette ton={row.is_me ? 'accent' : 'neutre'}>
                        {row.total_score.toLocaleString('fr-FR')} pts
                      </Etiquette>
                    }
                  />
                ))
              )}
            </Carte>

            <Replique
              qui="boby"
              expression="fier"
              texte="Tes scores de Tape Report sont ajoutés automatiquement au classement du festival dès que tu es inscrit !"
            />
          </>
        )
      }
    />
  );
}
