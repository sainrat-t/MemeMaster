/**
 * « En cabine ! » : Émile joue un rythme, le joueur le refait à la mesure suivante. Une seule touche, tout l'écran.
 * L'heure est celle du contexte audio : la musique se programme d'avance, l'image et le jugement se calent sur ce que le joueur entend.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { sound } from '../../poc/sound.js';
import { LogoSubBadger } from './LogoSubBadger';
import type { Machine } from './machines';
import {
  ERREURS_MAX,
  NIVEAUX,
  PAIE_DEFAUT,
  PAS_PAR_MESURE,
  Partie,
  bobinesPour,
  type Attendu,
  type Jugement,
  type Mesure,
  type Notes,
} from './regles';
import { creerSceneCabine, type SceneCabine } from './sceneCabine';
import s from './MiniJeuCabine.module.css';

export interface FinDeSeance {
  /** Échanges réussis à chaque niveau. */
  reussis: number[];
  notes: Notes;
  serie: number;
  /** Il a tenu jusqu'au générique. */
  finie: boolean;
}

const CLE_REGLES = 'cabine-regles-vues';
/** Retard propre à l'appareil (écran tactile, casque sans fil), appris au fil des coups. */
const CLE_DECALAGE = 'cabine-decalage';
const DECALAGE: [number, number] = [-0.06, 0.14];
/** Avance avec laquelle les sons sont programmés, en secondes. */
const AVANCE = 0.2;
const FIN_S = { gagnee: 3.4, perdue: 2.3 };
const MOTS: Record<Jugement, string> = { perfect: 'Perfect', excellent: 'Excellent', good: 'Good', miss: 'Raté' };
const FAUX_CONTACT = 5;

const lire = (cle: string): string | null => {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
};
const ecrire = (cle: string, v: string) => {
  try {
    localStorage.setItem(cle, v);
  } catch {
    /* navigation privée */
  }
};

/** Place d'une croche sur la bande : chaque temps est au premier quart de sa case. */
const place = (pas: number) => ((pas + 0.5) / PAS_PAR_MESURE) * 100;

/** Une petite cassette ; froissée quand elle compte un raté. */
const Cassette = ({ ratee }: { ratee: boolean }) => (
  <svg viewBox="0 0 26 18" width={24} height={17} data-ratee={ratee} aria-hidden="true">
    <rect x="1.2" y="1.2" width="23.6" height="15.6" rx="3" />
    <circle cx="8.4" cy="9" r="2.9" />
    <circle cx="17.6" cy="9" r="2.9" />
    {ratee && <path d="M4 15.2 22 2.8" />}
  </svg>
);

