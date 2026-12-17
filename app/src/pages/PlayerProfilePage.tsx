// Lieu village (B3) : Le cinéma d'un ami (vitrine publique /@pseudo)
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Lock, Share2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { ShowcaseData, UserCard } from '../api/types';
import { useApp } from '../context/AppContext';
import { getPublicWebOrigin } from '../native/runtime';
import { shareOrCopyUrl } from '../native/share';
import { CATEGORIES, FR } from '../i18n/fr';
import { resolveFilmGenres, resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import {
  Avatar,
  Bouton,
  Carte,
  Etiquette,
  LieuScreen,
  LigneCarte,
  PlaceSalle,
  Replique,
  formatEntierFr,
  formatMultiFr,
  type NumeroSalle,
} from '../ui';
import v from './V0Screens.module.css';
import s from './PlayerProfilePage.module.css';

const SALLES: readonly NumeroSalle[] = [1, 2, 3, 4, 5];

/** Privilégie un exemplaire Standard sans stickers ni verrou pour pré-remplir une offre d'échange. */
function spareScore(c: UserCard): number {
  return (
    (c.holo_variant && c.holo_variant !== 'none' ? 4 : 0) +
    ((c.sticker_impacts?.length ?? 0) > 0 ? 6 : 0) +
    (c.serial_number ? 8 : 0) +
    (c.is_early_pull ? 2 : 0) +
    (c.locked_by_trade_id || c.is_locked_for_trade_or_recycle ? 100 : 0)
  );
}

export function PlayerProfilePage({ handleProp }: { handleProp?: string }) {
  const params = useParams();
  const navigate = useNavigate();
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

  const partager = async () => {
    sound.click(1.0);
    const handle = showcase?.username ?? username;
    const url = `${getPublicWebOrigin()}/@${handle}`;
    const outcome = await shareOrCopyUrl({
      title: `filmarena · @${handle}`,
      url,
    });
    if (outcome === 'copied') {
      showToast('Lien de la vitrine copié');
    } else if (outcome === 'failed') {
      showToast(url);
    }
  };

  if (notFound) {
    return (
      <LieuScreen
        titre="VITRINE"
        onRetour={() => navigate(-1)}
        panneau={
          <Carte categorie="INTROUVABLE">
            <LigneCarte dim libelle={`@${username} introuvable`} />
            <Bouton variante="secondaire" plein to="/">
              RETOUR ACCUEIL
            </Bouton>
          </Carte>
        }
      />
    );
  }

  if (!showcase) {
    return (
      <LieuScreen
        titre="VITRINE"
        onRetour={() => navigate(-1)}
        panneau={<Carte categorie="CHARGEMENT"><LigneCarte dim libelle="Chargement de la vitrine…" /></Carte>}
      />
    );
  }

  const wishlist = showcase.wishlist ?? [];
  const wishRows = wishlist.map((w) => ({ film: w, copies: copiesByVideo.get(w.video_id) ?? [] }));
  const matches = wishRows.filter((r) => r.copies.length >= 2);
  const firstMatch = matches[0];
  const spare = firstMatch ? [...firstMatch.copies].sort((a, b) => spareScore(a) - spareScore(b))[0] : undefined;
  const canSwap = Boolean(user && !user.is_guest);
  const offerable =
    canSwap && spare && !spare.locked_by_trade_id && !spare.is_locked_for_trade_or_recycle
      ? spare
      : undefined;

  const swapTo = !user
    ? '/welcome'
    : !canSwap
      ? '/swap'
      : offerable
        ? `/swap/new?cardId=${encodeURIComponent(offerable.id)}`
        : '/swap/new';
  const knowsMine = Boolean(user && !isMe && mine);

  const bestScores = showcase.best_scores ?? [];
  const bestRecord = bestScores[0]?.final_score ?? null;
  const currentLineup = showcase.current_lineup ?? null;
  const roomsByNum = new Map((currentLineup?.rooms ?? []).map((r) => [r.room_number, r]));
  const badges = showcase.badges ?? [];

  return (
    <LieuScreen
      titre={`@${showcase.username}`}
      onRetour={() => navigate(-1)}
      actionEntete={
        <Bouton variante="fantome" compact ariaLabel={`Partager la vitrine de @${showcase.username}`} onClick={() => void partager()}>
          <Share2 size={15} aria-hidden="true" />
        </Bouton>
      }
      scene={
        <div className={v.sceneBloc}>
          <div className={v.profilEntete}>
            <Avatar pseudo={showcase.username} avatar={showcase.avatar ?? null} taille="lg" />
            <div className={v.profilInfos}>
              <h2 className={v.profilPseudo}>@{showcase.username}</h2>
              <div className={v.pucesLigne}>
                {showcase.profile_title && <Etiquette ton="or">{showcase.profile_title}</Etiquette>}
                <Etiquette ton="neutre">{showcase.unique_shorts} films</Etiquette>
                <Etiquette ton="neutre">{showcase.total_cards} {FR.cassettes}</Etiquette>
              </div>
            </div>
          </div>

          <div className={v.grille2}>
            <div className={v.kpi}>
              <span className={v.kpiLabel}>MEILLEUR SCORE PUBLIÉ</span>
              <span className={v.kpiValeur}>{bestRecord !== null ? formatEntierFr(bestRecord) : '—'}</span>
            </div>
            <div className={v.kpi}>
              <span className={v.kpiLabel}>{FR.videotheque}</span>
              <span className={v.kpiValeur}>{showcase.total_cards}</span>
            </div>
          </div>
        </div>
      }
      panneau={
        <>
          {/* Programmation en cours (visible strictement après mardi 17h01, ZERO score de la semaine en cours) */}
          <Carte
            categorie={`${CATEGORIES.programmationEnCours}${currentLineup?.week_key ? ` · ${currentLineup.week_key}` : ''}`}
          >
            {currentLineup && currentLineup.fog_lifted ? (
              currentLineup.rooms.length > 0 ? (
                <>
                  <div className={v.grille5}>
                    {SALLES.map((num) => {
                      const rm = roomsByNum.get(num);
                      return (
                        <PlaceSalle
                          key={num}
                          salle={num}
                          etat={rm ? 'verrouillee' : 'vide'}
                          film={
                            rm
                              ? {
                                  title: rm.title,
                                  posterPath: rm.poster_path,
                                  rarity: rm.rarity,
                                  caseDisplayName: rm.case_display_name,
                                  caseTier: rm.case_tier,
                                  stickerCount: rm.stickers_count,
                                }
                              : null
                          }
                        />
                      );
                    })}
                  </div>
                  <p className={s.noteBas}>{FR.aucunChiffreAvantReport}</p>
                </>
              ) : (
                <LigneCarte dim libelle="Aucune programmation verrouillée cette semaine." />
              )
            ) : (
              <LigneCarte
                dim
                libelle="Programmation en cours masquée"
                sousTexte="Le brouillard se lève chaque mardi à 17h01 (heure de Paris)."
                valeur={<Etiquette ton="neutre"><Lock size={11} aria-hidden="true" /> 17h01</Etiquette>}
              />
            )}
          </Carte>

          {/* Meilleurs scores publiés */}
          <Carte categorie="MEILLEURS SCORES PUBLIÉS">
            {bestScores.length === 0 ? (
              <LigneCarte dim libelle="Aucun Tape Report publié pour le moment." />
            ) : (
              <ul className={s.listeScores}>
                {bestScores.map((sc, idx) => (
                  <li key={sc.week_key} className={v.rangLigne}>
                    <div className={v.rangGauche}>
                      <span className={v.rangNumero}>#{idx + 1}</span>
                      <div>
                        <div>
                          <strong>{sc.week_key}</strong>
                          {sc.percentile_rank != null ? ` · Top ${sc.percentile_rank} %` : ''}
                        </div>
                        <div className={v.sceneSousTitre}>
                          {formatEntierFr(sc.total_chips)} jetons × {formatMultiFr(sc.total_multi)}
                          {sc.combos_count > 0 ? ` · ${sc.combos_count} combo${sc.combos_count > 1 ? 's' : ''}` : ''}
                        </div>
                      </div>
                    </div>
                    <Etiquette ton="or">{formatEntierFr(sc.final_score)}</Etiquette>
                  </li>
                ))}
              </ul>
            )}
          </Carte>

          {/* Vitrine de cassettes favorites */}
          {showcase.slots.length > 0 && (
            <Carte categorie={`CASSETTES FAVORITES (${showcase.slots.length})`}>
              <ul className={s.vitrineGrille}>
                {showcase.slots.map((c) => {
                  const poster = resolveTmdbPosterUrl(c.short.poster_path);
                  const genres = resolveFilmGenres(c.short);
                  const rar = normalizeRarity(c.current_rarity);
                  const caseName =
                    c.case_impact && c.case_impact.tier > 0 ? c.case_impact.display_name : null;
                  const stickerCount = c.sticker_impacts?.length ?? 0;
                  return (
                    <li key={c.id} className={s.carteVitrine}>
                      <div className={s.afficheWrap}>
                        {poster ? (
                          <img src={poster} alt={c.short.clean_title} className={s.afficheImg} loading="lazy" />
                        ) : (
                          <span className={s.afficheFallback}>{c.short.clean_title}</span>
                        )}
                      </div>
                      <span
                        aria-hidden="true"
                        className={s.bandeauRarete}
                        style={{ background: `var(--rarity-${rar}-bg)` }}
                      />
                      <div className={s.carteCorps}>
                        <span className={s.carteTitre}>{c.short.clean_title}</span>
                        <div className={v.pucesLigne}>
                          {genres[0] && (
                            <Etiquette genreCode={genres[0].code}>
                              {genres[0].code}
                            </Etiquette>
                          )}
                          {caseName && <Etiquette ton="or">{caseName}</Etiquette>}
                          {stickerCount > 0 && <Etiquette ton="accent">+{stickerCount} st.</Etiquette>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Carte>
          )}

          {/* Badges cinéma */}
          {badges.length > 0 && (
            <Carte categorie="BADGES CINÉMA">
              <div className={v.pucesLigne}>
                {badges.map((b) => (
                  <Etiquette key={b} ton="accent">{b}</Etiquette>
                ))}
              </div>
            </Carte>
          )}

          {/* Liste d'envies (films recherchés pour échanges) */}
          {wishRows.length > 0 && (
            <Carte categorie="FILMS RECHERCHÉS">
              {knowsMine && matches.length > 0 && (
                <Replique
                  qui="staff"
                  texte={`Tu as ${matches.length} ${matches.length === 1 ? 'doublon recherché' : 'doublons recherchés'} dans ta Vidéothèque.`}
                />
              )}
              {wishRows.map(({ film, copies }) => {
                const genres = resolveFilmGenres(film);
                const isArchived = film.film_status === 'ARCHIVED';
                return (
                  <LigneCarte
                    key={film.video_id}
                    libelle={film.clean_title}
                    sousTexte={[
                      film.current_rarity,
                      genres.map((g) => g.name).join(' · '),
                      isArchived ? 'ARCHIVED' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    valeur={
                      knowsMine ? (
                        copies.length >= 2 ? (
                          <Etiquette ton="succes">×{copies.length}</Etiquette>
                        ) : copies.length === 1 ? (
                          <Etiquette ton="neutre">×1</Etiquette>
                        ) : (
                          <Etiquette ton="neutre">—</Etiquette>
                        )
                      ) : undefined
                    }
                  />
                );
              })}
            </Carte>
          )}

          {/* Actions */}
          <div className={s.actionsDock}>
            <div className={s.actionsPrincipal}>
              {isMe ? (
                <Bouton variante="principal" plein to="/me/showcase">
                  MODIFIER MA VITRINE
                </Bouton>
              ) : (
                <Bouton variante="principal" plein to={swapTo}>
                  <ArrowLeftRight size={15} aria-hidden="true" />
                  PROPOSER UN ÉCHANGE
                </Bouton>
              )}
            </div>
            <Bouton variante="secondaire" ariaLabel="Partager la vitrine" onClick={() => void partager()}>
              <Share2 size={16} aria-hidden="true" />
            </Bouton>
          </div>

          {!isMe && offerable && (
            <p className={s.noteBas}>
              L’offre démarrera avec ton exemplaire « {offerable.short.clean_title} ».
            </p>
          )}
        </>
      }
    />
  );
}
