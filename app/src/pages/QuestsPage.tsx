// Lieu village (B3) : Le tableau (routine quotidienne, quêtes et succès)
import React, { useState } from 'react';
import { RotateCw } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useQuetes } from '../hooks/useQuetes';
import { useSemaine } from '../hooks/useSemaine';
import { FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import {
  Bouton,
  Carte,
  CompteurBobines,
  Etiquette,
  LieuScreen,
  LigneCarte,
  Replique,
  Segment,
} from '../ui';
import { useNow } from './swapUtils';
import v from './V0Screens.module.css';
import s from './QuestsPage.module.css';

type OngletQuete = 'daily' | 'weekly' | 'achievements';

const NB_SEGMENTS = 10;

function secondesAvantReset(onglet: 'daily' | 'weekly', nowMs: number): number {
  const d = new Date(nowMs);
  if (onglet === 'daily') {
    const demain = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
    return Math.max(0, Math.floor((demain - nowMs) / 1000));
  }
  const joursJusquaLundi = (8 - d.getUTCDay()) % 7 || 7;
  const lundiProchain = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + joursJusquaLundi);
  return Math.max(0, Math.floor((lundiProchain - nowMs) / 1000));
}

function formaterDuree(sec: number): string {
  const j = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (j > 0) return `${j} j ${h} h`;
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')}`;
  return `${m} min`;
}

function BarreProgression({ valeur, total }: { valeur: number; total: number }) {
  const actifs = total > 0 ? Math.round((Math.min(valeur, total) / total) * NB_SEGMENTS) : 0;
  return (
    <span role="img" aria-label={`${valeur} sur ${total}`} className={s.routineBarre}>
      {Array.from({ length: NB_SEGMENTS }, (_, i) => (
        <span key={i} className={i < actifs ? s.segOn : s.segOff} />
      ))}
    </span>
  );
}

function RecompensePuce({ bobines, packs }: { bobines: number; packs: number }) {
  return (
    <span className={v.pucesLigne}>
      {bobines > 0 && <Etiquette ton="or">+{bobines} {FR.bobines}</Etiquette>}
      {packs > 0 && <Etiquette ton="accent">+{packs} {packs > 1 ? FR.packs : FR.pack}</Etiquette>}
    </span>
  );
}

