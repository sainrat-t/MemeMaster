import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Gift } from 'lucide-react';
import {
  adminPoolApi,
  type AdminGiftHistoryRow,
  type AdminPlayerRow,
  type AdminPlayersResponse,
} from '../api/adminPoolApi';
import styles from '../pages/AdminPoolPage.module.css';

type GiftScope = 'selected' | 'all_registered' | 'all';

const QUICK_AMOUNTS = [1, 2, 3, 5, 10] as const;

const MESSAGE_PRESETS = [
  'Merci infiniment pour ton aide sur le playtest ! Voici quelques packs bonus pour te remercier.',
  'Petit cadeau de l’équipe pour fêter la mise à jour du cinéma ! Bonne ouverture au guichet.',
  'Merci pour tes retours super précieux cette semaine — file au guichet ouvrir tes packs offerts !',
];

export function AdminGiftsTab({
  onFeedback,
}: {
  onFeedback: (fb: { kind: 'ok' | 'error'; text: string } | null) => void;
}) {
  const [playersData, setPlayersData] = useState<AdminPlayersResponse | null>(null);
  const [history, setHistory] = useState<AdminGiftHistoryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);

  const [search, setSearch] = useState('');
  const [includeGuests, setIncludeGuests] = useState(true);
  const [scope, setScope] = useState<GiftScope>('selected');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const [amount, setAmount] = useState<number>(2);
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(
    async (qOverride?: string, guestsOverride?: boolean) => {
      setLoading(true);
      try {
        const [pRes, hRes] = await Promise.all([
          adminPoolApi.listPlayers({
            q: (qOverride ?? search).trim() || undefined,
            include_guests: guestsOverride ?? includeGuests,
            limit: 200,
          }),
          adminPoolApi.listGiftHistory(25),
        ]);
        setPlayersData(pRes);
        setHistory(hRes);
      } catch (err) {
        onFeedback({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Impossible de charger les joueurs.',
        });
      } finally {
        setLoading(false);
      }
    },
    [includeGuests, onFeedback, search],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const players: AdminPlayerRow[] = useMemo(() => playersData?.players ?? [], [playersData]);

  const togglePlayer = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds(new Set(players.map((p) => p.id)));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
  };

  const defaultTitle = useMemo(() => {
    const n = Math.max(1, Math.min(50, Math.floor(amount || 1)));
    const plural = n > 1 ? 's' : '';
    return `+${n} pack${plural} bonus offert${plural} !`;
  }, [amount]);

  const effectiveTitle = title.trim() || defaultTitle;

  const targetCount = useMemo(() => {
    if (scope === 'selected') return selectedIds.size;
    if (scope === 'all_registered') return playersData?.registered_players ?? 0;
    return playersData?.total_players ?? 0;
  }, [scope, selectedIds.size, playersData]);

  const canSend =
    !sending &&
    amount >= 1 &&
    amount <= 50 &&
    message.trim().length > 0 &&
    targetCount > 0;

  const handleSendGift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSend) return;
    setSending(true);
    onFeedback(null);
    try {
      const res = await adminPoolApi.grantBonusBoosters({
        scope,
        user_ids: scope === 'selected' ? Array.from(selectedIds) : [],
        amount,
        title: title.trim() || undefined,
        message: message.trim(),
      });
      onFeedback({
        kind: 'ok',
        text: `Cadeau envoyé : +${res.amount_per_player} pack(s) bonus offerts à ${res.granted_count} joueur(s) (${res.total_boosters_granted} packs au total).`,
      });
      setMessage('');
      setTitle('');
      if (scope === 'selected') setSelectedIds(new Set());
      await loadData();
    } catch (err) {
      onFeedback({
        kind: 'error',
        text: err instanceof Error ? err.message : 'Erreur lors de l’envoi du cadeau.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <form className={styles.panel} onSubmit={handleSendGift}>
        <h2 className={styles.panelTitle}>Offrir des boosters bonus aux joueurs</h2>
        <p className={styles.subtitle} style={{ marginBottom: 14 }}>
          Crédite instantanément des packs bonus et affiche ton message personnalisé dans la navigation du joueur (avec accès direct au guichet).
        </p>

        {/* 1. Destinataires */}
        <div className={styles.row} style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`${styles.tabBtn} ${scope === 'selected' ? styles.tabBtnActive : ''}`}
            onClick={() => setScope('selected')}
          >
            Joueurs sélectionnés ({selectedIds.size})
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${scope === 'all_registered' ? styles.tabBtnActive : ''}`}
            onClick={() => setScope('all_registered')}
          >
            Tous les inscrits ({playersData?.registered_players ?? '…'})
          </button>
          <button
            type="button"
            className={`${styles.tabBtn} ${scope === 'all' ? styles.tabBtnActive : ''}`}
            onClick={() => setScope('all')}
          >
            Tous les joueurs, invités inclus ({playersData?.total_players ?? '…'})
          </button>
        </div>

        {/* 2. Nombre de boosters */}
        <div className={styles.row} style={{ marginBottom: 14, alignItems: 'center' }}>
          <label className={styles.field} style={{ width: 140 }}>
            <span>Boosters bonus / joueur</span>
            <input
              type="number"
              min={1}
              max={50}
              className={styles.input}
              value={amount}
              onChange={(e) => {
                const v = Number(e.target.value);
                setAmount(Number.isFinite(v) ? Math.max(1, Math.min(50, Math.floor(v))) : 1);
              }}
            />
          </label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', paddingTop: 14 }}>
            {QUICK_AMOUNTS.map((n) => (
              <button
                key={n}
                type="button"
                className={`${styles.tabBtn} ${amount === n ? styles.tabBtnActive : ''}`}
                onClick={() => setAmount(n)}
              >
                +{n}
              </button>
            ))}
          </div>
          <label className={styles.field} style={{ flex: 1, minWidth: 220 }}>
            <span>Titre du bandeau (optionnel)</span>
            <input
              type="text"
              maxLength={120}
              className={styles.input}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={defaultTitle}
            />
          </label>
        </div>

        {/* 3. Message personnalisé écrit à la main */}
        <label className={styles.field} style={{ marginBottom: 10 }}>
          <span>Ton message aux joueurs ({message.trim().length}/500)</span>
          <textarea
            className={styles.textarea}
            style={{ minHeight: 84, fontFamily: 'var(--font-body, inherit)' }}
            maxLength={500}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ex : Merci pour ton super retour sur le playtest ! File au guichet ouvrir tes packs bonus."
          />
        </label>

        <div className={styles.row} style={{ marginBottom: 16 }}>
          {MESSAGE_PRESETS.map((preset, idx) => (
            <button
              key={idx}
              type="button"
              className={styles.btn}
              style={{ fontSize: 11.5 }}
              onClick={() => setMessage(preset)}
            >
              Idée #{idx + 1}
            </button>
          ))}
        </div>

        {/* 4. Aperçu live du bandeau tel que le joueur le verra */}
        <div
          style={{
            marginBottom: 16,
            padding: 12,
            borderRadius: 12,
            border: '1px dashed var(--line)',
            background: 'var(--panel-deep)',
          }}
        >
          <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Aperçu dans la navigation du joueur
          </div>
          <div
            style={{
              maxWidth: 410,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '10px 12px',
              borderRadius: 'var(--radius-m, 16px)',
              background: 'var(--bobines-bg)',
              border: '2px solid var(--brass)',
              color: 'var(--ink)',
            }}
          >
            <span
              style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: 'var(--velvet-mid)',
                border: '2px solid var(--brass)',
                color: 'var(--brass-light)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 'none',
              }}
            >
              <Gift size={16} />
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--velvet-mid)' }}>
                {effectiveTitle}
              </div>
              <div style={{ fontSize: 12.5, lineHeight: 1.3, whiteSpace: 'pre-wrap' }}>
                {message.trim() || 'Ton petit message personnalisé apparaîtra ici…'}
              </div>
            </div>
            <span
              style={{
                padding: '6px 10px',
                borderRadius: 999,
                background: 'var(--btn-primary-bg)',
                color: 'var(--btn-primary-ink)',
                fontSize: 11,
                fontWeight: 700,
              }}
            >
              OUVRIR
            </span>
          </div>
        </div>

        <div className={styles.row}>
          <button
            type="submit"
            disabled={!canSend}
            className={`${styles.btn} ${styles.btnPrimary}`}
          >
            {sending
              ? 'Envoi en cours…'
              : `Offrir +${amount} pack${amount > 1 ? 's' : ''} à ${targetCount} joueur${targetCount > 1 ? 's' : ''}`}
          </button>
          <button
            type="button"
            className={styles.btn}
            disabled={loading}
            onClick={() => void loadData()}
          >
            {loading ? 'Chargement…' : 'Rafraîchir la liste'}
          </button>
        </div>
      </form>

      {/* Tableau de sélection des joueurs */}
      {scope === 'selected' && (
        <section className={styles.panel}>
          <div className={styles.row} style={{ justifyContent: 'space-between', marginBottom: 12 }}>
            <h3 className={styles.panelTitle} style={{ margin: 0 }}>
              Choisir les joueurs ({players.length} affichés · {selectedIds.size} sélectionné{selectedIds.size > 1 ? 's' : ''})
            </h3>
            <div className={styles.row}>
              <input
                type="search"
                className={styles.input}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void loadData(e.currentTarget.value, includeGuests);
                  }
                }}
                placeholder="Pseudo, email ou ID…"
              />
              <button
                type="button"
                className={styles.btn}
                onClick={() => void loadData(search, includeGuests)}
              >
                Rechercher
              </button>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
                <input
                  type="checkbox"
                  checked={includeGuests}
                  onChange={(e) => {
                    setIncludeGuests(e.target.checked);
                    void loadData(search, e.target.checked);
                  }}
                />
                Inclure invités
              </label>
              <button type="button" className={styles.btn} onClick={selectAllVisible}>
                Tout cocher
              </button>
              <button type="button" className={styles.btn} onClick={clearSelection}>
                Vider
              </button>
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th style={{ width: 34 }} />
                  <th>Joueur</th>
                  <th>Statut</th>
                  <th>Packs bonus</th>
                  <th>Recharges</th>
                  <th>Bobines</th>
                  <th>Dernière activité</th>
                </tr>
              </thead>
              <tbody>
                {players.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ color: 'var(--dim)', textAlign: 'center', padding: 16 }}>
                      Aucun joueur trouvé.
                    </td>
                  </tr>
                ) : (
                  players.map((p) => {
                    const checked = selectedIds.has(p.id);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => togglePlayer(p.id)}
                        style={{ cursor: 'pointer', opacity: checked ? 1 : 0.92 }}
                      >
                        <td>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePlayer(p.id)}
                            onClick={(e) => e.stopPropagation()}
                            aria-label={`Sélectionner ${p.username || p.id}`}
                          />
                        </td>
                        <td>
                          <strong>{p.username || `Invité #${p.id.slice(0, 6)}`}</strong>
                          {p.email && (
                            <div style={{ fontSize: 11.5, color: 'var(--dim)' }}>{p.email}</div>
                          )}
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {p.is_guest ? 'Invité' : 'Inscrit'}
                          {p.role === 'admin' ? ' · Admin' : ''}
                        </td>
                        <td>
                          <strong>{p.bonus_boosters}</strong>
                        </td>
                        <td>{p.booster_charges}</td>
                        <td>{p.shards_balance}</td>
                        <td style={{ fontSize: 12, color: 'var(--dim)' }}>
                          {p.last_seen_at
                            ? new Date(p.last_seen_at).toLocaleString('fr-FR')
                            : p.created_at
                              ? new Date(p.created_at).toLocaleString('fr-FR')
                              : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Historique des cadeaux envoyés */}
      <section className={styles.panel}>
        <h3 className={styles.panelTitle}>Historique des boosters offerts ({history.length})</h3>
        {history.length === 0 ? (
          <p className={styles.subtitle}>Aucun cadeau envoyé pour le moment.</p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Cible</th>
                  <th>Boosters</th>
                  <th>Message envoyé</th>
                  <th>Par</th>
                </tr>
              </thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
                      {h.created_at ? new Date(h.created_at).toLocaleString('fr-FR') : '—'}
                    </td>
                    <td style={{ fontSize: 12 }}>
                      <strong>{h.recipients_count} joueur{h.recipients_count > 1 ? 's' : ''}</strong>
                      {h.recipient_labels.length > 0 && (
                        <div style={{ color: 'var(--dim)', fontSize: 11.5 }}>
                          {h.recipient_labels.slice(0, 5).join(', ')}
                          {h.recipients_count > 5 ? ` +${h.recipients_count - 5}` : ''}
                        </div>
                      )}
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <strong>+{h.amount}</strong> / joueur ({h.total_boosters_granted} total)
                    </td>
                    <td style={{ fontSize: 12.5 }}>
                      {h.title && <div style={{ fontWeight: 700 }}>{h.title}</div>}
                      <div>{h.message}</div>
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--dim)' }}>{h.actor}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
