/**
 * Lightweight front-end analytics helper for Tutorial v2 & J0 funnel (Manifeste §16.7).
 * Buffers events in memory and emits a `mm:analytics` CustomEvent on `window` so an
 * external SDK or backend ingestion endpoint can be plugged in later without touching callers.
 */

export type AnalyticsEventName =
  | 'tuto_step_view'
  | 'tuto_pause_view'
  | 'tuto_play_step'
  | 'tuto_skip'
  | 'tuto_pack2_theme'
  | 'tuto_complete'
  | 'push_optin'
  | 'account_created';

export interface AnalyticsRecord {
  event: AnalyticsEventName;
  props: Record<string, unknown>;
  timestamp: string;
}

const buffer: AnalyticsRecord[] = [];
const MAX_BUFFER = 200;

export function trackEvent(event: AnalyticsEventName, props: Record<string, unknown> = {}): void {
  const record: AnalyticsRecord = {
    event,
    props,
    timestamp: new Date().toISOString(),
  };
  buffer.push(record);
  if (buffer.length > MAX_BUFFER) {
    buffer.shift();
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('mm:analytics', { detail: record }));
    const w = window as Window & { __mmAnalytics?: AnalyticsRecord[] };
    w.__mmAnalytics = buffer;
  }

  if ((import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV) {
    // eslint-disable-next-line no-console
    console.debug('[analytics]', event, props);
  }
}

export function getTrackedEvents(): readonly AnalyticsRecord[] {
  return buffer;
}
