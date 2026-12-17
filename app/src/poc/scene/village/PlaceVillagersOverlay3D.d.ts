import type { BobyReaction } from './bobyReactions';

export interface PlaceVillagersOverlayOptions {
  momentDuJour?: 'jour' | 'soir' | 'nuit';
  avatar?: Record<string, unknown> | null;
  reducedMotion?: boolean;
  onTapBoby?: ((reaction?: BobyReaction) => void) | null;
  soloBoby?: boolean;
}

export class PlaceVillagersOverlay3D {
  constructor(canvas: HTMLCanvasElement, options?: PlaceVillagersOverlayOptions);
  applyMoment(moment?: 'jour' | 'soir' | 'nuit'): void;
  updatePlayerAvatar(avatar?: Record<string, unknown> | null): void;
  updateProps(options: PlaceVillagersOverlayOptions): void;
  resize(): void;
  dispose(): void;
}
