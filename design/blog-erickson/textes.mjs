/**
 * Les textes du blog d'Erickson. Aucun texte libre : le serveur donne des faits, on en tire les angles vrais,
 * du plus fort au plus banal, et on prend dans la réserve la phrase qui a servi il y a le plus longtemps.
 *
 * Un angle servi l'une des deux semaines d'avant laisse la place au suivant, sinon « record » ferait la une tout l'automne.
 * Les cas courants (première victoire, retour, semaine sans fait marquant, Trio de genre) ont les plus grandes réserves.
 *
 * Règles d'écriture : des phrases simples, qui disent d'abord ce qui s'est passé. Une phrase tient seule ; elle ne parle
 * jamais du joueur (ni accord, ni « il » ou « elle »), donc la même va à tout le monde ; elle ne dit rien que les faits ne prouvent pas.
 * Une phrase qui demande un fait absent ({second}, {iles}…) est écartée du tirage.
 */
export const nb = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
export const pts = (n) => `${nb(n)}\u00a0point${n > 1 ? 's' : ''}`;

/** Angles de la une, du plus fort au plus banal. `vrai` lit les faits, `t` : titres, `p` : phrases. */
export const UNE = [
  { id: 'egalite', vrai: (f) => f.second != null && f.score === f.second,
    t: ['Égalité parfaite', 'Deux cinémas en tête', 'Match nul', 'Deux victoires pour une semaine'],
    p: ['Deux cinémas finissent à {score}. J’ai recompté trois fois.', 'Les deux premiers ont le même score : {score}.', '{score} partout. J’ai pris le ferry deux fois.'] },
  { id: 'record', vrai: (f) => f.semaines >= 4 && f.score > f.record,
    t: ['Record battu', 'Le meilleur score de l’archipel', 'Nouveau record', 'Du jamais vu'],
    p: ['{score} : c’est le nouveau record de l’archipel. L’ancien était de {record}.', 'Le record était de {record}. Il passe à {score}.', 'Avec {score}, ce cinéma bat le record de l’archipel.', 'Personne n’avait jamais fait {score}. J’ai dû refaire ma page des records.'] },
  { id: 'mince', vrai: (f) => f.second != null && (f.score - f.second) / f.score < 0.03,
    t: ['Gagné de justesse', 'Ça s’est joué à rien', 'Une fin très serrée', 'Suspense jusqu’au bout'],
    p: ['{score}, et seulement {ecart} d’avance sur le deuxième.', 'Première place avec {score}. Le deuxième est à {ecart}, j’ai vérifié deux fois.', 'Victoire avec {score}. Il restait {ecart} d’écart.'] },
  { id: 'serie3', vrai: (f) => f.serie >= 3,
    t: ['Et de {serie}', 'Encore ce cinéma', 'Toujours en tête', '{serie} semaines au sommet'],
    p: ['{serie} victoires de suite, cette fois avec {score}.', '{score} et une {serie}e victoire d’affilée. Je connais le trajet par cœur.', '{serie} semaines de suite à la première place. Score de la semaine : {score}.'] },
  { id: 'ecrase', vrai: (f) => f.second != null && f.score > 2 * f.second,
    t: ['Loin devant', 'Une victoire écrasante', 'Aucun suspense', 'Plus du double du deuxième'],
    p: ['{score}, plus du double du deuxième.', 'Victoire avec {score}. Le deuxième est à {ecart}.', '{ecart} d’avance, rien que ça. Le score : {score}.', 'Le deuxième fait {second}. Ici, on est à {score}.'] },
  { id: 'retour', vrai: (f) => f.dejaGagne && f.serie === 1,
    t: ['De retour en tête', 'Un retour réussi', 'Content de revenir ici', 'La première place, encore une fois', 'Je connais déjà le chemin', 'Une victoire de plus', 'Même quai, nouvelle photo', 'Revoilà ce cinéma'],
    p: ['Ce cinéma avait déjà gagné. Il revient en tête avec {score}.', '{score} et une nouvelle victoire. J’étais déjà venu ici.', 'Retour à la première place avec {score}.', 'Une photo de plus pour ce cinéma, qui gagne avec {score}.', 'Je suis déjà passé sur cette île. J’y reviens pour {score}.', 'Victoire numéro {fois} cette année, avec {score}.', 'Ce cinéma reprend la tête avec {score}. Le deuxième est à {ecart}.', '{score} : ce cinéma retrouve la première place.'] },
  { id: 'serie2', vrai: (f) => f.serie === 2,
    t: ['Deux de suite', 'Le doublé', 'Je n’ai pas changé d’île', 'On prend les mêmes'],
    p: ['Deuxième victoire de suite, avec {score}.', '{score} cette semaine. La semaine dernière, c’était déjà ce cinéma.', 'Deux semaines, deux victoires. Le score : {score}.', 'Le ferry m’a ramené au même endroit. Ce cinéma gagne encore, avec {score}.'] },
  { id: 'premiere', vrai: (f) => f.semaines >= 4 && !f.dejaGagne,
    t: ['Première victoire', 'Un nouveau cinéma en tête', 'Une nouvelle île sur ma carte', 'Bienvenue à la une', 'Je découvre cette île', 'Un cinéma à découvrir', 'Ma première photo ici', 'Retenez ce cinéma', 'Une entrée remarquée', 'Nouvelle île, nouvelle photo', 'Jamais vu à cette place', 'Une adresse à noter', 'Première une', 'Il était temps de venir ici'],
    p: ['Première victoire pour ce cinéma, avec {score}.', '{score} et une première place. J’ai ajouté l’île à ma carte.', 'Ce cinéma n’avait jamais gagné. C’est fait, avec {score}.', 'Je ne connaissais pas cette île. Le score : {score}.', '{score} pour une première victoire. J’ai fait la photo devant l’entrée.', 'C’est la {iles}e île de mon journal cette année. Le score : {score}.', 'Une première victoire avec {ecart} d’avance. Le score : {score}.', 'J’ai demandé mon chemin au port. Ce cinéma gagne pour la première fois, avec {score}.', 'Une nouvelle adresse dans mon carnet : {score} et la première place.', '{score}. Avant cette semaine, ce cinéma n’avait jamais été premier.', 'Je n’étais jamais venu ici. Il a suffi de {score}.', 'Il fallait battre {second}. Ce cinéma l’a fait pour la première fois, avec {score}.', 'Tout nouveau en première place, et déjà {score}.', 'Première victoire avec {score}. J’ai fait le tour de l’île avant de repartir.'] },
];

