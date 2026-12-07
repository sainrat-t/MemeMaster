/**
 * Playtest #1 Top 5 Composer & In-Theaters View (EPIC-04 E4-S5).
 *
 * Strictly obeys Manifeste §0.3:
 *  - Clearly separates `Mon Top 5 en salle` (locked, zero weekly numbers) and `Mon prochain Top 5` (draft).
 *  - 5 fixed numbered rooms `1..5` (room 3 always stays room 3, brief B3 rule 5).
 *  - Shows ONLY triggered combos & known static multi — ZERO suggestions, ZERO "best add", ZERO partial combos.
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import {
  playtestApi,
  type ComboRulebookOut,
  type CurrentLineupsState,
  type LineupSlotSnapshot,
} from '../api/playtestApi';
import type { UserCard } from '../api/types';
import { useApp } from '../context/AppContext';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import styles from './PlaytestPages.module.css';

function formatFrDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function formatMulti(val: number): string {
  return `×${val.toFixed(2).replace('.', ',')}`;
}

export function PlaytestTop5Page() {
  const { user, startGuestSession } = useApp();
  const [state, setState] = useState<CurrentLineupsState | null>(null);
  const [cards, setCards] = useState<UserCard[]>([]);
  const [rulebook, setRulebook] = useState<ComboRulebookOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  // Picker modal state for a specific fixed room 1..5
  const [pickerRoom, setPickerRoom] = useState<number | null>(null);
  const [pickerQuery, setPickerQuery] = useState('');
  const [showRulebook, setShowRulebook] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lineupState, inv, combos] = await Promise.all([
        playtestApi.getCurrentLineups(),
        api.getInventory({ limit: 500 }),
        playtestApi.getComboRulebook(),
      ]);
      setState(lineupState);
      setCards(Array.isArray(inv) ? inv : []);
      setRulebook(combos);
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur chargement de ta programmation.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadAll();
    } else {
      setLoading(false);
    }
  }, [user, loadAll]);

  const draftRooms = state?.next_draft?.rooms || [];

  const assignedVideoIds = useMemo(() => {
    const s = new Set<string>();
    for (const r of draftRooms) {
      if (r.slot?.video_id) s.add(r.slot.video_id);
    }
    return s;
  }, [draftRooms]);

  const saveRooms = async (nextSlots: Array<{ room_number: number; user_card_id: string | null }>) => {
    if (!state) return;
    setSaving(true);
    setFeedback(null);
    try {
      const updatedDraft = await playtestApi.putDraftLineup({
        week_key: state.next_draft.week_key,
        slots: nextSlots,
      });
      setState((prev) => (prev ? { ...prev, next_draft: updatedDraft } : prev));
      setFeedback({ kind: 'ok', text: 'Prochaine programmation enregistrée.' });
    } catch (err) {
      setFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAssignCardToRoom = async (roomNumber: number, cardId: string | null) => {
    const nextSlots = draftRooms.map((r) => ({
      room_number: r.room_number,
      user_card_id: r.room_number === roomNumber ? cardId : (r.slot?.user_card_id ?? null),
    }));
    setPickerRoom(null);
    setPickerQuery('');
    await saveRooms(nextSlots);
  };

  // Alphabetical / pull-order inventory only — NEVER sorted by "best add" or score potential (M§0.3 #1)
  const filteredCards = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return cards
      .filter((c) => !c.is_recycled)
      .filter((c) => {
        if (!q) return true;
        const title = (c.short?.clean_title || '').toLowerCase();
        const genres = (c.short?.genres || []).join(' ').toLowerCase();
        const rawCountry = c.short?.origin_country;
        const country = (Array.isArray(rawCountry) ? rawCountry.join(' ') : String(rawCountry || '')).toLowerCase();
        return title.includes(q) || genres.includes(q) || country.includes(q);
      });
  }, [cards, pickerQuery]);

  if (!user) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <div className={styles.card}>
            <h1 className={styles.title}>filmarena — Playtest #1 · Ma programmation</h1>
            <p className={styles.muted}>
              Connecte-toi (ou crée une session invité) pour ouvrir des packs, préparer ta prochaine programmation et lire ton Tape Report.
            </p>
            <div className={styles.navLinks}>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={() => void startGuestSession()}
              >
                Démarrer une session Playtest
              </button>
              <Link className={styles.btn} to="/account">
                Se connecter
              </Link>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const renderSlotMeta = (slot: LineupSlotSnapshot, isLocked: boolean) => {
    const poster = resolveTmdbPosterUrl(slot.poster_path || null);
    return (
      <>
        <div className={styles.posterWrap}>
          {poster ? (
            <img src={poster} alt={slot.title} className={styles.posterImg} />
          ) : (
            <span className={styles.muted}>Sans affiche</span>
          )}
        </div>
        <div className={styles.filmTitle}>{slot.title}</div>
        <div className={styles.metaChips}>
          <span className={styles.chip}>{slot.current_rarity.toUpperCase()}</span>
          {slot.origin_country && <span className={styles.chip}>{slot.origin_country}</span>}
          {slot.genres.map((g) => (
            <span key={g} className={styles.chip}>
              {g}
            </span>
          ))}
          <span className={styles.chip}>S{slot.week_number}</span>
          {slot.runtime_minutes > 0 && <span className={styles.chip}>{slot.runtime_minutes} min</span>}
          {slot.release_copies != null && (
            <span className={styles.chip}>{slot.release_copies} copies</span>
          )}
        </div>
        {slot.case_tier > 0 && (
          <div className={styles.metaChips}>
            <span className={`${styles.chip} ${styles.chipCase}`}>
              Boîtier {slot.case_display_name}{' '}
              {slot.case_multi_times > 1
                ? `×${slot.case_multi_times}`
                : `+${slot.case_multi_add}`}
            </span>
          </div>
        )}
        {slot.stickers.length > 0 && (
          <div className={styles.metaChips}>
            {slot.stickers.map((st, i) => (
              <span key={`${st.code}-${i}`} className={`${styles.chip} ${styles.chipSticker}`}>
                {st.code}
                {st.actor_name ? ` (${st.actor_name})` : ''}
                {st.director_name ? ` (${st.director_name})` : ''}
              </span>
            ))}
          </div>
        )}
        {isLocked && slot.alignment_pct != null && (
          <div className={styles.muted} style={{ fontSize: 11 }}>
            Aligné par {slot.alignment_pct} % des joueurs
          </div>
        )}
      </>
    );
  };

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        {/* Top bar */}
        <header className={styles.topbar}>
          <div className={styles.brandRow}>
            <h1 className={styles.title}>filmarena · PROGRAMME (Playtest #1)</h1>
            <span className={`${styles.badge} ${styles.badgeAccent}`}>
              {state?.weekly_metric === 'seances' ? 'Mesure : Séances' : 'Mesure : Entrées'}
            </span>
            {state?.moment_du_jour && (
              <span className={styles.badge}>Ambiance : {state.moment_du_jour}</span>
            )}
          </div>
          <nav className={styles.navLinks}>
            <Link className={styles.btn} to="/open">
              Ouvrir un pack
            </Link>
            <Link className={styles.btn} to="/lab/tape-report">
              Tape Report
            </Link>
            <Link className={styles.btn} to="/lab">
              Lab 3D
            </Link>
            <button
              type="button"
              className={styles.btn}
              onClick={() => setShowRulebook((v) => !v)}
            >
              {showRulebook ? 'Masquer les règles combos' : 'Règles des 10 combos'}
            </button>
          </nav>
        </header>

        {feedback && (
          <div
            className={`${styles.notice} ${
              feedback.kind === 'ok' ? styles.noticeOk : styles.noticeError
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Latest published Tape Report banner */}
        {state?.latest_published_report && (
          <div className={`${styles.notice} ${styles.noticeOk}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span>
              Dernier Tape Report publié ({state.latest_published_report.week_key}) :{' '}
              <strong>
                {state.latest_published_report.final_score.toLocaleString('fr-FR')} pts
              </strong>{' '}
              ({state.latest_published_report.total_chips} jetons ×{' '}
              {state.latest_published_report.total_multi.toFixed(2).replace('.', ',')})
            </span>
            <Link
              className={`${styles.btn} ${styles.btnPrimary}`}
              to={`/lab/tape-report/${state.latest_published_report.week_key}`}
            >
              Voir le détail ligne par ligne
            </Link>
          </div>
        )}

        {/* Optional Card-Game Rulebook of the 10 combos (M§8) */}
        {showRulebook && rulebook && (
          <section className={styles.card}>
            <div className={styles.cardHeader}>
              <div>
                <h2 className={styles.sectionTitle}>Règles des 10 combos (M§9.3)</h2>
                <p className={styles.muted} style={{ margin: '4px 0 0' }}>
                  Maximum {rulebook.max_combos_per_family} combo par famille (le meilleur) · Maximum{' '}
                  {rulebook.max_surcharges_per_combo} surcharges par combo.
                </p>
              </div>
            </div>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Famille</th>
                  <th>Combo</th>
                  <th>Condition</th>
                  <th>Multi</th>
                </tr>
              </thead>
              <tbody>
                {rulebook.combos.map((c) => (
                  <tr key={c.code}>
                    <td style={{ textTransform: 'capitalize' }}>{c.family}</td>
                    <td>
                      <strong>{c.display_name}</strong>
                    </td>
                    <td>{c.condition}</td>
                    <td>+{String(c.multi_add).replace('.', ',')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {loading ? (
          <div className={styles.card}>
            <span className={styles.muted}>Chargement de ta programmation…</span>
          </div>
        ) : (
          <>
            {/* 1. MON PROCHAIN TOP 5 (Draft — modifiable jusqu'au mardi 17h00) */}
            {state?.next_draft && (
              <section className={styles.card}>
                <div className={styles.cardHeader}>
                  <div>
                    <h2 className={styles.sectionTitle}>
                      Prochaine programmation — Semaine {state.next_draft.week_key}
                    </h2>
                    <p className={styles.muted} style={{ margin: '4px 0 0' }}>
                      Modifiable jusqu’au verrouillage ({formatFrDateTime(state.next_draft.lock_at)}).
                      5 salles fixes numérotées 1 à 5 · Aucun conseil ni suggestion.
                    </p>
                  </div>
                  <span className={`${styles.badge} ${styles.badgeAccent}`}>
                    Brouillon · {state.next_draft.preview.filled_rooms_count}/5 salles
                  </span>
                </div>

                {/* Alerts (POSTPONED / incomplete rooms) */}
                {state.next_draft.preview.alerts.map((al, idx) => (
                  <div
                    key={`${al.code}-${idx}`}
                    className={`${styles.notice} ${
                      al.severity === 'warning' ? styles.noticeWarn : ''
                    }`}
                  >
                    {al.message}
                  </div>
                ))}

                {/* 5 fixed numbered rooms */}
                <div className={styles.roomsGrid}>
                  {draftRooms.map((room) => {
                    const isDead =
                      room.slot &&
                      (room.slot.film_status === 'POSTPONED' ||
                        room.slot.film_status === 'ARCHIVED');
                    return (
                      <div
                        key={room.room_number}
                        className={`${styles.roomCard} ${isDead ? styles.roomCardDead : ''}`}
                      >
                        <div className={styles.roomHeader}>
                          <span>SALLE {room.room_number}</span>
                          {room.slot && (
                            <button
                              type="button"
                              className={styles.btn}
                              style={{ padding: '2px 7px', fontSize: 11 }}
                              disabled={saving}
                              onClick={() => void handleAssignCardToRoom(room.room_number, null)}
                            >
                              Retirer
                            </button>
                          )}
                        </div>
                        {room.slot ? (
                          <>
                            {renderSlotMeta(room.slot, false)}
                            <button
                              type="button"
                              className={styles.btn}
                              style={{ marginTop: 'auto', justifyContent: 'center' }}
                              disabled={saving}
                              onClick={() => setPickerRoom(room.room_number)}
                            >
                              Changer le film
                            </button>
                          </>
                        ) : (
                          <div className={styles.emptyRoom}>
                            <span>Salle vide</span>
                            <button
                              type="button"
                              className={`${styles.btn} ${styles.btnPrimary}`}
                              disabled={saving}
                              onClick={() => setPickerRoom(room.room_number)}
                            >
                              Programmer un film
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Live known static multi & ONLY fulfilled combos */}
                <div className={styles.summaryStrip}>
                  <div className={styles.kpiBox}>
                    <div className={styles.kpiLabel}>Multi statique connu</div>
                    <div className={`${styles.kpiValue} ${styles.kpiValueGold}`}>
                      {formatMulti(state.next_draft.preview.static_total_multi)}
                    </div>
                    <div className={styles.muted} style={{ fontSize: 11 }}>
                      Base {state.next_draft.preview.static_base_multi.toFixed(2).replace('.', ',')}{' '}
                      × {state.next_draft.preview.static_times_multi.toFixed(2).replace('.', ',')}
                    </div>
                  </div>
                  <div className={styles.kpiBox}>
                    <div className={styles.kpiLabel}>Combos allumés</div>
                    <div className={styles.kpiValue}>
                      +{state.next_draft.preview.combo_multi_add.toFixed(2).replace('.', ',')}
                    </div>
                    <div className={styles.muted} style={{ fontSize: 11 }}>
                      {state.next_draft.preview.combos.length} combo(s) rempli(s)
                    </div>
                  </div>
                  <div className={styles.kpiBox}>
                    <div className={styles.kpiLabel}>Boîtiers & Acquis</div>
                    <div className={styles.kpiValue}>
                      +
                      {(
                        state.next_draft.preview.case_multi_add +
                        state.next_draft.preview.static_sticker_multi_add
                      )
                        .toFixed(2)
                        .replace('.', ',')}
                    </div>
                    <div className={styles.muted} style={{ fontSize: 11 }}>
                      {state.next_draft.preview.pending_paris_count} Pari(s) résolu(s) au Tape Report
                    </div>
                  </div>
                </div>

                {state.next_draft.preview.combos.length > 0 && (
                  <div className={styles.metaChips}>
                    {state.next_draft.preview.combos.map((c) => (
                      <span
                        key={c.code}
                        className={`${styles.badge} ${styles.badgeSuccess}`}
                        title={c.detail}
                      >
                        {c.display_name} (+{String(c.multi_add).replace('.', ',')}) · {c.detail}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* 2. MON TOP 5 EN SALLE (Verrouillé — 8 jours jusqu'au Tape Report, ZERO chiffres!) */}
            <section className={styles.card}>
              <div className={styles.cardHeader}>
                <div>
                  <h2 className={styles.sectionTitle}>
                    Programmation en cours{' '}
                    {state?.in_theaters ? `— Semaine ${state.in_theaters.week_key}` : ''}
                  </h2>
                  <p className={styles.muted} style={{ margin: '4px 0 0' }}>
                    Verrouillée pour 8 jours jusqu’au Tape Report. Aucun chiffre de box-office ni
                    projection n’est exposé avant la publication.
                  </p>
                </div>
                {state?.in_theaters ? (
                  <div className={styles.metaChips}>
                    <span className={`${styles.badge} ${styles.badgeWarn}`}>🔒 Verrouillée</span>
                    {state.in_theaters.is_auto_renewed && (
                      <span className={styles.badge}>Reconduite auto</span>
                    )}
                    <span className={styles.badge}>
                      Tape Report : {formatFrDateTime(state.in_theaters.tape_report_target_at)}
                    </span>
                  </div>
                ) : (
                  <span className={styles.badge}>Aucune programmation verrouillée cette semaine</span>
                )}
              </div>

              {state?.in_theaters ? (
                <div className={styles.roomsGrid}>
                  {state.in_theaters.rooms.map((room) => (
                    <div
                      key={room.room_number}
                      className={`${styles.roomCard} ${styles.roomCardLocked}`}
                    >
                      <div className={styles.roomHeader}>
                        <span>🔒 SALLE {room.room_number}</span>
                      </div>
                      {room.slot ? (
                        renderSlotMeta(room.slot, true)
                      ) : (
                        <div className={styles.emptyRoom}>Salle vide au verrouillage</div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className={styles.notice}>
                  Prépare ta <strong>Prochaine programmation</strong> ci-dessus avant le verrouillage du
                  mardi 17h00.
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {/* Cassette picker modal (strictly neutral order — zero suggestions) */}
      {pickerRoom !== null && (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          onClick={() => setPickerRoom(null)}
        >
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.cardHeader}>
              <div>
                <h3 className={styles.sectionTitle}>
                  Programmer un film — Salle {pickerRoom}
                </h3>
                <p className={styles.muted} style={{ margin: '2px 0 0' }}>
                  Doublons de film et films ARCHIVED indisponibles.
                </p>
              </div>
              <button
                type="button"
                className={styles.btn}
                onClick={() => setPickerRoom(null)}
              >
                Fermer
              </button>
            </div>
            <input
              type="search"
              className={styles.input}
              placeholder="Filtrer par titre, genre ou pays…"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
            />
            {filteredCards.length === 0 ? (
              <div className={styles.notice}>
                Aucune cassette dans ta Vidéothèque. <Link to="/open">Ouvre un pack</Link> pour
                tirer des films !
              </div>
            ) : (
              <div className={styles.pickerList}>
                {filteredCards.map((card) => {
                  const isArchived =
                    String(card.short?.film_status || '').toUpperCase() === 'ARCHIVED';
                  const currentRoomSlot = draftRooms.find((r) => r.room_number === pickerRoom)?.slot;
                  const alreadyInOtherRoom =
                    assignedVideoIds.has(card.video_id) &&
                    currentRoomSlot?.video_id !== card.video_id;
                  const disabled = isArchived || alreadyInOtherRoom;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      className={styles.pickerItem}
                      disabled={disabled || saving}
                      onClick={() => void handleAssignCardToRoom(pickerRoom, card.id)}
                    >
                      <div className={styles.filmTitle}>
                        {card.short?.clean_title || card.video_id}
                      </div>
                      <div className={styles.metaChips}>
                        <span className={styles.chip}>{card.current_rarity.toUpperCase()}</span>
                        {card.short?.origin_country?.[0] && (
                          <span className={styles.chip}>{card.short.origin_country[0]}</span>
                        )}
                        {(card.short?.genres || []).map((g) => (
                          <span key={g} className={styles.chip}>
                            {g}
                          </span>
                        ))}
                        {card.short?.week_number != null && (
                          <span className={styles.chip}>S{card.short.week_number}</span>
                        )}
                      </div>
                      {card.case_impact && card.case_impact.tier > 0 && (
                        <span className={`${styles.chip} ${styles.chipCase}`}>
                          {card.case_impact.display_name} ({card.case_impact.rule_text})
                        </span>
                      )}
                      {card.sticker_impacts && card.sticker_impacts.length > 0 && (
                        <div className={styles.metaChips}>
                          {card.sticker_impacts
                            .filter((s) => !s.is_decorative)
                            .map((st, idx) => (
                              <span
                                key={`${st.code}-${idx}`}
                                className={`${styles.chip} ${styles.chipSticker}`}
                              >
                                {st.name}
                                {st.actor_name ? ` · ${st.actor_name}` : ''}
                                {st.director_name ? ` · ${st.director_name}` : ''}
                              </span>
                            ))}
                        </div>
                      )}
                      {isArchived && (
                        <span className={styles.muted} style={{ color: '#ff9aa8', fontSize: 11 }}>
                          ARCHIVED — non programmable
                        </span>
                      )}
                      {alreadyInOtherRoom && (
                        <span className={styles.muted} style={{ fontSize: 11 }}>
                          Déjà programmé dans une autre salle
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
