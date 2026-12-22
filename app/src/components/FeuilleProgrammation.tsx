/**
 * La feuille « Programmation » : les 5 salles d'un joueur, la même partout où l'on regarde
 * la sélection de quelqu'un (Box Office, Ciné-Club).
 */
import React from 'react';
import { Link } from 'react-router-dom';
import { HOLO_LABELS, normalizeRarity, RARITY_LABELS } from '../api/cardMapper';
import type { BoxOfficePlayerLineup } from '../api/types';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { Avatar, Feuille, formatEntierFr, formatMultiFr } from '../ui';
import s from '../pages/BoxOfficePage.module.css';
import { GameStickerBadge } from './GameStickerBadge';

export interface LineupSheetTarget {
  userId: string;
  handle: string;
  badge?: string;
  highlightRoom?: number | null;
  highlightTitle?: string | null;
}

/** Tant que le Tape Report n'est pas passé, une programmation n'a pas de score. */
export type ProgrammationJoueur = Omit<BoxOfficePlayerLineup, 'final_score'> & { final_score: number | null };

export interface FeuilleProgrammationProps {
  joueur: LineupSheetTarget | null;
  programmation: ProgrammationJoueur | null;
  chargement: boolean;
  onFermer: () => void;
  /** Posé au-dessus de la programmation (le choix de la semaine, au Ciné-Club). */
  entete?: React.ReactNode;
  /** Pourquoi il n'y a rien à voir, si ce n'est pas une panne. */
  vide?: string;
}

export function cleanHandle(raw: string): string {
  return raw.replace(/^@/, '');
}

export function formatWeekLabel(weekKey: string | null | undefined): string {
  if (!weekKey) return 'Semaine en attente';
  const m = weekKey.match(/W(\d+)$/i);
  if (m) return `Semaine ${Number(m[1])}`;
  return weekKey;
}

/** Noms officiels des boîtiers (manifeste §4.2–§4.3 : Standard, Foil, Prismatique, Gold, Glitch). */
export function formatCaseName(
  finishCode?: string | null,
  explicitName?: string | null,
): string {
  if (explicitName && explicitName.trim() && !/diamant/i.test(explicitName)) {
    return explicitName;
  }
  const code = String(finishCode || 'none').toLowerCase();
  const mapped = HOLO_LABELS[code];
  if (mapped) return mapped.name;
  switch (code) {
    case 'foil':
      return 'Foil';
    case 'prisma':
    case 'prisme':
    case 'holo_prism':
      return 'Prismatique';
    case 'gold':
      return 'Gold';
    case 'glitch':
    case 'diamant':
      return 'Glitch';
    case 'none':
    case '':
      return 'Standard';
    default:
      return explicitName || code;
  }
}

export function rarityPillProps(rarityRaw: string): { className: string; style?: React.CSSProperties; label: string } {
  const r = normalizeRarity(rarityRaw);
  const label = RARITY_LABELS[r]?.name || 'Common';
  if (r === 'iconic') {
    return { className: `ilec-pill ${s.rarityPillIconic}`, label: 'Iconic' };
  }
  if (r === 'mythic') {
    return { className: `ilec-pill ${s.rarityPillMythic}`, label: 'Mythic' };
  }
  if (r === 'common' || r === 'uncommon' || r === 'rare') {
    return { className: `ilec-pill ilec-pill--${r}`, label };
  }
  return {
    className: 'ilec-pill',
    style: {
      background: `var(--rarity-${r}, var(--surface-sunk))`,
      color: `var(--rarity-${r}-fg, var(--ink))`,
    },
    label,
  };
}