/** Angles tirés des combos du gagnant. `un` : le combo dans une phrase. Un sticker peut avoir ajouté le trait : on parle des salles, pas du film. */
export const COMBOS = {
  quinte_de_genre: { un: 'une Quinte de genre', t: ['Cinq salles, un seul genre', 'Le même genre partout', 'Un genre, et rien d’autre'], p: ['Le même genre dans les cinq salles : c’est une Quinte de genre.', 'La Quinte de genre est réussie, cinq salles sur cinq.', 'Cinq salles, un seul genre, et une Quinte de genre.'] },
  exception_culturelle: { un: 'une Exception Culturelle', t: ['Une semaine à la française', 'Cocorico', 'Cinq salles à la française'], p: ['Exception Culturelle dans les cinq salles.', 'L’Exception Culturelle est réussie, cinq salles sur cinq.', 'J’ai compté cinq salles à la française : c’est une Exception Culturelle.'] },
  tour_du_monde: { un: 'un Tour du Monde', t: ['Cinq salles, cinq pays', 'Le tour du monde en cinq salles', 'Un pays par salle'], p: ['Un pays différent dans chaque salle : c’est un Tour du Monde.', 'Le Tour du Monde est réussi : cinq salles, cinq pays.', 'Cinq pays à l’affiche, donc un Tour du Monde. Moi, je n’ai pris que le ferry.'] },
  nuit_us: { un: 'une Nuit US', t: ['Une semaine à l’américaine', 'Direction Hollywood', 'Cinq salles à l’américaine'], p: ['Nuit US dans les cinq salles.', 'La Nuit US est réussie, cinq salles sur cinq.', 'J’ai compté cinq salles à l’américaine : c’est une Nuit US.'] },
  circuit_inde: { un: 'un Circuit Indé', t: ['Les petits films en tête', 'Petites sorties, grand score', 'La victoire des petites sorties'], p: ['Des petites sorties dans les cinq salles : c’est un Circuit Indé.', 'Le Circuit Indé est réussi, cinq salles sur cinq.', 'Un Circuit Indé à la première place, ça me fait plaisir.'] },
  cycle_acteur_3: { un: 'un Cycle Acteur', t: ['Le même nom sur trois affiches', 'Trois salles pour une star', 'Trois rôles la même semaine'], p: ['Le même nom à l’affiche dans trois salles : c’est un Cycle Acteur.', 'Le Cycle Acteur est réussi, avec trois salles.', 'Trois salles, une seule star, et un Cycle Acteur.'] },
  cycle_acteur_2: { un: 'un Cycle Acteur', t: ['Le même nom sur deux affiches', 'Deux salles pour une star', 'Deux rôles la même semaine'], p: ['Le même nom à l’affiche dans deux salles : c’est un Cycle Acteur.', 'Le Cycle Acteur est réussi, avec deux salles.', 'Deux salles, une seule star, et un Cycle Acteur.'] },
  double_real: { un: 'un Double Réal', t: ['Deux salles, une signature', 'Une signature, deux affiches', 'La même signature deux fois'], p: ['La même signature dans deux salles : c’est un Double Réal.', 'Le Double Réal est réussi.', 'J’ai lu deux fois le même nom à la réalisation : Double Réal.'] },
  seance_express: { un: 'une Séance Express', t: ['Court et efficace', 'Une semaine rapide', 'Pas une minute de trop'], p: ['Toute la programmation tient en huit heures : c’est une Séance Express.', 'La Séance Express est réussie. J’ai eu le temps de rentrer pour dîner.', 'Des séances courtes, et une Séance Express à la clé.'] },
  marathon: { un: 'un Marathon', t: ['Une très longue semaine', 'Il fallait tenir jusqu’au bout', 'Les longs films en tête'], p: ['Plus de onze heures de programme : c’est un Marathon.', 'Le Marathon est réussi. J’avais pris un coussin.', 'Des séances longues, et un Marathon à la clé.'] },
  les_increvables: { un: 'les Increvables', t: ['Les anciens tiennent bon', 'Toujours à l’affiche', 'Vieux films, bon score'], p: ['Au moins trois films en quatrième semaine ou plus : ce sont les Increvables.', 'Les Increvables sont réussis, avec au moins trois films déjà anciens.', 'Des films déjà anciens, et le combo des Increvables.'] },
  trio_de_genre: { un: 'un Trio de genre', t: ['Trois salles, un genre', 'Le même genre trois fois', 'Trois films qui vont ensemble', 'Un genre à l’honneur', 'Trois portes, une même idée', 'Le trio de la semaine', 'Un goût bien précis', 'Trois films, même rayon'],
    p: ['Trois salles du même genre : c’est un Trio de genre.', 'Le Trio de genre est réussi.', 'Trois films vont ensemble, et le Trio de genre compte.', 'Un Trio de genre complète la programmation.', 'J’ai compté trois salles du même genre : Trio de genre.', 'Le même genre dans trois salles, donc un Trio de genre.', 'Un Trio de genre s’ajoute au score.', 'Côté combo, un Trio de genre.', 'Au tableau des combos : un Trio de genre.', 'Trois films du même rayon dans mon vidéoclub, et un Trio de genre ici.'] },
};
const ORDINAIRE = { id: 'ordinaire', t: ['La première place', 'En tête cette semaine', 'Le cinéma de la semaine', 'Cap sur cette île', 'Le meilleur score', 'Numéro 1', 'Du beau travail', 'La photo de la semaine', 'Bien joué', 'Une bonne semaine', 'Le score à battre', 'Une victoire méritée', 'Tout en haut du classement', 'La bonne programmation'],
  p: ['Première place avec {score}. Le deuxième est à {ecart}.', '{score} : c’est le meilleur score de la semaine.', 'Ce cinéma termine en tête avec {score}.', 'Il fallait faire mieux que {second}. C’est fait, avec {score}.', 'Personne n’a fait mieux que {score} cette semaine.', 'J’ai pris le premier ferry. Sur place : {score} et une photo.', '{score}, et {ecart} d’avance. La photo est faite.', 'Victoire avec {score}. Allez voir la programmation.', 'Le meilleur score de la semaine est ici : {score}.', '{score}. Les {autres} autres cinémas sont derrière.', 'Cette semaine, le ferry m’emmène ici. Le score : {score}.', 'La première place se joue à {score} cette semaine.', 'J’ai noté {score} en haut de la page. Personne n’est passé devant.', 'Un score de {score}, et la première place de l’archipel.'] };
