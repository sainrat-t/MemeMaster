/**
 * Moteur du monde explorable : rendu, caméra, déplacement (toucher, glisser, clavier), rencontres, passages.
 * Aucune donnée ni navigation ici : tout arrive par `reglages`, tout repart par `evenements`.
 */
import * as THREE from 'three';
import type { MomentDuJour } from '../domain/semaine';
import { createBobyBehavior, type BobyReaction } from '../poc/scene/village/bobyReactions.js';
import { buildTelephone } from '../poc/scene/village/objets.js';
import { createVillageois } from '../poc/scene/village/Villageois3D.js';
import { bloque, type Point2 } from './chemin';
import { courber, courberObjet, uniformsCourbure } from './courbure';
import { BobyBureau } from './bobyBureau';
import { Habitants } from './habitants';
import { AVANT_PRISE, PecheMonde } from './peche';
import { CasqueMonde } from './casque';
import { TamponMonde } from './tampon';
import { bordPeche } from './portPlan';
import { garderPosition, lirePosition } from './position';
import type { Espece } from '../components/peche/poissons';
import { creerCabineLazare } from './cabineLazare';
import { creerCabineProjection } from './cabineProjection';
import { faitLaSieste } from './sieste';
import { creerHallCinema, creerSalleCinema, type Cinema } from './cinemas';
import { creerCabane, creerPhare } from './interieursPort';
import { creerBureau, creerCineclub, creerMaison, creerPoste, creerVideoclub } from './maisons';
import { aLaffiche, type ActionId, type CassetteProposee, PostItMural, type Depart, type FilmSalle, type Gagnant, type Lieu, type LieuId, type ModeMonde, type Personnage, type Siege } from './types';
import { BobyAccueil, BONNE_PLACE, lieuAccueil, type EtapeAccueil, type SceneAccueil } from './accueil';
import { BobyVadrouille, VIGIE, type RencontreId } from './rencontres';
import { BOBY, creerVillage } from './village';
import { TAILLE, agrandir, hauteurAssise, tourner, versVillageois, type Pnj, type Villageois } from './villageois';
import { libererRendu } from '../poc/scene/rendu3d.js';
import { OmbreCanard } from './ombreCanard';
import { OmbreMegalodon } from './ombreMegalodon';
import { sound } from '../poc/sound.js';

const VITESSE = 4.3;
const SEUIL_GLISSE = 14;

export interface Reglages {
  moment: MomentDuJour;
  avatar: Record<string, unknown> | null;
  pseudo: string;
  enCours: FilmSalle[];
  prochaines: FilmSalle[];
  amis: Personnage[];
  offres: CassetteProposee[];
  postIts: PostItMural[];
  /** Invité de l'interview, à la télé du vidéoclub. Absent : de la neige. */
  gagnant?: Gagnant | null;
  mouvementReduit: boolean;
  /** 'proprietaire' (par défaut) : ton île ; 'visiteur' : île d'un autre joueur (sans Boby ni kiosque). */
  mode?: ModeMonde;
  /** Identifiant de l'île affichée : changer d'île met à jour la scène sans recréer le WebGLRenderer. */
  cleIle?: string;
  /** Propriétaire de l'île visitée, présent comme habitant prioritaire. */
  hote?: Personnage | null;
  /** Point d'arrivée sur l'île : le quai, quand on vient en bateau. */
  departInitial?: Depart;
  /** Actions complètement ignorées (ni bulle, ni raycast — ex. 'armoire' chez un autre joueur). */
  actionsDesactivees?: ReadonlySet<ActionId>;
  /** Programmation secrète (avant dimanche 20h01) : cadres et écrans en état secret. */
  secret?: boolean;
  /** Il a sa canne : le ponton et le quai proposent de pêcher. */
  canne?: boolean;
  /** Joseph fait-il la sieste ? Pour les essais ; sinon, c'est selon l'heure (`sieste.ts`). */
  sieste?: boolean;
  /** Il a le tampon de Floyd. `false` : Floyd l'accueille au comptoir pour le lui donner. */
  tampon?: boolean;
  /** Il a le casque d'Émile. `false` : une machine l'envoie d'abord voir Émile, qui le lui donne. */
  casque?: boolean;
  /** Meubles posés dans la maison du propriétaire (ex. ['lit', 'canape']). */
  decor?: readonly string[];
  /** Les lieux où Boby n'a encore rien raconté au joueur (`rencontres.ts`). Absent : aucune rencontre (visite, hors ligne). */
  rencontres?: readonly RencontreId[];
  /** La première visite du cinéma, guidée par Boby (`accueil.ts`) : où elle en est. Absent : elle est finie. */
  accueil?: EtapeAccueil;
  /** Absent : celui de tous les joueurs (`CINEMA`). `grand` : pour les essais (`/lab/monde?cinema=grand`). */
  cinema?: Cinema;
}

export interface Evenements {
  /** Le joueur entre dans la zone d'un point, ou en sort (null). */
  proche: (id: ActionId | null) => void;
  /** Un point a été touché : le joueur y est arrivé. */
  action: (id: ActionId) => void;
  boby: (r?: BobyReaction) => void;
  /** Croisé par hasard, Boby a quelque chose à raconter, à partir de la phrase `rang` ; `rappel` : seulement la dernière. */
  rencontre: (id: RencontreId, rappel: boolean, rang: number) => void;
  /** Première visite : il est prêt à parler, à partir de la phrase `rang` ; `rappel` : on l'a touché après coup. */
  accueil: (scene: SceneAccueil, rappel: boolean, rang: number) => void;
  /** On touche celui qui parle : phrase suivante. */
  suite: () => void;
  /** Le joueur s'en va : plus personne n'écoute la phrase qui attendait. */
  delaisse: () => void;
  /** Le facteur ou le gérant est touché. */
  pnj: (qui: Pnj) => void;
  /** Ami dont le pseudo s'affiche au-dessus de la tête. */
  ami: (a: { id: string; nom: string } | null) => void;
  lieu: (id: LieuId) => void;
  /** Le joueur vient de s'asseoir, ou de se relever. */
  assis: (oui: boolean) => void;
  /** Volet de transition : fermé pendant qu'on change de lieu. */
  volet: (ferme: boolean) => void;
  /** Le téléphone a coupé la 3D et ne l'a pas rendue : il faut refaire le monde. */
  perdu?: () => void;
}

const VIDE: Evenements = { proche() {}, action() {}, boby() {}, rencontre() {}, accueil() {}, suite() {}, delaisse() {}, pnj() {}, ami() {}, lieu() {}, assis() {}, volet() {} };

/** Cadrages sur celui qui parle, depuis sa tête : hauteur visée, caméra au-dessus, recul, décalage à droite. */
interface GrosPlan {
  haut: number;
  monte: number;
  recul: number;
  cote: number;
}
const GROS_PLANS = {
  visage: { haut: 0.1, monte: 0.55, recul: 4.4, cote: 0 },
  // On lève un peu les yeux : l'ombre du canard est au-dessus de Floyd
  poste: { haut: 0.48, monte: 0.55, recul: 4.4, cote: 0 },
  // De plus haut et de plus loin : il faut voir l'eau devant Joseph
  quai: { haut: -1.0, monte: 3.9, recul: 7.9, cote: -0.35 },
} satisfies Record<string, GrosPlan>;

export class Monde {
  readonly canvas = document.createElement('canvas');
  private readonly rendu: THREE.WebGLRenderer;
  private readonly camera = new THREE.PerspectiveCamera(38, 1, 0.5, 90);
  private readonly lieux = new Map<LieuId, Lieu>();
  private lieu!: Lieu;
  private ev: Evenements = VIDE;
  private r: Reglages;

  private joueur: Villageois;
  private cleAvatar = '';
  private cleIle: string;
  private cleDecor: string;
  private villageAvecGuichet: boolean;
  private dir = Math.PI;
  /** Position debout à reprendre en se relevant. */
  private assis: Point2 | null = null;
  private butSiege: Siege | null = null;
  /** Petit saut vers un siège, ou pour en descendre. */
  private bond: { de: THREE.Vector3; a: THREE.Vector3; t: number; dir: number } | null = null;
  /** Vers où regarder pendant un salut. */
  private regard = 0;
  /** Ami touché, puis ami dont le pseudo est affiché. */
  private amiVise: string | null = null;
  private amiMontre: string | null = null;
  private etapes: Point2[] = [];
  private butAction: ActionId | null = null;
  private butPnj: Pnj | null = null;
  private butHabitant: { id: string; ami: boolean; x: number; z: number } | null = null;
  /** Vitesse actuelle, en unités par seconde. */
  private vit = 0;
  private salut = 0;
  private proche: ActionId | null = null;
  private occupe = false;
  /** Animation d'ouverture du téléphone : personnage de 3/4, sortie de poche et zoom contre-plongée. */
  private telEtat: 'ferme' | 'ouvre' | 'ouvert' | 'ferme_anim' = 'ferme';
  private telT = 0;
  private telResolve: (() => void) | null = null;
  private telProp: THREE.Group | null = null;
  private telCaches: THREE.Object3D[] = [];

  /** La canne, la ligne et la prise du joueur. */
  private readonly peche = new PecheMonde();
  /** Le tampon de la Poste. */
  private readonly tampon = new TamponMonde();
  /** Le casque de la cabine de projection. */
  private readonly casque = new CasqueMonde();
  /** Le geste scénarisé qui dirige le joueur et la caméra : la pêche, le tampon ou le casque. */
  private get mise(): PecheMonde | TamponMonde | CasqueMonde {
    if (this.casque.active) return this.casque;
    return this.tampon.active ? this.tampon : this.peche;
  }

