// Lieu village (B3) : La place
import React from 'react';
import { ChevronRight, Lock } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { AvatarConfig, RoomNumber } from '../api/types';
import { CinemaFacadeStage, type FacadeFilmSlot } from '../components/CinemaFacadeStage';
import { useApp } from '../context/AppContext';
import type { MomentDuJour } from '../domain/semaine';
import { usePacks } from '../hooks/usePacks';
import { useProgrammation, type SalleFixe } from '../hooks/useProgrammation';
import { useQuetes } from '../hooks/useQuetes';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, LigneCarte, PlaceSalle, Replique } from '../ui';
import s from './V0Screens.module.css';

interface ScenePlaceProps {
  programmationEnCours: FacadeFilmSlot[];
  sallesProchaines: SalleFixe[];
  nbSallesRemplies: number;
  moment: MomentDuJour;
  avatar: AvatarConfig;
  reducedMotion: boolean;
  compteAReboursVerrouillage: string;
  libelleVerrouillageCourt: string;
  onChoisirSalle: (salle: RoomNumber) => void;
}

/**
 * Scène 100 % pilotée par props (règle 3 B3 — aucun fetch interne).
 * Affiche la façade 3D toon du cinéma (« La place » : marquise + affiches de la programmation
 * en cours + Boby devant le guichet + lumière jour/soir/nuit) au-dessus des 5 salles fixes
 * directement cliquables de la Prochaine programmation.
 */
function SceneLaPlace({
  programmationEnCours,
  sallesProchaines,
  nbSallesRemplies,
  moment,
  avatar,
  reducedMotion,
  compteAReboursVerrouillage,
  libelleVerrouillageCourt,
  onChoisirSalle,
}: ScenePlaceProps) {
  return (
    <div className={s.sceneBloc} data-moment={moment}>
      <CinemaFacadeStage
        programmationEnCours={programmationEnCours}
        momentDuJour={moment}
        avatar={avatar}
        reducedMotion={reducedMotion}
      />

      <div className={s.sceneEntete}>
        <span className={s.sceneTitre}>
          {CATEGORIES.prochaineProgrammation} · {nbSallesRemplies}/5
        </span>
        <Etiquette ton="accent">{compteAReboursVerrouillage}</Etiquette>
      </div>

      <div className={s.grille5}>
        {sallesProchaines.map((item) => (
          <PlaceSalle
            key={item.salle}
            salle={item.salle}
            etat={item.slot ? 'brouillon' : 'vide'}
            decor={item.decor}
            compact
            film={
              item.slot
                ? {
                    title: item.slot.title,
                    posterPath: item.slot.poster_path,
                    rarity: item.slot.current_rarity,
                    caseDisplayName: item.slot.case_display_name,
                    caseTier: item.slot.case_tier,
                  }
                : null
            }
            onClick={() => onChoisirSalle(item.salle)}
          />
        ))}
      </div>

      <div className={s.marquiseDate}>
        {FR.verrouillagePrefix} · {libelleVerrouillageCourt}
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const { user, prefs } = useApp();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const packs = usePacks();
  const quetes = useQuetes();

  // Masquée totalement s'il n'y a aucune programmation verrouillée en cours (ex. 1re semaine de jeu)
  const aProgrammationEnCours = Boolean(
    prog.programmationEnCours && prog.sallesEnCours.some((item) => Boolean(item.slot)),
  );
  const nbSallesEnCours = prog.sallesEnCours.filter((item) => Boolean(item.slot)).length;

  const facadeFilms: FacadeFilmSlot[] = prog.sallesEnCours.map((item) => ({
    salle: item.salle,
    title: item.slot?.title ?? null,
    posterPath: item.slot?.poster_path ?? null,
  }));

  const repliqueMoment =
    semaine.moment === 'nuit'
      ? REPLIQUES.accueilNuit
      : semaine.moment === 'soir'
        ? REPLIQUES.accueilSoir
        : REPLIQUES.accueilJour;

  return (
    <LieuScreen
      scene={
        <SceneLaPlace
          programmationEnCours={facadeFilms}
          sallesProchaines={prog.sallesProchaines}
          nbSallesRemplies={prog.nbSallesRemplies}
          moment={semaine.moment}
          avatar={user?.avatar ?? null}
          reducedMotion={prefs.reduced_motion}
          compteAReboursVerrouillage={semaine.compteAReboursVerrouillage}
          libelleVerrouillageCourt={semaine.libelleVerrouillageCourt}
          onChoisirSalle={(salle) => {
            sound.click(1.02);
            navigate(`/programme/choisir/${salle}`);
          }}
        />
      }
      panneau={
        <>
          <Bouton
            variante="principal"
            plein
            to="/open"
            onClick={() => sound.click(1.06)}
          >
            {packs.labelBouton}
          </Bouton>

          <Link to="/programme" className={s.ligneAction} onClick={() => sound.click(1.0)}>
            <span>Composer {FR.prochaineProgrammation.toLowerCase()}</span>
            <span className={s.ligneActionDroite}>
              <Etiquette ton="neutre">{prog.nbSallesRemplies}/5</Etiquette>
              <ChevronRight size={16} aria-hidden="true" />
            </span>
          </Link>

          {aProgrammationEnCours && (
            <Link to="/programme/en-cours" className={s.lienCarte} onClick={() => sound.click(1.0)}>
              <Carte
                categorie={`${CATEGORIES.programmationEnCours} · ${nbSallesEnCours}/5`}
                action={
                  <Etiquette ton="or">
                    <Lock size={11} aria-hidden="true" />
                    {semaine.libelleTapeReportCourt}
                  </Etiquette>
                }
              >
                <LigneCarte
                  libelle={`${CATEGORIES.tapeReport} · ${semaine.libelleTapeReport}`}
                  sousTexte={FR.aucunChiffreAvantReport}
                  valeur={<ChevronRight size={16} aria-hidden="true" />}
                />
              </Carte>
            </Link>
          )}

          {prog.dernierReport && (
            <Link to="/tape-report" className={s.ligneAction} onClick={() => sound.click(1.0)}>
              <span>
                {CATEGORIES.tapeReport} · {prog.dernierReport.week_key}
              </span>
              <span className={s.ligneActionDroite}>
                <Etiquette ton="or">
                  {Math.round(prog.dernierReport.final_score).toLocaleString('fr-FR')} pts
                </Etiquette>
                <ChevronRight size={16} aria-hidden="true" />
              </span>
            </Link>
          )}

          <Link to="/quests" className={s.ligneAction} onClick={() => sound.click(1.0)}>
            <span>Quêtes du jour</span>
            <span className={s.ligneActionDroite}>
              <span>
                {quetes.terminees}/{quetes.totalJour}
              </span>
              <ChevronRight size={16} aria-hidden="true" />
            </span>
          </Link>

          <Replique
            qui={repliqueMoment.qui}
            expression={repliqueMoment.expression}
            texte={repliqueMoment.texte}
          />
        </>
      }
    />
  );
}
