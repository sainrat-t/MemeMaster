import React, { useEffect, useRef, useState } from 'react';
import { sound } from '../../poc/sound.js';
import { ETREINTE, FIN_CASSE, FIN_PRISE, dessiner, presenter } from './dessin';
import { BRINS, PAR_NIVEAU, Partie, niveauDe, type Dir } from './partie';
import { NOMS_RARETES, RARETES, type Espece } from './poissons';
import { TAILLE } from './sprites';
import s from './MiniJeuPeche.module.css';

const DIRS: Dir[] = ['haut', 'gauche', 'droite', 'bas'];
const TOUCHES: Record<string, Dir> = {
  arrowup: 'haut', z: 'haut', w: 'haut', arrowdown: 'bas', s: 'bas', arrowleft: 'gauche', q: 'gauche', a: 'gauche', arrowright: 'droite', d: 'droite',
};
const FLECHES: Record<Dir, string> = { haut: 'M12 5l7 9H5z', bas: 'M12 19l7-9H5z', gauche: 'M5 12l9-7v14z', droite: 'M19 12l-9-7v14z' };
const CLE = 'filmarena_peche_v1';
/** Durée de l'entrée d'un poisson unique, en secondes. Le jeu est en pause pendant ce temps. */
const ENTREE = 2.3;

export interface FinDePeche {
  /** Le poisson que le ver a agrippé, ou rien si la ligne a cassé. */
  espece: Espece | null;
  profondeur: number;
}

/** Le plus grand écran carré qui tombe juste sur les pixels de l'appareil : sinon les pixels du jeu sont inégaux. */
function cote(): number {
  const dpr = window.devicePixelRatio || 1;
  const [l, h] = [window.innerWidth, window.innerHeight];
  const place = l > h && h <= 620 ? Math.min(h - 40, l - 360) : Math.min(l - 32, h - 330);
  const fois = Math.max(1, Math.floor((place * dpr) / TAILLE));
  return (fois * TAILLE) / dpr;
}

