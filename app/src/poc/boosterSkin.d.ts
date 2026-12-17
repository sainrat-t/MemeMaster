export interface PackSkinText {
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
  profile: string;
  motif: string | null;
  motifInk: string | null;
  glow: string;
  metal?: boolean;
  text: PackSkinText;
}

export const PACK_STRIPE_ANGLE: number;
export const GLOBAL_PACK_SKIN: PackSkin;
export const GOD_PACK_SKIN: Omit<PackSkin, 'code' | 'profile' | 'motif' | 'text'> & {
  bodyGradient: [string, string, string];
  metal: boolean;
};

export function resolvePackSkin(
  boosterType?: string,
  isGodPack?: boolean,
  themeCount?: number,
): PackSkin;
