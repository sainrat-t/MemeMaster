export type BobyExpression = 'accueil' | 'fier' | 'calcul' | 'surpris' | 'emerveille' | 'fatigue' | 'neutre';

export interface VillagerPortraitInput {
  espece?: string;
  fourrure?: number;
  tenue?: string;
  chapeau?: string | null;
  accessoire?: string | null;
}

export function getBobyPortraitUrl(expression?: BobyExpression | string): string | null;
export function getVillagerPortraitUrl(avatar?: VillagerPortraitInput | Record<string, unknown> | null): string | null;
export function getLazarePortraitUrl(): string | null;
