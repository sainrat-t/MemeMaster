import { Capacitor } from '@capacitor/core';

const DEFAULT_PROD_ORIGIN = 'https://filmarena.studiolamarck.fr';

function trimTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

/** True when running inside the native iOS (WKWebView) or Android Capacitor shell. */
export function isNativeCapacitor(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getNativePlatform(): 'ios' | 'android' | 'web' {
  try {
    const p = Capacitor.getPlatform();
    if (p === 'ios' || p === 'android') return p;
    return 'web';
  } catch {
    return 'web';
  }
}

/**
 * Base URL for backend API (`/api/*`), TMDB WebGL proxy (`/tmdb-img/*`), and HTTPS trailer embed relay.
 * - Web/PWA default: `""` (same-origin relative URLs — zero change to Vite dev, Caddy, or Render).
 * - Native iOS/Android default: `VITE_API_BASE_URL` or `https://filmarena.studiolamarck.fr`.
 */
export function getApiBaseUrl(): string {
  if (!isNativeCapacitor()) {
    return '';
  }
  const configured = trimTrailingSlash(import.meta.env?.VITE_API_BASE_URL || '');
  if (configured) return configured;
  return DEFAULT_PROD_ORIGIN;
}

/** Resolves a relative `/api/...`, `/tmdb-img/...`, or `/@...` path against `getApiBaseUrl()`. */
export function resolveApiUrl(path: string): string {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const base = getApiBaseUrl();
  if (!base) return path;
  return path.startsWith('/') ? `${base}${path}` : `${base}/${path}`;
}

/**
 * Public shareable HTTPS origin for social links (`/@pseudo`, `/cinema/rejoindre/CODE`, `/t/CODE`, `/?ref=CODE`).
 * Prevents copying `capacitor://localhost/...` on iOS or `https://localhost/...` on Android.
 */
export function getPublicWebOrigin(): string {
  // En développement dans un navigateur, `.env.local` vise l'appli native et son adresse Wi-Fi vieillit :
  // le lien part de la page elle-même. Depuis localhost, il prend l'adresse du Mac, qu'un téléphone peut ouvrir.
  if (import.meta.env?.DEV && !isNativeCapacitor() && typeof window !== 'undefined') {
    const { protocol, hostname, port, origin } = window.location;
    const lan = (window as { __ADRESSE_WIFI__?: string }).__ADRESSE_WIFI__;
    return hostname === 'localhost' && lan ? `${protocol}//${lan}:${port}` : origin;
  }
  const configured = trimTrailingSlash(
    import.meta.env?.VITE_PUBLIC_WEB_URL || import.meta.env?.VITE_API_BASE_URL || '',
  );
  if (configured) return configured;
  if (isNativeCapacitor()) return DEFAULT_PROD_ORIGIN;
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return DEFAULT_PROD_ORIGIN;
}
