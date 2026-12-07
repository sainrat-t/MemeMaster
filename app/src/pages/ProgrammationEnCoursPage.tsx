// Lieu village (B3) : Les 5 portes
import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useCineClub } from '../hooks/useCineClub';
import { useProgrammation, type SalleFixe } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import type { MomentDuJour } from '../domain/semaine';
import { sound } from '../poc/sound.js';
import {
  Carte,
  Etiquette,
  Feuille,
  LieuScreen,
  LigneCarte,
  PlaceSalle,
  Replique,
  Segment,
} from '../ui';
import s from './V0Screens.module.css';

interface ScenePortesProps {
  salles: SalleFixe[];
  moment: MomentDuJour;
  semaineKey?: string;
}

/**
 * Scène des 5 portes verrouillées (100 % props, jamais de fetch — règle 3 B3).
 * Aucun chiffre ni score partiel de la semaine en cours (M§0.3 #2, M§10.1).
 */
function SceneLesCinqPortes({ salles, moment, semaineKey }: ScenePortesProps) {
  return (
    <div className={s.sceneBloc} data-moment={moment}>
      <div className={s.sceneEntete}>
        <span className={s.sceneTitre}>{CATEGORIES.programmationEnCours}</span>
        {semaineKey ? <Etiquette ton="or">{semaineKey}</Etiquette> : null}
      </div>

      <div className={s.grille5}>
        {salles.map((item) => (
          <PlaceSalle
            key={item.salle}
            salle={item.salle}
            etat={item.slot ? 'verrouillee' : 'vide'}
            decor={item.decor}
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
          />
        ))}
      </div>
    </div>
  );
}

export function ProgrammationEnCoursPage() {
  const navigate = useNavigate();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const club = useCineClub();
  const [adversaireOuvert, setAdversaireOuvert] = useState(false);

  const enCours = prog.programmationEnCours;
  const duel = club.duel;
  const brouillardLeve = Boolean(enCours?.fog_lifted ?? duel?.fog_lifted);

  return (
    <LieuScreen
      scene={
        <SceneLesCinqPortes
          salles={prog.sallesEnCours}
          moment={semaine.moment}
          semaineKey={enCours?.week_key}
        />
      }
      panneau={
        <>
          <Segment
            ariaLabel={FR.maProgrammation}
            valeur="en-cours"
            options={[
              { value: 'en-cours', label: FR.segments.enCours },
              { value: 'prochaine', label: FR.segments.prochaine },
            ]}
            onChange={(val) => {
              if (val === 'prochaine') navigate('/programme');
            }}
          />

          <Carte categorie={CATEGORIES.tapeReport}>
            <LigneCarte
              libelle={semaine.libelleTapeReport}
              sousTexte={FR.aucunChiffreAvantReport}
              valeur={<Etiquette ton="accent">{semaine.compteAReboursTapeReport}</Etiquette>}
            />
          </Carte>

          {duel && (
            <button
              type="button"
              className={`${s.ligneAction} ${s.ligneActionBouton}`}
              disabled={!brouillardLeve}
              onClick={() => {
                sound.click(1.0);
                setAdversaireOuvert(true);
              }}
            >
              <span>
                {FR.duel.tonAdversaire} : @{duel.opponent_handle}
              </span>
              <span className={s.ligneActionDroite}>
                <span>{brouillardLeve ? FR.duel.saProgrammation : FR.duel.cacheJusqua}</span>
                {brouillardLeve ? <ChevronRight size={16} aria-hidden="true" /> : null}
              </span>
            </button>
          )}

          <Replique
            qui={REPLIQUES.programmationVerrouillee.qui}
            texte={REPLIQUES.programmationVerrouillee.texte}
          />

          <Feuille
            ouverte={adversaireOuvert}
            titre={duel ? `${FR.duel.saProgrammation} · @${duel.opponent_handle}` : FR.duel.saProgrammation}
            onFermer={() => setAdversaireOuvert(false)}
          >
            <div className={s.grille5}>
              {(duel?.opponent_rooms || []).map((room) => (
                <PlaceSalle
                  key={room.room_number}
                  salle={room.room_number}
                  etat="verrouillee"
                  film={{
                    title: room.title,
                    posterPath: room.poster_path,
                    rarity: room.rarity,
                    caseDisplayName: room.case_display_name,
                  }}
                />
              ))}
            </div>
            <Replique qui="staff" texte={FR.aucunChiffreAvantReport} />
          </Feuille>
        </>
      }
    />
  );
}
