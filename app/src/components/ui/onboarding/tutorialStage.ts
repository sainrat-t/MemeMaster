/**
 * Où en est la première visite du cinéma avec Boby (manifeste §16), sur cet appareil :
 *   character  -> choix du personnage
 *   boite      -> le hall, la salle 1, et le premier pack à ouvrir
 *   programme  -> retour dans la salle, puis le bureau : un film à mettre à l'affiche
 *   collection -> le carton de cassettes du bureau
 *   telephone  -> Boby donne le téléphone
 *   account    -> sauvegarde du compte (invité)
 */
export const TUTORIAL_STAGES = ['character', 'boite', 'programme', 'collection', 'telephone', 'account'] as const;
export type TutorialStage = (typeof TUTORIAL_STAGES)[number];

const STAGE_KEY = 'mm_tuto_v3_stage';
const LEGACY_STAGE_KEY = 'mm_tuto_v2_stage';
const PLAYED_TAPE1_KEY = 'mm_tuto_v2_played_tape1';
const GUIDED_DONE_KEY = 'mm_tuto_v2_guided_done';

/** Étapes de l'ancien tutoriel, pour qui l'avait commencé. */
const ANCIENNES: Record<string, TutorialStage> = {
  story: 'character',
  pack: 'boite',
  pack1: 'boite',
  pack2: 'programme',
  pick_pack: 'programme',
  shelve: 'collection',
  library: 'collection',
  cinema: 'telephone',
};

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
  const v = read(STAGE_KEY) ?? read(LEGACY_STAGE_KEY) ?? '';
  if ((TUTORIAL_STAGES as readonly string[]).includes(v)) return v as TutorialStage;
  return ANCIENNES[v] ?? 'character';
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
