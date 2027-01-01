import React, { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { creerLecteur, disableCaptions, type YTPlayerInstance } from '../components/lecteurYoutube';
import { useTrailerLandscapeFullscreen } from '../native/orientation';
import { sound } from '../poc/sound.js';
import type { Monde } from './moteur';
import s from './MondeStage.module.css';

/** Le lecteur affiche son propre titre au démarrage : l'affiche du film reste à l'écran pendant ce temps. */
const VOILE_MS = 2600;
/** En paysage, les commandes s'effacent pour laisser voir le film. */
const COMMANDES_MS = 3000;

/**
 * La bande-annonce du film, projetée sur l'écran de la salle. La vidéo est posée sous le canvas, que le moteur
 * perce à l'endroit de l'écran : le rideau et les spectateurs passent donc devant. Toujours muette au départ.
 * Assis, le joueur la voit en plein écran, et en paysage s'il tourne son téléphone.
 */
export function BandeAnnonce({ monde, cle, assis }: { monde: Monde; cle: string; assis: boolean }) {
  const toile = useRef<HTMLDivElement>(null);
  const hote = useRef<HTMLDivElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const lecteur = useRef<YTPlayerInstance | null>(null);
  const minuterie = useRef(0);
  const [visible, setVisible] = useState(false);
  const [son, setSon] = useState(false);
  // Demandé en s'asseyant, rendu à la fin du film : la salle revient sans qu'on se lève
  const [seance, setSeance] = useState(false);
  const [commandes, setCommandes] = useState(true);
  const plein = seance && visible;
  const paysage = useTrailerLandscapeFullscreen(seance, plein);

  useEffect(() => setSeance(assis), [assis]);

  useEffect(() => {
    monde.seance = plein;
    if (!plein) return;
    document.documentElement.classList.add('seance');
    const clavier = (e: KeyboardEvent) => e.key === 'Escape' && monde.debout();
    const cadrer = () => toile.current?.style.setProperty('--agrandi', String(Math.min(window.innerWidth / 640, window.innerHeight / 360)));
    cadrer();
    window.addEventListener('keydown', clavier);
    window.addEventListener('resize', cadrer);
    return () => {
      monde.seance = false;
      document.documentElement.classList.remove('seance');
      window.removeEventListener('keydown', clavier);
      window.removeEventListener('resize', cadrer);
    };
  }, [monde, plein]);

  useEffect(() => {
    setCommandes(true);
  }, [plein, paysage]);

  useEffect(() => {
    if (!paysage || !commandes) return;
    const t = window.setTimeout(() => setCommandes(false), COMMANDES_MS);
    return () => window.clearTimeout(t);
  }, [paysage, commandes, son]);

  useEffect(() => {
    if (!toile.current || !hote.current) return;
    let voile = 0;
    let lance = false;
    const montrer = (v: boolean) => {
      window.clearTimeout(voile);
      setVisible(v);
      monde.devoiler(v);
    };
    monde.projeter(toile.current, bouton.current);
    const fermer = creerLecteur(hote.current, cle, {
      onReady: (l) => {
        lecteur.current = l;
        l.mute();
        l.playVideo();
      },
      onStateChange: (l, etat) => {
        if (etat === 1 && !lance) {
          lance = true;
          disableCaptions(l);
          window.clearTimeout(voile);
          voile = window.setTimeout(() => montrer(true), VOILE_MS);
        } else if (etat === 0) {
          // Fin : l'affiche revient, puis la bande-annonce repart
          lance = false;
          setSeance(false);
          montrer(false);
          l.seekTo(0, true);
          l.playVideo();
        }
      },
      onError: () => {
        setSeance(false);
        montrer(false);
      },
    });
    const reprise = () => {
      if (!document.hidden) lecteur.current?.playVideo();
    };
    document.addEventListener('visibilitychange', reprise);
    return () => {
      window.clearTimeout(voile);
      window.clearTimeout(minuterie.current);
      document.removeEventListener('visibilitychange', reprise);
      lecteur.current = null;
      fermer();
      monde.projeter(null, null);
    };
  }, [monde, cle]);

  const basculer = () => {
    const l = lecteur.current;
    if (!l) return;
    sound.click(1.06);
    window.clearTimeout(minuterie.current);
    if (son) {
      l.mute();
      setSon(false);
      return;
    }
    l.unMute();
    l.setVolume?.(100);
    l.playVideo();
    setSon(true);
    // Certains navigateurs mettent en pause au lieu d'activer le son : on repart alors en muet
    minuterie.current = window.setTimeout(() => {
      const etat = l.getPlayerState?.();
      if (etat === 1 || etat === 3) return;
      l.mute();
      l.playVideo();
      setSon(false);
    }, 700);
  };

  const contenuSon = (
    <>
      {son ? <Volume2 size={20} aria-hidden /> : <VolumeX size={20} aria-hidden />}
      {son ? 'Couper le son' : 'Activer le son'}
    </>
  );

  return (
    <>
      {plein && <div className={s.noir} onClick={() => paysage && setCommandes((v) => !v)} />}
      <div ref={toile} className={s.projection} data-plein={plein} aria-hidden="true">
        <div ref={hote} className={s.film} />
      </div>
      <button ref={bouton} type="button" className={`ilec-chip ${s.son}`} data-visible={visible && !plein} onClick={basculer}>
        {contenuSon}
      </button>
      {plein && (
        <div className={s.commandes} data-visible={commandes}>
          <button type="button" className={`ilec-chip ${s.commande}`} onClick={() => monde.debout()}>
            Se lever
          </button>
          <button type="button" className={`ilec-chip ${s.commande}`} onClick={basculer}>
            {contenuSon}
          </button>
        </div>
      )}
    </>
  );
}
