import React, { useEffect, useRef, useState } from 'react';
import type { BobyReaction } from '../poc/scene/village/bobyReactions';
import { LogoFloydbook } from '../components/floydbook/Acces';
import { sound } from '../poc/sound.js';
import { BulleBoby } from '../ui/BulleBoby';
import { usePhoneNav } from '../ui/phoneNav';
import { NOM_PNJ, phrasePnj } from '../i18n/repliquesPnj';
import { Monde, type Reglages } from './moteur';
import { chargerPolice } from './panneaux';
import { BandeAnnonce } from './BandeAnnonce';
import { aLaffiche, type ActionId, type LieuId } from './types';
import type { Pnj } from './villageois';
import s from './MondeStage.module.css';

/**
 * Le monde survit au passage par une appli : on le met en pause au lieu de le reconstruire,
 * puis on libère sa mémoire s'il reste caché longtemps.
 */
let monde: Monde | null = null;
let clePseudo = '';
let minuterie = 0;
const GARDE_MS = 90_000;
const PAROLE_MS = 5000;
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
  bureaux: 'bureau',
};

export interface MondeStageProps extends Reglages {
  /** Libellé de la bulle d'action, avec sa donnée. `null` : pas de bulle. */
  libelle: (id: ActionId) => string | null;
  /** Renvoie ce que Boby en dit, s'il a quelque chose à dire. */
  onAction: (id: ActionId) => string | void;
  /** Boby est touché : renvoie ce qu'il dit. */
  onBoby?: (r?: BobyReaction) => string | null;
  onAmi?: (id: string) => void;
  onLieu?: (id: LieuId) => void;
  /** Clé YouTube de la bande-annonce d'une cassette programmée. */
  bandeAnnonce?: (carte: string) => Promise<string | null>;
  /** Un écran opaque couvre le monde : inutile de le dessiner. */
  couvert?: boolean;
  /** Affiché si la 3D n'est pas disponible. */
  secours?: React.ReactNode;
}

