import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  Bell,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Film,
  KeyRound,
  Keyboard,
  Layers,
  Package,
  Play,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Square,
  Trash2,
  Tv,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  adminApi,
  AUTHORIZED_TAGS,
  computeDemoStats,
  createDemoCurationData,
  getStoredAdminToken,
  REJECTION_REASONS,
  setStoredAdminToken,
  type AdminCatalogRefreshRun,
  type AdminCatalogRefreshStatus,
  type AdminCuratedChannel,
  type AdminCurationBatch,
  type AdminCurationShort,
  type AdminCurationStats,
  type AdminDevSimulationResult,
  type AdminSubmissionRow,
  type ChannelStatusCode,
  type DevSimulationScenario,
  type ShortReviewDecision,
} from '../api/adminApi';
import {
  ARCHETYPE_META,
  formatCount,
  formatDuration,
  normalizeRarity,
  normalizeTheme,
  RARITY_LABELS,
  RARITY_ORDER,
} from '../api/cardMapper';
import { ApiError } from '../api/client';
import { ModalDialog } from '../components/ModalDialog';
import { useAccessibleValidation } from '../hooks/useAccessibleValidation';
import '../styles/curation.css';

type CurationTabKey = 'shorts' | 'batches' | 'channels' | 'submissions' | 'analytics';

const TABS: Array<{ key: CurationTabKey; label: string }> = [
  { key: 'shorts', label: 'FILE VIDÉOS' },
  { key: 'batches', label: 'LOTS D’INJECTION' },
  { key: 'channels', label: 'CHAÎNES SEED' },
  { key: 'submissions', label: 'SOUMISSIONS CLUB' },
  { key: 'analytics', label: 'CALIBRATION PHASE 0' },
];

const STATUS_LABELS: Record<string, string> = {
  pending_review: 'À revoir',
  ready_to_publish: 'Prête · SAS',
  active: 'Dans l’app',
  suspended: 'Suspendue (7j)',
  rejected: 'Rejeté',
  lost_media: 'Lost Media',
  queued: 'En vote',
  approved: 'Approuvé',
};

const CHANNEL_STATUS_LABELS: Record<ChannelStatusCode, string> = {
  whitelisted: 'Whitelistée',
  candidate: 'Candidate',
  reserved_collab: 'Réservée Collab',
  blacklisted: 'Blacklistée',
};

const THEME_KEYS = Object.keys(ARCHETYPE_META);

function cleanHashtagsFromTitle(raw: string): string {
  return raw
    .replace(/#\w+/gi, '')
    .replace(/[\[(]\s*(shorts?|viral|fyp)\s*[\])]/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-|!:]+|[\s\-|!:]+$/g, '')
    .slice(0, 90);
}

function extractVideoIdClient(input: string): string | null {
  const s = input.trim();
  const patterns = [
    /youtube\.com\/shorts\/([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /youtube\.com\/watch\?.*?v=([A-Za-z0-9_-]{11})/,
    /^([A-Za-z0-9_-]{11})$/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) return m[1];
  }
  return null;
}

function scoreClass(score: number | null): string {
  if (score === null) return 'score-mid';
  if (score >= 8) return 'score-hi';
  if (score >= 5) return 'score-mid';
  return 'score-lo';
}

function daysSince(iso: string | null): number | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  return Math.max(0, Math.floor((Date.now() - ts) / 86_400_000));
}

