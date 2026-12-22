// Lieu village (B3) : Boutique & Guichet (/shop)
// Suit la DA réelle de l'app : décor du guichet (vue 3D du village), Boby 3D, vrai modèle 3D BoosterCase3D,
// jauge PopcornRechargeGauge, et modèles 3D de mobilier (DA vinyle + contours bruns) en vitrine WIP.
import React, { useEffect, useState } from 'react';
import { DecorMonde } from '../monde/DecorMonde';
import { Lock, Sparkles, Ticket } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PopcornRechargeGauge } from '../components/PopcornRechargeGauge';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { usePacks } from '../hooks/usePacks';
import { FR } from '../i18n/fr';
import { getBobyPortraitUrl, type BobyExpression } from '../poc/scene/village/portraitRenderer.js';
import {
  getBoosterPack3DUrl,
  getShopFurniture3DUrl,
  type ShopFurnitureCode,
} from '../poc/scene/village/shopAssetsRenderer.js';
import { sound } from '../poc/sound.js';
import { Bouton, CompteurBobines, Feuille, LieuScreen, Replique } from '../ui';
import { num } from './homeKit';
import st from './ShopPage.module.css';

export interface ShopPageProps {
  tutorialMode?: boolean;
  eligibleThemes?: string[] | null;
  onSelectTutorialTheme?: (themeCode: string) => void;
}

type OngletBoutique = 'packs' | 'wip';

interface WipFurnitureItem {
  code: ShopFurnitureCode;
  cat: string;
  titre: string;
  replique: string;
  expression: BobyExpression;
}

const WIP_ITEMS: readonly WipFurnitureItem[] = [
  {
    code: 'chair',
    cat: 'Décor de salle',
    titre: 'Fauteuil Velours',
    replique:
      "Les fauteuils en velours arrivent bientôt au catalogue ! Pour l'instant, tes Bobines servent uniquement aux packs au guichet.",
    expression: 'accueil',
  },
  {
    code: 'popcorn',
    cat: 'Objet du Hall',
    titre: 'Machine à Pop-Corn',
    replique:
      "La machine à pop-corn est encore en rodage dans l'arrière-boutique. Pas encore disponible pour le moment !",
    expression: 'surpris',
  },
  {
    code: 'hat',
    cat: 'Garde-robe',
    titre: 'Chapeaux du Staff',
    replique:
      "Le tailleur finit d'ajuster les bérets et les tenues d'ouvreur. Tu pourras les débloquer dans une prochaine mise à jour !",
    expression: 'calcul',
  },
  {
    code: 'projector',
    cat: 'Cabine 35mm',
    titre: 'Projecteur Vintage',
    replique:
      "Les objets de cabine et de décor débarqueront bientôt — en attendant, garde tes Bobines pour ouvrir des packs !",
    expression: 'accueil',
  },
];

const BOBY_WIP_DEFAULT =
  "J'installe encore les étagères déco et les tenues du staff ! Pour l'instant, tes Bobines servent uniquement aux packs au guichet.";

function BobineIconSmall() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="10" fill="currentColor" opacity="0.22" />
      <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="12" cy="6.8" r="2" fill="currentColor" />
      <circle cx="7.4" cy="13.8" r="2" fill="currentColor" />
      <circle cx="16.6" cy="13.8" r="2" fill="currentColor" />
    </svg>
  );
}

