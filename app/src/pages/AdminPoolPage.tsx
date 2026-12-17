import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  adminPoolApi,
  getStoredAdminToken,
  setStoredAdminToken,
  type AdminFilm,
  type AuditLogRow,
  type PoolSummary,
  type TmdbPreview,
} from '../api/adminPoolApi';
import { AdminGiftsTab } from '../components/AdminGiftsTab';
import {
  AdminConfigTab,
  AdminPlaytestMetricsTab,
  AdminTapeReportTab,
} from '../components/AdminSprint2Tabs';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import styles from './AdminPoolPage.module.css';

type AdminTab = 'import' | 'pool' | 'weekly' | 'csv' | 'audit' | 'tapereport' | 'config' | 'playtest' | 'gifts';

const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'iconic'] as const;

const STATUS_OPTIONS: Array<{ value: AdminFilm['status']; label: string }> = [
  { value: 'UPCOMING', label: 'EN SALLE MERCREDI PROCHAIN' },
  { value: 'IN_THEATERS', label: 'EN SALLE' },
  { value: 'POSTPONED', label: 'SORTIE REPORTÉE' },
  { value: 'ARCHIVED', label: 'ARCHIVED' },
];

interface WeeklyDraftRow {
  entrees: string;
  rank: string;
  salles: string;
  critic_score: string;
}

