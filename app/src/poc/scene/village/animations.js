/**
 * Animations procédurales sur la hiérarchie de pivots du villageois :
 *   repos, marche, saluer, assis, applaudir, tenir, agripper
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
  { id: 'agripper', nom: 'Agripper le mât' },
  { id: 'assis_lit', nom: 'Lire assis' },
  { id: 'assis_grignote', nom: 'Grignoter assis' },
  { id: 'assis_applaudit', nom: 'Applaudir assis' },
  { id: 'allonge', nom: 'Dormir' },
  { id: 'balayer', nom: 'Balayer' },
  { id: 'fouiller', nom: 'Fouiller' },
  { id: 'porter', nom: 'Porter' },
  { id: 'contempler', nom: 'Regarder au loin' },
  { id: 'danser', nom: 'Danser' },
  { id: 'arroser', nom: 'Arroser' },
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
    // Grosse tête sur petit corps : Boby lève le bras moins haut et vers l'avant, sinon sa main passe derrière
    brasD.rotation.z = (rig.angleSalut ?? -142) * DEG + wave * 18 * DEG;
    brasD.rotation.x = (rig.angleSalut ? 40 : -14) * DEG;
    // La longue-vue de Lazare reste droite dans sa main levée, loin de son museau
    if (objetPivot?.children.some((o) => o.name === 'objet_longue_vue')) objetPivot.rotation.z = 142 * DEG;

    // Léger équilibre du bras gauche
    brasG.rotation.z = BASE_ARM_Z + 4 * DEG;

    const earLag = Math.sin(t * Math.PI - 0.35) * 2.5 * DEG;
    if (oreilleG) oreilleG.rotation.z = earBaseRotL.z + earLag;
    if (oreilleD) oreilleD.rotation.z = earBaseRotR.z - earLag;
    if (queue) queue.rotation.y = Math.sin(t * 4.5) * 10 * DEG;
    return;
  }

  if (animName.startsWith('assis')) {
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
    if (animName === 'assis_lit') {
      // Les deux mains sur le scénario, les yeux qui suivent les lignes
      brasG.rotation.set(-72 * DEG, 0, -6 * DEG);
      brasD.rotation.set(-72 * DEG, 0, 6 * DEG);
      tete.rotation.x = 9 * DEG;
      tete.rotation.y = Math.sin(t * 1.7) * 7 * DEG;
    } else if (animName === 'assis_grignote') {
      // Une main tient le pot, l'autre fait l'aller-retour jusqu'à la bouche
      const u = Math.max(0, Math.sin(t * 2.4));
      const leve = u * u * (3 - 2 * u);
      brasG.rotation.set(-66 * DEG, 0, -14 * DEG);
      brasD.rotation.set((-62 - leve * 62) * DEG, 0, (10 + leve * 16) * DEG);
      tete.rotation.x = -leve * 4 * DEG;
      tete.rotation.z = Math.sin(t * 0.8) * 4 * DEG;
    } else if (animName === 'assis_applaudit') {
      const serre = 1 - Math.abs(Math.sin(t * Math.PI * 2.5));
      brasG.rotation.set(-62 * DEG, 0, (8 - serre * 34) * DEG);
      brasD.rotation.set(-62 * DEG, 0, (-8 + serre * 34) * DEG);
    }

    // Queue repliée doucement vers l'avant (+Z local) le long de la cuisse pour ne jamais traverser le dossier
    if (queue) {
      // La grosse queue de Boby reste sur le côté, sous la joue
      if (rig.angleSalut) queue.rotation.set(0, -56 * DEG, -10 * DEG);
      else queue.rotation.set(-14 * DEG, -82 * DEG, 0);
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

  if (animName === 'agripper') {
    // Lazare à bord : le bras gauche ceinture le mât, tout le corps penche vers lui, l'objet reste dans la main droite
    const serre = Math.sin(t * 1.3) * 1.5;
    // De temps en temps, un coup d'œil méfiant vers l'eau
    const k = Math.sin(t * 0.45);
    const guet = Math.max(0, k - 0.6) / 0.4;
    bassin.rotation.z = -5 * DEG;
    tete.position.y = baseTeteLocalY + Math.sin(t * Math.PI) * 0.004;
    tete.rotation.set(headPitchOffset + guet * 10 * DEG, -guet * 26 * DEG, (3 + serre * 0.6) * DEG);
    brasG.rotation.set(-38 * DEG, 0, (92 + serre) * DEG);
    brasD.rotation.set(-62 * DEG, 0, -24 * DEG);
    if (objetPivot) objetPivot.rotation.set(62 * DEG, 0, 20 * DEG);
    jambeG.rotation.z = 9 * DEG;
    jambeD.rotation.z = -4 * DEG;
    if (queue) queue.rotation.z = Math.sin(t * 2.6) * 7 * DEG;
    if (oreilleG) oreilleG.rotation.x = earBaseRotL.x - (4 + guet * 8) * DEG;
    if (oreilleD) oreilleD.rotation.x = earBaseRotR.x - (4 + guet * 8) * DEG;
    return;
  }

  if (animName === 'telephone') {
    // Séquence en 2 temps pilotée par rig.telPose.u (0→0.35 main à la poche, 0.35→1 sort le téléphone et le regarde)
    const pose = rig.telPose || { u: 1, assis: false };
    const u = Math.min(1, Math.max(0, pose.u));
    const lisse = (a, b, v) => {
      const k = Math.min(1, Math.max(0, (v - a) / (b - a)));
      return k * k * (3 - 2 * k);
    };
    const poche = lisse(0, 0.34, u);
    const leve = lisse(0.32, 1.0, u);
    // Petit rebond souple à l'arrivée devant le visage
    const elan = leve < 1 ? leve + Math.sin(leve * Math.PI) * 0.06 : 1;

    if (pose.assis) {
      bassin.position.y = 0.30;
      jambeG.rotation.x = -Math.PI / 2;
      jambeD.rotation.x = -Math.PI / 2;
    }

    const breath = Math.sin(t * Math.PI * 0.9) * 0.004;
    tete.position.y = baseTeteLocalY + breath;

    // 1) Main droite vers la poche droite (+X vers l'arrière, proche de la hanche), puis 2) ramenée devant le torse
    const armX = 24 * poche * (1 - leve) - 78 * elan;
    const armY = 22 * elan;
    const armZ = -BASE_ARM_Z / DEG + 12 * poche * (1 - leve) + 28 * elan;
    const micro = leve > 0.92 ? Math.sin(t * 2.4) * 1.6 : 0;
    brasD.rotation.set((armX + micro) * DEG, armY * DEG, armZ * DEG);

    // Main gauche accompagne naturellement en soutien
    const gBaseX = pose.assis ? -24 : 0;
    brasG.rotation.set(
      (gBaseX + (-46 - gBaseX) * leve + Math.sin(t * 2.1 + 1) * 1.5 * leve) * DEG,
      (-12 * leve) * DEG,
      BASE_ARM_Z - 20 * leve * DEG,
    );

    // Orientation du téléphone : tenu d'aplomb dans la paume, écran incliné vers le regard (+42° haut, -20° vers le nez)
    if (objetPivot) {
      objetPivot.rotation.set((125.1 * elan) * DEG, (-9.1 * elan) * DEG, (36.9 * elan) * DEG);
    }

    // Légère inclinaison du buste vers la poche puis redressé ; tête penchée sur l'écran
    torse.rotation.z = (4 * poche * (1 - leve) - 1.5 * leve) * DEG;
    torse.rotation.x = (3 * leve) * DEG;
    tete.rotation.x = headPitchOffset + (5 * poche * (1 - leve) + 15 * leve + Math.sin(t * 1.7) * 1.4 * leve) * DEG;
    tete.rotation.y = (-8 * leve + Math.sin(t * 1.1) * 2.2 * leve) * DEG;
    tete.rotation.z = (-3.5 * leve) * DEG;

    const earLag = Math.sin(t * Math.PI * 0.9 - 0.35) * 2.2 * DEG;
    if (oreilleG) oreilleG.rotation.x = earBaseRotL.x + earLag + 4 * leve * DEG;
    if (oreilleD) oreilleD.rotation.x = earBaseRotR.x + earLag + 4 * leve * DEG;
    if (queue) {
      if (pose.assis) queue.rotation.set(-14 * DEG, -82 * DEG, 0);
      else queue.rotation.y = Math.sin(t * 2.2) * 5 * DEG;
    }
    return;
  }

  if (animName === 'peche') {
    // Pilotée par rig.peche : `arme` (canne en arrière), `tend` (canne vers l'eau), `tire` (ça mord), `montre` (la prise à bout de bras)
    const { arme = 0, tend = 0, tire = 0, montre = 0 } = rig.peche || {};
    const souffle = Math.sin(t * 1.8);
    const lancer = tend * (1 - montre);
    // La canne en main, ni en arrière ni vers l'eau
    const porte = Math.max(0, 1 - arme - lancer) * (1 - montre);
    // Tout se passe sur le côté, jamais par-dessus la tête : la canne et le fil restent au large du bec, du museau, des oreilles et des chapeaux
    brasD.rotation.set((-9 * porte - 130 * arme - (58 + souffle * 1.5) * lancer - 15 * tire - 84 * montre) * DEG, 0, (-20 - 20 * porte - 54 * arme + 12 * lancer - 34 * tire + 14 * montre) * DEG);
    brasG.rotation.set((-40 * arme - 52 * lancer - 20 * tire - 84 * montre) * DEG, 0, (20 - 42 * lancer - 14 * montre) * DEG);
    if (objetPivot) objetPivot.rotation.set((64 * porte + 118 * arme + (112 + souffle * 2) * lancer + 6 * tire) * DEG, 0, (52 * porte + 6 * lancer + 12 * tire) * DEG);
    torse.rotation.x = (-9 * arme + 5 * lancer - 15 * tire - 5 * montre) * DEG;
    bassin.position.y = baseBassinY + Math.abs(Math.sin(t * 9)) * 0.02 * montre;
    tete.rotation.x = headPitchOffset + (8 * lancer - 6 * tire - 6 * montre) * DEG;
    tete.rotation.z = montre * Math.sin(t * 4.5) * 5 * DEG;
    if (tire) torse.rotation.z = Math.sin(t * 21) * 3 * tire * DEG;
    if (queue) queue.rotation.y = Math.sin(t * (2 + 6 * montre)) * (6 + 16 * montre) * DEG;
    return;
  }

  if (animName === 'tampon') {
    // Pilotée par rig.tampon : `leve` (le tampon en l'air), `frappe` (il s'abat dans l'autre main)
    const { leve = 0, frappe = 0 } = rig.tampon || {};
    const souffle = Math.sin(t * 1.8);
    const x = -88 - souffle * 1.5 - 52 * leve - 2 * frappe;
    const joint = Math.max(leve, frappe);
    brasD.rotation.set(x * DEG, 0, (-22 + 40 * frappe + 4 * leve) * DEG);
    brasG.rotation.set((-10 - 48 * joint) * DEG, 0, (20 - 34 * joint) * DEG);
    // À plat, quelle que soit la hauteur du bras ; un peu cassé en arrière quand il est levé
    if (objetPivot) {
      objetPivot.quaternion.copy(brasD.quaternion).invert();
      objetPivot.rotateX(-26 * leve * DEG);
    }
    torse.rotation.x = (-7 * leve + 7 * frappe) * DEG;
    tete.position.y = baseTeteLocalY + souffle * 0.004;
    tete.rotation.x = headPitchOffset + (-5 * leve + 8 * frappe) * DEG;
    if (queue) queue.rotation.y = Math.sin(t * 3) * 9 * DEG;
    return;
  }

  if (animName === 'casque') {
    // Pilotée par rig.casque : `leve` (les mains le tiennent au-dessus de la tête), `pose` (elles l'appuient sur les oreilles)
    const { leve = 0, pose = 0 } = rig.casque || {};
    const souffle = Math.sin(t * 1.8);
    const haut = Math.max(leve, pose);
    const x = -158 * leve - 118 * pose * (1 - leve);
    const z = 20 + (4 * leve + 18 * pose * (1 - leve)) * haut;
    brasD.rotation.set(x * DEG, 0, -z * DEG);
    brasG.rotation.set(x * DEG, 0, z * DEG);
    tete.position.y = baseTeteLocalY + souffle * 0.004 - 0.012 * pose * (1 - leve);
    // Une fois mis, il hoche la tête : il entend déjà la musique
    tete.rotation.x = headPitchOffset + (-8 * leve + 6 * pose * (1 - leve) + (1 - haut) * 5 * Math.max(0, Math.sin(t * 5.2))) * DEG;
    if (queue) queue.rotation.y = Math.sin(t * 3) * 9 * DEG;
    return;
  }

  if (animName === 'cabine') {
    // « En cabine ! », pilotée par rig.cabine. `cote` : le bras qui frappe la touche (1 : gauche, -1 : droit).
    // `leve` et `frappe` (0 à 1), `temps` (0 à 1 dans le temps, pour le balancement), `sens` (±1, un temps sur deux), `joie`, `peine`
    const { cote = 1, leve = 0, frappe = 0, temps = 0, sens = 1, joie = 0, peine = 0 } = rig.cabine || {};
    const [actif, libre] = cote > 0 ? [brasG, brasD] : [brasD, brasG];
    const creux = Math.exp(-temps * 5) * (1 - peine);
    bassin.position.y = baseBassinY - creux * 0.016 - frappe * 0.012 + joie * Math.abs(Math.sin(t * 11)) * 0.045;
    bassin.scale.set(1 + creux * 0.02 + frappe * 0.03, 1 - creux * 0.03 - frappe * 0.05, 1 + creux * 0.02 + frappe * 0.03);
    // Il se penche sur la touche quand il appuie
    torse.rotation.z = cote * (4 * leve - 11 * frappe) * DEG + sens * creux * 2.5 * DEG;
    torse.rotation.x = 14 * peine * DEG;
    // Le bras part devant lui, s'arme au-dessus de la touche, puis s'abat, tendu
    actif.rotation.set((-52 - 92 * leve - 26 * frappe) * DEG, 0, cote * (48 - 14 * leve + 14 * frappe) * DEG);
    // L'autre bras bat la mesure, saute de joie, ou pend
    libre.rotation.set((-34 - creux * 26 + 30 * peine) * DEG * (1 - joie), 0, -cote * (24 + 112 * joie - 10 * peine) * DEG);
    if (joie) actif.rotation.set(-52 * (1 - joie) * DEG, 0, cote * (48 + 88 * joie) * DEG);
    tete.rotation.set(headPitchOffset + (creux * 6 + frappe * 7 + 20 * peine - 8 * joie) * DEG, cote * (13 + 7 * leve) * DEG * (1 - joie), sens * creux * 5 * DEG);
    if (oreilleG) oreilleG.rotation.x = earBaseRotL.x + (creux * 9 + peine * 22) * DEG;
    if (oreilleD) oreilleD.rotation.x = earBaseRotR.x + (creux * 9 + peine * 22) * DEG;
    if (queue) queue.rotation.y = sens * (8 + 14 * joie) * creux * DEG;
    return;
  }

  if (animName === 'allonge') {
    // Couché sur le dos (le lieu couche le groupe) : pattes molles, ventre qui se soulève
    const souffle = Math.sin(t * 1.5);
    bassin.scale.set(1 + souffle * 0.012, 1, 1 + souffle * 0.045);
    brasG.rotation.set(-34 * DEG - souffle * 3 * DEG, 0, -16 * DEG);
    brasD.rotation.set(-8 * DEG, 0, -58 * DEG);
    jambeG.rotation.set(-10 * DEG, 0, 10 * DEG);
    jambeD.rotation.set(-4 * DEG, 0, -12 * DEG);
    tete.rotation.set(4 * DEG, 0, 7 * DEG);
    return;
  }

  if (animName === 'balayer') {
    // Le balai suit le torse : c'est lui qui pivote
    const s = Math.sin(t * 3.4);
    bassin.rotation.x = 6 * DEG;
    bassin.position.x = s * 0.014;
    torse.rotation.y = s * 21 * DEG;
    brasG.rotation.set(-74 * DEG, 0, -26 * DEG);
    brasD.rotation.set(-58 * DEG, 0, 4 * DEG);
    tete.rotation.set(7 * DEG, -s * 12 * DEG, -s * 3 * DEG);
    if (queue) queue.rotation.y = -s * 16 * DEG;
    return;
  }

  if (animName === 'fouiller') {
    // Penché dans le tiroir, une patte après l'autre
    const s = Math.sin(t * 8.5);
    bassin.rotation.x = 13 * DEG;
    bassin.position.y = baseBassinY + Math.abs(s) * 0.012;
    brasG.rotation.set((-112 - s * 30) * DEG, 0, 4 * DEG);
    brasD.rotation.set((-112 + s * 30) * DEG, 0, -4 * DEG);
    tete.rotation.set(2 * DEG, Math.sin(t * 2.1) * 15 * DEG, s * 4 * DEG);
    if (queue) queue.rotation.y = Math.sin(t * 6) * 22 * DEG;
    return;
  }

  if (animName === 'porter') {
    // Les deux bras devant, un peu cambré sous le poids
    bassin.rotation.x = -5 * DEG;
    brasG.rotation.set(-82 * DEG, 0, 10 * DEG);
    brasD.rotation.set(-82 * DEG, 0, -10 * DEG);
    tete.rotation.set(-6 * DEG, 0, Math.sin(t * 2) * 3 * DEG);
    return;
  }

  if (animName === 'contempler') {
    // Sur la pointe des pieds, les pattes vers la vitre
    const hisse = (0.5 + 0.5 * Math.sin(t * 0.9)) * 0.022;
    bassin.position.y = baseBassinY + hisse;
    brasG.rotation.set(-118 * DEG, 0, 16 * DEG);
    brasD.rotation.set(-118 * DEG, 0, -16 * DEG);
    tete.rotation.set(-9 * DEG, Math.sin(t * 0.55) * 22 * DEG, Math.sin(t * 0.8) * 5 * DEG);
    if (queue) queue.rotation.y = Math.sin(t * 2.2) * 24 * DEG;
    return;
  }

  if (animName === 'danser') {
    const w = t * Math.PI * 1.9;
    const s = Math.sin(w);
    const temps = Math.abs(s);
    bassin.position.set(s * 0.028, baseBassinY + temps * 0.03, 0);
    bassin.rotation.set(0, Math.sin(w * 0.5) * 16 * DEG, s * 9 * DEG);
    const etire = (temps - 0.5) * 0.07;
    bassin.scale.set(1 - etire * 0.6, 1 + etire, 1 - etire * 0.6);
    brasG.rotation.set((-50 - s * 40) * DEG, 0, 34 * DEG);
    brasD.rotation.set((-50 + s * 40) * DEG, 0, -34 * DEG);
    jambeG.rotation.x = Math.max(0, s) * -26 * DEG;
    jambeD.rotation.x = Math.max(0, -s) * -26 * DEG;
    tete.rotation.set(temps * 6 * DEG, 0, -s * 11 * DEG);
    if (queue) queue.rotation.y = s * 24 * DEG;
    return;
  }

  if (animName === 'arroser') {
    // L'arrosoir suit le torse, qui se penche pour verser
    const verse = 0.5 + 0.5 * Math.sin(t * 1.3);
    torse.rotation.x = (5 + verse * 13) * DEG;
    torse.rotation.y = Math.sin(t * 0.8) * 9 * DEG;
    brasG.rotation.set(-76 * DEG, 0, -4 * DEG);
    brasD.rotation.set(-76 * DEG, 0, 4 * DEG);
    tete.rotation.set((-4 - verse * 5) * DEG, 0, Math.sin(t * 1.3) * 5 * DEG);
    if (queue) queue.rotation.y = Math.sin(t * 2.4) * 16 * DEG;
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
