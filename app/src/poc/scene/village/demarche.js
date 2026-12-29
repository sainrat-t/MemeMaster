/**
 * Démarche du villageois : trottinement calé sur la distance parcourue.
 *
 * La pose de marche se mélange à la pose en cours (repos, tenir…) au lieu de la remplacer :
 * on part, on ralentit et on s'arrête sans saut, et un objet tenu reste droit dans la main.
 */

import { GABARIT } from './especes.js';

const DEG = Math.PI / 180;
const BRAS_Z = GABARIT.brasAngleDeg * DEG;
/** Vitesse (unités/s) à laquelle la foulée est la plus ample. */
const PLEINE_VITESSE = 3.9;

/**
 * Où la patte touche le sol, après son point le plus avancé (rad, mesuré sur le modèle : 0,7 à 0,9).
 * Un peu avancé : le son met 20 à 30 ms à sortir d'un téléphone.
 */
const CONTACT = Math.PI / 2 + 0.6;
const rangPas = (phase) => Math.floor((phase - CONTACT) / Math.PI);

const melange = (a, b, u) => a + (b - a) * u;
const adouci = (u) => u * u * (3 - 2 * u);

/** Photographie les pivots, pour fondre une pose dans une autre. */
function creerPose(pivots) {
  const v = pivots.map((p) => ({ p: p.position.clone(), q: p.quaternion.clone(), s: p.scale.clone() }));
  return {
    prendre() {
      pivots.forEach((p, i) => {
        v[i].p.copy(p.position);
        v[i].q.copy(p.quaternion);
        v[i].s.copy(p.scale);
      });
    },
    /** Ramène les pivots vers la pose gardée : 1 = pose gardée, 0 = pose actuelle. */
    fondre(u) {
      pivots.forEach((p, i) => {
        p.position.lerp(v[i].p, u);
        p.quaternion.slerp(v[i].q, u);
        p.scale.lerp(v[i].s, u);
      });
    },
  };
}