  private readonly boby: Villageois;
  private readonly comportement: ReturnType<typeof createBobyBehavior>;
  private readonly habitants: Habitants;
  /** Le même Boby, quand il range (ou pas) son bureau. */
  readonly bobyBureau: BobyBureau;
  /** Toujours lui, quand on tombe dessus ailleurs. */
  readonly vadrouille: BobyVadrouille;
  /** Et lui encore, quand il fait visiter le cinéma au nouveau joueur. */
  readonly guide: BobyAccueil;

  private readonly vise = new THREE.Vector3();
  private distance = 18;
  private demi = 3.3;
  private bulle: HTMLElement | null = null;
  private toile: HTMLElement | null = null;
  private parole: HTMLElement | null = null;
  private ombreCanard: OmbreCanard | null = null;
  private ombreMegalodon: OmbreMegalodon | null = null;
  /** Joseph dort à bord du bateau : il n'est pas au bord du quai. */
  private josephDort = false;
  /** Gros plan sur celui qui s'émerveille, ou sur Floyd quand il parle du faussaire : sa tête, et où en est l'approche, de 0 à 1. */
  private readonly plan: { qui: Pnj | null; u: number; cadre: GrosPlan; tete: THREE.Vector3 } = { qui: null, u: 0, cadre: GROS_PLANS.visage, tete: new THREE.Vector3() };
  private quiParle: 'boby' | Pnj = 'boby';
  /** Sa phrase attend un toucher. `fin` : c'est la dernière, partir suffit. `x`, `z` : d'où le joueur l'écoute. */
  private ecoute: { fin: boolean; x: number; z: number } | null = null;
  private boutonSon: HTMLElement | null = null;
  /** Film en plein écran : la salle n'est plus dessinée. */
  seance = false;
  /** Un écran opaque est posé devant. */
  couvert = false;
  private readonly anneau: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private vieAnneau = 0;
  private readonly poussieres: { m: THREE.Mesh; vie: number }[] = [];
  private tPoussiere = 0;

  private appui: { id: number; x: number; y: number; t: number; glisse: boolean } | null = null;
  private readonly manche = new THREE.Vector2();
  private readonly touches = new Set<string>();

  private raf = 0;
  private dernier = 0;
  private temps = 0;
  private actif = false;
  private observateur: ResizeObserver | null = null;
  private pix = Math.min(window.devicePixelRatio || 1, 2);
  private lent = 0;
  private readonly images: number[] = [];

