export interface HallMemberProp {
  playerId: string | null;
  label: string;
  rank?: number;
  score?: number;
  avatar?: Record<string, unknown> | null;
  isBoby?: boolean;
}

export interface HallProjectedLabel {
  playerId: string | null;
  label: string;
  x: number;
  y: number;
}

export interface CinemaHallSceneOptions {
  clubName?: string;
  members?: HallMemberProp[];
  reducedMotion?: boolean;
  onSelectMember?: ((playerId: string, label: string) => void) | null;
  onTapBoard?: (() => void) | null;
  onLabelsUpdate?: ((labels: HallProjectedLabel[]) => void) | null;
}

export class CinemaHallScene3D {
  constructor(canvas: HTMLCanvasElement, options?: CinemaHallSceneOptions);
  updateBoard(clubName?: string, members?: HallMemberProp[]): void;
  updateMembers(members?: HallMemberProp[]): void;
  updateProps(options: CinemaHallSceneOptions): void;
  resize(): void;
  dispose(): void;
}
