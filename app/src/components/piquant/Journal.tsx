/** Le journal de voyage : l'aperçu dans le blog, et la carte de l'année en plein écran. */
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { photoJournal } from '../../monde/reportage';
import { sound } from '../../poc/sound.js';
import { CarteJournal, type Mode } from './carteJournal';
import { jour } from './histoire';
import { Croix, Fleche } from './pieces';
import s from './piquant.module.css';
import { pts } from './textes';
import type { Ile, Voyage } from './voyage';

const compte = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;
export function resume(v: Voyage, etape = v.etapes.length - 1): string {
  return `${compte(etape + 1, 'semaine')}, ${compte(new Set(v.etapes.slice(0, etape + 1).map((e) => e.q)).size, 'île')}`;
}

export function ApercuJournal({ voyage, onOuvrir }: { voyage: Voyage; onOuvrir: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!cv.current) return;
    const c = new CarteJournal(cv.current, voyage, { apercu: true, moi: null });
    return () => c.detruire();
  }, [voyage]);
  return (
    <button type="button" className={s.apercu} tabIndex={-1} aria-hidden="true" onClick={onOuvrir}>
      <canvas ref={cv} />
    </button>
  );
}

function Tirage({ ile, i }: { ile: Ile; i: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let actif = true;
    photoJournal(ile.id, ile.avatar, i).then((c) => actif && cv.current?.getContext('2d')?.drawImage(c, 0, 0, 176, 176), () => undefined);
    return () => {
      actif = false;
    };
  }, [ile, i]);
  return <canvas ref={cv} width={176} height={176} aria-hidden="true" />;
}

const Trait = ({ d }: { d: string }) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export function JournalPlein({ voyage: v, moi, onFermer }: { voyage: Voyage; moi: string | null; onFermer: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const tete = useRef<HTMLElement>(null);
  const semaines = useRef<HTMLElement>(null);
  const bande = useRef<HTMLInputElement>(null);
  const retour = useRef<HTMLButtonElement>(null);
  const carte = useRef<CarteJournal | null>(null);
  const N = v.etapes.length;
  const [etape, setEtape] = useState(N - 1);
  const [mode, setMode] = useState<Mode>('');
  const [bouts, setBouts] = useState({ debut: N < 2, fin: true });
  const [ile, setIle] = useState<number | null>(null);

  useEffect(() => {
    if (!cv.current) return;
    let hauteurFiche = 0;
    const c = new CarteJournal(cv.current, v, {
      apercu: false,
      moi,
      haut: () => tete.current?.offsetHeight ?? 0,
      // La fiche d'une île est plus haute : la carte garde la place de la fiche des semaines
      bas: () => (hauteurFiche = semaines.current ? semaines.current.offsetHeight + 18 : hauteurFiche),
      onEtape: setEtape,
      onMode: setMode,
      onIle: setIle,
      onTemps: (t) => {
        const b = bande.current;
        if (b) {
          b.value = String(t);
          b.style.setProperty('--p', `${N > 1 ? ((t - 1) / (N - 1)) * 100 : 100}%`);
        }
        const debut = t <= 1;
        const fin = t >= N;
        setBouts((x) => (x.debut === debut && x.fin === fin ? x : { debut, fin }));
      },
    });
    carte.current = c;
    retour.current?.focus({ preventScroll: true });
    return () => c.detruire();
  }, [v, moi, N]);

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (ile !== null) carte.current?.fermer();
      else onFermer();
    };
    addEventListener('keydown', touche);
    return () => removeEventListener('keydown', touche);
  }, [ile, onFermer]);

  const e = v.etapes[etape];
  const fois = ile === null ? [] : v.etapes.map((x, k) => ({ x, k })).filter(({ x, k }) => x.q === ile && k <= etape);
  const clic = (f: () => void) => () => {
    sound.click(1.02);
    f();
  };

  return createPortal(
    <div className={s.plein} role="dialog" aria-modal="true" aria-label="Journal de voyage">
      <canvas ref={cv} role="img" aria-label={`Carte des îles visitées par Erickson : ${resume(v, etape)}`} />
      <header ref={tete} className={s.entete}>
        <button ref={retour} type="button" aria-label="Revenir au blog" onClick={clic(onFermer)}><Fleche /></button>
        <div>
          <h1>Journal de voyage {v.annee}</h1>
          <p>{resume(v, etape)}</p>
        </div>
      </header>
      {ile === null ? (
        <section ref={semaines} className={s.fiche} aria-label="Semaines">
          <div className={s.rang}>
            <button type="button" className={s.carre} aria-label="Semaine précédente" disabled={bouts.debut} onClick={clic(() => carte.current?.pas(-1))}><Trait d="M10 3L4 8l6 5" /></button>
            <div>
              <b>Semaine {e.numero}, {jour(e.date)}</b>
              <span>@{v.iles[e.q].pseudo}, {pts(e.points)}</span>
            </div>
            <button type="button" className={s.carre} aria-label="Semaine suivante" disabled={bouts.fin} onClick={clic(() => carte.current?.pas(1))}><Trait d="M6 3l6 5-6 5" /></button>
          </div>
          {N > 1 && (
            <>
              <input
                ref={bande}
                className={s.bande}
                type="range"
                min={1}
                max={N}
                step={0.01}
                defaultValue={N}
                aria-label="Semaine de l’année"
                aria-valuetext={`Semaine ${e.numero}`}
                onInput={(x) => carte.current?.glisser(Number(x.currentTarget.value))}
                onPointerUp={(x) => carte.current?.aller(Number(x.currentTarget.value))}
                onKeyDown={(x) => {
                  const d = ({ ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 } as Record<string, 1 | -1>)[x.key];
                  if (!d) return;
                  x.preventDefault();
                  carte.current?.pas(d);
                }}
              />
              <div className={s.bornes} aria-hidden="true">
                <span>{jour(v.etapes[0].date, true)}</span>
                <span>{jour(v.etapes[N - 1].date, true)}</span>
              </div>
              <div className={s.touches}>
                <button type="button" aria-pressed={mode === 'retour'} disabled={bouts.debut} onClick={clic(() => carte.current?.defiler('retour'))}>
                  <svg width="20" height="14" viewBox="0 0 20 14" fill="currentColor" aria-hidden="true"><path d="M9 0v14L0 7zM19 0v14l-9-7z" /></svg>Rembobiner
                </button>
                <button type="button" aria-pressed={mode === 'lire'} disabled={bouts.fin} onClick={clic(() => carte.current?.defiler('lire'))}>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d="M2 0v14l11-7z" /></svg>Lecture
                </button>
              </div>
            </>
          )}
        </section>
      ) : (
        <section className={s.fiche} aria-label="Île choisie">
          <div className={s.rang}>
            <div style={{ textAlign: 'left' }}>
              <b>Le cinéma de @{v.iles[ile].pseudo}</b>
              <span>{fois.length > 1 ? `${fois.length} fois numéro 1 cette année` : 'Numéro 1 une fois cette année'}</span>
            </div>
            <button type="button" className={s.carre} aria-label="Fermer" onClick={clic(() => carte.current?.fermer())}><Croix /></button>
          </div>
          <div className={s.album}>
            {fois.map(({ x, k }) => (
              <button key={k} type="button" onClick={clic(() => { carte.current?.fermer(); carte.current?.aller(k + 1); })}>
                <Tirage ile={v.iles[ile]} i={ile} />
                {jour(x.date, true)}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>,
    document.body,
  );
}
