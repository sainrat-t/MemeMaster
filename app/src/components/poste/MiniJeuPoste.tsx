/**
 * Le mini-jeu de tri au comptoir de Floyd (La Poste).
 * Un colis tombe : on le fait tourner au doigt pour lire toutes ses faces, puis on l'envoie à Boby, Erickson ou Lazare,
 * ou on le fait tamponner « RENVOYÉ » par Floyd. La 3D est dans `scenePoste.ts`, les règles dans `regles.ts`.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../../poc/sound.js';
import {
  DESTINATAIRES,
  NIVEAUX,
  PAIE_DEFAUT,
  PENALITE_ERREUR,
  SEUILS,
  TEMPS_DEPART,
  TEMPS_MAX,
  bobinesPour,
  bonusTemps,
  creerColis,
  expliquerErreur,
  niveauPour,
  tirage,
  type Destinataire,
  type Reponse,
  type SpecColis,
} from './regles';
import { creerScenePoste, type ScenePoste } from './scenePoste';
import type { Bras } from './tampon3d';
import s from './MiniJeuPoste.module.css';

export interface FinDeTri {
  sorted_count: number;
  errors_count: number;
  best_combo: number;
}

const CLE_REGLES = 'filmarena_poste_tri_v2';
const URGENCE = 8;
/** Le temps de lire « Terminé » et le dernier retour avant le bilan. */
const FIN_S = 1.5;
/** Le temps de lire la nouveauté d'un niveau. Un toucher la passe. */
const ANNONCE_S = 2.6;
const BACS: readonly Destinataire[] = ['boby', 'erickson', 'lazare'];
const TOUCHES: Record<string, Reponse> = {
  '1': 'boby', arrowleft: 'boby',
  '2': 'erickson', arrowup: 'erickson',
  '3': 'lazare', arrowright: 'lazare',
  ' ': 'renvoyer', arrowdown: 'renvoyer', r: 'renvoyer',
};

const secondes = (n: number) => n.toFixed(1).replace('.', ',');

