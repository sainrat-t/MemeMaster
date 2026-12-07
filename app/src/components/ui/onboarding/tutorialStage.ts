/**
 * Progression du tutoriel filmarena (Manifeste §16), stockée en sessionStorage :
 *   pack1  -> Étape 1 : Premier pack guidé (3 pauses : rareté -> boîtier -> stickers bonus)
 *   pack2  -> Étape 2 : Second pack bonus (1 Epic garantie, sans archétypes Shorts)
 *   shelve -> Étape 3 : Vidéothèque, accès à Ma programmation et liaison de compte
 */
export type TutorialStage = 'pack1' | 'pack2' | 'shelve';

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
  if (v === 'pack2' || v === 'shelve') return v;
  // Compatibilité si une ancienne session était restée sur pick_pack
  if (v === 'pick_pack') return 'pack2';
  return 'pack1';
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