export function MiniJeuCabine({ graine, machine, avatar, paie = PAIE_DEFAUT, depart = 0, auto, reduit, onFin }: {
  graine: number;
  /** Ne change que le décor. */
  machine: Machine;
  avatar: Record<string, unknown> | null;
  /** Bobines par échange réussi, à chaque niveau. */
  paie?: readonly number[];
  /** Niveau de départ (0 à 6) : seulement pour les essais au labo. */
  depart?: number;
  /** Séance jouée toute seule, avec cet écart en secondes : seulement pour les essais au labo. */
  auto?: number;
  reduit: boolean;
  onFin: (f: FinDeSeance) => void;
}) {
  const toile = useRef<HTMLCanvasElement>(null);
  const curseur = useRef<HTMLSpanElement>(null);
  const [regles, setRegles] = useState(() => !lire(CLE_REGLES));
  const [pause, setPause] = useState(false);
  const [mesure, setMesure] = useState<Mesure | null>(null);
  /** Coups d'Émile déjà joués dans la mesure : ils s'allument un à un. */
  const [joues, setJoues] = useState(0);
  const [traces, setTraces] = useState<{ cle: number; x: number; j: Jugement }[]>([]);
  const [mot, setMot] = useState<{ cle: number; j: Jugement } | null>(null);
  const [compte, setCompte] = useState({ erreurs: 0, bobines: 0, serie: 0, echange: 0 });
  const [fin, setFin] = useState<'gagnee' | 'perdue' | null>(null);
  const [appuye, setAppuye] = useState(false);

  const props = useRef({ onFin, reduit, paie });
  props.current = { onFin, reduit, paie };
  const jeu = useRef<{ appuyer: (doigt: number, quand: number) => void; relacher: (doigt: number, quand: number) => void; partir: () => void; reprendre: () => void; quitter: () => void } | null>(null);
  const reglesVues = useRef(!regles);

  useEffect(() => {
    const canvas = toile.current;
    if (!canvas) return;
    const son = sound.cabine();
    let scene: SceneCabine | null = null;
    let cle = 0;
    let decalage = Math.min(DECALAGE[1], Math.max(DECALAGE[0], Number(lire(CLE_DECALAGE)) || 0));
    /** Instant zéro de la partition, à l'horloge du jeu. `null` : pas encore parti, ou en pause. */
    let zero: number | null = null;
    /** Le son bat la mesure ; sinon l'écran, si le son est coupé. */
    let audio = false;
    let ecart: number | null = null;
    let prochaine = { m: 0, pas: 0 };
    let arretee = false;
    let rendue = false;
    let minuterie = 0;

    /** L'heure du jeu à un instant de l'écran (`performance.now()`), en secondes. */
    const heure = (ms = performance.now()): number => {
      const ctx = audio ? son.heure() : null;
      if (ctx === null) return ms / 1000 + (ecart ?? 0);
      // L'horloge audio avance par petits blocs : on la lisse sur celle de l'écran
      const mesureEcart = ctx - performance.now() / 1000;
      if (ecart === null || Math.abs(mesureEcart - ecart) > 0.06) ecart = mesureEcart;
      else ecart += (mesureEcart - ecart) * 0.04;
      return ms / 1000 + ecart;
    };
    /** L'instant de la partition que le joueur entend. */
    const entendu = (ms?: number) => heure(ms) - zero! - (audio ? son.latence() : 0);

    const rendre = () => {
      if (rendue) return;
      rendue = true;
      ecrire(CLE_DECALAGE, decalage.toFixed(4));
      son.arreter(0.5);
      props.current.onFin({ reussis: partie.reussis, notes: partie.notes, serie: partie.meilleureSerie, finie: partie.terminee === 'gagnee' });
    };

    const tracer = (j: Jugement, a: Attendu | null, t: number) => {
      const m = a?.mesure ?? partie.mesureA(t);
      if (!m) return;
      const x = Math.min(99, Math.max(1, place(a && j === 'miss' ? (a.genre === 'appui' ? a.coup.pas : a.coup.fin!) : (t - m.debut) / m.croche)));
      setTraces((l) => [...l.slice(-11), { cle: ++cle, x, j }]);
    };

    const partie = new Partie(graine, depart, {
      juge: (j, a, e) => {
        const t = zero === null ? 0 : entendu() - decalage;
        tracer(j, a, t);
        setMot({ cle: ++cle, j });
        setCompte((c) => ({ ...c, erreurs: partie.erreurs, serie: partie.serie }));
        scene?.noter(j);
        if (j === 'miss') {
          son.rate();
          sound.cabineVibre(true);
        } else sound.cabineVibre();
        // Toujours en retard du même peu ? C'est l'appareil, pas le joueur
        if (e !== null && a?.genre === 'appui' && Math.abs(e) < 0.26) decalage = Math.min(DECALAGE[1], Math.max(DECALAGE[0], decalage + e * 0.1));
      },
      echange: (reussi, m) => {
        setCompte((c) => ({ ...c, echange: m.echange + 1, bobines: bobinesPour(partie.reussis, partie.notes, false, props.current.paie) }));
        if (!reussi) return;
        son.gagne();
        scene?.gagner();
      },
      fin: (gagnee) => {
        const f = gagnee ? 'gagnee' : 'perdue';
        setFin(f);
        scene?.finir(gagnee);
        if (gagnee) window.setTimeout(() => !arretee && sound.applaudir(5), 500);
        else {
          arretee = true;
          son.bourrage();
        }
        minuterie = window.setTimeout(rendre, FIN_S[f] * 1000);
      },
    });

    /** Programme les sons à venir. Appelé souvent, il ne dépend pas de l'image. */
    const programmer = () => {
      if (zero === null || arretee) return;
      const horizon = heure() - zero + AVANCE;
      for (;;) {
        const m = partie.mesures[prochaine.m];
        if (!m) return;
        const t = m.debut + prochaine.pas * m.croche;
        if (t > horizon) return;
        // Après un à-coup, on ne rattrape pas ce qui est passé
        if (audio && t > horizon - AVANCE - 0.08) son.croche(m, prochaine.pas, zero + t);
        if (++prochaine.pas === PAS_PAR_MESURE) prochaine = { m: prochaine.m + 1, pas: 0 };
      }
    };
    const horloge = window.setInterval(programmer, 25);

    let vue: Mesure | null = null;
    let vus = 0;
    const tic = () => {
      if (zero === null) return scene?.jouer(null, 0);
      // Le téléphone a pris le son (appel, réveil) : on attend
      if (audio && son.heure() === null && !partie.terminee) return suspendre();
      const t = entendu();
      if (auto !== undefined && !partie.terminee) {
        const a = partie.attendus.find((q) => !q.jugement);
        if (a && t - decalage >= a.t + auto) {
          if (a.genre === 'appui') jeu.current?.appuyer(-9, performance.now());
          else jeu.current?.relacher(-9, performance.now());
        }
      }
      if (!partie.terminee) partie.avancer(t - decalage);
      const m = arretee ? vue : partie.mesureA(Math.max(0, t));
      scene?.jouer(arretee ? null : m, t);
      if (m !== vue) {
        vue = m;
        vus = 0;
        setMesure(m);
        setJoues(0);
        // Les traces du joueur restent le temps de se relire, jusqu'au prochain appel
        if (m?.genre !== 'reponse') setTraces([]);
      }
      if (!m) return;
      const pas = (t - m.debut) / m.croche;
      if (curseur.current) curseur.current.style.transform = `translateX(${place(Math.min(PAS_PAR_MESURE - 0.5, Math.max(-0.5, pas)))}cqw)`;
      if (m.genre === 'appel') {
        const n = m.coups.filter((c) => c.pas <= pas).length;
        if (n !== vus) setJoues((vus = n));
      }
    };

    try {
      scene = creerSceneCabine(canvas, { machine, avatar, reduit: () => props.current.reduit, tic });
    } catch (e) {
      console.error('[cabine] 3D indisponible', e);
    }

    /** Démarre la partition à l'instant `t`, dans `delai` secondes. */
    const lancer = (t: number, delai: number) => {
      audio = son.heure() !== null;
      ecart = null;
      zero = heure() + delai - t;
      const m = partie.mesures.findIndex((q) => q.debut >= t - 1e-6);
      prochaine = { m: Math.max(0, m), pas: 0 };
      programmer();
    };
    const partir = () => {
      sound.eveiller();
      // Le son met parfois un instant à se réveiller ; sans lui, l'écran bat la mesure
      const debut = performance.now();
      const essayer = () => {
        if (zero !== null || rendue) return;
        if (son.heure() === null && performance.now() - debut < 600) return void (minuterie = window.setTimeout(essayer, 40));
        lancer(partie.mesures[0].debut, 0.7);
      };
      essayer();
    };
    const suspendre = () => {
      if (zero === null || partie.terminee || rendue) return;
      zero = null;
      son.arreter(0.1);
      setAppuye(false);
      setPause(true);
    };
    const reprendre = () => {
      sound.eveiller();
      setPause(false);
      setTraces([]);
      vue = null;
      const debut = performance.now();
      const t = partie.revenir(reprise);
      const essayer = () => {
        if (zero !== null || rendue) return;
        if (son.heure() === null && performance.now() - debut < 600) return void (minuterie = window.setTimeout(essayer, 40));
        const noire = partie.mesureA(t)!.croche * 2;
        lancer(t, noire * 4 + 0.15);
        if (audio) for (let i = 0; i < 4; i++) son.compte(zero! + t - noire * (4 - i));
      };
      essayer();
    };
    /** Où en était la partition au moment de la pause. */
    let reprise = 0;
    const suivre = window.setInterval(() => {
      if (zero !== null) reprise = Math.max(0, entendu());
    }, 100);
    const surVisible = () => {
      if (document.hidden) suspendre();
    };
    document.addEventListener('visibilitychange', surVisible);

    jeu.current = {
      partir,
      reprendre,
      quitter: rendre,
      appuyer: (doigt, quand) => {
        if (zero === null || partie.terminee) return;
        const t = entendu(quand) - decalage;
        const avant = partie.erreurs;
        const m = partie.mesureA(t);
        if (!partie.appuyer(t, doigt)) {
          // Pendant l'appel, il peut battre la mesure pour rien
          scene?.appuyer(false);
          return;
        }
        const rate = partie.erreurs > avant;
        if (partie.terminee) return;
        scene?.appuyer(partie.tient);
        if (rate) return;
        const a = partie.attendus.filter((q) => q.genre === 'appui' && q.jugement && q.jugement !== 'miss').at(-1);
        if (a) son.coup(a.jugement, a.mesure, a.rang, partie.tient);
        else if (m) son.coup('good', m, 0, false);
      },
      relacher: (doigt, quand) => {
        if (zero === null || partie.terminee || !partie.tient) return;
        partie.relacher(entendu(quand) - decalage, doigt);
        if (partie.tient) return;
        scene?.relacher();
        const a = partie.attendus.filter((q) => q.genre === 'relache' && q.jugement).at(-1);
        if (a && !partie.terminee) son.lacher(a.jugement, a.mesure, a.rang);
      },
    };
    if (reglesVues.current) partir();

    return () => {
      rendue = true;
      window.clearInterval(horloge);
      window.clearInterval(suivre);
      window.clearTimeout(minuterie);
      document.removeEventListener('visibilitychange', surVisible);
      son.arreter(0.2);
      scene?.liberer();
      jeu.current = null;
    };
    // La séance se joue d'un trait : rien d'autre ne la relance
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graine, depart, machine, auto]);

  /** Date du geste : celle de l'écran tactile, pas celle où le code le reçoit. */
  const date = (ev: { timeStamp: number }) => {
    const maintenant = performance.now();
    return ev.timeStamp > 0 && ev.timeStamp <= maintenant + 1 && maintenant - ev.timeStamp < 200 ? ev.timeStamp : maintenant;
  };
  const bloque = regles || pause || fin !== null;
  const appuyer = useCallback((doigt: number, quand: number) => {
    setAppuye(true);
    jeu.current?.appuyer(doigt, quand);
  }, []);
  const relacher = useCallback((doigt: number, quand: number) => {
    setAppuye(false);
    jeu.current?.relacher(doigt, quand);
  }, []);

  useEffect(() => {
    if (bloque) return;
    const bas = (ev: KeyboardEvent) => {
      if (ev.key !== ' ' && ev.key !== 'Enter') return;
      ev.preventDefault();
      if (!ev.repeat) appuyer(-1, date(ev));
    };
    const haut = (ev: KeyboardEvent) => {
      if (ev.key === ' ' || ev.key === 'Enter') relacher(-1, date(ev));
    };
    window.addEventListener('keydown', bas);
    window.addEventListener('keyup', haut);
    return () => {
      window.removeEventListener('keydown', bas);
      window.removeEventListener('keyup', haut);
    };
  }, [bloque, appuyer, relacher]);

  const commencer = () => {
    sound.click(1.15);
    ecrire(CLE_REGLES, '1');
    reglesVues.current = true;
    setRegles(false);
    jeu.current?.partir();
  };

  const niveau = mesure?.niveau ?? depart;
  const appel = mesure?.genre === 'appel';
  const tour = appel ? 'emile' : mesure?.genre === 'reponse' ? 'joueur' : 'aucun';
  // Au faux contact, la bande ne montre un coup qu'une fois joué
  const cache = niveau === FAUX_CONTACT;

  return (
    <div
      className={s.ecran}
      onPointerDown={(ev) => {
        if (bloque || (ev.target as HTMLElement).closest('[data-hors-jeu]')) return;
        ev.preventDefault();
        appuyer(ev.pointerId, date(ev));
      }}
      onPointerUp={(ev) => relacher(ev.pointerId, date(ev))}
      onPointerCancel={(ev) => relacher(ev.pointerId, date(ev))}
      onContextMenu={(ev) => ev.preventDefault()}
    >
      <canvas ref={toile} className={s.canvas} aria-hidden="true" />

      <header className={s.haut}>
        <div className={s.ligneHaut}>
          <button type="button" data-hors-jeu className={`ilec-close ${s.fermer}`} onClick={() => { sound.click(0.9); jeu.current?.quitter(); }} aria-label="Quitter la séance">
            ×
          </button>
          <div className={s.niveau}>
            <strong>
              Niveau {niveau + 1}
              <span>{NIVEAUX[niveau].titre}</span>
            </strong>
            <span className={s.progres} aria-hidden="true">
              {NIVEAUX.map((_, i) => (
                <i key={i}><b style={{ transform: `scaleX(${Math.min(1, Math.max(0, compte.echange / 3 - i))})` }} /></i>
              ))}
            </span>
          </div>
          <div className={s.gains} aria-label={`${compte.bobines} Bobines gagnées`}>
            <strong key={compte.bobines}>{compte.bobines}</strong>
            <img src="/ile-c/bobine.svg" alt="" width={16} height={16} draggable={false} />
          </div>
        </div>
        <div key={compte.erreurs} className={s.vies} data-touche={compte.erreurs > 0} role="img" aria-label={`${compte.erreurs} raté${compte.erreurs > 1 ? 's' : ''} sur ${ERREURS_MAX}`}>
          {Array.from({ length: ERREURS_MAX }, (_, i) => <Cassette key={i} ratee={i >= ERREURS_MAX - compte.erreurs} />)}
        </div>
      </header>

      {mesure?.genre === 'annonce' && !fin && (
        <div key={niveau} className={s.annonce} role="status">
          <strong>{NIVEAUX[niveau].titre}</strong>
          <span>{NIVEAUX[niveau].regle}</span>
        </div>
      )}
      {fin && (
        <strong className={s.termine} data-fin={fin} role="status">
          {fin === 'gagnee' ? 'Séance réussie !' : 'La cassette a bourré !'}
        </strong>
      )}

      <footer className={s.bas}>
        <div className={s.ligneTour}>
          <span className={s.tour} data-tour={tour} hidden={fin !== null}>{tour === 'emile' ? 'Écoute' : tour === 'joueur' ? 'À toi' : 'En place'}</span>
          {mot && !fin && <strong key={mot.cle} className={s.mot} data-j={mot.j}>{MOTS[mot.j]}</strong>}
          {compte.serie >= 5 && <span key={compte.serie} className={s.serie}>×{compte.serie}</span>}
        </div>
        <div className={s.bande} data-tour={tour} aria-hidden="true">
          {[1, 2, 3, 4].map((n) => <span key={n} className={s.case}>{n}</span>)}
          <span className={s.piste}>
            {appel && mesure.coups.map((c, i) =>
              cache && i >= joues ? null : c.fin === undefined ? (
                <i key={i} className={s.point} data-joue={i < joues} style={{ left: `${place(c.pas)}%` }} />
              ) : (
                <i key={i} className={s.barre} data-joue={i < joues} style={{ left: `${place(c.pas)}%`, width: `${place(c.fin) - place(c.pas)}%` }} />
              ))}
            {traces.map((q) => <i key={q.cle} className={s.trace} data-j={q.j} style={{ left: `${q.x}%` }} />)}
            {mesure && !fin && <span ref={curseur} className={s.curseur} />}
          </span>
        </div>
        <div className={s.touche} data-tour={tour} data-bas={appuye} aria-hidden="true">
          <span><i /></span>
        </div>
      </footer>

      {regles && (
        <div className={s.voile} role="dialog" aria-label="Règles de la séance">
          <div className={s.carte}>
            <h2>En cabine !</h2>
            <p>Émile lance le <LogoSubBadger />. <strong>Refais son rythme juste après</strong>, en touchant l’écran.</p>
            <ul>
              <li><span className={s.modele}><i className={s.point} data-joue /></span>Un coup bref</li>
              <li><span className={s.modele}><i className={s.barre} data-joue /></span>Garde appuyé, relâche au bout</li>
            </ul>
            <p className={s.note}>Au {ERREURS_MAX}<sup>e</sup> raté, la cassette bourre. Au bout des {NIVEAUX.length} niveaux, une prime récompense ta précision.</p>
            <button type="button" className="ilec-btn ilec-btn--gold ilec-btn--block" onClick={commencer}>
              Lancer la séance
            </button>
          </div>
        </div>
      )}
      {pause && (
        <div className={s.voile} role="dialog" aria-label="Séance en pause">
          <div className={s.carte}>
            <h2>Séance en pause</h2>
            <p>Elle reprend au début du rythme en cours, après quatre temps.</p>
            <button type="button" className="ilec-btn ilec-btn--gold ilec-btn--block" onClick={() => jeu.current?.reprendre()}>
              Reprendre
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
