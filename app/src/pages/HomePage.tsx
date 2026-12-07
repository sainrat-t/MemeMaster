// Lieu village (B3) : La place
import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { usePacks } from '../hooks/usePacks';
import { useProgrammation, type SalleFixe } from '../hooks/useProgrammation';
import { useQuetes } from '../hooks/useQuetes';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import type { MomentDuJour } from '../domain/semaine';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, LigneCarte, PlaceSalle, Replique } from '../ui';
import s from './V0Screens.module.css';

interface ScenePlaceProps {
  sallesEnCours: SalleFixe[];
  moment: MomentDuJour;
  libelleTapeReport: string;
  onOuvrirEnCours: () => void;
}

/**
 * Scène 100 % pilotée par props (règle 3 B3 — aucun fetch interne).
 * En v0 : la marquise VHS avec les 5 salles verrouillées de la programmation en cours.
 * En B3 : la façade 3D toon du petit cinéma, éclairée selon `moment`.
 */
function SceneLaPlace({ sallesEnCours, moment, libelleTapeReport, onOuvrirEnCours }: ScenePlaceProps) {
  return (
    <div className={s.sceneBloc} data-moment={moment}>
      <div className={s.sceneEntete}>
        <span className={s.sceneTitre}>{CATEGORIES.programmationEnCours}</span>
        <Etiquette ton="neutre">{moment}</Etiquette>
      </div>

      <div className={s.grille5}>
        {sallesEnCours.map((item) => (
          <PlaceSalle
            key={item.salle}
            salle={item.salle}
            etat={item.slot ? 'verrouillee' : 'vide'}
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
            onClick={onOuvrirEnCours}
          />
        ))}
      </div>

      <div className={s.marquiseDate}>
        {CATEGORIES.tapeReport} · {libelleTapeReport}
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const packs = usePacks();
  const quetes = useQuetes();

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
          sallesEnCours={prog.sallesEnCours}
          moment={semaine.moment}
          libelleTapeReport={semaine.libelleTapeReportCourt}
          onOuvrirEnCours={() => {
            sound.click(1.0);
            navigate('/programme/en-cours');
          }}
        />
      }
      panneau={
        <>
          <Link to="/programme" className={s.lienCarte} onClick={() => sound.click(1.0)}>
            <Carte
              categorie={`${CATEGORIES.prochaineProgrammation} · ${prog.nbSallesRemplies}/5`}
              action={<Etiquette ton="accent">{semaine.compteAReboursVerrouillage}</Etiquette>}
            >
              <LigneCarte
                libelle={`${FR.verrouillagePrefix} ${semaine.libelleVerrouillageCourt}`}
                valeur={<ChevronRight size={16} aria-hidden="true" />}
              />
            </Carte>
          </Link>

          <Bouton
            variante="principal"
            plein
            to="/open"
            onClick={() => sound.click(1.06)}
          >
            {packs.labelBouton}
          </Bouton>

          {prog.dernierReport && (
            <Link to="/tape-report" className={s.ligneAction} onClick={() => sound.click(1.0)}>
              <span>{CATEGORIES.tapeReport} · {prog.dernierReport.week_key}</span>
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

          <Replique qui={repliqueMoment.qui} texte={repliqueMoment.texte} />
        </>
      }
    />
  );
}
