import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MiniJeuPeche, type FinDePeche } from '../components/peche/MiniJeuPeche';
import { NOMS_RARETES, rareteDe, tailleLisible } from '../components/peche/poissons';
import type { Lancer, Peche, Prise } from '../hooks/usePeche';
import { sound } from '../poc/sound.js';
import { PastilleBobines } from '../ui/CompteurBobines';
import { GainBobines } from './GainBobines';
import type { Monde } from './moteur';
import s from './MondeStage.module.css';

type Etape =
  | { nom: 'lance' | 'remonte' }
  | { nom: 'jeu'; lancer: Lancer; graine: number }
  | { nom: 'prise'; prise: Prise }
  | { nom: 'canne' };

/**
 * La pêche de bout en bout : le lancer au bord de l'eau, le mini-jeu, puis la prise montrée face à nous.
 * `geste` : ce qui vient d'être demandé. Pendant ce temps, rien de La Place ne reste à l'écran.
 */
export function PecheStage({ monde, peche, geste, reduit, onFin }: { monde: Monde; peche: Peche; geste: 'lancer' | 'canne'; reduit: boolean; onFin: (message?: string) => void }) {
  const [etape, setEtape] = useState<Etape>(geste === 'canne' ? { nom: 'canne' } : { nom: 'lance' });
  // Le compteur reste à l'écran jusqu'au retour de celui du village, au même endroit
  const [gain, setGain] = useState<{ montant: number; solde: number } | null>(null);
  const pastille = useRef<HTMLSpanElement>(null);
  const vivant = useRef(true);
  const bouton = useRef<HTMLButtonElement>(null);
  const range = useRef(false);
  const parti = useRef(false);

  useEffect(() => {
    vivant.current = true;
    document.documentElement.classList.add('seance');
    // React peut rejouer l'effet : un seul lancer, donc un seul ver
    const premier = !parti.current;
    parti.current = true;
    if (!premier) {
      /* déjà lancé */
    } else if (geste === 'canne') {
      monde.montrerCanne();
      sound.pecheTrophee(2);
    } else {
      void (async () => {
        // Le ver n'est pris qu'une fois la canne sortie : pas de lancer, pas de ver
        const lance = monde.lancerLigne();
        const [lancer, ok] = await Promise.all([peche.lancer().catch(() => null), lance]);
        if (!vivant.current) return;
        if (lancer && ok) return setEtape({ nom: 'jeu', lancer, graine: Math.floor(Math.random() * 2 ** 31) });
        await monde.remonterLigne(null);
        if (vivant.current) onFin(lancer ? undefined : 'Pêche indisponible. Réessaie dans un instant.');
      })();
    }
    return () => {
      vivant.current = false;
      document.documentElement.classList.remove('seance');
      monde.couvert = false;
    };
    // Une seule fois par geste
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enJeu = etape.nom === 'jeu';
  useEffect(() => {
    // Le mini-jeu couvre tout : inutile de dessiner le village dessous
    monde.couvert = enJeu;
  }, [monde, enJeu]);

  const fiche = etape.nom === 'prise' || etape.nom === 'canne';
  useEffect(() => {
    if (fiche) bouton.current?.focus({ preventScroll: true });
  }, [fiche]);

  const remonter = useCallback(
    async (lancer: Lancer, f: FinDePeche) => {
      setEtape({ nom: 'remonte' });
      const compte = peche.finir(lancer.id, f).catch(() => (f.espece ? { espece: f.espece, cm: null, premiere: false, record: false, bobines: 0, solde: 0 } : null));
      monde.couvert = false;
      await monde.remonterLigne(f.espece);
      const prise = await compte;
      if (!vivant.current) return;
      if (!prise) return onFin();
      sound.pecheTrophee(prise.espece.niveau);
      setEtape({ nom: 'prise', prise });
      if (prise.bobines > 0) setGain({ montant: prise.bobines, solde: prise.solde });
    },
    [monde, onFin, peche],
  );

  const ranger = async () => {
    if (range.current) return;
    range.current = true;
    sound.click(1.06);
    setEtape({ nom: 'remonte' });
    await monde.rangerPeche();
    if (vivant.current) onFin();
  };

  if (etape.nom === 'jeu') return <MiniJeuPeche graine={etape.graine} rares={etape.lancer.rares} reduit={reduit} onFin={(f) => void remonter(etape.lancer, f)} />;
  const compteur = gain && <GainBobines {...gain} depuis={pastille} reduit={reduit} />;
  if (!fiche) return compteur;
  const p = etape.nom === 'prise' ? etape.prise : null;
  const rarete = p && rareteDe(p.espece);
  return (
    <>
    {compteur}
    <div className={s.prise} role="dialog" aria-label={p ? p.espece.nom : 'Canne à pêche'}>
      <h2 className={s.priseNom}>{p ? p.espece.nom : 'Canne à pêche'}</h2>
      {p && rarete ? (
        <p className={s.priseInfos}>
          <span className={`ilec-pill ilec-pill--${rarete}`}>{NOMS_RARETES[rarete]}</span>
          {p.cm !== null && <strong>{tailleLisible(p.cm)}</strong>}
          {(p.premiere || p.record) && <span>{p.premiere ? 'Première prise' : 'Ton record'}</span>}
          {p.bobines > 0 && <span ref={pastille}><PastilleBobines montant={p.bobines} signe="+" /></span>}
        </p>
      ) : (
        <p className={s.priseInfos}>
          <strong>{peche.versParJour} vers par jour</strong>
          <span>Au bord du quai, près de Joseph</span>
        </p>
      )}
      <button ref={bouton} type="button" className={s.priseBouton} onClick={() => void ranger()}>{p ? 'Relâcher' : 'Merci Joseph'}</button>
    </div>
    </>
  );
}
