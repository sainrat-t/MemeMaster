/**
 * Gestionnaire de thème racine (`data-theme` et `data-moment` sur <html>).
 * Thème officiel par défaut : `village` (DA B3 « Le village pour de vrai » + cassettes toon).
 * Thème rétro conservé : `vhs` (accessible via `?theme=vhs`, `/settings` ou `/lab`).
 */

import type { MomentDuJour } from '../domain/semaine';
import { setCassetteStyle } from '../poc/scene/cassetteStyle.js';
import { setMaterialMode } from '../poc/scene/materialFactory.js';

export type AppTheme = 'village' | 'vhs';

const STORAGE_KEY = 'filmarena_theme';
export const THEME_CHANGE_EVENT = 'filmarena:themechange';

export function normalizeThemeParam(raw: string | null | undefined): AppTheme | null {
  if (!raw) return null;
  const clean = raw.trim().toLowerCase();
  if (clean === 'vhs') return 'vhs';
  if (clean === 'village' || clean === 'essai') return 'village';
  return null;
}

export function syncThreeThemeDefaults(theme: AppTheme): void {
  if (theme === 'village') {
    setMaterialMode('toon');
    setCassetteStyle('toy_vinyl_crisp');
  } else {
    setMaterialMode('pbr');
    setCassetteStyle('retro');
  }
}

export function resolveInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'village';
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = normalizeThemeParam(params.get('theme'));
    if (fromQuery) {
      window.sessionStorage.setItem(STORAGE_KEY, fromQuery);
      return fromQuery;
    }
    const stored = normalizeThemeParam(window.sessionStorage.getItem(STORAGE_KEY));
    if (stored) {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'village';
}

export function getActiveTheme(): AppTheme {
  if (typeof document === 'undefined') return 'village';
  return document.documentElement.getAttribute('data-theme') === 'vhs' ? 'vhs' : 'village';
}

export function applyMomentDuJour(moment: MomentDuJour): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-moment', moment);
}

export function applyAppTheme(theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  syncThreeThemeDefaults(theme);

  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-page').trim();
    if (bg) meta.setAttribute('content', bg);
  }

  try {
    window.sessionStorage.setItem(STORAGE_KEY, theme);
    const url = new URL(window.location.href);
    const qNorm = normalizeThemeParam(url.searchParams.get('theme'));
    if (url.searchParams.has('theme') && qNorm !== theme) {
      url.searchParams.delete('theme');
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // ignore storage/history errors
  }

  try {
    window.dispatchEvent(new CustomEvent<AppTheme>(THEME_CHANGE_EVENT, { detail: theme }));
  } catch {
    // ignore CustomEvent errors
  }
}

export function toggleAppTheme(): AppTheme {
  const next: AppTheme = getActiveTheme() === 'village' ? 'vhs' : 'village';
  applyAppTheme(next);
  return next;
}
