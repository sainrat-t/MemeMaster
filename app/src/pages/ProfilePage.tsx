// Lieu village (B3) : La loge du villageois
import React, { useState } from 'react';
import { ChevronRight, Share2, UserPlus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../api/api';
import type { VillageoisAvatarConfig } from '../api/types';
import { LogeVillageois3D } from '../components/LogeVillageois3D';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { useParrainage } from '../hooks/useParrainage';
import { useProgrammation } from '../hooks/useProgrammation';
import { useSemaine } from '../hooks/useSemaine';
import { useVideotheque } from '../hooks/useVideotheque';
import { CATEGORIES, FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import {
  Avatar,
  Bouton,
  Carte,
  Etiquette,
  Feuille,
  LieuScreen,
  LigneCarte,
  Replique,
} from '../ui';
import s from './V0Screens.module.css';

export function ProfilePage() {
  const { user, prefs, setUserDirect, refreshAll, showToast } = useApp();
  const { solde } = useBobines();
  const vid = useVideotheque();
  const prog = useProgrammation();
  const semaine = useSemaine();
  const parrainage = useParrainage(Boolean(user && !user.is_guest));

  const [codeOuvert, setCodeOuvert] = useState(false);
  const [codeSaisi, setCodeSaisi] = useState('');
  const [codeErreur, setCodeErreur] = useState<string | null>(null);
  const [envoiCode, setEnvoiCode] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);

  const sauvegarderAvatar = async (nextAvatar: VillageoisAvatarConfig) => {
    if (savingAvatar) return;
    setSavingAvatar(true);
    try {
      const res = await api.updateMyAvatar(nextAvatar);
      if (user) {
        setUserDirect({ ...user, avatar: res.avatar });
      }
      sound.click(1.08);
      showToast('Ton villageois a été enregistré !');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible d’enregistrer ton villageois');
    } finally {
      setSavingAvatar(false);
    }
  };

  const handle = user?.username ? `@${user.username}` : 'Invité';
  const plafondAtteint =
    parrainage.etat !== null &&
    parrainage.etat.monthly_rewarded_count >= parrainage.etat.monthly_limit;

  const partagerLien = async () => {
    if (!parrainage.etat) return;
    sound.click(1.0);
    const url = `${window.location.origin}/?ref=${parrainage.etat.referral_code}`;
    if (navigator.share) {
      await navigator
        .share({
          title: 'Rejoins-moi sur filmarena',
          text: `Rejoins filmarena avec mon code ${parrainage.etat.referral_code} !`,
          url,
        })
        .catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Lien de parrainage copié');
    } catch {
      showToast(url);
    }
  };

  const validerCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeSaisi.trim() || envoiCode) return;
    setEnvoiCode(true);
    setCodeErreur(null);
    try {
      await parrainage.appliquerCode(codeSaisi);
      await refreshAll();
      setCodeOuvert(false);
      setCodeSaisi('');
      showToast('Code de parrainage appliqué');
    } catch (err) {
      setCodeErreur(err instanceof Error ? err.message : 'Code invalide');
    } finally {
      setEnvoiCode(false);
    }
  };

  const peutSaisirCode =
    Boolean(user) &&
    (user?.is_guest || (parrainage.etat !== null && !parrainage.etat.referred_by_user_id));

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
          <Carte
            categorie="LA LOGE · MON VILLAGEOIS"
            action={<Etiquette ton="succes">100 % gratuit</Etiquette>}
          >
            <LogeVillageois3D
              initialAvatar={user?.avatar ?? null}
              reducedMotion={prefs.reduced_motion}
              saving={savingAvatar}
              onSave={sauvegarderAvatar}
            />
          </Carte>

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

          <Carte categorie="PARRAINAGE">
            {parrainage.etat ? (
              <>
                <LigneCarte
                  libelle={`Code : ${parrainage.etat.referral_code}`}
                  sousTexte={
                    plafondAtteint
                      ? 'Plafond mensuel atteint : tes prochains filleuls compteront le mois prochain.'
                      : `Récompense (+${parrainage.etat.referrer_boosters} packs / +${parrainage.etat.referee_boosters} pack ami) créditée dès que ton ami termine le tutoriel et lie son compte. +${parrainage.etat.first_trade_bonus_shards} Bobines à son 1er échange.`
                  }
                  valeur={
                    <Etiquette ton={plafondAtteint ? 'or' : 'accent'}>
                      {parrainage.etat.monthly_rewarded_count}/{parrainage.etat.monthly_limit} ce mois
                    </Etiquette>
                  }
                />
                <Bouton variante="principal" plein onClick={() => void partagerLien()}>
                  <Share2 size={15} aria-hidden="true" />
                  Partager mon lien d’invitation
                </Bouton>
              </>
            ) : (
              <LigneCarte
                libelle="Invite tes amis sur filmarena"
                sousTexte="Lie ton compte pour obtenir ton lien personnel. La récompense est créditée une fois le tutoriel terminé et le compte lié."
              />
            )}

            {peutSaisirCode && (
              <Bouton
                variante="secondaire"
                plein
                onClick={() => {
                  sound.click(1.0);
                  setCodeErreur(null);
                  setCodeOuvert(true);
                }}
              >
                <UserPlus size={15} aria-hidden="true" />
                Saisir un code d’invitation
              </Bouton>
            )}
          </Carte>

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
            qui="boby"
            expression="fier"
            texte="Bienvenue dans ta loge ! Choisis ton espèce et ta tenue de staff — tes amis te reconnaîtront dans le Ciné-Club."
          />

          <Feuille
            ouverte={codeOuvert}
            titre="CODE D'INVITATION"
            onFermer={() => setCodeOuvert(false)}
          >
            <form onSubmit={(e) => void validerCode(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input
                type="text"
                className={s.rechercheChamp}
                value={codeSaisi}
                onChange={(e) => {
                  setCodeSaisi(e.target.value.replace(/\s/g, '').toUpperCase());
                  setCodeErreur(null);
                }}
                placeholder="Ex. FILM2026"
                aria-label="Code de parrainage"
                maxLength={16}
                autoCapitalize="characters"
                spellCheck={false}
              />
              {codeErreur && <Etiquette ton="danger">{codeErreur}</Etiquette>}
              <Bouton type="submit" variante="principal" plein disabled={!codeSaisi.trim() || envoiCode}>
                {envoiCode ? 'VALIDATION…' : 'VALIDER LE CODE'}
              </Bouton>
            </form>
          </Feuille>
        </>
      }
    />
  );
}
