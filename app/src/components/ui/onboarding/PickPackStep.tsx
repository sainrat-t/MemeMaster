import React from 'react';
import { Bouton, Carte, LieuScreen, Replique } from '../../../ui';
import { StepBar } from '../Coach';

interface PickPackStepProps {
  onSelectGlobal: () => void;
  onSkip: () => void;
}

/**
 * Étape bonus de tutoriel nettoyée de tous les anciens archétypes Shorts (9 packs thématiques).
 * Propose l'ouverture directe du pack cinéma bonus (5 films en salle, 1 Epic garantie).
 */
export function PickPackStep({ onSelectGlobal, onSkip }: PickPackStepProps) {
  return (
    <>
      <StepBar step={2} title="SECOND PACK BONUS" onSkip={onSkip} />
      <LieuScreen
        sombre
        panneau={
          <>
            <Carte categorie="PACK BONUS CINÉMA">
              <Replique
                qui="staff"
                texte="Ouvre ton deuxième pack gratuit : 5 cassettes de films en salle avec au moins une Epic garantie."
              />
              <Bouton variante="principal" plein onClick={onSelectGlobal}>
                OPEN · SECOND PACK
              </Bouton>
            </Carte>
          </>
        }
      />
    </>
  );
}
