export interface FacadePosterProp {
  salle: number;
  title?: string | null;
  posterUrl?: string | null;
}

export interface CinemaFacadeSceneOptions {
  programmationEnCours?: FacadePosterProp[];
  momentDuJour?: 'jour' | 'soir' | 'nuit';
  avatar?: Record<string, unknown> | null;
  reducedMotion?: boolean;
  onSelectRoom?: ((salle: number) => void) | null;
  onTapBoby?: (() => void) | null;
}

export class CinemaFacadeScene3D {
  constructor(canvas: HTMLCanvasElement, options?: CinemaFacadeSceneOptions);
  applyMoment(moment?: 'jour' | 'soir' | 'nuit'): void;
  updatePosters(programmationEnCours?: FacadePosterProp[]): void;
  updatePlayerAvatar(avatar?: Record<string, unknown> | null): void;
  updateProps(options: CinemaFacadeSceneOptions): void;
  resize(): void;
  dispose(): void;
}
