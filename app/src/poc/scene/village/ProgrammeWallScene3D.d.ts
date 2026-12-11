export interface ProgrammeWallSalleProp {
  salle: number;
  title?: string | null;
  posterUrl?: string | null;
}

export interface ProgrammeWallSceneOptions {
  mode?: 'prochaine' | 'en-cours';
  salles?: ProgrammeWallSalleProp[];
  reducedMotion?: boolean;
  onSelectRoom?: ((salle: number) => void) | null;
}

export class ProgrammeWallScene3D {
  constructor(canvas: HTMLCanvasElement, options?: ProgrammeWallSceneOptions);
  updateSalles(salles?: ProgrammeWallSalleProp[]): void;
  updateProps(options: Omit<ProgrammeWallSceneOptions, 'mode'>): void;
  resize(): void;
  dispose(): void;
}
