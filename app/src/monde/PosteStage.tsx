import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MiniJeuPoste, type FinDeTri } from '../components/poste/MiniJeuPoste';
import { niveauPour } from '../components/poste/regles';
import type { BilanTournee, Poste, TourneeLancee } from '../hooks/usePoste';
import { sound } from '../poc/sound.js';
import { PastilleBobines } from '../ui/CompteurBobines';
import { GainBobines } from './GainBobines';
import type { Monde } from './moteur';
import { brasDe } from './villageois';
import s from './MondeStage.module.css';

type Etape =
  | { nom: 'depart' | 'compte' }
  | { nom: 'jeu'; tournee: TourneeLancee }
  | { nom: 'bilan'; bilan: BilanTournee };

/**
 * Une tournée de tri chez Floyd : il prend son tampon en main, le mini-jeu couvre l'écran, puis le bilan et les Bobines, tampon toujours en main.
 */
export function PosteStage({
  monde,
  poste,
  avatar,
  reduit,
  onRegistre,
  onFin,
}: {
  monde: Monde;
  poste: Poste;
  avatar: Record<string, unknown> | null;
  reduit: boolean;
  onRegistre?: () => void;
  onFin: (message?: string) => void;
}) {
  const [etape, setEtape] = useState<Etape>({ nom: 'depart' });
  const [gain, setGain] = useState<{ montant: number; solde: number } | null>(null);
  const bras = useMemo(() => brasDe(avatar), [avatar]);
  const pastille = useRef<HTMLSpanElement>(null);
  const vivant = useRef(true);
  const parti = useRef(false);
  const range = useRef(false);
  const bouton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    vivant.current = true;
    document.documentElement.classList.add('seance');
    if (!parti.current) {
      parti.current = true;
      void Promise.all([poste.lancer().catch(() => null), monde.sortirTampon()]).then(async ([tournee]) => {
        if (!vivant.current) return;
        if (tournee) return setEtape({ nom: 'jeu', tournee });
        await monde.rangerTampon();
        if (vivant.current) onFin('Tri indisponible. Réessaie dans un instant.');
      });
    }
    return () => {
      vivant.current = false;
      document.documentElement.classList.remove('seance');
      monde.couvert = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const quitter = async (ensuite?: () => void) => {
    if (range.current) return;
    range.current = true;
    sound.click(1.06);
    setEtape({ nom: 'compte' });
    await monde.rangerTampon();
    if (!vivant.current) return;
    onFin();
    ensuite?.();
  };

  const enJeu = etape.nom === 'jeu';
  useEffect(() => {
    monde.couvert = enJeu;
  }, [monde, enJeu]);

  useEffect(() => {
    if (etape.nom === 'bilan') bouton.current?.focus({ preventScroll: true });
  }, [etape.nom]);

  const terminer = useCallback(
    async (tournee: TourneeLancee, f: FinDeTri) => {
      setEtape({ nom: 'compte' });
      monde.couvert = false;
      const bilan = await poste.finir(tournee.id, f).catch((): BilanTournee => {
        return {
          colis: f.sorted_count,
          erreurs: f.errors_count,
          combo: f.best_combo,
          niveau: niveauPour(f.sorted_count) + 1,
          bobines: 0,
          solde: 0,
          record: false,
          meilleur: f.sorted_count,
        };
      });
      if (!vivant.current) return;
      if (bilan.colis > 0) sound.pecheTrophee(bilan.niveau - 1);
      setEtape({ nom: 'bilan', bilan });
      if (bilan.bobines > 0) setGain({ montant: bilan.bobines, solde: bilan.solde });
    },
    [monde, poste],
  );

  if (etape.nom === 'jeu') {
    return (
      <MiniJeuPoste
        graine={etape.tournee.graine}
        bras={bras}
        paie={poste.paie}
        reduit={reduit}
        onFin={(f) => void terminer(etape.tournee, f)}
      />
    );
  }

  const compteur = gain && <GainBobines {...gain} depuis={pastille} reduit={reduit} />;
  if (etape.nom !== 'bilan') return compteur;

  const { bilan } = etape;
  return (
    <>
      {compteur}
      <div className={s.prise} role="dialog" aria-label="Bilan de la tournée">
        <h2 className={s.priseNom}>
          {bilan.colis} colis trié{bilan.colis > 1 ? 's' : ''}
        </h2>
        <p className={s.priseInfos}>
          <strong>Niveau {bilan.niveau}</strong>
          {bilan.combo >= 3 && <span>Série ×{bilan.combo}</span>}
          {bilan.record && <span>Nouveau record</span>}
          {bilan.bobines > 0 && (
            <span ref={pastille}>
              <PastilleBobines montant={bilan.bobines} signe="+" />
            </span>
          )}
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          {onRegistre && (
            <button
              type="button"
              className="ilec-btn ilec-btn--s ilec-btn--lagoon"
              onClick={() => void quitter(onRegistre)}
            >
              Registre & Hall of Fame
            </button>
          )}
          <button
            ref={bouton}
            type="button"
            className={s.priseBouton}
            style={{ paddingInline: 28 }}
            onClick={() => void quitter()}
          >
            Terminer
          </button>
        </div>
      </div>
    </>
  );
}

/** Floyd vient de donner son tampon : le joueur le montre, comme la canne de Joseph. */
export function RemiseTampon({ monde, poste, onFin }: { monde: Monde; poste: Poste; onFin: () => void }) {
  const [fini, setFini] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    document.documentElement.classList.add('seance');
    monde.montrerTampon();
    sound.pecheTrophee(2);
    bouton.current?.focus({ preventScroll: true });
    return () => document.documentElement.classList.remove('seance');
  }, [monde]);
  if (fini) return null;
  return (
    <div className={s.prise} role="dialog" aria-label="Tampon de la Poste">
      <h2 className={s.priseNom}>Tampon de la Poste</h2>
      <p className={s.priseInfos}>
        <strong>{poste.tourneesParJour} tournées par jour</strong>
        <span>Aux tapis roulants, à gauche du comptoir</span>
      </p>
      <button
        ref={bouton}
        type="button"
        className={s.priseBouton}
        onClick={() => {
          sound.click(1.06);
          setFini(true);
          void monde.rangerTampon().then(onFin);
        }}
      >
        Merci Floyd
      </button>
    </div>
  );
}