export function CurationPage() {
  const pageRef = useRef<HTMLDivElement | null>(null);
  const tablistRef = useRef<HTMLDivElement | null>(null);
  const channelsCaptionId = useId();
  const authTokenId = useId();
  const authHintId = useId();
  const authErrorId = useId();
  const editTitleId = useId();
  const editTitleHintId = useId();
  const editTitleErrorId = useId();
  const addUrlId = useId();
  const addUrlHintId = useId();
  const addUrlErrorId = useId();
  const addTitleId = useId();
  const addTitleErrorId = useId();
  const addChannelTitleId = useId();
  const addChannelTitleErrorId = useId();
  const chIdInputId = useId();
  const chIdHintId = useId();
  const chIdErrorId = useId();
  const chNameInputId = useId();
  const chNameErrorId = useId();
  const batchNameId = useId();
  const batchNameErrorId = useId();

  useAccessibleValidation(pageRef, true);

  // Auth & Mode state
  const [adminToken, setAdminToken] = useState<string>(() => getStoredAdminToken());
  const [tokenInput, setTokenInput] = useState<string>(() => getStoredAdminToken());
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');
  const [demoMode, setDemoMode] = useState<boolean>(false);

  // Demo local store (mutable in demo mode)
  const [demoShorts, setDemoShorts] = useState<AdminCurationShort[]>(() => createDemoCurationData().shorts);
  const [demoChannels, setDemoChannels] = useState<AdminCuratedChannel[]>(() => createDemoCurationData().channels);
  const [demoSubmissions, setDemoSubmissions] = useState<AdminSubmissionRow[]>(
    () => createDemoCurationData().submissions,
  );
  const [demoBatches, setDemoBatches] = useState<AdminCurationBatch[]>([]);

  // Active tab
  const [activeTab, setActiveTab] = useState<CurationTabKey>('shorts');

  // Data state
  const [stats, setStats] = useState<AdminCurationStats | null>(null);
  const [refreshStatus, setRefreshStatus] = useState<AdminCatalogRefreshStatus | null>(null);
  const [simTargetUser, setSimTargetUser] = useState<string>('tape_report_tester');
  const [simScenario, setSimScenario] = useState<DevSimulationScenario>('full_tape_report');
  const [simLocalHour, setSimLocalHour] = useState<string>('');
  const [simResult, setSimResult] = useState<AdminDevSimulationResult | null>(null);
  const [shorts, setShorts] = useState<AdminCurationShort[]>([]);
  const [batches, setBatches] = useState<AdminCurationBatch[]>([]);
  const [hasMoreShorts, setHasMoreShorts] = useState<boolean>(false);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [channels, setChannels] = useState<AdminCuratedChannel[]>([]);
  const [submissions, setSubmissions] = useState<AdminSubmissionRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<boolean>(false);
  const [toast, setToast] = useState<string>('');

  // Shorts filters
  const [statusFilter, setStatusFilter] = useState<string>('pending_review');
  const [themeFilter, setThemeFilter] = useState<string>('all');
  const [rarityFilter, setRarityFilter] = useState<string>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [scorePreset, setScorePreset] = useState<'all' | 'borderline' | 'high' | 'low'>('all');
  const [sortBy, setSortBy] = useState<string>('newest');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Channel filters
  const [channelStatusFilter, setChannelStatusFilter] = useState<string>('all');
  const [channelThemeFilter, setChannelThemeFilter] = useState<string>('all');
  const [channelSearch, setChannelSearch] = useState<string>('');

  // Submission filter
  const [subStatusFilter, setSubStatusFilter] = useState<string>('all');

  // Selection & Inspector state
  const [selectedVideoId, setSelectedVideoId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [playingPreview, setPlayingPreview] = useState<boolean>(false);

  // Editorial form state for currently selected Short
  const [editTitle, setEditTitle] = useState<string>('');
  const [editTheme, setEditTheme] = useState<string>('humor');
  const [editTag, setEditTag] = useState<string>('');
  const [editRarity, setEditRarity] = useState<string>('common');
  const [editBatchId, setEditBatchId] = useState<string>('');
  const [batchActionTargetId, setBatchActionTargetId] = useState<string>('');
  const [rejectReason, setRejectReason] = useState<string>('');

  // Submission quick-edit map
  const [subEdits, setSubEdits] = useState<
    Record<string, { clean_title: string; channel_title: string; theme: string; tag: string }>
  >({});

  // Modals
  const [addShortOpen, setAddShortOpen] = useState<boolean>(false);
  const [addChannelOpen, setAddChannelOpen] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [batchModalOpen, setBatchModalOpen] = useState<boolean>(false);
  const [editingBatchId, setEditingBatchId] = useState<string | null>(null);
  const [publishConfirmBatch, setPublishConfirmBatch] = useState<AdminCurationBatch | null>(null);

  // Release Batch form
  const [batchNameInput, setBatchNameInput] = useState<string>('');
  const [batchDescInput, setBatchDescInput] = useState<string>('');
  const [batchThemeInput, setBatchThemeInput] = useState<string>('all');
  const [batchNotifyInput, setBatchNotifyInput] = useState<boolean>(true);
  const [batchNotifTitleInput, setBatchNotifTitleInput] = useState<string>('');
  const [batchNotifBodyInput, setBatchNotifBodyInput] = useState<string>('');
  const [batchPullUnassignedInput, setBatchPullUnassignedInput] = useState<boolean>(true);

  // Add Short form
  const [newShortUrl, setNewShortUrl] = useState<string>('');
  const [newShortTitle, setNewShortTitle] = useState<string>('');
  const [newShortChannel, setNewShortChannel] = useState<string>('');
  const [newShortTheme, setNewShortTheme] = useState<string>('humor');
  const [newShortTag, setNewShortTag] = useState<string>('#pov');
  const [newShortStatus, setNewShortStatus] = useState<'pending_review' | 'ready_to_publish' | 'active'>('pending_review');
  const [newShortBatchId, setNewShortBatchId] = useState<string>('');
  const [newShortViews, setNewShortViews] = useState<string>('2500000');
  const [newShortLikes, setNewShortLikes] = useState<string>('190000');
  const [newShortDuration, setNewShortDuration] = useState<string>('36');

  // Add Channel form
  const [newChId, setNewChId] = useState<string>('');
  const [newChTitle, setNewChTitle] = useState<string>('');
  const [newChTheme, setNewChTheme] = useState<string>('humor');
  const [newChStatus, setNewChStatus] = useState<ChannelStatusCode>('candidate');
  const [newChNotes, setNewChNotes] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Tablist horizontal scroll fade fallback (modern-web-guidance: tabs)
  useEffect(() => {
    const scroller = tablistRef.current;
    if (!scroller) return;
    if (typeof CSS !== 'undefined' && CSS.supports?.('animation-timeline', 'scroll()')) return;
    const first = scroller.firstElementChild;
    const last = scroller.lastElementChild;
    if (!first || !last) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { target, intersectionRatio } of entries) {
          scroller.classList.toggle(target === first ? 'more-start' : 'more-end', intersectionRatio < 1);
        }
      },
      { root: scroller, threshold: 1, rootMargin: '1px' },
    );
    observer.observe(first);
    observer.observe(last);
    return () => observer.disconnect();
  }, [authRequired]);

  const draftBatches = useMemo(
    () => batches.filter((b) => b.status === 'draft'),
    [batches],
  );
  const publishedBatches = useMemo(
    () => batches.filter((b) => b.status === 'published'),
    [batches],
  );

  const filterDemoShorts = useCallback(
    (source: AdminCurationShort[]) => {
      const q = searchQuery.trim().toLowerCase();
      let list = source.filter((s) => {
        if (statusFilter !== 'all' && s.status !== statusFilter) return false;
        if (themeFilter !== 'all' && normalizeTheme(s.theme) !== themeFilter) return false;
        if (rarityFilter !== 'all' && normalizeRarity(s.current_rarity) !== rarityFilter) return false;
        if (batchFilter !== 'all') {
          if (batchFilter === 'unassigned' && s.release_batch_id) return false;
          if (batchFilter !== 'unassigned' && s.release_batch_id !== batchFilter) return false;
        }
        if (scorePreset === 'borderline' && (s.ai_quality_score === null || s.ai_quality_score < 5 || s.ai_quality_score >= 8)) {
          return false;
        }
        if (scorePreset === 'high' && (s.ai_quality_score === null || s.ai_quality_score < 8)) return false;
        if (scorePreset === 'low' && (s.ai_quality_score === null || s.ai_quality_score >= 5)) return false;
        if (q) {
          const hay = `${s.clean_title} ${s.raw_title} ${s.channel_title} ${s.video_id}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      list = [...list].sort((a, b) => {
        if (sortBy === 'score_asc') return (a.ai_quality_score ?? 99) - (b.ai_quality_score ?? 99);
        if (sortBy === 'score_desc') return (b.ai_quality_score ?? -1) - (a.ai_quality_score ?? -1);
        if (sortBy === 'views_desc') return b.view_count - a.view_count;
        return 0;
      });
      return list;
    },
    [batchFilter, rarityFilter, scorePreset, searchQuery, sortBy, statusFilter, themeFilter],
  );

  const loadAll = useCallback(
    async (overrideToken?: string) => {
      const tok = overrideToken !== undefined ? overrideToken : adminToken;
      if (demoMode) {
        const hydratedBatches: AdminCurationBatch[] = demoBatches.map((b) => {
          const linked = demoShorts.filter((s) => s.release_batch_id === b.id);
          const themes: Record<string, number> = {};
          const rarities: Record<string, number> = {};
          linked.forEach((s) => {
            themes[s.theme] = (themes[s.theme] || 0) + 1;
            rarities[s.current_rarity] = (rarities[s.current_rarity] || 0) + 1;
          });
          return {
            ...b,
            total_shorts: linked.length,
            ready_shorts_count: linked.filter((s) => s.status === 'ready_to_publish').length,
            active_shorts_count: linked.filter((s) => s.status === 'active').length,
            themes_breakdown: themes,
            rarities_breakdown: rarities,
            shorts_preview: linked.map((s) => ({
              video_id: s.video_id,
              clean_title: s.clean_title,
              channel_title: s.channel_title,
              theme: s.theme,
              tag: s.tag ?? null,
              current_rarity: s.current_rarity,
              status: s.status,
              view_count: s.view_count,
              ai_quality_score: s.ai_quality_score,
              thumbnail_url: s.thumbnail_url,
            })),
          };
        });
        setBatches(hydratedBatches);
        setStats(computeDemoStats(demoShorts, demoChannels, demoSubmissions, hydratedBatches));
        setRefreshStatus((prev) =>
          prev ?? {
            last_refresh_at: new Date(Date.now() - 25 * 86_400_000).toISOString(),
            days_since_last_refresh: 25,
            days_until_youtube_deadline: 5,
            warning_level: 'warning',
            youtube_api_configured: false,
            youtube_db_purge_enabled: false,
            suspended_count: demoShorts.filter((s) => s.status === 'suspended').length,
            curation_review_suspended_count: demoShorts.filter(
              (s) => s.status === 'suspended' && s.needs_curation_review,
            ).length,
            lost_media_count: demoShorts.filter((s) => s.status === 'lost_media').length,
            recent_runs: [],
          },
        );
        setShorts(filterDemoShorts(demoShorts));
        setHasMoreShorts(false);
        setChannels(
          demoChannels.filter((c) => {
            if (channelStatusFilter !== 'all' && c.status !== channelStatusFilter) return false;
            if (channelThemeFilter !== 'all' && normalizeTheme(c.default_theme) !== channelThemeFilter) return false;
            if (channelSearch.trim()) {
              const q = channelSearch.trim().toLowerCase();
              if (!`${c.title} ${c.channel_id} ${c.notes || ''}`.toLowerCase().includes(q)) return false;
            }
            return true;
          }),
        );
        setSubmissions(
          demoSubmissions.filter((s) => subStatusFilter === 'all' || s.status === subStatusFilter),
        );
        setAuthRequired(false);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const minScore = scorePreset === 'high' ? 8.0 : scorePreset === 'borderline' ? 5.0 : undefined;
        const maxScore = scorePreset === 'borderline' ? 7.99 : scorePreset === 'low' ? 4.99 : undefined;

        const [statsRes, refreshRes, shortsRes, batchesRes, channelsRes, subsRes] = await Promise.all([
          adminApi.getStats(tok),
          adminApi.getCatalogRefreshStatus(tok),
          adminApi.listShorts(
            {
              status: statusFilter,
              theme: themeFilter,
              rarity: rarityFilter,
              release_batch_id: batchFilter,
              q: searchQuery,
              min_score: minScore,
              max_score: maxScore,
              sort: sortBy,
              limit: 200,
              offset: 0,
            },
            tok,
          ),
          adminApi.listBatches('all', tok),
          adminApi.listChannels(
            { status: channelStatusFilter, theme: channelThemeFilter, q: channelSearch, limit: 200 },
            tok,
          ),
          adminApi.listSubmissions(subStatusFilter, tok),
        ]);
        setStats(statsRes);
        setRefreshStatus(refreshRes);
        setShorts(shortsRes);
        setBatches(batchesRes);
        setHasMoreShorts(shortsRes.length >= 200);
        setChannels(channelsRes);
        setSubmissions(subsRes);
        setAuthRequired(false);
        setAuthError('');
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setAuthRequired(true);
          setAuthError(
            tok
              ? 'Token administrateur refusé ou session insuffisante (401/403).'
              : 'Authentification administrateur requise pour accéder à la curation.',
          );
        } else {
          setAuthRequired(true);
          setAuthError(
            'API back-end inaccessible. Vérifiez que FastAPI tourne ou lancez le Mode Démo Local.',
          );
        }
      } finally {
        setLoading(false);
      }
    },
    [
      adminToken,
      batchFilter,
      channelSearch,
      channelStatusFilter,
      channelThemeFilter,
      demoBatches,
      demoChannels,
      demoMode,
      demoShorts,
      demoSubmissions,
      filterDemoShorts,
      rarityFilter,
      scorePreset,
      searchQuery,
      sortBy,
      statusFilter,
      subStatusFilter,
      themeFilter,
    ],
  );

  const handleLoadMoreShorts = async () => {
    if (demoMode || loadingMore || !hasMoreShorts) return;
    setLoadingMore(true);
    try {
      const minScore = scorePreset === 'high' ? 8.0 : scorePreset === 'borderline' ? 5.0 : undefined;
      const maxScore = scorePreset === 'borderline' ? 7.99 : scorePreset === 'low' ? 4.99 : undefined;
      const more = await adminApi.listShorts(
        {
          status: statusFilter,
          theme: themeFilter,
          rarity: rarityFilter,
          release_batch_id: batchFilter,
          q: searchQuery,
          min_score: minScore,
          max_score: maxScore,
          sort: sortBy,
          limit: 200,
          offset: shorts.length,
        },
        adminToken,
      );
      setShorts((prev) => {
        const seen = new Set(prev.map((x) => x.video_id));
        return [...prev, ...more.filter((x) => !seen.has(x.video_id))];
      });
      setHasMoreShorts(more.length >= 200);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur de pagination');
    } finally {
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Keep selected short synchronized with current queue
  const selectedShort = useMemo(() => {
    if (!shorts.length) return null;
    return shorts.find((s) => s.video_id === selectedVideoId) || shorts[0];
  }, [shorts, selectedVideoId]);

  useEffect(() => {
    if (!selectedShort) {
      setSelectedVideoId(null);
      return;
    }
    if (selectedShort.video_id !== selectedVideoId) {
      setSelectedVideoId(selectedShort.video_id);
    }
    setEditTitle(selectedShort.clean_title);
    setEditTheme(normalizeTheme(selectedShort.theme));
    setEditTag(selectedShort.tag || '');
    setEditRarity(normalizeRarity(selectedShort.current_rarity));
    setEditBatchId(selectedShort.release_batch_id || '');
    setRejectReason(selectedShort.ai_verdict_json?.rejection_reason || '');
    setPlayingPreview(false);
  }, [selectedShort?.video_id]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentIndex = useMemo(() => {
    if (!selectedShort) return -1;
    return shorts.findIndex((s) => s.video_id === selectedShort.video_id);
  }, [shorts, selectedShort]);

  const selectByOffset = useCallback(
    (delta: number) => {
      if (!shorts.length) return;
      const nextIdx = Math.min(shorts.length - 1, Math.max(0, currentIndex + delta));
      setSelectedVideoId(shorts[nextIdx].video_id);
    },
    [currentIndex, shorts],
  );

  const toggleChecked = useCallback((videoId: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(videoId)) next.delete(videoId);
      else next.add(videoId);
      return next;
    });
  }, []);

  // Review single Short
  const handleReviewShort = useCallback(
    async (decision: ShortReviewDecision) => {
      if (!selectedShort || busyAction) return;
      const targetId = selectedShort.video_id;
      const nextInQueue =
        shorts[currentIndex + 1]?.video_id ?? shorts[currentIndex - 1]?.video_id ?? null;

      setBusyAction(true);
      try {
        const chosenBatchId = editBatchId || null;
        if (demoMode) {
          const nextStatus =
            decision === 'stage'
              ? 'ready_to_publish'
              : decision === 'approve'
                ? 'active'
                : decision === 'reject'
                  ? 'rejected'
                  : decision;
          const batchName = chosenBatchId
            ? demoBatches.find((b) => b.id === chosenBatchId)?.name || null
            : null;
          setDemoShorts((prev) =>
            prev.map((s) =>
              s.video_id === targetId
                ? {
                    ...s,
                    clean_title: editTitle.trim() || s.clean_title,
                    theme: editTheme,
                    tag: editTag || null,
                    current_rarity: editRarity,
                    status: nextStatus,
                    release_batch_id:
                      decision === 'reject' || decision === 'pending_review'
                        ? null
                        : chosenBatchId,
                    release_batch_name:
                      decision === 'reject' || decision === 'pending_review'
                        ? null
                        : batchName,
                    ai_verdict_json:
                      decision === 'reject' && rejectReason
                        ? { ...(s.ai_verdict_json || {}), admin_rejection_reason: rejectReason }
                        : s.ai_verdict_json,
                  }
                : s,
            ),
          );
          showToast(
            decision === 'stage'
              ? `Validé → SAS : ${editTitle.trim() || selectedShort.clean_title}`
              : decision === 'approve'
                ? `Injecté en direct dans l’app : ${editTitle.trim() || selectedShort.clean_title}`
                : decision === 'reject'
                  ? `Rejeté : ${selectedShort.video_id}`
                  : `Statut mis à jour : ${STATUS_LABELS[nextStatus] || nextStatus}`,
          );
          if (statusFilter !== 'all' && nextInQueue) {
            setSelectedVideoId(nextInQueue);
          }
        } else {
          await adminApi.reviewShort(
            targetId,
            {
              decision,
              clean_title: editTitle.trim() || undefined,
              theme: editTheme,
              tag: editTag,
              current_rarity: editRarity,
              rejection_reason: decision === 'reject' ? rejectReason.trim() || undefined : undefined,
              release_batch_id: decision === 'stage' ? chosenBatchId : undefined,
              clear_release_batch: decision === 'stage' && !chosenBatchId,
            },
            adminToken,
          );
          showToast(
            decision === 'stage'
              ? `Validé → SAS (prête à injecter) : ${editTitle.trim() || selectedShort.clean_title}`
              : decision === 'approve'
                ? `Injecté en direct dans l’app : ${editTitle.trim() || selectedShort.clean_title}`
                : decision === 'reject'
                  ? `Short rejeté (${targetId})`
                  : `Statut basculé (${STATUS_LABELS[decision] || decision})`,
          );
          if (statusFilter !== 'all' && nextInQueue) {
            setSelectedVideoId(nextInQueue);
          }
          await loadAll();
        }
        setCheckedIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Erreur lors de la mise à jour');
      } finally {
        setBusyAction(false);
      }
    },
    [
      adminToken,
      busyAction,
      currentIndex,
      demoBatches,
      demoMode,
      editBatchId,
      editRarity,
      editTag,
      editTheme,
      editTitle,
      loadAll,
      rejectReason,
      selectedShort,
      shorts,
      showToast,
      statusFilter,
    ],
  );

  // Batch review selected Shorts
  const handleBatchReview = async (decision: ShortReviewDecision) => {
    const ids = Array.from(checkedIds);
    if (!ids.length || busyAction) return;
    setBusyAction(true);
    try {
      const targetBatch = batchActionTargetId || null;
      if (demoMode) {
        const nextStatus =
          decision === 'stage'
            ? 'ready_to_publish'
            : decision === 'approve'
              ? 'active'
              : decision === 'reject'
                ? 'rejected'
                : decision;
        const idSet = new Set(ids);
        const batchName = targetBatch
          ? demoBatches.find((b) => b.id === targetBatch)?.name || null
          : null;
        setDemoShorts((prev) =>
          prev.map((s) =>
            idSet.has(s.video_id)
              ? {
                  ...s,
                  status: nextStatus,
                  release_batch_id: decision === 'stage' ? targetBatch : s.release_batch_id,
                  release_batch_name: decision === 'stage' ? batchName : s.release_batch_name,
                }
              : s,
          ),
        );
      } else {
        await adminApi.batchReviewShorts(
          {
            video_ids: ids,
            decision,
            rejection_reason: decision === 'reject' ? rejectReason.trim() || 'batch_rejected' : undefined,
            release_batch_id: decision === 'stage' ? targetBatch : undefined,
            clear_release_batch: decision === 'stage' && !targetBatch,
          },
          adminToken,
        );
        await loadAll();
      }
      setCheckedIds(new Set());
      showToast(
        decision === 'stage'
          ? `${ids.length} Short(s) envoyé(s) dans le SAS (prêts à injecter).`
          : `${ids.length} Short(s) ${decision === 'approve' ? 'injecté(s) dans l’app' : 'mis à jour'}.`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Échec de l’action groupée');
    } finally {
      setBusyAction(false);
    }
  };

  // --- Release Batch (SAS / Drop) Handlers ---
  const openCreateBatchModal = () => {
    setEditingBatchId(null);
    const nextNum = batches.length + 1;
    setBatchNameInput(`Drop #${String(nextNum).padStart(2, '0')} — Nouvelle vague`);
    setBatchDescInput('');
    setBatchThemeInput('all');
    setBatchNotifyInput(true);
    setBatchNotifTitleInput('Nouvelles cassettes en rayon !');
    setBatchNotifBodyInput('');
    setBatchPullUnassignedInput((stats?.unassigned_ready_count ?? 0) > 0);
    setBatchModalOpen(true);
  };

  const openEditBatchModal = (b: AdminCurationBatch) => {
    setEditingBatchId(b.id);
    setBatchNameInput(b.name);
    setBatchDescInput(b.description || '');
    setBatchThemeInput(b.theme_focus || 'all');
    setBatchNotifyInput(b.notify_users);
    setBatchNotifTitleInput(b.notification_title || '');
    setBatchNotifBodyInput(b.notification_body || '');
    setBatchPullUnassignedInput(false);
    setBatchModalOpen(true);
  };

  const handleSaveBatch = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.checkValidity() || busyAction) return;
    setBusyAction(true);
    try {
      const themeFocus = batchThemeInput === 'all' ? null : batchThemeInput;
      if (demoMode) {
        if (editingBatchId) {
          setDemoBatches((prev) =>
            prev.map((b) =>
              b.id === editingBatchId
                ? {
                    ...b,
                    name: batchNameInput.trim(),
                    description: batchDescInput.trim() || null,
                    theme_focus: themeFocus,
                    notify_users: batchNotifyInput,
                    notification_title: batchNotifTitleInput.trim() || null,
                    notification_body: batchNotifBodyInput.trim() || null,
                  }
                : b,
            ),
          );
          showToast('Lot mis à jour.');
        } else {
          const newId = `demo-batch-${Date.now()}`;
          const created: AdminCurationBatch = {
            id: newId,
            name: batchNameInput.trim(),
            description: batchDescInput.trim() || null,
            theme_focus: themeFocus,
            status: 'draft',
            notify_users: batchNotifyInput,
            notification_title: batchNotifTitleInput.trim() || `Nouveau drop : ${batchNameInput.trim()}`,
            notification_body: batchNotifBodyInput.trim() || null,
            published_count: 0,
            notified_users_count: 0,
            published_at: null,
            created_at: new Date().toISOString(),
            total_shorts: 0,
            ready_shorts_count: 0,
            active_shorts_count: 0,
            themes_breakdown: {},
            rarities_breakdown: {},
            shorts_preview: [],
          };
          setDemoBatches((prev) => [created, ...prev]);
          if (batchPullUnassignedInput) {
            setDemoShorts((prev) =>
              prev.map((s) =>
                s.status === 'ready_to_publish' && !s.release_batch_id
                  ? { ...s, release_batch_id: newId, release_batch_name: created.name }
                  : s,
              ),
            );
          }
          showToast(`Lot brouillon « ${created.name} » créé.`);
        }
      } else {
        if (editingBatchId) {
          await adminApi.updateBatch(
            editingBatchId,
            {
              name: batchNameInput.trim(),
              description: batchDescInput.trim(),
              theme_focus: themeFocus || 'all',
              notify_users: batchNotifyInput,
              notification_title: batchNotifTitleInput.trim(),
              notification_body: batchNotifBodyInput.trim(),
            },
            adminToken,
          );
          showToast('Lot mis à jour.');
        } else {
          await adminApi.createBatch(
            {
              name: batchNameInput.trim(),
              description: batchDescInput.trim() || undefined,
              theme_focus: themeFocus,
              notify_users: batchNotifyInput,
              notification_title: batchNotifTitleInput.trim() || undefined,
              notification_body: batchNotifBodyInput.trim() || undefined,
              add_all_unassigned_ready: batchPullUnassignedInput,
            },
            adminToken,
          );
          showToast(`Lot brouillon « ${batchNameInput.trim()} » créé.`);
        }
        await loadAll();
      }
      setBatchModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde du lot');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAssignAllReadyToBatch = async (batchId: string, batchName: string) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      if (demoMode) {
        setDemoShorts((prev) =>
          prev.map((s) =>
            s.status === 'ready_to_publish' && !s.release_batch_id
              ? { ...s, release_batch_id: batchId, release_batch_name: batchName }
              : s,
          ),
        );
      } else {
        await adminApi.assignBatchShorts(batchId, { add_all_unassigned_ready: true }, adminToken);
        await loadAll();
      }
      showToast(`Vidéos du SAS libre rattachées à « ${batchName} ».`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur rattachement');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRemoveShortFromBatch = async (batchId: string, videoId: string) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      if (demoMode) {
        setDemoShorts((prev) =>
          prev.map((s) =>
            s.video_id === videoId ? { ...s, release_batch_id: null, release_batch_name: null } : s,
          ),
        );
      } else {
        await adminApi.assignBatchShorts(batchId, { remove_video_ids: [videoId] }, adminToken);
        await loadAll();
      }
      showToast(`Short ${videoId} retiré du lot (conservé dans le SAS).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur retrait du lot');
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirmPublishBatch = async () => {
    if (!publishConfirmBatch || busyAction) return;
    setBusyAction(true);
    try {
      if (demoMode) {
        const bid = publishConfirmBatch.id;
        const count = demoShorts.filter(
          (s) => s.release_batch_id === bid && s.status === 'ready_to_publish',
        ).length;
        setDemoShorts((prev) =>
          prev.map((s) =>
            s.release_batch_id === bid && s.status === 'ready_to_publish'
              ? { ...s, status: 'active' }
              : s,
          ),
        );
        setDemoBatches((prev) =>
          prev.map((b) =>
            b.id === bid
              ? {
                  ...b,
                  status: 'published',
                  published_count: count,
                  notified_users_count: b.notify_users ? 5 : 0,
                  published_at: new Date().toISOString(),
                }
              : b,
          ),
        );
        showToast(`Lot publié ! ${count} vidéo(s) injectée(s) dans l’app.`);
      } else {
        const res = await adminApi.publishBatch(publishConfirmBatch.id, {}, adminToken);
        showToast(
          `Lot publié : ${res.published_count} vidéo(s) injectée(s) dans l’app` +
            (res.notified_users_count > 0 ? ` · ${res.notified_users_count} joueur(s) notifié(s) !` : '.'),
        );
        await loadAll();
      }
      setPublishConfirmBatch(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de la publication du lot');
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteBatch = async (b: AdminCurationBatch) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      if (demoMode) {
        setDemoShorts((prev) =>
          prev.map((s) =>
            s.release_batch_id === b.id ? { ...s, release_batch_id: null, release_batch_name: null } : s,
          ),
        );
        setDemoBatches((prev) => prev.filter((row) => row.id !== b.id));
      } else {
        await adminApi.deleteBatch(b.id, adminToken);
        await loadAll();
      }
      showToast(`Lot brouillon « ${b.name} » supprimé (vidéos conservées dans le SAS).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur suppression du lot');
    } finally {
      setBusyAction(false);
    }
  };

  // Channel status update
  const handleChannelStatus = async (
    channelId: string,
    newStatus: ChannelStatusCode,
    approvePending = false,
  ) => {
    setBusyAction(true);
    try {
      if (demoMode) {
        setDemoChannels((prev) =>
          prev.map((c) =>
            c.channel_id === channelId
              ? {
                  ...c,
                  status: newStatus,
                  active_shorts: approvePending ? c.active_shorts + c.pending_shorts : c.active_shorts,
                  pending_shorts: approvePending ? 0 : c.pending_shorts,
                }
              : c,
          ),
        );
        if (approvePending) {
          setDemoShorts((prev) =>
            prev.map((s) =>
              s.channel_id === channelId && s.status === 'pending_review'
                ? { ...s, status: 'active' }
                : s,
            ),
          );
        }
        showToast(
          approvePending
            ? `Chaîne whitelistée et Shorts en attente approuvés.`
            : `Statut chaîne mis à jour : ${CHANNEL_STATUS_LABELS[newStatus]}`,
        );
      } else {
        const res = await adminApi.updateChannelStatus(
          channelId,
          { status: newStatus, approve_pending_shorts: approvePending },
          adminToken,
        );
        showToast(
          res.approved_pending_shorts > 0
            ? `Chaîne ${CHANNEL_STATUS_LABELS[newStatus]} (+${res.approved_pending_shorts} Short(s) approuvé(s))`
            : `Chaîne mise à jour : ${CHANNEL_STATUS_LABELS[newStatus]}`,
        );
        await loadAll();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur chaîne');
    } finally {
      setBusyAction(false);
    }
  };

  // Community submission review
  const handleSubmissionReview = async (sub: AdminSubmissionRow, decision: 'approve' | 'reject') => {
    const edits = subEdits[sub.id] || {
      clean_title: sub.catalog_title || `Community Pick ${sub.video_id}`,
      channel_title: '@CommunityCreator',
      theme: 'humor',
      tag: '#trend',
    };
    setBusyAction(true);
    try {
      if (demoMode) {
        setDemoSubmissions((prev) =>
          prev.map((row) =>
            row.id === sub.id
              ? {
                  ...row,
                  status: decision === 'approve' ? 'approved' : 'rejected',
                  reward_granted: decision === 'approve' ? true : row.reward_granted,
                  in_catalog: decision === 'approve' ? true : row.in_catalog,
                  catalog_status: decision === 'approve' ? 'active' : row.catalog_status,
                }
              : row,
          ),
        );
        if (decision === 'approve' && !demoShorts.some((s) => s.video_id === sub.video_id)) {
          setDemoShorts((prev) => [
            {
              video_id: sub.video_id,
              channel_id: null,
              channel_title: edits.channel_title,
              raw_title: edits.clean_title,
              clean_title: edits.clean_title,
              theme: edits.theme,
              tag: edits.tag,
              status: 'active',
              current_rarity: 'rare',
              view_count: 2_500_000,
              like_count: 190_000,
              comment_count: 2_100,
              engagement_rate: 0.076,
              duration_sec: 35,
              published_at: new Date().toISOString(),
              embed_url: `https://www.youtube.com/embed/${sub.video_id}`,
              thumbnail_url: sub.thumbnail_url,
              ai_quality_score: 8.5,
              ai_verdict_json: { is_valid_original: true, source: 'community_submission' },
              discovered_by_user_id: null,
              proposed_by_username: sub.submitted_by_username,
              created_at: new Date().toISOString(),
              stats_updated_at: new Date().toISOString(),
            },
            ...prev,
          ]);
        }
        showToast(
          decision === 'approve'
            ? `Soumission validée ! Récompense Découvreur attribuée à @${sub.submitted_by_username || 'joueur'}.`
            : 'Soumission rejetée.',
        );
      } else {
        await adminApi.reviewSubmission(
          sub.id,
          {
            decision,
            clean_title: edits.clean_title,
            channel_title: edits.channel_title,
            theme: edits.theme,
            tag: edits.tag,
          },
          adminToken,
        );
        showToast(
          decision === 'approve'
            ? `Soumission approuvée (+1 booster / +100 Spools au découvreur).`
            : 'Soumission rejetée.',
        );
        await loadAll();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur soumission');
    } finally {
      setBusyAction(false);
    }
  };

  // Manual Add Short
  const handleAddShortSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return;
    const vid = extractVideoIdClient(newShortUrl);
    if (!vid) {
      showToast('URL YouTube Shorts ou ID 11 caractères invalide.');
      return;
    }
    const views = Math.max(0, Number(newShortViews) || 0);
    const likes = Math.max(0, Number(newShortLikes) || 0);
    const dur = Math.min(180, Math.max(1, Number(newShortDuration) || 35));
    setBusyAction(true);
    try {
      if (demoMode) {
        if (demoShorts.some((s) => s.video_id === vid)) {
          showToast(`Le Short ${vid} existe déjà dans le catalogue.`);
          return;
        }
        const created: AdminCurationShort = {
          video_id: vid,
          channel_id: null,
          channel_title: newShortChannel.trim(),
          raw_title: newShortTitle.trim(),
          clean_title: newShortTitle.trim(),
          theme: newShortTheme,
          tag: newShortTag || null,
          status: newShortStatus,
          release_batch_id: newShortStatus === 'ready_to_publish' && newShortBatchId ? newShortBatchId : null,
          release_batch_name:
            newShortStatus === 'ready_to_publish' && newShortBatchId
              ? demoBatches.find((b) => b.id === newShortBatchId)?.name || null
              : null,
          current_rarity: views >= 25_000_000 ? 'legendary' : views >= 8_000_000 ? 'epic' : views >= 2_000_000 ? 'rare' : views >= 500_000 ? 'uncommon' : 'common',
          view_count: views,
          like_count: likes,
          comment_count: Math.round(likes * 0.02),
          engagement_rate: views > 0 ? Number((likes / views).toFixed(4)) : 0,
          duration_sec: dur,
          published_at: new Date().toISOString(),
          embed_url: `https://www.youtube.com/embed/${vid}`,
          thumbnail_url: `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
          ai_quality_score: 8.5,
          ai_verdict_json: { is_valid_original: true, source: 'manual_curation_deck' },
          discovered_by_user_id: null,
          proposed_by_username: null,
          created_at: new Date().toISOString(),
          stats_updated_at: new Date().toISOString(),
        };
        setDemoShorts((prev) => [created, ...prev]);
        setSelectedVideoId(vid);
      } else {
        const created = await adminApi.createShort(
          {
            url_or_id: newShortUrl.trim(),
            clean_title: newShortTitle.trim(),
            channel_title: newShortChannel.trim(),
            theme: newShortTheme,
            tag: newShortTag || null,
            status: newShortStatus,
            release_batch_id:
              newShortStatus === 'ready_to_publish' && newShortBatchId ? newShortBatchId : null,
            view_count: views,
            like_count: likes,
            duration_sec: dur,
          },
          adminToken,
        );
        setSelectedVideoId(created.video_id);
        await loadAll();
      }
      setAddShortOpen(false);
      setNewShortUrl('');
      setNewShortTitle('');
      setNewShortChannel('');
      showToast(`Short ${vid} ajouté (${STATUS_LABELS[newShortStatus]}).`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de l’ajout du Short');
    } finally {
      setBusyAction(false);
    }
  };

  // Manual Add Channel
  const handleAddChannelSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return;
    setBusyAction(true);
    try {
      if (demoMode) {
        const cid = newChId.trim();
        if (demoChannels.some((c) => c.channel_id === cid)) {
          showToast(`La chaîne ${cid} existe déjà.`);
          return;
        }
        setDemoChannels((prev) => [
          {
            channel_id: cid,
            uploads_playlist_id: cid.startsWith('UC') ? `UU${cid.slice(2)}` : cid,
            title: newChTitle.trim(),
            default_theme: newChTheme,
            status: newChStatus,
            last_harvested_at: null,
            notes: newChNotes.trim() || null,
            total_shorts: 0,
            pending_shorts: 0,
            active_shorts: 0,
          },
          ...prev,
        ]);
      } else {
        await adminApi.createChannel(
          {
            channel_id: newChId.trim(),
            title: newChTitle.trim(),
            default_theme: newChTheme,
            status: newChStatus,
            notes: newChNotes.trim() || undefined,
          },
          adminToken,
        );
        await loadAll();
      }
      setAddChannelOpen(false);
      setNewChId('');
      setNewChTitle('');
      setNewChNotes('');
      showToast(`Chaîne ajoutée à la Seed List.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de l’ajout de la chaîne');
    } finally {
      setBusyAction(false);
    }
  };

  // Keyboard shortcuts for high-speed video curation
  useEffect(() => {
    if (
      authRequired ||
      activeTab !== 'shorts' ||
      addShortOpen ||
      addChannelOpen ||
      shortcutsOpen ||
      batchModalOpen ||
      Boolean(publishConfirmBatch)
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.matches('input, textarea, select, [contenteditable="true"]') || target.closest('dialog[open]'))) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        selectByOffset(1);
      } else if (key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        selectByOffset(-1);
      } else if (key === 'a') {
        e.preventDefault();
        handleReviewShort('stage');
      } else if (key === 'r') {
        e.preventDefault();
        handleReviewShort('reject');
      } else if (key === 'p') {
        e.preventDefault();
        setPlayingPreview((p) => !p);
      } else if (key === 'x' && selectedShort) {
        e.preventDefault();
        toggleChecked(selectedShort.video_id);
      } else if (key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    addChannelOpen,
    addShortOpen,
    authRequired,
    batchModalOpen,
    handleReviewShort,
    publishConfirmBatch,
    selectByOffset,
    selectedShort,
    shortcutsOpen,
    toggleChecked,
  ]);

  // Accessible tablist keyboard navigation (modern-web-guidance: tabs — selection by activation for tabs with remote/heavy views)
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    const tabButtons = tablistRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    if (!tabButtons?.length) return;
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabButtons.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabButtons.length) % tabButtons.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabButtons.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const targetBtn = tabButtons[nextIdx];
      const nextKey = TABS[nextIdx].key;
      setActiveTab(nextKey);
      targetBtn.focus();
      targetBtn.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const handleAuthSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) return;
    const trimmed = tokenInput.trim();
    setStoredAdminToken(trimmed);
    setAdminToken(trimmed);
    setDemoMode(false);
    loadAll(trimmed);
  };

  const enterDemoMode = () => {
    setDemoMode(true);
    setAuthRequired(false);
    setAuthError('');
    showToast('Mode Démo Local activé — modifications locales sans impact base de données.');
  };

  const handleRunCatalogRefresh = async (offlineMock = false) => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      if (demoMode) {
        const nowIso = new Date().toISOString();
        const mockRun: AdminCatalogRefreshRun = {
          id: `demo-refresh-${Date.now()}`,
          triggered_by: 'admin',
          is_simulation: false,
          started_at: nowIso,
          completed_at: nowIso,
          checked_shorts: demoShorts.filter((s) => s.status === 'active' || s.status === 'suspended').length,
          stats_updated: demoShorts.filter((s) => s.status === 'active').length,
          rarity_promotions: 0,
          newly_suspended: 0,
          recovered_shorts: 0,
          curation_flagged: 0,
          lost_media_marked: 0,
          cancelled_trades: 0,
          notifications_created: 0,
          pushes_queued: 0,
          youtube_quota_units: 1,
          notes: 'Mode Démo Local',
        };
        setRefreshStatus((prev) => ({
          last_refresh_at: nowIso,
          days_since_last_refresh: 0,
          days_until_youtube_deadline: 30,
          warning_level: 'ok',
          youtube_api_configured: false,
          youtube_db_purge_enabled: false,
          suspended_count: prev?.suspended_count ?? 0,
          curation_review_suspended_count: prev?.curation_review_suspended_count ?? 0,
          lost_media_count: prev?.lost_media_count ?? 0,
          recent_runs: [mockRun, ...(prev?.recent_runs ?? [])].slice(0, 10),
        }));
        showToast(`Refresh démo exécuté (${mockRun.checked_shorts} Short(s) vérifié(s)).`);
        return;
      }

      const run = await adminApi.runCatalogRefresh({ offline_mock: offlineMock }, adminToken);
      showToast(
        `Refresh terminé : ${run.checked_shorts} vérifiés · ${run.rarity_promotions} montée(s) · ` +
          `${run.newly_suspended} suspendue(s) · ${run.lost_media_marked} Lost Media · ${run.pushes_queued} push.`,
      );
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors du refresh du catalogue');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRunDevSimulation = async () => {
    if (busyAction) return;
    setBusyAction(true);
    try {
      const parsedHour = simLocalHour.trim() === '' ? null : Number(simLocalHour);
      const localHour =
        parsedHour !== null && !Number.isNaN(parsedHour) && parsedHour >= 0 && parsedHour <= 23
          ? Math.floor(parsedHour)
          : null;

      if (demoMode) {
        const mockSim: AdminDevSimulationResult = {
          scenario: simScenario,
          target_user_id: 'demo-user',
          target_username: simTargetUser.trim().replace(/^@/, '') || 'tape_report_tester',
          timezone: 'Europe/Paris',
          seven_day_trace: {
            after_1st_fail_day_0: 'suspended',
            after_early_refresh_day_3: 'suspended',
            after_refresh_day_8: 'lost_media',
          },
          latest_push: {
            id: 'demo-push',
            title: 'MemeMasters',
            body: 'Tape report: 3 up, 1 erased.',
            status: localHour !== null && (localHour >= 22 || localHour < 9) ? 'queued' : 'sent',
            scheduled_for: new Date().toISOString(),
            sent_at: localHour !== null && (localHour >= 22 || localHour < 9) ? null : new Date().toISOString(),
          },
          pending_tape_report: {
            has_pending: simScenario !== 'cleanup',
            total_items: simScenario === 'cleanup' ? 0 : 4,
            upgrades_count: simScenario === 'cleanup' ? 0 : 3,
            erased_count: simScenario === 'cleanup' ? 0 : 1,
            items: [],
          },
        };
        setSimResult(mockSim);
        showToast('Simulation démo exécutée localement.');
        return;
      }

      const res = await adminApi.simulateCatalogRefresh(
        {
          scenario: simScenario,
          target_username: simTargetUser.trim() || undefined,
          simulated_local_hour: localHour,
        },
        adminToken,
      );
      setSimResult(res);
      showToast(
        res.scenario === 'cleanup'
          ? `Simulation nettoyée pour @${res.target_username || res.target_user_id}.`
          : `Simulation prête pour @${res.target_username || res.target_user_id} (${res.pending_tape_report?.total_items ?? 0} cassette(s) dans le Tape Report).`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur simulation dev');
    } finally {
      setBusyAction(false);
    }
  };

  const extractedNewId = extractVideoIdClient(newShortUrl);
  const selectedThemeMeta = selectedShort ? ARCHETYPE_META[normalizeTheme(editTheme)] || ARCHETYPE_META.humor : null;
  const selectedRarityMeta = selectedShort ? RARITY_LABELS[normalizeRarity(editRarity)] || RARITY_LABELS.common : null;
  const selectedAgeDays = selectedShort ? daysSince(selectedShort.published_at) : null;

  return (
    <div ref={pageRef} className="cur-root">
      {/* Broadcast Topbar */}
      <header className="cur-header">
        <div className="cur-header-inner">
          <div className="cur-brand-block">
            <h1 className="cur-brand-title">
              <Film size={16} aria-hidden="true" />
              MEMEMASTERS · CURATION DECK
            </h1>
            <span className={`cur-mode-pill${demoMode ? ' demo' : ''}`}>
              <span className="mm-rec-dot" aria-hidden="true" style={demoMode ? { background: '#ffd43b', boxShadow: '0 0 8px #ffd43b' } : undefined} />
              {demoMode ? 'MODE DÉMO LOCAL' : 'LIVE BACK-OFFICE'}
            </span>
          </div>

          <div className="cur-header-actions">
            {!authRequired && (
              <>
                <button type="button" className="cur-btn primary" onClick={() => setAddShortOpen(true)}>
                  <Plus size={14} aria-hidden="true" />
                  AJOUTER UN SHORT
                </button>
                <button type="button" className="cur-btn" onClick={() => loadAll()} disabled={loading}>
                  <RefreshCw size={13} aria-hidden="true" />
                  ACTUALISER
                </button>
                <button type="button" className="cur-btn" onClick={() => setShortcutsOpen(true)}>
                  <Keyboard size={13} aria-hidden="true" />
                  RACCOURCIS
                </button>
                {demoMode ? (
                  <button
                    type="button"
                    className="cur-btn"
                    onClick={() => {
                      setDemoMode(false);
                      setAuthRequired(true);
                    }}
                  >
                    <KeyRound size={13} aria-hidden="true" />
                    CONNECTER API
                  </button>
                ) : (
                  <button
                    type="button"
                    className="cur-btn"
                    onClick={() => {
                      setStoredAdminToken('');
                      setAdminToken('');
                      setAuthRequired(true);
                    }}
                  >
                    <KeyRound size={13} aria-hidden="true" />
                    VERROUILLER
                  </button>
                )}
              </>
            )}
            <Link to="/" className="cur-btn">
              APP JOUEUR
              <ExternalLink size={12} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="cur-container">
        {authRequired ? (
          <section className="cur-auth-card" aria-labelledby="cur-auth-heading">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <KeyRound size={20} color="var(--lcd-green)" aria-hidden="true" />
              <h2 id="cur-auth-heading" className="section-title" style={{ fontSize: 12 }}>
                ACCÈS SUPERVISION CURATION
              </h2>
            </div>

            <p className="dim-text" style={{ margin: 0 }}>
              Connectez-vous avec votre compte administrateur ou saisissez le jeton{' '}
              <code>X-Admin-Token</code> configuré dans <code>.env</code> (
              <code>ADMIN_API_BOOTSTRAP_TOKEN</code>).
            </p>

            {authError && (
              <div
                role="alert"
                style={{
                  padding: '9px 12px',
                  borderRadius: 8,
                  background: 'rgba(255, 69, 58, 0.14)',
                  border: '1px solid rgba(255, 69, 58, 0.45)',
                  color: '#ffb4ae',
                  fontSize: 13,
                }}
              >
                {authError}
              </div>
            )}

            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="cur-field">
                <label htmlFor={authTokenId}>Jeton Admin (X-Admin-Token)</label>
                <span id={authHintId} className="cur-hint">
                  En local Docker : valeur par défaut dans <code>.env.example</code>. Stocké uniquement dans cet onglet.
                </span>
                <input
                  id={authTokenId}
                  type="password"
                  className="cur-input"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="current-password"
                  aria-describedby={authHintId}
                  data-error={authErrorId}
                  placeholder="dev_admin_bootstrap_token_change_me"
                />
                <div id={authErrorId} className="cur-error-msg">
                  <span role="img" aria-label="Erreur">⚠</span> Veuillez saisir un jeton d’au moins 6 caractères.
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="submit" className="cur-btn primary" style={{ flex: 1 }}>
                  DÉVERROUILLER LA CONSOLE
                </button>
                <button type="button" className="cur-btn" onClick={enterDemoMode}>
                  TESTER EN MODE DÉMO LOCAL
                </button>
              </div>
            </form>
          </section>
        ) : (
          <>
            {/* Catalog Refresh & 30-Day YouTube Retention Guard (§19.1) */}
            <section
              className={`cur-refresh-panel${
                refreshStatus?.warning_level === 'overdue'
                  ? ' overdue'
                  : refreshStatus?.warning_level === 'warning' || refreshStatus?.warning_level === 'never_run'
                    ? ' warn'
                    : ''
              }`}
              aria-label="Refresh du catalogue et Tape Report"
            >
              <div className="cur-refresh-row">
                <div className="cur-refresh-meta">
                  <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <RefreshCw size={14} color="var(--lcd-green)" aria-hidden="true" />
                    REFRESH CATALOGUE &amp; TAPE REPORT
                  </span>

                  <span
                    className={`cur-deadline-pill${
                      refreshStatus?.warning_level === 'overdue'
                        ? ' overdue'
                        : refreshStatus?.warning_level === 'warning' || refreshStatus?.warning_level === 'never_run'
                          ? ' warn'
                          : ''
                    }`}
                    role={refreshStatus?.warning_level === 'overdue' ? 'alert' : 'status'}
                  >
                    {refreshStatus?.last_refresh_at ? (
                      <>
                        DERNIER REFRESH :{' '}
                        {new Date(refreshStatus.last_refresh_at).toLocaleString('fr-FR', {
                          day: '2-digit',
                          month: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}{' '}
                        ({refreshStatus.days_since_last_refresh ?? 0}J · ÉCHÉANCE 30J :{' '}
                        {(refreshStatus.days_until_youtube_deadline ?? 0) >= 0
                          ? `J-${refreshStatus.days_until_youtube_deadline}`
                          : `DÉPASSÉE DE ${Math.abs(refreshStatus.days_until_youtube_deadline ?? 0)}J`}
                        )
                      </>
                    ) : (
                      <>AUCUN REFRESH ENREGISTRÉ · À LANCER AU MOINS TOUS LES 30 JOURS</>
                    )}
                  </span>

                  <span className="dim-text" style={{ fontSize: 12.5 }}>
                    Suspendues (7j) : <strong>{refreshStatus?.suspended_count ?? 0}</strong>
                    {(refreshStatus?.curation_review_suspended_count ?? 0) > 0 && (
                      <>
                        {' '}
                        · Embed/Géo à revoir :{' '}
                        <strong style={{ color: 'var(--yellow)' }}>
                          {refreshStatus?.curation_review_suspended_count}
                        </strong>
                      </>
                    )}{' '}
                    · Lost Media : <strong>{refreshStatus?.lost_media_count ?? 0}</strong>
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  {refreshStatus?.youtube_api_configured || demoMode ? (
                    <button
                      type="button"
                      className="cur-btn primary"
                      disabled={busyAction}
                      onClick={() => handleRunCatalogRefresh(false)}
                    >
                      <RefreshCw size={13} aria-hidden="true" />
                      LANCER LE REFRESH CATALOGUE
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="cur-btn warn"
                      disabled={busyAction}
                      onClick={() => handleRunCatalogRefresh(true)}
                    >
                      <RefreshCw size={13} aria-hidden="true" />
                      REFRESH HORS-LIGNE (CLÉ YOUTUBE ABSENTE)
                    </button>
                  )}
                </div>
              </div>

              {(refreshStatus?.warning_level === 'warning' || refreshStatus?.warning_level === 'overdue') && (
                <div
                  role={refreshStatus.warning_level === 'overdue' ? 'alert' : undefined}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                    color: refreshStatus.warning_level === 'overdue' ? '#ffb4ae' : 'var(--yellow)',
                  }}
                >
                  <AlertTriangle size={15} aria-hidden="true" />
                  <span>
                    {refreshStatus.warning_level === 'overdue'
                      ? 'Échéance des 30 jours dépassée (conservation des données YouTube Developer Policies) : lancez un refresh du catalogue immédiatement.'
                      : `Attention : il reste ${refreshStatus.days_until_youtube_deadline} jour(s) avant la limite de 30 jours de conservation des données YouTube.`}
                  </span>
                </div>
              )}

              <details className="cur-sim-details">
                <summary>SIMULATEUR DEV · TESTER LE TAPE REPORT SANS TOUCHER AU VRAI CATALOGUE</summary>
                <div className="cur-sim-body">
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'flex-end' }}>
                    <div className="cur-field" style={{ flex: '1 1 180px' }}>
                      <label htmlFor="sim-user-input">Compte de test (@pseudo)</label>
                      <input
                        id="sim-user-input"
                        type="text"
                        className="cur-input"
                        value={simTargetUser}
                        onChange={(e) => setSimTargetUser(e.target.value)}
                        placeholder="tape_report_tester"
                      />
                    </div>

                    <div className="cur-field" style={{ flex: '1 1 240px' }}>
                      <label htmlFor="sim-scenario-select">Scénario simulé</label>
                      <select
                        id="sim-scenario-select"
                        className="cur-select"
                        value={simScenario}
                        onChange={(e) => setSimScenario(e.target.value as DevSimulationScenario)}
                      >
                        <option value="full_tape_report">
                          Complet : 1 effacement (règle 7j) + 3 montées (dont C→R et ×2)
                        </option>
                        <option value="multi_level_upgrade">Montée multi-niveaux (Common → Rare)</option>
                        <option value="erase_with_7d_rule">
                          Règle des 7 jours complète (J0 suspendu → J3 maintenu → J8 ERASED)
                        </option>
                        <option value="step_1_suspend">Étape 1 seule : 1er échec → Suspendue</option>
                        <option value="step_2_before_7d">Étape 2 seule : +3 jours (&lt;7j) → Reste suspendue</option>
                        <option value="step_3_after_7d_erase">Étape 3 seule : +8 jours (≥7j) → Lost Media</option>
                        <option value="cleanup">Nettoyer les cassettes simulées du compte</option>
                      </select>
                    </div>

                    <div className="cur-field" style={{ flex: '0 1 160px' }}>
                      <label htmlFor="sim-hour-input">Heure locale (0–23, opt.)</label>
                      <input
                        id="sim-hour-input"
                        type="number"
                        min={0}
                        max={23}
                        className="cur-input"
                        value={simLocalHour}
                        onChange={(e) => setSimLocalHour(e.target.value)}
                        placeholder="ex. 23 (nuit → 9h)"
                      />
                    </div>

                    <button
                      type="button"
                      className="cur-btn stage"
                      disabled={busyAction}
                      onClick={handleRunDevSimulation}
                    >
                      <Wand2 size={14} aria-hidden="true" />
                      SIMULER SUR CE COMPTE
                    </button>
                  </div>

                  {simResult && (
                    <div
                      role="status"
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                        fontSize: 12.5,
                        color: 'var(--text)',
                        borderTop: '1px solid var(--line)',
                        paddingTop: 8,
                      }}
                    >
                      <div>
                        <strong>Compte :</strong> @{simResult.target_username || simResult.target_user_id}
                        {simResult.pending_tape_report && (
                          <>
                            {' '}
                            · <strong>Tape Report en attente :</strong>{' '}
                            {simResult.pending_tape_report.total_items} carte(s) (
                            {simResult.pending_tape_report.erased_count} effacée(s),{' '}
                            {simResult.pending_tape_report.upgrades_count} montée(s))
                          </>
                        )}
                      </div>
                      {simResult.seven_day_trace && Object.keys(simResult.seven_day_trace).length > 0 && (
                        <div className="dim-text">
                          <strong>Trace règle 7j :</strong>{' '}
                          {Object.entries(simResult.seven_day_trace)
                            .map(([k, v]) => `${k}=${v}`)
                            .join(' → ')}
                        </div>
                      )}
                      {simResult.latest_push && (
                        <div>
                          <strong>Push générée ({simResult.latest_push.status}) :</strong>{' '}
                          <code>{simResult.latest_push.body}</code> · départ prévu :{' '}
                          {new Date(simResult.latest_push.scheduled_for).toLocaleString('fr-FR')}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </details>
            </section>

            {/* KPI Telemetry Strip */}
            <section className="cur-kpi-grid" aria-label="Indicateurs de curation">
              <div className="cur-kpi">
                <span className="cur-kpi-label">À REVOIR (FILE)</span>
                <div className="cur-kpi-value">
                  <span>{stats?.shorts_by_status.pending_review ?? 0}</span>
                  <span className="cur-kpi-sub">
                    IA {stats?.avg_ai_score_pending !== null && stats?.avg_ai_score_pending !== undefined ? stats.avg_ai_score_pending : '—'}
                  </span>
                </div>
              </div>
              <div className="cur-kpi" style={{ borderColor: '#245873' }}>
                <span className="cur-kpi-label" style={{ color: '#8ce2ff' }}>PRÊTES · SAS (HORS APP)</span>
                <div className="cur-kpi-value" style={{ color: '#8ce2ff' }}>
                  <span>{stats?.shorts_by_status.ready_to_publish ?? 0}</span>
                  <span className="cur-kpi-sub" style={{ color: '#6cb7d4' }}>
                    LIBRES {stats?.unassigned_ready_count ?? 0}
                  </span>
                </div>
              </div>
              <div className="cur-kpi">
                <span className="cur-kpi-label">DANS L’APP (LIVE)</span>
                <div className="cur-kpi-value">
                  <span>{stats?.shorts_by_status.active ?? 0}</span>
                  <span className="cur-kpi-sub">/ {stats?.total_shorts ?? 0}</span>
                </div>
              </div>
              <div className="cur-kpi">
                <span className="cur-kpi-label">LOTS D’INJECTION</span>
                <div className="cur-kpi-value">
                  <span>{stats?.batches_by_status?.draft ?? draftBatches.length}</span>
                  <span className="cur-kpi-sub">
                    PUBLIÉS {stats?.batches_by_status?.published ?? publishedBatches.length}
                  </span>
                </div>
              </div>
              <div className="cur-kpi">
                <span className="cur-kpi-label">CHAÎNES &amp; CLUB</span>
                <div className="cur-kpi-value">
                  <span>{stats?.channels_by_status.whitelisted ?? 0}</span>
                  <span className="cur-kpi-sub">SUBS {stats?.submissions_pending ?? 0}</span>
                </div>
              </div>
            </section>

            {/* Accessible Single-Row Tablist (modern-web-guidance: tabs) */}
            <div className="cur-tablist-wrap">
              <div
                ref={tablistRef}
                role="tablist"
                aria-label="Sections de curation vidéo"
                className="cur-tablist"
              >
                {TABS.map((t, idx) => {
                  const selected = activeTab === t.key;
                  const badgeCount =
                    t.key === 'shorts'
                      ? stats?.shorts_by_status.pending_review ?? shorts.length
                      : t.key === 'batches'
                        ? stats?.shorts_by_status.ready_to_publish ?? 0
                        : t.key === 'channels'
                          ? stats?.total_channels ?? channels.length
                          : t.key === 'submissions'
                            ? stats?.submissions_pending ?? submissions.length
                            : null;
                  return (
                    <button
                      key={t.key}
                      id={`cur-tab-${t.key}`}
                      type="button"
                      role="tab"
                      className="cur-tab"
                      aria-selected={selected}
                      tabIndex={selected ? 0 : -1}
                      onClick={(e) => {
                        setActiveTab(t.key);
                        e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                      }}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    >
                      {t.key === 'shorts' && <Film size={14} aria-hidden="true" />}
                      {t.key === 'batches' && <Package size={14} aria-hidden="true" />}
                      {t.key === 'channels' && <Tv size={14} aria-hidden="true" />}
                      {t.key === 'submissions' && <Users size={14} aria-hidden="true" />}
                      {t.key === 'analytics' && <BarChart3 size={14} aria-hidden="true" />}
                      <span>{t.label}</span>
                      {badgeCount !== null && <span className="cur-tab-count">{badgeCount}</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* ================= TAB 1: FILE VIDÉOS ================= */}
            <div
              role="tabpanel"
              aria-labelledby="cur-tab-shorts"
              hidden={activeTab !== 'shorts'}
            >
              <div className="cur-tabpanel-inner">
                {/* Filter Toolbar */}
                <section className="cur-toolbar" aria-label="Filtres de la file vidéo">
                  <div className="cur-toolbar-row" style={{ justifyContent: 'space-between' }}>
                    <div className="cur-status-pills" role="group" aria-label="Filtrer par statut">
                      {(
                        [
                          ['pending_review', 'À REVOIR', stats?.shorts_by_status.pending_review],
                          ['ready_to_publish', 'PRÊTES · SAS', stats?.shorts_by_status.ready_to_publish],
                          ['active', 'DANS L’APP', stats?.shorts_by_status.active],
                          ['suspended', 'SUSPENDUES (7J)', stats?.shorts_by_status.suspended],
                          ['rejected', 'REJETÉS', stats?.shorts_by_status.rejected],
                          ['lost_media', 'LOST MEDIA', stats?.shorts_by_status.lost_media],
                          ['all', 'TOUS', stats?.total_shorts],
                        ] as const
                      ).map(([code, label, count]) => (
                        <button
                          key={code}
                          type="button"
                          className="cur-pill"
                          aria-pressed={statusFilter === code}
                          onClick={() => {
                            setStatusFilter(code);
                            setCheckedIds(new Set());
                          }}
                        >
                          <span>{label}</span>
                          {count !== undefined && (
                            <span style={{ fontFamily: 'var(--font-lcd)', fontSize: 16 }}>{count}</span>
                          )}
                        </button>
                      ))}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 240px', maxWidth: 340 }}>
                      <Search size={15} color="var(--dim)" aria-hidden="true" />
                      <input
                        type="search"
                        className="cur-input"
                        style={{ flex: 1 }}
                        aria-label="Rechercher un Short par titre, chaîne ou ID"
                        placeholder="Rechercher titre, chaîne, ID…"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="cur-toolbar-row">
                    <select
                      className="cur-select"
                      aria-label="Filtrer par thème"
                      value={themeFilter}
                      onChange={(e) => setThemeFilter(e.target.value)}
                    >
                      <option value="all">Tous les thèmes (8)</option>
                      {THEME_KEYS.map((tk) => (
                        <option key={tk} value={tk}>
                          {ARCHETYPE_META[tk].name}
                        </option>
                      ))}
                    </select>

                    <select
                      className="cur-select"
                      aria-label="Filtrer par rareté"
                      value={rarityFilter}
                      onChange={(e) => setRarityFilter(e.target.value)}
                    >
                      <option value="all">Toutes les raretés</option>
                      {RARITY_ORDER.map((r) => (
                        <option key={r} value={r}>
                          {RARITY_LABELS[r].name}
                        </option>
                      ))}
                    </select>

                    <select
                      className="cur-select"
                      aria-label="Filtrer par score Jury IA"
                      value={scorePreset}
                      onChange={(e) => setScorePreset(e.target.value as typeof scorePreset)}
                    >
                      <option value="all">Score IA : Tous</option>
                      <option value="borderline">Cas limites (5.0 – 7.9)</option>
                      <option value="high">Haute confiance (≥ 8.0)</option>
                      <option value="low">Suspects / Pièges (&lt; 5.0)</option>
                    </select>

                    <select
                      className="cur-select"
                      aria-label="Filtrer par lot d’injection"
                      value={batchFilter}
                      onChange={(e) => setBatchFilter(e.target.value)}
                    >
                      <option value="all">Tous les lots</option>
                      <option value="unassigned">Sans lot (SAS libre)</option>
                      {batches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.status === 'draft' ? '📦 [Brouillon] ' : '🚀 [Publié] '}
                          {b.name}
                        </option>
                      ))}
                    </select>

                    <select
                      className="cur-select"
                      aria-label="Trier la file"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                    >
                      <option value="newest">Tri : Plus récents</option>
                      <option value="score_asc">Tri : Score IA croissant (cas limites d’abord)</option>
                      <option value="score_desc">Tri : Score IA décroissant</option>
                      <option value="views_desc">Tri : Vues décroissantes</option>
                      <option value="oldest">Tri : Plus anciens</option>
                    </select>
                  </div>
                </section>

                {/* Batch Action Bar */}
                {checkedIds.size > 0 && (
                  <section className="cur-batch-bar" aria-label="Actions groupées">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <Layers size={16} color="var(--lcd-green)" aria-hidden="true" />
                      <strong>{checkedIds.size} Short(s) sélectionné(s)</strong>
                      <button
                        type="button"
                        className="cur-btn"
                        onClick={() => setCheckedIds(new Set(shorts.map((s) => s.video_id)))}
                      >
                        TOUT SÉLECTIONNER ({shorts.length})
                      </button>
                      <button type="button" className="cur-btn" onClick={() => setCheckedIds(new Set())}>
                        EFFACER
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                      <select
                        className="cur-select"
                        style={{ minHeight: 38 }}
                        aria-label="Lot brouillon cible pour la sélection"
                        value={batchActionTargetId}
                        onChange={(e) => setBatchActionTargetId(e.target.value)}
                      >
                        <option value="">SAS libre (sans lot)</option>
                        {draftBatches.map((b) => (
                          <option key={b.id} value={b.id}>
                            Lot : {b.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="cur-btn stage"
                        disabled={busyAction}
                        onClick={() => handleBatchReview('stage')}
                      >
                        <Package size={14} aria-hidden="true" />
                        VALIDER → SAS
                      </button>
                      <button
                        type="button"
                        className="cur-btn approve"
                        disabled={busyAction}
                        onClick={() => handleBatchReview('approve')}
                      >
                        <CheckCheck size={14} aria-hidden="true" />
                        INJECTER DIRECT
                      </button>
                      <button
                        type="button"
                        className="cur-btn reject"
                        disabled={busyAction}
                        onClick={() => handleBatchReview('reject')}
                      >
                        <X size={14} aria-hidden="true" />
                        REJETER
                      </button>
                    </div>
                  </section>
                )}

                {/* 3-Column Workbench */}
                <div className="cur-workbench">
                  {/* LEFT: Queue List */}
                  <section className="cur-queue-panel" aria-label="File de vidéos à curer">
                    <div className="cur-queue-head">
                      <span className="section-title">
                        FILE ({shorts.length})
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <button
                          type="button"
                          className="cur-btn"
                          style={{ minHeight: 30, padding: '0 8px' }}
                          disabled={currentIndex <= 0}
                          onClick={() => selectByOffset(-1)}
                          aria-label="Vidéo précédente"
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <span className="lcd-chip" style={{ fontSize: 16 }}>
                          {shorts.length ? `${currentIndex + 1}/${shorts.length}` : '0/0'}
                        </span>
                        <button
                          type="button"
                          className="cur-btn"
                          style={{ minHeight: 30, padding: '0 8px' }}
                          disabled={currentIndex < 0 || currentIndex >= shorts.length - 1}
                          onClick={() => selectByOffset(1)}
                          aria-label="Vidéo suivante"
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="cur-queue-list">
                      {loading ? (
                        <div style={{ padding: 24, textAlign: 'center' }} className="dim-text">
                          Chargement de la file…
                        </div>
                      ) : shorts.length === 0 ? (
                        <div style={{ padding: 24, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
                          <span className="dim-text">
                            Aucune vidéo dans ce filtre ({STATUS_LABELS[statusFilter] || statusFilter}).
                          </span>
                          {statusFilter === 'pending_review' && (
                            <button
                              type="button"
                              className="cur-btn"
                              onClick={() => setStatusFilter('all')}
                            >
                              VOIR TOUT LE CATALOGUE
                            </button>
                          )}
                        </div>
                      ) : (
                        shorts.map((item) => {
                          const isSelected = selectedShort?.video_id === item.video_id;
                          const isChecked = checkedIds.has(item.video_id);
                          const themeInfo = ARCHETYPE_META[normalizeTheme(item.theme)] || ARCHETYPE_META.humor;
                          const rarityInfo = RARITY_LABELS[normalizeRarity(item.current_rarity)] || RARITY_LABELS.common;
                          return (
                            <div
                              key={item.video_id}
                              className={`cur-queue-item${isSelected ? ' selected' : ''}`}
                              onClick={() => setSelectedVideoId(item.video_id)}
                            >
                              <input
                                type="checkbox"
                                checked={isChecked}
                                aria-label={`Sélectionner ${item.status === 'lost_media' ? `MM-DV #${item.mm_dv_number || item.video_id}` : item.clean_title}`}
                                onClick={(e) => e.stopPropagation()}
                                onChange={() => toggleChecked(item.video_id)}
                                style={{ width: 17, height: 17, accentColor: '#a8f07a' }}
                              />
                              {item.status === 'lost_media' ? (
                                <div className="cur-erased-thumb" aria-hidden="true">
                                  <span>NO</span>
                                  <span>SIGNAL</span>
                                </div>
                              ) : (
                                <img
                                  className="cur-queue-thumb"
                                  src={item.thumbnail_url || `https://i.ytimg.com/vi/${item.video_id}/hqdefault.jpg`}
                                  alt=""
                                  loading="lazy"
                                />
                              )}
                              <div className="cur-queue-meta">
                                <span
                                  className="cur-queue-title"
                                  title={item.status === 'lost_media' ? `ERASED · MM-DV #${item.mm_dv_number || ''}` : item.clean_title}
                                >
                                  {item.status === 'lost_media'
                                    ? `ERASED · MM-DV #${item.mm_dv_number || '0000'}`
                                    : item.clean_title}
                                </span>
                                <span className="cur-queue-sub">
                                  {item.status === 'lost_media'
                                    ? `${item.copies_left ?? 0} COPIES LEFT`
                                    : `${item.channel_title} · ${formatCount(item.view_count)} vues · ${formatDuration(item.duration_sec)}`}
                                </span>
                                <div className="cur-badges">
                                  {item.status !== 'lost_media' && (
                                    <span className={`cur-badge ${scoreClass(item.ai_quality_score)}`}>
                                      IA {item.ai_quality_score !== null ? item.ai_quality_score.toFixed(1) : '—'}
                                    </span>
                                  )}
                                  <span
                                    className="cur-badge"
                                    style={{
                                      background: `${themeInfo.color}28`,
                                      borderColor: `${themeInfo.color}88`,
                                      color: '#f2eee2',
                                    }}
                                  >
                                    {themeInfo.short}
                                  </span>
                                  <span
                                    className="cur-badge"
                                    style={{
                                      background: `${rarityInfo.color}25`,
                                      borderColor: `${rarityInfo.color}80`,
                                      color: rarityInfo.color,
                                    }}
                                  >
                                    {rarityInfo.code}
                                  </span>
                                  <span className={`cur-badge status-${item.status}`}>
                                    {STATUS_LABELS[item.status] || item.status}
                                  </span>
                                  {item.needs_curation_review && (
                                    <span className="cur-badge score-lo">
                                      {item.suspension_reason === 'embed_disabled'
                                        ? 'EMBED DÉSACTIVÉ'
                                        : 'BLOCAGE RÉGIONAL'}
                                    </span>
                                  )}
                                  {item.release_batch_name && (
                                    <span className="cur-badge status-candidate" title={item.release_batch_name}>
                                      📦 {item.release_batch_name.slice(0, 18)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                      {hasMoreShorts && !loading && (
                        <div style={{ padding: 10 }}>
                          <button
                            type="button"
                            className="cur-btn"
                            style={{ width: '100%' }}
                            disabled={loadingMore}
                            onClick={handleLoadMoreShorts}
                          >
                            {loadingMore ? 'CHARGEMENT…' : 'CHARGER PLUS (+200)'}
                          </button>
                        </div>
                      )}
                    </div>
                  </section>

                  {/* CENTER: 9:16 PVM Video Preview Monitor */}
                  <section className="cur-monitor-panel" aria-label="Moniteur de prévisualisation 9:16">
                    <div className="panel-head">
                      <span className="section-title">MONITEUR PVM 9:16</span>
                      {selectedShort && (
                        <span className="lcd-chip" style={{ fontSize: 16 }}>
                          {selectedShort.video_id}
                        </span>
                      )}
                    </div>

                    {selectedShort ? (
                      <>
                        <div className="cur-pvm-screen">
                          {selectedShort.status === 'lost_media' ? (
                            <div
                              style={{
                                position: 'absolute',
                                inset: 0,
                                background: 'linear-gradient(180deg, #2447d8 0%, #1834a8 100%)',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 6,
                                color: '#f2eee2',
                              }}
                            >
                              <span style={{ fontFamily: 'var(--font-lcd)', fontSize: 34 }}>NO SIGNAL</span>
                              <span style={{ fontFamily: 'var(--font-display)', fontSize: 10, letterSpacing: '0.2em' }}>
                                ERASED
                              </span>
                              <span style={{ fontFamily: 'var(--font-lcd)', fontSize: 18 }}>
                                MM-DV #{selectedShort.mm_dv_number || '0000'} · {selectedShort.copies_left ?? 0} COPIES LEFT
                              </span>
                            </div>
                          ) : (
                            <>
                              <img
                                className="cur-pvm-thumb"
                                src={selectedShort.thumbnail_url || `https://i.ytimg.com/vi/${selectedShort.video_id}/hqdefault.jpg`}
                                alt={selectedShort.clean_title}
                              />

                              {playingPreview && !selectedShort.video_id.startsWith('DM') && (
                                <iframe
                                  className="cur-pvm-iframe"
                                  src={`https://www.youtube.com/embed/${selectedShort.video_id}?autoplay=1&mute=0&playsinline=1&rel=0&modestbranding=1`}
                                  title={selectedShort.clean_title}
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                />
                              )}

                              {(!playingPreview || selectedShort.video_id.startsWith('DM')) && (
                                <div className="cur-pvm-overlay">
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span className={`cur-badge status-${selectedShort.status}`}>
                                      {STATUS_LABELS[selectedShort.status] || selectedShort.status}
                                    </span>
                                    <span className="lcd-chip" style={{ fontSize: 16 }}>
                                      {formatDuration(selectedShort.duration_sec)}
                                    </span>
                                  </div>

                                  {selectedShort.video_id.startsWith('DM') ? (
                                    <div
                                      style={{
                                        alignSelf: 'center',
                                        margin: 'auto',
                                        padding: '10px 14px',
                                        borderRadius: 8,
                                        background: 'rgba(14,15,17,0.85)',
                                        border: '1px solid var(--line)',
                                        textAlign: 'center',
                                        fontSize: 12.5,
                                        color: 'var(--dim)',
                                      }}
                                    >
                                      ID de démonstration local ({selectedShort.video_id}) — lecteur YouTube actif sur vrais IDs.
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      className="cur-pvm-play-btn"
                                      onClick={() => setPlayingPreview(true)}
                                    >
                                      <Play size={15} aria-hidden="true" />
                                      LIRE LE SHORT [P]
                                    </button>
                                  )}

                                  <div style={{ fontSize: 12, color: '#e8e6e1', opacity: 0.9 }}>
                                    {selectedShort.channel_title}
                                  </div>
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        {/* Monitor transport controls */}
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {!selectedShort.video_id.startsWith('DM') && (
                            <button
                              type="button"
                              className="cur-btn"
                              style={{ flex: 1 }}
                              onClick={() => setPlayingPreview((p) => !p)}
                            >
                              {playingPreview ? (
                                <>
                                  <Square size={12} aria-hidden="true" />
                                  STOP [P]
                                </>
                              ) : (
                                <>
                                  <Play size={12} aria-hidden="true" />
                                  LIRE [P]
                                </>
                              )}
                            </button>
                          )}
                          <a
                            href={`https://www.youtube.com/shorts/${selectedShort.video_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cur-btn"
                            style={{ flex: 1 }}
                          >
                            YOUTUBE
                            <ExternalLink size={12} aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            className="cur-btn"
                            aria-label="Copier le video_id"
                            onClick={() => {
                              navigator.clipboard?.writeText(selectedShort.video_id).catch(() => {});
                              showToast(`ID copié : ${selectedShort.video_id}`);
                            }}
                          >
                            <Copy size={13} aria-hidden="true" />
                          </button>
                        </div>

                        {/* Live J-Card Tape Label Preview */}
                        <div className="cur-jcard-preview" aria-label="Aperçu étiquette J-Card">
                          <div style={{ height: 4, borderRadius: 2, background: selectedThemeMeta?.color || '#C98F00' }} />
                          <span className="cur-jcard-title">{editTitle || selectedShort.clean_title}</span>
                          <div className="cur-jcard-foot">
                            <span>{selectedShort.channel_title}</span>
                            <span>
                              {selectedRarityMeta?.code} · {selectedThemeMeta?.short}
                              {editTag ? ` · ${editTag}` : ''}
                            </span>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div style={{ padding: 40, textAlign: 'center' }} className="dim-text">
                        Sélectionnez une vidéo dans la file pour la prévisualiser.
                      </div>
                    )}
                  </section>

                  {/* RIGHT: Editorial Inspector & Instant Verdict Console */}
                  <section className="cur-inspector" aria-label="Inspecteur éditorial et verdict">
                    {selectedShort ? (
                      <>
                        {/* Jury IA Assessment */}
                        <div className="cur-jury-box">
                          <div className="panel-head">
                            <span className="section-title" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                              <Sparkles size={13} color="var(--lcd-green)" aria-hidden="true" />
                              VERDICT JURY IA
                            </span>
                            <div className="cur-badges">
                              <span className={`cur-badge ${scoreClass(selectedShort.ai_quality_score)}`}>
                                SCORE {selectedShort.ai_quality_score !== null ? `${selectedShort.ai_quality_score.toFixed(1)}/10` : 'N/A'}
                              </span>
                              {selectedShort.ai_verdict_json?.is_valid_original === false && (
                                <span className="cur-badge score-lo">
                                  <ShieldAlert size={12} aria-hidden="true" />
                                  ALERTE PIÈGE
                                </span>
                              )}
                              {selectedShort.proposed_by_username && (
                                <span className="cur-badge status-candidate">
                                  PROPOSÉ PAR @{selectedShort.proposed_by_username}
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ fontSize: 12.5, color: 'var(--dim)' }}>
                            <strong style={{ color: 'var(--text)' }}>Titre brut YouTube :</strong>{' '}
                            {selectedShort.raw_title}
                          </div>

                          {selectedShort.ai_verdict_json?.rejection_reason && (
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                padding: '6px 9px',
                                borderRadius: 6,
                                background: 'rgba(255, 69, 58, 0.14)',
                                border: '1px solid rgba(255, 69, 58, 0.45)',
                                fontSize: 12.5,
                                color: '#ffb4ae',
                              }}
                            >
                              <AlertTriangle size={14} aria-hidden="true" />
                              <span>
                                Motif IA détecté : <strong>{String(selectedShort.ai_verdict_json.rejection_reason)}</strong>
                              </span>
                            </div>
                          )}

                          {/* SPEC_V1 Compliance Telemetry */}
                          <div className="cur-checks-grid">
                            <div className="cur-check-tile">
                              <span className="cur-check-label">VUES / LIKES</span>
                              <span className="cur-check-val">
                                {formatCount(selectedShort.view_count)} / {formatCount(selectedShort.like_count)}
                              </span>
                            </div>
                            <div
                              className={`cur-check-tile ${
                                selectedShort.engagement_rate >= 0.03 ? 'ok' : 'bad'
                              }`}
                            >
                              <span className="cur-check-label">ENGAGEMENT (≥ 3%)</span>
                              <span className="cur-check-val">
                                {(selectedShort.engagement_rate * 100).toFixed(2)}%
                              </span>
                            </div>
                            <div
                              className={`cur-check-tile ${
                                selectedShort.duration_sec <= 60 ? 'ok' : 'bad'
                              }`}
                            >
                              <span className="cur-check-label">DURÉE (≤ 60S)</span>
                              <span className="cur-check-val">{selectedShort.duration_sec}s</span>
                            </div>
                            <div
                              className={`cur-check-tile ${
                                selectedAgeDays === null ? '' : selectedAgeDays >= 14 ? 'ok' : 'warn'
                              }`}
                            >
                              <span className="cur-check-label">ÂGE (GARDE-FOU 14J)</span>
                              <span className="cur-check-val">
                                {selectedAgeDays !== null ? `${selectedAgeDays}j` : '—'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Editable Metadata Form */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
                          <div className="cur-field">
                            <div className="panel-head">
                              <label htmlFor={editTitleId}>Titre propre (J-Card &amp; Catalogue)</label>
                              <button
                                type="button"
                                className="cur-btn"
                                style={{ minHeight: 28, padding: '0 8px', fontSize: 8 }}
                                onClick={() => setEditTitle(cleanHashtagsFromTitle(editTitle || selectedShort.raw_title))}
                              >
                                <Wand2 size={11} aria-hidden="true" />
                                NETTOYER #TAGS
                              </button>
                            </div>
                            <span id={editTitleHintId} className="cur-hint">
                              Sans #shorts / #fyp / spam emojis — {editTitle.length}/90 caractères conseillés.
                            </span>
                            <input
                              id={editTitleId}
                              type="text"
                              className="cur-input"
                              value={editTitle}
                              onChange={(e) => setEditTitle(e.target.value)}
                              required
                              minLength={2}
                              maxLength={255}
                              aria-describedby={editTitleHintId}
                              data-error={editTitleErrorId}
                            />
                            <div id={editTitleErrorId} className="cur-error-msg">
                              <span role="img" aria-label="Erreur">⚠</span> Le titre propre doit contenir au moins 2 caractères.
                            </div>
                          </div>

                          <div className="cur-form-grid">
                            <div className="cur-field">
                              <label htmlFor="cur-edit-theme">Thème (Archétype)</label>
                              <select
                                id="cur-edit-theme"
                                className="cur-select"
                                value={editTheme}
                                onChange={(e) => setEditTheme(e.target.value)}
                              >
                                {THEME_KEYS.map((tk) => (
                                  <option key={tk} value={tk}>
                                    {ARCHETYPE_META[tk].name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="cur-field">
                              <label htmlFor="cur-edit-tag">Tag éditorial</label>
                              <select
                                id="cur-edit-tag"
                                className="cur-select"
                                value={editTag}
                                onChange={(e) => setEditTag(e.target.value)}
                              >
                                <option value="">Aucun tag</option>
                                {AUTHORIZED_TAGS.map((tag) => (
                                  <option key={tag} value={tag}>
                                    {tag}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="cur-field">
                              <label htmlFor="cur-edit-rarity">Rareté</label>
                              <select
                                id="cur-edit-rarity"
                                className="cur-select"
                                value={editRarity}
                                onChange={(e) => setEditRarity(e.target.value)}
                              >
                                {RARITY_ORDER.map((r) => (
                                  <option key={r} value={r}>
                                    {RARITY_LABELS[r].name} ({RARITY_LABELS[r].code})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="cur-field">
                              <label htmlFor="cur-edit-batch">Lot d’injection cible (SAS)</label>
                              <select
                                id="cur-edit-batch"
                                className="cur-select"
                                value={editBatchId}
                                onChange={(e) => setEditBatchId(e.target.value)}
                              >
                                <option value="">SAS libre (sans lot)</option>
                                {draftBatches.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    📦 {b.name} ({b.ready_shorts_count})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="cur-field">
                              <label htmlFor="cur-reject-reason">Motif de rejet (optionnel)</label>
                              <input
                                id="cur-reject-reason"
                                type="text"
                                className="cur-input"
                                placeholder="Ex: compilation, repost…"
                                value={rejectReason}
                                onChange={(e) => setRejectReason(e.target.value)}
                              />
                            </div>
                          </div>

                          <div className="cur-reason-chips" role="group" aria-label="Motifs de rejet rapides">
                            {REJECTION_REASONS.map((rr) => (
                              <button
                                key={rr.code}
                                type="button"
                                className="cur-reason-chip"
                                aria-pressed={rejectReason === rr.code}
                                onClick={() => setRejectReason((prev) => (prev === rr.code ? '' : rr.code))}
                              >
                                {rr.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Verdict Buttons */}
                        <div className="cur-verdict-bar">
                          <button
                            type="button"
                            className="cur-btn stage"
                            style={{ minHeight: 48 }}
                            disabled={busyAction}
                            onClick={() => handleReviewShort('stage')}
                          >
                            <Package size={16} aria-hidden="true" />
                            VALIDER → SAS
                            <span className="cur-kbd">A</span>
                          </button>

                          <button
                            type="button"
                            className="cur-btn reject"
                            style={{ minHeight: 48 }}
                            disabled={busyAction}
                            onClick={() => handleReviewShort('reject')}
                          >
                            <X size={16} aria-hidden="true" />
                            REJETER
                            <span className="cur-kbd">R</span>
                          </button>
                        </div>

                        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {selectedShort.status !== 'active' && (
                              <button
                                type="button"
                                className="cur-btn approve"
                                disabled={busyAction}
                                onClick={() => handleReviewShort('approve')}
                              >
                                <Rocket size={13} aria-hidden="true" />
                                INJECTER EN DIRECT
                              </button>
                            )}
                            {selectedShort.status !== 'pending_review' && (
                              <button
                                type="button"
                                className="cur-btn"
                                disabled={busyAction}
                                onClick={() => handleReviewShort('pending_review')}
                              >
                                <RotateCcw size={13} aria-hidden="true" />
                                REMETTRE EN ATTENTE
                              </button>
                            )}
                            {selectedShort.status !== 'lost_media' && (
                              <button
                                type="button"
                                className="cur-btn"
                                disabled={busyAction}
                                onClick={() => handleReviewShort('lost_media')}
                              >
                                <Archive size={13} aria-hidden="true" />
                                MARQUER LOST MEDIA
                              </button>
                            )}
                          </div>

                          <div style={{ display: 'flex', gap: 6 }}>
                            <button
                              type="button"
                              className="cur-btn"
                              disabled={currentIndex <= 0}
                              onClick={() => selectByOffset(-1)}
                            >
                              PRÉC. <span className="cur-kbd">K</span>
                            </button>
                            <button
                              type="button"
                              className="cur-btn"
                              disabled={currentIndex < 0 || currentIndex >= shorts.length - 1}
                              onClick={() => selectByOffset(1)}
                            >
                              SUIV. <span className="cur-kbd">J</span>
                            </button>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div style={{ padding: 36, textAlign: 'center' }} className="dim-text">
                        Aucun Short sélectionné. Utilisez « Ajouter un Short » ou changez de filtre.
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </div>

            {/* ================= TAB 2: LOTS D'INJECTION (SAS / DROPS) ================= */}
            <div
              role="tabpanel"
              aria-labelledby="cur-tab-batches"
              hidden={activeTab !== 'batches'}
            >
              <div className="cur-tabpanel-inner">
                <section className="cur-toolbar" aria-label="Gestion des lots d’injection">
                  <div className="cur-toolbar-row" style={{ justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <span className="section-title">SAS DE PUBLICATION PAR LOTS</span>
                      <span className="dim-text" style={{ fontSize: 13 }}>
                        Les vidéos validées en <strong>PRÊTES · SAS</strong> restent invisibles dans les boosters
                        jusqu’à la publication du lot.{' '}
                        <strong style={{ color: '#8ce2ff' }}>
                          {stats?.unassigned_ready_count ?? 0} vidéo(s) prête(s) en SAS libre
                        </strong>{' '}
                        attendent d’être rattachées à un lot.
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="cur-btn"
                        onClick={() => {
                          setStatusFilter('ready_to_publish');
                          setBatchFilter('all');
                          setActiveTab('shorts');
                        }}
                      >
                        VOIR LE SAS ({stats?.shorts_by_status.ready_to_publish ?? 0})
                      </button>
                      <button type="button" className="cur-btn stage" onClick={openCreateBatchModal}>
                        <Plus size={14} aria-hidden="true" />
                        CRÉER UN LOT D’INJECTION
                      </button>
                    </div>
                  </div>
                </section>

                {/* Draft Batches */}
                <div className="panel-head">
                  <h2 className="section-title">LOTS EN PRÉPARATION ({draftBatches.length})</h2>
                </div>

                {draftBatches.length === 0 ? (
                  <div className="panel-card" style={{ padding: 24, alignItems: 'center', textAlign: 'center' }}>
                    <span className="dim-text">
                      Aucun lot d’injection en brouillon. Créez un lot pour regrouper vos vidéos validées et planifier
                      le prochain drop avec notification joueurs.
                    </span>
                    <button type="button" className="cur-btn stage" onClick={openCreateBatchModal}>
                      <Plus size={14} aria-hidden="true" />
                      CRÉER MON PREMIER LOT
                    </button>
                  </div>
                ) : (
                  <div className="cur-batch-grid">
                    {draftBatches.map((b) => {
                      const unassigned = stats?.unassigned_ready_count ?? 0;
                      const focusMeta = b.theme_focus
                        ? ARCHETYPE_META[normalizeTheme(b.theme_focus)]
                        : null;
                      return (
                        <article key={b.id} className="cur-batch-card draft">
                          <div className="panel-head">
                            <div>
                              <h3 style={{ margin: 0, fontSize: 16 }}>{b.name}</h3>
                              {b.description && (
                                <p className="dim-text" style={{ margin: '4px 0 0', fontSize: 12.5 }}>
                                  {b.description}
                                </p>
                              )}
                            </div>
                            <span className="cur-badge status-ready_to_publish">
                              BROUILLON · {b.ready_shorts_count} PRÊTE(S)
                            </span>
                          </div>

                          <div className="cur-badges">
                            {focusMeta ? (
                              <span
                                className="cur-badge"
                                style={{
                                  background: `${focusMeta.color}28`,
                                  borderColor: `${focusMeta.color}88`,
                                  color: '#f2eee2',
                                }}
                              >
                                FOCUS : {focusMeta.short}
                              </span>
                            ) : (
                              <span className="cur-badge status-candidate">MULTI-THÈMES</span>
                            )}
                            {b.notify_users ? (
                              <span className="cur-badge score-hi">
                                <Bell size={11} aria-hidden="true" />
                                NOTIF JOUEURS ON
                              </span>
                            ) : (
                              <span className="cur-badge">SILENCIEUX</span>
                            )}
                            {Object.entries(b.themes_breakdown).map(([th, cnt]) => {
                              const tm = ARCHETYPE_META[normalizeTheme(th)] || ARCHETYPE_META.humor;
                              return (
                                <span key={th} className="cur-badge" style={{ borderColor: `${tm.color}80` }}>
                                  {tm.short} ×{cnt}
                                </span>
                              );
                            })}
                          </div>

                          {b.notify_users && (
                            <div
                              style={{
                                padding: '8px 10px',
                                borderRadius: 7,
                                background: 'var(--panel-deep)',
                                border: '1px solid var(--line)',
                                fontSize: 12.5,
                              }}
                            >
                              <div style={{ color: 'var(--lcd-green)', fontWeight: 600 }}>
                                🔔 {b.notification_title || `Nouveau drop : ${b.name}`}
                              </div>
                              <div className="dim-text" style={{ fontSize: 12 }}>
                                {b.notification_body ||
                                  `${b.ready_shorts_count} nouvelle(s) cassette(s) injectée(s) dans les boosters !`}
                              </div>
                            </div>
                          )}

                          {b.shorts_preview.length > 0 ? (
                            <div className="cur-batch-mini-list">
                              {b.shorts_preview.map((sp) => {
                                const tm = ARCHETYPE_META[normalizeTheme(sp.theme)] || ARCHETYPE_META.humor;
                                const rm = RARITY_LABELS[normalizeRarity(sp.current_rarity)] || RARITY_LABELS.common;
                                return (
                                  <div key={sp.video_id} className="cur-batch-mini-row">
                                    <img src={sp.thumbnail_url} alt="" loading="lazy" />
                                    <div style={{ minWidth: 0 }}>
                                      <div
                                        style={{
                                          fontSize: 13,
                                          fontWeight: 600,
                                          whiteSpace: 'nowrap',
                                          overflow: 'hidden',
                                          textOverflow: 'ellipsis',
                                        }}
                                      >
                                        {sp.clean_title}
                                      </div>
                                      <div className="dim-text" style={{ fontSize: 11.5 }}>
                                        {sp.channel_title} · {tm.short} · {rm.code}
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      className="cur-btn"
                                      style={{ minHeight: 30, padding: '0 8px' }}
                                      aria-label={`Retirer ${sp.clean_title} du lot`}
                                      disabled={busyAction}
                                      onClick={() => handleRemoveShortFromBatch(b.id, sp.video_id)}
                                    >
                                      <X size={13} />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="dim-text" style={{ fontSize: 12.5, fontStyle: 'italic' }}>
                              Aucune vidéo dans ce lot pour l’instant. Validez des vidéos vers ce lot dans FILE VIDÉOS
                              ou rattachez le SAS libre ci-dessous.
                            </div>
                          )}

                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
                            {unassigned > 0 && (
                              <button
                                type="button"
                                className="cur-btn"
                                disabled={busyAction}
                                onClick={() => handleAssignAllReadyToBatch(b.id, b.name)}
                              >
                                <Plus size={13} aria-hidden="true" />
                                RATTACHER LE SAS LIBRE ({unassigned})
                              </button>
                            )}
                            <button
                              type="button"
                              className="cur-btn"
                              onClick={() => openEditBatchModal(b)}
                            >
                              MODIFIER
                            </button>
                            <button
                              type="button"
                              className="cur-btn"
                              aria-label={`Supprimer le lot ${b.name}`}
                              disabled={busyAction}
                              onClick={() => handleDeleteBatch(b)}
                            >
                              <Trash2 size={13} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="cur-btn approve"
                              style={{ flex: 1 }}
                              disabled={busyAction || b.ready_shorts_count === 0}
                              onClick={() => setPublishConfirmBatch(b)}
                            >
                              <Rocket size={14} aria-hidden="true" />
                              INJECTER DANS L’APP ({b.ready_shorts_count})
                            </button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}

                {/* Published Batches History */}
                <div className="panel-head" style={{ marginTop: 8 }}>
                  <h2 className="section-title">HISTORIQUE DES LOTS PUBLIÉS ({publishedBatches.length})</h2>
                </div>

                {publishedBatches.length === 0 ? (
                  <div className="panel-card">
                    <span className="dim-text">Aucun lot n’a encore été publié dans l’app.</span>
                  </div>
                ) : (
                  <div className="cur-batch-grid">
                    {publishedBatches.map((b) => (
                      <article key={b.id} className="cur-batch-card published">
                        <div className="panel-head">
                          <div>
                            <h3 style={{ margin: 0, fontSize: 15 }}>{b.name}</h3>
                            <span className="dim-text" style={{ fontSize: 12 }}>
                              Publié le{' '}
                              {b.published_at
                                ? new Date(b.published_at).toLocaleString('fr-FR', {
                                    dateStyle: 'medium',
                                    timeStyle: 'short',
                                  })
                                : '—'}
                            </span>
                          </div>
                          <span className="cur-badge status-active">
                            PUBLIÉ · {b.published_count} VIDÉOS
                          </span>
                        </div>
                        <div className="cur-badges">
                          <span className="cur-badge score-hi">
                            <Bell size={11} aria-hidden="true" />
                            {b.notified_users_count} JOUEUR(S) NOTIFIÉ(S)
                          </span>
                          {Object.entries(b.themes_breakdown).map(([th, cnt]) => {
                            const tm = ARCHETYPE_META[normalizeTheme(th)] || ARCHETYPE_META.humor;
                            return (
                              <span key={th} className="cur-badge" style={{ borderColor: `${tm.color}80` }}>
                                {tm.short} ×{cnt}
                              </span>
                            );
                          })}
                        </div>
                        <button
                          type="button"
                          className="cur-btn"
                          onClick={() => {
                            setStatusFilter('active');
                            setBatchFilter(b.id);
                            setActiveTab('shorts');
                          }}
                        >
                          VOIR LES VIDÉOS DE CE DROP DANS FILE VIDÉOS
                        </button>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* ================= TAB 3: CHAÎNES SEED ================= */}
            <div
              role="tabpanel"
              aria-labelledby="cur-tab-channels"
              hidden={activeTab !== 'channels'}
            >
              <div className="cur-tabpanel-inner">
                <section className="cur-toolbar" aria-label="Filtres des chaînes Seed">
                  <div className="cur-toolbar-row" style={{ justifyContent: 'space-between' }}>
                    <div className="cur-toolbar-row">
                      <select
                        className="cur-select"
                        aria-label="Filtrer par statut de chaîne"
                        value={channelStatusFilter}
                        onChange={(e) => setChannelStatusFilter(e.target.value)}
                      >
                        <option value="all">Tous les statuts</option>
                        <option value="whitelisted">Whitelistées</option>
                        <option value="candidate">Candidates</option>
                        <option value="reserved_collab">Réservées Collab (§8.2)</option>
                        <option value="blacklisted">Blacklistées</option>
                      </select>

                      <select
                        className="cur-select"
                        aria-label="Filtrer les chaînes par thème"
                        value={channelThemeFilter}
                        onChange={(e) => setChannelThemeFilter(e.target.value)}
                      >
                        <option value="all">Tous les thèmes</option>
                        {THEME_KEYS.map((tk) => (
                          <option key={tk} value={tk}>
                            {ARCHETYPE_META[tk].name}
                          </option>
                        ))}
                      </select>

                      <input
                        type="search"
                        className="cur-input"
                        aria-label="Rechercher une chaîne"
                        placeholder="Nom, channel_id, notes…"
                        value={channelSearch}
                        onChange={(e) => setChannelSearch(e.target.value)}
                      />
                    </div>

                    <button type="button" className="cur-btn primary" onClick={() => setAddChannelOpen(true)}>
                      <Plus size={14} aria-hidden="true" />
                      AJOUTER UNE CHAÎNE
                    </button>
                  </div>
                </section>

                {/* Responsive Semantic Table (modern-web-guidance: responsive-table) */}
                <div
                  tabIndex={0}
                  role="region"
                  aria-labelledby={channelsCaptionId}
                  className="cur-table-wrapper"
                >
                  <table
                    className="cur-table"
                    style={
                      {
                        '--label-2': '"Thème"',
                        '--label-3': '"Statut"',
                        '--label-4': '"Shorts (Attente / Actifs)"',
                        '--label-5': '"Notes"',
                        '--label-6': '"Actions"',
                      } as React.CSSProperties
                    }
                  >
                    <caption id={channelsCaptionId}>
                      SEED LIST DES CHAÎNES CRÉATEURS ({channels.length}) — RÈGLE D’OR : ORIGINAUX UNIQUEMENT
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">Chaîne</th>
                        <th scope="col">Thème</th>
                        <th scope="col">Statut</th>
                        <th scope="col">Shorts</th>
                        <th scope="col">Notes</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {channels.length === 0 ? (
                        <tr>
                          <td colSpan={6} style={{ textAlign: 'center', padding: 24 }} className="dim-text">
                            Aucune chaîne ne correspond aux filtres.
                          </td>
                        </tr>
                      ) : (
                        channels.map((ch) => {
                          const tm = ARCHETYPE_META[normalizeTheme(ch.default_theme)] || ARCHETYPE_META.humor;
                          return (
                            <tr key={ch.channel_id}>
                              <th scope="row">
                                <div>{ch.title}</div>
                                <div className="dim-text" style={{ fontSize: 11.5, fontFamily: 'monospace' }}>
                                  {ch.channel_id}
                                </div>
                              </th>
                              <td>
                                <span
                                  className="cur-badge"
                                  style={{
                                    background: `${tm.color}28`,
                                    borderColor: `${tm.color}88`,
                                    color: '#f2eee2',
                                  }}
                                >
                                  {tm.short}
                                </span>
                              </td>
                              <td>
                                <span className={`cur-badge status-${ch.status}`}>
                                  {CHANNEL_STATUS_LABELS[ch.status] || ch.status}
                                </span>
                              </td>
                              <td>
                                <span style={{ fontFamily: 'var(--font-lcd)', fontSize: 19 }}>
                                  {ch.pending_shorts} att. / {ch.active_shorts} act.
                                </span>
                              </td>
                              <td className="dim-text" style={{ maxWidth: 260 }}>
                                {ch.notes || '—'}
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                                  <select
                                    className="cur-select"
                                    style={{ minHeight: 34, fontSize: 12.5 }}
                                    aria-label={`Statut de la chaîne ${ch.title}`}
                                    value={ch.status}
                                    disabled={busyAction}
                                    onChange={(e) =>
                                      handleChannelStatus(ch.channel_id, e.target.value as ChannelStatusCode, false)
                                    }
                                  >
                                    <option value="whitelisted">Whitelistée</option>
                                    <option value="candidate">Candidate</option>
                                    <option value="reserved_collab">Réservée Collab</option>
                                    <option value="blacklisted">Blacklistée</option>
                                  </select>

                                  {ch.pending_shorts > 0 && (
                                    <button
                                      type="button"
                                      className="cur-btn approve"
                                      style={{ minHeight: 34, padding: '0 10px' }}
                                      disabled={busyAction}
                                      onClick={() => handleChannelStatus(ch.channel_id, 'whitelisted', true)}
                                    >
                                      <CheckCheck size={13} aria-hidden="true" />
                                      VALIDER {ch.pending_shorts}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* ================= TAB 3: SOUMISSIONS CLUB ================= */}
            <div
              role="tabpanel"
              aria-labelledby="cur-tab-submissions"
              hidden={activeTab !== 'submissions'}
            >
              <div className="cur-tabpanel-inner">
                <section className="cur-toolbar" aria-label="Filtres des soumissions communautaires">
                  <div className="cur-toolbar-row" style={{ justifyContent: 'space-between' }}>
                    <div className="cur-status-pills">
                      {(
                        [
                          ['all', 'TOUTES'],
                          ['pending_review', 'PRÊTES POUR JURY'],
                          ['queued', 'EN VOTE CLUB'],
                          ['approved', 'APPROUVÉES'],
                          ['rejected', 'REJETÉES'],
                        ] as const
                      ).map(([code, label]) => (
                        <button
                          key={code}
                          type="button"
                          className="cur-pill"
                          aria-pressed={subStatusFilter === code}
                          onClick={() => setSubStatusFilter(code)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <span className="dim-text" style={{ fontSize: 12.5 }}>
                      Approuver crédite automatiquement le joueur (+1 booster, +100 Spools, badge Découvreur).
                    </span>
                  </div>
                </section>

                {submissions.length === 0 ? (
                  <div className="panel-card" style={{ padding: 28, textAlign: 'center' }}>
                    <span className="dim-text">Aucune soumission communautaire dans ce filtre.</span>
                  </div>
                ) : (
                  <div className="cur-sub-grid">
                    {submissions.map((sub) => {
                      const pct = Math.min(100, Math.round((sub.vote_count / Math.max(1, sub.vote_threshold)) * 100));
                      const edit = subEdits[sub.id] || {
                        clean_title: sub.catalog_title || `Community Pick ${sub.video_id}`,
                        channel_title: '@CommunityCreator',
                        theme: 'humor',
                        tag: '#trend',
                      };
                      const canReview = sub.status === 'queued' || sub.status === 'pending_review';
                      return (
                        <article key={sub.id} className="cur-sub-card">
                          <div style={{ display: 'flex', gap: 10 }}>
                            <img
                              src={sub.thumbnail_url}
                              alt=""
                              className="cur-queue-thumb"
                              style={{ width: 64, height: 90 }}
                            />
                            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
                              <div className="panel-head">
                                <span className={`cur-badge status-${sub.status}`}>
                                  {STATUS_LABELS[sub.status] || sub.status}
                                </span>
                                <a
                                  href={sub.submitted_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="dim-text"
                                  style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                >
                                  {sub.video_id} <ExternalLink size={11} aria-hidden="true" />
                                </a>
                              </div>
                              <div style={{ fontSize: 13 }}>
                                Proposé par <strong>@{sub.submitted_by_username || 'collector'}</strong>
                              </div>
                              <div>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 3 }}>
                                  <span className="dim-text">Votes Club</span>
                                  <span style={{ fontFamily: 'var(--font-lcd)', fontSize: 17, color: 'var(--lcd-green)' }}>
                                    {sub.vote_count} / {sub.vote_threshold} ({pct}%)
                                  </span>
                                </div>
                                <div className="cur-progress-track">
                                  <div className="cur-progress-fill" style={{ width: `${pct}%` }} />
                                </div>
                              </div>
                            </div>
                          </div>

                          {canReview && (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                              <input
                                type="text"
                                className="cur-input"
                                aria-label={`Titre propre pour ${sub.video_id}`}
                                value={edit.clean_title}
                                onChange={(e) =>
                                  setSubEdits((prev) => ({
                                    ...prev,
                                    [sub.id]: { ...edit, clean_title: e.target.value },
                                  }))
                                }
                                placeholder="Titre propre J-Card"
                              />
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                                <input
                                  type="text"
                                  className="cur-input"
                                  aria-label={`Créateur pour ${sub.video_id}`}
                                  value={edit.channel_title}
                                  onChange={(e) =>
                                    setSubEdits((prev) => ({
                                      ...prev,
                                      [sub.id]: { ...edit, channel_title: e.target.value },
                                    }))
                                  }
                                  placeholder="@Createur"
                                />
                                <select
                                  className="cur-select"
                                  aria-label={`Thème pour ${sub.video_id}`}
                                  value={edit.theme}
                                  onChange={(e) =>
                                    setSubEdits((prev) => ({
                                      ...prev,
                                      [sub.id]: { ...edit, theme: e.target.value },
                                    }))
                                  }
                                >
                                  {THEME_KEYS.map((tk) => (
                                    <option key={tk} value={tk}>
                                      {ARCHETYPE_META[tk].short}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                                <button
                                  type="button"
                                  className="cur-btn approve"
                                  disabled={busyAction}
                                  onClick={() => handleSubmissionReview(sub, 'approve')}
                                >
                                  <Check size={14} aria-hidden="true" />
                                  VALIDER + RÉCOMPENSE
                                </button>
                                <button
                                  type="button"
                                  className="cur-btn reject"
                                  disabled={busyAction}
                                  onClick={() => handleSubmissionReview(sub, 'reject')}
                                >
                                  <X size={14} aria-hidden="true" />
                                  REJETER
                                </button>
                              </div>
                            </div>
                          )}

                          {sub.reward_granted && (
                            <div className="cur-badge score-hi" style={{ alignSelf: 'flex-start' }}>
                              RÉCOMPENSE DÉCOUVREUR ATTRIBUÉE (+1 BOOSTER / +100 SPOOLS)
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* ================= TAB 4: CALIBRATION PHASE 0 ================= */}
            <div
              role="tabpanel"
              aria-labelledby="cur-tab-analytics"
              hidden={activeTab !== 'analytics'}
            >
              <div className="cur-tabpanel-inner">
                <div className="cur-analytics-grid">
                  {/* Theme Balance */}
                  <section className="panel-card">
                    <div className="panel-head">
                      <h2 className="section-title">ÉQUILIBRE DES 8 ARCHÉTYPES</h2>
                      <span className="dim-text" style={{ fontSize: 12 }}>
                        Vert = Dans l’app · Cyan = Prêtes SAS · Jaune = À revoir
                      </span>
                    </div>

                    {THEME_KEYS.map((tk) => {
                      const bucket = stats?.shorts_by_theme[tk] || {
                        active: 0,
                        ready_to_publish: 0,
                        pending_review: 0,
                        rejected: 0,
                        total: 0,
                      };
                      const readyCnt = bucket.ready_to_publish || 0;
                      const maxVal = Math.max(
                        1,
                        ...THEME_KEYS.map((k) => {
                          const b = stats?.shorts_by_theme[k];
                          return b ? b.active + (b.ready_to_publish || 0) + b.pending_review : 0;
                        }),
                      );
                      const actPct = (bucket.active / maxVal) * 100;
                      const readyPct = (readyCnt / maxVal) * 100;
                      const pendPct = (bucket.pending_review / maxVal) * 100;
                      return (
                        <div key={tk} className="cur-bar-row">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <span
                              style={{
                                width: 9,
                                height: 9,
                                borderRadius: 2,
                                background: ARCHETYPE_META[tk].color,
                                flex: 'none',
                              }}
                              aria-hidden="true"
                            />
                            {ARCHETYPE_META[tk].short}
                          </span>
                          <div className="cur-bar-track">
                            <div style={{ width: `${actPct}%`, background: '#2fa85a' }} />
                            <div style={{ width: `${readyPct}%`, background: '#4cc9f0' }} />
                            <div style={{ width: `${pendPct}%`, background: '#ffd43b' }} />
                          </div>
                          <span style={{ fontFamily: 'var(--font-lcd)', fontSize: 17, textAlign: 'right' }}>
                            {bucket.active} / {readyCnt} / {bucket.pending_review}
                          </span>
                        </div>
                      );
                    })}
                  </section>

                  {/* Rarity Balance */}
                  <section className="panel-card">
                    <div className="panel-head">
                      <h2 className="section-title">DISTRIBUTION PAR RARETÉ (ACTIFS)</h2>
                      <span className="dim-text" style={{ fontSize: 12 }}>
                        7 paliers (Common → Iconic)
                      </span>
                    </div>

                    {RARITY_ORDER.map((r) => {
                      const count = stats?.shorts_by_rarity[r] ?? 0;
                      const maxR = Math.max(1, ...RARITY_ORDER.map((k) => stats?.shorts_by_rarity[k] ?? 0));
                      const pct = (count / maxR) * 100;
                      const meta = RARITY_LABELS[r];
                      return (
                        <div key={r} className="cur-bar-row">
                          <span style={{ color: meta.color, fontWeight: 600 }}>{meta.name}</span>
                          <div className="cur-bar-track">
                            <div style={{ width: `${pct}%`, background: meta.color }} />
                          </div>
                          <span style={{ fontFamily: 'var(--font-lcd)', fontSize: 19, textAlign: 'right' }}>
                            {count}
                          </span>
                        </div>
                      );
                    })}
                  </section>

                  {/* Channel Health */}
                  <section className="panel-card">
                    <h2 className="section-title">SANTÉ DES CHAÎNES SEED</h2>
                    <div className="cur-checks-grid">
                      {(
                        [
                          ['whitelisted', 'WHITELISTÉES', 'ok'],
                          ['candidate', 'CANDIDATES', ''],
                          ['reserved_collab', 'RÉSERVÉES COLLAB', 'warn'],
                          ['blacklisted', 'BLACKLISTÉES', 'bad'],
                        ] as const
                      ).map(([key, label, cls]) => (
                        <div key={key} className={`cur-check-tile ${cls}`}>
                          <span className="cur-check-label">{label}</span>
                          <span className="cur-check-val">{stats?.channels_by_status[key] ?? 0}</span>
                        </div>
                      ))}
                    </div>
                    <p className="dim-text" style={{ margin: 0, fontSize: 12.5 }}>
                      Rappel SPEC_V1 : viser un pool équilibré sur les 9 thèmes avant de verrouiller les seuils
                      définitifs de rareté via <code>make calibrate</code>.
                    </p>
                  </section>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      {/* ================= MODAL: AJOUTER UN SHORT ================= */}
      <ModalDialog open={addShortOpen} title="AJOUTER UN SHORT AU CATALOGUE" onClose={() => setAddShortOpen(false)}>
        <form onSubmit={handleAddShortSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div className="cur-field">
            <label htmlFor={addUrlId}>URL YouTube Shorts ou video_id</label>
            <span id={addUrlHintId} className="cur-hint">
              Format : https://www.youtube.com/shorts/RhDK9qe1TWs ou ID de 11 caractères.
            </span>
            <input
              id={addUrlId}
              type="text"
              className="cur-input"
              required
              minLength={11}
              aria-describedby={addUrlHintId}
              data-error={addUrlErrorId}
              value={newShortUrl}
              onChange={(e) => setNewShortUrl(e.target.value)}
              placeholder="https://www.youtube.com/shorts/..."
            />
            <div id={addUrlErrorId} className="cur-error-msg">
              <span role="img" aria-label="Erreur">⚠</span> Entrez une URL YouTube Shorts valide ou un ID de 11 caractères.
            </div>
          </div>

          {extractedNewId && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 8, borderRadius: 8, background: 'var(--panel-deep)', border: '1px solid var(--line)' }}>
              <img
                src={`https://i.ytimg.com/vi/${extractedNewId}/hqdefault.jpg`}
                alt=""
                style={{ width: 48, height: 64, objectFit: 'cover', borderRadius: 4 }}
              />
              <div style={{ fontSize: 12.5 }}>
                <div>
                  ID détecté : <strong style={{ color: 'var(--lcd-green)' }}>{extractedNewId}</strong>
                </div>
                <div className="dim-text">Miniature YouTube chargée automatiquement.</div>
              </div>
            </div>
          )}

          <div className="cur-field">
            <label htmlFor={addTitleId}>Titre propre (J-Card)</label>
            <input
              id={addTitleId}
              type="text"
              className="cur-input"
              required
              minLength={2}
              maxLength={255}
              data-error={addTitleErrorId}
              value={newShortTitle}
              onChange={(e) => setNewShortTitle(e.target.value)}
              placeholder="Ex: MJ WE GOTTA GO"
            />
            <div id={addTitleErrorId} className="cur-error-msg">
              <span role="img" aria-label="Erreur">⚠</span> Saisissez un titre d’au moins 2 caractères.
            </div>
          </div>

          <div className="cur-field">
            <label htmlFor={addChannelTitleId}>Nom du créateur / chaîne</label>
            <input
              id={addChannelTitleId}
              type="text"
              className="cur-input"
              required
              minLength={1}
              data-error={addChannelTitleErrorId}
              value={newShortChannel}
              onChange={(e) => setNewShortChannel(e.target.value)}
              placeholder="Ex: @SidequestTre"
            />
            <div id={addChannelTitleErrorId} className="cur-error-msg">
              <span role="img" aria-label="Erreur">⚠</span> Le nom de la chaîne créateur est requis.
            </div>
          </div>

          <div className="cur-form-grid">
            <div className="cur-field">
              <label htmlFor="add-short-theme">Thème</label>
              <select
                id="add-short-theme"
                className="cur-select"
                value={newShortTheme}
                onChange={(e) => setNewShortTheme(e.target.value)}
              >
                {THEME_KEYS.map((tk) => (
                  <option key={tk} value={tk}>
                    {ARCHETYPE_META[tk].name}
                  </option>
                ))}
              </select>
            </div>

            <div className="cur-field">
              <label htmlFor="add-short-tag">Tag éditorial</label>
              <select
                id="add-short-tag"
                className="cur-select"
                value={newShortTag}
                onChange={(e) => setNewShortTag(e.target.value)}
              >
                <option value="">Aucun</option>
                {AUTHORIZED_TAGS.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </div>

            <div className="cur-field">
              <label htmlFor="add-short-status">Statut initial</label>
              <select
                id="add-short-status"
                className="cur-select"
                value={newShortStatus}
                onChange={(e) =>
                  setNewShortStatus(e.target.value as 'pending_review' | 'ready_to_publish' | 'active')
                }
              >
                <option value="pending_review">À revoir (pending_review)</option>
                <option value="ready_to_publish">Prête · SAS (pour prochain lot)</option>
                <option value="active">Injecter directement dans l’app (active)</option>
              </select>
            </div>

            {newShortStatus === 'ready_to_publish' && (
              <div className="cur-field">
                <label htmlFor="add-short-batch">Lot d’injection</label>
                <select
                  id="add-short-batch"
                  className="cur-select"
                  value={newShortBatchId}
                  onChange={(e) => setNewShortBatchId(e.target.value)}
                >
                  <option value="">SAS libre (sans lot)</option>
                  {draftBatches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="cur-field">
              <label htmlFor="add-short-duration">Durée (sec)</label>
              <input
                id="add-short-duration"
                type="number"
                className="cur-input"
                min={1}
                max={180}
                value={newShortDuration}
                onChange={(e) => setNewShortDuration(e.target.value)}
              />
            </div>

            <div className="cur-field">
              <label htmlFor="add-short-views">Vues estimées</label>
              <input
                id="add-short-views"
                type="number"
                className="cur-input"
                min={0}
                value={newShortViews}
                onChange={(e) => setNewShortViews(e.target.value)}
              />
            </div>

            <div className="cur-field">
              <label htmlFor="add-short-likes">Likes estimés</label>
              <input
                id="add-short-likes"
                type="number"
                className="cur-input"
                min={0}
                value={newShortLikes}
                onChange={(e) => setNewShortLikes(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 4 }}>
            <button type="button" className="cur-btn" onClick={() => setAddShortOpen(false)}>
              ANNULER
            </button>
            <button type="submit" className="cur-btn approve" disabled={busyAction}>
              AJOUTER LE SHORT
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* ================= MODAL: AJOUTER UNE CHAÎNE ================= */}
      <ModalDialog open={addChannelOpen} title="AJOUTER UNE CHAÎNE SEED" onClose={() => setAddChannelOpen(false)}>
        <form onSubmit={handleAddChannelSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div className="cur-field">
            <label htmlFor={chIdInputId}>Channel ID YouTube</label>
            <span id={chIdHintId} className="cur-hint">
              Identifiant commençant par UC… (la playlist UU… est dérivée automatiquement).
            </span>
            <input
              id={chIdInputId}
              type="text"
              className="cur-input"
              required
              minLength={4}
              maxLength={32}
              aria-describedby={chIdHintId}
              data-error={chIdErrorId}
              value={newChId}
              onChange={(e) => setNewChId(e.target.value)}
              placeholder="UCxxxxxxxxxxxxxxxxxxxxxx"
            />
            <div id={chIdErrorId} className="cur-error-msg">
              <span role="img" aria-label="Erreur">⚠</span> Saisissez un identifiant de chaîne valide (4 à 32 caractères).
            </div>
          </div>

          <div className="cur-field">
            <label htmlFor={chNameInputId}>Nom de la chaîne</label>
            <input
              id={chNameInputId}
              type="text"
              className="cur-input"
              required
              minLength={1}
              data-error={chNameErrorId}
              value={newChTitle}
              onChange={(e) => setNewChTitle(e.target.value)}
              placeholder="Ex: Veritasium"
            />
            <div id={chNameErrorId} className="cur-error-msg">
              <span role="img" aria-label="Erreur">⚠</span> Le nom de la chaîne est obligatoire.
            </div>
          </div>

          <div className="cur-form-grid">
            <div className="cur-field">
              <label htmlFor="add-ch-theme">Thème par défaut</label>
              <select
                id="add-ch-theme"
                className="cur-select"
                value={newChTheme}
                onChange={(e) => setNewChTheme(e.target.value)}
              >
                {THEME_KEYS.map((tk) => (
                  <option key={tk} value={tk}>
                    {ARCHETYPE_META[tk].name}
                  </option>
                ))}
              </select>
            </div>

            <div className="cur-field">
              <label htmlFor="add-ch-status">Statut</label>
              <select
                id="add-ch-status"
                className="cur-select"
                value={newChStatus}
                onChange={(e) => setNewChStatus(e.target.value as ChannelStatusCode)}
              >
                <option value="whitelisted">Whitelistée</option>
                <option value="candidate">Candidate</option>
                <option value="reserved_collab">Réservée Collab</option>
                <option value="blacklisted">Blacklistée</option>
              </select>
            </div>
          </div>

          <div className="cur-field">
            <label htmlFor="add-ch-notes">Notes éditoriales</label>
            <textarea
              id="add-ch-notes"
              className="cur-textarea"
              value={newChNotes}
              onChange={(e) => setNewChNotes(e.target.value)}
              placeholder="Originalité, style, réserve collab…"
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="cur-btn" onClick={() => setAddChannelOpen(false)}>
              ANNULER
            </button>
            <button type="submit" className="cur-btn approve" disabled={busyAction}>
              ENREGISTRER
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* ================= MODAL: CRÉER / ÉDITER UN LOT D'INJECTION ================= */}
      <ModalDialog
        open={batchModalOpen}
        title={editingBatchId ? 'MODIFIER LE LOT D’INJECTION' : 'NOUVEAU LOT D’INJECTION'}
        onClose={() => setBatchModalOpen(false)}
      >
        <form onSubmit={handleSaveBatch} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
          <div className="cur-field">
            <label htmlFor={batchNameId}>Nom du lot / Drop</label>
            <input
              id={batchNameId}
              type="text"
              className="cur-input"
              required
              minLength={2}
              maxLength={128}
              data-error={batchNameErrorId}
              value={batchNameInput}
              onChange={(e) => setBatchNameInput(e.target.value)}
              placeholder="Ex: Drop #02 — Spécial Gaming & Humour"
            />
            <div id={batchNameErrorId} className="cur-error-msg">
              <span role="img" aria-label="Erreur">⚠</span> Le nom du lot doit contenir au moins 2 caractères.
            </div>
          </div>

          <div className="cur-field">
            <label htmlFor="batch-theme-focus">Thème principal (optionnel)</label>
            <select
              id="batch-theme-focus"
              className="cur-select"
              value={batchThemeInput}
              onChange={(e) => setBatchThemeInput(e.target.value)}
            >
              <option value="all">Multi-thèmes (vague globale)</option>
              {THEME_KEYS.map((tk) => (
                <option key={tk} value={tk}>
                  Focus : {ARCHETYPE_META[tk].name}
                </option>
              ))}
            </select>
          </div>

          <div className="cur-field">
            <label htmlFor="batch-desc">Notes internes</label>
            <textarea
              id="batch-desc"
              className="cur-textarea"
              value={batchDescInput}
              onChange={(e) => setBatchDescInput(e.target.value)}
              placeholder="Objectif du lot, date visée, créateurs mis en avant…"
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={batchNotifyInput}
              onChange={(e) => setBatchNotifyInput(e.target.checked)}
              style={{ width: 18, height: 18, accentColor: '#a8f07a' }}
            />
            <span>Notifier les joueurs dans l’app au moment de la publication</span>
          </label>

          {batchNotifyInput && (
            <>
              <div className="cur-field">
                <label htmlFor="batch-notif-title">Titre de la notification joueur</label>
                <input
                  id="batch-notif-title"
                  type="text"
                  className="cur-input"
                  maxLength={140}
                  value={batchNotifTitleInput}
                  onChange={(e) => setBatchNotifTitleInput(e.target.value)}
                  placeholder="Ex: Nouvelles cassettes en rayon !"
                />
              </div>
              <div className="cur-field">
                <label htmlFor="batch-notif-body">Message de la notification (laisser vide = auto)</label>
                <textarea
                  id="batch-notif-body"
                  className="cur-textarea"
                  value={batchNotifBodyInput}
                  onChange={(e) => setBatchNotifBodyInput(e.target.value)}
                  placeholder="Ex: 20 nouveaux Shorts Gaming & Humour viennent d’arriver dans les boosters !"
                />
              </div>
            </>
          )}

          {!editingBatchId && (stats?.unassigned_ready_count ?? 0) > 0 && (
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={batchPullUnassignedInput}
                onChange={(e) => setBatchPullUnassignedInput(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: '#4cc9f0' }}
              />
              <span>
                Inclure immédiatement les {stats?.unassigned_ready_count} vidéo(s) déjà en SAS libre
              </span>
            </label>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="cur-btn" onClick={() => setBatchModalOpen(false)}>
              ANNULER
            </button>
            <button type="submit" className="cur-btn stage" disabled={busyAction}>
              {editingBatchId ? 'ENREGISTRER' : 'CRÉER LE LOT'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* ================= MODAL: CONFIRMER PUBLICATION DU LOT ================= */}
      <ModalDialog
        open={Boolean(publishConfirmBatch)}
        title="CONFIRMER L’INJECTION DU LOT DANS L’APP"
        onClose={() => setPublishConfirmBatch(null)}
      >
        {publishConfirmBatch && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p className="dim-text" style={{ margin: 0 }}>
              Vous allez injecter{' '}
              <strong style={{ color: 'var(--lcd-green)' }}>
                {publishConfirmBatch.ready_shorts_count} vidéo(s)
              </strong>{' '}
              du lot <strong>« {publishConfirmBatch.name} »</strong> directement dans le pool actif des boosters.
            </p>
            {publishConfirmBatch.notify_users ? (
              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: 8,
                  background: 'var(--panel-deep)',
                  border: '1px solid #294025',
                  fontSize: 13,
                }}
              >
                <div style={{ color: 'var(--lcd-green)', fontWeight: 600 }}>
                  🔔 Notification in-app envoyée à tous les joueurs :
                </div>
                <div style={{ marginTop: 4 }}>
                  <strong>{publishConfirmBatch.notification_title || `Nouveau drop : ${publishConfirmBatch.name}`}</strong>
                </div>
                <div className="dim-text" style={{ fontSize: 12.5 }}>
                  {publishConfirmBatch.notification_body ||
                    `${publishConfirmBatch.ready_shorts_count} nouvelles cassettes viennent d'être injectées dans les boosters !`}
                </div>
              </div>
            ) : (
              <span className="dim-text" style={{ fontSize: 12.5 }}>
                Publication silencieuse (aucune notification envoyée aux joueurs).
              </span>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="cur-btn"
                autoFocus
                onClick={() => setPublishConfirmBatch(null)}
              >
                ANNULER
              </button>
              <button
                type="button"
                className="cur-btn approve"
                disabled={busyAction}
                onClick={handleConfirmPublishBatch}
              >
                <Rocket size={14} aria-hidden="true" />
                CONFIRMER L’INJECTION
              </button>
            </div>
          </div>
        )}
      </ModalDialog>

      {/* ================= MODAL: RACCOURCIS CLAVIER ================= */}
      <ModalDialog open={shortcutsOpen} title="RACCOURCIS CLAVIER CURATION" onClose={() => setShortcutsOpen(false)}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13.5 }}>
          {(
            [
              ['J / ↓', 'Passer au Short suivant dans la file'],
              ['K / ↑', 'Revenir au Short précédent'],
              ['A', 'Valider le Short actif vers le SAS (prêt à injecter par lot) et avancer'],
              ['R', 'Rejeter le Short actif (avec le motif saisi) et avancer'],
              ['P', 'Lancer ou couper la lecture YouTube 9:16'],
              ['X', 'Cocher / décocher le Short pour une action groupée'],
              ['?', 'Ouvrir cet aide-mémoire'],
            ] as const
          ).map(([k, desc]) => (
            <div
              key={k}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                paddingBottom: 6,
                borderBottom: '1px solid var(--line)',
              }}
            >
              <span className="dim-text">{desc}</span>
              <span className="lcd-chip" style={{ fontSize: 16 }}>
                {k}
              </span>
            </div>
          ))}
        </div>
      </ModalDialog>

      {toast && (
        <div className="cur-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
