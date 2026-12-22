// Labo du monde explorable : même scène que La Place, avec des données factices (?moment=jour|soir|nuit).
import React, { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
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

function LabMondeContent() {
  const [q] = useSearchParams();
  const m = q.get('moment');
  const moment: MomentDuJour = m === 'soir' || m === 'nuit' ? m : 'jour';
  const films = useMemo<FilmSalle[]>(() => TITRES.map((titre, i) => ({ salle: i + 1, titre, url: null })), []);
  const vides = useMemo<FilmSalle[]>(() => [1, 2, 3, 4, 5].map((salle) => ({ salle, titre: null, url: null })), []);
  const { isOpen, closePhone, launchApp } = usePhoneNav();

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
          libelleAction(id, { packsPrets: 2, sallesRemplies: 3, semaineVerrouillee: false, aLaffiche: false, nonLus: 1, offres: OFFRES.length })
        }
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
