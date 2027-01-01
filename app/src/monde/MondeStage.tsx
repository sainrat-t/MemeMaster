import type { Rencontres } from '../hooks/useRencontres';
import { repliquesRencontre } from '../i18n/repliquesRencontres';
import { FILM, RAPPELS_ACCUEIL, repliquesAccueil, type InfosAccueil } from '../i18n/repliquesAccueil';
import type { EtapeAccueil, SceneAccueil } from './accueil';
import type { RencontreId } from './rencontres';
import React, { useEffect, useRef, useState } from 'react';
import type { BobyReaction } from '../poc/scene/village/bobyReactions';
import { LogoFloydbook } from '../components/floydbook/Acces';
import { sound } from '../poc/sound.js';
import { BulleBoby } from '../ui/BulleBoby';
import { usePhoneNav } from '../ui/phoneNav';
import type { Peche } from '../hooks/usePeche';
import { AtelierEmile, type AtelierSource } from '../components/cabine/AtelierEmile';
import type { Machine } from '../components/cabine/machines';
import type { Cabine } from '../hooks/useCabine';
import type { Poste } from '../hooks/usePoste';
import { EMILE_DONNE_CASQUE, emerveille, FLOYD_DONNE_TAMPON, JOSEPH_DONNE_CANNE, NOM_PNJ, parleDuFaussaire, parleDuMegalodon, passeLeMegalodon, phrasePnj, phraseSommeil } from '../i18n/repliquesPnj';
import { Monde, type Reglages } from './moteur';
import { chargerPolice } from './panneaux';
import { BandeAnnonce } from './BandeAnnonce';
import { CabineStage, RemiseCasque } from './CabineStage';
import { RemiseTelephone } from './RemiseTelephone';
import { SeanceErickson } from './SeanceErickson';
import { PecheStage } from './PecheStage';
import { PosteStage, RemiseTampon } from './PosteStage';
import { aLaffiche, type ActionId, type LieuId } from './types';
import type { Pnj } from './villageois';
import s from './MondeStage.module.css';

/**
 * Le monde survit au passage par une appli : on le met en pause au lieu de le reconstruire,
 * puis on libère sa mémoire s'il reste caché longtemps.
 */
let monde: Monde | null = null;
let minuterie = 0;
const GARDE_MS = 90_000;
const PAROLE_MS = 5000;
/** Une longue phrase reste plus longtemps, à raison de tant par lettre. */
const LETTRE_MS = 58;
/** Avec un bouton dans la bulle : le temps de lire, puis de choisir. */
const PAROLE_BOUTON_MS = 9000;
/** Première rencontre : ce qu'il dit, où il est, et le message si le serveur ne répond pas. */
const PREMIERE_FOIS = {
  facteur: { lignes: FLOYD_DONNE_TAMPON, ou: 'poste', objet: 'Tampon indisponible' },
  projectionniste: { lignes: EMILE_DONNE_CASQUE, ou: 'projection', objet: 'Casque indisponible' },
  pecheur: { lignes: JOSEPH_DONNE_CANNE, ou: 'village', objet: 'Canne indisponible' },
} as const;
/** Coupures de la 3D tolérées en une minute ; au-delà, l'image de secours. */
const REPRISES_MAX = 3;

export function libererMonde(): void {
  window.clearTimeout(minuterie);
  monde?.detruire();
  monde = null;
}

/** Les bâtiments où l'on entre. Le guichet n'est qu'une fenêtre : il ouvre directement. */
const INTERIEUR: Partial<Record<ActionId, LieuId>> = {
  cinema: 'hall',
  maison: 'maison',
  videoclub: 'videoclub',
  cineclub: 'cineclub',
  poste: 'poste',
  cabane: 'cabane',
  phare: 'phare',
  bateau: 'bateau',
  bureaux: 'bureau',
  projection: 'projection',
};

/** La première visite du cinéma : où elle en est, ce que Boby a besoin de savoir, et la fin, téléphone en main. */
export interface Accueil extends InfosAccueil {
  etape: EtapeAccueil;
  fini: () => void;
}