export function MondeStage({ libelle, onAction, onBoby, onAmi, onLieu, bandeAnnonce, couvert = false, secours, ...reglages }: MondeStageProps) {
  const hote = useRef<HTMLDivElement>(null);
  const bulle = useRef<HTMLButtonElement>(null);
  const [proche, setProche] = useState<ActionId | null>(null);
  const [ami, setAmi] = useState<{ id: string; nom: string } | null>(null);
  const [lieu, setLieu] = useState<LieuId | null>(null);
  const [assis, setAssis] = useState(false);
  const [film, setFilm] = useState<{ carte: string; cle: string } | null>(null);
  const [parole, setParole] = useState<{ qui: 'boby' | Pnj; texte: string } | null>(null);
  const bobyDit = (texte?: string | null | void) => setParole(texte ? { qui: 'boby', texte } : null);
  const paroleRef = useRef<HTMLDivElement>(null);
  const [volet, setVolet] = useState(false);
  const [pret, setPret] = useState(Boolean(monde));
  const [echec, setEchec] = useState(false);
  /** Change quand le téléphone a coupé la 3D pour de bon : le monde est refait, au même endroit. */
  const [reprise, setReprise] = useState(0);
  const [generation, setGeneration] = useState(0);
  const { registerPhoneTransition } = usePhoneNav();
  const coupures = useRef<number[]>([]);
  const rappels = useRef({ onAction, onBoby, onAmi, onLieu, bandeAnnonce });
  rappels.current = { onAction, onBoby, onAmi, onLieu, bandeAnnonce };
  const courant = useRef(reglages);
  const dernierTexte = useRef('');
  courant.current = reglages;

  const { moment, avatar, pseudo, enCours, prochaines, amis, offres, postIts, mouvementReduit } = reglages;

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
      if (annule || !hote.current) return;
      try {
        if (monde && (clePseudo !== pseudo || monde.perdu)) libererMonde();
        if (!monde) {
          monde = new Monde(courant.current);
          clePseudo = pseudo;
          setGeneration((g) => g + 1);
        }
        monde.regler(courant.current);
        monde.attacher(hote.current, bulle.current, {
          proche: setProche,
          action: (id) => agir(id),
          boby: (r) => {
            // Dans son bureau, il parle de ce qu'il fait
            if (r && monde?.lieuActuel === 'bureau') {
              sound.click(1.08);
              bobyDit(r.line);
            } else bobyDit(rappels.current.onBoby?.(r));
          },
          pnj: (qui) => {
            sound.click(1.08);
            setParole({ qui, texte: phrasePnj(qui) });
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
  }, [pseudo, reprise]);

  useEffect(() => {
    monde?.regler({ moment, avatar, pseudo, enCours, prochaines, amis, offres, postIts, mouvementReduit });
  }, [moment, avatar, pseudo, enCours, prochaines, amis, offres, postIts, mouvementReduit]);

  useEffect(() => {
    if (!monde || !pret) return;
    monde.couvert = couvert;
    return () => {
      if (monde) monde.couvert = false;
    };
  }, [couvert, pret, generation]);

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

  const bobyPresent = lieu === 'village' || lieu === 'bureau';
  // La bulle suit celui qui parle, s'il est dans le lieu
  const suivi = parole !== null && (parole.qui !== 'boby' || bobyPresent);
  // Il parle le temps d'être lu, puis la vue se dégage
  useEffect(() => {
    if (!parole) return;
    if (suivi) monde?.faireParler(paroleRef.current, parole.qui);
    const fin = window.setTimeout(() => setParole(null), PAROLE_MS);
    return () => {
      window.clearTimeout(fin);
      monde?.faireParler(null);
    };
  }, [parole, suivi]);
  useEffect(() => setParole(null), [lieu]);

  const carte = lieu?.startsWith('salle-') ? (aLaffiche(enCours, prochaines)[Number(lieu.slice(6)) - 1]?.carte ?? null) : null;
  useEffect(() => {
    if (!carte) return;
    let actif = true;
    // Sans bande-annonce, l'affiche du film reste à l'écran
    rappels.current.bandeAnnonce?.(carte).then(
      (cle) => actif && cle && setFilm({ carte, cle }),
      () => undefined,
    );
    return () => {
      actif = false;
      setFilm(null);
    };
  }, [carte]);

  /** Les portes changent de lieu ; le reste remonte à la page. */
  const agir = (id: ActionId) => {
    sound.click(1.06);
    const interieur = INTERIEUR[id];
    if (interieur) void monde?.aller(interieur);
    else if (id === 'sortie') {
      const l = monde?.lieuActuel ?? 'hall';
      if (l.startsWith('salle-')) void monde?.aller('hall', monde.devantPorte(`porte-${l.slice(6)}` as ActionId));
      else if (l === 'bureau') void monde?.aller('hall', monde.devantPorte('bureaux'));
      else void monde?.aller('village', monde.devant(l === 'hall' ? 'cinema' : (l as ActionId)));
    } else if (id.startsWith('porte-')) void monde?.aller(`salle-${id.slice(6)}` as LieuId);
    else bobyDit(rappels.current.onAction(id));
  };

  if (echec) return <>{secours}</>;
  // Au-dessus d'un ami : son pseudo, qui ouvre son profil
  const texte = ami ? ami.nom : proche ? libelle(proche) : null;
  // La bulle garde son texte le temps de s'effacer
  if (texte) dernierTexte.current = texte;

  return (
    <div className={s.monde} data-moment={moment}>
      <div ref={hote} className={s.hote} role="application" aria-label="Le village. Touche un endroit pour t'y rendre, ou passe par le téléphone." />
      {monde && film && film.carte === carte && <BandeAnnonce key={`${film.cle}-${generation}`} monde={monde} cle={film.cle} assis={assis} />}
      <button
        ref={bulle}
        type="button"
        className={s.bulle}
        data-ami={Boolean(ami)}
        data-visible={Boolean(texte) && !volet && !parole}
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
      {parole && (
        // Sur la Place et dans son bureau, la bulle suit Boby. Ailleurs il n'est pas là : la sienne se pose en haut, sans pointe
        <div ref={paroleRef} className={suivi ? s.parole : 'ilec-place-dialogue'} role="status">
          <BulleBoby texte={parole.texte} nom={parole.qui === 'boby' ? undefined : NOM_PNJ[parole.qui]} expression="fier" pointe={suivi ? { vers: 'bas' } : undefined} onClick={() => setParole(null)} />
        </div>
      )}
      <div className={s.volet} data-ferme={volet || !pret} aria-hidden="true" />
    </div>
  );
}
