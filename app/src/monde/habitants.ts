/**
 * Les habitants : amis du Ciné-Club et passants. Ils se promènent, s'assoient, entrent dans les maisons,
 * bavardent entre eux et saluent le joueur. Un passant n'a pas de nom : ce n'est pas un vrai joueur.
 * Les gens de métier (facteur, gérant du vidéoclub) tiennent leur comptoir ; le facteur fait aussi sa tournée.
 * Lazare ne quitte pas son bateau, ni Joseph le bord du quai, sauf quand il fait la sieste dans son hamac. Émile fait sa ronde dans sa cabine.
 */
import * as THREE from 'three';
import { getEspecesLancementList } from '../poc/scene/village/especes.js';
import { ACCESSOIRES, CHAPEAUX, TENUES } from '../poc/scene/village/vestiaire.js';
import { bloque, type Point2 } from './chemin';
import { creerHumeurs, type Humeur } from './humeurs';
import { hasard } from './lot';
import type { Etape, Lieu, LieuId, Personnage } from './types';
import { TAILLE, hauteurAssise, tourner, versPnj, versVillageois, visagePnj, type Pnj, type Villageois } from './villageois';

type Etat = 'attend' | 'marche' | 'assis' | 'sort' | 'entre' | 'dedans' | 'bavarde' | 'salue';

interface Habitant {
  id: string;
  ami: boolean;
  /** Pseudo. Vide pour un passant. */
  nom: string;
  v: Villageois;
  etat: Etat;
  /** Temps restant dans l'état. */
  t: number;
  pas: Point2[];
  but: Etape | null;
  dir: number;
  vit: number;
  allure: number;
  /** Avant de pouvoir saluer de nouveau. */
  repit: number;
  /** Celui avec qui il bavarde. */
  avec: Habitant | null;
  fixe: boolean;
  /** Son métier, et la bulle qui va avec. */
  metier: Pnj | null;
  /** Petit saut vers un siège, ou pour en descendre. */
  bond: { de: THREE.Vector3; a: THREE.Vector3; t: number } | null;
  /** Il regarde la prise du joueur. `t` : avant le geste suivant ; `phase` : 0 il attend, 1 il applaudit, 2 il admire. */
  acclame: { t: number; phase: 0 | 1 | 2 } | null;
  /** Il a des étoiles dans les yeux, ou il rêve face à la mer : il se tourne vers nous. */
  reve?: boolean;
  /** Il se détourne de la mer pour regarder le joueur, encore tant de secondes. */
  detourne?: number;
  /** Il dort dans son hamac : il ne voit ni n'entend le joueur. */
  dort?: boolean;
}

/** Jusqu'où l'on vient voir une prise. */
const CURIEUX = 8;
/** Où se mettent les curieux, depuis le joueur : derrière lui et sur les côtés, jamais entre la caméra et le poisson. */
const PLACES: [number, number][] = [[-1.1, -0.75], [1.1, -0.75], [-0.6, -1.75], [0.6, -1.75], [-1.3, -2.1], [1.3, -2.1], [0, -2.8], [-0.9, -3.2], [0.9, -3.2], [0, -4]];

const HUMEUR_METIER: Record<Pnj, Humeur> = { facteur: 'lettre', gerant: 'film', capitaine: 'grogne', pecheur: 'poisson', projectionniste: 'note' };
const HAUTEUR_METIER: Record<Pnj, number> = { facteur: 1.26, gerant: 1.06, capitaine: 1.16, pecheur: 1.18, projectionniste: 1.2 };
const auCinema = (id?: LieuId): boolean => id === 'hall' || id === 'bureau' || id === 'projection' || Boolean(id?.startsWith('salle-'));
const HUMEURS_BAVARDES: Humeur[] = ['note', 'coeur', 'film', 'popcorn', 'rire'];

/** Vers quelqu'un à côté de lui, sans montrer son dos à la caméra. */
function deProfil(a: number): number {
  return Math.abs(a) > 1.3 && Math.abs(a) < 2.2 ? Math.sign(a) * 1.3 : a;
}

