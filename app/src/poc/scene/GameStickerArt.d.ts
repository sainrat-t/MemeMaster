export function drawGameSticker(
  ctx: CanvasRenderingContext2D,
  stickerId: string,
  animState?: unknown,
  meta?: { name?: string | null; paramValue?: string | null; param_value?: string | null } | null,
): boolean;

export function traceGameStickerFxSilhouette(
  ctx: CanvasRenderingContext2D,
  id: string,
): void;
