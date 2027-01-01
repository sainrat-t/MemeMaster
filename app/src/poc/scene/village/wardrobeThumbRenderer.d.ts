export type WardrobeThumbCategory = 'tenue' | 'chapeau' | 'accessoire';

export function getWardrobeThumbUrl(
  category: WardrobeThumbCategory,
  itemId: string | null | undefined,
): string | null;