/** Le bouton encaisse : il s'écrase puis revient en dépassant un peu. */
function encaisser(el: HTMLElement | null, ok: boolean) {
  el?.animate(
    ok
      ? [
          { transform: 'translateY(0) scale(1)' },
          { transform: 'translateY(7px) scale(1.05, .86)', offset: 0.22 },
          { transform: 'translateY(-5px) scale(.97, 1.07)', offset: 0.52 },
          { transform: 'translateY(1px) scale(1.01, .98)', offset: 0.78 },
          { transform: 'translateY(0) scale(1)' },
        ]
      : [0, -8, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    { duration: ok ? 340 : 300, easing: 'ease-out' },
  );
}

/** Petites icônes vectorielles sobres pour les 4 boutons (pas d'emoji dans l'UI). */
function IconeDest({ id }: { id: Destinataire | 'renvoyer' }) {
  if (id === 'boby') {
    return (
      <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true">
        <rect x="3" y="9" width="18" height="12" rx="2" fill="currentColor" />
        <path d="M3 8.5L20.5 4.2l.8 3.4L3.8 11.8z" fill="currentColor" opacity="0.72" />
      </svg>
    );
  }
  if (id === 'erickson') {
    return (
      <svg viewBox="0 0 24 24" width={24} height={24} aria-hidden="true">
        <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" fill="currentColor" />
        <rect x="5" y="8" width="14" height="3.2" rx="1" fill="#fffaf0" />
        <circle cx="8.5" cy="14.5" r="1.8" fill="#fffaf0" />
        <circle cx="15.5" cy="14.5" r="1.8" fill="#fffaf0" />
      </svg>
    );
  }
  if (id === 'lazare') {
    return (
      <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="5.5" r="2.2" />
        <path d="M12 7.8V19.5M8 11h8M5.5 14.5a6.5 6.5 0 0 0 13 0" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} fill="currentColor" aria-hidden="true">
      <path d="M9.5 6.5a2.5 2.5 0 1 1 5 0c0 1.4-.9 2.3-1.2 4.5h3.2a2.5 2.5 0 0 1 2.5 2.5v2H5v-2a2.5 2.5 0 0 1 2.5-2.5h3.2c-.3-2.2-1.2-3.1-1.2-4.5Z" />
      <rect x="4" y="17" width="16" height="3" rx="1.2" />
    </svg>
  );
}

export function MiniJeuPoste({ graine, bras, paie = PAIE_DEFAUT, depart = 0, reduit, onFin }: {
  graine: number;
  /** Le bras du joueur, qui tient le tampon. */
  bras: Bras;
  /** Bobines par colis à chaque niveau. */
  paie?: readonly number[];
  /** Colis déjà triés au départ : seulement pour essayer un niveau au labo. */
  depart?: number;
  reduit: boolean;
  onFin: (f: FinDeTri) => void;
}) {
  const toile = useRef<HTMLCanvasElement>(null);
  const chrono = useRef<HTMLElement>(null);
  const barre = useRef<HTMLSpanElement>(null);
  const bloc = useRef<HTMLDivElement>(null);
  const boutons = useRef<Partial<Record<Reponse, HTMLButtonElement | null>>>({});

  const [regles, setRegles] = useState(() => {
    try {
      return !localStorage.getItem(CLE_REGLES);
    } catch {
      return true;
    }
  });
  const [aTourne, setATourne] = useState(false);
  const [valides, setValides] = useState(depart);
  const [combo, setCombo] = useState(0);
  const [urgent, setUrgent] = useState(false);
  const [termine, setTermine] = useState(false);
  const [delta, setDelta] = useState<{ cle: number; texte: string; positif: boolean } | null>(null);
  const [retour, setRetour] = useState<{ cle: number; texte: string; } | null>(null);
  /** Niveau qui s'annonce, de 1 à 6. Le chrono attend. */
  const [annonce, setAnnonce] = useState<number | null>(null);
  /** Après une erreur, la bonne réponse s'éclaire. */
  const [bonne, setBonne] = useState<{ cle: number; id: Reponse } | null>(null);

  const etat = useRef({
    r: tirage(graine),
    index: 0,
    spec: null as SpecColis | null,
    suivant: null as SpecColis | null,
    temps: TEMPS_DEPART,
    valides: depart,
    erreurs: 0,
    combo: 0,
    meilleurCombo: 0,
    fini: false,
    /** Un niveau s'annonce : le colis suivant attend. */
    annonce: false,
    /** Pas de réponse possible, et le chrono attend : les animations ne coûtent pas de temps au joueur. */
    verrou: true,
  });
  const scene = useRef<ScenePoste | null>(null);
  const cle = useRef(0);

  const finCb = useRef(onFin);
  finCb.current = onFin;
  const reduitRef = useRef(reduit);
  reduitRef.current = reduit;

  const rendre = useCallback(() => {
    const e = etat.current;
    finCb.current({ sorted_count: e.valides, errors_count: e.erreurs, best_combo: e.meilleurCombo });
  }, []);

  const terminer = useCallback(() => {
    const e = etat.current;
    if (e.fini) return;
    e.fini = true;
    sound.posteFin();
    setTermine(true);
    scene.current?.humeur(e.valides ? 'palier' : 'ok');
    scene.current?.apres(FIN_S, rendre);
  }, [rendre]);

  const quitter = () => {
    if (etat.current.fini) return;
    etat.current.fini = true;
    sound.click(0.9);
    rendre();
  };

  /** Pose le colis suivant et fabrique celui d'après pendant que le joueur regarde. */
  const poserSuivant = useCallback(() => {
    const e = etat.current;
    const sc = scene.current;
    if (e.fini || e.annonce || !sc) return;
    const niveau = niveauPour(e.valides);
    e.spec = e.suivant ?? creerColis(e.index++, niveau, e.r);
    e.suivant = creerColis(e.index++, niveau, e.r, e.spec);
    sc.poser(e.spec);
    const { suivant } = e;
    sc.apres(0.13, () => sound.posteTombe());
    sc.apres(0.14, () => {
      e.verrou = false;
    });
    sc.apres(0.5, () => suivant === etat.current.suivant && sc.preparer(suivant));
  }, []);

  const leverAnnonce = useCallback(() => {
    if (!etat.current.annonce) return;
    etat.current.annonce = false;
    setAnnonce(null);
    poserSuivant();
  }, [poserSuivant]);

  /** Nouveau niveau : sa nouveauté s'affiche, et le colis déjà prêt laisse sa place à un colis de ce niveau. */
  const annoncer = useCallback(
    (niveau: number) => {
      const e = etat.current;
      const sc = scene.current;
      e.annonce = true;
      const colis = creerColis(e.index++, niveau, e.r, e.spec);
      e.suivant = colis;
      sound.postePalier(niveau);
      sc?.humeur('palier');
      sc?.ambiance(niveau);
      sc?.confettis();
      // Le coup de tampon ou le plongeon se termine d'abord
      sc?.apres(0.45, () => setAnnonce(niveau));
      sc?.apres(0.6, () => sc.preparer(colis));
      sc?.apres(0.45 + ANNONCE_S, () => e.suivant === colis && leverAnnonce());
    },
    [leverAnnonce],
  );

  /** Compte la réponse, à l'instant où le colis arrive ou est tamponné. */
  const compter = useCallback(
    (choix: Reponse, spec: SpecColis) => {
      const e = etat.current;
      const sc = scene.current;
      const ok = choix === spec.attendu;
      const ecart = ok ? bonusTemps(e.valides + 1) : -PENALITE_ERREUR;
      e.temps = Math.min(TEMPS_MAX, Math.max(0, e.temps + ecart));
      setDelta({ cle: ++cle.current, texte: `${ok ? '+' : '−'}${secondes(Math.abs(ecart))} s`, positif: ok });
      encaisser(boutons.current[choix] ?? null, ok);
      if (ok) {
        e.valides += 1;
        e.combo += 1;
        e.meilleurCombo = Math.max(e.meilleurCombo, e.combo);
        sound.posteOk(e.combo);
        const niveau = niveauPour(e.valides);
        if (niveau !== niveauPour(e.valides - 1)) annoncer(niveau);
        else sc?.humeur(choix === 'renvoyer' ? 'tampon' : 'ok');
      } else {
        e.erreurs += 1;
        e.combo = 0;
        sound.posteErreur();
        setRetour({ cle: ++cle.current, texte: expliquerErreur(spec, choix) });
        setBonne({ cle: ++cle.current, id: spec.attendu });
        encaisser(bloc.current, false);
        sc?.humeur('erreur');
      }
      setValides(e.valides);
      setCombo(e.combo);
      if (e.temps <= 0) terminer();
    },
    [annoncer, terminer],
  );

  const repondre = useCallback(
    (choix: Reponse) => {
      const e = etat.current;
      const sc = scene.current;
      const { spec } = e;
      if (e.fini || e.verrou || !spec || !sc) return;
      sound.eveiller();
      e.verrou = true;
      if (choix === 'renvoyer') {
        sound.posteArme();
        // Plus la série est longue, plus le tampon frappe fort
        sc.tamponner(
          1 + Math.min(8, e.combo) * 0.06,
          () => {
            sound.posteTampon();
            compter(choix, spec);
          },
          () => {
            sound.posteEnvol();
            sc.apres(0.1, poserSuivant);
          },
        );
        return;
      }
      sound.posteLance();
      const bac = boutons.current[choix]?.getBoundingClientRect();
      if (!bac) return;
      sc.deposer(bac, () => {
        compter(choix, spec);
        poserSuivant();
      });
    },
    [compter, poserSuivant],
  );

  // Raccourcis clavier, sur ordinateur
  useEffect(() => {
    const appui = (ev: KeyboardEvent) => {
      const choix = TOUCHES[ev.key.toLowerCase()];
      if (!choix || ev.repeat || etat.current.verrou) return;
      ev.preventDefault();
      repondre(choix);
    };
    window.addEventListener('keydown', appui);
    return () => window.removeEventListener('keydown', appui);
  }, [repondre]);

  // La scène vit le temps de la tournée ; elle donne la mesure au chrono, écrit sans repasser par React
  const reglesRef = useRef(regles);
  useEffect(() => {
    const canvas = toile.current;
    if (!canvas) return;
    const e = etat.current;
    Object.assign(e, { r: tirage(graine), index: 0, spec: null, suivant: null, verrou: true, annonce: false });
    let affiche = '';
    let presse = false;
    const tic = (dt: number) => {
      if (!e.verrou && !e.fini) {
        const avant = Math.ceil(e.temps);
        e.temps = Math.max(0, e.temps - dt);
        if (e.temps <= 5 && e.temps > 0 && Math.ceil(e.temps) !== avant) sound.posteTic();
      }
      const texte = `${secondes(e.temps)} s`;
      if (texte !== affiche && chrono.current && barre.current) {
        affiche = texte;
        chrono.current.textContent = texte;
        barre.current.style.transform = `scaleX(${Math.min(1, e.temps / TEMPS_MAX)})`;
      }
      if (presse !== (e.temps <= URGENCE && !e.fini)) {
        presse = !presse;
        setUrgent(presse);
      }
      if (e.temps <= 0 && !e.verrou) terminer();
    };
    try {
      scene.current = creerScenePoste(canvas, bras, niveauPour(depart), () => reduitRef.current, tic);
    } catch {
      return;
    }
    if (!reglesRef.current) scene.current.apres(0.45, poserSuivant);
    return () => {
      scene.current?.liberer();
      scene.current = null;
    };
  }, [graine, poserSuivant, terminer]);

  // Le colis suit le doigt
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const poserDoigt = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    sound.eveiller();
    drag.current = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    try {
      ev.currentTarget.setPointerCapture(ev.pointerId);
    } catch {
      /* déjà relâché */
    }
  };
  const bougerDoigt = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d || d.id !== ev.pointerId) return;
    const [dx, dy] = [ev.clientX - d.x, ev.clientY - d.y];
    d.x = ev.clientX;
    d.y = ev.clientY;
    if (scene.current?.tourner(dx, dy) && !aTourne) setATourne(true);
  };
  const leverDoigt = (ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (drag.current?.id !== ev.pointerId) return;
    drag.current = null;
    scene.current?.lacher();
  };

  const commencer = () => {
    sound.click(1.15);
    try {
      localStorage.setItem(CLE_REGLES, '1');
    } catch {
      /* navigation privée */
    }
    reglesRef.current = false;
    setRegles(false);
    scene.current?.apres(0.2, poserSuivant);
  };

  /** Dès l'appui, sans attendre que le doigt se lève. Le clic ne sert qu'au clavier et aux lecteurs d'écran. */
  const touche = (id: Reponse) => ({
    ref: (el: HTMLButtonElement | null) => {
      boutons.current[id] = el;
    },
    type: 'button' as const,
    disabled: regles || termine,
    'data-bonne': bonne?.id === id ? bonne.cle % 2 : undefined,
    onPointerDown: (ev: React.PointerEvent) => {
      if (ev.button === 0) repondre(id);
    },
    onClick: (ev: React.MouseEvent) => {
      if (ev.detail === 0) repondre(id);
    },
  });

  const niveau = niveauPour(valides);
  const cible = SEUILS[niveau + 1];
  const progres = cible ? (valides - SEUILS[niveau]) / (cible - SEUILS[niveau]) : 1;
  const gagnees = bobinesPour(valides, paie);

  return (
    <div className={s.ecran}>
      <canvas
        ref={toile}
        className={s.canvas}
        onPointerDown={poserDoigt}
        onPointerMove={bougerDoigt}
        onPointerUp={leverDoigt}
        onPointerCancel={leverDoigt}
        aria-label="Colis en 3D. Glisse pour le faire tourner."
      />

      <header className={s.haut}>
        <div className={s.ligneHaut}>
          <button type="button" className={`ilec-close ${s.fermer}`} onClick={quitter} aria-label="Terminer la tournée">
            ×
          </button>
          <div ref={bloc} className={s.chronoBloc} data-urgent={urgent}>
            <div className={s.chronoTete}>
              <strong ref={chrono} className={s.chronoVal}>{secondes(TEMPS_DEPART)} s</strong>
              {delta && (
                <span key={delta.cle} className={s.delta} data-positif={delta.positif}>
                  {delta.texte}
                </span>
              )}
            </div>
            <div className={s.barreTemps} aria-hidden="true">
              <span ref={barre} className={s.barreTempsRempli} style={{ transform: `scaleX(${TEMPS_DEPART / TEMPS_MAX})` }} />
            </div>
          </div>
          <div className={s.scoreBloc}>
            <strong key={valides} className={s.scoreVal}>{valides}</strong>
            <span className={s.scoreLib}>colis</span>
          </div>
          <div className={s.scoreBloc} aria-label={`${gagnees} Bobines gagnées`}>
            <strong key={gagnees} className={s.scoreVal}>{gagnees}</strong>
            <img src="/ile-c/bobine.svg" alt="" width={16} height={16} draggable={false} />
          </div>
        </div>

        <div className={s.palierBarre}>
          <strong className={s.niveauNom}>Niveau {niveau + 1}</strong>
          <div className={s.jaugePalier} aria-hidden="true">
            <span className={s.jaugePalierRempli} style={{ transform: `scaleX(${progres})` }} />
          </div>
          {cible && (
            <span className={s.palierCible}>
              encore {cible - valides} colis
            </span>
          )}
        </div>
        {combo >= 3 && (
          <span key={combo} className={s.combo}>
            Série ×{combo}
          </span>
        )}
      </header>

      {!regles && !aTourne && !termine && (
        <div className={s.astuce} aria-hidden="true">
          Glisse pour tourner le colis
        </div>
      )}

      {retour && (
        <div key={retour.cle} className={s.retour} role="status">
          {retour.texte}
        </div>
      )}
      {annonce !== null && !termine && (
        <button type="button" className={s.annonce} onClick={leverAnnonce} aria-live="polite">
          <span className={s.annonceCarte}>
            <span className={s.annonceNiveau}>Niveau {annonce + 1}</span>
            <strong>{NIVEAUX[annonce].titre}</strong>
            <span>{NIVEAUX[annonce].regle}</span>
            <span className={s.annoncePaie}>
              <img src="/ile-c/bobine.svg" alt="Bobines : " width={20} height={20} draggable={false} />+{paie[annonce]} par colis
            </span>
          </span>
        </button>
      )}
      {termine && <strong className={s.termine} role="status">Terminé !</strong>}

      <footer className={s.bas}>
        <div className={s.bacs}>
          {BACS.map((id) => {
            const d = DESTINATAIRES[id];
            return (
              <button key={id} {...touche(id)} className={s.bac} style={{ '--accent': d.accent, '--fond': d.fond } as React.CSSProperties}>
                <span className={s.bacIcone}><IconeDest id={id} /></span>
                <strong className={s.bacNom}>{d.nom}</strong>
                <span className={s.bacLieu}>{d.lieu}</span>
              </button>
            );
          })}
        </div>
        <button {...touche('renvoyer')} className={s.renvoyer}>
          <span className={s.renvoyerFace}>
            <IconeDest id="renvoyer" />
            <span className={s.renvoyerMot}>RENVOYER</span>
            <small>{niveau > 2 ? 'Timbre faux, absent ou colis abîmé' : 'Sans timbre ou abîmé'}</small>
          </span>
        </button>
      </footer>

      {regles && (
        <div className={s.reglesVoile} role="dialog" aria-label="Règles du tri">
          <div className={s.reglesCarte}>
            <h2>Tri express chez Floyd</h2>
            <p>
              <strong>Tourne chaque colis</strong> pour trouver son autocollant : cinéma pour Boby, vidéoclub pour Erickson, mer pour Lazare.
            </p>
            <p>
              <strong>Renvoie-le</strong> s’il n’a pas de timbre, ou s’il est troué, trempé, ouvert ou habité.
            </p>
            <p className={s.reglesNote}>Chaque colis bien trié rapporte des Bobines, et plus à chaque niveau. Une erreur coûte 5 secondes.</p>
            <button type="button" className="ilec-btn ilec-btn--gold ilec-btn--block" onClick={commencer}>
              Commencer la tournée
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
