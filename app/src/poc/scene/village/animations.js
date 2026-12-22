/**
 * Animations procédurales sur la hiérarchie de pivots du villageois :
 *   repos, marche, saluer, assis, applaudir, tenir
 * + clignement automatique (yeux fermés 120 ms toutes les 3 à 5 s au hasard)
 * + port de tête fier (+5° menton relevé).
 */

import { GABARIT } from './especes.js';

export const ANIMATIONS_CATALOG = [
  { id: 'repos', nom: 'Repos' },
  { id: 'marche', nom: 'Marche' },
  { id: 'saluer', nom: 'Saluer' },
  { id: 'assis', nom: 'Assis' },
  { id: 'applaudir', nom: 'Applaudir' },
  { id: 'tenir', nom: 'Tenir' },
];

const DEG = Math.PI / 180;
const BASE_ARM_Z = GABARIT.brasAngleDeg * DEG;

/**
 * Applique l'état d'animation à l'instant `t` (en secondes) sur les pivots du villageois.
 */
export function applyVillageoisAnimation(rig, animName, t, expression) {
  const { bassin, torse, tete, brasG, brasD, jambeG, jambeD, queue, oreilleG, oreilleD, oreilleBase, objetPivot } = rig;
  const bsy = rig.bodyScaleY ?? 1.0;
  const neckH = rig.neckHeight ?? 0;
  const baseBassinY = GABARIT.bassinY * bsy;
  const baseTeteLocalY = (GABARIT.teteBaseY - GABARIT.bassinY) * bsy + neckH;

  // Remise à zéro neutre de chaque pivot
  bassin.position.set(0, baseBassinY, 0);
  bassin.rotation.set(0, 0, 0);

  torse.position.set(0, 0, 0);
  torse.rotation.set(0, 0, 0);

  tete.position.set(0, baseTeteLocalY, 0);
  tete.rotation.set(0, 0, 0);

  // Bras gauche (+X) : incliné +20° vers l'extérieur ; Bras droit (-X) : -20° vers l'extérieur
  brasG.rotation.set(0, 0, BASE_ARM_Z);
  brasD.rotation.set(0, 0, -BASE_ARM_Z);
  if (objetPivot) objetPivot.rotation.set(0, 0, 14 * DEG);

  jambeG.rotation.set(0, 0, 0);
  jambeD.rotation.set(0, 0, 0);

  if (queue) {
    queue.rotation.set(0, 0, 0);
  }

  // Oreilles (avec léger retard dans l'animation Repos)
  const earBaseRotL = oreilleBase?.left || { x: 0, y: 0, z: 0 };
  const earBaseRotR = oreilleBase?.right || { x: 0, y: 0, z: 0 };
  if (oreilleG) oreilleG.rotation.set(earBaseRotL.x, earBaseRotL.y, earBaseRotL.z);
  if (oreilleD) oreilleD.rotation.set(earBaseRotR.x, earBaseRotR.y, earBaseRotR.z);

  // Expression « fier » : menton relevé (+5° vers le haut => rotation.x = -5°)
  const headPitchOffset = expression === 'fier' ? -5 * DEG : 0;

  if (animName === 'marche') {
    // Dandinement ±6°, pieds alternés, bras en balancier
    const w = t * 5.8;
    const s = Math.sin(w);
    const bounce = Math.abs(Math.cos(w)) * 0.018;

    bassin.position.y = baseBassinY + bounce;
    bassin.rotation.z = s * 6 * DEG;

    jambeG.rotation.x = s * 28 * DEG;
    jambeD.rotation.x = -s * 28 * DEG;

    brasG.rotation.x = -s * 30 * DEG;
    brasD.rotation.x = s * 30 * DEG;

    tete.rotation.z = -s * 3 * DEG;
    tete.rotation.x = headPitchOffset + Math.sin(w * 2) * 1.5 * DEG;

    const earLag = Math.sin(w - 0.55) * 4 * DEG;
    if (oreilleG) oreilleG.rotation.z = earBaseRotL.z + earLag;
    if (oreilleD) oreilleD.rotation.z = earBaseRotR.z + earLag;
    if (queue) queue.rotation.y = s * 14 * DEG;
    return;
  }

  if (animName === 'saluer') {
    // Bras droit (-X) levé, la main oscille 3 fois sur un cycle de 2,2 s
    const cycle = t % 2.2;
    const wave = Math.sin(cycle * Math.PI * 3 * (2.0 / 2.2));
    const headBob = Math.sin(t * Math.PI) * 0.005;

    tete.position.y = baseTeteLocalY + headBob;
    tete.rotation.z = 5 * DEG;
    tete.rotation.x = headPitchOffset;

    // Lever le bras droit vers le haut et l'extérieur, puis osciller
    brasD.rotation.z = -142 * DEG + wave * 18 * DEG;
    brasD.rotation.x = -14 * DEG;

    // Léger équilibre du bras gauche
    brasG.rotation.z = BASE_ARM_Z + 4 * DEG;

    const earLag = Math.sin(t * Math.PI - 0.35) * 2.5 * DEG;
    if (oreilleG) oreilleG.rotation.z = earBaseRotL.z + earLag;
    if (oreilleD) oreilleD.rotation.z = earBaseRotR.z - earLag;
    if (queue) queue.rotation.y = Math.sin(t * 4.5) * 10 * DEG;
    return;
  }

  if (animName === 'assis') {
    // Jambes à 90° vers l'avant, posé sur une assise à 0,30 H (Boby plus petit reste bien assis sur le coussin)
    bassin.position.y = 0.30;
    jambeG.rotation.x = -Math.PI / 2;
    jambeD.rotation.x = -Math.PI / 2;

    // Respiration calme
    const breath = Math.sin(t * Math.PI) * 0.004;
    tete.position.y = baseTeteLocalY + breath;
    tete.rotation.x = headPitchOffset;
    brasG.rotation.x = -24 * DEG;
    brasD.rotation.x = -24 * DEG;

    // Queue repliée doucement vers l'avant (+Z local) le long de la cuisse pour ne jamais traverser le dossier
    if (queue) {
      queue.rotation.set(-14 * DEG, -82 * DEG, 0);
    }

    const earLag = Math.sin(t * Math.PI - 0.4) * 2 * DEG;
    if (oreilleG) oreilleG.rotation.x = earBaseRotL.x + earLag;
    if (oreilleD) oreilleD.rotation.x = earBaseRotR.x + earLag;
    return;
  }

  if (animName === 'applaudir') {
    // Les 2 mains se rejoignent devant le torse, 4 fois par cycle de 1,6 s
    const clapPhase = Math.abs(Math.sin(t * Math.PI * 2.5));
    const close = 1 - clapPhase; // 1 = mains jointes, 0 = mains écartées

    brasG.rotation.x = -62 * DEG;
    brasD.rotation.x = -62 * DEG;
    brasG.rotation.z = (8 - close * 34) * DEG;
    brasD.rotation.z = (-8 + close * 34) * DEG;

    bassin.position.y = baseBassinY + close * 0.012;
    tete.rotation.x = headPitchOffset - close * 3 * DEG;

    const earLag = Math.sin(t * Math.PI * 2.5 - 0.4) * 3.5 * DEG;
    if (oreilleG) oreilleG.rotation.x = earBaseRotL.x + earLag;
    if (oreilleD) oreilleD.rotation.x = earBaseRotR.x + earLag;
    return;
  }

  if (animName === 'tenir') {
    // Bras droit plié vers l'avant, objet redressé bien droit dans la main (popcorn sans renverser !)
    const breath = Math.sin(t * Math.PI) * 0.005;
    tete.position.y = baseTeteLocalY + breath;
    tete.rotation.x = headPitchOffset;

    brasD.rotation.x = -62 * DEG;
    brasD.rotation.z = -24 * DEG;
    if (objetPivot) {
      objetPivot.rotation.set(62 * DEG, 0, 20 * DEG);
    }

    const earLag = Math.sin(t * Math.PI - 0.35) * 2.2 * DEG;
    if (oreilleG) oreilleG.rotation.x = earBaseRotL.x + earLag;
    if (oreilleD) oreilleD.rotation.x = earBaseRotR.x + earLag;
    return;
  }

  // Repos (par défaut) : la tête monte et descend de 0,005 H sur 2 s, les oreilles suivent avec un léger retard
  const phase = t * Math.PI; // période = 2 s
  const headBob = Math.sin(phase) * 0.005;
  tete.position.y = baseTeteLocalY + headBob;
  tete.rotation.x = headPitchOffset;
  // Il regarde autour de lui, sans régularité visible
  tete.rotation.y = Math.sin(t * 0.61) * Math.sin(t * 0.37) * 16 * DEG;

  // Léger mouvement respiratoire des bras
  const armSway = Math.sin(phase - 0.25) * 1.4 * DEG;
  brasG.rotation.z = BASE_ARM_Z + armSway;
  brasD.rotation.z = -BASE_ARM_Z - armSway;

  // Oreilles suivent avec un léger retard de phase
  const earLag = Math.sin(phase - 0.45) * 3.2 * DEG;
  if (oreilleG) {
    oreilleG.rotation.x = earBaseRotL.x + earLag;
    oreilleG.rotation.z = earBaseRotL.z + earLag * 0.45;
  }
  if (oreilleD) {
    oreilleD.rotation.x = earBaseRotR.x + earLag;
    oreilleD.rotation.z = earBaseRotR.z - earLag * 0.45;
  }
  if (queue) {
    queue.rotation.y = Math.sin(phase * 0.7) * 5 * DEG;
  }
}

/**
 * Contrôleur de clignement automatique : ferme les yeux 120 ms toutes les 3 à 5 s au hasard.
 */
export function createBlinkController() {
  const nextInterval = () => 3.0 + Math.random() * 2.0;
  let timer = nextInterval();
  let blinking = false;
  const BLINK_DURATION = 0.12; // 120 ms

  return {
    update(dt) {
      timer -= dt;
      if (!blinking && timer <= 0) {
        blinking = true;
        timer = BLINK_DURATION;
        return { changed: true, blinking: true };
      }
      if (blinking && timer <= 0) {
        blinking = false;
        timer = nextInterval();
        return { changed: true, blinking: false };
      }
      return { changed: false, blinking };
    },
    isBlinking() {
      return blinking;
    },
  };
}
