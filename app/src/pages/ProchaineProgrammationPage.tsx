// Lieu village : Programme · Le Mur 3D « Prochainement » (diorama plein écran)
import React, { useCallback, useState } from 'react';
import { BookOpen, Sparkles, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { RoomNumber } from '../api/types';
import { ProgrammeWallStage } from '../components/ProgrammeWallStage';
import { useApp } from '../context/AppContext';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { CATEGORIES, FR } from '../i18n/fr';
import { REPLIQUES } from '../i18n/repliques';
import { sound } from '../poc/sound.js';
import {
  Bouton,
  Carte,
  CompteurScore,
  Etiquette,
  Feuille,
  LigneCarte,
  Replique,
} from '../ui';
import d from './DioramaScreens.module.css';
import s from './V0Screens.module.css';

export function ProchaineProgrammationPage() {
  const navigate = useNavigate();
  const { prefs } = useApp();
  const semaine = useSemaine();
  const prog = useProgrammation();

  const [combosOuvert, setCombosOuvert] = useState(false);
  const [noticeOuverte, setNoticeOuverte] = useState(false);
  const [sallesOuvert, setSallesOuvert] = useState(false);

  const preview = prog.prochaineProgrammation?.preview;
  const manquantes = Math.max(0, 5 - prog.nbSallesRemplies);
  const replique =
    manquantes === 0
      ? REPLIQUES.programmationComplete
      : REPLIQUES.programmationIncomplete(manquantes);

  const handleSelectRoom = useCallback(
    (salle: number) => {
      sound.click(1.04);
      navigate(`/programme/choisir/${salle}`);
    },
    [navigate],
  );

  const handleProgrammerCta = () => {
    sound.click(1.06);
    const premiereVide = prog.sallesProchaines.find((it) => !it.slot);
    if (premiereVide) {
      navigate(`/programme/choisir/${premiereVide.salle}`);
    } else {
      setSallesOuvert(true);
    }
  };

  const multiStr = (preview?.static_total_multi ?? 1).toFixed(2).replace('.', ',');

  return (
    <div className={d.dioramaViewport} data-moment={semaine.moment}>
      {/* Scène 3D plein écran : Mur lambrissé + 5 cadres 3D sous spots laiton */}
      <div className={d.dioramaCanvasLayer}>
        <ProgrammeWallStage
          mode="prochaine"
          salles={prog.sallesProchaines}
          reducedMotion={prefs.reduced_motion}
          onSelectRoom={handleSelectRoom}
        />
      </div>

      {/* En-tête parchemin fin (fidèle Planche 1 #2) */}
      <header className={d.parchmentHeader}>
        <div>
          <h1 className={d.parchmentTitle}>PROCHAINEMENT</h1>
          <span className={d.parchmentSub}>
            {prog.nbSallesRemplies}/5 salles · {semaine.compteAReboursVerrouillage}
          </span>
        </div>

        <div className={d.hudRight}>
          <button
            type="button"
            className={`${d.hudPill} ${d.hudPillCompact} ${d.hudPillGold}`}
            onClick={() => {
              sound.click(1.02);
              setCombosOuvert(true);
            }}
            aria-label="Voir le multiplicateur et les combos allumés"
          >
            <Sparkles size={12} aria-hidden="true" />
            <span>×{multiStr}</span>
          </button>
          <button
            type="button"
            className={`${d.hudPill} ${d.hudPillCompact}`}
            onClick={() => {
              sound.click(1.0);
              navigate('/programme/en-cours');
            }}
          >
            {FR.segments.enCours}
          </button>
        </div>
      </header>

      {/* Zone basse flottante sur le tapis velours bordeaux */}
      <div className={d.hudBottom}>
        <div className={d.hudBottomCenter}>
          <span className={d.programmeCaption}>
            {FR.verrouillagePrefix} {semaine.libelleVerrouillageCourt}
          </span>

          <div className={d.hudBottomActions}>
            <button type="button" className={d.programmeCta} onClick={handleProgrammerCta}>
              {manquantes > 0 ? 'Programmer un film' : 'Modifier mes 5 salles'}
            </button>
            {prog.nbSallesRemplies > 0 && manquantes > 0 && (
              <button
                type="button"
                className={`${d.hudPill} ${d.hudPillDark}`}
                onClick={() => {
                  sound.click(1.0);
                  setSallesOuvert(true);
                }}
              >
                Gérer
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Feuille Détails Multi & Combos allumés (zéro suggestion, M§0.3 #1) */}
      <Feuille
        ouverte={combosOuvert}
        titre="MULTI & COMBOS ALLUMÉS"
        onFermer={() => setCombosOuvert(false)}
      >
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

        <Carte
          categorie="COMBOS ALLUMÉS"
          action={<Etiquette ton="neutre">{preview?.combos.length ?? 0}</Etiquette>}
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
            <LigneCarte dim libelle="Aucun combo allumé pour le moment." />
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

        <Bouton
          variante="secondaire"
          plein
          onClick={() => {
            sound.click(1.0);
            setCombosOuvert(false);
            setNoticeOuverte(true);
          }}
        >
          <BookOpen size={15} aria-hidden="true" />
          {FR.reglesCombos}
        </Bouton>

        <Replique
          qui={replique.qui}
          expression={replique.expression}
          texte={replique.texte}
        />
      </Feuille>

      {/* Feuille Gestion rapide des 5 salles (changer / retirer un film) */}
      <Feuille
        ouverte={sallesOuvert}
        titre="MES 5 SALLES"
        onFermer={() => setSallesOuvert(false)}
      >
        <div className={s.listeSallesSheet}>
          {prog.sallesProchaines.map((item) => (
            <div
              key={item.salle}
              className={`${s.salleChoixLigne}${item.slot ? ` ${s.salleChoixActuel}` : ''}`}
            >
              <button
                type="button"
                className={s.salleChoixBtn}
                onClick={() => {
                  sound.click(1.04);
                  setSallesOuvert(false);
                  navigate(`/programme/choisir/${item.salle}`);
                }}
              >
                <span className={s.salleChoixNum}>Salle {item.salle}</span>
                <span className={s.salleChoixTexte}>
                  {item.slot ? item.slot.title : 'Choisir un film…'}
                </span>
              </button>
              {item.slot && (
                <button
                  type="button"
                  className={s.salleChoixRetirer}
                  aria-label={`Retirer le film de la salle ${item.salle}`}
                  onClick={() => {
                    sound.click(0.92);
                    void prog.retirerSalle(item.salle as RoomNumber);
                  }}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          ))}
        </div>
      </Feuille>

      {/* Feuille Règles complètes des combos */}
      <Feuille
        ouverte={noticeOuverte}
        titre={FR.reglesCombos}
        onFermer={() => setNoticeOuverte(false)}
      >
        <Replique qui="boby" expression="calcul" texte={FR.aucuneAideCombos} />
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
    </div>
  );
}