export function QuestsPage() {
  const navigate = useNavigate();
  const { boosterStatus, config, refreshAll, showToast } = useApp();
  const { solde } = useBobines();
  const semaine = useSemaine();
  const quetesHook = useQuetes(true);
  const now = useNow(15_000);
  const [onglet, setOnglet] = useState<OngletQuete>('daily');

  const eco = (config.economy || {}) as Record<string, unknown>;
  const coutRelance = Number(eco.quest_reroll_cost_shards ?? 20);
  const bonusConnexion = Number(eco.login_streak_daily_shards ?? 50);
  const fragments = boosterStatus?.booster_fragments ?? 0;
  const fragmentsRequis = boosterStatus?.fragments_per_booster ?? Number(eco.fragments_per_booster ?? 5);
  const connexionReclamee = Boolean(boosterStatus?.login_streak?.claimed_today);

  const liste = onglet === 'daily' ? quetesHook.quetesJour : onglet === 'weekly' ? quetesHook.quetesHebdo : [];
  const succes = quetesHook.succes ?? [];
  const succesDebloques = succes.filter((a) => a.unlocked).length;

  const routineCibleBobines =
    quetesHook.quetesJour.reduce((acc, q) => acc + q.reward_shards, 0) +
    (quetesHook.dailyBonus?.reward_shards ?? 50) +
    bonusConnexion;

  const handleReclamer = async (code: string) => {
    sound.click(1.05);
    try {
      const res = await quetesHook.reclamer(code);
      const bonusTxt = res.bonus_shards ? ` + ${res.bonus_shards} bonus routine` : '';
      const packTxt = res.reward_boosters ? ` · +${res.reward_boosters} pack` : '';
      showToast(`+${res.reward_shards} ${FR.bobines}${bonusTxt}${packTxt}`);
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de réclamer cette quête');
    }
  };

  const handleRelancer = async (code: string) => {
    sound.click(0.95);
    try {
      await quetesHook.relancer(code);
      showToast(`Quête relancée (-${coutRelance} ${FR.bobines})`);
      await refreshAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de relancer cette quête');
    }
  };

  const resetLibelle =
    onglet === 'achievements'
      ? 'Permanents'
      : `Renouvellement dans ${formaterDuree(secondesAvantReset(onglet, now))}`;

  return (
    <LieuScreen
      titre="QUÊTES & SUCCÈS"
      onRetour={() => navigate('/')}
      actionEntete={<CompteurBobines solde={solde} to="/shop" />}
      scene={
        <div className={v.sceneBloc} data-moment={semaine.moment}>
          <div className={v.sceneEntete}>
            <span className={v.sceneTitre}>ROUTINE QUOTIDIENNE</span>
            <span className={v.sceneSousTitre}>
              {quetesHook.terminees}/{quetesHook.totalJour} quêtes · {routineCibleBobines} {FR.bobines} (= 1 pack)
            </span>
          </div>
          <Segment<OngletQuete>
            ariaLabel="Catégorie de quêtes"
            valeur={onglet}
            onChange={(val) => {
              setOnglet(val);
            }}
            options={[
              { value: 'daily', label: 'JOUR' },
              { value: 'weekly', label: 'SEMAINE' },
              { value: 'achievements', label: `SUCCÈS (${succesDebloques}/${succes.length})` },
            ]}
          />
        </div>
      }
      panneau={
        <>
          <div className={s.resetLigne}>
            <span>
              {onglet === 'daily'
                ? 'Routine du jour'
                : onglet === 'weekly'
                  ? 'Objectifs hebdomadaires'
                  : 'Badges cinéma'}
            </span>
            <Etiquette ton="neutre">{resetLibelle}</Etiquette>
          </div>

          {onglet !== 'achievements' ? (
            <Carte categorie={onglet === 'daily' ? 'QUÊTES DU JOUR' : 'QUÊTES DE LA SEMAINE'}>
              {quetesHook.chargement && liste.length === 0 ? (
                <LigneCarte dim libelle="Chargement des quêtes…" />
              ) : liste.length === 0 ? (
                <LigneCarte dim libelle="Aucune quête active pour cette période." />
              ) : (
                <ul className={s.listeQuetes}>
                  {liste.map((q) => {
                    const reclamee = Boolean(q.claimed_at);
                    const prete = q.completed && !reclamee;
                    const relancable = onglet === 'daily' && !q.completed && !reclamee && coutRelance > 0;
                    return (
                      <li
                        key={q.quest_code}
                        className={[s.queteLigne, prete ? s.quetePrete : ''].filter(Boolean).join(' ')}
                      >
                        <div className={s.queteEntete}>
                          <div>
                            <div className={s.queteTitre}>{q.title}</div>
                            <div className={s.queteDesc}>{q.description}</div>
                          </div>
                          <RecompensePuce bobines={q.reward_shards} packs={q.reward_boosters} />
                        </div>
                        <div className={s.quetePied}>
                          <div className={s.queteBarreWrap}>
                            <BarreProgression valeur={q.progress} total={q.target} />
                          </div>
                          <span className={s.queteCompte}>
                            {q.progress}/{q.target}
                          </span>
                          {prete && (
                            <Bouton
                              variante="principal"
                              compact
                              disabled={quetesHook.actionEnCours === q.quest_code}
                              onClick={() => void handleReclamer(q.quest_code)}
                            >
                              RÉCLAMER
                            </Bouton>
                          )}
                          {reclamee && <Etiquette ton="succes">RÉCLAMÉE</Etiquette>}
                          {relancable && (
                            <Bouton
                              variante="fantome"
                              compact
                              disabled={quetesHook.actionEnCours === `reroll-${q.quest_code}` || solde < coutRelance}
                              ariaLabel={`Relancer cette quête pour ${coutRelance} Bobines`}
                              onClick={() => void handleRelancer(q.quest_code)}
                            >
                              <RotateCw size={13} aria-hidden="true" />
                              {coutRelance}
                            </Bouton>
                          )}
                        </div>
                      </li>
                    );
                  })}

                  {onglet === 'daily' && quetesHook.dailyBonus && quetesHook.dailyBonus.target > 0 && (
                    <li key="daily-bonus" className={s.queteLigne}>
                      <div className={s.queteEntete}>
                        <div>
                          <div className={s.queteTitre}>
                            Bonus routine ({quetesHook.dailyBonus.target} quêtes du jour)
                          </div>
                          <div className={s.queteDesc}>
                            Réclame tes {quetesHook.dailyBonus.target} quêtes du jour · + connexion quotidienne ({bonusConnexion}{' '}
                            {FR.bobines} {connexionReclamee ? 'reçues' : 'à la connexion'})
                          </div>
                        </div>
                        <RecompensePuce bobines={quetesHook.dailyBonus.reward_shards} packs={0} />
                      </div>
                      <div className={s.quetePied}>
                        <div className={s.queteBarreWrap}>
                          <BarreProgression
                            valeur={quetesHook.dailyBonus.claimed}
                            total={quetesHook.dailyBonus.target}
                          />
                        </div>
                        <span className={s.queteCompte}>
                          {quetesHook.dailyBonus.claimed}/{quetesHook.dailyBonus.target}
                        </span>
                        {quetesHook.dailyBonus.granted && <Etiquette ton="succes">REÇU</Etiquette>}
                      </div>
                    </li>
                  )}
                </ul>
              )}
            </Carte>
          ) : (
            <Carte categorie="SUCCÈS CINÉMA">
              {succes.length === 0 ? (
                <LigneCarte dim libelle="Aucun succès disponible." />
              ) : (
                <ul className={s.listeQuetes}>
                  {succes.map((a) => (
                    <li
                      key={a.code}
                      className={[s.queteLigne, a.unlocked ? s.quetePrete : ''].filter(Boolean).join(' ')}
                    >
                      <div className={s.queteEntete}>
                        <div>
                          <div className={s.queteTitre}>{a.title}</div>
                          <div className={s.queteDesc}>{a.description}</div>
                        </div>
                        <RecompensePuce bobines={a.reward_shards} packs={a.reward_boosters} />
                      </div>
                      <div className={s.quetePied}>
                        <Etiquette ton={a.unlocked ? 'succes' : 'neutre'}>
                          {a.unlocked ? 'DÉBLOQUÉ' : 'VERROUILLÉ'}
                        </Etiquette>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Carte>
          )}

          {onglet !== 'achievements' && (
            <Carte categorie="FRAGMENTS DE PACK">
              <LigneCarte
                libelle={`${fragments} / ${fragmentsRequis} fragments`}
                sousTexte={`${fragmentsRequis} fragments gagnés aux échanges = 1 pack gratuit.`}
              />
              <div
                role="img"
                aria-label={`${fragments} fragments sur ${fragmentsRequis}`}
                className={s.fragGrille}
                style={{ gridTemplateColumns: `repeat(${Math.max(1, fragmentsRequis)}, minmax(0, 1fr))` }}
              >
                {Array.from({ length: Math.max(1, fragmentsRequis) }, (_, i) => (
                  <span
                    key={i}
                    className={[s.fragSlot, i < fragments ? s.fragSlotPlein : ''].filter(Boolean).join(' ')}
                  />
                ))}
              </div>
            </Carte>
          )}

          <Replique
            qui="staff"
            texte="Ta routine quotidienne te rapporte 250 Bobines : de quoi ouvrir un pack complet en boutique chaque jour."
          />
        </>
      }
    />
  );
}