const SANS_COMBO = ['Il n’y a aucun combo dans la programmation.', 'Sans combo : les films ont suffi.', 'Pas de combo cette semaine, juste de bons choix.', 'Et sans un seul combo.', 'Aucun combo : chaque film a compté pour lui-même.', 'Je n’ai trouvé aucun combo dans les salles.', 'Pas de combo, et ça passe quand même.', 'Côté combo, rien. Le score vient des films.', 'Le tout sans combo.', 'Zéro combo : tout vient des cassettes.'];

const TROU = /\{(\w+)\}/g;
const complet = (s, v) => [...s.matchAll(TROU)].every(([, k]) => v[k] != null && v[k] !== '');
const remplir = (s, v) => s.replace(TROU, (_, k) => { if (v[k] == null || v[k] === '') throw new Error(`« ${k} » manque : ${s}`); return v[k]; });
/** La phrase la moins récemment servie, parmi celles dont on a tous les faits et qui ne répètent pas le titre. `memoire` : les phrases déjà parues, la plus récente en dernier. */
const tirer = (l, memoire, v = {}, titre = null) => { const ok = l.filter((p) => complet(p, v)), cle = titre?.toLowerCase().replace(/^(les?|la|une?) /, ''), sans = cle ? ok.filter((p) => !p.toLowerCase().includes(cle)) : ok; const s = (sans.length ? sans : ok).sort((a, b) => memoire.lastIndexOf(a) - memoire.lastIndexOf(b))[0]; memoire.push(s); return remplir(s, v); };

