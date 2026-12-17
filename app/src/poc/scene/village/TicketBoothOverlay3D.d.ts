export interface TicketBoothOverlayOptions {
  boosterType?: string;
  reducedMotion?: boolean;
  hasPack?: boolean;
  onTapPack?: (() => void) | null;
}

export class TicketBoothOverlay3D {
  constructor(canvas: HTMLCanvasElement, options?: TicketBoothOverlayOptions);
  updateProps(options: TicketBoothOverlayOptions): void;
  resize(): void;
  dispose(): void;
}