export function creerDemarche(rig) {
  const pivots = [
    rig.bassin, rig.torse, rig.tete, rig.brasG, rig.brasD, rig.jambeG, rig.jambeD,
    rig.queue, rig.oreilleG, rig.oreilleD, rig.objetPivot,
  ].filter(Boolean);
  const hanche = rig.jambeG.position.y;
  const base = creerPose(pivots);
  const avant = creerPose(pivots);
  let phase = 0;
  let poids = 0;
  let allure = 0;
  let penche = 0;
  let fondu = 0;
  let arret = 9;
  let pas = 0;

  function poser(tient) {
    const { bassin, tete, brasG, brasD, jambeG, jambeD, queue, oreilleG, oreilleD, oreilleBase } = rig;
    const a = allure;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    // Le corps monte quand les pattes s'écartent, retombe quand elles se croisent
    const saut = s * s;
    const incline = melange(3, 11, a) * DEG;

    bassin.position.y += melange(0.012, 0.05, a) * saut;
    bassin.position.x = -s * 0.012;
    bassin.rotation.set(incline, -s * melange(5, 9, a) * DEG, s * melange(5.5, 4, a) * DEG + penche);
    const etire = (saut - 0.5) * melange(0.035, 0.085, a);
    bassin.scale.set(1 - etire * 0.6, 1 + etire, 1 - etire * 0.6);

    // La tête reste vers l'avant et suit avec un léger retard
    tete.rotation.x += -incline * 0.75 + Math.sin(phase * 2 - 0.9) * melange(1.5, 3.2, a) * DEG;
    tete.rotation.y += s * melange(3.5, 6, a) * DEG;
    tete.rotation.z += -Math.sin(phase - 0.45) * melange(4, 3, a) * DEG - penche * 0.6;

    // Petits pas : la patte qui avance se replie et se lève
    const ampl = melange(24, 44, a) * DEG;
    const leveG = Math.max(0, -c);
    const leveD = Math.max(0, c);
    jambeG.rotation.set(s * ampl - incline * 0.6, 0, 0);
    jambeD.rotation.set(-s * ampl - incline * 0.6, 0, 0);
    jambeG.position.y = hanche + leveG * 0.012;
    jambeD.position.y = hanche + leveD * 0.012;
    jambeG.scale.y = 1 - leveG * melange(0.16, 0.3, a);
    jambeD.scale.y = 1 - leveD * melange(0.16, 0.3, a);

    // Bras un peu écartés, comme pour garder l'équilibre
    const bal = Math.sin(phase - 0.2) * melange(26, 46, a) * DEG;
    const ecart = BRAS_Z + melange(4, 20, a) * DEG + saut * 6 * DEG;
    if (tient !== 'deux') brasG.rotation.set(-bal, 0, ecart);
    if (tient) brasD.rotation.x += Math.sin(phase * 2 - 0.6) * 4 * DEG;
    else brasD.rotation.set(bal, 0, -ecart);

    const rebondOreille = Math.sin(phase * 2 - 1.3) * melange(4, 11, a) * DEG;
    const g = oreilleBase?.left || { x: 0, y: 0, z: 0 };
    const d = oreilleBase?.right || { x: 0, y: 0, z: 0 };
    if (oreilleG) oreilleG.rotation.set(g.x - rebondOreille, g.y, g.z + rebondOreille * 0.5);
    if (oreilleD) oreilleD.rotation.set(d.x - rebondOreille, d.y, d.z - rebondOreille * 0.5);
    if (queue) queue.rotation.set(Math.sin(phase * 2 - 0.8) * 7 * DEG, Math.sin(phase - 0.7) * melange(14, 22, a) * DEG, 0);
  }

  return {
    /** Nombre de pattes posées en marchant. Une de plus : c'est l'instant du bruit de pas. */
    get pas() {
      return pas;
    },
    /** À appeler juste avant de changer d'animation : la suivante part de la pose affichée. */
    changer() {
      avant.prendre();
      fondu = 1;
    },
    /** Après la pose de base. `vitesse` en unités/s, `virage` en rad/s. `tient` : '', 'droite' ou 'deux' mains prises. */
    appliquer(dt, vitesse, virage, tient) {
      const marche = vitesse > 0.05;
      if (marche && poids < 0.02) phase = 0;
      if (!marche && poids > 0.6 && arret > 1) arret = 0;
      if (marche) arret = 9;
      else arret += dt;
      poids = Math.max(0, Math.min(1, poids + (marche ? dt / 0.13 : -dt / 0.2)));
      const cible = Math.min(1, vitesse / PLEINE_VITESSE);
      if (marche) allure += (cible - allure) * (1 - Math.exp(-dt * 10));
      penche += (Math.max(-0.16, Math.min(0.16, -virage * 0.03)) - penche) * (1 - Math.exp(-dt * 9));

      if (poids > 0) {
        // Longueur d'un cycle (deux pas) : aucun glissement des pattes au sol
        const rang = rangPas(phase);
        phase += (Math.max(vitesse, 0.5) * dt * Math.PI * 2) / melange(0.5, 1.42, allure);
        if (marche && rangPas(phase) > rang) pas += 1;
        base.prendre();
        poser(tient);
        base.fondre(1 - adouci(poids));
      }
      // Petit tassement élastique à l'arrêt
      if (arret < 0.6) {
        const k = Math.exp(-arret * 8) * Math.sin(arret * 20) * 0.06 * (0.4 + allure);
        rig.bassin.scale.set(rig.bassin.scale.x + k * 0.6, rig.bassin.scale.y - k, rig.bassin.scale.z + k * 0.6);
      }
      if (fondu > 0) {
        fondu = Math.max(0, fondu - dt / 0.2);
        avant.fondre(adouci(fondu));
      }
    },
    /** Remet à neutre ce que les autres animations ne règlent pas. */
    neutraliser() {
      rig.bassin.scale.set(1, 1, 1);
      for (const j of [rig.jambeG, rig.jambeD]) {
        j.position.y = hanche;
        j.scale.set(1, 1, 1);
      }
    },
  };
}
