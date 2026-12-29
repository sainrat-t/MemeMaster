// Labo du monde explorable : même scène que La Place, avec des données factices (?moment=jour|soir|nuit, ?canne=1 pour pêcher).
import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Peche } from '../hooks/usePeche';
import type { MomentDuJour } from '../domain/semaine';
import { libelleAction } from '../monde/libelles';
import { MondeStage } from '../monde/MondeStage';
import type { FilmSalle, Personnage } from '../monde/types';
import { BoutonTelephone, PhoneNavProvider, Telephone, usePhoneNav } from '../ui';

const TITRES = ['La Dernière Bobine', null, 'Minuit au Palace', 'Le Groom', null];
const OFFRES = ['Le Phare', 'Minuit au Palace', 'Ruy Blas'].map((titre) => ({ titre, url: null }));
const POST_ITS = [
  { x: 260, y: 250, tilt: -5, paper: 0, message: 'Qui a vu Le Phare ?' },
  { x: 420, y: 330, tilt: 4, paper: 2, message: 'Moi ! Trois fois.' },
  { x: 900, y: 480, tilt: 7, paper: 1, message: 'Séance mercredi, je ramène le popcorn' },
  { x: 1280, y: 700, tilt: -3, paper: 13, message: 'Bravo Tom' },
];
const AMIS: Personnage[] = [
  { id: 'lea', nom: '@lea', avatar: { espece: 'chat', fourrure: 1, tenue: 'confiseur', chapeau: 'beret' } },
  { id: 'tom', nom: '@tom', avatar: { espece: 'ours', fourrure: 0, tenue: 'projectionniste', chapeau: 'casquette' } },
];

/** La pêche sans serveur : la canne vient de Joseph, ou tout de suite avec ?canne=1. */
function usePecheFactice(canneDeja: boolean): Peche {
  const [canne, setCanne] = useState(canneDeja);
  const [vers, setVers] = useState(3);
  return useMemo(
    () => ({
      canne, vers, versParJour: 3,
      recevoir: async () => setCanne(true),
      lancer: async () => {
        setVers((n) => n - 1);
        return { id: 'labo', rares: [] };
      },
      finir: async (_, { espece }) => espece && { espece, cm: Math.round((espece.cm[0] + espece.cm[1]) / 2), premiere: true, record: true, bobines: 5 * (1 + espece.niveau), solde: 1240 + 5 * (1 + espece.niveau) },
    }),
    [canne, vers],
  );
}

function LabMondeContent() {
  const [q] = useSearchParams();
  const m = q.get('moment');
  const moment: MomentDuJour = m === 'soir' || m === 'nuit' ? m : 'jour';
  const films = useMemo<FilmSalle[]>(() => TITRES.map((titre, i) => ({ salle: i + 1, titre, url: null })), []);
  const vides = useMemo<FilmSalle[]>(() => [1, 2, 3, 4, 5].map((salle) => ({ salle, titre: null, url: null })), []);
  const { isOpen, closePhone, launchApp } = usePhoneNav();
  const peche = usePecheFactice(q.has('canne'));

  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <MondeStage
        moment={moment}
        avatar={null}
        pseudo="Thibaut"
        enCours={vides}
        prochaines={films}
        amis={AMIS}
        offres={OFFRES}
        postIts={POST_ITS}
        mouvementReduit={false}
        libelle={(id) =>
          libelleAction(id, { packsPrets: 2, sallesRemplies: 3, semaineVerrouillee: false, aLaffiche: false, nonLus: 1, offres: OFFRES.length, vers: peche.vers })
        }
        peche={peche}
        onAction={(id) => console.info('[labo] action', id)}
        onBoby={(r) => r?.line ?? null}
        onAmi={(id) => console.info('[labo] ami', id)}
      />
      <BoutonTelephone />
      <Telephone
        open={isOpen}
        soldeBobines={1240}
        onClose={closePhone}
        onSelectApp={launchApp}
      />
    </div>
  );
}

export function LabMondePage() {
  return (
    <PhoneNavProvider>
      <LabMondeContent />
    </PhoneNavProvider>
  );
}
