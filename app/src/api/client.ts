import { Preferences } from '@capacitor/preferences';
import { isNativeCapacitor, resolveApiUrl } from '../native/runtime';

const ACCESS_KEY = 'mm_access_token';
const REFRESH_KEY = 'mm_refresh_token';

function readLocalStorageSafe(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocalStorageSafe(key: string, value: string | null): void {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, value);
    }
  } catch {
    // ignore WebView quota / private mode errors
  }
}

let memoryAccess: string | null = readLocalStorageSafe(ACCESS_KEY);
let memoryRefresh: string | null = readLocalStorageSafe(REFRESH_KEY);

/**
 * Hydrates JWT tokens from native storage (`UserDefaults` on iOS / `SharedPreferences` on Android)
 * before React mounts so iOS `WKWebView` localStorage eviction never logs the player out.
 */
export async function hydrateStoredTokens(): Promise<void> {
  if (!isNativeCapacitor()) {
    memoryAccess = readLocalStorageSafe(ACCESS_KEY);
    memoryRefresh = readLocalStorageSafe(REFRESH_KEY);
    return;
  }
  try {
    const [accRes, refRes] = await Promise.all([
      Preferences.get({ key: ACCESS_KEY }),
      Preferences.get({ key: REFRESH_KEY }),
    ]);
    const nativeAccess = accRes.value ?? null;
    const nativeRefresh = refRes.value ?? null;

    if (nativeAccess || nativeRefresh) {
      memoryAccess = nativeAccess;
      memoryRefresh = nativeRefresh;
      writeLocalStorageSafe(ACCESS_KEY, nativeAccess);
      writeLocalStorageSafe(REFRESH_KEY, nativeRefresh);
    } else if (memoryAccess || memoryRefresh) {
      // One-time migration from WebView localStorage -> native Preferences
      await Promise.all([
        memoryAccess ? Preferences.set({ key: ACCESS_KEY, value: memoryAccess }) : Promise.resolve(),
        memoryRefresh ? Preferences.set({ key: REFRESH_KEY, value: memoryRefresh }) : Promise.resolve(),
      ]);
    }
  } catch {
    // Fallback to in-memory / localStorage tokens
  }
}

export function getStoredTokens() {
  const access = memoryAccess ?? readLocalStorageSafe(ACCESS_KEY);
  const refresh = memoryRefresh ?? readLocalStorageSafe(REFRESH_KEY);
  memoryAccess = access;
  memoryRefresh = refresh;
  return { access, refresh };
}

export function setStoredTokens(access: string, refresh: string) {
  memoryAccess = access;
  memoryRefresh = refresh;
  writeLocalStorageSafe(ACCESS_KEY, access);
  writeLocalStorageSafe(REFRESH_KEY, refresh);
  if (isNativeCapacitor()) {
    void Promise.all([
      Preferences.set({ key: ACCESS_KEY, value: access }),
      Preferences.set({ key: REFRESH_KEY, value: refresh }),
    ]).catch(() => {});
  }
}

export function clearStoredTokens() {
  memoryAccess = null;
  memoryRefresh = null;
  writeLocalStorageSafe(ACCESS_KEY, null);
  writeLocalStorageSafe(REFRESH_KEY, null);
  if (isNativeCapacitor()) {
    void Promise.all([
      Preferences.remove({ key: ACCESS_KEY }),
      Preferences.remove({ key: REFRESH_KEY }),
    ]).catch(() => {});
  }
}

export class ApiError extends Error {
  status: number;
  detail: string;
  data?: unknown;
  constructor(status: number, detail: string, data?: unknown) {
    super(detail);
    this.status = status;
    this.detail = detail;
    this.data = data;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function tryRefreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const { refresh } = getStoredTokens();
      const res = await fetch(resolveApiUrl('/api/auth/refresh'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(refresh ? { refresh_token: refresh } : {}),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data.access_token && data.refresh_token) {
        setStoredTokens(data.access_token, data.refresh_token);
      }
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { skipAuthRefresh?: boolean } = {},
): Promise<T> {
  const { skipAuthRefresh, ...init } = options;
  const headers = new Headers(init.headers || {});
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  const { access } = getStoredTokens();
  if (access && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${access}`);
  }

  const targetUrl = resolveApiUrl(path);
  let res = await fetch(targetUrl, { ...init, headers, credentials: 'include' });

  if (res.status === 401 && !skipAuthRefresh && !path.startsWith('/api/auth/refresh')) {
    const refreshed = await tryRefreshSession();
    if (refreshed) {
      const { access: nextAccess } = getStoredTokens();
      if (nextAccess) headers.set('Authorization', `Bearer ${nextAccess}`);
      res = await fetch(targetUrl, { ...init, headers, credentials: 'include' });
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (path.startsWith('/api/') && contentType.includes('text/html')) {
    throw new ApiError(404, 'API non disponible (mode hors-ligne / SPA statique)');
  }

  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }

  if (!res.ok) {
    const rawDetail =
      typeof json === 'object' && json !== null && 'detail' in json
        ? (json as { detail: unknown }).detail
        : null;
    if (typeof rawDetail === 'object' && rawDetail !== null) {
      const msg =
        'message' in rawDetail && typeof (rawDetail as { message?: unknown }).message === 'string'
          ? String((rawDetail as { message: string }).message)
          : `HTTP ${res.status}`;
      throw new ApiError(res.status, msg, rawDetail);
    }
    const detail = rawDetail != null ? String(rawDetail) : `HTTP ${res.status}`;
    throw new ApiError(res.status, detail);
  }

  return json as T;
}