export class Habitants {
  private hote: Habitant | null = null;
  private cleHote = '';
  private amis: Habitant[] = [];
  private readonly passants: Habitant[] = [];
  /** Construits à la première visite de leur lieu. */
  private readonly metiers = new Map<Pnj, Habitant>();
  private presents: Habitant[] = [];
  /** Le joueur, pendant un gros plan sur lui : ceux qui passeraient devant la caméra ne sont pas dessinés. */
  grosPlan: Point2 | null = null;
  private cleAmis = '';
  private lieu: Lieu | null = null;
  /** Où le gérant du vidéoclub passe sa séance : tiré au sort quand le joueur arrive au cinéma. */
  private seance: LieuId = 'hall';
  private readonly humeurs = creerHumeurs();
  /** Le joueur montre sa prise. `recul` : celui de la caméra, pour les longs poissons. */
  private fete: { recul: number } | null = null;
  private readonly r = hasard(Date.now() % 100000);

  constructor(especeJoueur: string) {
    // Des espèces différentes de celle du joueur, pour ne jamais le confondre
    const autres = getEspecesLancementList().filter((e) => e.id !== especeJoueur);
    // Tirés sans remise : jamais deux passants pareils, et d'autres têtes à chaque ouverture du jeu
    const melanger = <T,>(l: readonly T[]): T[] =>
      l.map((v) => ({ v, k: this.r() })).sort((a, b) => a.k - b.k).map((o) => o.v);
    const especes = melanger(autres);
    const tenues = melanger(TENUES.filter((t) => t !== 'aucune'));
    const chapeaux = melanger(CHAPEAUX);
    const accessoires = melanger(ACCESSOIRES);
    for (let i = 0; i < 5; i++) {
      const e = especes[i];
      const tenue = tenues[i];
      // Le suroît va avec le ciré ; sinon trois sur cinq portent un chapeau, et trois un accessoire
      const chapeau = tenue === 'cire' ? 'suroit' : i % 2 === 0 ? chapeaux[i] : null;
      this.passants.push(
        this.creer(`passant-${i}`, false, {
          espece: e.id, fourrure: Math.floor(this.r() * e.fourrures.length), tenue, chapeau, accessoire: i < 3 ? accessoires[i] : null,
        }),
      );
    }
  }

  private metier(qui: Pnj): Habitant {
    let h = this.metiers.get(qui);
    if (!h) this.metiers.set(qui, (h = { ...this.creer(qui, false, null, '', versPnj(qui)), metier: qui }));
    return h;
  }

