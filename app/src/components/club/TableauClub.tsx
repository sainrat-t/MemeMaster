/**
 * Le tableau du Ciné-Club : une grande plaque de liège où l'on se déplace au doigt.
 * Pour poser un post-it, on fait glisser le tableau dessous, puis on écrit sur le papier.
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Maximize } from 'lucide-react';
import type { ClubMembre, ClubPostIt } from '../../api/types';
import { parseServerDate } from '../../pages/clubShared';
import { sound } from '../../poc/sound.js';
import { Avatar } from '../../ui';
import { FOND_LIEGE } from './liege';
import { DEMI_NOTE, LONGUEUR_MAX, papier, TABLEAU, tailleTexte } from './papiers';
import s from './TableauClub.module.css';

type Mode = 'lire' | 'placer' | 'ecrire';

/** Le papier qu'on écrit est plus grand que ceux du tableau. */
const AGRANDI = 1.35;
/** Hauteur prise en bas par les boutons. */
const PIED = 92;

const borner = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

function depuis(iso: string): string {
  const d = parseServerDate(iso);
  const min = Math.floor((Date.now() - d.getTime()) / 60_000);
  if (min < 1) return 'à l’instant';
  if (min < 60) return `${min} min`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h`;
  if (min < 48 * 60) return 'hier';
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function classePapier(numero: number): { className: string; style: React.CSSProperties } {
  const p = papier(numero);
  return { className: p.carreaux ? s.carreaux : '', style: { backgroundColor: p.fond } };
}

const PostIt = React.memo(function PostIt({ note, lu, neuf, onToucher }: { note: ClubPostIt; lu: boolean; neuf: boolean; onToucher: (n: ClubPostIt) => void }) {
  const p = classePapier(note.paper);
  return (
    <button
      type="button"
      className={`${s.note} ${p.className}${lu ? ` ${s.lu}` : ''}`}
      style={{ ...p.style, left: note.x - DEMI_NOTE, top: note.y - DEMI_NOTE, transform: lu ? 'scale(1.14)' : `rotate(${note.tilt}deg)` }}
      aria-pressed={lu}
      onClick={() => onToucher(note)}
    >
      <span className={s.punaise} aria-hidden="true" />
      {neuf && <span className={s.neuf} role="img" aria-label="Nouveau" />}
      <span className={s.texte} style={{ fontSize: tailleTexte(note.message) }}>{note.message}</span>
      <span className={s.signature}>
        <Avatar pseudo={note.handle} avatar={note.avatar} taille="sm" />
        <span className={s.auteur}>{note.is_mine ? 'Toi' : note.handle}</span>
        <span>{depuis(note.created_at)}</span>
      </span>
    </button>
  );
});

export interface TableauClubProps {
  notes: ClubPostIt[];
  neufs: ReadonlySet<string>;
  moi: ClubMembre;
  onLu: (id: string) => void;
  onEpingler: (x: number, y: number, message: string) => Promise<boolean>;
  onRetirer: (id: string) => void;
}

export function TableauClub({ notes, neufs, moi, onLu, onEpingler, onRetirer }: TableauClubProps) {
  const cadre = useRef<HTMLDivElement>(null);
  const plaque = useRef<HTMLDivElement>(null);
  /** Le point du tableau placé au centre de l'écran. On ouvre sur le dernier post-it. */
  const centre = useRef(
    notes.length ? { x: notes[notes.length - 1].x, y: notes[notes.length - 1].y } : { x: TABLEAU.l / 2, y: TABLEAU.h / 2 },
  );
  const geste = useRef<{ px: number; py: number; x: number; y: number; bouge: boolean } | null>(null);
  const vientDeGlisser = useRef(false);
  const [taille, setTaille] = useState({ l: 390, h: 640 });
  const [mode, setMode] = useState<Mode>('lire');
  const [ensemble, setEnsemble] = useState(false);
  const [luId, setLuId] = useState<string | null>(null);
  const [texte, setTexte] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const echelle = ensemble ? Math.min((taille.l - 30) / TABLEAU.l, (taille.h - PIED - 90) / TABLEAU.h) : 1;
  // Le clavier mange la moitié de l'écran : le papier qu'on écrit se tient en haut
  const demiGrand = DEMI_NOTE * AGRANDI;
  const milieu = mode === 'ecrire' ? demiGrand + 24 : Math.max(demiGrand + 24, (taille.h - PIED) / 2 + 12);

  const placer = useCallback(
    (anime: boolean) => {
      const el = plaque.current;
      if (!el) return;
      const c = ensemble ? { x: TABLEAU.l / 2, y: TABLEAU.h / 2 } : centre.current;
      el.style.transition = anime ? '' : 'none';
      el.style.transform = `translate(${taille.l / 2 - c.x * echelle}px, ${milieu - c.y * echelle}px) scale(${echelle})`;
    },
    [ensemble, echelle, milieu, taille.l],
  );

  useLayoutEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesurer = () => setTaille({ l: el.clientWidth, h: el.clientHeight });
    mesurer();
    const ro = new ResizeObserver(mesurer);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Pendant qu'on pose un post-it, les autres ne prennent ni le doigt ni le clavier
  useEffect(() => {
    if (plaque.current) plaque.current.inert = mode !== 'lire' || ensemble;
  }, [mode, ensemble]);

  const dejaPlace = useRef(false);
  useLayoutEffect(() => {
    placer(dejaPlace.current);
    dejaPlace.current = true;
  }, [placer]);

  const aller = useCallback(
    (x: number, y: number) => {
      centre.current = { x: borner(x, DEMI_NOTE, TABLEAU.l - DEMI_NOTE), y: borner(y, DEMI_NOTE, TABLEAU.h - DEMI_NOTE) };
      placer(true);
    },
    [placer],
  );

  const appuyer = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    vientDeGlisser.current = false;
    geste.current = { px: e.clientX, py: e.clientY, ...centre.current, bouge: false };
  };
  const glisser = (e: React.PointerEvent) => {
    const g = geste.current;
    if (!g) return;
    const dx = e.clientX - g.px;
    const dy = e.clientY - g.py;
    if (!g.bouge) {
      if (Math.hypot(dx, dy) < 6) return;
      g.bouge = true;
      vientDeGlisser.current = true;
      cadre.current?.setPointerCapture?.(e.pointerId);
    }
    if (ensemble || mode === 'ecrire') return;
    centre.current = { x: borner(g.x - dx, DEMI_NOTE, TABLEAU.l - DEMI_NOTE), y: borner(g.y - dy, DEMI_NOTE, TABLEAU.h - DEMI_NOTE) };
    placer(false);
  };
  const lacher = (e: React.PointerEvent) => {
    const g = geste.current;
    geste.current = null;
    if (!g || g.bouge || !ensemble || (e.target as HTMLElement).closest(`.${s.outil}`)) return;
    // Vue d'ensemble : toucher un endroit y emmène
    const r = cadre.current!.getBoundingClientRect();
    centre.current = {
      x: borner(TABLEAU.l / 2 + (e.clientX - r.left - taille.l / 2) / echelle, DEMI_NOTE, TABLEAU.l - DEMI_NOTE),
      y: borner(TABLEAU.h / 2 + (e.clientY - r.top - milieu) / echelle, DEMI_NOTE, TABLEAU.h - DEMI_NOTE),
    };
    vientDeGlisser.current = true;
    sound.click(1.02);
    setEnsemble(false);
  };
  const molette = (e: React.WheelEvent) => {
    if (ensemble || mode === 'ecrire') return;
    centre.current = {
      x: borner(centre.current.x + e.deltaX, DEMI_NOTE, TABLEAU.l - DEMI_NOTE),
      y: borner(centre.current.y + e.deltaY, DEMI_NOTE, TABLEAU.h - DEMI_NOTE),
    };
    placer(false);
  };

  const lire = useCallback(
    (n: ClubPostIt) => {
      sound.click(1.02);
      setEnsemble(false);
      setLuId(n.id);
      onLu(n.id);
      aller(n.x, n.y);
    },
    [aller, onLu],
  );

  const etat = useRef({ mode, luId });
  etat.current = { mode, luId };
  const toucher = useCallback(
    (n: ClubPostIt) => {
      if (vientDeGlisser.current || etat.current.mode !== 'lire') return;
      if (etat.current.luId === n.id) setLuId(null);
      else lire(n);
    },
    [lire],
  );

  const premierNeuf = useMemo(() => notes.find((n) => neufs.has(n.id)), [notes, neufs]);
  const nbNeufs = useMemo(() => notes.filter((n) => neufs.has(n.id)).length, [notes, neufs]);
  const monLu = notes.find((n) => n.id === luId && n.is_mine);

  const epingler = async () => {
    const net = texte.trim();
    if (!net || envoi) return;
    setEnvoi(true);
    const ok = await onEpingler(Math.round(centre.current.x), Math.round(centre.current.y), net);
    setEnvoi(false);
    if (!ok) return; // le mot reste écrit, on peut réessayer
    sound.click(1.1);
    setTexte('');
    setMode('lire');
  };

  // Le clavier du téléphone recouvre le bas de la page : le bouton remonte au-dessus
  const [clavier, setClavier] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (mode !== 'ecrire' || !vv) return;
    const mesurer = () => setClavier(Math.max(0, window.innerHeight - vv.height - vv.offsetTop));
    mesurer();
    vv.addEventListener('resize', mesurer);
    vv.addEventListener('scroll', mesurer);
    return () => {
      vv.removeEventListener('resize', mesurer);
      vv.removeEventListener('scroll', mesurer);
      setClavier(0);
    };
  }, [mode]);

  // Au clavier : Échap revient d'un cran
  useEffect(() => {
    if (mode === 'lire' && !luId) return;
    const surTouche = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (mode === 'lire') setLuId(null);
      else setMode(mode === 'ecrire' ? 'placer' : 'lire');
    };
    window.addEventListener('keydown', surTouche);
    return () => window.removeEventListener('keydown', surTouche);
  }, [mode, luId]);

  const mien = classePapier(moi.paper);
  const enMain = mode !== 'lire' && (
    <div
      className={`${s.enMain} ${mien.className}${mode === 'ecrire' ? ` ${s.ecrit}` : ''}`}
      style={{ ...mien.style, top: milieu, ['--k' as string]: mode === 'ecrire' ? AGRANDI : 1 }}
    >
      <span className={s.punaise} aria-hidden="true" />
      {mode === 'ecrire' ? (
        <textarea
          autoFocus
          className={s.saisie}
          aria-label="Ton mot"
          placeholder="Ton mot"
          maxLength={LONGUEUR_MAX}
          enterKeyHint="done"
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            e.preventDefault();
            void epingler();
          }}
          value={texte}
          onChange={(e) => setTexte(e.target.value.replace(/\n/g, ' '))}
          style={{ fontSize: tailleTexte(texte) * AGRANDI }}
        />
      ) : (
        <span className={s.texte} style={{ fontSize: tailleTexte(texte) }}>{texte}</span>
      )}
      <span className={s.signature}>
        <Avatar pseudo={moi.handle} avatar={moi.avatar} taille="sm" />
        <span className={s.auteur}>Toi</span>
        {mode === 'ecrire' && <span>{texte.length}/{LONGUEUR_MAX}</span>}
      </span>
    </div>
  );

  return (
    <div className={s.ecran}>
      <div
        ref={cadre}
        className={s.cadre}
        onPointerDown={appuyer}
        onPointerMove={glisser}
        onPointerUp={lacher}
        onPointerCancel={() => (geste.current = null)}
        onWheel={molette}
      >
        <div ref={plaque} className={s.plaque} style={{ width: TABLEAU.l, height: TABLEAU.h }}>
          <div className={s.bois} aria-hidden="true" />
          <div className={s.liege} style={{ backgroundImage: FOND_LIEGE }} aria-hidden="true" />
          {notes.map((n) => (
            <PostIt key={n.id} note={n} lu={n.id === luId} neuf={neufs.has(n.id)} onToucher={toucher} />
          ))}
        </div>

        {mode === 'ecrire' && <div className={s.voile} />}
        {enMain}

        {mode === 'lire' && (
          <>
            {premierNeuf && (
              <button type="button" className={`ilec-chip ${s.outil} ${s.nouveaux}`} onClick={() => lire(premierNeuf)}>
                <span className="ilec-dot ilec-dot--s" aria-hidden="true" />
                {nbNeufs > 1 ? `${nbNeufs} nouveaux` : '1 nouveau'}
              </button>
            )}
            <button
              type="button"
              className={`ilec-chip ilec-chip--icon ${s.outil} ${s.loupe}`}
              aria-label="Voir tout le tableau"
              aria-pressed={ensemble}
              onClick={() => {
                sound.click(1.02);
                setLuId(null);
                setEnsemble(!ensemble);
              }}
            >
              <Maximize size={22} strokeWidth={2.6} aria-hidden="true" />
            </button>
          </>
        )}
        {mode === 'placer' && (
          <div className={s.consigne}>
            <span className="ilec-hud"><span className="ilec-hud__main">Fais glisser le tableau dessous</span></span>
          </div>
        )}
      </div>

      <div className={s.pied} style={clavier > 80 ? { bottom: clavier + 12 } : undefined}>
        {mode !== 'lire' && (
          <button type="button" className="ilec-chip ilec-chip--icon" aria-label="Revenir en arrière" onClick={() => setMode(mode === 'ecrire' ? 'placer' : 'lire')}>
            <ChevronLeft size={24} strokeWidth={3} aria-hidden="true" />
          </button>
        )}
        {mode === 'lire' && monLu && (
          <button
            type="button"
            className="ilec-chip"
            onClick={() => {
              sound.click(0.9);
              setLuId(null);
              onRetirer(monLu.id);
            }}
          >
            Retirer
          </button>
        )}
        {mode === 'lire' && (
          <button
            type="button"
            className={`ilec-btn ${s.principal}`}
            onClick={() => {
              sound.click(1.05);
              setLuId(null);
              setEnsemble(false);
              setMode('placer');
            }}
          >
            Poser un post-it
          </button>
        )}
        {mode === 'placer' && (
          <button type="button" className={`ilec-btn ${s.principal}`} onClick={() => { sound.click(1.05); setMode('ecrire'); }}>
            Poser ici
          </button>
        )}
        {mode === 'ecrire' && (
          <button type="button" className={`ilec-btn ${s.principal}`} disabled={!texte.trim() || envoi} onClick={() => void epingler()}>
            Épingler
          </button>
        )}
      </div>
    </div>
  );
}
