/**
 * Progression du tutoriel filmarena, persistée en localStorage (avec repli sessionStorage) :
 *   story     -> Prologue Boby (rencontre devant le cinéma)
 *   character -> Choix unique de ton personnage animal (espèce + couleur)
 *   pack      -> Étape 1/4 : Ouverture d'un seul pack (1er reveal guidé)
 *   programme -> Étape 2/4 : Mettre un film dans ta prochaine programmation
 *   library   -> Étape 3/4 : Visiter la Vidéothèque ("la bibli")
 *   cinema    -> Étape 4/4 : Présentation du Cinéma (en cours de construction)
 *   account   -> Sauvegarde du compte guidée par Boby (pseudo -> email/mdp)
 */
export type TutorialStage =
  | 'story'
  | 'character'
  | 'pack'
  | 'programme'
  | 'library'
  | 'cinema'
  | 'account';

const STAGE_KEY = 'mm_tuto_v3_stage';
const LEGACY_STAGE_KEY = 'mm_tuto_v2_stage';
const PLAYED_TAPE1_KEY = 'mm_tuto_v2_played_tape1';
const GUIDED_DONE_KEY = 'mm_tuto_v2_guided_done';

function read(key: string): string | null {
  try {
    const localVal = window.localStorage.getItem(key);
    if (localVal !== null) return localVal;
  } catch {
    // localStorage unavailable
  }
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable
  }
  try {
    if (value === null) window.sessionStorage.removeItem(key);
    else window.sessionStorage.setItem(key, value);
  } catch {
    // storage unavailable
  }
}

export function getTutorialStage(): TutorialStage {
  const v = read(STAGE_KEY) ?? read(LEGACY_STAGE_KEY);
  if (
    v === 'story' ||
    v === 'character' ||
    v === 'pack' ||
    v === 'programme' ||
    v === 'library' ||
    v === 'cinema' ||
    v === 'account'
  ) {
    return v;
  }
  // Compatibilité avec d'anciennes sessions v2
  if (v === 'pack1') return 'pack';
  if (v === 'pack2' || v === 'pick_pack') return 'programme';
  if (v === 'shelve') return 'library';
  return 'story';
}

export function setTutorialStage(stage: TutorialStage) {
  write(STAGE_KEY, stage);
  write(LEGACY_STAGE_KEY, null);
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

/** Réinitialise uniquement les marqueurs internes du reveal guidé, sans jamais effacer le stage. */
export function resetPackGuidedFlags() {
  write(PLAYED_TAPE1_KEY, null);
  write(GUIDED_DONE_KEY, null);
}

export function clearTutorialStage() {
  write(STAGE_KEY, null);
  write(LEGACY_STAGE_KEY, null);
  write(PLAYED_TAPE1_KEY, null);
  write(GUIDED_DONE_KEY, null);
}
