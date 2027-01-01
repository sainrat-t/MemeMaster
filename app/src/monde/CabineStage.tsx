import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MACHINES, type Machine } from '../components/cabine/machines';
import { MiniJeuCabine, type FinDeSeance } from '../components/cabine/MiniJeuCabine';
import { ERREURS_MAX, niveauAtteint, precision } from '../components/cabine/regles';
import type { BilanSeance, Cabine, SeanceLancee } from '../hooks/useCabine';
import { sound } from '../poc/sound.js';
import { PastilleBobines } from '../ui/CompteurBobines';
import { GainBobines } from './GainBobines';
import type { Monde } from './moteur';
import s from './MondeStage.module.css';

type Etape =
  | { nom: 'depart' | 'compte' }
  | { nom: 'jeu'; seance: SeanceLancee }
  | { nom: 'bilan'; bilan: BilanSeance; bourree: boolean };

/** Une séance devant une des cinq machines : il met son casque, le mini-jeu couvre l'écran, puis le bilan et les Bobines. */
export function CabineStage({ monde, cabine, machine, avatar, reduit, onCarnet, onFin }: {
  monde: Monde;
  cabine: Cabine;
  machine: Machine;
  avatar: Record<string, unknown> | null;
  reduit: boolean;
  onCarnet?: () => void;
  onFin: (message?: string) => void;
}) {
  const [etape, setEtape] = useState<Etape>({ nom: 'depart' });
  const [gain, setGain] = useState<{ montant: number; solde: number } | null>(null);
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
      void Promise.all([cabine.lancer(machine).catch(() => null), monde.mettreCasque()]).then(async ([seance]) => {
        if (!vivant.current) return;
        if (seance) return setEtape({ nom: 'jeu', seance });
        await monde.rangerCasque();
        if (vivant.current) onFin('Séance indisponible. Réessaie dans un instant.');
      });
    }
    return () => {
      vivant.current = false;
      document.documentElement.classList.remove('seance');
      monde.couvert = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const enJeu = etape.nom === 'jeu';
  useEffect(() => {
    monde.couvert = enJeu;
  }, [monde, enJeu]);

  useEffect(() => {
    if (etape.nom === 'bilan') bouton.current?.focus({ preventScroll: true });
  }, [etape.nom]);

  const quitter = async (ensuite?: () => void) => {
    if (range.current) return;
    range.current = true;
    sound.click(1.06);
    setEtape({ nom: 'compte' });
    await monde.rangerCasque();
    if (!vivant.current) return;
    onFin();
    ensuite?.();
  };

  const terminer = useCallback(
    async (seance: SeanceLancee, f: FinDeSeance) => {
      setEtape({ nom: 'compte' });
      monde.couvert = false;
      const bilan = await cabine.finir(seance.id, f).catch((): BilanSeance => ({
        finie: f.finie,
        niveau: niveauAtteint(f.reussis),
        precision: Math.round(precision(f.notes) * 100),
        serie: f.serie,
        bobines: 0,
        solde: 0,
        record: false,
        avecElle: 0,
      }));
      if (!vivant.current) return;
      if (bilan.finie) sound.pecheTrophee(6);
      else if (bilan.bobines > 0) sound.pecheTrophee(1);
      setEtape({ nom: 'bilan', bilan, bourree: f.notes.miss >= ERREURS_MAX });
      if (bilan.bobines > 0) setGain({ montant: bilan.bobines, solde: bilan.solde });
    },
    [monde, cabine],
  );

  if (etape.nom === 'jeu') {
    return (
      <MiniJeuCabine
        graine={etape.seance.graine}
        machine={machine}
        avatar={avatar}
        paie={cabine.paie}
        reduit={reduit}
        onFin={(f) => void terminer(etape.seance, f)}
      />
    );
  }

  const compteur = gain && <GainBobines {...gain} depuis={pastille} reduit={reduit} />;
  if (etape.nom !== 'bilan') return compteur;

  const { bilan, bourree } = etape;
  return (
    <>
      {compteur}
      <div className={s.prise} role="dialog" aria-label="Bilan de la séance">
        <h2 className={s.priseNom}>{bilan.finie ? 'Séance réussie' : bourree ? 'La cassette a bourré' : 'Séance arrêtée'}</h2>
        <p className={s.priseInfos}>
          {!bilan.finie && <strong>Niveau {bilan.niveau}</strong>}
          <span>Précision {bilan.precision} %</span>
          {bilan.serie >= 5 && <span>Série ×{bilan.serie}</span>}
          {bilan.record && <span>Nouveau record</span>}
          {bilan.bobines > 0 && (
            <span ref={pastille}>
              <PastilleBobines montant={bilan.bobines} signe="+" />
            </span>
          )}
        </p>
        {bilan.avecElle > 0 && (
          <p className={s.priseInfos}>
            <span>{bilan.avecElle === 1 ? 'Première' : `${bilan.avecElle}e`} séance avec {MACHINES[machine].avec}</span>
          </p>
        )}
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
          {onCarnet && (
            <button type="button" className="ilec-btn ilec-btn--s ilec-btn--lagoon" onClick={() => void quitter(onCarnet)}>
              Carnet de cabine
            </button>
          )}
          <button ref={bouton} type="button" className={s.priseBouton} style={{ paddingInline: 28 }} onClick={() => void quitter()}>
            Terminer
          </button>
        </div>
      </div>
    </>
  );
}

/** Émile vient de donner un casque : le joueur le montre, comme la canne de Joseph et le tampon de Floyd. */
export function RemiseCasque({ monde, cabine, onFin }: { monde: Monde; cabine: Cabine; onFin: () => void }) {
  const [fini, setFini] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    document.documentElement.classList.add('seance');
    monde.montrerCasque();
    sound.pecheTrophee(2);
    bouton.current?.focus({ preventScroll: true });
    return () => document.documentElement.classList.remove('seance');
  }, [monde]);
  if (fini) return null;
  return (
    <div className={s.prise} role="dialog" aria-label="Casque de projectionniste">
      <h2 className={s.priseNom}>Casque de projectionniste</h2>
      <p className={s.priseInfos}>
        <strong>{cabine.seancesParJour} séances par jour</strong>
        <span>Devant la machine de ton choix</span>
      </p>
      <button
        ref={bouton}
        type="button"
        className={s.priseBouton}
        onClick={() => {
          sound.click(1.06);
          setFini(true);
          void monde.rangerCasque().then(onFin);
        }}
      >
        Merci Émile
      </button>
    </div>
  );
}