  constructor(reglages: Reglages) {
    this.r = reglages;
    this.rendu = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.rendu.setPixelRatio(this.pix);
    this.rendu.outputColorSpace = THREE.SRGBColorSpace;
    this.rendu.toneMapping = THREE.NoToneMapping;
    this.rendu.shadowMap.enabled = true;
    this.rendu.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none';
    this.canvas.tabIndex = 0;

    this.anneau = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.28, 32),
      courber(new THREE.MeshBasicMaterial({ color: '#fffdf2', transparent: true, depthWrite: false, fog: false })),
    );
    this.anneau.rotation.x = -Math.PI / 2;
    this.anneau.visible = false;
    this.anneau.renderOrder = 3;
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), courber(new THREE.MeshLambertMaterial({ color: '#fff4dc', transparent: true })));
      m.visible = false;
      this.poussieres.push({ m, vie: 0 });
    }

    this.boby = Object.assign(
      createVillageois({ espece: 'boby', fourrure: 0, tenue: 'groom', chapeau: null, expression: 'joyeux', objet: 'ticket' }),
      { repos: 'tenir' },
    );
    courberObjet(this.boby.group);
    agrandir(this.boby);
    this.comportement = createBobyBehavior(this.boby, { idleAnim: 'tenir' });

    this.bobyBureau = new BobyBureau(this.boby);
    this.vadrouille = new BobyVadrouille(this.boby, (id, rappel, rang) => this.ev.rencontre(id, rappel, rang));

    this.guide = new BobyAccueil(this.boby, (scene, rappel, rang) => this.ev.accueil(scene, rappel, rang), () => this.prendrePlace());

    this.joueur = versVillageois(reglages.avatar);
    this.cleAvatar = JSON.stringify(reglages.avatar);
    this.cleIle = reglages.cleIle ?? `${reglages.mode ?? 'proprietaire'}:${reglages.pseudo}`;
    this.cleDecor = JSON.stringify(reglages.decor ?? []);
    this.villageAvecGuichet = reglages.mode !== 'visiteur';

    this.habitants = new Habitants(String(reglages.avatar?.espece ?? 'lapin'));
    this.habitants.regler(reglages.amis, reglages.hote ?? null);
    if (this.estVisiteur()) {
      this.installer('village', reglages.departInitial);
    } else this.chezSoi();

    this.canvas.addEventListener('pointerdown', this.surAppui);
    this.canvas.addEventListener('pointermove', this.surGlisse);
    this.canvas.addEventListener('pointerup', this.surRelache);
    this.canvas.addEventListener('pointercancel', this.surRelache);
    this.canvas.addEventListener('webglcontextlost', this.surPerte);
    this.canvas.addEventListener('webglcontextrestored', this.surRetour);
  }

  // ------------------------------------------------------------------ montage
  attacher(hote: HTMLElement, bulle: HTMLElement | null, ev: Evenements): void {
    this.ev = ev;
    this.bulle = bulle;
    hote.appendChild(this.canvas);
    this.observateur = new ResizeObserver(() => this.dimensionner());
    this.observateur.observe(hote);
    window.addEventListener('keydown', this.surTouche);
    window.addEventListener('keyup', this.surToucheFin);
    window.addEventListener('blur', this.surPerteFocus);
    this.dimensionner();
    this.placerCamera(1);
    this.proche = null;
    this.amiMontre = null;
    this.actif = true;
    this.dernier = performance.now();
    this.ev.lieu(this.lieu.id);
    this.vadrouille.reprendre();
    this.guide.reprendre();
    this.raf = requestAnimationFrame(this.boucle);
  }

  detacher(): void {
    this.reinitialiserTelephone();
    this.mise.finir();
    this.actif = false;
    cancelAnimationFrame(this.raf);
    this.memoriser();
    this.arreter();
    this.touches.clear();
    this.manche.set(0, 0);
    this.appui = null;
    this.observateur?.disconnect();
    window.removeEventListener('keydown', this.surTouche);
    window.removeEventListener('keyup', this.surToucheFin);
    window.removeEventListener('blur', this.surPerteFocus);
    this.canvas.remove();
    this.ev = VIDE;
    this.bulle = null;
  }

  detruire(): void {
    if (this.actif) this.detacher();
    this.habitants.detruire();
    this.ombreCanard?.detruire();
    this.ombreMegalodon?.detruire();
    this.peche.detruire();
    this.tampon.detruire();
    this.casque.detruire();
    this.bobyBureau.detruire();
    this.vadrouille.detruire();
    this.guide.detruire();
    for (const l of this.lieux.values()) {
      l.scene.remove(this.joueur.group, this.boby.group);
      l.detruire();
    }
    this.joueur.dispose();
    this.boby.dispose();
    libererRendu(this.rendu);
  }

  private estVisiteur(): boolean {
    return this.r.mode === 'visiteur';
  }

  private actionActive(id: ActionId): boolean {
    if (this.r.accueil) return this.guide.permet(id);
    return !this.r.actionsDesactivees?.has(id);
  }

  regler(r: Reglages): void {
    const avant = this.r;
    const cleAvant = this.cleIle;
    const nouvelleCle = r.cleIle ?? `${r.mode ?? 'proprietaire'}:${r.pseudo}`;
    const veutGuichet = r.mode !== 'visiteur';
    // Avant de quitter son île pour une visite, on mémorise la position du propriétaire
    if (nouvelleCle !== cleAvant && avant.mode !== 'visiteur' && this.lieu) this.memoriser();
    this.r = r;

    if (veutGuichet !== this.villageAvecGuichet) {
      const ancienVillage = this.lieux.get('village');
      if (ancienVillage) {
        if (this.lieu === ancienVillage) {
          ancienVillage.scene.remove(this.joueur.group, this.boby.group, this.anneau, ...this.poussieres.map((p) => p.m));
        }
        ancienVillage.detruire();
        this.lieux.delete('village');
      }
      this.villageAvecGuichet = veutGuichet;
    }

    const cleDecorSuivante = JSON.stringify(r.decor ?? []);
    if (cleDecorSuivante !== this.cleDecor) {
      const ancienneMaison = this.lieux.get('maison');
      if (ancienneMaison) {
        if (this.lieu === ancienneMaison) {
          ancienneMaison.scene.remove(this.joueur.group, this.boby.group, this.anneau, ...this.poussieres.map((p) => p.m));
        }
        ancienneMaison.detruire();
        this.lieux.delete('maison');
      }
      this.cleDecor = cleDecorSuivante;
    }

    if (r.pseudo !== avant.pseudo) this.lieux.get('village')?.renommer?.(r.pseudo);
    if (r.moment !== avant.moment) for (const l of this.lieux.values()) l.ambiance(r.moment);
    if (r.enCours !== avant.enCours || r.prochaines !== avant.prochaines || r.secret !== avant.secret)
      for (const l of this.lieux.values()) l.affiches(r.enCours, r.prochaines, Boolean(r.secret));
    if (r.offres !== avant.offres) for (const l of this.lieux.values()) l.offres?.(r.offres);
    if (r.postIts !== avant.postIts) for (const l of this.lieux.values()) l.postIts?.(r.postIts);
    if (r.gagnant !== avant.gagnant) for (const l of this.lieux.values()) l.interview?.(r.gagnant ?? null);
    const cle = JSON.stringify(r.avatar);
    if (cle !== this.cleAvatar) {
      this.reinitialiserTelephone();
      this.mise.finir();
      this.cleAvatar = cle;
      const pos = this.joueur.group.position.clone();
      this.lieu.scene.remove(this.joueur.group);
      this.joueur.dispose();
      this.joueur = versVillageois(r.avatar);
      this.joueur.group.position.copy(pos);
      this.joueur.group.rotation.y = this.dir;
      this.lieu.scene.add(this.joueur.group);
    }
    this.habitants.regler(r.amis, r.hote ?? null);

    if (nouvelleCle !== cleAvant) {
      this.cleIle = nouvelleCle;
      this.reinitialiserTelephone();
      if (r.mode === 'visiteur') {
        this.installer('village', r.departInitial);
      } else this.chezSoi();
      if (this.actif) this.ev.lieu(this.lieu.id);
    } else if (r.accueil !== avant.accueil) {
      // L'étape suivante commence là où l'on est, si elle s'y joue
      const id = r.accueil ? lieuAccueil(r.accueil, this.lieu.id) : this.lieu.id;
      const { x, z } = this.joueur.group.position;
      this.installer(id, id === this.lieu.id ? { x, z, dir: this.dir } : undefined);
      if (this.actif) this.ev.lieu(id);
    }
  }

  /** Là où l'on était, ou là où la première visite en est. */
  private chezSoi(): void {
    const p = lirePosition();
    const { accueil, departInitial } = this.r;
    if (!accueil) return this.installer(p?.lieu ?? 'village', p ?? departInitial);
    const id = lieuAccueil(accueil, p?.lieu);
    this.installer(id, p?.lieu === id && id !== 'hall' ? p : undefined);
  }

  private lieuDe(id: LieuId): Lieu {
    let l = this.lieux.get(id);
    if (!l) {
      if (id === 'village') l = creerVillage(this.r.pseudo, { avecGuichet: this.villageAvecGuichet, cinema: this.r.cinema });
      else if (id === 'hall') l = creerHallCinema(this.r.cinema);
      else if (id === 'maison') l = creerMaison(this.r.decor);
      else if (id === 'videoclub') l = creerVideoclub();
      else if (id === 'cineclub') l = creerCineclub();
      else if (id === 'poste') l = creerPoste();
      else if (id === 'bureau') l = creerBureau();
      else if (id === 'projection') l = creerCabineProjection();
      else if (id === 'cabane') l = creerCabane();
      else if (id === 'phare') l = creerPhare();
      else if (id === 'bateau') l = creerCabineLazare();
      else l = creerSalleCinema(Number(id.slice(6)) as 1 | 2 | 3 | 4 | 5, this.r.cinema);
      l.ambiance(this.r.moment);
      l.affiches(this.r.enCours, this.r.prochaines, Boolean(this.r.secret));
      l.offres?.(this.r.offres);
      l.postIts?.(this.r.postIts);
      l.interview?.(this.r.gagnant ?? null);
      this.lieux.set(id, l);
    }
    return l;
  }

  private installer(id: LieuId, depart?: Depart): void {
    this.mise.finir();
    this.lieu?.scene.remove(this.joueur.group, this.boby.group, this.anneau, ...this.poussieres.map((p) => p.m));
    const avant = this.lieu?.id;
    this.lieu = this.lieuDe(id);
    this.coucherJoseph(id, avant);
    const d = depart ? { ...depart, ...this.lieu.nav.degager({ x: depart.x, z: depart.z }) } : this.lieu.depart;
    this.dir = d.dir;
    if (this.assis) this.ev.assis(false);
    this.assis = null;
    this.bond = null;
    this.joueur.group.position.set(d.x, this.lieu.sol(d.x, d.z), d.z);
    this.joueur.group.rotation.y = d.dir;
    this.lieu.scene.add(this.joueur.group, this.anneau, ...this.poussieres.map((p) => p.m));
    this.bobyBureau.quitter();
    this.vadrouille.quitter();
    this.guide.quitter();
    this.habitants.vide = Boolean(this.r.accueil);
    if (this.estVisiteur()) {
      this.boby.group.visible = false;
    } else if (this.r.accueil) this.guide.entrer(this.lieu, this.r.accueil, this.r.mouvementReduit);
    else {
      this.boby.group.visible = true;
      if (id === 'village') {
        this.auGuichet();
        this.lieu.scene.add(this.boby.group);
        // En sortant du bateau ou de la cabane, il est déjà sur le ponton
        if (d.z > 17 && this.r.rencontres?.includes('port')) this.vadrouille.guetter(this.lieu);
      } else if (id === 'bureau') this.bobyBureau.entrer(this.lieu, this.joueur.group.position);
      else if (id === 'videoclub' && this.r.rencontres?.includes(id)) this.vadrouille.fouiller(this.lieu);
      else if (id === 'maison' && this.r.rencontres?.includes(id)) this.vadrouille.suivreDedans(this.lieu, { x: this.lieu.depart.x, z: this.lieu.depart.z + 0.9 }, this.r.mouvementReduit);
    }
    const films = aLaffiche(this.r.enCours, this.r.prochaines);
    this.habitants.entrer(this.lieu, films.flatMap((f, i) => (f.titre ? [i + 1] : [])));
    this.lieu.ambiance(this.r.moment);
    this.arreter();
    this.proche = null;
    this.placerCamera(1);
  }

  /**
   * Joseph est à un seul endroit : on tire sa sieste en arrivant au port, et elle tient du quai à la cabine.
   * Tant qu'il n'a pas donné sa canne, il reste au bord de l'eau.
   */
  private coucherJoseph(id: LieuId, avant?: LieuId): void {
    if (id !== 'village' && id !== 'bateau') return;
    if (avant !== 'village' && avant !== 'bateau') this.josephDort = this.r.sieste ?? faitLaSieste(this.r.moment);
    if (!this.r.canne && !this.estVisiteur()) this.josephDort = false;
    if (this.lieu.vie?.couchette) this.lieu.vie.couchette.occupee = this.josephDort;
    this.lieu.josephAbsent?.(this.josephDort);
  }

  private auGuichet(): void {
    this.boby.group.position.set(BOBY.x, 0, BOBY.z);
    this.boby.group.rotation.y = -0.15;
  }

  /** Boby est-il dans ce lieu ? Sa bulle le suit. */
  get bobyPresent(): boolean {
    if (this.r.accueil) return this.guide.present;
    return !this.estVisiteur() && (this.lieu.id === 'village' || this.lieu.id === 'bureau' || this.vadrouille.actif);
  }

  /** Devant le Ciné-Club, Boby sort et bouscule le joueur. Rend `false` s'il a déjà tout raconté : on entre. */
  bousculer(): boolean {
    const p = this.lieu.id === 'village' && !this.estVisiteur() && this.r.rencontres?.includes('cineclub') && this.lieu.points.find((q) => q.id === 'cineclub');
    if (!p) return false;
    if (this.vadrouille.rencontre === 'cineclub') {
      if (this.vadrouille.aFini) return false;
      this.vadrouille.toucher();
      return true;
    }
    // Il est occupé ailleurs
    if (this.vadrouille.actif && !this.vadrouille.disponible) return false;
    this.vadrouille.quitter();
    this.arreter();
    this.vit = 0;
    const porte = { x: p.x, z: p.z - 1.15 };
    this.vadrouille.jaillir(this.lieu, porte, BOBY, this.r.mouvementReduit, () => {
      // Repoussé de côté : devant la porte, il cacherait Boby
      const a = this.lieu.nav.degager({ x: porte.x + 1.1, z: porte.z + 1.9 });
      this.sauter(a.x, this.lieu.sol(a.x, a.z), a.z, Math.atan2(porte.x - a.x, porte.z + 0.55 - a.z));
      sound.posteTombe();
      this.nuage(porte.x, porte.z + 1);
    });
    return true;
  }

  private posteARencontrer(): Point2 | null {
    const libre = !this.vadrouille.actif || (this.vadrouille.disponible && this.vadrouille.rencontre !== 'poste');
    return (libre && this.lieu.id === 'village' && !this.estVisiteur() && this.r.rencontres?.includes('poste') && this.lieu.points.find((q) => q.id === 'poste')) || null;
  }

  private sortirDeLaPoste(q: Point2): void {
    this.vadrouille.quitter();
    this.vadrouille.sortirCharge(this.lieu, { x: q.x, z: q.z - 1.15 }, BOBY, this.r.mouvementReduit);
  }

  /** On pousse la porte de la poste au moment où il en sort : on s'écarte. Rend `false` s'il n'y est pas. */
  laisserSortir(): boolean {
    const q = this.posteARencontrer();
    if (!q) return false;
    this.arreter();
    this.vit = 0;
    this.sortirDeLaPoste(q);
    const a = this.lieu.nav.degager({ x: q.x - 1.25, z: q.z + 0.75 });
    this.sauter(a.x, this.lieu.sol(a.x, a.z), a.z, Math.atan2(q.x - a.x, q.z - 0.2 - a.z));
    return true;
  }

  /** Au village, il change de place quand personne ne le regarde, ou sort de la poste à notre approche. */
  private croiser(j: THREE.Vector3): void {
    const { vadrouille: v, r } = this;
    if (this.lieu.id !== 'village' || this.occupe || this.prisParUnGeste || this.couvert) return;
    if (v.actif && !v.disponible) return;
    // Plus juste que `champ.voit`, qui compte large : de la tête aux pieds, est-il à l'écran ?
    const vu = (q: Point2) => {
      const dz = q.z - uniformsCourbure.uCentreZ.value;
      const y = this.lieu.sol(q.x, q.z) - this.lieu.courbure * dz * dz;
      return [0, 1.5 * TAILLE].some((h) => {
        const e = new THREE.Vector3(q.x, y + h, q.z).project(this.camera);
        return Math.abs(e.x) < 1.12 && Math.abs(e.y) < 1.05;
      });
    };
    // Du ponton, on voit jusqu'au guichet, mais il y est minuscule, derrière la fontaine et les arbres
    const cache = !vu(BOBY);
    if (!cache && Math.hypot(j.x - BOBY.x, j.z - BOBY.z) < 18.5) return;
    const poste = this.posteARencontrer();
    const d = poste ? Math.hypot(j.x - poste.x, j.z - poste.z) : Infinity;
    if (poste && cache && d < 4 && d > 0.9) {
      this.arreter();
      return this.sortirDeLaPoste(poste);
    }
    if (!v.actif && r.rencontres?.includes('port') && j.z > 17 && !vu(VIGIE)) v.guetter(this.lieu);
    else if (v.actif && !vu(v.centre) && (v.rencontre !== 'port' || j.z < 15.5)) {
      v.quitter();
      this.auGuichet();
    }
  }

  /** Un petit nuage de poussière, au point de choc. */
  private nuage(x: number, z: number): void {
    this.poussieres.forEach((q, i) => {
      const a = (i / this.poussieres.length) * Math.PI * 2;
      q.vie = 0.5;
      q.m.position.set(x + Math.cos(a) * 0.45, this.lieu.sol(x, z) + 0.2 + (i % 2) * 0.35, z + Math.sin(a) * 0.3);
      q.m.visible = true;
    });
  }

  /** Dort-il ? */
  endormi(qui: Pnj): boolean {
    return this.habitants.endormi(qui);
  }

  /** Change de lieu derrière le volet. */
  async aller(id: LieuId, depart?: Depart): Promise<void> {
    if (this.occupe) return;
    this.reinitialiserTelephone();
    this.occupe = true;
    this.arreter();
    this.ev.proche(null);
    this.ev.volet(true);
    await new Promise((f) => setTimeout(f, this.r.mouvementReduit ? 160 : 430));
    this.installer(id, depart);
    this.memoriser();
    this.ev.lieu(id);
    this.rendre();
    await new Promise((f) => setTimeout(f, 60));
    this.ev.volet(false);
    this.occupe = false;
  }

  /** Position devant une porte intérieure, côté hall ou côté bureau. */
  devantPorte(id: ActionId, cote: 'hall' | 'bureau' = 'hall'): Depart | undefined {
    const p = this.lieuDe(cote).points.find((q) => q.id === id);
    return p ? { x: p.x, z: p.z + 0.5, dir: 0 } : undefined;
  }

  /** Position devant la porte d'un bâtiment, côté village. */
  devant(id: ActionId): Depart | undefined {
    const p = this.lieuDe('village').points.find((q) => q.id === id);
    if (!p) return undefined;
    // Dos à la porte, un pas devant
    const r = p.regard ?? Math.PI;
    return { x: p.x - Math.sin(r) * 0.35, z: p.z - Math.cos(r) * 0.35, dir: r + Math.PI };
  }

  get lieuActuel(): LieuId {
    return this.lieu.id;
  }

  private memoriser(): void {
    if (this.estVisiteur()) return;
    const p = this.joueur.group.position;
    garderPosition({ lieu: this.lieu.id, x: p.x, z: p.z, dir: this.dir });
  }

  // ------------------------------------------------------------------ habitants
  private majHabitants(dt: number): void {
    const j = this.joueur.group.position;
    if (!this.estVisiteur()) {
      this.croiser(j);
      const muet = this.telEtat !== 'ferme' || this.couvert || this.occupe || Math.abs(this.boby.group.position.x - this.vise.x) > this.demi - 0.4;
      if (this.guide.actif) this.guide.maj(dt, j, this.r.mouvementReduit, muet);
      else if (this.vadrouille.actif) {
        if (this.vadrouille.maj(dt, j, this.r.mouvementReduit, muet)) {
          if (this.lieu.id === 'village') this.auGuichet();
          else this.lieu.scene.remove(this.boby.group);
        }
      } else if (this.lieu.id === 'village') {
        this.comportement.update(dt);
        if (Math.abs(this.boby.group.position.z - j.z) < 16) this.boby.update(dt);
      }
      this.bobyBureau.maj(dt, j, this.r.mouvementReduit);
    }
    // La pêche peut s'arrêter sans passer par « Relâcher »
    if (!this.peche.active) this.habitants.finAcclamation();
    this.habitants.grosPlan = this.tampon.active || this.casque.active ? j : null;
    this.habitants.maj(dt, j, this.demi, this.r.mouvementReduit);
  }

  // ------------------------------------------------------------------ commandes
  private readonly surAppui = (e: PointerEvent) => {
    if (this.appui || this.occupe || this.prisParUnGeste) return;
    this.canvas.focus({ preventScroll: true });
    this.canvas.setPointerCapture?.(e.pointerId);
    this.appui = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), glisse: false };
  };

  private readonly surGlisse = (e: PointerEvent) => {
    const a = this.appui;
    if (!a || a.id !== e.pointerId) return;
    let dx = e.clientX - a.x;
    let dy = e.clientY - a.y;
    const d = Math.hypot(dx, dy);
    if (!a.glisse && d < SEUIL_GLISSE) return;
    if (!a.glisse) {
      a.glisse = true;
      this.arreter();
    }
    // Le centre du joystick suit le doigt quand il s'éloigne
    if (d > 64) {
      a.x += dx * (1 - 64 / d);
      a.y += dy * (1 - 64 / d);
      dx = e.clientX - a.x;
      dy = e.clientY - a.y;
    }
    const n = Math.hypot(dx, dy) || 1;
    const force = Math.min(1, Math.max(0, (n - 6) / 40));
    this.manche.set((dx / n) * force, (dy / n) * force);
  };

  private readonly surRelache = (e: PointerEvent) => {
    const a = this.appui;
    if (!a || a.id !== e.pointerId) return;
    this.appui = null;
    this.manche.set(0, 0);
    sound.eveiller();
    if (e.type === 'pointerup' && !a.glisse && !this.occupe && !this.prisParUnGeste) this.toucher(e.clientX, e.clientY);
  };

  private readonly surTouche = (e: KeyboardEvent) => {
    if (this.prisParUnGeste) return;
    const el = document.activeElement;
    if (el && el !== document.body && el !== this.canvas) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'z', 'q', 's', 'd', 'w', 'a'].includes(k)) {
      this.touches.add(k);
      sound.eveiller();
      e.preventDefault();
    } else if ((k === 'enter' || k === ' ' || k === 'e') && this.proche && !this.occupe) {
      e.preventDefault();
      this.ev.action(this.proche);
    }
  };

  private readonly surToucheFin = (e: KeyboardEvent) => {
    this.touches.delete(e.key.toLowerCase());
  };

  private readonly surPerteFocus = () => this.touches.clear();

  private arreter(): void {
    this.etapes = [];
    this.butAction = null;
    this.butHabitant = null;
    this.butPnj = null;
    this.butSiege = null;
    this.amiVise = null;
  }

  private toucher(cx: number, cy: number): void {
    const b = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector3(((cx - b.left) / b.width) * 2 - 1, -((cy - b.top) / b.height) * 2 + 1, 0.5).unproject(this.camera);
    const o = this.camera.position;
    const d = v.sub(o).normalize();
    const p = new THREE.Vector3();
    const perso = (q: Point2 & { y?: number }, r = 0.42 * TAILLE) => {
      const pieds = Math.max(0, q.y ?? 0);
      return Math.hypot(p.x - q.x, p.z - q.z) < r && p.y > pieds && p.y < pieds + 1.35 * TAILLE;
    };
    // Derrière son comptoir, le tenancier passe avant le comptoir, dont le volume est devant lui
    const k = this.lieu.vie?.tenancier;
    if (k)
      for (let t = 2; t < 40; t += 0.12) {
        p.copy(o).addScaledVector(d, t);
        if (p.y > 1 && p.y < k.y + 1.3 * TAILLE && Math.hypot(p.x - k.x, p.z - k.z) < 0.36 * TAILLE) return this.interpeller(k.qui);
      }
    // Avance le long du rayon en « redressant » la courbure du monde
    for (let t = 2; t < 70; t += 0.12) {
      p.copy(o).addScaledVector(d, t);
      const dz = p.z - uniformsCourbure.uCentreZ.value;
      p.y += this.lieu.courbure * dz * dz;
      if (!this.estVisiteur()) {
        if (this.guide.actif) {
          if (this.guide.present && perso(this.guide.centre)) return this.ecoute && this.quiParle === 'boby' ? this.ev.suite() : this.guide.toucher();
        } else if (this.vadrouille.actif) {
          if (perso(this.vadrouille.centre)) return this.ecoute && this.quiParle === 'boby' ? this.ev.suite() : this.vadrouille.toucher();
        } else if (this.lieu.id === 'village') {
          if (perso(this.boby.group.position)) {
            this.ev.boby(this.comportement.triggerNextReaction());
            return;
          }
        } else if (this.lieu.id === 'bureau' && perso(this.bobyBureau.centre)) {
          this.ev.boby(this.bobyBureau.toucher());
          return;
        }
      }
      const h = this.habitants.trouver(perso);
      if (h) {
        const metier = this.habitants.metierDe(h.id);
        if (metier) return this.interpeller(metier);
        // À côté, pas devant : la caméra garde les deux en vue
        this.vers({ x: h.x + (this.joueur.group.position.x < h.x ? -1 : 1), z: h.z + 0.15 });
        this.butHabitant = h;
        this.habitants.retenir(h.id);
        if (h.ami) this.amiVise = h.id;
        if (!this.etapes.length) this.arrive();
        return;
      }
      if (perso(this.joueur.group.position)) {
        this.arreter();
        this.regard = this.dir;
        this.joueur.play('saluer');
        this.salut = 1.7;
        return;
      }
      const pt = this.lieu.points.find((q) => this.actionActive(q.id) && q.boite.containsPoint(p));
      if (pt) {
        this.vers(pt);
        this.butAction = pt.id;
        this.signaler(pt.x, pt.z);
        return;
      }
      const siege = p.y < 0.75 && this.lieu.sieges.find((q) => Math.abs(p.x - q.x) < 0.38 && Math.abs(p.z - q.z) < 0.36 && !this.siegePris(q));
      if (siege) {
        this.vers(this.lieu.nav.devant(siege));
        if (this.etapes.length) this.butSiege = siege;
        return;
      }
      if (p.y <= this.lieu.sol(p.x, p.z)) {
        this.vers({ x: p.x, z: p.z });
        const fin = this.etapes[this.etapes.length - 1];
        if (fin) this.signaler(fin.x, fin.z);
        return;
      }
    }
  }

  /** Le facteur ou le gérant est touché : il répond d'où il est, le joueur se tourne vers lui. */
  private interpeller(qui: Pnj): void {
    if (this.ecoute && this.quiParle === qui) return this.ev.suite();
    if (qui === 'facteur' && this.lieu.id === 'poste' && this.r.tampon === false) return this.voirFloyd();
    if (qui === 'projectionniste' && this.lieu.id === 'projection' && this.r.casque === false) return this.voirEmile();
    if (qui === 'pecheur' && this.lieu.id === 'village' && !this.r.canne && !this.estVisiteur()) return this.voirJoseph();
    this.saluerPnj(qui);
  }

  /** Il rejoint Joseph au bord du quai : il a une canne à lui donner. */
  voirJoseph(): void {
    const k = this.lieu.vie?.pecheur;
    if (!k || this.prisParUnGeste || this.occupe) return;
    this.vers({ x: k.x - 1.25, z: k.z - 0.2 });
    this.butPnj = 'pecheur';
    this.preparerMegalodon();
    if (!this.etapes.length) this.arrive();
  }

  /** Il va au comptoir : Floyd a quelque chose à lui donner. */
  voirFloyd(): void {
    const k = this.lieu.vie?.tenancier;
    if (!k || this.prisParUnGeste || this.occupe) return;
    // Un peu à côté : un passant regarde souvent le comptoir juste devant lui
    this.vers({ x: k.x - 0.6, z: k.z + 1.7 });
    this.butPnj = k.qui;
    this.preparerOmbre();
    if (!this.etapes.length) this.arrive();
  }

  /** Il rejoint Émile, où qu'il en soit de sa ronde : il a quelque chose à lui donner. */
  voirEmile(): void {
    const c = this.habitants.tete('projectionniste');
    if (!c || this.prisParUnGeste || this.occupe) return;
    this.habitants.attendre('projectionniste', 9);
    this.vers({ x: c[0] + (this.joueur.group.position.x < c[0] ? -1.05 : 1.05), z: c[2] + 0.35 });
    this.butPnj = 'projectionniste';
    if (!this.etapes.length) this.arrive();
  }

  /** Le visage d'un habitant pendant qu'il parle. Sans `expression`, il reprend le sien. */
  visage(qui: Pnj, expression?: string, scene?: 'canard' | 'quai'): void {
    this.habitants.visage(qui, expression, scene === 'quai');
    const aLaPoste = scene === 'canard' && this.lieu.id === 'poste';
    const auQuai = scene === 'quai' && this.lieu.id === 'village';
    this.plan.qui = (expression === 'emerveille' || aLaPoste || auQuai) && !this.r.mouvementReduit ? qui : null;
    if (this.plan.qui) this.plan.cadre = GROS_PLANS[aLaPoste ? 'poste' : auQuai ? 'quai' : 'visage'];
    if (aLaPoste) this.preparerOmbre();
    if (this.ombreCanard) this.ombreCanard.visible = aLaPoste;
  }

  /** L'ombre du canard faussaire, photographiée une fois pour la pièce : avant d'en avoir besoin, sinon l'image saute. */
  private preparerOmbre(): void {
    if (this.ombreCanard?.scene === this.lieu.scene) return;
    this.ombreCanard?.detruire();
    this.ombreCanard = new OmbreCanard(this.rendu, this.lieu.scene);
  }

  /** Le mégalodon passe sous l'eau, dans le dos de Joseph, qui vient de se tourner vers le joueur. */
  passerMegalodon(): void {
    if (this.lieu.id !== 'village') return;
    this.preparerMegalodon();
    this.ombreMegalodon!.passer();
    this.habitants.detourner('pecheur', 12);
  }

  private preparerMegalodon(): void {
    if (this.ombreMegalodon?.scene === this.lieu.scene) return;
    this.ombreMegalodon?.detruire();
    this.ombreMegalodon = new OmbreMegalodon(this.rendu, this.lieu.scene);
  }

  /** Celui qui parle ne s'en va pas au milieu de sa phrase. */
  faireAttendre(qui: Pnj, s: number): void {
    this.habitants.attendre(qui, s);
  }

  private saluerPnj(qui: Pnj): void {
    this.arreter();
    this.habitants.parler(qui, this.r.mouvementReduit);
    const c = this.habitants.tete(qui);
    if (c && !this.assis && !this.habitants.endormi(qui)) {
      const p = this.joueur.group.position;
      this.regard = Math.atan2(c[0] - p.x, c[2] - p.z);
      this.joueur.play('saluer');
      this.salut = 1.7;
    }
    this.ev.pnj(qui);
  }

  private siegePris(q: Point2): boolean {
    return this.habitants.occupe(q) || this.bobyBureau.occupe(q);
  }

  private vers(p: Point2): void {
    this.arreter();
    if (this.assis) this.lever();
    if (this.salut > 0) this.joueur.play(this.joueur.repos);
    // En plein saut, le trajet part du point où il retombe
    const j = this.bond ? this.bond.a : this.joueur.group.position;
    this.etapes = this.lieu.nav.chemin({ x: j.x, z: j.z }, { x: p.x, z: p.z });
    this.salut = 0;
    if (this.r.mouvementReduit && this.etapes.length) {
      const f = this.etapes[this.etapes.length - 1];
      this.joueur.group.position.set(f.x, this.lieu.sol(f.x, f.z), f.z);
      this.etapes = [f];
    }
  }

  private signaler(x: number, z: number): void {
    this.anneau.position.set(x, this.lieu.sol(x, z) + 0.06, z);
    this.anneau.visible = true;
    this.vieAnneau = 0.6;
  }

  // ------------------------------------------------------------------ boucle
  private readonly boucle = (t: number) => {
    if (!this.actif) return;
    this.raf = requestAnimationFrame(this.boucle);
    const brut = (t - this.dernier) / 1000;
    this.dernier = t;
    // La première image peut être datée d'avant `dernier` : le temps ne recule jamais
    const dt = Math.max(0, Math.min(brut, 0.06));
    this.adapter(brut);
    this.temps += dt;
    uniformsCourbure.uTemps.value = this.r.mouvementReduit ? 0 : this.temps;
    if (!this.occupe) this.deplacer(dt);
    this.majHabitants(dt);
    this.lieu.maj(dt, this.r.mouvementReduit ? 0 : this.temps, this.joueur.group.position, this.demi);
    this.majEffets(dt);
    this.ombreCanard?.maj(dt, this.r.mouvementReduit);
    this.ombreMegalodon?.maj(dt, this.r.mouvementReduit);
    this.placerCamera(1 - Math.exp(-dt * 5.5));
    this.majProche();
    if (this.seance || this.couvert) return;
    this.majProjection();
    this.rendre();
  };

  /** Baisse la définition si le téléphone peine, plutôt que de saccader. */
  private adapter(dt: number): void {
    if (document.hidden || dt > 0.25) return;
    this.images.push(dt);
    if (this.images.length < 90) return;
    // La médiane ignore les à-coups isolés (chargement, notification)
    const mediane = this.images.sort((a, b) => a - b)[this.images.length >> 1];
    this.images.length = 0;
    this.lent = mediane > 1 / 45 ? this.lent + 1 : 0;
    if (this.lent >= 2 && this.pix > 1) {
      this.pix = Math.max(1, this.pix - 0.35);
      this.lent = 0;
      this.dimensionner();
    }
  }

  private deplacer(dt: number): void {
    const g = this.joueur.group;
    const p = g.position;
    if (this.mise.active) {
      this.dir = this.mise.maj(dt, this.temps, this.dir, this.camera, this.r.mouvementReduit);
      this.joueur.update(dt, { vitesse: 0, virage: 0 });
      g.rotation.y = this.dir;
      return;
    }
    if (this.telEtat !== 'ferme') {
      const dureeOuvre = 0.66;
      const dureeFerme = 0.42;
      if (this.telEtat === 'ouvre') {
        this.telT = Math.min(1, this.telT + dt / dureeOuvre);
        const cibleDir = this.assis ? 0.34 : 0.5;
        this.dir = tourner(this.dir, cibleDir, 1 - Math.exp(-dt * 11));
        if (this.telT >= 1) {
          this.telEtat = 'ouvert';
          const res = this.telResolve;
          this.telResolve = null;
          res?.();
        }
      } else if (this.telEtat === 'ferme_anim') {
        this.telT = Math.max(0, this.telT - dt / dureeFerme);
        if (this.telT <= 0) {
          this.reinitialiserTelephone();
          return;
        }
      }
      if (this.joueur.rig.telPose) {
        this.joueur.rig.telPose.u = this.telT;
      }
      if (this.telProp) {
        const k = Math.min(1, Math.max(0, (this.telT - 0.24) / 0.18));
        const s = k * k * (3 - 2 * k);
        this.telProp.visible = s > 0.01;
        this.telProp.scale.setScalar(Math.max(0.001, s));
      }
      this.joueur.update(dt, { vitesse: 0, virage: 0 });
      g.rotation.y = this.dir;
      return;
    }
    if (this.bond) {
      const b = this.bond;
      b.t = Math.min(1, b.t + dt / 0.32);
      p.lerpVectors(b.de, b.a, b.t * b.t * (3 - 2 * b.t));
      p.y += Math.sin(b.t * Math.PI) * 0.22;
      this.dir = tourner(this.dir, b.dir, 1 - Math.exp(-dt * 14));
      if (b.t >= 1) {
        this.dir = b.dir;
        this.bond = null;
        if (this.assis) this.ev.assis(true);
      }
      this.joueur.update(dt, { vitesse: 0, virage: 0 });
      g.rotation.y = this.dir;
      return;
    }
    let dx = this.manche.x;
    let dz = this.manche.y;
    const k = this.touches;
    if (k.size) {
      dx = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('q') || k.has('a') ? 1 : 0);
      dz = (k.has('arrowdown') || k.has('s') ? 1 : 0) - (k.has('arrowup') || k.has('z') || k.has('w') ? 1 : 0);
      const n = Math.hypot(dx, dz) || 1;
      dx /= n;
      dz /= n;
      if (dx || dz) this.arreter();
    }
    let souhait = Math.min(1, Math.hypot(dx, dz)) * VITESSE;
    if (souhait < 0.1) souhait = 0;
    const cible = !souhait && this.etapes.length ? this.etapes[0] : null;
    if (cible) souhait = Math.min(VITESSE, 1 + this.reste() * 4.5);

    if (souhait && (this.assis || this.salut > 0)) {
      this.salut = 0;
      if (this.assis) {
        this.lever();
        if (this.bond) return;
      } else this.joueur.play(this.joueur.repos);
    }
    // Un peu d'élan au départ, un peu de glisse à l'arrêt
    this.vit += (souhait - this.vit) * (1 - Math.exp(-dt * (souhait > this.vit ? 11 : 16)));
    if (!souhait && this.vit < 0.12) this.vit = 0;

    const dirAvant = this.dir;
    let avance = 0;
    if (cible) {
      avance = this.suivre(this.vit * dt, 1 - Math.exp(-dt * 14));
    } else if (this.vit > 0) {
      const libre = this.lieu.nav.degager(p);
      p.x = libre.x;
      p.z = libre.z;
      if (souhait) this.dir = tourner(this.dir, Math.atan2(dx, dz), 1 - Math.exp(-dt * 14));
      avance = this.glisser(this.vit * dt);
      if (!avance) this.vit *= 0.6;
    } else if (!this.assis) {
      const pt = this.proche ? this.lieu.points.find((q) => q.id === this.proche) : null;
      if (pt?.regard !== undefined && this.salut <= 0) this.dir = tourner(this.dir, pt.regard, dt * 5);
      if (this.salut > 0) this.dir = tourner(this.dir, this.regard, dt * 9);
      if (this.salut > 0 && (this.salut -= dt) <= 0) this.joueur.play(this.joueur.repos);
    }

    const virage = Math.atan2(Math.sin(this.dir - dirAvant), Math.cos(this.dir - dirAvant)) / Math.max(dt, 1e-3);
    const vitesse = avance / Math.max(dt, 1e-3);
    if (vitesse) this.poussiere(dt, vitesse);
    const pas = this.joueur.pas;
    this.joueur.update(this.r.mouvementReduit && !vitesse ? 0 : dt, { vitesse, virage: vitesse ? virage : 0 });
    if (this.joueur.pas !== pas && !this.seance && !this.couvert) sound.pas(this.lieu.surface(p.x, p.z), vitesse / VITESSE);
    g.rotation.y = this.dir;
    if (!this.assis) p.y += (this.lieu.sol(p.x, p.z) - p.y) * Math.min(1, dt * 18);
  }

  /** Longueur qui reste à parcourir. */
  private reste(): number {
    let { x, z } = this.joueur.group.position;
    let l = 0;
    for (const e of this.etapes) {
      l += Math.hypot(e.x - x, e.z - z);
      ({ x, z } = e);
      if (l > 2) break;
    }
    return l;
  }

  /** Avance de `pas` le long du chemin, déjà vérifié : on le suit tel quel. */
  private suivre(pas: number, tour: number): number {
    const p = this.joueur.group.position;
    let fait = 0;
    const vers = this.etapes[0];
    if (Math.hypot(vers.x - p.x, vers.z - p.z) > 1e-3) this.dir = tourner(this.dir, Math.atan2(vers.x - p.x, vers.z - p.z), tour);
    while (this.etapes.length) {
      const e = this.etapes[0];
      const dx = e.x - p.x;
      const dz = e.z - p.z;
      const n = Math.hypot(dx, dz);
      if (n > pas - fait) {
        p.x += (dx / n) * (pas - fait);
        p.z += (dz / n) * (pas - fait);
        return pas;
      }
      p.x = e.x;
      p.z = e.z;
      fait += n;
      this.etapes.shift();
    }
    this.vit = 0;
    this.arrive();
    return fait;
  }

  /** Au joystick : va où l'on regarde, et glisse le long des obstacles au lieu de s'y coller. */
  private glisser(pas: number): number {
    const p = this.joueur.group.position;
    for (const e of [0, 0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) {
      const c = Math.cos(e) * pas;
      const x = p.x + Math.sin(this.dir + e) * c;
      const z = p.z + Math.cos(this.dir + e) * c;
      if (bloque(this.lieu.terrain, x, z)) continue;
      p.x = x;
      p.z = z;
      return c;
    }
    return 0;
  }

  private arrive(): void {
    const { butAction, butHabitant, butPnj, butSiege, amiVise } = this;
    this.arreter();
    this.amiVise = amiVise;
    if (butSiege) {
      if (!this.siegePris(butSiege)) this.asseoir(butSiege);
    } else if (butHabitant) {
      this.habitants.saluer(butHabitant.id);
      const p = this.joueur.group.position;
      this.regard = Math.atan2(butHabitant.x - p.x, butHabitant.z - p.z);
      this.joueur.play('saluer');
      this.salut = 1.7;
    }
    else if (butPnj) this.saluerPnj(butPnj);
    else if (butAction) this.ev.action(butAction);
  }

  private poussiere(dt: number, v: number): void {
    if (this.r.mouvementReduit || v < VITESSE * 0.6) return;
    this.tPoussiere -= dt;
    if (this.tPoussiere > 0) return;
    this.tPoussiere = 0.17;
    const l = this.poussieres.find((q) => q.vie <= 0);
    if (!l) return;
    const p = this.joueur.group.position;
    l.vie = 0.5;
    l.m.position.set(p.x - Math.sin(this.dir) * 0.2 + (Math.random() - 0.5) * 0.15, p.y + 0.06, p.z - Math.cos(this.dir) * 0.2);
    l.m.visible = true;
  }

  private majEffets(dt: number): void {
    for (const q of this.poussieres) {
      if (q.vie <= 0) continue;
      q.vie -= dt;
      const u = 1 - q.vie / 0.5;
      q.m.position.y += dt * 0.35;
      q.m.scale.setScalar(0.5 + u * 0.9);
      (q.m.material as THREE.MeshLambertMaterial).opacity = (1 - u) * 0.6;
      q.m.visible = q.vie > 0;
    }
    if (this.vieAnneau > 0) {
      this.vieAnneau -= dt;
      const u = 1 - this.vieAnneau / 0.6;
      this.anneau.scale.setScalar(1.5 - u * 0.7);
      this.anneau.material.opacity = 1 - u * u;
      this.anneau.visible = this.vieAnneau > 0;
    }
  }

  private majProche(): void {
    const p = this.joueur.group.position;
    let id: ActionId | null = null;
    let dMin = Infinity;
    const cache = this.occupe || this.prisParUnGeste;
    if (!cache)
      for (const q of this.lieu.points) {
        if (!this.actionActive(q.id)) continue;
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d < q.r && d < dMin) {
          dMin = d;
          id = q.id;
        }
      }
    // Au bord de l'eau, la canne à la main : le long du quai de Joseph
    const bord = !cache && !id && !this.assis && this.r.canne && this.lieu.id === 'village' && this.actionActive('peche') ? bordPeche(p.x, p.z) : null;
    if (bord) id = 'peche';
    // Un ami touché passe avant le lieu voisin ; un ami simplement proche passe après
    const ami = cache ? null : this.habitants.ami(p, this.amiVise, !id);
    if (ami) id = null;
    if (id !== this.proche) {
      this.proche = id;
      this.ev.proche(id);
    }
    if ((ami?.id ?? null) !== this.amiMontre) {
      this.amiMontre = ami?.id ?? null;
      this.ev.ami(ami && { id: ami.id, nom: ami.nom });
    }
    const pt = id ? this.lieu.points.find((q) => q.id === id) : null;
    if (this.parole) {
      const b = this.boby.group.position;
      const ancre: [number, number, number] | null = this.quiParle !== 'boby' ? this.habitants.tete(this.quiParle)
        : this.guide.actif ? this.guide.ancre : this.lieu.id === 'bureau' ? this.bobyBureau.ancre : this.vadrouille.actif ? this.vadrouille.ancre : [b.x, 1.12 * TAILLE, b.z];
      if (ancre) this.placerBulle(this.parole, ancre);
      // Celui qui parle est sorti de l'image : sa bulle, retenue au bord, désignerait quelqu'un d'autre
      const vu = ancre && Math.abs((this.quiParle === 'boby' ? b.x : ancre[0]) - this.vise.x) < this.demi;
      this.parole.style.visibility = vu ? '' : 'hidden';
      const e = this.ecoute;
      if (e && ancre && (!vu || Math.hypot(ancre[0] - p.x, ancre[2] - p.z) > 9 || (e.fin && Math.hypot(e.x - p.x, e.z - p.z) > 1.6))) {
        this.ecoute = null;
        this.ev.delaisse();
      }
    }
    if (this.bulle && ami) this.placerBulle(this.bulle, [ami.p.x, ami.p.y + 1.4 * TAILLE, ami.p.z]);
    else if (this.bulle && pt) this.placerBulle(this.bulle, pt.ancre);
    else if (this.bulle && bord) this.placerBulle(this.bulle, [p.x, p.y + 1.45 * TAILLE, p.z]);
  }

  /** La bulle suit la tête de celui qui parle. */
  faireParler(el: HTMLElement | null, qui: 'boby' | Pnj = 'boby', attend?: 'suite' | 'fin'): void {
    this.parole = el;
    this.quiParle = qui;
    const { x, z } = this.joueur.group.position;
    this.ecoute = attend ? { fin: attend === 'fin', x, z } : null;
  }

  /** Pose la vidéo (sous le canvas) et son bouton sur l'écran de la salle. */
  projeter(toile: HTMLElement | null, bouton: HTMLElement | null): void {
    this.toile = toile;
    this.boutonSon = bouton;
    this.seance = false;
    this.devoiler(false);
  }

  devoiler(visible: boolean): void {
    for (const l of this.lieux.values()) if (l.projection) l.projection.trou.visible = visible && l === this.lieu;
  }

  private majProjection(): void {
    const e = this.lieu.projection;
    if (!e || !this.toile) return;
    const L = this.canvas.clientWidth / 2;
    const H = this.canvas.clientHeight / 2;
    const l = this.toile.offsetWidth;
    const h = this.toile.offsetHeight;
    e.trou.updateWorldMatrix(true, false);
    // px de la toile -> écran de la salle -> image -> px du canvas
    const m = new THREE.Matrix4()
      .set(L, 0, 0, L, 0, -H, 0, H, 0, 0, 0, 0, 0, 0, 0, 1)
      .multiply(this.camera.projectionMatrix)
      .multiply(this.camera.matrixWorldInverse)
      .multiply(e.trou.matrixWorld)
      .multiply(new THREE.Matrix4().set(e.l / l, 0, 0, -e.l / 2, 0, -e.h / h, 0, e.h / 2, 0, 0, 1, 0, 0, 0, 0, 1));
    // Profondeur neutre : une transformation non inversible ne s'affiche pas
    [2, 6, 8, 9, 11, 14].forEach((i) => (m.elements[i] = 0));
    m.elements[10] = 1;
    this.toile.style.transform = `matrix3d(${m.elements.map((v) => v.toFixed(8)).join(',')})`;
    if (this.boutonSon) this.placerBulle(this.boutonSon, [2.1, 0.62, 1.2]);
  }

  private placerBulle(el: HTMLElement, [x, y, z]: readonly [number, number, number]): void {
    const dz = z - uniformsCourbure.uCentreZ.value;
    const v = new THREE.Vector3(x, y - this.lieu.courbure * dz * dz, z).project(this.camera);
    const L = this.canvas.clientWidth;
    const H = this.canvas.clientHeight;
    const demi = el.offsetWidth / 2 + 12;
    const vise = (v.x * 0.5 + 0.5) * L;
    const sx = Math.min(L - demi, Math.max(demi, vise));
    const sy = Math.max(130, (-v.y * 0.5 + 0.5) * H);
    el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) translate(-50%, -100%)`;
    // Bulle retenue au bord : sa pointe reste sur celui qui parle
    const pointe = el.querySelector<HTMLElement>('.ilec-dialogue__pointe');
    const max = Math.max(0, el.offsetWidth / 2 - 28);
    if (pointe) pointe.style.left = `calc(50% + ${Math.min(max, Math.max(-max, vise - sx)).toFixed(1)}px)`;
  }

  // ------------------------------------------------------------------ image
  private dimensionner(): void {
    const h = this.canvas.parentElement;
    if (!h) return;
    const l = Math.max(1, h.clientWidth);
    const H = Math.max(1, h.clientHeight);
    this.rendu.setPixelRatio(this.pix);
    this.rendu.setSize(l, H, false);
    this.camera.aspect = l / H;
    this.camera.updateProjectionMatrix();
    this.placerCamera(1);
    if (this.actif) this.rendre();
  }

  private placerCamera(u: number): void {
    const c = this.lieu.cadre;
    const p = this.joueur.group.position;
    const tan = Math.tan((this.camera.fov * Math.PI) / 360);
    // Recul pour garder la même largeur de monde, borné sur les écrans larges
    const recul = Math.min(24, Math.max(12.5, c.largeur / (2 * tan * this.camera.aspect)));
    const demi = tan * recul * this.camera.aspect;
    this.demi = demi;
    const xm = c.xMax !== undefined ? Math.max(0, c.xMax - Math.max(0, demi - 3.6)) : Infinity;
    const x = Math.min(xm, Math.max(-xm, p.x));
    const z = Math.min(c.zMax ?? Infinity, Math.max(c.zMin ?? -Infinity, p.z));
    const k = this.r.mouvementReduit ? 1 : u;
    this.vise.lerp(new THREE.Vector3(x, 0, z), k);
    this.distance += (recul - this.distance) * k;
    const posNorm = new THREE.Vector3(
      this.vise.x,
      c.dy + Math.sin(c.plongee) * this.distance,
      this.vise.z + c.dz + Math.cos(c.plongee) * this.distance,
    );
    const regNorm = new THREE.Vector3(this.vise.x, c.dy, this.vise.z + c.dz);
    let zoomTel = 0;
    if (this.telT > 0) {
      const t = Math.min(1, Math.max(0, (this.telT - 0.06) / 0.94));
      zoomTel = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      // Zoom en contre-plongée : caméra basse qui regarde vers le personnage et son téléphone
      const regTel = new THREE.Vector3(p.x - 0.04, p.y + 0.72 * TAILLE, p.z + 0.08);
      const posTel = new THREE.Vector3(p.x + 0.24, Math.max(p.y + 0.42, p.y + 0.36 * TAILLE), p.z + 2.68);
      posNorm.lerp(posTel, zoomTel);
      regNorm.lerp(regTel, zoomTel);
    }
    // S'il s'éloigne pendant la phrase, la vue revient sur lui
    const vu = this.plan.qui && this.habitants.tete(this.plan.qui);
    const tete = vu && Math.hypot(vu[0] - p.x, vu[2] - p.z) < 2.6 ? vu : null;
    if (tete) this.plan.tete.set(...tete);
    this.plan.u += ((tete ? 1 : 0) - this.plan.u) * u * 0.7;
    if (this.plan.u > 0.002) {
      const q = this.plan.tete;
      const l = Math.max(1, 0.62 / this.camera.aspect);
      const g = this.plan.cadre;
      posNorm.lerp(new THREE.Vector3(q.x + g.cote, q.y + g.monte, q.z + g.recul * l), this.plan.u);
      regNorm.lerp(new THREE.Vector3(q.x + g.cote, q.y + g.haut, q.z), this.plan.u);
    }
    if (this.mise.zoom > 0) {
      // Gros plan sur la prise, tenue face à nous
      const z = this.mise.zoom;
      zoomTel = Math.max(zoomTel, z);
      const l = Math.max(1, (0.62 / this.camera.aspect) * this.mise.recul);
      posNorm.lerp(new THREE.Vector3(p.x, p.y + 1.25 * TAILLE, p.z + 3.9 * l), z);
      regNorm.lerp(new THREE.Vector3(p.x, p.y + 0.36 * TAILLE, p.z), z);
    }
    this.camera.position.copy(posNorm);
    this.camera.lookAt(regNorm);
    this.camera.updateMatrixWorld();
    uniformsCourbure.uCourbure.value = this.lieu.courbure;
    uniformsCourbure.uCentreZ.value = this.vise.z;

    const dz = p.z - this.vise.z;
    const e = new THREE.Vector3(p.x, p.y + 0.6 * TAILLE - this.lieu.courbure * dz * dz, p.z);
    const prof = -e.clone().applyMatrix4(this.camera.matrixWorldInverse).z;
    e.project(this.camera);
    const L = this.canvas.width;
    const H = this.canvas.height;
    uniformsCourbure.uJoueurEcran.value.set((e.x * 0.5 + 0.5) * L, (e.y * 0.5 + 0.5) * H, prof);
    uniformsCourbure.uRayonTrou.value = this.lieu.id === 'village' ? ((1.05 * TAILLE) / (2 * tan * prof)) * H * (1 - zoomTel) : 0;
  }

  /** Le téléphone a coupé la 3D : l'image est perdue, pas la partie. */
  perdu = false;
  private readonly surPerte = (e: Event) => {
    e.preventDefault();
    this.perdu = true;
    // Sans cela, le navigateur affiche son icône d'erreur sur fond blanc
    this.canvas.style.visibility = 'hidden';
    // Il la rend souvent de lui-même ; sinon, le monde est à reconstruire
    window.setTimeout(() => this.perdu && this.actif && this.ev.perdu?.(), 1200);
  };
  private readonly surRetour = () => {
    this.perdu = false;
    this.canvas.style.visibility = '';
  };

  private rendre(): void {
    if (this.perdu) return;
    const { champ } = this.lieu;
    if (champ) {
      champ.regler(this.camera);
      if (!this.estVisiteur()) {
        const b = this.boby.group.position;
        this.boby.group.visible = champ.voit(b.x, b.y + 0.7 * TAILLE, b.z, TAILLE);
      } else {
        this.boby.group.visible = false;
      }
    }
    this.rendu.render(this.lieu.scene, this.camera);
  }

  /** Mesures pour le labo. */
  mesures() {
    const i = this.rendu.info.render;
    return { appels: i.calls, triangles: i.triangles, definition: this.pix, lieu: this.lieu.id, x: this.joueur.group.position.x, z: this.joueur.group.position.z };
  }

  /** Labo : place le joueur sans marcher. */
  poser(x: number, z: number, dir = Math.PI): void {
    this.arreter();
    this.joueur.group.position.set(x, this.lieu.sol(x, z), z);
    this.dir = dir;
    this.placerCamera(1);
  }

  private asseoir(q: Siege): void {
    const p = this.joueur.group.position;
    this.assis = { x: p.x, z: p.z };
    this.vit = 0;
    this.sauter(q.x, this.lieu.sol(q.x, q.z) + hauteurAssise(q.y), q.z, q.dir);
    this.joueur.play('assis');
  }

  /** « Voilà, celui-là est très bien. » Il va s'asseoir là où Boby le lui montre. */
  private prendrePlace(): void {
    if (this.assis) return;
    const d = (q: Siege) => Math.hypot(q.x - BONNE_PLACE.x, q.z - BONNE_PLACE.z);
    const siege = this.lieu.sieges.reduce<Siege | null>((a, q) => (!a || d(q) < d(a) ? q : a), null);
    if (!siege) return;
    this.vers(this.lieu.nav.devant(siege));
    this.butSiege = siege;
    if (!this.etapes.length) this.arrive();
  }

  /** Se relève, à la demande de l'interface. */
  debout(): void {
    if (this.assis) this.lever();
  }

  /** Redescend devant le siège. */
  private lever(): void {
    const { x, z } = this.assis!;
    this.assis = null;
    this.ev.assis(false);
    this.sauter(x, this.lieu.sol(x, z), z, this.dir);
    this.joueur.play(this.joueur.repos);
  }

  /** Un geste scénarisé est en cours : le joueur ne se dirige plus. */
  private get prisParUnGeste(): boolean {
    return this.telEtat !== 'ferme' || this.mise.active || this.vadrouille.presse;
  }

  /** Lance la ligne, au bord de l'eau. Rend `false` si l'on ne peut pas pêcher ici. */
  async lancerLigne(): Promise<boolean> {
    const p = this.joueur.group.position;
    const bord = this.lieu.id === 'village' && !this.prisParUnGeste && !this.occupe && !this.assis ? bordPeche(p.x, p.z) : null;
    if (!bord) return false;
    this.immobiliser();
    this.lieu.degager?.();
    await this.peche.lancer(this.joueur, this.lieu.scene, bord);
    return this.peche.active;
  }

  /** Remonte la ligne, avec sa prise ou sans rien. */
  async remonterLigne(espece: Espece | null): Promise<void> {
    const remontee = this.peche.remonter(espece);
    const curieux = espece && this.peche.active ? this.habitants.acclamer(this.joueur.group.position, this.peche.recul, AVANT_PRISE) : 0;
    await remontee;
    if (curieux && this.peche.active && !this.r.mouvementReduit) sound.applaudir(curieux);
  }

  /** Il montre la canne que Joseph lui a donnée. */
  montrerCanne(): void {
    if (this.prisParUnGeste || this.occupe) return;
    this.immobiliser();
    this.peche.recevoir(this.joueur, this.lieu.scene);
  }

  /** Il montre le tampon que Floyd lui a donné. */
  montrerTampon(): void {
    if (this.prisParUnGeste || this.occupe) return;
    this.seRelever();
    this.tampon.recevoir(this.joueur, this.lieu.scene);
  }

  /** Il prend son tampon en main pour une tournée, et le garde jusqu'à `rangerTampon`. */
  async sortirTampon(): Promise<void> {
    if (this.prisParUnGeste || this.occupe) return;
    this.seRelever();
    await this.tampon.sortir(this.joueur);
  }

  rangerTampon(): Promise<void> {
    return this.tampon.ranger();
  }

  /** Il montre le casque qu'Émile lui a donné. */
  montrerCasque(): void {
    if (this.prisParUnGeste || this.occupe) return;
    this.seRelever();
    this.casque.recevoir(this.joueur, this.lieu.scene);
  }

  /** Il met son casque pour une séance, et le garde jusqu'à `rangerCasque`. */
  async mettreCasque(): Promise<void> {
    if (this.prisParUnGeste || this.occupe) return;
    this.seRelever();
    await this.casque.sortir(this.joueur);
  }

  rangerCasque(): Promise<void> {
    return this.casque.ranger();
  }

  /** Immobile et sur ses pattes, sans attendre la fin d'un saut. */
  private seRelever(): void {
    this.immobiliser();
    const p = this.assis ?? this.bond?.a;
    if (p) this.joueur.group.position.set(p.x, this.lieu.sol(p.x, p.z), p.z);
    this.bond = null;
    if (!this.assis) return;
    this.assis = null;
    this.ev.assis(false);
  }

  /** Remet le poisson à l'eau, ou range la canne. */
  rangerPeche(): Promise<void> {
    this.habitants.finAcclamation();
    return this.peche.ranger();
  }

  private immobiliser(): void {
    this.arreter();
    this.vit = 0;
    this.salut = 0;
    this.touches.clear();
    this.manche.set(0, 0);
    this.appui = null;
  }

  /** Sort le téléphone portable de la poche en se mettant de 3/4 + zoom caméra contre-plongée. */
  ouvrirTelephone(): Promise<void> {
    if (!this.actif || this.r.mouvementReduit || this.occupe || this.seance || this.couvert || this.mise.active) {
      return Promise.resolve();
    }
    this.arreter();
    this.vit = 0;
    this.salut = 0;
    this.touches.clear();
    this.manche.set(0, 0);
    this.appui = null;
    if (this.telResolve) {
      this.telResolve();
      this.telResolve = null;
    }
    // Monte le téléphone 3D dans la main droite en masquant temporairement un éventuel objet tenu
    const pivot = this.joueur.rig.objetPivot;
    if (pivot && !this.telProp) {
      this.telCaches = pivot.children.filter((c) => c.visible);
      for (const c of this.telCaches) c.visible = false;
      const tel = buildTelephone();
      courberObjet(tel);
      tel.visible = false;
      tel.scale.setScalar(0.001);
      pivot.add(tel);
      this.telProp = tel;
    }
    this.joueur.rig.telPose = { u: this.telT, assis: Boolean(this.assis) };
    this.joueur.play('telephone');
    this.telEtat = 'ouvre';
    return new Promise<void>((resolve) => {
      this.telResolve = resolve;
    });
  }

  /** Range le téléphone dans la poche et ramène la caméra en douceur. */
  fermerTelephone(): void {
    if (this.telEtat === 'ferme') return;
    this.telResolve = null;
    if (this.r.mouvementReduit || !this.actif) {
      this.reinitialiserTelephone();
      return;
    }
    this.telEtat = 'ferme_anim';
  }

  /** Remet immédiatement la pose et la caméra à l'état d'exploration. */
  reinitialiserTelephone(): void {
    this.telResolve = null;
    const etaitActif = this.telEtat !== 'ferme' || this.telT > 0 || Boolean(this.telProp);
    this.telEtat = 'ferme';
    this.telT = 0;
    if (this.telProp) {
      this.telProp.removeFromParent();
      this.telProp.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
        for (const mat of mats) mat.dispose();
      });
      this.telProp = null;
    }
    for (const c of this.telCaches) c.visible = true;
    this.telCaches = [];
    this.joueur.rig.telPose = null;
    if (etaitActif) {
      this.joueur.play(this.assis ? 'assis' : this.joueur.repos);
      this.placerCamera(1);
    }
  }

  private sauter(x: number, y: number, z: number, dir: number): void {
    const p = this.joueur.group.position;
    if (this.r.mouvementReduit) {
      p.set(x, y, z);
      this.dir = dir;
      if (this.assis) this.ev.assis(true);
    } else this.bond = { de: p.clone(), a: new THREE.Vector3(x, y, z), t: 0, dir };
  }
}
