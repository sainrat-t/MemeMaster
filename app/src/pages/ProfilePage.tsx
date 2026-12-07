// Lieu village (B3) : La loge du villageois
import React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { useVideotheque } from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import { Avatar, Bouton, Carte, Etiquette, LieuScreen, LigneCarte, Replique } from '../ui';
import s from './V0Screens.module.css';

export function ProfilePage() {
  const { user } = useApp();
  const { solde } = useBobines();
  const vid = useVideotheque();
  const prog = useProgrammation();
  const semaine = useSemaine();

  const handle = user?.username ? `@${user.username}` : 'Invité';

  return (
    <LieuScreen
      scene={
        <div className={s.sceneBloc} data-moment={semaine.moment}>
          <div className={s.profilEntete}>
            <Avatar
              playerId={user?.id}
              pseudo={user?.username || 'Invité'}
              avatar={user?.avatar ?? null}
              taille="lg"
            />
            <div className={s.profilInfos}>
              <h1 className={s.profilPseudo}>{handle}</h1>
              <div className={s.pucesLigne}>
                <Etiquette ton={user?.is_guest ? 'or' : 'succes'}>
                  {user?.is_guest ? 'Compte invité' : 'Compte lié'}
                </Etiquette>
                <Etiquette ton="neutre">{solde.toLocaleString('fr-FR')} {FR.bobines}</Etiquette>
              </div>
            </div>
          </div>
        </div>
      }
      panneau={
        <>
          <div className={s.grille2}>
            <div className={s.kpi}>
              <span className={s.kpiLabel}>{FR.videotheque}</span>
              <span className={s.kpiValeur}>{vid.cassettes.length}</span>
            </div>
            <div className={s.kpi}>
              <span className={s.kpiLabel}>{CATEGORIES.prochaineProgrammation}</span>
              <span className={s.kpiValeur}>{prog.nbSallesRemplies}/5</span>
            </div>
          </div>

          {user?.is_guest && (
            <Carte categorie="SAUVEGARDE">
              <LigneCarte
                libelle="Lier ton compte"
                sousTexte="Indispensable pour sauvegarder ta vidéothèque, échanger et rejoindre un Ciné-Club."
              />
              <Bouton variante="principal" plein to="/account" onClick={() => sound.click(1.0)}>
                Lier mon compte
              </Bouton>
            </Carte>
          )}

          <Carte categorie="RACCOURCIS">
            {user?.username && (
              <Link to={`/@${user.username}`} className={s.ligneAction} onClick={() => sound.click(1.0)}>
                <span>Ma vitrine publique</span>
                <ChevronRight size={16} aria-hidden="true" />
              </Link>
            )}
            <Link to="/me/showcase" className={s.ligneAction} onClick={() => sound.click(1.0)}>
              <span>Modifier ma vitrine</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/shop" className={s.ligneAction} onClick={() => sound.click(1.0)}>
              <span>Boutique (packs en Bobines)</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/quests" className={s.ligneAction} onClick={() => sound.click(1.0)}>
              <span>Quêtes du jour</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
            <Link to="/settings" className={s.ligneAction} onClick={() => sound.click(1.0)}>
              <span>Réglages (son, mode rapide, thème)</span>
              <ChevronRight size={16} aria-hidden="true" />
            </Link>
          </Carte>

          <Replique
            qui="staff"
            texte="Ta loge et ton villageois personnalisable arriveront après la v0 avec l’habillage village."
          />
        </>
      }
    />
  );
}
