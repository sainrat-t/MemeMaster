import type { UserCard } from '../api/types';

export interface BoxLastCopyWarning {
  slug: string;
  name: string;
  position: string;
  owned: number;
  counted: number;
  nextOwned: number;
  line: string;
}

/**
 * Brief §3.5: Show a non-blocking last-copy notice before recycle or swap confirmation
 * when the card is the player's last non-recycled copy of a track in a pinned or completed box.
 */
export function getLastCopyBoxWarnings(
  card: UserCard | null | undefined,
  copiesOfVideo: number,
): BoxLastCopyWarning[] {
  if (!card || copiesOfVideo > 1) return [];
  const tracks = card.box_tracks || [];
  return tracks
    .filter((t) => (t.pinned || t.completed) && t.position !== 'BONUS')
    .map((t) => {
      const nextOwned = Math.max(0, t.owned - 1);
      return {
        slug: t.slug,
        name: t.name,
        position: t.position,
        owned: t.owned,
        counted: t.counted,
        nextOwned,
        line: `LAST COPY · ${t.position} OF ${t.name} · ${t.owned}/${t.counted} → ${nextOwned}/${t.counted}`,
      };
    });
}
