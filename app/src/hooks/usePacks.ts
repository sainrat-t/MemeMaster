import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';

const pad2 = (n: number) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

/** Format compact pour les jauges : `2h14` (>= 1 h) ou `42:18` (< 1 h). */
export function formatRechargeCourt(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  if (s >= 3600) {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    return `${h}h${pad2(m)}`;
  }
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${pad2(m)}:${pad2(sec)}`;
}

/** Format lisible en français pour aria-label / toast : `2 h 14` ou `14 min`. */
export function formatRechargeLisible(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) {
    return m > 0 ? `${h} h ${pad2(m)}` : `${h} h`;
  }
  if (m > 0) {
    return `${m} min ${pad2(sec)} s`;
  }
  return `${sec} s`;
}

/**
 * Hook métier des packs disponibles au guichet (règle 6 B3, Manifeste §6.1).
 * Expose la progression temps réel (0 → 1) vers le prochain pack gratuit (cadence 3 h, stock max 2)
 * et déclenche automatiquement une synchronisation serveur lorsque le compteur atteint 0.
 */
export function usePacks() {
  const { user, boosterStatus, boosterStatusAt, config, refreshAll } = useApp();

  const charges = boosterStatus?.booster_charges ?? user?.booster_charges ?? 0;
  const maxCharges =
    boosterStatus?.max_charges ?? Number(config.economy?.booster_max_charges ?? 2);
  const intervalHeures =
    boosterStatus?.recharge_interval_hours ?? Number(config.economy?.booster_recharge_hours ?? 3);
  const baseNextSec = boosterStatus?.next_recharge_in_seconds ?? 0;
  const estPlein = charges >= maxCharges;
  const enRecharge = Boolean(boosterStatus && !estPlein && baseNextSec > 0);

  const [now, setNow] = useState(() => Date.now());
  const syncedCycleRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enRecharge) return;
    setNow(Date.now());
    const id = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [enRecharge, boosterStatusAt]);

  const elapsedSec = enRecharge ? Math.max(0, (now - boosterStatusAt) / 1000) : 0;
  const exactRestantSec = estPlein ? 0 : Math.max(0, baseNextSec - elapsedSec);

  // Dès qu'un cycle de recharge arrive à 0 s localement, on rafraîchit le statut serveur 1 seule fois.
  useEffect(() => {
    if (!enRecharge || exactRestantSec > 0) return;
    if (syncedCycleRef.current === boosterStatusAt) return;
    syncedCycleRef.current = boosterStatusAt;
    void refreshAll();
  }, [enRecharge, exactRestantSec, boosterStatusAt, refreshAll]);

  return useMemo(() => {
    const bonus = boosterStatus?.bonus_boosters ?? user?.bonus_boosters ?? 0;
    const fragments = boosterStatus?.booster_fragments ?? user?.booster_fragments ?? 0;
    const fragmentsRequis = boosterStatus?.fragments_per_booster ?? 5;
    const disponibles = charges + bonus;
    const intervalSec = Math.max(1, intervalHeures * 3600);
    const restantSec = estPlein ? 0 : Math.ceil(exactRestantSec);
    const progression = estPlein
      ? 1
      : boosterStatus && baseNextSec > 0
        ? Math.min(1, Math.max(0, 1 - exactRestantSec / intervalSec))
        : 0;
    const countdownCourt = estPlein ? 'PRÊT' : formatRechargeCourt(restantSec);
    const countdownLibelle = estPlein ? 'Stock plein' : formatRechargeLisible(restantSec);

    const labelBouton = estPlein
      ? `OPEN · ${charges}/${maxCharges} packs gratuits prêts${bonus > 0 ? ` (+${bonus} bonus)` : ''}`
      : `OPEN · ${charges}/${maxCharges}${bonus > 0 ? ` (+${bonus} bonus)` : ''} · prochain pack gratuit dans ${countdownLibelle}`;

    return {
      charges,
      maxCharges,
      bonus,
      disponibles,
      fragments,
      fragmentsRequis,
      intervalHeures,
      estPlein,
      enRecharge,
      prochaineRechargeSec: restantSec,
      progression,
      countdownCourt,
      countdownLibelle,
      labelBouton,
      actualiser: refreshAll,
    };
  }, [
    user,
    boosterStatus,
    charges,
    maxCharges,
    intervalHeures,
    baseNextSec,
    estPlein,
    enRecharge,
    exactRestantSec,
    refreshAll,
  ]);
}
