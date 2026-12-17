export interface HallOverlayMember {
  playerId: string | null;
  label: string;
  avatar?: Record<string, unknown> | null;
  isBoby?: boolean;
}

export interface HallOverlayLabel {
  playerId: string | null;
  label: string;
  x: number;
  y: number;
}

export interface HallVillagersOverlayOptions {
  members?: HallOverlayMember[];
  reducedMotion?: boolean;
  onSelectMember?: ((playerId: string | null, label: string) => void) | null;
  onLabelsUpdate?: ((labels: HallOverlayLabel[]) => void) | null;
}

export class HallVillagersOverlay3D {
  constructor(canvas: HTMLCanvasElement, options?: HallVillagersOverlayOptions);
  updateMembers(members?: HallOverlayMember[]): void;
  updateProps(options: HallVillagersOverlayOptions): void;
  resize(): void;
  dispose(): void;
}
