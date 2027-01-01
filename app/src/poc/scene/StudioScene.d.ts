export class StudioScene {
  mode: string;
  reducedMotion: boolean;
  constructor(
    canvas: HTMLCanvasElement,
    opts?: { onTapObject?: ((mode: string) => void) | null },
  );
  showBooster(opts?: { boosterType?: string; isGodPack?: boolean; themeCount?: number; style?: string; posee?: boolean }): void;
  playGodPackReveal(opts?: {
    boosterType?: string;
    themeCount?: number;
    onCharge?: (() => void) | null;
    onTransform?: (() => void) | null;
  }): Promise<void>;
  setBoosterZoom(zoom?: number): void;
  spinBoosterShowcase(): void;
  resetBoosterPose(): void;
  playBoosterUnboxing(
    tapes: unknown[],
    opts?: {
      isGodPack?: boolean;
      onTapePop?: ((index: number) => void) | null;
      onLatch?: (() => void) | null;
      onReveal?: (() => void) | null;
    },
  ): Promise<void>;
  triggerRarityBurst(glowHex: string, rank?: number): void;
  showCassette(
    tape: unknown,
    opts?: { direction?: number; rarityGlow?: string; deferStickers?: boolean; hideCase?: boolean },
  ): void;
  playWalkoutReveal(
    tape: unknown,
    opts?: {
      totalMs?: number;
      isGodPack?: boolean;
      deferStickers?: boolean;
      onPhaseChange?:
        | ((
            phase: 'blackout' | 'tier' | 'archetype' | 'creator' | 'reveal',
            info: {
              rank: number;
              rarity?: string;
              glowHex?: string;
              themeHex?: string;
              riserSec?: number;
            },
          ) => void)
        | null;
    },
  ): Promise<{ skipped: boolean; cancelled: boolean }>;
  skipWalkoutReveal(): boolean;
  playThreeStageReveal(opts?: {
    fastMode?: boolean;
    finalHold?: boolean;
    startAtCase?: boolean;
    guided?: {
      staticMode?: boolean;
      onStopEnter?: ((stop: 'A' | 'B' | 'C' | 'D' | 'E') => void) | null;
      waitForAdvance: (stop: 'A' | 'B' | 'C' | 'D' | 'E') => Promise<'advance' | 'skip'>;
    } | null;
    onCassetteStage?: ((info: { rarity: string; name: string; rank: number; glowHex: string }) => void) | null;
    onCaseApproach?: ((info: { holo: string; label: string; caseLabel: string; rank: number; glowHex: string }) => void) | null;
    onCaseClose?: ((info: { holo: string; label: string; caseLabel: string; rank: number; glowHex: string }) => void) | null;
    onStickerStage?:
      | ((info: {
          count: number;
          decorativeCount?: number;
          maxRank: number;
          hasSerial?: boolean;
          serial?: string | null;
        }) => void)
      | null;
    onStickerEnter?:
      | ((sticker: {
          id: string;
          name: string;
          rarity: string;
          rank: number;
          glowHex: string;
          isSerial?: boolean;
          isPreRelease?: boolean;
          isSubBadger?: boolean;
          serial?: string | null;
        }) => void)
      | null;
    onStickerSlap?:
      | ((sticker: {
          id: string;
          name: string;
          rarity: string;
          rank: number;
          glowHex: string;
          isSerial?: boolean;
          isPreRelease?: boolean;
          isSubBadger?: boolean;
          serial?: string | null;
        }) => void)
      | null;
  }): Promise<void>;
  skipActiveReveal(): boolean;
  updateCassetteInPlace(tape: unknown, opts?: { rarityGlow?: string }): void;
  setStageAmbience(ambience?: 'dark' | 'village'): void;
  setBobyCompanion(enabled: boolean): Promise<void>;
  resetCassettePose(): void;
  flipCassetteBack(): void;
  suivreRetournement(o: {
    surTour: (tour: number) => void;
    recto: { haut: number; taille: number };
    verso: { haut: number; taille: number };
  }): void;
  retourner(): void;
  toggleLidPeek(): boolean;
  extractCassetteFromCase(opts?: {
    onLidOpen?: (() => void) | null;
    onSlideOut?: (() => void) | null;
  }): Promise<void>;
  putCassetteInCase(opts?: {
    onSlideIn?: (() => void) | null;
    onLidClose?: (() => void) | null;
  }): Promise<void>;
  setVcrLcd(text: string, active?: boolean, accentColor?: string): void;
  getVcrViewportRects(): {
    screen: { left: number; top: number; width: number; height: number };
    keys: { left: number; top: number; width: number; height: number };
  } | null;
  playVcrInsertionSequence(opts?: {
    extractFromCase?: boolean;
    onLidOpen?: (() => void) | null;
    onSlideOut?: (() => void) | null;
    onFlapOpen?: (() => void) | null;
    onInsert?: (() => void) | null;
    onTvBounce?: (() => void) | null;
    onCrtPowerOn?: (() => void) | null;
    onProjectorPowerOn?: (() => void) | null;
    onVideoStart?: (() => void) | null;
  }): Promise<void>;
  playVcrEjectSequence(opts?: {
    markWatched?: boolean;
    onTvUp?: (() => void) | null;
    onEjectSlide?: (() => void) | null;
    onUpright?: (() => void) | null;
    onVcrDown?: (() => void) | null;
  }): Promise<void>;
  alignBareCassetteForPlayback(opts?: {
    onFlip?: (() => void) | null;
  }): Promise<void>;
  returnFromPlaybackToBareCassette(
    markWatched?: boolean,
    opts?: { onFlipBack?: (() => void) | null },
  ): Promise<void>;
  playRecycleAnimation(opts?: {
    rarityGlow?: string;
    rarityRank?: number;
    shardsAwarded?: number;
    onLidOpen?: (() => void) | null;
    onSlideOut?: (() => void) | null;
    onStrain?: (() => void) | null;
    onReelRip?: (() => void) | null;
    onShatter?: (() => void) | null;
    onHarvest?: (() => void) | null;
  }): Promise<void>;
  playStickerSlapAnimation(opts?: {
    onStickerEnter?:
      | ((sticker: {
          id: string;
          name: string;
          rarity: string;
          rank: number;
          glowHex: string;
          isSerial?: boolean;
          isPreRelease?: boolean;
          isSubBadger?: boolean;
          serial?: string | null;
        }) => void)
      | null;
    onStickerSlap?:
      | ((sticker: {
          id: string;
          name: string;
          rarity: string;
          rank: number;
          glowHex: string;
          isSerial?: boolean;
          isPreRelease?: boolean;
          isSubBadger?: boolean;
          serial?: string | null;
        }) => void)
      | null;
  }): Promise<void>;
  playReRecordAnimation(opts?: {
    tape: unknown;
    fromRarity: string;
    toRarity: string;
    earlyFrom?: string | null;
    fastMode?: boolean;
    reducedMotion?: boolean;
    onStageChange?:
      | ((info: {
          stage: 'old' | 'rerecord' | 'stamp' | 'done';
          banner: string;
          passIndex?: number;
          totalPasses?: number;
          passRarity?: string;
        }) => void)
      | null;
    onRecClick?: (() => void) | null;
    onPassStart?:
      | ((info: {
          passIndex: number;
          totalPasses: number;
          fromRarity: string;
          toRarity: string;
        }) => void)
      | null;
    onPassReveal?:
      | ((info: {
          rarity: string;
          name: string;
          rank: number;
          glowHex: string;
          passIndex: number;
          totalPasses: number;
        }) => void)
      | null;
    onStampSlap?: ((kind: 'upgraded') => void) | null;
  }): Promise<{ skipped: boolean; cancelled: boolean }>;
  playErasedAnimation(opts?: {
    tape: unknown;
    erasedDate?: string;
    copiesLeft?: number | null;
    archiveMode?: boolean;
    fastMode?: boolean;
    reducedMotion?: boolean;
    onStageChange?:
      | ((info: {
          stage: 'signal_lost' | 'erasing' | 'stamp' | 'done';
          banner: string;
        }) => void)
      | null;
    onSignalLost?: (() => void) | null;
    onScreechStop?: (() => void) | null;
    onEraserRub?: (() => void) | null;
    onStampSlap?: ((kind: 'erased') => void) | null;
  }): Promise<{ skipped: boolean; cancelled: boolean }>;
  skipActiveTapeReport(): boolean;
  dispose(): void;
  resize(): void;
}
