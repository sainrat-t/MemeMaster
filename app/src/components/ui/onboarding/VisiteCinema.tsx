import React, { useState } from 'react';
import type { MomentDuJour } from '../../../domain/semaine';
import { FILM, repliquesAccueil } from '../../../i18n/repliquesAccueil';
import { SEANCE_ERICKSON } from '../../../i18n/seanceErickson';
import { scenesAccueil } from '../../../monde/accueil';
import { libelleAction } from '../../../monde/libelles';
import { MondeStage, type Accueil } from '../../../monde/MondeStage';
import type { ActionId, FilmSalle } from '../../../monde/types';
import { Bouton, BulleBoby } from '../../../ui';

export interface VisiteCinemaProps {
  /** Change de joueur, change de visite. */
  cle: string;
  accueil: Accueil;
  avatar: Record<string, unknown> | null;
  pseudo: string;
  moment: MomentDuJour;
  films: FilmSalle[];
  mouvementReduit: boolean;
  /** L'ordinateur est posé devant. */
  couvert?: boolean;
  onOuvrirPack: () => void;
  onOrdinateur: () => void;
  onCassettes: () => void;
}

const AUCUN: never[] = [];
const RIEN = { packsPrets: 0, sallesRemplies: 0, semaineVerrouillee: false, aLaffiche: false, nonLus: 0, offres: 0 };

/** La première visite du cinéma : le joueur y marche vraiment, derrière Boby (manifeste §16). Elle ne se saute pas. */
export function VisiteCinema({ cle, accueil, avatar, pseudo, moment, films, mouvementReduit, couvert, onOuvrirPack, onOrdinateur, onCassettes }: VisiteCinemaProps) {
  const agir = (id: ActionId) => {
    if (id === 'boite') onOuvrirPack();
    else if (id === 'ordinateur') onOrdinateur();
    else if (id === 'carton') onCassettes();
  };
  const suite = {
    boite: { libelle: 'OPEN', agir: onOuvrirPack },
    programme: { libelle: "Allumer l'ordinateur", agir: onOrdinateur },
    collection: { libelle: 'Mes cassettes', agir: onCassettes },
    telephone: { libelle: 'Merci Boby', agir: accueil.fini },
  }[accueil.etape];
  return (
    <MondeStage
      cleIle={`accueil:${cle}`}
      accueil={accueil}
      moment={moment}
      avatar={avatar}
      pseudo={pseudo}
      enCours={AUCUN}
      prochaines={films}
      amis={AUCUN}
      offres={AUCUN}
      postIts={AUCUN}
      mouvementReduit={mouvementReduit}
      couvert={couvert}
      libelle={(id) => libelleAction(id, RIEN)}
      onAction={agir}
      secours={<VisiteEnTexte key={accueil.etape} accueil={accueil} {...suite} />}
    />
  );
}

/** Sans 3D : les mêmes phrases, et un bouton pour faire ce qu'il demande. */
function VisiteEnTexte({ accueil, libelle, agir }: { accueil: Accueil; libelle: string; agir: () => void }) {
  const [i, setI] = useState(0);
  const lignes = scenesAccueil(accueil.etape).flatMap((scene) => {
    const boby = repliquesAccueil(scene, accueil).map((texte) => ({ nom: 'Boby', texte }));
    if (scene === FILM.scene) boby.splice(FILM.rang, 0, ...SEANCE_ERICKSON.slice(0, -1).map((texte) => ({ nom: 'Erickson', texte })));
    return boby;
  });
  const derniere = i >= lignes.length - 1;
  return (
    <div className="ilec-place-dialogue">
      <BulleBoby {...lignes[Math.min(i, lignes.length - 1)]} aUneSuite={!derniere} onClick={derniere ? undefined : () => setI(i + 1)}>
        {derniere && (
          <Bouton variante="principal" plein onClick={agir}>
            {libelle}
          </Bouton>
        )}
      </BulleBoby>
    </div>
  );
}