/** Le jeu dans le jeu : le joueur dirige le ver, posé sur l'hameçon. */
export function MiniJeuPeche({ graine, rares, reduit, depart = 0, onFin }: { graine: number; rares: readonly string[]; reduit: boolean; depart?: number; onFin: (f: FinDePeche) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const console_ = useRef<HTMLDivElement>(null);
  const croix = useRef<HTMLDivElement>(null);
  const partie = useRef<Partie>();
  if (!partie.current) partie.current = new Partie(graine, rares, depart);
  const fin = useRef(onFin);
  fin.current = onFin;
  const [taille, setTaille] = useState(cote);
  const [regles, setRegles] = useState(() => {
    try {
      return !localStorage.getItem(CLE);
    } catch {
      return true;
    }
  });
  const pause = useRef(regles);
  pause.current = regles;
  const [hud, setHud] = useState({ m: 0, n: 0, brins: BRINS });
  const [dir, setDir] = useState<Dir | null>(null);
  const [annonce, setAnnonce] = useState<string | null>(null);
  const [entree, setEntree] = useState<Espece | null>(null);
  const rendue = useRef(false);

  const rendre = (f: FinDePeche) => {
    if (rendue.current) return;
    rendue.current = true;
    fin.current(f);
  };

  useEffect(() => {
    const f = () => setTaille(cote());
    window.addEventListener('resize', f);
    return () => window.removeEventListener('resize', f);
  }, []);

  const diriger = (d: Dir | null) => {
    partie.current!.diriger(d);
    setDir(d);
  };

  // Clavier : la dernière touche enfoncée l'emporte
  useEffect(() => {
    const tenues: Dir[] = [];
    const appui = (e: KeyboardEvent) => {
      const d = TOUCHES[e.key.toLowerCase()];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      tenues.push(d);
      diriger(d);
    };
    const relache = (e: KeyboardEvent) => {
      const d = TOUCHES[e.key.toLowerCase()];
      if (!d) return;
      e.stopPropagation();
      for (let i = tenues.length - 1; i >= 0; i--) if (tenues[i] === d) tenues.splice(i, 1);
      diriger(tenues[tenues.length - 1] ?? null);
    };
    const perdu = () => {
      tenues.length = 0;
      diriger(null);
    };
    window.addEventListener('keydown', appui, true);
    window.addEventListener('keyup', relache, true);
    window.addEventListener('blur', perdu);
    return () => {
      window.removeEventListener('keydown', appui, true);
      window.removeEventListener('keyup', relache, true);
      window.removeEventListener('blur', perdu);
    };
  }, []);

  // Doigt : sur la croix, ou en glissant n'importe où
  const appui = useRef<{ id: number; x: number; y: number; croix: boolean } | null>(null);
  const viser = (x: number, y: number) => {
    const a = appui.current;
    if (!a) return;
    const [dx, dy] = [x - a.x, y - a.y];
    if (Math.hypot(dx, dy) < (a.croix ? 14 : 18)) return a.croix ? diriger(null) : undefined;
    const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'droite' : 'gauche') : dy > 0 ? 'bas' : 'haut';
    if (d !== dir) diriger(d);
    // Hors de la croix, l'origine suit le doigt : changer de direction demande un petit geste, pas un retour
    const n = Math.hypot(dx, dy);
    if (!a.croix && n > 40) {
      a.x += dx * (1 - 40 / n);
      a.y += dy * (1 - 40 / n);
    }
  };
  const poser = (e: React.PointerEvent) => {
    if (appui.current || (e.target as HTMLElement).closest('button')) return;
    sound.eveiller();
    const b = croix.current?.getBoundingClientRect();
    const dans = Boolean(b && e.clientX > b.left - 24 && e.clientX < b.right + 24 && e.clientY > b.top - 24 && e.clientY < b.bottom + 24);
    appui.current = { id: e.pointerId, x: dans ? (b!.left + b!.right) / 2 : e.clientX, y: dans ? (b!.top + b!.bottom) / 2 : e.clientY, croix: dans };
    try {
      console_.current?.setPointerCapture(e.pointerId);
    } catch {
      /* pointeur déjà levé */
    }
    viser(e.clientX, e.clientY);
  };
  const lever = (e: React.PointerEvent) => {
    if (appui.current?.id !== e.pointerId) return;
    appui.current = null;
    diriger(null);
  };

  useEffect(() => {
    const x = canvas.current!.getContext('2d')!;
    const p = partie.current!;
    let raf = 0;
    let avant = performance.now();
    let t = 0;
    let depuisFin = 0;
    let secousse = 0;
    let affiche = '';
    let minuterie = 0;
    // Le poisson unique de l'étage, et depuis quand il fait son entrée
    let vedette = p.rares.get(p.etage.n) ?? null;
    let depuisEntree = -1;
    const musique = sound.pecheMusique();
    musique.fond(p.etage.n / PAR_NIVEAU);
    let ouverte = false;
    const image = (n: number) => {
      raf = requestAnimationFrame(image);
      const dt = Math.min(0.05, (n - avant) / 1000);
      avant = n;
      t += dt;
      if (!pause.current && vedette && p.descente >= 1) {
        if (depuisEntree < 0) {
          depuisEntree = 0;
          sound.pecheRare();
          setEntree(vedette);
        }
        depuisEntree += dt;
        if (depuisEntree >= ENTREE) {
          vedette = null;
          depuisEntree = -1;
          setEntree(null);
        }
      } else if (!pause.current) {
        for (const e of p.avancer(dt)) {
          if (e.genre === 'repere') sound.pecheRepere();
          else if (e.genre === 'corail') {
            secousse = 1;
            sound.pecheCorail();
          } else if (e.genre === 'etage') {
            sound.pecheEtage(e.n / PAR_NIVEAU);
            musique.fond(e.n / PAR_NIVEAU);
            vedette = e.rare;
            window.clearTimeout(minuterie);
            setAnnonce(e.rare ? null : `${NOMS_RARETES[RARETES[niveauDe(e.n)]]} · ${e.n * 20} m`);
            if (!e.rare) minuterie = window.setTimeout(() => setAnnonce(null), 1100);
          } else if (e.genre === 'prise') {
            secousse = 0.8;
            sound.pechePrise(ETREINTE);
          } else if (e.genre === 'casse') {
            sound.pecheCasse();
            musique.arreter(0.3);
            setAnnonce('La ligne a cassé');
          }
        }
      }
      secousse = Math.max(0, secousse - dt * 3.4);
      if (p.fini) {
        depuisFin += dt;
        // La musique s'éclaircit pendant la remontée
        if (p.fini === 'prise' && !ouverte && depuisFin >= ETREINTE) {
          ouverte = true;
          musique.fond(0);
        }
        if (depuisFin >= (p.fini === 'prise' ? FIN_PRISE : FIN_CASSE)) rendre({ espece: p.prise?.espece ?? null, profondeur: p.profondeur });
      }
      dessiner(x, p, t, depuisFin, secousse, reduit);
      if (vedette && depuisEntree >= 0) presenter(x, vedette, depuisEntree / ENTREE, t, reduit);
      const m = p.etage.n * 20 + Math.round(p.y);
      const cle = `${m}|${p.brins}`;
      if (cle !== affiche) {
        affiche = cle;
        setHud({ m, n: p.etage.n, brins: p.brins });
      }
    };
    raf = requestAnimationFrame(image);
    return () => {
      cancelAnimationFrame(raf);
      musique.arreter();
      window.clearTimeout(minuterie);
    };
  }, [reduit]);

  const commencer = () => {
    sound.click(1.2);
    try {
      localStorage.setItem(CLE, '1');
    } catch {
      /* navigation privée */
    }
    setRegles(false);
  };

  const r = RARETES[niveauDe(hud.n)];
  const vedette = partie.current.rares.get(hud.n);
  return (
    <div
      ref={console_}
      className={s.console}
      style={{ '--cote': `${taille}px` } as React.CSSProperties}
      role="application"
      aria-label="Pêche. Dirige le ver avec les flèches."
      onPointerDown={poser}
      onPointerMove={(e) => appui.current?.id === e.pointerId && viser(e.clientX, e.clientY)}
      onPointerUp={lever}
      onPointerCancel={lever}
    >
      <div className={s.haut}>
        <button type="button" className={s.quitter} aria-label="Remonter la ligne" onClick={() => rendre({ espece: null, profondeur: partie.current!.profondeur })}>
          <svg width="24" height="24" viewBox="0 0 12 12" shapeRendering="crispEdges" fill="currentColor" aria-hidden="true">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (
              <path key={i} d={`M${i} ${i}h2v2h-2zM${i} ${9 - i + 1}h2v2h-2z`} />
            ))}
          </svg>
        </button>
        <span className={s.profondeur}>{hud.m} m</span>
        {vedette ? (
          <span className={`${s.etage} ${s.vedette}`} style={{ '--fond': vedette.aura } as React.CSSProperties}>{vedette.nom}</span>
        ) : (
          <span className={s.etage} style={{ '--fond': `var(--rarity-${r}-bg)`, '--texte': `var(--rarity-${r}-ink)` } as React.CSSProperties}>{NOMS_RARETES[r]}</span>
        )}
        <span className={s.brins} role="img" aria-label={`Ligne : ${hud.brins} brins sur ${BRINS}`}>
          {Array.from({ length: BRINS }, (_, i) => <span key={i} className={s.brin} data-coupe={i >= hud.brins} />)}
        </span>
      </div>
      <div className={s.ecran}>
        <canvas ref={canvas} width={TAILLE} height={TAILLE} />
        {entree && (
          <div className={s.entree} role="status" style={{ '--aura': entree.aura } as React.CSSProperties}>
            <span>Poisson unique</span>
            <strong>{entree.nom}</strong>
          </div>
        )}
        {annonce && <div className={s.annonce} role="status">{annonce}</div>}
        {regles && (
          <div className={s.panneau}>
            <ul className={s.regles}>
              <li><strong>Descends par les trous.</strong> Le plus rare est tout en bas.</li>
              <li><strong>Esquive les petits :</strong> le ver agrippe le premier qui le touche.</li>
              <li><strong>Arrêté, le ver danse</strong> et attire de plus loin.</li>
              <li><strong>Trois coraux touchés,</strong> la ligne casse.</li>
            </ul>
            <button type="button" className={s.bouton} onClick={commencer}>Plonger</button>
          </div>
        )}
      </div>
      <div ref={croix} className={s.croix} aria-hidden="true">
        {DIRS.map((d) => (
          <span key={d} className={s.branche} data-dir={d} data-actif={dir === d}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d={FLECHES[d]} /></svg>
          </span>
        ))}
        <span className={s.coeur} />
      </div>
    </div>
  );
}
