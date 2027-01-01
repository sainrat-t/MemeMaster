// La première visite du cinéma avec Boby (manifeste §16) : personnage, pack, film à l'affiche, cassettes, téléphone, compte.
// Elle ne se saute pas ; `App.tsx` y ramène tant que `tutorial_completed` est faux.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { eteindreOrdinateur, OrdinateurRetro, ordinateurAllume } from '../components/OrdinateurRetro';
import { AccountFlow } from '../components/ui/onboarding/AccountFlow';
import { ChoixPersonnage } from '../components/ui/onboarding/ChoixPersonnage';
import { VisiteCinema } from '../components/ui/onboarding/VisiteCinema';
import {
  clearTutorialStage,
  getTutorialStage,
  setTutorialStage,
  TUTORIAL_STAGES,
  type TutorialStage,
} from '../components/ui/onboarding/tutorialStage';
import { useApp } from '../context/AppContext';
import { usePacks } from '../hooks/usePacks';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import type { FilmSalle } from '../monde/types';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { trackEvent } from '../utils/analytics';
import { TapesCaddyPage } from './TapesCaddyPage';

const rang = (e: TutorialStage) => TUTORIAL_STAGES.indexOf(e);
const auMoins = (e: TutorialStage, min: TutorialStage) => (rang(e) < rang(min) ? min : e);

/** « dimanche, 20 h » */
function jourEtHeure(d: Date, timeZone: string): string {
  const jour = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone }).format(d);
  const [h, min] = new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone }).format(d).split(':');
  return `${jour}, ${Number(h)} h${min === '00' ? '' : ` ${min}`}`;
}

export function TutorialPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const { user, prefs, refreshAll, showToast } = useApp();
  const prog = useProgrammation();
  const packs = usePacks();
  const semaine = useSemaine();
  const [memoire, setMemoire] = useState(getTutorialStage);
  const [ordinateur, setOrdinateur] = useState(ordinateurAllume);
  const cassettes = params.get('vue') === 'cassettes';
  const filmChoisi =
    (location.state as { filmChoisi?: { titre: string; salle: number } } | null)?.filmChoisi ?? null;

  // Un joueur déjà équipé garde son personnage, puis déroule toute la visite (boite -> programme -> collection -> telephone).
  // Garde-fou : s'il n'a plus de pack bonus à l'étape boite (ex. coupure après ouverture), on reprend au bureau.
  let etape = memoire;
  if (user?.avatar?.espece) etape = auMoins(etape, 'boite');
  if (user?.avatar?.espece && user.bonus_boosters <= 0) etape = auMoins(etape, 'programme');
  if (cassettes && rang(etape) >= rang('collection')) etape = auMoins(etape, 'telephone');

  useEffect(() => {
    setTutorialStage(etape);
    setMemoire(etape);
    trackEvent('tuto_step_view', { step: rang(etape), name: etape });
    if (rang(etape) > rang('programme')) {
      eteindreOrdinateur();
      setOrdinateur(false);
    }
  }, [etape]);

  const films = useMemo<FilmSalle[]>(
    () =>
      prog.sallesProchaines.map(({ salle, slot, cardId }) => ({
        salle,
        titre: slot?.title ?? null,
        url: slot?.poster_path ? resolveTmdbPosterUrl(slot.poster_path) : null,
        carte: cardId,
      })),
    [prog.sallesProchaines],
  );

  const termine = useRef(false);
  const terminer = async () => {
    if (termine.current) return;
    termine.current = true;
    try {
      await api.completeTutorial();
      await refreshAll();
      trackEvent('tuto_complete', { skipped: false });
      clearTutorialStage();
      navigate('/', { replace: true });
    } catch (err) {
      // On reste là : un nouvel essai suffit
      termine.current = false;
      showToast(err instanceof Error ? err.message : 'Connexion impossible. Réessaie dans un instant.');
    }
  };

  if (!user || user.tutorial_completed) return <Navigate to="/" replace />;

  if (etape === 'character') return <ChoixPersonnage onChoisi={() => setMemoire('boite')} />;
  if (etape === 'account') return <AccountFlow laterLabel="Plus tard" doneLabel="Entrer dans mon cinéma" onDone={() => void terminer()} />;
  if (cassettes) return <TapesCaddyPage tutorialMode onFermer={() => navigate('/tutorial', { replace: true })} />;

  const premiereSalle = films.find((f) => f.titre);
  const choisi = filmChoisi ?? (premiereSalle ? { titre: premiereSalle.titre!, salle: premiereSalle.salle } : null);
  return (
    <div style={{ position: 'fixed', inset: 0 }}>
      <VisiteCinema
        cle={user.id}
        accueil={{
          etape,
          film: choisi,
          verrou: jourEtHeure(semaine.prochainVerrouillage, semaine.timezone),
          packs: packs.disponibles,
          fini: () => (user.is_guest ? setMemoire('account') : void terminer()),
        }}
        avatar={(user.avatar ?? null) as unknown as Record<string, unknown> | null}
        pseudo={user.username?.replace(/^@/, '') || 'Ma loge'}
        moment={semaine.moment}
        films={films}
        mouvementReduit={prefs.reduced_motion || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)}
        couvert={ordinateur}
        onOuvrirPack={() => navigate('/open?from=tutorial&type=global&mode=bonus')}
        onOrdinateur={() => setOrdinateur(true)}
        onCassettes={() => navigate('/tutorial?vue=cassettes')}
      />
      {ordinateur && etape === 'programme' && (
        <OrdinateurRetro
          seule="programme"
          onEteindre={() => setOrdinateur(false)}
          onChoisirSalle={(n) => navigate(`/programme/choisir/${n}`, { state: { retour: '/tutorial', retourLabel: "Revenir à l'ordinateur" } })}
        />
      )}
    </div>
  );
}