export const angles = (f) => UNE.filter((a) => a.vrai(f)).map((a) => a.id);

/**
 * La une. `f` : { score, second, record, semaines, serie, dejaGagne, combos }, et si on les connaît
 * `iles` (îles numéro 1 cette année, celle-ci comprise), `fois` (victoires de ce cinéma cette année), `inscrits` (cinémas classés).
 * Sans score : relâche.
 */
export function une(f, memoire = []) {
  if (f.score == null) return { angle: 'relache', titre: 'Pas de séance', texte: 'Aucun cinéma n’a joué cette semaine. Je suis resté au vidéoclub.' };
  const v = { score: pts(f.score), record: pts(f.record ?? 0), serie: f.serie, second: f.second > 0 ? pts(f.second) : null, ecart: f.second > 0 && f.score > f.second ? pts(f.score - f.second) : null,
    iles: f.iles > 1 ? f.iles : null, fois: f.fois > 1 ? f.fois : null, autres: f.inscrits > 2 ? nb(f.inscrits - 1) : null };
  const combo = COMBOS[f.combos?.find((c) => COMBOS[c])];
  const vrais = UNE.filter((a) => a.vrai(f)).map((a) => ({ id: a.id, t: a.t, p: a.p }));
  // Le combo fait un titre à lui seul ; sans combo, il reste l'angle ordinaire.
  vrais.push(combo ? { id: 'combo', t: combo.t, p: ORDINAIRE.p } : ORDINAIRE);
  const recents = memoire.filter((s) => s.startsWith('angle:')).slice(-2);
  const fort = vrais.find((a) => a.id === 'egalite' || !recents.includes(`angle:${a.id}`)) ?? vrais[0];
  memoire.push(`angle:${fort.id}`);
  const titre = tirer(fort.t, memoire, v);
  return { angle: fort.id, titre, texte: `${tirer(fort.p, memoire, v, titre)} ${tirer(combo ? combo.p : SANS_COMBO, memoire)}` };
}

