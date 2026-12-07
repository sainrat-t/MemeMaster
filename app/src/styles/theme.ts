/**
 * Gestionnaire de thème racine (`data-theme` sur <html>).
 * Supporte `vhs` (v0 par défaut) et `essai` (test DA village B3 via `?theme=essai` ou toggle `/lab`).
 */

export type AppTheme = 'vhs' | 'essai';

const STORAGE_KEY = 'filmarena_theme';

export function resolveInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'vhs';
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get('theme');
    if (fromQuery === 'essai' || fromQuery === 'vhs') {
      window.sessionStorage.setItem(STORAGE_KEY, fromQuery);
      return fromQuery;
    }
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    if (stored === 'essai' || stored === 'vhs') {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'vhs';
}

export function getActiveTheme(): AppTheme {
  if (typeof document === 'undefined') return 'vhs';
  return document.documentElement.getAttribute('data-theme') === 'essai' ? 'essai' : 'vhs';
}

export function applyAppTheme(theme: AppTheme): void {
  if (typeof document === 'undefined') return;
  document.documentElement.setAttribute('data-theme', theme);
  try {
    window.sessionStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function toggleAppTheme(): AppTheme {
  const next: AppTheme = getActiveTheme() === 'essai' ? 'vhs' : 'essai';
  applyAppTheme(next);
  return next;
}
