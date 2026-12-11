// Lieu village (B3) : Le mur « Prochainement »
import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProgrammation, type SalleFixe } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import type { MomentDuJour } from '../domain/semaine';
import type { RoomNumber } from '../api/types';
import { sound } from '../poc/sound.js';
import {
  Carte,
  CompteurScore,
  Etiquette,
  Feuille,
  LieuScreen,
  LigneCarte,
  PlaceSalle,
  Replique,
  Segment,
} from '../ui';
import s from './V0Screens.module.css';

interface SceneMurProps {
  salles: SalleFixe[];
  moment: MomentDuJour;
  compteARebours: string;
  onChoisirSalle: (salle: RoomNumber) => void;
  onRetirerSalle: (salle: RoomNumber) => void;
}

/**
 * Scène du mur « Prochainement » (100 % props, jamais de fetch — règle 3 B3).
 * Affiche strictement 5 salles fixes numérotées 1..5 (règle 5 B3).
 */
function SceneMurProchainement({
  salles,
  moment,
  compteARebours,
  onChoisirSalle,
  onRetirerSalle,
}: SceneMurProps) {
  return (
    <div className={s.sceneBloc} data-moment={moment}>
      <div className={s.sceneEntete}>
        <span className={s.sceneTitre}>{CATEGORIES.prochaineProgrammation}</span>
        <Etiquette ton="accent">{compteARebours}</Etiquette>
      </div>

      <div className={s.grille5}>
        {salles.map((item) => (
          <PlaceSalle
            key={item.salle}
            salle={item.salle}
            etat={item.slot ? 'brouillon' : 'vide'}
            decor={item.decor}
            film={
              item.slot
                ? {
                    title: item.slot.title,
                    posterPath: item.slot.poster_path,
                    rarity: item.slot.current_rarity,
                    caseDisplayName: item.slot.case_display_name,
                    caseTier: item.slot.case_tier,
                    stickerCount: item.slot.stickers.length,
                  }
                : null
            }
            onClick={() => onChoisirSalle(item.salle)}
            onRetirer={item.slot ? () => onRetirerSalle(item.salle) : undefined}
          />
        ))}
      </div>
    </div>
  );
}

export function ProchaineProgrammationPage() {
  const navigate = useNavigate();
  const semaine = useSemaine();
  const prog = useProgrammation();
  const [noticeOuverte, setNoticeOuverte] = useState(false);

  const preview = prog.prochaineProgrammation?.preview;
  const manquantes = Math.max(0, 5 - prog.nbSallesRemplies);
  const replique =
    manquantes === 0
      ? REPLIQUES.programmationComplete
      : REPLIQUES.programmationIncomplete(manquantes);

  return (
    <LieuScreen
      scene={
        <SceneMurProchainement
          salles={prog.sallesProchaines}
          moment={semaine.moment}
          compteARebours={semaine.compteAReboursVerrouillage}
          onChoisirSalle={(salle) => {
            sound.click(1.04);
            navigate(`/programme/choisir/${salle}`);
          }}
          onRetirerSalle={(salle) => {
            sound.click(0.92);
            void prog.retirerSalle(salle);
          }}
        />
      }
      panneau={
        <>
          <Segment
            ariaLabel={FR.maProgrammation}
            valeur="prochaine"
            options={[
              { value: 'en-cours', label: FR.segments.enCours },
              { value: 'prochaine', label: FR.segments.prochaine },
            ]}
            onChange={(val) => {
              if (val === 'en-cours') navigate('/programme/en-cours');
            }}
          />

          <CompteurScore
            mode="multi"
            etiquette={CATEGORIES.multi}
            multi={preview?.static_total_multi ?? 1}
            detail={
              preview
                ? `Base ${preview.static_base_multi.toFixed(2).replace('.', ',')}${
                    preview.static_times_multi > 1
                      ? ` × ${preview.static_times_multi.toFixed(2).replace('.', ',')}`
                      : ''
                  }${preview.pending_paris_count > 0 ? ` · ${preview.pending_paris_count} pari(s)` : ''}`
                : undefined
            }
          />

          {/* Uniquement les combos réellement remplis — zéro suggestion, zéro combo partiel (M§0.3 #1) */}
          <Carte
            categorie="COMBOS ALLUMÉS"
            action={
              <Etiquette ton="neutre">{preview?.combos.length ?? 0}</Etiquette>
            }
          >
            {preview && preview.combos.length > 0 ? (
              preview.combos.map((combo) => (
                <LigneCarte
                  key={combo.code}
                  libelle={combo.display_name}
                  sousTexte={combo.detail}
                  valeur={`+${combo.multi_add.toFixed(1).replace('.', ',')}`}
                />
              ))
            ) : (
              <LigneCarte
                dim
                libelle="Aucun combo allumé pour le moment."
              />
            )}
          </Carte>

          {preview && preview.alerts.length > 0 && (
            <Carte categorie="ALERTES">
              {preview.alerts.map((al, i) => (
                <div key={`${al.code}-${i}`} className={s.alerteCarte}>
                  {al.message}
                </div>
              ))}
            </Carte>
          )}

          <button
            type="button"
            className={`${s.ligneAction} ${s.ligneActionBouton}`}
            onClick={() => {
              sound.click(1.0);
              setNoticeOuverte(true);
            }}
          >
            <span>{FR.reglesCombos}</span>
            <span className={s.ligneActionDroite}>
              <ChevronRight size={16} aria-hidden="true" />
            </span>
          </button>

          <Replique
            qui={replique.qui}
            expression={replique.expression}
            texte={replique.texte}
          />

          <Feuille
            ouverte={noticeOuverte}
            titre={FR.reglesCombos}
            onFermer={() => setNoticeOuverte(false)}
          >
            <Replique qui="staff" texte={FR.aucuneAideCombos} />
            {(prog.reglesCombos?.combos || []).map((rule) => (
              <Carte key={rule.code} categorie={rule.family}>
                <LigneCarte
                  libelle={rule.display_name}
                  sousTexte={rule.condition}
                  valeur={`+${rule.multi_add.toFixed(1).replace('.', ',')}`}
                />
              </Carte>
            ))}
          </Feuille>
        </>
      }
    />
  );
}
