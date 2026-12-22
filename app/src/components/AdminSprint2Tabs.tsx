/**
 * Sprint 2 Admin Back-Office Tabs for `/admin/pool`:
 *   6. Verrouillage & Tape Report (E4-S3, E5-S1, E5-S2, E5-S3)
 *   7. Barèmes & Config 100 % éditables sans livrer de code (E9-S1)
 *   8. Dashboard Playtest M§20 + drops observés vs configurés + charge manuelle (E9-S1)
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  adminPoolApi,
  type AdminCaseTier,
  type AdminStickerDef,
  type AutomationConfigState,
  type LockWeekResult,
  type PlaytestDashboardData,
  type PublishTapeReportResult,
  type StagedTapeReportPreview,
} from '../api/adminPoolApi';
import styles from '../pages/AdminPoolPage.module.css';

interface SharedProps {
  weekKey: string;
  onWeekKeyChange: (wk: string) => void;
  onRefreshPool: () => Promise<void>;
  onFeedback: (fb: { kind: 'ok' | 'error'; text: string } | null) => void;
}

const EDITABLE_CONFIG_KEYS: Array<{ key: string; label: string; hint: string }> = [
  {
    key: 'weekly_metric',
    label: 'Mesure hebdo (`entrees` / `seances`), 9 paliers & Top 20',
    hint: 'Bascule Phase 1 (entrees) ↔ Phase 2 (seances), paliers de jetons et bonus Top 20.',
  },
  {
    key: 'combos',
    label: '10 Combos de la programmation (familles, multi, plafond 2 surcharges)',
    hint: 'Multiplicateurs des 10 combos, seuil Circuit Indé (<300), Marathon (660), Increvables (S4+).',
  },
  {
    key: 'schedule_and_rules',
    label: 'Verrouillage, Tape Report, momentDuJour (17h/22h) & Montées',
    hint: 'Dimanche 20h00 (semaine en cours), mode manual/auto, seuils jour/soir/nuit, seuils Top 20/10/3 et règle slot mort.',
  },
  {
    key: 'booster_probabilities',
    label: 'Drops Packs (7 raretés, God Pack, 1 sticker garanti, tête de gondole)',
    hint: 'Probabilités de rareté, slot nouveauté, guaranteed_stickers_per_pack, cas limites 40-60 films.',
  },
  {
    key: 'pity_thresholds',
    label: 'Seuils Pity (30 / 80 / 200 / 500)',
    hint: 'Garantie Epic / Legendary / Mythic / Iconic.',
  },
  {
    key: 'walkout_thresholds',
    label: 'Seuils Walkout (rareté ou valeur de jeu)',
    hint: 'Déclenchement walkout Legendary+, boîtier Gold+ ou stickers Epic+.',
  },
  {
    key: 'economy',
    label: 'Économie Bobines & Cadence Packs (3h / cap 2)',
    hint: 'Recharge 3h, stock max 2, prix packs (250/320), valeurs recyclage.',
  },
  {
    key: 'pool_rules',
    label: 'Règles Pool (cible 40-60, quotas vague, plancher 80 séances)',
    hint: 'Seuils pool, quotas M§3.2 et durée minimale.',
  },
];

function fmtDur(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} min ${String(s).padStart(2, '0')} s`;
}

// =========================================================================
// TAB 6: VERROUILLAGE & TAPE REPORT (E4-S3, E5-S1, E5-S2, E5-S3)
// =========================================================================
export function AdminTapeReportTab({
  weekKey,
  onWeekKeyChange,
  onRefreshPool,
  onFeedback,
}: SharedProps) {
  const [busy, setBusy] = useState(false);
  const [liftFogNow, setLiftFogNow] = useState(false);
  const [recalcNotes, setRecalcNotes] = useState('');
  const [lockRes, setLockRes] = useState<LockWeekResult | null>(null);
  const [preview, setPreview] = useState<StagedTapeReportPreview | null>(null);
  const [pubRes, setPubRes] = useState<PublishTapeReportResult | null>(null);
  const [autoCfg, setAutoCfg] = useState<AutomationConfigState | null>(null);
  const [archiveThresholdInput, setArchiveThresholdInput] = useState('80');

  const loadAutoCfg = useCallback(async () => {
    try {
      const cfg = await adminPoolApi.getAutomationConfig();
      setAutoCfg(cfg);
      setArchiveThresholdInput(String(cfg.auto_archive_min_seances));
    } catch {
      // ignore if not ready
    }
  }, []);

  useEffect(() => {
    void loadAutoCfg();
  }, [loadAutoCfg]);

  const handleToggleAutomation = async (
    patch: Partial<Omit<AutomationConfigState, 'changed_keys'>>,
  ) => {
    setBusy(true);
    onFeedback(null);
    try {
      const updated = await adminPoolApi.updateAutomationConfig(patch);
      setAutoCfg(updated);
      setArchiveThresholdInput(String(updated.auto_archive_min_seances));
      onFeedback({
        kind: 'ok',
        text: `Configuration Phase 2 mise à jour : mesure=${updated.weekly_metric}, Tape Report=${updated.tape_report_publish_mode}, Top 20=${updated.top20_rank_source}, injection=${updated.novelty_injection_timing}, archivage < ${updated.auto_archive_min_seances} séances.`,
      });
      await onRefreshPool();
    } catch (err) {
      onFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur mise à jour mode auto.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAutoJob = async (
    label: string,
    runner: () => Promise<Record<string, unknown>>,
  ) => {
    setBusy(true);
    onFeedback(null);
    try {
      const res = await runner();
      onFeedback({
        kind: 'ok',
        text: `${label} exécuté : ${JSON.stringify(res).slice(0, 220)}`,
      });
      await onRefreshPool();
    } catch (err) {
      onFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : `Erreur ${label}.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleLock = async () => {
    if (!weekKey.trim()) return;
    setBusy(true);
    onFeedback(null);
    try {
      const res = await adminPoolApi.lockWeek(weekKey.trim(), {
        lift_fog_immediately: liftFogNow,
      });
      setLockRes(res);
      onFeedback({
        kind: 'ok',
        text: res.already_locked
          ? `Semaine ${res.week_key} déjà verrouillée (${res.locked_count} programmations).`
          : `Verrouillage ${res.week_key} OK : ${res.locked_count} programmations (${res.auto_renewed_count} reconduites auto), ${res.frozen_cards_count} cassettes gelées.`,
      });
      await onRefreshPool();
    } catch (err) {
      onFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur verrouillage.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePreview = async () => {
    if (!weekKey.trim()) return;
    setBusy(true);
    onFeedback(null);
    try {
      const res = await adminPoolApi.previewTapeReport(weekKey.trim());
      setPreview(res);
      onFeedback({
        kind: 'ok',
        text: `Prévisualisation staged chargée pour ${res.week_key} (${res.locked_lineups_count} programmations, mesure ${res.metric_used}, barème ${res.config_version}) — rien n’est encore publié côté joueurs.`,
      });
    } catch (err) {
      onFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur prévisualisation.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async (isRecalc: boolean) => {
    if (!weekKey.trim()) return;
    setBusy(true);
    onFeedback(null);
    try {
      const res = isRecalc
        ? await adminPoolApi.recalculateTapeReport(weekKey.trim(), {
            notes: recalcNotes.trim() || 'Recalcul post-correction',
          })
        : await adminPoolApi.publishTapeReport(weekKey.trim(), {});
      setPubRes(res);
      onFeedback({
        kind: 'ok',
        text: res.already_published
          ? `Le Tape Report ${res.week_key} était déjà publié (idempotent — aucun doublon).`
          : isRecalc
            ? `Recalcul ${res.week_key} effectué (#${res.recalc_count}) : ${res.recalc_deltas?.length ?? 0} joueur(s) impacté(s) notifié(s).`
            : `Tape Report ${res.week_key} PUBLIÉ ! ${res.scored_lineups} programmations scorées, ${res.unfrozen_cards ?? 0} cassettes dégelées, ${res.upgrades.length} montée(s), ${res.archives.length} archivage(s).`,
      });
      await onRefreshPool();
    } catch (err) {
      onFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur publication Tape Report.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.panel}>
      <h2>6. Verrouillage Dimanche 20h00, Publication Tape Report &amp; Bascule Phase 2 Auto</h2>
      <p className={styles.subtitle}>
        En mode <code>manual</code> (Phase 1), rien ne fuit tant que tu ne cliques pas « Valider & Publier ». En mode{' '}
        <code>auto</code> (Phase 2), le pré-calcul tourne avant 15h00 et la publication est atomique mercredi 15h00
        (Europe/Paris).
      </p>

      {/* Sprint 6 (E5-S7 / E1-A3 / E1-A4): Zero-code Phase 1 <-> Phase 2 switches */}
      {autoCfg && (
        <div
          style={{
            marginBottom: 16,
            padding: 12,
            border: '1px solid #2a3242',
            borderRadius: 8,
            background: 'rgba(18, 22, 32, 0.55)',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8 }}>
            Bascule Phase 1 ↔ Phase 2 (sans livrer de code)
          </div>
          <div className={styles.toolbar}>
            <label className={styles.field}>
              <span>Mesure hebdo</span>
              <select
                className={styles.select}
                disabled={busy}
                value={autoCfg.weekly_metric}
                onChange={(e) =>
                  void handleToggleAutomation({
                    weekly_metric: e.target.value as 'entrees' | 'seances',
                  })
                }
              >
                <option value="entrees">entrees (Phase 1 · playtests)</option>
                <option value="seances">seances (Phase 2 · api-cinema)</option>
              </select>
            </label>
            <label className={styles.field}>
              <span>Publication Tape Report</span>
              <select
                className={styles.select}
                disabled={busy}
                value={autoCfg.tape_report_publish_mode}
                onChange={(e) =>
                  void handleToggleAutomation({
                    tape_report_publish_mode: e.target.value as 'manual' | 'auto',
                  })
                }
              >
                <option value="manual">manual (validation admin)</option>
                <option value="auto">auto (mercredi 15h00 Paris)</option>
              </select>
            </label>
            <label className={styles.field}>
              <span>Source Top 20</span>
              <select
                className={styles.select}
                disabled={busy}
                value={autoCfg.top20_rank_source}
                onChange={(e) =>
                  void handleToggleAutomation({
                    top20_rank_source: e.target.value as 'manual' | 'seances',
                  })
                }
              >
                <option value="manual">manual (rang saisi)</option>
                <option value="seances">seances (Plan B auto)</option>
              </select>
            </label>
            <label className={styles.field}>
              <span>Injection nouveautés</span>
              <select
                className={styles.select}
                disabled={busy}
                value={autoCfg.novelty_injection_timing}
                onChange={(e) =>
                  void handleToggleAutomation({
                    novelty_injection_timing: e.target.value as 'tuesday_1701' | 'wednesday_1500',
                  })
                }
              >
                <option value="tuesday_1701">tuesday_1701 (J-8 · mardi 17h01)</option>
                <option value="wednesday_1500">wednesday_1500 (J-7 · mercredi 15h00)</option>
              </select>
            </label>
            <label className={styles.field}>
              <span>Seuil archivage</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="number"
                  min={0}
                  className={`${styles.input} ${styles.smallInput}`}
                  value={archiveThresholdInput}
                  onChange={(e) => setArchiveThresholdInput(e.target.value)}
                />
                <button
                  type="button"
                  className={styles.btn}
                  disabled={busy}
                  onClick={() =>
                    void handleToggleAutomation({
                      auto_archive_min_seances: Math.max(0, Number(archiveThresholdInput) || 80),
                    })
                  }
                >
                  OK
                </button>
              </div>
            </label>
          </div>
          <div className={styles.toolbar} style={{ marginTop: 10 }}>
            <button
              type="button"
              className={styles.btn}
              disabled={busy}
              onClick={() =>
                void handleAutoJob('Ingestion vague FR (E1-A3)', () =>
                  adminPoolApi.triggerAutoIngestWave({}),
                )
              }
            >
              🎬 Ingérer vague auto (TMDB+YT)
            </button>
            <button
              type="button"
              className={styles.btn}
              disabled={busy}
              onClick={() =>
                void handleAutoJob('Relevé api-cinema (E1-A4)', () =>
                  adminPoolApi.triggerAutoDailyShowtimes({}),
                )
              }
            >
              📽 Relevé séances du jour (api-cinema)
            </button>
            <button
              type="button"
              className={styles.btn}
              disabled={busy}
              onClick={() =>
                void handleAutoJob('Séances premier jour (api-cinema)', () =>
                  adminPoolApi.triggerAutoFirstDaySeances({}),
                )
              }
            >
              🎟 Séances J1 nouvelles sorties
            </button>
            <button
              type="button"
              className={styles.btn}
              disabled={busy}
              onClick={() =>
                void handleAutoJob('Maintenance reports & archivage (E1-A4)', () =>
                  adminPoolApi.triggerAutoMaintenance({
                    week_key: weekKey.trim() || undefined,
                  }),
                )
              }
            >
              🛠 Maintenance (reports + archivage &lt; {autoCfg.auto_archive_min_seances})
            </button>
            <button
              type="button"
              className={styles.btn}
              disabled={busy}
              onClick={() =>
                void handleAutoJob('Tick Tape Report auto (E5-S7)', () =>
                  adminPoolApi.triggerAutoTapeReportTick({
                    week_key: weekKey.trim() || undefined,
                  }),
                )
              }
            >
              ⏱ Tester tick Tape Report auto
            </button>
          </div>
        </div>
      )}

      <div className={styles.toolbar}>
        <label className={styles.field}>
          <span>Semaine cible (YYYY-Www)</span>
          <input
            className={styles.input}
            value={weekKey}
            onChange={(e) => onWeekKeyChange(e.target.value)}
            placeholder="2026-W50"
          />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
          <input
            type="checkbox"
            checked={liftFogNow}
            onChange={(e) => setLiftFogNow(e.target.checked)}
          />
          Lever le brouillard immédiatement (playtest)
        </label>
        <button type="button" className={styles.btn} disabled={busy} onClick={() => void handleLock()}>
          🔒 Verrouiller la programmation (Dimanche 20h00)
        </button>
        <button type="button" className={styles.btn} disabled={busy} onClick={() => void handlePreview()}>
          👁 Prévisualiser en staged
        </button>
        <button
          type="button"
          className={`${styles.btn} ${styles.btnPrimary}`}
          disabled={busy}
          onClick={() => void handlePublish(false)}
        >
          🚀 Valider & Publier le Tape Report
        </button>
      </div>

      {/* Post-publication recalculation block (E5-S3) */}
      <div className={styles.toolbar} style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #2a3242' }}>
        <input
          className={styles.input}
          style={{ minWidth: 260 }}
          value={recalcNotes}
          onChange={(e) => setRecalcNotes(e.target.value)}
          placeholder="Motif de la correction post-publication…"
        />
        <button
          type="button"
          className={styles.btn}
          disabled={busy}
          onClick={() => void handlePublish(true)}
        >
          ♻️ Recalculer après correction (sans rétrogradation)
        </button>
      </div>

      {lockRes && (
        <div className={styles.notice} style={{ marginTop: 12 }}>
          <strong>Verrouillage {lockRes.week_key}</strong> : {lockRes.locked_count} programmations verrouillées
          (dont {lockRes.auto_renewed_count} reconduites auto) · {lockRes.frozen_cards_count} cassettes
          gelées · {lockRes.cancelled_trades_count} échange(s) annulé(s) · Brouillard levé :{' '}
          {lockRes.fog_lifted_at ? new Date(lockRes.fog_lifted_at).toLocaleString('fr-FR') : '—'}
        </div>
      )}

      {preview && (
        <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className={styles.statsStrip}>
            <div className={styles.statCard}>
              <div className={styles.statLabel}>Statut semaine</div>
              <div className={styles.statValue}>{preview.run_status}</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statLabel}>Programmations verrouillées</div>
              <div className={styles.statValue}>{preview.locked_lineups_count}</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statLabel}>Films saisis (staged)</div>
              <div className={styles.statValue}>{preview.staged_stats_count}</div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statLabel}>Score médian / max</div>
              <div className={styles.statValue}>
                {preview.score_summary.median ?? '—'} / {preview.score_summary.max ?? '—'}
              </div>
            </div>
            <div className={styles.statCard}>
              <div className={styles.statLabel}>Montées / Archivages</div>
              <div className={styles.statValue}>
                {preview.pending_upgrades.length} / {preview.archived_films.length}
              </div>
            </div>
          </div>

          {preview.alignment_stats_warning && (
            <div className={`${styles.notice} ${styles.noticeError}`}>
              <strong>Alignement manquant :</strong> {preview.alignment_stats_warning}
            </div>
          )}

          {preview.missing_stats_films.length > 0 && (
            <div className={`${styles.notice} ${styles.noticeError}`}>
              <strong>Attention :</strong> {preview.missing_stats_films.length} film(s) aligné(s) sans
              chiffres saisis pour {preview.week_key} (score plancher 60 jetons) :{' '}
              {preview.missing_stats_films.map((m) => m.title).join(', ')}
            </div>
          )}

          {preview.pending_upgrades.length > 0 && (
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>Montées de rareté prévues (UPGRADED — was X)</h3>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Film</th>
                      <th>Rang saisi</th>
                      <th>Rareté</th>
                      <th>Échanges ouverts annulés</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.pending_upgrades.map((u) => (
                      <tr key={u.film_id}>
                        <td>{u.title}</td>
                        <td>#{u.rank}</td>
                        <td>
                          {u.old_rarity} → <strong>{u.new_rarity}</strong>
                        </td>
                        <td>{u.open_trades_to_cancel}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {preview.player_previews.length > 0 && (
            <div>
              <h3 style={{ margin: '0 0 8px', fontSize: 14 }}>
                Prévisualisation scores joueurs ({preview.metric_used} · {preview.config_version})
              </h3>
              <div className={styles.tableWrap}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Joueur</th>
                      <th>Jetons</th>
                      <th>Multi</th>
                      <th>Score final</th>
                      <th>Combos</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.player_previews.map((p) => (
                      <tr key={p.lineup_id}>
                        <td>
                          {p.username} {p.is_auto_renewed ? '(auto)' : ''}
                        </td>
                        <td>{p.total_chips}</td>
                        <td>×{p.total_multi.toFixed(2)}</td>
                        <td>
                          <strong>{p.final_score.toLocaleString('fr-FR')}</strong>
                        </td>
                        <td>{p.combos.map((c) => c.display_name).join(', ') || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {pubRes && pubRes.recalc_deltas && pubRes.recalc_deltas.length > 0 && (
        <div className={styles.notice} style={{ marginTop: 12 }}>
          <strong>Delta recalcul ({pubRes.recalc_deltas.length} joueur(s) notifié(s)) :</strong>{' '}
          {pubRes.recalc_deltas
            .map((d) => `${d.user_id.slice(0, 8)} (${d.old_score} → ${d.new_score})`)
            .join(' · ')}
        </div>
      )}
    </section>
  );
}

// =========================================================================
// TAB 7: BARÈMES 100 % CONFIGURABLES SANS LIVRER DE CODE (E9-S1)
// =========================================================================
export function AdminConfigTab({
  onRefreshPool,
  onFeedback,
}: Pick<SharedProps, 'onRefreshPool' | 'onFeedback'>) {
  const [configs, setConfigs] = useState<Record<string, Record<string, unknown>>>({});
  const [selectedKey, setSelectedKey] = useState<string>('weekly_metric');
  const [jsonText, setJsonText] = useState<string>('{}');
  const [tiers, setTiers] = useState<AdminCaseTier[]>([]);
  const [stickers, setStickers] = useState<AdminStickerDef[]>([]);
  const [busy, setBusy] = useState(false);

  const loadConfigAll = useCallback(async () => {
    try {
      const [cfgMap, tierRows, stRows] = await Promise.all([
        adminPoolApi.getAllConfigs(),
        adminPoolApi.listCaseTiers(),
        adminPoolApi.listStickers(),
      ]);
      setConfigs(cfgMap);
      setTiers(tierRows);
      setStickers(stRows.filter((s) => s.pool_type === 'permanent'));
      setJsonText(JSON.stringify(cfgMap[selectedKey] ?? {}, null, 2));
    } catch (err) {
      onFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur chargement barèmes.' });
    }
  }, [onFeedback, selectedKey]);

  useEffect(() => {
    void loadConfigAll();
  }, [loadConfigAll]);

  const handleSelectKey = (k: string) => {
    setSelectedKey(k);
    setJsonText(JSON.stringify(configs[k] ?? {}, null, 2));
  };

  const handleSaveConfig = async () => {
    setBusy(true);
    onFeedback(null);
    try {
      const parsed = JSON.parse(jsonText) as Record<string, unknown>;
      const res = await adminPoolApi.updateConfig(selectedKey, parsed);
      onFeedback({
        kind: 'ok',
        text: `Barème « ${selectedKey} » enregistré sans redéploiement (config_version → ${res.config_version ?? 'mis à jour'}).`,
      });
      await loadConfigAll();
      await onRefreshPool();
    } catch (err) {
      onFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'JSON invalide ou erreur sauvegarde.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickMetricToggle = async (nextMetric: 'entrees' | 'seances') => {
    const current = { ...(configs.weekly_metric || {}), metric: nextMetric };
    setBusy(true);
    onFeedback(null);
    try {
      const res = await adminPoolApi.updateConfig('weekly_metric', current);
      onFeedback({
        kind: 'ok',
        text: `Mesure active basculée sur « ${nextMetric} » (${res.config_version ?? ''}).`,
      });
      await loadConfigAll();
      await onRefreshPool();
    } catch (err) {
      onFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur bascule mesure.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateTier = async (t: AdminCaseTier) => {
    setBusy(true);
    onFeedback(null);
    try {
      await adminPoolApi.updateCaseTier(t.tier, {
        multi_add: t.multi_add,
        multi_times: t.multi_times,
        recycle_multiplier: t.recycle_multiplier,
        drop_budget: t.drop_budget,
      });
      onFeedback({ kind: 'ok', text: `Palier boîtier ${t.tier} (${t.display_name}) mis à jour.` });
      await loadConfigAll();
    } catch (err) {
      onFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur palier boîtier.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateStickerRate = async (st: AdminStickerDef, nextRate: number) => {
    setBusy(true);
    onFeedback(null);
    try {
      await adminPoolApi.updateSticker(st.code, { drop_rate: nextRate });
      onFeedback({ kind: 'ok', text: `Taux du sticker « ${st.name} » mis à jour.` });
      await loadConfigAll();
    } catch (err) {
      onFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur sticker.' });
    } finally {
      setBusy(false);
    }
  };

  const configVersion = String((configs.config_meta as { label?: string } | undefined)?.label || 'v1');
  const activeMetric = String((configs.weekly_metric as { metric?: string } | undefined)?.metric || 'entrees');

  return (
    <section className={styles.panel}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>7. Barèmes & Configuration à chaud (100 % sans livrer de code)</h2>
          <p className={styles.subtitle} style={{ margin: '4px 0 0' }}>
            Version active : <strong>{configVersion}</strong> · Chaque modification incrémente{' '}
            <code>config_version</code> et écrit dans le journal d’audit.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`${styles.btn} ${activeMetric === 'entrees' ? styles.btnPrimary : ''}`}
            disabled={busy}
            onClick={() => void handleQuickMetricToggle('entrees')}
          >
            Phase 1 : Entrées
          </button>
          <button
            type="button"
            className={`${styles.btn} ${activeMetric === 'seances' ? styles.btnPrimary : ''}`}
            disabled={busy}
            onClick={() => void handleQuickMetricToggle('seances')}
          >
            Phase 2 : Séances
          </button>
        </div>
      </div>

      {/* JSON Editor for all game_config keys */}
      <div style={{ display: 'grid', gridTemplateColumns: '280px 1fr', gap: 14, marginTop: 14 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {EDITABLE_CONFIG_KEYS.map((item) => (
            <button
              key={item.key}
              type="button"
              className={`${styles.tabBtn} ${selectedKey === item.key ? styles.tabBtnActive : ''}`}
              style={{ textAlign: 'left', padding: '9px 10px' }}
              onClick={() => handleSelectKey(item.key)}
            >
              <div style={{ fontWeight: 700, fontSize: 12 }}>{item.key}</div>
              <div style={{ fontSize: 11, opacity: 0.8 }}>{item.label}</div>
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className={styles.subtitle}>
            {EDITABLE_CONFIG_KEYS.find((k) => k.key === selectedKey)?.hint}
          </div>
          <textarea
            className={styles.textarea}
            rows={18}
            style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace', fontSize: 12 }}
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
          />
          <div>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={busy}
              onClick={() => void handleSaveConfig()}
            >
              Enregistrer « {selectedKey} »
            </button>
          </div>
        </div>
      </div>

      {/* Case Tiers 0..4 inline editor */}
      <h3 style={{ margin: '20px 0 8px', fontSize: 15 }}>Paliers de boîtiers (0 à 4 max — M§4.2)</h3>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Palier</th>
              <th>Nom</th>
              <th>+Multi</th>
              <th>×Multi</th>
              <th>Recyclage</th>
              <th>Budget drop</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {tiers.map((t, idx) => (
              <tr key={t.tier}>
                <td>{t.tier}</td>
                <td>{t.display_name}</td>
                <td>
                  <input
                    type="number"
                    step="0.05"
                    className={styles.input}
                    style={{ width: 80 }}
                    value={t.multi_add}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTiers((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, multi_add: v } : row)),
                      );
                    }}
                  />
                </td>
                <td>
                  <input
                    type="number"
                    step="0.1"
                    className={styles.input}
                    style={{ width: 80 }}
                    value={t.multi_times}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTiers((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, multi_times: v } : row)),
                      );
                    }}
                  />
                </td>
                <td>×{t.recycle_multiplier}</td>
                <td>
                  <input
                    type="number"
                    step="0.001"
                    className={styles.input}
                    style={{ width: 90 }}
                    value={t.drop_budget}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setTiers((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, drop_budget: v } : row)),
                      );
                    }}
                  />
                </td>
                <td>
                  <button
                    type="button"
                    className={styles.btn}
                    disabled={busy}
                    onClick={() => void handleUpdateTier(t)}
                  >
                    Sauver
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 21 Bonus Stickers drop rate quick editor */}
      <h3 style={{ margin: '20px 0 8px', fontSize: 15 }}>21 Stickers bonus (taux de drop)</h3>
      <div className={styles.tableWrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Code</th>
              <th>Nom</th>
              <th>Famille / Rareté</th>
              <th>Taux de drop</th>
              <th>Paramètres effet</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {stickers.map((st, idx) => (
              <tr key={st.code}>
                <td>
                  <code>{st.code}</code>
                </td>
                <td>{st.name}</td>
                <td>
                  {st.family || '—'} · {st.rarity || '—'}
                </td>
                <td>
                  <input
                    type="number"
                    step="0.0001"
                    className={styles.input}
                    style={{ width: 95 }}
                    value={st.drop_rate}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setStickers((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, drop_rate: v } : row)),
                      );
                    }}
                  />
                </td>
                <td style={{ fontSize: 11 }}>
                  <code>{JSON.stringify(st.effect_params || {})}</code>
                </td>
                <td>
                  <button
                    type="button"
                    className={styles.btn}
                    disabled={busy}
                    onClick={() => void handleUpdateStickerRate(st, st.drop_rate)}
                  >
                    Sauver
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// =========================================================================
// TAB 8: DASHBOARD PLAYTEST M§20 & CHARGE MANUELLE (E9-S1)
// =========================================================================
export function AdminPlaytestMetricsTab({
  onFeedback,
}: Pick<SharedProps, 'onFeedback'>) {
  const [data, setData] = useState<PlaytestDashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminPoolApi.getPlaytestMetrics();
      setData(res);
    } catch (err) {
      onFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur métriques playtest.' });
    } finally {
      setLoading(false);
    }
  }, [onFeedback]);

  useEffect(() => {
    void loadMetrics();
  }, [loadMetrics]);

  if (loading || !data) {
    return (
      <section className={styles.panel}>
        <p className={styles.subtitle}>Chargement du dashboard Playtest M§20…</p>
      </section>
    );
  }

  const latest = data.weekly_metrics[0] || null;
  const drops = data.drops_observed_vs_configured;

  return (
    <section className={styles.panel}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <h2 style={{ margin: 0 }}>8. Dashboard Playtest #1 — Métriques M§20 & Charge Manuelle</h2>
          <p className={styles.subtitle} style={{ margin: '4px 0 0' }}>
            Barème {data.config_version} · Mesure {data.weekly_metric} · Pool actif :{' '}
            <strong>{data.active_pool_size} films</strong>
          </p>
        </div>
        <button type="button" className={styles.btn} onClick={() => void loadMetrics()}>
          Actualiser
        </button>
      </div>

      {/* Operational Phase 1 metrics */}
      <div className={styles.statsStrip} style={{ marginTop: 14 }}>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Temps de saisie cumulé Thibaut</div>
          <div className={styles.statValue}>
            {fmtDur(data.operational_totals.total_manual_entry_duration_seconds)}
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Corrections post-publication</div>
          <div className={styles.statValue}>
            {data.operational_totals.total_post_publish_corrections_count}
          </div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Packs ouverts (audit)</div>
          <div className={styles.statValue}>{drops.total_packs_opened}</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statLabel}>Packs avec ≥ 1 sticker (cible 100 %)</div>
          <div className={styles.statValue}>
            {drops.packs_with_sticker_pct} % ({drops.avg_bonus_stickers_per_pack}/pack)
          </div>
        </div>
      </div>

      {/* Latest week M§20 KPIs */}
      <h3 style={{ margin: '18px 0 8px', fontSize: 15 }}>
        Indicateurs M§20 {latest ? `— Semaine ${latest.week_key}` : '(aucune semaine publiée)'}
      </h3>
      {latest ? (
        <div className={styles.statsStrip}>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Part combos du multi (cible 33–50 %)</div>
            <div className={styles.statValue}>
              {latest.combo_multi_share_median != null
                ? `${Math.round(latest.combo_multi_share_median * 100)} %`
                : '—'}
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Programmations avec petit film (cible ≥ 70 %)</div>
            <div className={styles.statValue}>
              {latest.small_film_top5_pct != null ? `${latest.small_film_top5_pct} %` : '—'}
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Écart p90 / p10 (cible ≤ 2,0)</div>
            <div className={styles.statValue}>
              {latest.score_p90_p10_ratio != null ? `×${latest.score_p90_p10_ratio}` : '—'}
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Combo le plus joué (cible &lt; 35 %)</div>
            <div className={styles.statValue}>
              {latest.top_combo_code ? `${latest.top_combo_code} (${latest.top_combo_pct} %)` : '—'}
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Reconduits auto (cible &lt; 20 %)</div>
            <div className={styles.statValue}>{latest.auto_renewed_pct} %</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Écart actif / occasionnel (cible &lt; 30 pts)</div>
            <div className={styles.statValue}>
              {latest.active_vs_casual_top5_gap != null
                ? `${latest.active_vs_casual_top5_gap} pts`
                : '—'}
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.notice}>
          Publie le premier Tape Report pour calculer automatiquement les KPIs M§20 de la semaine.
        </div>
      )}

      {/* Observed vs Configured Drop Rates */}
      <h3 style={{ margin: '18px 0 8px', fontSize: 15 }}>
        Taux de drop réels vs configurés ({drops.total_cards_drawn} cassettes tirées)
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 14 }}>
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Rareté</th>
                <th>Tirées</th>
                <th>Observé</th>
                <th>Configuré</th>
                <th>Écart</th>
              </tr>
            </thead>
            <tbody>
              {drops.rarities.map((r) => (
                <tr key={r.rarity}>
                  <td>{r.rarity.toUpperCase()}</td>
                  <td>{r.observed_count}</td>
                  <td>{(r.observed_rate * 100).toFixed(2)} %</td>
                  <td>{(r.configured_rate * 100).toFixed(2)} %</td>
                  <td>
                    {r.delta_pp >= 0 ? '+' : ''}
                    {r.delta_pp} pp
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Boîtier (palier)</th>
                <th>Tirés</th>
                <th>Observé</th>
                <th>Configuré</th>
                <th>Écart</th>
              </tr>
            </thead>
            <tbody>
              {drops.case_tiers.map((t) => (
                <tr key={t.tier}>
                  <td>
                    T{t.tier} · {t.name}
                  </td>
                  <td>{t.observed_count}</td>
                  <td>{(t.observed_rate * 100).toFixed(2)} %</td>
                  <td>{(t.configured_rate * 100).toFixed(2)} %</td>
                  <td>
                    {t.delta_pp >= 0 ? '+' : ''}
                    {t.delta_pp} pp
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Runs history */}
      {data.runs.length > 0 && (
        <>
          <h3 style={{ margin: '18px 0 8px', fontSize: 15 }}>Historique des semaines cinéma</h3>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Semaine</th>
                  <th>Statut</th>
                  <th>Mesure / Barème</th>
                  <th>Verrouillage</th>
                  <th>Publication</th>
                  <th>Recalculs</th>
                  <th>Montées / Arch.</th>
                </tr>
              </thead>
              <tbody>
                {data.runs.map((r) => (
                  <tr key={r.week_key}>
                    <td>
                      <strong>{r.week_key}</strong>
                    </td>
                    <td>{r.status}</td>
                    <td>
                      {r.metric_used || '—'} · {r.config_version || '—'}
                    </td>
                    <td>{r.locked_at ? new Date(r.locked_at).toLocaleString('fr-FR') : '—'}</td>
                    <td>{r.published_at ? new Date(r.published_at).toLocaleString('fr-FR') : '—'}</td>
                    <td>{r.recalc_count}</td>
                    <td>
                      {r.upgrades_count} / {r.archives_count}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
