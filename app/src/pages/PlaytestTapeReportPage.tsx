/**
 * Playtest #1 Functional Tape Report View (EPIC-05 E5-S4).
 *
 * Line-by-line auditable breakdown: Jetons (metric tier + Top 20 + echo), Combos,
 * Boîtiers, Stickers bonus (incl. Lama copieur), Multi, Score final, Percentile,
 * Montées de rareté (`UPGRADED — was X`), and Archivages (`DERNIÈRE SÉANCE`).
 * Strictly airtight: displays waiting state before admin publication.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  playtestApi,
  type PublishedWeekSummary,
  type WeeklyTapeReportResponse,
} from '../api/playtestApi';
import { useApp } from '../context/AppContext';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import styles from './PlaytestPages.module.css';

function fmtInt(n: number | null | undefined): string {
  if (n == null) return '—';
  return Math.round(n).toLocaleString('fr-FR');
}

function fmtMulti(n: number): string {
  return `×${n.toFixed(2).replace('.', ',')}`;
}

export function PlaytestTapeReportPage() {
  const { weekKey } = useParams<{ weekKey?: string }>();
  const navigate = useNavigate();
  const { user, startGuestSession } = useApp();

  const [weeks, setWeeks] = useState<PublishedWeekSummary[]>([]);
  const [report, setReport] = useState<WeeklyTapeReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [publishedWeeks, rep] = await Promise.all([
        playtestApi.listPublishedWeeks(),
        playtestApi.getWeeklyTapeReport(weekKey),
      ]);
      setWeeks(publishedWeeks);
      setReport(rep);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur chargement Tape Report.');
    } finally {
      setLoading(false);
    }
  }, [weekKey]);

  useEffect(() => {
    if (user) {
      void loadReport();
    } else {
      setLoading(false);
    }
  }, [user, loadReport]);

  if (!user) {
    return (
      <main className={styles.page}>
        <div className={styles.container}>
          <div className={styles.card}>
            <h1 className={styles.title}>FilmIsland — Tape Report</h1>
            <p className={styles.muted}>Connecte-toi pour consulter ton Tape Report hebdomadaire.</p>
            <div className={styles.navLinks}>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={() => void startGuestSession()}
              >
                Session invité Playtest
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

  const score = report?.lineup_score;
  const slots = score?.breakdown?.slots || [];

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <header className={styles.topbar}>
          <div className={styles.brandRow}>
            <h1 className={styles.title}>Tape Report Hebdomadaire</h1>
            {report?.published && report.week_key && (
              <span className={`${styles.badge} ${styles.badgeAccent}`}>{report.week_key}</span>
            )}
            {report?.metric_used && (
              <span className={styles.badge}>
                Mesure : {report.metric_used === 'seances' ? 'Séances' : 'Entrées'}
              </span>
            )}
            {report?.config_version && (
              <span className={styles.badge}>Barème {report.config_version}</span>
            )}
          </div>
          <nav className={styles.navLinks}>
            {weeks.length > 0 && (
              <select
                aria-label="Choisir une semaine publiée"
                className={styles.input}
                style={{ width: 'auto' }}
                value={report?.week_key || ''}
                onChange={(e) => {
                  if (e.target.value) navigate(`/lab/tape-report/${e.target.value}`);
                }}
              >
                {weeks.map((w) => (
                  <option key={w.week_key} value={w.week_key}>
                    {w.week_key} {w.played && w.final_score != null ? `(${fmtInt(w.final_score)} pts)` : ''}
                  </option>
                ))}
              </select>
            )}
            <Link className={`${styles.btn} ${styles.btnPrimary}`} to="/lab/programme">
              Ma programmation
            </Link>
            <Link className={styles.btn} to="/open">
              Ouvrir un pack
            </Link>
          </nav>
        </header>

        {error && <div className={`${styles.notice} ${styles.noticeError}`}>{error}</div>}

        {loading ? (
          <div className={styles.card}>
            <span className={styles.muted}>Chargement du Tape Report…</span>
          </div>
        ) : !report || !report.published ? (
          <section className={styles.card}>
            <h2 className={styles.sectionTitle}>En attente de publication</h2>
            <p className={styles.muted}>
              {report?.message ||
                'Le Tape Report de cette semaine n’est pas encore publié. Rendez-vous mercredi à 15h00 !'}
            </p>
            <div className={styles.navLinks}>
              <Link className={`${styles.btn} ${styles.btnPrimary}`} to="/lab/programme">
                Retour à Ma programmation
              </Link>
            </div>
          </section>
        ) : (
          <>
            {(report.recalc_count || 0) > 0 && (
              <div className={`${styles.notice} ${styles.noticeWarn}`}>
                Ce Tape Report a été recalculé {report.recalc_count} fois suite à une correction des
                chiffres officiels du box-office.
              </div>
            )}

            {/* 1. Score headline */}
            {score ? (
              <>
                <section className={styles.card}>
                  <div className={styles.cardHeader}>
                    <div>
                      <h2 className={styles.sectionTitle}>Score final — Jetons × Multi</h2>
                      <p className={styles.muted} style={{ margin: '4px 0 0' }}>
                        Semaine {report.week_key} · Barème {score.config_version} · Mesure{' '}
                        {score.metric_used}
                        {score.is_auto_renewed ? ' · Programmation reconduite auto (hors percentiles)' : ''}
                      </p>
                    </div>
                    {score.percentile_rank != null && (
                      <span className={`${styles.badge} ${styles.badgeSuccess}`}>
                        Rang #{score.rank_position}/{score.active_players_count} · Top{' '}
                        {score.percentile_rank} %
                      </span>
                    )}
                  </div>

                  <div className={styles.summaryStrip}>
                    <div className={styles.kpiBox}>
                      <div className={styles.kpiLabel}>Jetons</div>
                      <div className={styles.kpiValue}>{fmtInt(score.total_chips)}</div>
                    </div>
                    <div className={styles.kpiBox}>
                      <div className={styles.kpiLabel}>Multi final</div>
                      <div className={styles.kpiValue}>{fmtMulti(score.total_multi)}</div>
                      <div className={styles.muted} style={{ fontSize: 11 }}>
                        Base {score.base_multi.toFixed(2).replace('.', ',')} ×{' '}
                        {score.times_multi.toFixed(2).replace('.', ',')}
                      </div>
                    </div>
                    <div className={styles.kpiBox}>
                      <div className={styles.kpiLabel}>Score de ta programmation</div>
                      <div className={`${styles.kpiValue} ${styles.kpiValueGold}`}>
                        {fmtInt(score.final_score)} pts
                      </div>
                    </div>
                    <div className={styles.kpiBox}>
                      <div className={styles.kpiLabel}>Détail +Multi</div>
                      <div className={styles.muted} style={{ marginTop: 6, lineHeight: 1.5 }}>
                        Combos : +{(score.breakdown?.combo_multi_add ?? 0).toFixed(2).replace('.', ',')}
                        <br />
                        Boîtiers : +{(score.breakdown?.case_multi_add ?? 0).toFixed(2).replace('.', ',')}
                        <br />
                        Stickers : +{(score.breakdown?.sticker_multi_add ?? 0).toFixed(2).replace('.', ',')}
                      </div>
                    </div>
                  </div>
                </section>

                {/* 2. Line-by-line 5 rooms breakdown */}
                <section className={styles.card}>
                  <h2 className={styles.sectionTitle}>Détail ligne par ligne (Salles 1 à 5)</h2>
                  <div style={{ overflowX: 'auto' }}>
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Salle & Film</th>
                          <th>
                            {score.metric_used === 'seances' ? 'Séances' : 'Entrées'} & Rang
                          </th>
                          <th>Jetons</th>
                          <th>Boîtier</th>
                          <th>Stickers bonus</th>
                        </tr>
                      </thead>
                      <tbody>
                        {slots.map((sl) => {
                          const poster = resolveTmdbPosterUrl(sl.poster_path);
                          return (
                            <tr key={sl.room_number}>
                              <td>
                                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                                  {poster && (
                                    <img
                                      src={poster}
                                      alt={sl.title}
                                      style={{ width: 34, height: 50, objectFit: 'cover', borderRadius: 4 }}
                                    />
                                  )}
                                  <div>
                                    <div>
                                      <span className={styles.chip}>Salle {sl.room_number}</span>{' '}
                                      <strong>{sl.title}</strong>
                                    </div>
                                    <div className={styles.muted} style={{ fontSize: 11, marginTop: 2 }}>
                                      {sl.current_rarity.toUpperCase()} · S{sl.week_number}
                                      {sl.is_dead && ` · ${sl.dead_reason}`}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td>
                                {sl.is_dead ? (
                                  <span className={`${styles.badge} ${styles.badgeWarn}`}>
                                    Slot inactif
                                  </span>
                                ) : (
                                  <div>
                                    <div>{fmtInt(sl.metric_value)}</div>
                                    <div className={styles.muted} style={{ fontSize: 11 }}>
                                      {sl.rank ? `Rang #${sl.rank}` : 'Hors Top 20 du box-office'}
                                      {sl.salles != null ? ` · ${sl.salles} salles` : ''}
                                    </div>
                                  </div>
                                )}
                              </td>
                              <td>
                                <strong>{fmtInt(sl.slot_total_chips)}</strong>
                                {!sl.is_dead && (
                                  <div className={styles.muted} style={{ fontSize: 11 }}>
                                    Palier {sl.metric_chips}
                                    {sl.top20_chips > 0 ? ` + Top20 ${sl.top20_chips}` : ''}
                                    {sl.immunite_floor_applied ? ' (Laissez-passer)' : ''}
                                    {sl.echo_chips > 0 ? ` + Echo ${sl.echo_chips}` : ''}
                                  </div>
                                )}
                              </td>
                              <td>
                                {sl.case_tier > 0 && !sl.is_dead ? (
                                  <span className={`${styles.chip} ${styles.chipCase}`}>
                                    {sl.case_display_name}{' '}
                                    {sl.case_multi_times > 1
                                      ? `×${sl.case_multi_times}`
                                      : `+${sl.case_multi_add}`}
                                  </span>
                                ) : (
                                  <span className={styles.muted}>Standard</span>
                                )}
                              </td>
                              <td>
                                {sl.stickers.length === 0 ? (
                                  <span className={styles.muted}>—</span>
                                ) : (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                                    {sl.stickers.map((st, idx) => (
                                      <div key={`${st.code}-${idx}`} style={{ fontSize: 12 }}>
                                        <span
                                          className={`${styles.chip} ${
                                            st.triggered ? styles.chipTriggered : styles.chipMissed
                                          }`}
                                        >
                                          {st.name}
                                          {st.copied_name
                                            ? ` → ${st.copied_name} (Salle ${st.copied_from_room})`
                                            : ''}
                                        </span>{' '}
                                        <span className={styles.muted}>
                                          {st.reason}
                                          {st.multi_add > 0 ? ` (+${st.multi_add})` : ''}
                                          {st.multi_times > 1 ? ` (×${st.multi_times})` : ''}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* 3. Combos allumés */}
                <section className={styles.card}>
                  <h2 className={styles.sectionTitle}>
                    Combos allumés ({score.combos.length})
                  </h2>
                  {score.combos.length === 0 ? (
                    <p className={styles.muted}>Aucun combo déclenché sur cette programmation.</p>
                  ) : (
                    <table className={styles.table}>
                      <thead>
                        <tr>
                          <th>Famille</th>
                          <th>Combo</th>
                          <th>Détail</th>
                          <th>Surcharges</th>
                          <th>Multi</th>
                        </tr>
                      </thead>
                      <tbody>
                        {score.combos.map((cb) => (
                          <tr key={cb.code}>
                            <td style={{ textTransform: 'capitalize' }}>{cb.family}</td>
                            <td>
                              <strong>{cb.display_name}</strong>
                            </td>
                            <td>{cb.detail}</td>
                            <td>{cb.surcharges_used}/2</td>
                            <td>
                              <strong style={{ color: '#6ee7a8' }}>
                                +{String(cb.multi_add).replace('.', ',')}
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              </>
            ) : (
              <section className={styles.card}>
                <h2 className={styles.sectionTitle}>Tu n’avais pas verrouillé de programmation pour {report.week_key}</h2>
                <p className={styles.muted}>
                  Prépare dès maintenant ta Prochaine programmation pour participer à la prochaine semaine cinéma.
                </p>
              </section>
            )}

            {/* 4. Ta collection : Montées de rareté & Archivages */}
            <section className={styles.card}>
              <h2 className={styles.sectionTitle}>Ta collection — Montées & Archivages</h2>
              <div>
                <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Montées de rareté</h3>
                {(report.collection_events?.upgrades || []).length === 0 ? (
                  <p className={styles.muted}>Aucune de tes cassettes n’est montée de rareté cette semaine.</p>
                ) : (
                  <div className={styles.metaChips}>
                    {(report.collection_events?.upgrades || []).map((u) => (
                      <div key={u.film_id} className={styles.kpiBox} style={{ flex: '1 1 240px' }}>
                        <div className={styles.filmTitle}>{u.title}</div>
                        <div className={styles.muted} style={{ fontSize: 12, marginTop: 4 }}>
                          Rang #{u.rank} · {u.old_rarity.toUpperCase()} →{' '}
                          <strong>{u.new_rarity.toUpperCase()}</strong> ({u.owned_copies} ex.)
                        </div>
                        {u.upgraded_label && (
                          <span
                            className={`${styles.badge} ${styles.badgeAccent}`}
                            style={{ marginTop: 6 }}
                          >
                            {u.upgraded_label}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div style={{ marginTop: 8 }}>
                <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Archivages (DERNIÈRE SÉANCE)</h3>
                {(report.collection_events?.archives || []).length === 0 ? (
                  <p className={styles.muted}>Aucun de tes films n’est passé ARCHIVED cette semaine.</p>
                ) : (
                  <div className={styles.metaChips}>
                    {(report.collection_events?.archives || []).map((a) => (
                      <div key={a.film_id} className={styles.kpiBox} style={{ flex: '1 1 240px' }}>
                        <div className={styles.filmTitle}>{a.title}</div>
                        <span
                          className={`${styles.badge} ${styles.badgeWarn}`}
                          style={{ marginTop: 6 }}
                        >
                          {a.label}
                        </span>
                        {a.career_stats && (
                          <div className={styles.muted} style={{ fontSize: 11, marginTop: 6 }}>
                            Meilleur rang :{' '}
                            {a.career_stats.best_rank ? `#${a.career_stats.best_rank}` : '—'} ·
                            Total entrées : {fmtInt(a.career_stats.total_entrees)} ·{' '}
                            {a.career_stats.weeks_in_theaters} sem.
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
