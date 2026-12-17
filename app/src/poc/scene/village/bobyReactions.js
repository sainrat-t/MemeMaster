/**
 * Contrôleur partagé pour les réactions et l'attitude calme de Boby.
 * Empêche Boby de saluer en boucle indéfiniment : un salut d'accueil (2,2 s),
 * puis posture calme au repos, et des émotions/animations variées à chaque tap.
 */

export const BOBY_REACTIONS = [
  {
    expr: 'emerveille',
    anim: 'applaudir',
    duration: 2.2,
    line: 'Bravo pour ta sélection ! J’ai hâte de lancer la projection !',
  },
  {
    expr: 'fier',
    anim: 'repos',
    duration: 2.4,
    line: 'Le cinéma du village n’a jamais eu autant d’allure.',
  },
  {
    expr: 'calcul',
    anim: 'tenir',
    duration: 2.3,
    line: 'Je vérifie les combos et les entrées… tout est sous contrôle !',
  },
  {
    expr: 'surpris',
    anim: 'saluer',
    duration: 2.0,
    line: 'Oh ! Un nouveau pack t’attend peut-être au guichet ?',
  },
  {
    expr: 'joyeux',
    anim: 'applaudir',
    duration: 2.1,
    line: 'Installe-toi bien, la séance va bientôt commencer !',
  },
  {
    expr: 'fatigue',
    anim: 'repos',
    duration: 2.5,
    line: 'Pfiou… même le groom du cinéma s’accorde un petit entracte.',
  },
];

export function createBobyBehavior(boby, { idleAnim = 'repos', greetDuration = 2.2 } = {}) {
  let idx = -1;
  let timer = greetDuration;
  let active = Boolean(greetDuration > 0);

  if (boby) {
    boby.setExpression('joyeux');
    boby.play(active ? 'saluer' : idleAnim);
  }

  return {
    update(dt) {
      if (!active || !boby) return;
      timer -= dt;
      if (timer <= 0) {
        active = false;
        boby.setExpression('joyeux');
        boby.play(idleAnim);
      }
    },
    triggerNextReaction() {
      idx = (idx + 1) % BOBY_REACTIONS.length;
      const r = BOBY_REACTIONS[idx];
      if (boby) {
        boby.setExpression(r.expr);
        boby.play(r.anim);
      }
      timer = r.duration;
      active = true;
      return r;
    },
  };
}
