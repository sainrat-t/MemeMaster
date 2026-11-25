export type PackProfile =
  | 'straight'
  | 'zigzag'
  | 'pixel'
  | 'dash'
  | 'wave'
  | 'tiger'
  | 'eq'
  | 'hazard'
  | 'film'
  | 'drip';

export type PackMotif =
  | 'halftone'
  | 'scanlines'
  | 'lanes'
  | 'grid'
  | 'paws'
  | 'grooves'
  | 'pegboard'
  | 'gingham'
  | 'ruled'
  | null;

export interface PackText {
  code: string;
  corner: string;
  title: string;
  tagline: string;
  plateTitle: string;
  jp: string;
}

export interface PackSkin {
  code: string;
  body: string;
  bodyGradient?: [string, string, string];
  bodyDeep: string;
  trim: string;
  accent: string;
  plateBandInk: string;
  stripes: [string, string, string];
  inkMain: string;
  inkSub: string;
  profile: PackProfile;
  motif: PackMotif;
  motifInk: string | null;
  glow: string;
  metal?: boolean;
  text: PackText;
}

export const PACK_STRIPE_ANGLE: number;
export const PACK_THEMES: Record<string, PackSkin>;
export const GOD_PACK_SKIN: Omit<PackSkin, 'code' | 'profile' | 'motif' | 'text'> & {
  bodyGradient: [string, string, string];
  metal: true;
};

export function resolvePackSkin(boosterType?: string, isGodPack?: boolean, themeCount?: number): PackSkin;
