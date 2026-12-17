export interface TicketBoothSceneOptions {
  reducedMotion?: boolean;
  onTapPack?: (() => void) | null;
}

export class TicketBoothScene3D {
  constructor(canvas: HTMLCanvasElement, options?: TicketBoothSceneOptions);
  updateProps(options: TicketBoothSceneOptions): void;
  resize(): void;
  dispose(): void;
}
