/**
 * Indices post-tutoriel affichés une seule fois par compte (Manifeste §16).
 */

export type PostTutoHintId = 'first_duplicate' | 'spools_250';

export const POST_TUTO_HINT_COPY: Record<PostTutoHintId, string> = {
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