export interface MondeStageProps extends Omit<Reglages, 'canne' | 'tampon' | 'casque' | 'rencontres' | 'accueil'> {
  /** Boby fait visiter le cinéma. Absent : la visite est finie. */
  accueil?: Accueil;
  /** Les rencontres avec Boby qui restent à faire. Absent : aucune (visite d'une île, hors ligne). */
  rencontres?: Rencontres;
  /** La canne et les vers du joueur. Absent : on ne pêche pas ici (visite d'une île, hors ligne). */
  peche?: Peche;
  /** Les tournées de tri chez Floyd. Absent : pas de tri ici (visite d'une île, hors ligne). */
  poste?: Poste;
  /** Les séances dans la cabine d'Émile. Absent : on n'y joue pas (visite d'une île, hors ligne). */
  cabine?: Cabine;
  /** L'atelier d'Émile dans sa cabine : seul endroit où fabriquer une cassette. Absent en visite. */
  atelier?: AtelierSource;
  /** Ouvre la fiche 3D d'une cassette qui vient d'être fabriquée à l'atelier. */
  onVoirCassette?: (cardId: string) => void;
  /** Libellé de la bulle d'action, avec sa donnée. `null` : pas de bulle. */
  libelle: (id: ActionId) => string | null;
  /** Renvoie un message éventuel (dit par Boby chez soi, ou remonté via `onMessage` en visite). */
  onAction: (id: ActionId) => string | void;
  /** En mode visite (sans Boby), reçoit les messages d'information/refus (ex. porte fermée). */
  onMessage?: (texte: string) => void;
  /** Portes dont l'entrée est verrouillée (ex. `'bureaux'` en visite) : délègue à `onAction` sans entrer. */
  portesBloquees?: ReadonlySet<ActionId>;
  /** Boby est touché : renvoie ce qu'il dit. */
  onBoby?: (r?: BobyReaction) => string | null;
  onAmi?: (id: string) => void;
  onLieu?: (id: LieuId) => void;
  /** Ouvre le carnet de pêche, que Joseph propose à qui a sa canne. */
  onCarnet?: () => void;
  /** Ouvre le registre / Hall of Fame de la Poste, que Floyd propose quand on lui parle. */
  onRegistrePoste?: () => void;
  /** Ouvre le carnet de cabine, qu'Émile propose à qui a son casque : ses séances et le classement du village. */
  onCarnetCabine?: () => void;
  /** Ce que Lazare propose quand on lui parle : embarquer, ou rentrer. Absent : il râle, c'est tout. */
  traversee?: { libelle: string; partir: () => void };
  /** Clé YouTube de la bande-annonce d'une cassette programmée. */
  bandeAnnonce?: (carte: string) => Promise<string | null>;
  /** Un écran opaque couvre le monde : inutile de le dessiner. */
  couvert?: boolean;
  /** Affiché si la 3D n'est pas disponible. */
  secours?: React.ReactNode;
}