export function FeuilleProgrammation({ joueur, programmation, chargement, onFermer, entete, vide }: FeuilleProgrammationProps) {
  return (
    <Feuille
      ouverte={Boolean(joueur)}
      titre={joueur ? `Programmation · @${joueur.handle}` : 'Programmation'}
      onFermer={onFermer}
    >
      {entete}
      {chargement ? (
        <div className={s.sheetContent} aria-busy="true">
          <div className={s.skeleton} />
          <div className={s.skeleton} />
          <div className={s.skeleton} />
        </div>
      ) : programmation ? (
        <div className={s.sheetContent}>
          <div className={s.sheetSummary}>
            <div className={s.sheetWhoRow}>
              <Avatar
                playerId={programmation.user_id}
                pseudo={programmation.handle}
                avatar={programmation.avatar ?? null}
                taille="md"
              />
              <div>
                <div className={s.cardEyebrow}>
                  {formatWeekLabel(programmation.week_key)}
                  {joueur?.badge ? ` · ${joueur.badge}` : ''}
                </div>
                <div className={s.heroScore}>
                  {programmation.final_score != null ? `${formatEntierFr(programmation.final_score)} pts` : 'Score mercredi'}
                </div>
              </div>
            </div>
            {programmation.final_score != null && (
              <div className={s.heroRank}>
                {formatEntierFr(programmation.total_chips)} jetons ·{' '}
                {formatMultiFr(programmation.total_multi)}
              </div>
            )}
          </div>

          {programmation.combos.length > 0 && (
            <div className={s.combosRow} aria-label="Combos déclenchés">
              {programmation.combos.map((c) => (
                <span key={c.code || c.display_name} className={`ilec-pill ${s.comboPill}`}>
                  {c.display_name} (+{c.multi_add.toFixed(1).replace('.', ',')})
                </span>
              ))}
            </div>
          )}

          <ol className={s.list} aria-label="Les 5 salles de la programmation">
            {programmation.rooms.map((room) => {
              const posterUrl = room.poster_path
                ? resolveTmdbPosterUrl(room.poster_path)
                : null;
              const caseName = formatCaseName(room.case_finish_code, room.case_display_name);
              const rPill = rarityPillProps(room.rarity);
              const isHeistHighlight = Boolean(
                (joueur?.highlightRoom &&
                  room.room_number === joueur.highlightRoom) ||
                  (joueur?.highlightTitle &&
                    room.title.toLowerCase() === joueur.highlightTitle.toLowerCase()),
              );

              return (
                <li
                  key={room.room_number}
                  className={`${s.roomCard}${isHeistHighlight ? ` ${s.roomCardHighlight}` : ''}`}
                >
                  <div className={s.roomPosterWrap}>
                    {posterUrl ? (
                      <img
                        src={posterUrl}
                        alt={room.title}
                        className={s.roomPoster}
                        loading="lazy"
                      />
                    ) : (
                      <span className={s.cassetteFallback}>{room.title}</span>
                    )}
                    <span className={s.roomNumBadge}>{room.room_number}</span>
                  </div>

                  <div className={s.roomBody}>
                    <div className={s.roomHead}>
                      <span className={s.roomTitle}>{room.title}</span>
                      <span className={rPill.className} style={rPill.style}>
                        {rPill.label}
                      </span>
                    </div>

                    <div className={s.pullBadges}>
                      <span
                        className={`ilec-pill ${
                          room.case_tier > 0 ? s.casePillSpecial : s.casePill
                        }`}
                      >
                        Boîtier {caseName}
                      </span>
                      {isHeistHighlight && (
                        <span className={`ilec-pill ${s.mePill}`}>Plus Gros Braquage</span>
                      )}
                    </div>

                    {(room.chips != null || room.box_office_rank != null) && (
                      <div className={s.roomMeta}>
                        {[
                          room.box_office_rank != null
                            ? `Top 20 #${room.box_office_rank}`
                            : null,
                          room.chips != null ? `${formatEntierFr(room.chips)} jetons` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    )}

                    {room.stickers.length > 0 && (
                      <div className={s.stickersRow}>
                        {room.stickers.map((st, idx) => {
                          const param = st.actor_name || st.director_name || null;
                          const label = param ? `${st.name} · ${param}` : st.name;
                          return (
                            <span key={`${st.code}-${idx}`} className={s.stickerItem}>
                              <GameStickerBadge
                                code={st.code}
                                paramName={param}
                                family={st.family}
                                size="sm"
                              />
                              <span className={s.stickerLabel}>{label}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          <div className={s.sheetActions}>
            <Link
              to={`/@${cleanHandle(programmation.handle)}`}
              className="ilec-btn ilec-btn--s"
              style={{ textDecoration: 'none' }}
            >
              Voir la vitrine de @{cleanHandle(programmation.handle)}
            </Link>
          </div>
        </div>
      ) : (
        <div className={s.emptyBox}>
          <div className={s.emptyTitle}>{vide ? 'Pas de programmation' : 'Programmation introuvable'}</div>
          <p className={s.emptyText}>
            {vide ?? 'Impossible de charger le détail des 5 salles pour ce joueur.'}
          </p>
        </div>
      )}
    </Feuille>
  );
}
