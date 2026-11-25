export class HoverCassetteStage {
  reducedMotion: boolean;
  constructor(
    canvas: HTMLCanvasElement,
    opts?: {
      reducedMotion?: boolean;
      onSettledHidden?: (() => void) | null;
    },
  );
  resize(cssW: number, cssH: number, spineHeightPx?: number): void;
  showTape(cacheKey: string, tape: unknown, dxPx?: number): void;
  hide(immediate?: boolean): void;
  dispose(): void;
}