const BRAQUAGE = {
  boitier: ['« {titre} », en boîtier {boitier}, rapporte plus de la moitié des points.', 'La bonne cassette : « {titre} », en boîtier {boitier}.', '« {titre} » en boîtier {boitier}, au bon moment.', 'Le gros coup vient de « {titre} », en boîtier {boitier}.'],
  simple: ['« {titre} », dans un boîtier tout simple.', 'La bonne cassette : « {titre} », sans boîtier spécial.', 'Le gros coup vient de « {titre} », en boîtier normal.', 'Pas besoin de boîtier spécial avec « {titre} ».'] };
export const braquage = (e, m = []) => e && `${tirer(e.boitier && e.sans * 2 >= e.total ? BRAQUAGE.boitier.slice(1) : e.boitier ? BRAQUAGE.boitier : BRAQUAGE.simple, m, e)} Sans cette cassette, le score serait de ${nb(e.sans)}.`;
export function inde(e, m = []) {
  if (!e) return null;
  const c = e.combos.map((k) => COMBOS[k]?.un).filter(Boolean).slice(0, 2);
  const debut = tirer(['Un petit film, mais un bon score.', 'Une petite sortie, beaucoup de points.', 'Le petit film qu’il fallait choisir.', 'Une petite sortie bien repérée.', 'Un petit film bien placé.'], m);
  return `${debut} ${c.length ? `Avec ${c.join(' et ')}.` : 'Et sans combo.'}`;
}

/** « Ton cinéma ». `f` : { rang, score, premier, podium, dixieme, reconduit }. */
export function tonCinema(f) {
  if (f.reconduit) return 'Programmation reconduite, hors classement';
  if (f.rang == null) return 'Pas de séance cette semaine';
  const vers = (cible, lieu) => (cible === f.score ? `À égalité avec ${lieu.le}` : `À ${pts(cible - f.score)} ${lieu.du}`);
  if (f.rang === 1) return 'C’est ta photo, là-haut';
  if (f.rang <= 3) return vers(f.premier, { le: 'la première place', du: 'de la première place' });
  if (f.rang <= 10) return vers(f.podium, { le: 'le podium', du: 'du podium' });
  return vers(f.dixieme, { le: 'le top 10', du: 'du top 10' });
}

/** La carte du festival. `f` : { etat, seances, points, suivant: { nom, reste }, rang, inscrits, rare, cadeau, gagnes, jours }. */
export const cinqPourCent = (inscrits) => Math.max(1, Math.ceil(inscrits * 0.05));
export function festival(f) {
  const top = f.rang != null && f.rang <= cinqPourCent(f.inscrits);
  if (f.etat === 'annonce') return f.jours > 1 ? `Ouverture dans ${f.jours} jours.` : 'Ouverture demain.';
  if (f.etat === 'ouvert') return `Rejoins le festival et reçois ${f.cadeau}. Les autres objets se gagnent avec tes points.`;
  if (f.etat === 'fini') {
    if (f.rang == null) return 'Le festival est terminé.';
    if (top) return `Le festival est terminé. Tu gagnes l’objet le plus rare : ${f.rare}.`;
    return `Le festival est terminé. Objets gagnés : ${f.gagnes} sur 4.`;
  }
  if (!f.seances) return 'Tu participes. Ton prochain Tape Report sera le premier à compter.';
  if (top) return `${pts(f.points)}. Tu es dans les 5\u00a0% de tête : garde ta place pour gagner l’objet le plus rare, ${f.rare}.`;
  return f.suivant ? `${pts(f.points)} au total. Encore ${pts(f.suivant.reste)} pour gagner : ${f.suivant.nom}.` : `${pts(f.points)} au total, tous les paliers sont passés. Il reste un objet, pour les 5\u00a0% de tête : ${f.rare}.`;
}
