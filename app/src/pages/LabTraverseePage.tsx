// Labo de la traversée : `?avatar=ours`, `?fixe=1` sans mouvement. Elle recommence à l'arrivée.
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Traversee } from '../monde/Traversee';

export function LabTraverseePage() {
  const [q] = useSearchParams();
  const [tour, setTour] = useState(0);
  return (
    <Traversee
      key={tour}
      titre="Cap sur l’île de @milo"
      avatar={{ espece: q.get('avatar') ?? 'renard', fourrure: 0, tenue: 'mariniere', chapeau: 'beret' }}
      prete={!q.has('boucle')}
      onApproche={() => undefined}
      onArrivee={() => setTour((n) => n + 1)}
      mouvementReduit={q.has('fixe')}
    />
  );
}