  private creer(id: string, ami: boolean, avatar: Record<string, unknown> | null, nom = '', v = versVillageois(avatar)): Habitant {
    // Seuls les gros volumes portent une ombre : les autres n'y changent rien et coûtent un dessin chacun
    v.group.updateMatrixWorld(true);
    v.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.castShadow) return;
      m.geometry.computeBoundingSphere();
      m.castShadow = m.geometry.boundingSphere!.radius * m.getWorldScale(new THREE.Vector3()).x > 0.17 * TAILLE;
    });
    return {
      id, ami, nom, v, etat: 'attend', t: 1 + this.r() * 3, pas: [], but: null, dir: 0, vit: 0,
      allure: 1.35 + this.r() * 0.7, repit: 3, avec: null, bond: null, fixe: false, metier: null, acclame: null,
    };
  }

  regler(amis: Personnage[], hote: Personnage | null = null): void {
    const cleH = JSON.stringify(hote);
    const filtreAmis = hote ? amis.filter((a) => a.id !== hote.id) : amis;
    const cleA = JSON.stringify(filtreAmis);
    if (cleA === this.cleAmis && cleH === this.cleHote) return;
    if (cleH !== this.cleHote) {
      this.cleHote = cleH;
      if (this.hote) {
        this.hote.v.group.removeFromParent();
        this.hote.v.dispose();
      }
      this.hote = hote ? this.creer(hote.id, true, hote.avatar, hote.nom) : null;
    }
    if (cleA !== this.cleAmis) {
      this.cleAmis = cleA;
      for (const h of this.amis) {
        h.v.group.removeFromParent();
        h.v.dispose();
      }
      this.amis = filtreAmis.slice(0, 3).map((a) => this.creer(a.id, true, a.avatar, a.nom));
    }
    if (this.lieu) this.entrer(this.lieu);
  }

  private tous(): Habitant[] {
    return [...(this.hote ? [this.hote] : []), ...this.amis, ...this.passants, ...this.metiers.values()];
  }

  /** Personne d'autre : la première visite du cinéma, avec Boby. */
  vide = false;

  /** Répartit les habitants dans le lieu où le joueur arrive. `salles` : celles qui ont un film. */
  entrer(lieu: Lieu, salles: number[] = []): void {
    if (auCinema(lieu.id) && !auCinema(this.lieu?.id)) {
      const n = salles[Math.floor(this.r() * salles.length)];
      this.seance = n && this.r() < 0.5 ? (`salle-${n}` as LieuId) : 'hall';
    }
    for (const h of this.tous()) h.v.group.removeFromParent();
    this.humeurs.groupe.removeFromParent();
    this.lieu = lieu;
    this.finAcclamation();
    this.presents = [];
    if (!lieu.vie || this.vide) return;
    const { tenancier, capitaine, couchette } = lieu.vie;
    const pecheur = couchette?.occupee ? couchette : lieu.vie.pecheur;
    const metier = tenancier?.qui ?? (lieu.vie.tournee ? 'facteur' : lieu.vie.ronde ? 'projectionniste' : lieu.id === this.seance ? 'gerant' : null);
    const metiers: Pnj[] = [...(metier ? [metier] : []), ...(capitaine ? ['capitaine' as const] : []), ...(pecheur ? ['pecheur' as const] : [])];
    // Venu en spectateur, il prend la place d'un passant
    const passants = lieu.vie.passants - (lieu.id === this.seance ? 1 : 0);
    this.presents = [
      ...(lieu.vie.amis ? [...(this.hote ? [this.hote] : []), ...this.amis] : []),
      ...this.passants.slice(0, passants),
      ...metiers.map((q) => this.metier(q)),
    ];
    lieu.scene.add(this.humeurs.groupe);
    this.presents.forEach((h) => {
      Object.assign(h, { etat: 'attend', pas: [], but: null, avec: null, bond: null, vit: 0, repit: 2 + this.r() * 3, t: this.r() * 4 });
      const auPort = h.metier === 'capitaine' ? capitaine : h.metier === 'pecheur' ? pecheur : undefined;
      const tenu = h.metier === 'pecheur' && couchette?.occupee ? couchette : auPort ? { ...auPort, y: lieu.sol(auPort.x, auPort.z) } : h.metier ? tenancier : undefined;
      h.fixe = Boolean(tenu);
      if (h.fixe && tenu) {
        Object.assign(h, { but: { genre: 'regard', x: tenu.x, z: tenu.z, dir: tenu.dir }, dir: tenu.dir, repit: 0.8, t: 1e9 });
        h.v.group.position.set(tenu.x, tenu.y, tenu.z);
        h.v.group.visible = true;
        h.v.group.rotation.x = 0;
        if (h.metier === 'pecheur') this.coucher(h, tenu === couchette);
        h.v.play(h.dort ? 'dort' : h.v.repos);
        lieu.scene.add(h.v.group);
        return;
      }
      if (h.metier === 'projectionniste') {
        // Devant une machine quand on entre : il se retourne et salue
        const e = lieu.vie!.etapes[0];
        const q = lieu.nav.degager({ x: e.x, z: e.z });
        Object.assign(h, { but: e, dir: e.dir, repit: 1.2, t: 7, allure: 1.15 });
        h.v.group.position.set(q.x, lieu.sol(q.x, q.z), q.z);
        h.v.group.visible = true;
        this.mainsPleines(h, true);
        h.v.play(h.v.repos);
        lieu.scene.add(h.v.group);
        return;
      }
      const e = this.choisir(h);
      const p = e ? (e.genre === 'siege' ? lieu.nav.devant(e) : lieu.nav.degager({ x: e.x, z: e.z })) : lieu.depart;
      h.v.group.position.set(p.x, lieu.sol(p.x, p.z), p.z);
      h.v.group.visible = true;
      h.dir = this.r() * 6.28;
      h.v.play(h.v.repos);
      lieu.scene.add(h.v.group);
      // Beaucoup sont déjà installés quand on arrive
      const seance = h.metier === 'gerant' && lieu.id !== 'hall';
      if (e?.genre === 'siege' && (seance || this.r() < 0.7)) {
        h.but = e;
        h.etat = 'assis';
        // En salle, il regarde le film sans bouger
        h.t = seance ? 1e9 : 5 + this.r() * 12;
        h.dir = e.dir;
        h.v.group.position.set(e.x, lieu.sol(e.x, e.z) + hauteurAssise(e.y), e.z);
        h.v.play('assis');
      }
    });
  }

  /** Pour dormir, Joseph ferme les yeux, ôte ses lunettes (posées à côté du hamac) et range sa canne. */
  private coucher(h: Habitant, oui: boolean): void {
    h.dort = oui;
    h.v.setExpression(oui ? 'cligne' : visagePnj('pecheur'));
    const verres = h.v.group.getObjectByName('lunettes_joseph');
    if (verres) verres.visible = !oui;
    if (h.v.rig.objetPivot) h.v.rig.objetPivot.visible = !oui;
  }

  /** Dort-il ? On ne réveille pas quelqu'un qui dort. */
  endormi(qui: Pnj): boolean {
    return Boolean(this.metiers.get(qui)?.dort);
  }

  /** Une destination libre, tirée au sort. */
  private choisir(h: Habitant): Etape | null {
    // En tournée, le facteur ne va que de porte en porte ; en salle, le gérant se met aux deux premiers rangs, près de l'allée ;
    // Émile va de proche en proche, sans traverser toute sa cabine
    const enSalle = this.lieu?.id.startsWith('salle-');
    const l = (this.lieu?.vie?.etapes ?? []).filter((e) => (h.metier === 'facteur' ? e.genre === 'porte' : h.metier === 'projectionniste' ? Math.abs(e.x - h.v.group.position.x) < 8.5
      : h.metier && enSalle ? e.z < 5.5 && Math.abs(e.x) < 2.6 : true));
    for (let i = 0; i < 10; i++) {
      const e = l[Math.floor(this.r() * l.length)];
      if (!e || e === h.but) continue;
      if (this.presents.some((o) => o !== h && o.but && Math.hypot(o.but.x - e.x, o.but.z - e.z) < 0.6)) continue;
      if (this.presents.some((o) => o !== h && Math.hypot(o.v.group.position.x - e.x, o.v.group.position.z - e.z) < 0.6)) continue;
      return e;
    }
    return null;
  }

  /** Habitant touché à cet endroit de l'écran. */
  trouver(test: (p: THREE.Vector3) => boolean): { id: string; ami: boolean; x: number; z: number } | null {
    const h = this.presents.find((o) => o.v.group.visible && test(o.v.group.position));
    return h ? { id: h.id, ami: h.ami, x: h.v.group.position.x, z: h.v.group.position.z } : null;
  }

  /** Ce siège est-il pris, ou sur le point de l'être ? */
  occupe(q: Point2): boolean {
    return this.presents.some((h) => h.etat === 'assis' && h.but && Math.hypot(h.but.x - q.x, h.but.z - q.z) < 0.4);
  }

  /** Il s'arrête : le joueur vient vers lui. */
  retenir(id: string): void {
    const h = this.presents.find((o) => o.id === id);
    if (!h || h.fixe || h.bond || (h.etat !== 'marche' && h.etat !== 'attend')) return;
    Object.assign(h, { etat: 'attend', pas: [], but: null, vit: 0, t: 6 });
  }

  /** Il reste avec le joueur, tourné vers lui, le temps de finir ce qu'il a à dire. */
  attendre(qui: Pnj, s: number): void {
    const h = this.metiers.get(qui);
    if (!h || h.bond || h.dort) return;
    if (h.etat === 'assis') {
      h.t = s;
      return;
    }
    if (!['marche', 'attend', 'bavarde', 'salue'].includes(h.etat)) return;
    this.separer(h);
    this.mainsPleines(h, true);
    if (h.etat !== 'salue' || h.t < 0.6) h.v.play(h.v.repos);
    Object.assign(h, { etat: 'salue', t: s, pas: [], vit: 0 });
  }

  /** L'ami dont on affiche le pseudo : celui qu'on a touché, sinon le plus proche du joueur. */
  ami(j: THREE.Vector3, vise: string | null, aussiProche: boolean): { id: string; nom: string; p: THREE.Vector3 } | null {
    let choix: Habitant | null = null;
    let dMin = 1.8;
    for (const h of this.presents) {
      if (!h.ami || !h.v.group.visible) continue;
      const p = h.v.group.position;
      const d = h.id === vise ? -1 : aussiProche ? Math.hypot(p.x - j.x, p.z - j.z) : Infinity;
      if (d < dMin) {
        dMin = d;
        choix = h;
      }
    }
    return choix && { id: choix.id, nom: choix.nom, p: choix.v.group.position };
  }

  /** Le métier de cet habitant, s'il en a un. */
  metierDe(id: string): Pnj | null {
    return this.presents.find((o) => o.id === id)?.metier ?? null;
  }

  /** Il répond au joueur : il s'arrête et le salue, sans quitter son siège ni une porte. */
  parler(qui: Pnj, reduit: boolean): void {
    const h = this.metiers.get(qui);
    if (!h) return;
    // Il parle en dormant, sans bouger
    h.repit = h.dort ? 9 : 22;
    this.humeurs.cacher(h.v.group);
    if (reduit || h.dort || h.bond || !['marche', 'attend', 'bavarde', 'salue'].includes(h.etat)) return;
    this.separer(h);
    this.mainsPleines(h, true);
    Object.assign(h, { etat: 'salue', t: 2.2, pas: [], vit: 0 });
    h.v.play('saluer');
  }

  /**
   * Le joueur sort sa prise de l'eau : les habitants proches viennent la voir et l'applaudissent. À appeler pendant que
   * le mini-jeu couvre encore l'écran : ils prennent place d'un coup. `attente` : avant qu'il ait le poisson en main.
   * Rend le nombre de curieux.
   */
  acclamer(j: THREE.Vector3, recul: number, attente: number): number {
    const lieu = this.lieu;
    if (!lieu?.vie) return 0;
    this.fete = { recul };
    const loin = (h: Habitant) => Math.hypot(h.v.group.position.x - j.x, h.v.group.position.z - j.z);
    // Lazare ne lâche pas son mât pour un poisson
    const venus = this.presents.filter((h) => h.metier !== 'capitaine' && !['dedans', 'entre', 'sort'].includes(h.etat) && loin(h) < CURIEUX).sort((a, b) => loin(a) - loin(b));
    const places = PLACES.map(([x, z]) => ({ x: j.x + x, z: j.z + z })).filter((q) => !bloque(lieu.terrain, q.x, q.z));
    for (const h of venus) {
      const p = h.v.group.position;
      if (!h.fixe && h.etat !== 'assis') {
        const i = places.findIndex((q) => !this.presents.some((o) => o !== h && Math.hypot(o.v.group.position.x - q.x, o.v.group.position.z - q.z) < 0.7));
        // Plus de place : il reste où il est, sauf s'il cache la vue
        if (i >= 0) {
          const [q] = places.splice(i, 1);
          h.bond = null;
          p.set(q.x, lieu.sol(q.x, q.z), q.z);
          h.dir = Math.atan2(j.x - q.x, j.z - q.z);
        } else if (this.gene(p, j)) {
          const q = lieu.nav.degager({ x: j.x, z: j.z + 4.4 * recul + 1.5 });
          p.set(q.x, lieu.sol(q.x, q.z), q.z);
        }
      }
      this.admirer(h, attente + this.r() * 0.4);
    }
    return venus.filter((h) => h.acclame && h.metier !== 'pecheur').length;
  }

  /** Est-il entre la caméra et la prise ? */
  private gene(p: THREE.Vector3, j: THREE.Vector3): boolean {
    const dz = p.z - j.z;
    return Math.abs(p.x - j.x) < 1.2 && dz > 0 && dz < 4.4 * this.fete!.recul;
  }

  private admirer(h: Habitant, t: number): void {
    this.separer(h);
    if (h.etat !== 'assis') {
      Object.assign(h, { etat: 'attend', pas: [], vit: 0, t: h.fixe ? 1e9 : 1 + this.r() * 3 });
      if (!h.fixe) h.but = null;
      h.v.play(h.v.repos);
    }
    h.repit = 22;
    h.acclame = { t, phase: 0 };
    this.humeurs.cacher(h.v.group);
  }

  private devantLaCamera(q: Point2): boolean {
    const p = this.grosPlan;
    return Boolean(p) && q.z > p!.z + 0.3 && q.z < p!.z + 6 && Math.abs(q.x - p!.x) < 1.4;
  }

  /** Le poisson est relâché : chacun reprend sa vie. */
  finAcclamation(): void {
    if (!this.fete) return;
    this.fete = null;
    for (const h of this.presents) {
      if (!h.acclame) continue;
      h.acclame = null;
      this.mainsPleines(h, true);
      h.v.play(h.etat === 'assis' ? 'assis' : h.v.repos);
    }
  }

  /** On n'applaudit pas avec un objet en main : il le range le temps de le faire. */
  private mainsPleines(h: Habitant, oui: boolean): void {
    const o = h.v.rig.objetPivot;
    if (o && h.metier !== 'pecheur') o.visible = oui;
  }

  private majAcclame(h: Habitant, dt: number): void {
    const a = h.acclame!;
    a.t -= dt;
    if (a.t > 0 || a.phase === 2) return;
    const assis = h.etat === 'assis';
    if (a.phase === 0) {
      Object.assign(a, { phase: 1, t: 5 + this.r() * 2 });
      // Joseph n'a pas de mains : il salue de la queue
      if (h.metier !== 'pecheur') this.mainsPleines(h, false);
      h.v.play(h.metier === 'pecheur' ? 'saluer' : assis ? 'assis_applaudit' : 'applaudir');
      if (h.metier === 'pecheur' || this.r() < 0.5) this.humeurs.montrer(h.metier === 'pecheur' ? 'poisson' : 'coeur', h.v.group);
    } else {
      a.phase = 2;
      this.mainsPleines(h, true);
      h.v.play(assis ? 'assis' : h.v.repos);
    }
  }

  /** Au-dessus de sa tête, pour sa bulle. */
  /** Joseph quitte la mer des yeux pour le joueur, pile au mauvais moment. */
  detourner(qui: Pnj, s: number): void {
    const h = this.metiers.get(qui);
    if (h && !h.dort) h.detourne = s;
  }

  /** Le visage de celui qui parle, le temps d'une phrase. Sans `expression`, il reprend le sien. */
  visage(qui: Pnj, expression?: string, versNous = false): void {
    const h = this.metiers.get(qui);
    if (!h || h.dort) return;
    h.v.setExpression(expression ?? visagePnj(qui));
    h.reve = versNous || expression === 'emerveille';
  }

  tete(qui: Pnj): [number, number, number] | null {
    const h = this.metiers.get(qui);
    const g = h?.v.group;
    return g?.visible ? [g.position.x, g.position.y + HAUTEUR_METIER[qui] * (h?.dort ? 0.92 : 1) * TAILLE, g.position.z] : null;
  }

  /** Le joueur vient lui dire bonjour. */
  saluer(id: string): void {
    const h = this.presents.find((o) => o.id === id);
    if (h) this.bonjour(h, HUMEURS_BAVARDES[Math.floor(this.r() * HUMEURS_BAVARDES.length)]);
  }

  private bonjour(h: Habitant, humeur: Humeur): void {
    h.repit = 22;
    // Au-dessus d'un ami, c'est son pseudo qui s'affiche
    if (!h.ami) this.humeurs.montrer(h.metier ? HUMEUR_METIER[h.metier] : humeur, h.v.group);
    // Lazare grogne sans lâcher le mât : il ne salue que si on le touche
    if (h.etat === 'assis' || h.bond || h.metier === 'capitaine') return;
    this.separer(h);
    this.mainsPleines(h, true);
    h.etat = 'salue';
    h.t = 2.2;
    h.pas = [];
    h.v.play('saluer');
  }

  private separer(h: Habitant): void {
    const o = h.avec;
    h.avec = null;
    if (o?.avec === h) {
      o.avec = null;
      o.etat = 'attend';
      o.t = 0.6;
      o.v.play(o.v.repos);
    }
  }

  private partir(h: Habitant): void {
    if (h.fixe) {
      h.t = 1e9;
      return;
    }
    const lieu = this.lieu!;
    const e = this.choisir(h);
    const g = h.v.group.position;
    h.t = 1 + this.r() * 2;
    h.etat = 'attend';
    if (!e) return;
    h.pas = lieu.nav.chemin({ x: g.x, z: g.z }, e.genre === 'siege' ? lieu.nav.devant(e) : { x: e.x, z: e.z });
    if (!h.pas.length) return;
    if (h.but?.pose) {
      this.mainsPleines(h, true);
      h.v.play(h.v.repos);
    }
    h.but = e;
    h.etat = 'marche';
  }

  private bondir(h: Habitant, x: number, y: number, z: number): void {
    h.bond = { de: h.v.group.position.clone(), a: new THREE.Vector3(x, y, z), t: 0 };
  }

  private arriver(h: Habitant, joueur: THREE.Vector3): void {
    const e = h.but!;
    const lieu = this.lieu!;
    h.vit = 0;
    if (e.genre === 'siege' && (this.occupe(e) || Math.hypot(joueur.x - e.x, joueur.z - e.z) < 0.4)) {
      // La place a été prise entre-temps : il repart ailleurs
      Object.assign(h, { but: null, etat: 'attend', t: 0.6 });
      return;
    }
    if (e.genre === 'siege') {
      h.etat = 'assis';
      h.t = 9 + this.r() * 14;
      h.v.play('assis');
      this.bondir(h, e.x, lieu.sol(e.x, e.z) + hauteurAssise(e.y), e.z);
    } else if (e.genre === 'porte') {
      h.etat = 'entre';
      h.pas = [{ x: e.x, z: e.z - 1.2 }];
    } else {
      h.etat = 'attend';
      h.t = 3 + this.r() * 6;
      if (e.pose) {
        this.mainsPleines(h, false);
        h.v.play(e.pose);
      }
      if (this.r() < 0.35) this.humeurs.montrer(e.humeur ?? 'note', h.v.group);
    }
  }

  maj(dt: number, joueur: THREE.Vector3, demi: number, reduit: boolean): void {
    const lieu = this.lieu;
    if (!lieu?.vie) return;
    this.humeurs.maj(dt, lieu.courbure);
    let calcule = false;
    for (const h of this.presents) {
      const g = h.v.group;
      const p = g.position;
      const dx = joueur.x - p.x;
      const dz = joueur.z - p.z;
      const loin = Math.hypot(dx, dz);
      const vu = Math.abs(dx) < demi * 1.3 + 1.5 + Math.max(0, dz) * 0.45 && dz > -10 && dz < 17;
      g.visible = vu && h.etat !== 'dedans' && !this.devantLaCamera(g.position);
      h.repit -= dt;
      // Le pont de son bateau bouge sous ses pieds
      if (h.metier === 'capitaine') p.y = lieu.sol(p.x, p.z);
      if (h.dort && lieu.vie.couchette) {
        // Son hamac le berce
        const c = lieu.vie.couchette;
        p.set(c.x, c.y, c.z);
        g.rotation.set(c.rx, c.dir, 0);
        if (h.repit <= 0 && !reduit) {
          h.repit = 5;
          this.humeurs.montrer('dodo', g);
        }
        if (g.visible) h.v.update(reduit ? 0.0001 : dt);
        continue;
      }
      if (reduit) {
        // Mouvement réduit : chacun reste à sa place
        g.rotation.y = h.dir;
        h.v.update(0.0001);
        continue;
      }
      const dirAvant = h.dir;
      let vitesse = 0;

      if (h.bond) {
        const b = h.bond;
        b.t = Math.min(1, b.t + dt / 0.32);
        const u = b.t * b.t * (3 - 2 * b.t);
        p.lerpVectors(b.de, b.a, u);
        p.y += Math.sin(b.t * Math.PI) * 0.22;
        if (h.but && h.etat === 'assis') h.dir = tourner(h.dir, h.but.dir, dt * 12);
        if (b.t >= 1) h.bond = null;
      } else if (h.acclame) {
        h.vit = 0;
        if (h.etat !== 'assis') h.dir = tourner(h.dir, Math.atan2(dx, dz), dt * 7);
        this.majAcclame(h, dt);
      } else if (h.etat === 'marche' || h.etat === 'entre' || h.etat === 'sort') {
        vitesse = this.marcher(h, dt, joueur, loin);
      } else {
        h.vit = 0;
        h.t -= dt;
        if (h.detourne) h.detourne = Math.max(0, h.detourne - dt);
        const regard = h.detourne ? deProfil(Math.atan2(dx, dz)) : h.etat === 'salue' ? (h.reve ? Math.sign(dx) * 0.3 : Math.atan2(dx, dz))
          : h.etat === 'bavarde' && h.avec ? Math.atan2(h.avec.v.group.position.x - p.x, h.avec.v.group.position.z - p.z)
          : h.etat === 'attend' && h.but?.genre === 'regard' ? h.but.dir : null;
        if (regard !== null) h.dir = tourner(h.dir, regard, dt * (h.detourne ? 4.5 : 7));
        if (h.t <= 0) {
          // Un seul calcul de chemin par image
          if (h.etat === 'attend' && !calcule) {
            calcule = true;
            this.partir(h);
          } else if (h.etat === 'assis' && h.but) {
            const s = lieu.nav.devant(h.but);
            this.bondir(h, s.x, lieu.sol(s.x, s.z), s.z);
            h.etat = 'attend';
            h.t = 0.8;
            h.v.play(h.v.repos);
          } else if (h.etat === 'dedans' && h.but) {
            h.etat = 'sort';
            h.pas = [{ x: h.but.x, z: h.but.z + 0.25 }];
          } else if (h.etat === 'salue' || h.etat === 'bavarde') {
            this.separer(h);
            h.v.play(h.v.repos);
            h.etat = 'attend';
            // Les gens de métier restent le temps qu'on lise leur bulle
            h.t = h.metier ? 3 : 0.5 + this.r();
          }
        } else if (h.etat === 'bavarde' && this.r() < dt * 0.45) {
          this.humeurs.montrer(HUMEURS_BAVARDES[Math.floor(this.r() * 5)], g);
          h.v.play(this.r() < 0.4 ? 'applaudir' : h.v.repos);
        }
      }

      // Il arrive pendant que le joueur montre sa prise : il s'arrête avant de gêner la vue
      if (this.fete && h.etat === 'marche' && loin < 4.4 * this.fete.recul + 1) this.admirer(h, 0.3);
      // Il remarque le joueur
      if (h.acclame) {
        /* il n'a d'yeux que pour le poisson */
      } else if (loin < (h.fixe || h.metier === 'projectionniste' ? 3 : 1.9) && h.repit <= 0 && !h.bond && ['marche', 'attend', 'bavarde', 'assis'].includes(h.etat)) this.bonjour(h, 'note');
      else if (h.etat === 'marche' || h.etat === 'attend') this.rencontrer(h);

      g.rotation.y = h.dir;
      if (g.visible) {
        const virage = Math.atan2(Math.sin(h.dir - dirAvant), Math.cos(h.dir - dirAvant)) / Math.max(dt, 1e-3);
        h.v.update(dt, { vitesse, virage: vitesse ? virage : 0 });
      }
    }
  }

  private marcher(h: Habitant, dt: number, joueur: THREE.Vector3, loin: number): number {
    const lieu = this.lieu!;
    const p = h.v.group.position;
    const e = h.pas[0];
    if (!e) {
      if (h.etat === 'marche') this.arriver(h, joueur);
      else {
        h.etat = h.etat === 'entre' ? 'dedans' : 'attend';
        h.t = h.etat === 'dedans' ? 5 + this.r() * 9 : 0.4;
      }
      return 0;
    }
    const dx = e.x - p.x;
    const dz = e.z - p.z;
    const n = Math.hypot(dx, dz);
    // Il laisse passer le joueur qui se trouve juste devant lui
    const devant = loin < 1 && (joueur.x - p.x) * dx + (joueur.z - p.z) * dz > 0;
    const souhait = devant ? 0 : h.allure;
    h.vit += (souhait - h.vit) * (1 - Math.exp(-dt * 8));
    const pas = Math.min(h.vit * dt, n);
    if (n > 1e-3) {
      h.dir = tourner(h.dir, Math.atan2(dx, dz), 1 - Math.exp(-dt * 9));
      p.x += (dx / n) * pas;
      p.z += (dz / n) * pas;
    }
    p.y += (lieu.sol(p.x, p.z) - p.y) * Math.min(1, dt * 14);
    if (n - pas < 0.05) h.pas.shift();
    return h.vit < 0.15 ? 0 : h.vit;
  }

  /** Deux habitants qui se croisent s'arrêtent parfois pour bavarder. */
  private rencontrer(h: Habitant): void {
    if (h.repit > 0) return;
    const p = h.v.group.position;
    for (const o of this.presents) {
      if (o === h || h.fixe || o.fixe || o.repit > 0 || o.bond || (o.etat !== 'marche' && o.etat !== 'attend')) continue;
      const q = o.v.group.position;
      const d = Math.hypot(p.x - q.x, p.z - q.z);
      if (d > 1.7 || d < 0.85 || bloque(this.lieu!.terrain, (p.x + q.x) / 2, (p.z + q.z) / 2, 0.05)) continue;
      const t = 5 + this.r() * 5;
      for (const [a, b] of [[h, o], [o, h]] as const) {
        a.etat = 'bavarde';
        a.avec = b;
        a.pas = [];
        a.t = t;
        a.repit = 25 + this.r() * 20;
      }
      h.v.play('saluer');
      this.humeurs.montrer('note', h.v.group);
      return;
    }
    // Personne : on ne retente pas à chaque image
    h.repit = 0.3;
  }

  detruire(): void {
    for (const h of this.tous()) {
      h.v.group.removeFromParent();
      h.v.dispose();
    }
    this.humeurs.detruire();
  }
}
