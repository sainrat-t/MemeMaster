import React, { useMemo } from 'react';
import { STICKER_FAMILIES, type StickerFamilyMeta } from '../poc/cinemaMeta.js';
import { drawGameSticker } from '../poc/scene/GameStickerArt.js';

const stickerDataUrlCache = new Map<string, string | null>();

function renderStickerDataUrl(code: string, paramName?: string | null): string | null {
  if (typeof document === 'undefined' || !code) return null;
  const cacheKey = `${code}::${paramName || ''}`;
  if (stickerDataUrlCache.has(cacheKey)) {
    return stickerDataUrlCache.get(cacheKey) ?? null;
  }

  try {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, 320, 240);
    ctx.save();
    ctx.translate(160, 120);
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    const drawn = drawGameSticker(ctx, code, null, paramName ? { name: paramName } : null);
    ctx.restore();

    const url = drawn ? canvas.toDataURL('image/png') : null;
    stickerDataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    stickerDataUrlCache.set(cacheKey, null);
    return null;
  }
}

export interface GameStickerBadgeProps {
  code: string;
  paramName?: string | null;
  family?: string | null;
  size?: 'sm' | 'md' | 'lg';
  alt?: string;
  className?: string;
}

const SIZE_PX: Record<'sm' | 'md' | 'lg', { width: number; height: number }> = {
  sm: { width: 44, height: 33 },
  md: { width: 62, height: 46 },
  lg: { width: 76, height: 56 },
};

export function GameStickerBadge({
  code,
  paramName,
  family,
  size = 'md',
  alt = '',
  className,
}: GameStickerBadgeProps) {
  const dataUrl = useMemo(() => renderStickerDataUrl(code, paramName), [code, paramName]);
  const dims = SIZE_PX[size];

  if (dataUrl) {
    return (
      <img
        src={dataUrl}
        alt={alt}
        width={dims.width}
        height={dims.height}
        className={className}
        draggable={false}
        style={{
          width: dims.width,
          height: dims.height,
          objectFit: 'contain',
          display: 'block',
          flex: 'none',
          filter: 'drop-shadow(0 3px 5px rgba(0, 0, 0, 0.28))',
        }}
      />
    );
  }

  const fam = (family || 'acquis') as StickerFamilyMeta['id'];
  const iconSvg = STICKER_FAMILIES[fam]?.iconSvg || STICKER_FAMILIES.acquis.iconSvg;
  return (
    <span
      className={className}
      aria-hidden={alt ? undefined : true}
      style={{
        width: Math.round(dims.width * 0.65),
        height: Math.round(dims.height * 0.52),
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--accent)',
        flex: 'none',
      }}
      dangerouslySetInnerHTML={{ __html: iconSvg }}
    />
  );
}
