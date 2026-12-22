// Labo du monde explorable : même scène que La Place, avec des données factices (?moment=jour|soir|nuit).
import React, { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { MomentDuJour } from '../domain/semaine';
import { libelleAction } from '../monde/libelles';
import { MondeStage } from '../monde/MondeStage';
import type { FilmSalle, Personnage } from '../monde/types';

const TITRES = ['La Dernière Bobine', null, 'Minuit au Palace', 'Le Groom', null];
const OFFRES = ['Le Phare', 'Minuit au Palace', 'Ruy Blas'].map((titre) => ({ titre, url: null }));
const AMIS: Personnage[] = [
  { id: 'lea', nom: '@lea', avatar: { espece: 'chat', fourrure: 1, tenue: 'confiseur', chapeau: 'beret' } },
  { id: 'tom', nom: '@tom', avatar: { espece: 'ours', fourrure: 0, tenue: 'projectionniste', chapeau: 'casquette' } },
];

export function LabMondePage() {
  const [q] = useSearchParams();
  const m = q.get('moment');
  const moment: MomentDuJour = m === 'soir' || m === 'nuit' ? m : 'jour';
  const films = useMemo<FilmSalle[]>(() => TITRES.map((titre, i) => ({ salle: i + 1, titre, url: null })), []);
  const vides = useMemo<FilmSalle[]>(() => [1, 2, 3, 4, 5].map((salle) => ({ salle, titre: null, url: null })), []);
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
        mouvementReduit={false}
        libelle={(id) =>
          libelleAction(id, { packsPrets: 2, sallesRemplies: 3, semaineVerrouillee: false, aLaffiche: false, nonLus: 1, offres: OFFRES.length })
        }
        onAction={(id) => console.info('[labo] action', id)}
        onBoby={(r) => r?.line ?? null}
        onAmi={(id) => console.info('[labo] ami', id)}
      />
    </div>
  );
}
