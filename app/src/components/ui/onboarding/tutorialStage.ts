/**
 * Tutorial v2 progress (Manifeste §16), kept in sessionStorage so /tutorial and /open?from=tutorial
 * stay in sync across full-screen steps:
 *   pack1     -> Step 1 (Your first tape: guided reveal + play) & Step 2 (Reveal the rest)
 *   pick_pack -> Step 3 (Pick your pack: choose 1 of 9 thematic caddies)
 *   pack2     -> Step 3 (open chosen thematic pack #2 with 1 guaranteed Epic)
 *   shelve    -> Step 4 (Shelve it: 10-tape caddy + recharge timer + Push + Claim collector number)
 */
export type TutorialStage = 'pack1' | 'pick_pack' | 'pack2' | 'shelve';

const STAGE_KEY = 'mm_tuto_v2_stage';
const PLAYED_TAPE1_KEY = 'mm_tuto_v2_played_tape1';
const GUIDED_DONE_KEY = 'mm_tuto_v2_guided_done';

function read(key: string): string | null {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    // storage unavailable: harmless fallback
  }
}

export function getTutorialStage(): TutorialStage {
  const v = read(STAGE_KEY);
  return v === 'pick_pack' || v === 'pack2' || v === 'shelve' ? v : 'pack1';
}

export function setTutorialStage(stage: TutorialStage) {
  write(STAGE_KEY, stage);
}

export function hasGuidedRevealCompleted(): boolean {
  return read(GUIDED_DONE_KEY) === '1';
}

export function markGuidedRevealCompleted() {
  write(GUIDED_DONE_KEY, '1');
}

export function hasPlayedFirstTape(): boolean {
  return read(PLAYED_TAPE1_KEY) === '1';
}

export function markPlayedFirstTape() {
  write(PLAYED_TAPE1_KEY, '1');
}

export function clearTutorialStage() {
  write(STAGE_KEY, null);
  write(PLAYED_TAPE1_KEY, null);
  write(GUIDED_DONE_KEY, null);
}
