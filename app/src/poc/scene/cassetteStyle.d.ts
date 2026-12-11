export type CassetteStyleId = 'retro' | 'toy_vinyl_crisp' | 'toy_vinyl' | 'toy_coffret' | 'toy_chubby';

export interface CassetteStyleConfig {
  id: CassetteStyleId;
  label: string;
  shortLabel: string;
  tagline: string;
  isToy: boolean;
  defaultAmbience: 'dark' | 'village';
  caseW: number;
  caseH: number;
  caseD: number;
  tapeW: number;
  tapeH: number;
  tapeD: number;
  caseRadius: number;
  tapeRadius: number;
  frameThickness: number;
  bevel: number;
  hingeRadius: number;
  earRadius: number;
  windowRadius: number;
  outlineThickness: number;
  outlineColor: string;
  shellRoughness: number;
  shellClearcoat: number;
  solidCaseFrame: boolean;
  cozyLatch: boolean;
  chunkyReels: boolean;
}

export const CASSETTE_STYLES: Record<CassetteStyleId, CassetteStyleConfig>;
export const CASSETTE_STYLE_LIST: CassetteStyleConfig[];

export function getCassetteStyle(): CassetteStyleId;
export function getCassetteStyleConfig(styleId?: CassetteStyleId): CassetteStyleConfig;
export function setCassetteStyle(styleId: CassetteStyleId): CassetteStyleId;
export function getToyOutlinesEnabled(): boolean;
export function setToyOutlinesEnabled(enabled: boolean): boolean;
