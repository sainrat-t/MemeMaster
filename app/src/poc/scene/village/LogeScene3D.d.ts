export interface LogeSceneOptions {
  avatar?: Record<string, unknown> | null;
  reducedMotion?: boolean;
}

export class LogeScene3D {
  constructor(canvas: HTMLCanvasElement, options?: LogeSceneOptions);
  updateAvatar(avatar?: Record<string, unknown> | null): void;
  updateProps(options: LogeSceneOptions): void;
  resize(): void;
  dispose(): void;
}
