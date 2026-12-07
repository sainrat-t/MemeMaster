// Lieu village (B3) : Le guichet (accueil nouveau joueur)
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { RARITY_ORDER } from '../api/cardMapper';
import { StudioStage3D } from '../components/StudioStage3D';
import { clearTutorialStage } from '../components/ui/onboarding/tutorialStage';
import { rarityName } from '../components/ui/rarity';
import { useApp } from '../context/AppContext';
import { APP_NAME, FR } from '../i18n/fr';
import { Bouton, Carte, Etiquette, LieuScreen, Replique } from '../ui';
import { trackEvent } from '../utils/analytics';
import w from './WelcomePage.module.css';

/** Les 4 premières raretés sont visibles ; les 3 plus hautes restent secrètes avant tirage. */
const VISIBLE_RARITIES = 4;

export function WelcomePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { startGuestSession, showToast, prefs } = useApp();
  const [busy, setBusy] = useState(false);

  const refCode = params.get('ref')?.trim() || undefined;

  useEffect(() => {
    trackEvent('tuto_step_view', { step: 0, name: 'welcome' });
  }, []);

  const start = async () => {
    if (busy) return;
    setBusy(true);
    try {
      clearTutorialStage();
      await startGuestSession(refCode);
      navigate('/tutorial', { replace: true });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de démarrer la session');
      setBusy(false);
    }
  };

  return (
    <LieuScreen
      sombre
      scene={
        <div className={w.sceneWrap}>
          <div className={w.entete}>
            <h1 className={w.marque}>{APP_NAME}</h1>
            <Etiquette ton={refCode ? 'or' : 'accent'}>
              {refCode ? `INVITATION · ${refCode}` : 'EN SALLE'}
            </Etiquette>
          </div>
          <div className={w.stageBox}>
            <StudioStage3D
              height={230}
              reducedMotion={prefs.reduced_motion}
              onReady={(scene) => scene.showBooster({ style: 'navy', isGodPack: false })}
              onTapObject={start}
            />
          </div>
        </div>
      }
      panneau={
        <>
          <div className={w.intro}>
            <h2 className={w.titre}>TON PREMIER PACK</h2>
            <p className={w.sousTitre}>
              5 cassettes scellées de films en salle. Tire tes films, découvre leur boîtier et leurs stickers bonus, puis compose ta programmation.
            </p>
          </div>

          <Carte categorie={`${RARITY_ORDER.length} RARETÉS`}>
            <div className={w.raretes} role="list" aria-label="Niveaux de rareté">
              {RARITY_ORDER.map((r, i) =>
                i < VISIBLE_RARITIES ? (
                  <span
                    key={r}
                    role="listitem"
                    aria-label={rarityName(r)}
                    className={w.raretePuce}
                    style={{
                      background: `var(--rarity-${r}-bg)`,
                      color: `var(--rarity-${r}-fg)`,
                    }}
                  >
                    {r === 'uncommon' ? 'U' : r.charAt(0).toUpperCase()}
                  </span>
                ) : (
                  <span
                    key={r}
                    role="listitem"
                    aria-label="Rareté secrète"
                    className={[w.raretePuce, w.rareteCachee].join(' ')}
                  >
                    ?
                  </span>
                ),
              )}
            </div>
          </Carte>

          <Replique
            qui="staff"
            texte="Chaque semaine, aligne 5 cassettes dans tes salles avant mardi 17h00 : le vrai box-office décide du score."
          />

          <div className={w.actions}>
            <Bouton variante="principal" plein disabled={busy} onClick={() => void start()}>
              {busy ? 'CHARGEMENT…' : `${FR.open} · MON PREMIER PACK`}
            </Bouton>
            <Link to="/account?mode=signin" className={w.lienCompte}>
              J&apos;ai déjà un compte
            </Link>
            <p className={w.legal}>
              Jeu 100 % gratuit. En jouant, tu acceptes les conditions d&apos;utilisation.
            </p>
          </div>
        </>
      }
    />
  );
}
