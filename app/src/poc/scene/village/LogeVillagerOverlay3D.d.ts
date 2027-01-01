export interface LogeVillagerOverlayOptions {
  avatar?: Record<string, unknown> | null;
  reducedMotion?: boolean;
  shiftLeft?: boolean;
}

export class LogeVillagerOverlay3D {
  constructor(canvas: HTMLCanvasElement, options?: LogeVillagerOverlayOptions);
  updateAvatar(avatar?: Record<string, unknown> | null): void;
  updateProps(options: LogeVillagerOverlayOptions): void;
  resize(): void;
  dispose(): void;
}
