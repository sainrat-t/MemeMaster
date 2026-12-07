/**
 * One-time post-tutorial discovery hints (Manifeste §16.6).
 * Persisted in localStorage per account ID so each bubble appears at most once per account.
 */

export type PostTutoHintId = 'day_one' | 'first_duplicate' | 'spools_250';

export const POST_TUTO_HINT_COPY: Record<PostTutoHintId, string> = {
  day_one: 'Tirage fondateur : réservé aux premiers joueurs.',
  first_duplicate: 'Tu l’as en doublon ? Recycle-le en Bobines ou propose un échange.',
  spools_250: '250 Bobines : de quoi ouvrir un pack en boutique.',
};

function storageKey(userId: string, hintId: PostTutoHintId): string {
  return `mm_hint_v2_${userId}_${hintId}`;
}

export function hasSeenPostTutoHint(userId: string | undefined, hintId: PostTutoHintId): boolean {
  if (!userId) return true;
  try {
    return window.localStorage.getItem(storageKey(userId, hintId)) === '1';
  } catch {
    return false;
  }
}

export function markPostTutoHintSeen(userId: string | undefined, hintId: PostTutoHintId): void {
  if (!userId) return;
  try {
    window.localStorage.setItem(storageKey(userId, hintId), '1');
  } catch {
    // ignore storage quota errors
  }
}