export function AdminPoolPage() {
  const [tokenInput, setTokenInput] = useState(() => getStoredAdminToken());
  const [authed, setAuthed] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('import');

  const [summary, setSummary] = useState<PoolSummary | null>(null);
  const [films, setFilms] = useState<AdminFilm[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyShortRuntime, setOnlyShortRuntime] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [weekKey, setWeekKey] = useState('');

  // Session chronometer for Thibaut's manual input tracking (EPIC-01 E1-M4 / EPIC-09)
  const sessionStartRef = useRef<number>(Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);

  // Import tab state
  const [tmdbIdInput, setTmdbIdInput] = useState('');
  const [preview, setPreview] = useState<TmdbPreview | null>(null);
  const [importRarity, setImportRarity] = useState('common');
  const [importCopies, setImportCopies] = useState('');
  const [importCritic, setImportCritic] = useState('');
  const [importStatus, setImportStatus] = useState('');
  const [batchIdsInput, setBatchIdsInput] = useState('');

  // Weekly grid draft state
  const [weeklyDraft, setWeeklyDraft] = useState<Record<string, WeeklyDraftRow>>({});

  // CSV tab state
  const [csvMode, setCsvMode] = useState<'pool' | 'weekly'>('pool');
  const [csvText, setCsvText] = useState('');

  // Feedback banner
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - sessionStartRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const resetTimer = () => {
    sessionStartRef.current = Date.now();
    setElapsedSec(0);
  };

  const loadAll = useCallback(
    async (wkOverride?: string) => {
      try {
        const sum = await adminPoolApi.getSummary();
        setSummary(sum);
        const targetWk = wkOverride || weekKey || sum.current_week_key;
        if (!weekKey) setWeekKey(targetWk);

        const [filmList, logs] = await Promise.all([
          adminPoolApi.listFilms({ week_key: targetWk }),
          adminPoolApi.listAuditLogs(),
        ]);
        setFilms(filmList);
        setAuditLogs(logs);

        const drafts: Record<string, WeeklyDraftRow> = {};
        for (const f of filmList) {
          drafts[f.id] = {
            entrees: f.weekly_stat?.entrees != null ? String(f.weekly_stat.entrees) : '',
            rank: f.weekly_stat?.rank != null ? String(f.weekly_stat.rank) : '',
            salles: f.weekly_stat?.salles != null ? String(f.weekly_stat.salles) : '',
            critic_score: f.critic_score != null ? String(f.critic_score) : '',
          };
        }
        setWeeklyDraft(drafts);
        setAuthed(true);
        setAuthError(null);
      } catch (err) {
        setAuthed(false);
        setAuthError(err instanceof Error ? err.message : 'Authentification admin requise.');
      }
    },
    [weekKey],
  );

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoredAdminToken(tokenInput);
    await loadAll();
  };

  const handlePreviewTmdb = async () => {
    const parsed = Number(tmdbIdInput.trim());
    if (!Number.isInteger(parsed) || parsed <= 0) {
      setFeedback({ kind: 'error', text: 'Saisis un identifiant TMDB numérique valide.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const data = await adminPoolApi.previewTmdb(parsed);
      setPreview(data);
      setImportStatus(data.inferred_status);
      setImportCritic(data.mdblist_critic_score != null ? String(data.mdblist_critic_score) : '');
    } catch (err) {
      setPreview(null);
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur aperçu TMDB.' });
    } finally {
      setBusy(false);
    }
  };

  const handleImportSingle = async () => {
    if (!preview) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await adminPoolApi.importFilms([
        {
          tmdb_id: preview.tmdb_id,
          rarity: importRarity,
          release_copies: importCopies.trim() ? Number(importCopies) : null,
          critic_score: importCritic.trim() ? Number(importCritic) : null,
          status: importStatus || null,
        },
      ]);
      if (res.errors.length > 0) {
        setFeedback({ kind: 'error', text: res.errors.map((e) => `#${e.tmdb_id}: ${e.error}`).join(' · ') });
      } else {
        setFeedback({
          kind: 'ok',
          text: `Film "${preview.title}" importé (traits figés automatiquement depuis TMDB).`,
        });
        setPreview(null);
        setTmdbIdInput('');
        setImportCopies('');
        setImportCritic('');
        await loadAll();
      }
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur import.' });
    } finally {
      setBusy(false);
    }
  };

  const handleImportBatchIds = async () => {
    const rawIds = batchIdsInput
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n > 0);
    const ids = Array.from(new Set(rawIds));
    if (ids.length === 0) {
      setFeedback({ kind: 'error', text: 'Ajoute au moins un identifiant TMDB numérique.' });
      return;
    }
    setBusy(true);
    setFeedback({ kind: 'ok', text: `Import en cours : 0 / ${ids.length} films…` });
    const chunkSize = 25;
    let totalImported = 0;
    let totalUpdated = 0;
    const allErrors: Array<{ tmdb_id: number; error: string }> = [];
    try {
      for (let i = 0; i < ids.length; i += chunkSize) {
        const chunk = ids.slice(i, i + chunkSize);
        setFeedback({
          kind: 'ok',
          text: `Import en cours : ${Math.min(i + chunk.length, ids.length)} / ${ids.length} films…`,
        });
        const res = await adminPoolApi.importFilms(
          chunk.map((id) => ({ tmdb_id: id, rarity: 'common' })),
        );
        totalImported += res.imported_count;
        totalUpdated += res.updated_count;
        allErrors.push(...res.errors);
      }
      const errDetail =
        allErrors.length > 0
          ? ` — ${allErrors.length} erreur(s) : ${allErrors
              .slice(0, 8)
              .map((e) => `#${e.tmdb_id} (${e.error})`)
              .join(', ')}${allErrors.length > 8 ? '…' : ''}`
          : '';
      setFeedback({
        kind: allErrors.length > 0 && totalImported === 0 ? 'error' : 'ok',
        text: `Import lot terminé : ${totalImported} créés, ${totalUpdated} déjà présents${errDetail}.`,
      });
      if (totalImported > 0 || totalUpdated > 0) {
        setBatchIdsInput('');
      }
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur import lot.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePatchFilm = async (
    filmId: string,
    patch: Parameters<typeof adminPoolApi.updateFilm>[1],
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      await adminPoolApi.updateFilm(filmId, patch);
      setFeedback({ kind: 'ok', text: 'Film mis à jour et consigné dans le journal d’audit.' });
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur mise à jour.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteFilm = async (film: AdminFilm) => {
    if (!window.confirm(`Supprimer définitivement « ${film.title} » du pool ?`)) return;
    setBusy(true);
    setFeedback(null);
    try {
      await adminPoolApi.deleteFilm(film.id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(film.id);
        return next;
      });
      setFeedback({ kind: 'ok', text: `« ${film.title} » supprimé du pool (non embarqué au Tape Report).` });
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur suppression.' });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkDelete = async (opts: { maxRuntime?: number }) => {
    const label = opts.maxRuntime
      ? `Supprimer tous les films de moins de ${opts.maxRuntime} min non possédés par les joueurs ?`
      : `Supprimer définitivement les ${selectedIds.size} films sélectionnés (les films déjà possédés seront ignorés) ?`;
    if (!window.confirm(label)) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await adminPoolApi.bulkDeleteFilms(
        opts.maxRuntime
          ? { max_runtime_minutes: opts.maxRuntime }
          : { film_ids: Array.from(selectedIds) },
      );
      setSelectedIds(new Set());
      setFeedback({
        kind: 'ok',
        text: `${res.deleted_count} film(s) supprimé(s)${
          res.skipped_owned_count > 0
            ? ` (${res.skipped_owned_count} ignoré(s) car déjà possédés — passe-les en ARCHIVED)`
            : ''
        }.`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur suppression en lot.' });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkArchive = async () => {
    if (selectedIds.size === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await adminPoolApi.bulkUpdateStatus({
        film_ids: Array.from(selectedIds),
        status: 'ARCHIVED',
      });
      setSelectedIds(new Set());
      setFeedback({ kind: 'ok', text: `${res.updated_count} film(s) passés en ARCHIVED.` });
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur archivage en lot.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRefreshCriticScores = async () => {
    setBusy(true);
    setFeedback({ kind: 'ok', text: 'Récupération des Scores Critiques MDBList en cours…' });
    try {
      const targetIds = selectedIds.size > 0 ? Array.from(selectedIds) : undefined;
      const res = await adminPoolApi.refreshCriticScores({
        only_missing: !targetIds,
        film_ids: targetIds,
      });
      setFeedback({
        kind: 'ok',
        text: `MDBList terminé : ${res.updated} score(s) mis à jour sur ${res.checked} vérifiés (${res.missing_on_mdblist} sans note MDBList).`,
      });
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur MDBList.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportTsv = () => {
    const header = ['tmdb_id', 'title', 'release_date', 'runtime_minutes', 'rarity', 'release_copies', 'critic_score', 'status'].join('\t');
    const lines = filteredFilms.map((f) =>
      [
        f.tmdb_id,
        f.title.replace(/\t/g, ' '),
        f.release_date || '',
        f.runtime_minutes ?? '',
        f.current_rarity,
        f.release_copies ?? '',
        f.critic_score ?? '',
        f.status,
      ].join('\t'),
    );
    const blob = new Blob([[header, ...lines].join('\n')], { type: 'text/tab-separated-values;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `filmarena-pool-${weekKey || 'export'}.tsv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveWeekly = async () => {
    const activeFilms = films.filter((f) => f.status !== 'ARCHIVED');
    const rows = activeFilms
      .map((f) => {
        const d = weeklyDraft[f.id];
        if (!d) return null;
        if (!d.entrees.trim() && !d.rank.trim() && !d.salles.trim() && !d.critic_score.trim()) {
          return null;
        }
        return {
          film_id: f.id,
          entrees: d.entrees.trim() ? Number(d.entrees) : null,
          rank: d.rank.trim() ? Number(d.rank) : null,
          salles: d.salles.trim() ? Number(d.salles) : null,
          critic_score: d.critic_score.trim() ? Number(d.critic_score) : null,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    if (rows.length === 0) {
      setFeedback({ kind: 'error', text: 'Aucune ligne chiffrée à enregistrer.' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const duration = Math.max(1, Math.floor((Date.now() - sessionStartRef.current) / 1000));
      const res = await adminPoolApi.saveWeeklyStats({
        week_key: weekKey || summary?.current_week_key,
        rows,
        session_duration_seconds: duration,
      });
      setFeedback({
        kind: res.errors.length > 0 ? 'error' : 'ok',
        text: `Saisie ${res.week_key} enregistrée (${res.created} créées, ${res.updated} modifiées · durée ${duration}s)${
          res.needs_recalc ? ' — ⚠️ Modification post-publication détectée : clique sur Relancer le Tape Report.' : ''
        }`,
      });
      resetTimer();
      await loadAll(res.week_key);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur saisie hebdo.' });
    } finally {
      setBusy(false);
    }
  };

  const handlePublishWeek = async (isRecalc: boolean) => {
    const wk = weekKey || summary?.current_week_key;
    if (!wk) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await adminPoolApi.publishWeek(wk, { is_recalc: isRecalc });
      setFeedback({
        kind: 'ok',
        text: `${isRecalc ? 'Recalcul Tape Report lancé' : 'Semaine publiée'} pour ${res.week_key} : ${res.published_films} films publiés (${res.top20_count} dans le Top 20).`,
      });
      await loadAll(wk);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur publication.' });
    } finally {
      setBusy(false);
    }
  };

  const handleImportCsv = async () => {
    if (!csvText.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      const duration = Math.max(1, Math.floor((Date.now() - sessionStartRef.current) / 1000));
      const res = await adminPoolApi.importTable({
        mode: csvMode,
        raw_text: csvText,
        week_key: weekKey || summary?.current_week_key,
        session_duration_seconds: duration,
      });
      setFeedback({
        kind: 'ok',
        text: `Import CSV/TSV (${csvMode}) terminé : ${JSON.stringify(res)}`,
      });
      setCsvText('');
      resetTimer();
      await loadAll();
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Erreur import tableur.' });
    } finally {
      setBusy(false);
    }
  };

  const filteredFilms = useMemo(() => {
    return films.filter((f) => {
      if (statusFilter && f.status !== statusFilter) return false;
      if (onlyShortRuntime && !(f.runtime_minutes != null && f.runtime_minutes < 40)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        if (!f.title.toLowerCase().includes(q) && !String(f.tmdb_id).includes(q)) return false;
      }
      return true;
    });
  }, [films, onlyShortRuntime, searchQuery, statusFilter]);

  const under40Count = useMemo(
    () => films.filter((f) => f.runtime_minutes != null && f.runtime_minutes < 40).length,
    [films],
  );

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAllVisible = () => {
    const allSelected = filteredFilms.length > 0 && filteredFilms.every((f) => selectedIds.has(f.id));
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const f of filteredFilms) next.delete(f.id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const f of filteredFilms) next.add(f.id);
        return next;
      });
    }
  };

  const activeWeeklyFilms = useMemo(
    () => films.filter((f) => f.status !== 'ARCHIVED'),
    [films],
  );

  const fmtTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (!authed) {
    return (
      <main className={styles.page}>
        <form className={styles.authGate} onSubmit={handleConnect}>
          <h1 style={{ margin: 0, fontSize: 18 }}>Back-Office Pool — filmarena</h1>
          <p className={styles.subtitle}>
            Renseigne ton <code>ADMIN_API_BOOTSTRAP_TOKEN</code> (ou connecte un compte admin).
          </p>
          {authError && <div className={`${styles.notice} ${styles.noticeError}`}>{authError}</div>}
          <label className={styles.field}>
            Token admin
            <input
              type="password"
              className={styles.input}
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="X-Admin-Token"
              autoComplete="current-password"
            />
          </label>
          <button type="submit" className={`${styles.btn} ${styles.btnPrimary}`}>
            Accéder au back-office
          </button>
        </form>
      </main>
    );
  }

  const inTargetRange =
    summary != null &&
    summary.active_pool_count >= summary.target_min_films &&
    summary.active_pool_count <= summary.target_max_films;

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div className={styles.titleGroup}>
          <h1>FILMARENA · BACK-OFFICE POOL (PHASE 1 MANUELLE)</h1>
          <p className={styles.subtitle}>
            Traits M§2.3 figés automatiquement depuis TMDB · Mesure active :{' '}
            <strong>{summary?.weekly_metric === 'seances' ? 'Séances (Phase 2)' : 'Entrées (Phase 1)'}</strong>
          </p>
        </div>
        <div className={styles.headerControls}>
          <span className={styles.timerChip} title="Chronomètre de saisie (suivi playtests EPIC-09)">
            ⏱ {fmtTimer(elapsedSec)}
          </span>
          <button type="button" className={styles.btn} onClick={resetTimer}>
            Reset chrono
          </button>
          <button type="button" className={styles.btn} onClick={() => void loadAll()}>
            Actualiser
          </button>
        </div>
      </header>

      {summary && (
        <section className={styles.statsStrip} aria-label="Santé du pool">
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Pool actif (cible {summary.target_min_films}–{summary.target_max_films})</div>
            <div className={`${styles.statValue} ${inTargetRange ? styles.statOk : styles.statWarn}`}>
              {summary.active_pool_count} films
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>En salle / Mercredi prochain</div>
            <div className={styles.statValue}>
              {summary.by_status.IN_THEATERS ?? 0} / {summary.by_status.UPCOMING ?? 0}
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Reportés / Archivés</div>
            <div className={styles.statValue}>
              {summary.by_status.POSTPONED ?? 0} / {summary.by_status.ARCHIVED ?? 0}
            </div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Corrections post-publication</div>
            <div className={styles.statValue}>{summary.post_publication_corrections_count}</div>
          </div>
          <div className={styles.statCard}>
            <div className={styles.statLabel}>Temps moyen saisie</div>
            <div className={styles.statValue}>
              {summary.avg_entry_session_seconds != null ? `${Math.round(summary.avg_entry_session_seconds)} s` : '—'}
            </div>
          </div>
        </section>
      )}

      <nav className={styles.tabs} aria-label="Sections du back-office">
        {(
          [
            ['import', '1. Import TMDB'],
            ['pool', `2. Pool (${films.length})`],
            ['weekly', `3. Saisie mercredi (${weekKey || '…'})`],
            ['csv', '4. Import CSV / TSV'],
            ['audit', `5. Journal d’audit (${auditLogs.length})`],
            ['tapereport', '6. Verrouillage & Tape Report'],
            ['config', '7. Barèmes (Config)'],
            ['playtest', '8. Playtest M§20'],
            ['gifts', '9. Cadeaux Joueurs'],
          ] as Array<[AdminTab, string]>
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`${styles.tabBtn} ${activeTab === id ? styles.tabBtnActive : ''}`}
            onClick={() => setActiveTab(id)}
          >
            {label}
          </button>
        ))}
      </nav>

      {feedback && (
        <div
          role="status"
          aria-live="polite"
          className={`${styles.notice} ${feedback.kind === 'error' ? styles.noticeError : styles.noticeOk}`}
        >
          {feedback.text}
        </div>
      )}

      {activeTab === 'import' && (
        <>
          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Importer un film par identifiant TMDB</h2>
            <div className={styles.row}>
              <label className={styles.field}>
                Identifiant TMDB
                <input
                  type="number"
                  min={1}
                  className={styles.input}
                  value={tmdbIdInput}
                  onChange={(e) => setTmdbIdInput(e.target.value)}
                  placeholder="ex. 693134"
                />
              </label>
              <button type="button" className={styles.btn} disabled={busy} onClick={handlePreviewTmdb}>
                Aperçu TMDB (traits figés)
              </button>
            </div>

            {preview && (
              <div className={styles.previewCard}>
                {preview.poster_path ? (
                  <img
                    className={styles.previewPoster}
                    src={resolveTmdbPosterUrl(preview.poster_path) || preview.poster_path}
                    alt={preview.title}
                  />
                ) : (
                  <div className={styles.previewPoster} />
                )}
                <div>
                  <h3 style={{ margin: '0 0 6px' }}>
                    {preview.title} <span style={{ color: 'var(--dim)', fontWeight: 400 }}>#{preview.tmdb_id}</span>
                  </h3>
                  {preview.tagline && <p style={{ margin: '0 0 8px', fontStyle: 'italic', color: 'var(--dim)' }}>{preview.tagline}</p>}
                  <div>
                    <span className={styles.frozenBadge}>Pays : {preview.origin_country || '—'}</span>
                    <span className={styles.frozenBadge}>Genres (max 2) : {preview.genres.join(', ') || '—'}</span>
                    <span className={styles.frozenBadge}>Durée : {preview.runtime_minutes ? `${preview.runtime_minutes} min` : '—'}</span>
                    <span className={styles.frozenBadge}>Visa FR : {preview.certification_fr || 'aucun'}</span>
                    <span className={styles.frozenBadge}>VO : {preview.original_language || '—'}</span>
                    <span className={styles.frozenBadge}>Sortie FR : {preview.release_date || '—'}</span>
                    <span className={styles.frozenBadge}>BA YouTube : {preview.trailer_youtube_key || 'aucune'}</span>
                  </div>
                  <p style={{ margin: '6px 0', fontSize: 12 }}>
                    <strong>Réalisation :</strong> {preview.directors.join(' · ') || '—'}
                    <br />
                    <strong>3 premiers rôles :</strong> {preview.cast.join(' · ') || '—'}
                  </p>
                  <div className={styles.row} style={{ marginTop: 10 }}>
                    <label className={styles.field}>
                      Rareté
                      <select
                        className={styles.select}
                        value={importRarity}
                        onChange={(e) => setImportRarity(e.target.value)}
                      >
                        {RARITIES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className={styles.field}>
                      Salles S1
                      <input
                        type="number"
                        min={0}
                        className={`${styles.input} ${styles.smallInput}`}
                        value={importCopies}
                        onChange={(e) => setImportCopies(e.target.value)}
                        placeholder="ex. 420"
                      />
                    </label>
                    <label className={styles.field}>
                      Score Critique (/100)
                      <input
                        type="number"
                        min={0}
                        max={100}
                        className={`${styles.input} ${styles.smallInput}`}
                        value={importCritic}
                        onChange={(e) => setImportCritic(e.target.value)}
                        placeholder="0–100"
                      />
                    </label>
                    <label className={styles.field}>
                      Statut
                      <select
                        className={styles.select}
                        value={importStatus}
                        onChange={(e) => setImportStatus(e.target.value)}
                      >
                        {STATUS_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnPrimary}`}
                      disabled={busy}
                      onClick={handleImportSingle}
                    >
                      Valider & figer dans le pool
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className={styles.panel}>
            <h2 className={styles.panelTitle}>Import rapide par liste d’identifiants TMDB</h2>
            <p className={styles.subtitle} style={{ marginBottom: 8 }}>
              Colle plusieurs IDs TMDB séparés par des virgules, espaces ou retours à la ligne (traits figés automatiquement ; tu ajustes ensuite rareté et salles S1 dans l’onglet Pool).
            </p>
            <textarea
              className={styles.textarea}
              value={batchIdsInput}
              onChange={(e) => setBatchIdsInput(e.target.value)}
              placeholder="693134, 912649, 1084736"
            />
            <div style={{ marginTop: 10 }}>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                disabled={busy}
                onClick={handleImportBatchIds}
              >
                Importer la liste depuis TMDB
              </button>
            </div>
          </section>
        </>
      )}

      {activeTab === 'pool' && (
        <section className={styles.panel}>
          <div className={styles.row} style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <div className={styles.row}>
              <label className={styles.field}>
                Recherche titre ou ID TMDB
                <input
                  type="search"
                  className={styles.input}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filtrer…"
                />
              </label>
              <label className={styles.field}>
                Statut
                <select
                  className={styles.select}
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                >
                  <option value="">Tous</option>
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className={`${styles.btn} ${onlyShortRuntime ? styles.btnPrimary : ''}`}
                onClick={() => setOnlyShortRuntime((v) => !v)}
              >
                &lt; 40 min ({under40Count})
              </button>
            </div>

            <div className={styles.row}>
              {under40Count > 0 && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnDanger}`}
                  disabled={busy}
                  onClick={() => void handleBulkDelete({ maxRuntime: 40 })}
                >
                  Supprimer les &lt; 40 min ({under40Count})
                </button>
              )}
              {selectedIds.size > 0 && (
                <>
                  <button
                    type="button"
                    className={styles.btn}
                    disabled={busy}
                    onClick={() => void handleBulkArchive()}
                  >
                    Archiver ({selectedIds.size})
                  </button>
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnDanger}`}
                    disabled={busy}
                    onClick={() => void handleBulkDelete({})}
                  >
                    Supprimer ({selectedIds.size})
                  </button>
                </>
              )}
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                disabled={busy}
                onClick={() => void handleRefreshCriticScores()}
              >
                Scores MDBList{selectedIds.size > 0 ? ` (${selectedIds.size})` : ''}
              </button>
              <button type="button" className={styles.btn} onClick={handleExportTsv}>
                Exporter TSV
              </button>
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col" style={{ width: 28 }}>
                    <input
                      type="checkbox"
                      aria-label="Tout sélectionner"
                      checked={filteredFilms.length > 0 && filteredFilms.every((f) => selectedIds.has(f.id))}
                      onChange={toggleSelectAllVisible}
                    />
                  </th>
                  <th scope="col">Film (traits figés TMDB)</th>
                  <th scope="col">Rareté</th>
                  <th scope="col">Statut & date sortie</th>
                  <th scope="col">Salles S1</th>
                  <th scope="col">Score Critique</th>
                  <th scope="col">Sem.</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredFilms.map((film) => (
                  <tr key={film.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Sélectionner ${film.title}`}
                        checked={selectedIds.has(film.id)}
                        onChange={() => toggleSelect(film.id)}
                      />
                    </td>
                    <td>
                      <strong>{film.title}</strong>{' '}
                      <span style={{ color: 'var(--dim)', fontSize: 11 }}>#{film.tmdb_id}</span>{' '}
                      {film.runtime_minutes != null && (
                        <span
                          style={{
                            fontSize: 11,
                            color: film.runtime_minutes < 40 ? 'var(--amber)' : 'var(--dim)',
                            fontWeight: film.runtime_minutes < 40 ? 700 : 400,
                          }}
                        >
                          · {film.runtime_minutes} min{film.runtime_minutes < 40 ? ' ⚠' : ''}
                        </span>
                      )}
                      <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }}>
                        {film.origin_country || '—'} · {film.genres.join('/') || '—'} ·{' '}
                        {film.directors.join(', ') || '—'} · {film.cast.slice(0, 3).join(', ') || '—'}
                      </div>
                    </td>
                    <td>
                      <select
                        className={styles.select}
                        aria-label={`Rareté de ${film.title}`}
                        value={film.current_rarity}
                        disabled={busy}
                        onChange={(e) => void handlePatchFilm(film.id, { current_rarity: e.target.value })}
                      >
                        {RARITIES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                      {(film.wave_rank != null || film.hype_signal?.hype_score != null) && (
                        <div style={{ fontSize: 10, color: 'var(--dim)', marginTop: 3 }}>
                          {film.wave_key ? `${film.wave_key} ` : ''}
                          {film.wave_rank != null ? `#${film.wave_rank}` : ''}
                          {film.hype_signal?.hype_score != null
                            ? ` · ${Math.round(film.hype_signal.hype_score).toLocaleString('fr-FR')} pts`
                            : ''}
                          {film.hype_signal?.yt_fr_views != null
                            ? ` (YT ${film.hype_signal.yt_fr_views.toLocaleString('fr-FR')} · pop ${film.hype_signal.tmdb_popularity ?? '—'})`
                            : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                        <select
                          className={styles.select}
                          aria-label={`Statut de ${film.title}`}
                          value={film.status}
                          disabled={busy}
                          onChange={(e) => void handlePatchFilm(film.id, { status: e.target.value })}
                        >
                          {STATUS_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                        {(film.status === 'POSTPONED' || film.status === 'UPCOMING') && (
                          <input
                            type="date"
                            className={styles.input}
                            aria-label={`Nouvelle date de sortie de ${film.title}`}
                            defaultValue={film.effective_release_date || film.release_date || ''}
                            onBlur={(e) => {
                              if (e.target.value && e.target.value !== film.effective_release_date) {
                                void handlePatchFilm(film.id, { effective_release_date: e.target.value });
                              }
                            }}
                          />
                        )}
                      </div>
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        className={`${styles.input} ${styles.smallInput}`}
                        aria-label={`Salles S1 de ${film.title}`}
                        defaultValue={film.release_copies ?? ''}
                        onBlur={(e) => {
                          const v = e.target.value.trim() ? Number(e.target.value) : null;
                          if (v !== film.release_copies) {
                            void handlePatchFilm(film.id, { release_copies: v });
                          }
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        className={`${styles.input} ${styles.smallInput}`}
                        aria-label={`Score critique de ${film.title}`}
                        defaultValue={film.critic_score ?? ''}
                        onBlur={(e) => {
                          const v = e.target.value.trim() ? Number(e.target.value) : null;
                          if (v !== film.critic_score) {
                            void handlePatchFilm(film.id, { critic_score: v });
                          }
                        }}
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        className={`${styles.input} ${styles.smallInput}`}
                        aria-label={`Semaine d'exploitation de ${film.title}`}
                        defaultValue={film.week_number}
                        onBlur={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isInteger(v) && v >= 0 && v !== film.week_number) {
                            void handlePatchFilm(film.id, { week_number: v });
                          }
                        }}
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`${styles.btn} ${styles.btnDanger}`}
                        style={{ padding: '4px 8px', fontSize: 12 }}
                        disabled={busy}
                        onClick={() => void handleDeleteFilm(film)}
                      >
                        Suppr.
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'weekly' && (
        <section className={styles.panel}>
          <div className={styles.row} style={{ justifyContent: 'space-between', marginBottom: 14 }}>
            <label className={styles.field}>
              Semaine cinéma (`YYYY-Www`)
              <input
                type="text"
                className={styles.input}
                value={weekKey}
                onChange={(e) => setWeekKey(e.target.value)}
                onBlur={() => void loadAll(weekKey)}
              />
            </label>
            <div className={styles.row}>
              <button type="button" className={styles.btn} disabled={busy} onClick={handleSaveWeekly}>
                Enregistrer brouillon
              </button>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                disabled={busy}
                onClick={() => void handlePublishWeek(false)}
              >
                Valider & Publier la semaine
              </button>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnDanger}`}
                disabled={busy}
                onClick={() => void handlePublishWeek(true)}
              >
                Relancer le Tape Report (post-correction)
              </button>
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Film</th>
                  <th scope="col">Entrées semaine</th>
                  <th scope="col">Rang Top 20</th>
                  <th scope="col">Salles</th>
                  <th scope="col">Score Critique</th>
                  <th scope="col">Publication</th>
                </tr>
              </thead>
              <tbody>
                {activeWeeklyFilms.map((f) => {
                  const row = weeklyDraft[f.id] || { entrees: '', rank: '', salles: '', critic_score: '' };
                  const setCell = (k: keyof WeeklyDraftRow, val: string) =>
                    setWeeklyDraft((prev) => ({
                      ...prev,
                      [f.id]: { ...(prev[f.id] || row), [k]: val },
                    }));
                  return (
                    <tr key={f.id}>
                      <td>
                        <strong>{f.title}</strong>{' '}
                        <span style={{ color: 'var(--dim)', fontSize: 11 }}>({f.current_rarity})</span>
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          className={styles.input}
                          style={{ width: 120 }}
                          value={row.entrees}
                          onChange={(e) => setCell('entrees', e.target.value)}
                          placeholder="ex. 142500"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={1}
                          className={`${styles.input} ${styles.smallInput}`}
                          value={row.rank}
                          onChange={(e) => setCell('rank', e.target.value)}
                          placeholder="1–20"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          className={`${styles.input} ${styles.smallInput}`}
                          value={row.salles}
                          onChange={(e) => setCell('salles', e.target.value)}
                          placeholder="salles"
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min={0}
                          max={100}
                          className={`${styles.input} ${styles.smallInput}`}
                          value={row.critic_score}
                          onChange={(e) => setCell('critic_score', e.target.value)}
                          placeholder="/100"
                        />
                      </td>
                      <td style={{ fontSize: 12 }}>
                        {f.weekly_stat?.is_published ? '✅ Publié' : f.weekly_stat ? '📝 Brouillon' : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'csv' && (
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Import tableur CSV / TSV</h2>
          <div className={styles.row} style={{ marginBottom: 10 }}>
            <label className={styles.field}>
              Type d’import
              <select
                className={styles.select}
                value={csvMode}
                onChange={(e) => setCsvMode(e.target.value as 'pool' | 'weekly')}
              >
                <option value="pool">Pool de films (tmdb_id, rarity, release_copies, critic_score, status)</option>
                <option value="weekly">Chiffres du mercredi (tmdb_id, entrees, rank, salles, critic_score)</option>
              </select>
            </label>
          </div>
          <p className={styles.subtitle} style={{ marginBottom: 8 }}>
            Délimiteurs reconnus automatiquement : virgule (<code>,</code>), point-virgule (<code>;</code>) ou tabulation (copier-coller depuis Google Sheets / Excel).
          </p>
          <textarea
            className={styles.textarea}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={
              csvMode === 'pool'
                ? 'tmdb_id,rarity,release_copies,critic_score,status\n693134,legendary,780,86,IN_THEATERS'
                : 'tmdb_id,entrees,rank,salles,critic_score\n693134,245000,1,780,86'
            }
          />
          <div style={{ marginTop: 10 }}>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              disabled={busy}
              onClick={handleImportCsv}
            >
              Importer le tableur
            </button>
          </div>
        </section>
      )}

      {activeTab === 'audit' && (
        <section className={styles.panel}>
          <h2 className={styles.panelTitle}>Journal d’audit complet</h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Acteur</th>
                  <th scope="col">Action</th>
                  <th scope="col">Entité / Champ</th>
                  <th scope="col">Avant → Après</th>
                  <th scope="col">Méta</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>
                      {new Date(log.created_at).toLocaleString('fr-FR')}
                    </td>
                    <td>{log.actor}</td>
                    <td>
                      <code>{log.action}</code>
                    </td>
                    <td>
                      {log.entity_type}
                      {log.field_name ? `.${log.field_name}` : ''}
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {log.old_value !== null && log.old_value !== undefined
                        ? `${JSON.stringify(log.old_value)} → `
                        : ''}
                      {JSON.stringify(log.new_value)}
                    </td>
                    <td style={{ fontSize: 12 }}>
                      {log.after_publication && (
                        <span className={styles.postPubTag}>POST-PUB </span>
                      )}
                      {log.session_duration_seconds != null && `${log.session_duration_seconds}s`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activeTab === 'tapereport' && (
        <AdminTapeReportTab
          weekKey={weekKey || summary?.current_week_key || ''}
          onWeekKeyChange={setWeekKey}
          onRefreshPool={() => loadAll(weekKey || summary?.current_week_key)}
          onFeedback={setFeedback}
        />
      )}

      {activeTab === 'config' && (
        <AdminConfigTab
          onRefreshPool={() => loadAll(weekKey || summary?.current_week_key)}
          onFeedback={setFeedback}
        />
      )}

      {activeTab === 'playtest' && <AdminPlaytestMetricsTab onFeedback={setFeedback} />}

      {activeTab === 'gifts' && <AdminGiftsTab onFeedback={setFeedback} />}
    </main>
  );
}