export function ShopPage(_props: ShopPageProps = {}) {
  const navigate = useNavigate();
  const { config, prefs } = useApp();
  const { solde } = useBobines();
  const packs = usePacks();

  const [onglet, setOnglet] = useState<OngletBoutique>('packs');
  const [confirmAchatOuvert, setConfirmAchatOuvert] = useState(false);
  const [bobyPortraitUrl, setBobyPortraitUrl] = useState<string | null>(null);
  const [freePack3DUrl, setFreePack3DUrl] = useState<string | null>(null);
  const [bobinesPack3DUrl, setBobinesPack3DUrl] = useState<string | null>(null);
  const [furnitureUrls, setFurnitureUrls] = useState<Partial<Record<ShopFurnitureCode, string | null>>>({});
  const [wipActif, setWipActif] = useState<ShopFurnitureCode | null>(null);
  const [bobyQuote, setBobyQuote] = useState<string>(BOBY_WIP_DEFAULT);
  const [bobyExpr, setBobyExpr] = useState<BobyExpression>('accueil');

  // Génère les rendus 3D offscreen (Boby + vraie mallette BoosterCase3D) au montage
  useEffect(() => {
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      if (!active) return;
      setBobyPortraitUrl(getBobyPortraitUrl('accueil'));
      setFreePack3DUrl(getBoosterPack3DUrl('free'));
      setBobinesPack3DUrl(getBoosterPack3DUrl('bobines'));
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, []);

  // Génère les 4 petits modèles 3D de mobilier (même DA que les personnages) à l'ouverture de l'onglet WIP
  useEffect(() => {
    if (onglet !== 'wip') return;
    let active = true;
    const raf = window.requestAnimationFrame(() => {
      if (!active) return;
      setFurnitureUrls({
        chair: getShopFurniture3DUrl('chair'),
        popcorn: getShopFurniture3DUrl('popcorn'),
        hat: getShopFurniture3DUrl('hat'),
        projector: getShopFurniture3DUrl('projector'),
      });
    });
    return () => {
      active = false;
      window.cancelAnimationFrame(raf);
    };
  }, [onglet]);

  const eco = (config.economy || {}) as Record<string, unknown>;
  const globalCost = num(eco.global_booster_cost_shards) ?? 250;
  const rechargeHours = num(eco.booster_recharge_hours) ?? packs.intervalHeures ?? 4;
  const canPayGlobal = solde >= globalCost;
  const soldeApresAchat = Math.max(0, solde - globalCost);
  const hasFreeOrBonus = packs.disponibles > 0;

  const handleSelectWip = (item: WipFurnitureItem) => {
    sound.click(0.98);
    setWipActif(item.code);
    setBobyQuote(item.replique);
    setBobyExpr(item.expression);
  };

  return (
    <LieuScreen
      appId="boutique"
      titre="Boutique"
      sousTitre={`${solde} Bobines`}
      actionEntete={<CompteurBobines solde={solde} />}
      panneau={
        <>
          {/* Onglets Boutique : Packs (actif) | Déco & Style (WIP) */}
          <div className={st.tabsBar} role="tablist" aria-label="Rayons de la boutique">
            <button
              type="button"
              role="tab"
              aria-selected={onglet === 'packs'}
              className={st.tabBtn}
              onClick={() => {
                sound.click(1.02);
                setOnglet('packs');
              }}
            >
              <span>Packs</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={onglet === 'wip'}
              className={st.tabBtn}
              onClick={() => {
                sound.click(1.02);
                setOnglet('wip');
              }}
            >
              <span>Déco &amp; Style</span>
              <span className={st.tabBadgeWip}>Bientôt</span>
            </button>
          </div>

          {onglet === 'packs' ? (
            <>
              {/* Au-dessus du guichet : la pointe tombe sur Boby */}
              <Replique
                expression="accueil"
                pointe={{ vers: 'bas', x: 64 }}
                texte="Recycle tes doublons dans la Vidéothèque pour gagner des Bobines et ouvrir plus de packs !"
              />

              {/* 1. CARTE HÉROÏQUE : PACK GRATUIT DU GUICHET (1 / 4H) AVEC VRAI MODÈLE 3D BoosterCase3D */}
              <section className={st.heroCard} aria-label="Pack gratuit du guichet">
                <div className={st.boothStage}>
                  <DecorMonde
                    vue="guichet"
                    secours="/scenes/le-guichet.jpg"
                    alt=""
                    aria-hidden="true"
                    className={st.boothBackdropImg}
                    draggable={false}
                  />
                  <div className={st.boothBackdropShade} aria-hidden="true" />

                  <div className={st.boothChargesPill}>
                    {Array.from({ length: Math.max(1, packs.maxCharges) }, (_, idx) => (
                      <span
                        key={idx}
                        className={`${st.chargeDot}${idx < packs.charges ? ` ${st.chargeDotReady}` : ''}`}
                        aria-hidden="true"
                      />
                    ))}
                    <span>
                      {packs.charges}/{packs.maxCharges}
                    </span>
                  </div>

                  {packs.bonus > 0 && (
                    <span className={st.boothBonusPill}>+{packs.bonus} bonus</span>
                  )}

                  <div className={st.boothBobyWrap}>
                    {bobyPortraitUrl && (
                      <img src={bobyPortraitUrl} alt="Boby au guichet" className={st.boothBobyImg} />
                    )}
                  </div>

                  <div className={st.boothPackWrap}>
                    <span
                      className={`${st.boothGlow}${hasFreeOrBonus ? '' : ` ${st.boothGlowDim}`}`}
                      aria-hidden="true"
                    />
                    {freePack3DUrl && (
                      <img
                        src={freePack3DUrl}
                        alt="Coffret 3D de 5 cassettes du guichet"
                        className={`${st.pack3DHeroImg}${hasFreeOrBonus ? ` ${st.packFloat}` : ''}`}
                        draggable={false}
                      />
                    )}
                  </div>

                  <div className={st.boothPopcornSlot}>
                    <PopcornRechargeGauge
                      progression={packs.progression}
                      charges={packs.charges}
                      maxCharges={packs.maxCharges}
                      estPlein={packs.estPlein}
                      countdownCourt={packs.countdownCourt}
                      ariaLabel={packs.labelBouton}
                      reducedMotion={prefs.reduced_motion}
                    />
                  </div>
                </div>

                <div className={st.heroBody}>
                  <div>
                    <h2 className={st.heroTitle}>Pack Gratuit du Guichet</h2>
                    <p className={st.heroSub}>
                      1 pack gratuit toutes les {rechargeHours} h (max {packs.maxCharges}) · 5 cassettes dont 1 sticker bonus garanti
                    </p>
                  </div>

                  {hasFreeOrBonus ? (
                    <Bouton
                      variante="principal"
                      plein
                      onClick={() => {
                        sound.click(1.08);
                        navigate('/open?type=global&mode=auto');
                      }}
                    >
                      <Ticket size={16} aria-hidden="true" />
                      {packs.disponibles > 1
                        ? `Ouvrir un pack gratuit (${packs.disponibles} prêts)`
                        : 'Ouvrir le pack gratuit'}
                    </Bouton>
                  ) : (
                    <div className={st.rechargeBox}>
                      <div className={st.rechargeHeader}>
                        <span>Prochain pack gratuit</span>
                        <span>dans {packs.countdownCourt}</span>
                      </div>
                      <div className={st.rechargeTrack} aria-hidden="true">
                        <div
                          className={st.rechargeFill}
                          style={{ width: `${Math.max(4, Math.round(packs.progression * 100))}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* 2. PACK CINÉMA EN BOBINES (250 BOBINES, ILLIMITÉ) AVEC VRAI MODÈLE 3D BoosterCase3D */}
              <section className={st.packBuyCard} aria-label="Acheter un pack en Bobines">
                <div className={st.packBuyTop}>
                  <div className={st.packVisualPedestal}>
                    <span className={st.packTagUnlimited}>Illimité</span>
                    {bobinesPack3DUrl && (
                      <img
                        src={bobinesPack3DUrl}
                        alt="Coffret 3D Pack Cinéma 5 cassettes"
                        className={st.pack3DThumbImg}
                        draggable={false}
                      />
                    )}
                  </div>

                  <div className={st.packBuyInfo}>
                    <h2 className={st.packBuyTitle}>Pack Cinéma</h2>
                    <p className={st.packBuyDesc}>
                      5 cassettes de films actuellement en salle en France.
                    </p>
                    <span className={st.packBuyMeta}>
                      <Sparkles size={13} aria-hidden="true" />
                      <span>1 sticker bonus garanti</span>
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className={st.goldBuyBtn}
                  disabled={!canPayGlobal}
                  onClick={() => {
                    sound.click(1.06);
                    setConfirmAchatOuvert(true);
                  }}
                >
                  <BobineIconSmall />
                  <span>
                    {canPayGlobal
                      ? `Acheter · ${globalCost.toLocaleString('fr-FR')} ${FR.bobines}`
                      : `Il manque ${(globalCost - solde).toLocaleString('fr-FR')} ${FR.bobines}`}
                  </span>
                </button>
              </section>
            </>
          ) : (
            <>
              {/* ONGLET DÉCO & STYLE EN VITRINE WIP AVEC MODÈLES 3D MOBILIER + BOBY */}
              <Replique qui="boby" expression={bobyExpr} texte={bobyQuote} />

              <div className={st.wipGrid} aria-label="Aperçu 3D des futurs rayons Déco et Style">
                {WIP_ITEMS.map((item) => {
                  const thumbUrl = furnitureUrls[item.code];
                  return (
                    <button
                      key={item.code}
                      type="button"
                      className={`${st.wipCard}${wipActif === item.code ? ` ${st.wipCardActive}` : ''}`}
                      onClick={() => handleSelectWip(item)}
                    >
                      <div>
                        <div className={st.wipPedestal}>
                          <span className={st.wipLockPill}>
                            <Lock size={11} aria-hidden="true" />
                            <span>Bientôt</span>
                          </span>
                          {thumbUrl && (
                            <img
                              src={thumbUrl}
                              alt={`Modèle 3D ${item.titre}`}
                              className={st.wip3DImg}
                              draggable={false}
                            />
                          )}
                        </div>
                        <div style={{ marginTop: 8 }}>
                          <span className={st.wipCat}>{item.cat}</span>
                          <h3 className={st.wipTitle}>{item.titre}</h3>
                        </div>
                      </div>
                      <span className={st.wipStatus}>En préparation</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* MICRO-FEUILLE DE CONFIRMATION D'ACHAT (UNIQUEMENT SOLDE APRÈS ACHAT) */}
          <Feuille
            ouverte={confirmAchatOuvert}
            onFermer={() => setConfirmAchatOuvert(false)}
            titre={`Pack Cinéma · ${globalCost.toLocaleString('fr-FR')} ${FR.bobines}`}
          >
            <div className={st.confirmBox}>
              <div className={st.confirmBalanceRow}>
                <span>Solde après achat</span>
                <span className={st.confirmBalanceVal}>
                  {soldeApresAchat.toLocaleString('fr-FR')} {FR.bobines}
                </span>
              </div>
              <div className={st.confirmActions}>
                <button
                  type="button"
                  className={st.goldBuyBtn}
                  onClick={() => {
                    sound.click(1.1);
                    setConfirmAchatOuvert(false);
                    navigate('/open?type=global&mode=shards');
                  }}
                >
                  <BobineIconSmall />
                  <span>
                    Confirmer · {globalCost.toLocaleString('fr-FR')} {FR.bobines}
                  </span>
                </button>
                <Bouton
                  variante="secondaire"
                  plein
                  onClick={() => {
                    sound.click(0.95);
                    setConfirmAchatOuvert(false);
                  }}
                >
                  Annuler
                </Bouton>
              </div>
            </div>
          </Feuille>
        </>
      }
    />
  );
}