export function MondeStage({ libelle, onAction, onMessage, portesBloquees, onBoby, onAmi, onLieu, bandeAnnonce, couvert = false, secours, accueil: visite, rencontres, peche, poste, cabine, atelier, onVoirCassette, onCarnet, onRegistrePoste, onCarnetCabine, traversee, ...reste }: MondeStageProps) {
  const canne = Boolean(peche?.canne);
  const tampon = poste?.tampon;
  const casque = cabine?.casque;
  const aRencontrer = rencontres?.reste;
  const accueil = visite?.etape;
  const reglages: Reglages = { ...reste, accueil, canne, tampon, casque, rencontres: aRencontrer };
  const hoteDiv = useRef<HTMLDivElement>(null);
  const bulle = useRef<HTMLButtonElement>(null);
  const [proche, setProche] = useState<ActionId | null>(null);
  const [ami, setAmi] = useState<{ id: string; nom: string } | null>(null);
  const [lieu, setLieu] = useState<LieuId | null>(null);
  const [assis, setAssis] = useState(false);
  const [film, setFilm] = useState<{ cle: string; salle: string } | null>(null);
  /** `suite` : ce qui arrive après ; `fin` : c'est sa dernière phrase, rien ne l'annonce. */
  const [parole, setParole] = useState<{ qui: 'boby' | Pnj; texte: string; suite?: () => void; fin?: boolean } | null>(null);
  const bobyDit = (texte?: string | null | void) => setParole(texte ? { qui: 'boby', texte } : null);
  const paroleRef = useRef<HTMLDivElement>(null);
  const [volet, setVolet] = useState(false);
  const [geste, setGeste] = useState<'lancer' | 'canne' | null>(null);
  const [enTri, setEnTri] = useState(false);
  /** La machine d'Émile devant laquelle il s'est installé. */
  const [machine, setMachine] = useState<Machine | null>(null);
  /** L'atelier d'Émile est ouvert (fabrication de cassette). */
  const [enAtelier, setEnAtelier] = useState(false);
  /** Il montre ce qu'on vient de lui donner : le tampon de Floyd, le casque d'Émile ou le téléphone de Boby. */
  const [remise, setRemise] = useState<'facteur' | 'projectionniste' | 'boby' | null>(null);
  const pecheRef = useRef(peche);
  pecheRef.current = peche;
  const posteRef = useRef(poste);
  posteRef.current = poste;
  const cabineRef = useRef(cabine);
  cabineRef.current = cabine;
  const paroleCourante = useRef(parole);
  const depuis = useRef(0);
  /** Une phrase qui a une suite attend toujours un toucher ; le début ne compte pas, c'est un toucher d'avant. */
  const passer = () => {
    if (performance.now() - depuis.current < 300) return;
    paroleCourante.current?.suite?.();
  };
  const rencontresRef = useRef(rencontres);
  rencontresRef.current = rencontres;
  /** Croisé quelque part, Boby raconte son histoire, phrase après phrase ; retenue une fois écoutée jusqu'au bout. */
  const raconter = (id: RencontreId, rappel: boolean, i = 0) => {
    const lignes = repliquesRencontre(id, { club: Boolean(rencontresRef.current?.club) });
    const n = rappel ? lignes.length - 1 + i : i;
    if (n < lignes.length) {
      monde?.vadrouille.jouer(n);
      return setParole({ qui: 'boby', texte: lignes[n], suite: () => raconter(id, rappel, i + 1), fin: n === lignes.length - 1 });
    }
    setParole(null);
    monde?.vadrouille.finir();
    if (!rappel) rencontresRef.current?.faire(id);
  };
  const visiteRef = useRef(visite);
  visiteRef.current = visite;
  /** Le film d'Erickson, avant le premier pack : à l'écran, puis vu. */
  const [maquettes, setMaquettes] = useState(false);
  const filmVu = useRef(false);
  /** Première visite : ce que Boby dit ici, phrase après phrase, puis il montre le chemin. */
  const guider = (scene: SceneAccueil, rappel: boolean, i = 0) => {
    const v = visiteRef.current;
    if (!v) return;
    const lignes = rappel ? [RAPPELS_ACCUEIL[scene]] : repliquesAccueil(scene, v);
    if (!rappel && scene === FILM.scene && i === FILM.rang && !filmVu.current) {
      monde?.guide.patienter(FILM.rang);
      setParole(null);
      return setMaquettes(true);
    }
    if (i < lignes.length) {
      monde?.guide.jouer(i, rappel);
      return setParole({ qui: 'boby', texte: lignes[i], suite: () => guider(scene, rappel, i + 1), fin: i === lignes.length - 1 });
    }
    setParole(null);
    monde?.guide.finir(Boolean(courant.current.mouvementReduit));
    if (scene === 'telephone') setRemise('boby');
  };
  const recoit = useRef(false);
  /** Première rencontre avec Floyd, à la Poste, Émile, en cabine, ou Joseph, au quai : son petit discours, puis il donne son objet. */
  const discours = (qui: 'facteur' | 'projectionniste' | 'pecheur', i = 0) => {
    const { lignes, ou, objet } = PREMIERE_FOIS[qui];
    if (i < lignes.length) {
      // Émile fait sa ronde : il la suspend le temps de parler
      if (qui === 'projectionniste' && i) monde?.faireAttendre(qui, 12);
      return setParole({ qui, texte: lignes[i], suite: () => discours(qui, i + 1) });
    }
    const p = { facteur: posteRef, projectionniste: cabineRef, pecheur: pecheRef }[qui].current;
    if (!p || recoit.current) return;
    recoit.current = true;
    p.recevoir()
      .then(
        () => {
          if (monde?.lieuActuel !== ou) return;
          setParole(null);
          if (qui === 'pecheur') setGeste('canne');
          else setRemise(qui);
        },
        // Sans serveur, il le redonnera la prochaine fois
        () => (rappels.current.onMessage ?? bobyDit)(`${objet}. Réessaie dans un instant.`),
      )
      .finally(() => (recoit.current = false));
  };
  const [pret, setPret] = useState(Boolean(monde));
  const [echec, setEchec] = useState(false);
  /** Change quand le téléphone a coupé la 3D pour de bon : le monde est refait, au même endroit. */
  const [reprise, setReprise] = useState(0);
  const [generation, setGeneration] = useState(0);
  const { registerPhoneTransition } = usePhoneNav();
  const coupures = useRef<number[]>([]);
  const rappels = useRef({ onAction, onMessage, portesBloquees, onBoby, onAmi, onLieu, bandeAnnonce });
  rappels.current = { onAction, onMessage, portesBloquees, onBoby, onAmi, onLieu, bandeAnnonce };
  const courant = useRef(reglages);
  const dernierTexte = useRef('');
  courant.current = reglages;

  const {
    moment, avatar, pseudo, enCours, prochaines, amis, offres, postIts, gagnant, mouvementReduit,
    mode, cleIle, hote, departInitial, actionsDesactivees, secret, decor, sieste, cinema,
  } = reglages;
  const estVisiteur = mode === 'visiteur';

  useEffect(() => {
    let annule = false;
    window.clearTimeout(minuterie);
    const reprendre = () => {
      document.removeEventListener('visibilitychange', reprendre);
      if (annule || !monde?.perdu) return;
      // En arrière-plan, la 3D serait recoupée aussitôt
      if (document.hidden) return document.addEventListener('visibilitychange', reprendre);
      const t = performance.now();
      coupures.current = [...coupures.current.filter((q) => t - q < 60_000), t];
      if (coupures.current.length > REPRISES_MAX) setEchec(true);
      else setReprise((n) => n + 1);
    };
    void chargerPolice().then(() => {
      if (annule || !hoteDiv.current) return;
      try {
        if (monde && monde.perdu) libererMonde();
        if (!monde) {
          monde = new Monde(courant.current);
          setGeneration((g) => g + 1);
        }
        monde.regler(courant.current);
        monde.attacher(hoteDiv.current, bulle.current, {
          proche: setProche,
          action: (id) => agir(id),
          boby: (r) => {
            if (courant.current.mode === 'visiteur') return;
            // Dans son bureau, il parle de ce qu'il fait
            if (r && monde?.lieuActuel === 'bureau') {
              sound.click(1.08);
              bobyDit(r.line);
            } else bobyDit(rappels.current.onBoby?.(r));
          },
          rencontre: (id, rappel, rang) => {
            sound.click(1.08);
            raconter(id, rappel, rang);
          },
          accueil: (scene, rappel, rang) => {
            sound.click(1.08);
            guider(scene, rappel, rang);
          },
          suite: () => passer(),
          delaisse: () => {
            const p = paroleCourante.current;
            if (p?.fin) p.suite?.();
            else setParole(null);
          },
          pnj: (qui) => {
            sound.click(1.08);
            if (qui === 'facteur' && monde?.lieuActuel === 'poste' && posteRef.current?.tampon === false) return discours(qui);
            if (qui === 'projectionniste' && monde?.lieuActuel === 'projection' && cabineRef.current?.casque === false) return discours(qui);
            if (monde?.endormi(qui)) return setParole({ qui, texte: phraseSommeil() });
            const p = pecheRef.current;
            if (qui !== 'pecheur' || !p || p.canne) return setParole({ qui, texte: phrasePnj(qui) });
            discours(qui);
          },
          ami: setAmi,
          lieu: (id) => {
            setLieu(id);
            rappels.current.onLieu?.(id);
          },
          assis: setAssis,
          volet: setVolet,
          perdu: reprendre,
        });
        if (import.meta.env.DEV) (window as unknown as { __monde: Monde }).__monde = monde;
        setPret(true);
      } catch (e) {
        console.error('[monde] 3D indisponible', e);
        setEchec(true);
      }
    });
    return () => {
      annule = true;
      document.removeEventListener('visibilitychange', reprendre);
      monde?.detacher();
      minuterie = window.setTimeout(libererMonde, GARDE_MS);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reprise]);

  useEffect(() => {
    monde?.regler({
      moment, avatar, pseudo, enCours, prochaines, amis, offres, postIts, gagnant, mouvementReduit,
      mode, cleIle, hote, departInitial, actionsDesactivees, secret, decor, canne, tampon, casque, sieste, cinema, accueil, rencontres: aRencontrer,
    });
  }, [moment, avatar, pseudo, enCours, prochaines, amis, offres, postIts, gagnant, mouvementReduit, mode, cleIle, hote, departInitial, actionsDesactivees, secret, decor, canne, tampon, casque, sieste, cinema, accueil, aRencontrer]);

  useEffect(() => {
    if (!monde || !pret) return;
    monde.couvert = couvert || enAtelier || maquettes;
    return () => {
      if (monde) monde.couvert = false;
    };
  }, [couvert, enAtelier, maquettes, pret, generation]);

  useEffect(() => {
    if (!monde || !pret) return;
    registerPhoneTransition({
      ouvrir: () => {
        setParole(null);
        return monde ? monde.ouvrirTelephone() : Promise.resolve();
      },
      fermer: () => monde?.fermerTelephone(),
      reinitialiser: () => monde?.reinitialiserTelephone(),
    });
    return () => {
      registerPhoneTransition(null);
      monde?.reinitialiserTelephone();
    };
  }, [pret, generation, registerPhoneTransition]);

  const bobyPresent = !estVisiteur && Boolean(monde?.bobyPresent);
  // La bulle suit celui qui parle, s'il est dans le lieu
  const suivi = parole !== null && (parole.qui !== 'boby' || bobyPresent);
  /** Le bouton que porte sa bulle, un seul par personnage. */
  const bouton: { libelle: string; agir: () => void } | null =
    parole?.qui === 'pecheur' && canne && onCarnet
      ? { libelle: 'Carnet de pêche', agir: onCarnet }
      : parole?.qui === 'facteur' && !parole.suite && tampon && onRegistrePoste
        ? { libelle: 'Registre de la Poste', agir: onRegistrePoste }
        : parole?.qui === 'projectionniste' && !parole.suite && casque && onCarnetCabine
          ? { libelle: 'Carnet de cabine', agir: onCarnetCabine }
          : parole?.qui === 'capitaine' && traversee
            ? { libelle: traversee.libelle, agir: traversee.partir }
            : null;
  const avecBouton = Boolean(bouton);
  // Il parle le temps d'être lu, puis la vue se dégage
  useEffect(() => {
    paroleCourante.current = parole;
    depuis.current = performance.now();
    if (!parole) {
      monde?.vadrouille.reprendre();
      return monde?.guide.reprendre();
    }
    if (suivi) monde?.faireParler(paroleRef.current, parole.qui, parole.suite && (parole.fin ? 'fin' : 'suite'));
    // Une phrase seule s'efface d'elle-même ; celle d'une histoire attend qu'on la touche
    const fin = parole.suite ? 0 : window.setTimeout(() => setParole(null), avecBouton ? PAROLE_BOUTON_MS : Math.max(PAROLE_MS, parole.texte.length * LETTRE_MS));
    // Émile reste là tant qu'on l'écoute
    const attente = parole.suite && parole.qui === 'projectionniste' ? window.setInterval(() => monde?.faireAttendre('projectionniste', 12), 8000) : 0;
    const { qui } = parole;
    if (qui !== 'boby' && emerveille(parole.texte)) monde?.visage(qui, 'emerveille');
    // Floyd fronce les sourcils, la vue se resserre, et l'ombre du canard monte derrière lui
    if (qui === 'facteur' && parleDuFaussaire(parole.texte)) monde?.visage(qui, 'concentre', 'canard');
    // Joseph scrute la mer, puis se tourne vers le joueur pour dire son rêve : l'ombre passe alors dans son dos
    if (qui === 'pecheur' && parleDuMegalodon(parole.texte)) monde?.visage(qui, passeLeMegalodon(parole.texte) ? 'joyeux' : undefined, 'quai');
    if (qui === 'pecheur' && passeLeMegalodon(parole.texte)) monde?.passerMegalodon();
    return () => {
      window.clearTimeout(fin);
      window.clearInterval(attente);
      monde?.faireParler(null);
      if (qui !== 'boby') monde?.visage(qui);
    };
  }, [parole, suivi, avecBouton]);
  useEffect(() => setParole(null), [lieu, cleIle, accueil]);

  const filmEnSalle = lieu?.startsWith('salle-') && !secret ? (aLaffiche(enCours, prochaines)[Number(lieu.slice(6)) - 1] ?? null) : null;
  const carte = filmEnSalle?.carte ?? null;
  const baDirecte = filmEnSalle?.bandeAnnonce ?? null;
  const cleSalle = lieu ?? '';
  useEffect(() => {
    if (!lieu?.startsWith('salle-') || secret) {
      setFilm(null);
      return;
    }
    if (baDirecte) {
      setFilm({ cle: baDirecte, salle: cleSalle });
      return () => setFilm(null);
    }
    if (!carte) {
      setFilm(null);
      return;
    }
    let actif = true;
    // Sans bande-annonce, l'affiche du film reste à l'écran
    rappels.current.bandeAnnonce?.(carte).then(
      (cle) => actif && cle && setFilm({ cle, salle: cleSalle }),
      () => undefined,
    );
    return () => {
      actif = false;
      setFilm(null);
    };
  }, [lieu, cleSalle, carte, baDirecte, secret]);

  /** Les portes changent de lieu ; le reste remonte à la page. */
  const agir = (id: ActionId) => {
    sound.click(1.06);
    const dire = (msg?: string | null | void) => {
      if (!msg) return;
      if (courant.current.mode === 'visiteur') rappels.current.onMessage?.(msg);
      else bobyDit(msg);
    };
    if (rappels.current.portesBloquees?.has(id)) {
      dire(rappels.current.onAction(id));
      return;
    }
    if (id === 'peche') {
      if (pecheRef.current?.vers) setGeste('lancer');
      return;
    }
    if (id === 'tri') {
      if (posteRef.current?.tampon === false) monde?.voirFloyd();
      else if (posteRef.current?.tournees) setEnTri(true);
      return;
    }
    if (id.startsWith('machine-')) {
      if (cabineRef.current?.casque === false) monde?.voirEmile();
      else if (cabineRef.current?.seances) setMachine(Number(id.slice(-1)) as Machine);
      return;
    }
    if (id === 'atelier') {
      if (cabineRef.current?.casque === false) monde?.voirEmile();
      else if (atelier) setEnAtelier(true);
      return;
    }
    // La première fois, Boby sort du Ciné-Club au moment où l'on y entre
    if (id === 'cineclub' && monde?.bousculer()) return;
    if (id === 'poste' && monde?.laisserSortir()) return;
    const interieur = INTERIEUR[id];
    if (interieur) void monde?.aller(interieur);
    else if (id === 'sortie') {
      const l = monde?.lieuActuel ?? 'hall';
      if (l.startsWith('salle-')) void monde?.aller('hall', monde.devantPorte(`porte-${l.slice(6)}` as ActionId));
      else if (l === 'bureau') void monde?.aller('hall', monde.devantPorte('bureaux'));
      else if (l === 'projection') void monde?.aller('bureau', monde.devantPorte('projection', 'bureau'));
      else void monde?.aller('village', monde.devant(l === 'hall' ? 'cinema' : (l as ActionId)));
    } else if (id.startsWith('porte-')) void monde?.aller(`salle-${id.slice(6)}` as LieuId);
    else dire(rappels.current.onAction(id));
  };

  if (echec) return <>{secours}</>;
  // Au-dessus d'un ami : son pseudo, qui ouvre son profil
  const texte = ami ? ami.nom : proche ? libelle(proche) : null;
  // La bulle garde son texte le temps de s'effacer
  if (texte) dernierTexte.current = texte;
  const afficherParole = parole !== null && !(estVisiteur && parole.qui === 'boby');

  return (
    <div className={s.monde} data-moment={moment}>
      <div ref={hoteDiv} className={s.hote} role="application" aria-label="Le village. Touche un endroit pour t'y rendre, ou passe par le téléphone." />
      {monde && film && film.salle === cleSalle && <BandeAnnonce key={`${film.cle}-${generation}`} monde={monde} cle={film.cle} assis={assis} />}
      {monde && peche && geste && (
        <PecheStage
          key={`${geste}-${generation}`}
          monde={monde}
          peche={peche}
          geste={geste}
          reduit={mouvementReduit}
          onFin={(message) => {
            setGeste(null);
            if (message) onMessage ? onMessage(message) : bobyDit(message);
          }}
        />
      )}
      {monde && poste && enTri && (
        <PosteStage
          key={`tri-${generation}`}
          monde={monde}
          poste={poste}
          avatar={avatar}
          reduit={mouvementReduit}
          onRegistre={onRegistrePoste}
          onFin={(message) => {
            setEnTri(false);
            if (message) onMessage ? onMessage(message) : bobyDit(message);
          }}
        />
      )}
      {monde && cabine && machine && (
        <CabineStage
          key={`cabine-${generation}`}
          monde={monde}
          cabine={cabine}
          machine={machine}
          avatar={avatar}
          reduit={mouvementReduit}
          onCarnet={onCarnetCabine}
          onFin={(message) => {
            setMachine(null);
            if (message) onMessage ? onMessage(message) : bobyDit(message);
          }}
        />
      )}
      {monde && atelier && enAtelier && (
        <AtelierEmile
          key={`atelier-${generation}`}
          source={atelier}
          reduit={mouvementReduit}
          onVoirCassette={
            onVoirCassette
              ? (cardId) => {
                  setEnAtelier(false);
                  onVoirCassette(cardId);
                }
              : undefined
          }
          onFermer={() => setEnAtelier(false)}
        />
      )}
      {monde && poste && remise === 'facteur' && <RemiseTampon key={`tampon-${generation}`} monde={monde} poste={poste} onFin={() => setRemise(null)} />}
      {monde && cabine && remise === 'projectionniste' && <RemiseCasque key={`casque-${generation}`} monde={monde} cabine={cabine} onFin={() => setRemise(null)} />}
      {visite && maquettes && (
        <SeanceErickson
          mouvementReduit={Boolean(mouvementReduit)}
          onFin={() => {
            filmVu.current = true;
            setMaquettes(false);
          }}
        />
      )}
      {monde && visite && remise === 'boby' && (
        <RemiseTelephone
          key={`telephone-${generation}`}
          monde={monde}
          packs={visite.packs}
          onFin={() => {
            setRemise(null);
            visiteRef.current?.fini();
          }}
        />
      )}
      <button
        ref={bulle}
        type="button"
        className={s.bulle}
        data-ami={Boolean(ami)}
        data-visible={Boolean(texte) && !volet && !afficherParole && !geste && !enTri && !machine && !enAtelier && !remise}
        tabIndex={texte ? 0 : -1}
        aria-hidden={!texte}
        onClick={() => {
          if (ami) {
            sound.click(1.06);
            rappels.current.onAmi?.(ami.id);
          } else if (proche) agir(proche);
        }}
      >
        {ami && <LogoFloydbook taille={30} />}
        {texte ?? dernierTexte.current}
      </button>
      {afficherParole && (
        // La bulle suit Boby là où il est. Ailleurs, la sienne se pose en haut, sans pointe
        <div ref={paroleRef} className={suivi ? s.parole : 'ilec-place-dialogue'} role="status">
          <BulleBoby texte={parole.texte} nom={parole.qui === 'boby' ? undefined : NOM_PNJ[parole.qui]} expression="fier" pointe={suivi ? { vers: 'bas' } : undefined} aUneSuite={Boolean(parole.suite) && !parole.fin} onClick={avecBouton ? undefined : parole.suite ? passer : () => setParole(null)}>
            {bouton && (
              <button
                type="button"
                className="ilec-btn ilec-btn--s ilec-btn--lagoon ilec-btn--block"
                onClick={() => {
                  sound.click(1.06);
                  setParole(null);
                  bouton.agir();
                }}
              >
                {bouton.libelle}
              </button>
            )}
          </BulleBoby>
        </div>
      )}
      <div className={s.volet} data-ferme={volet || !pret} aria-hidden="true" />
    </div>
  );
}
