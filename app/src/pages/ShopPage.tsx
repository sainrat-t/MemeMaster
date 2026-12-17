// Lieu village (B3) : Le Comptoir des Bobines & Packs (/shop)
import React, { useEffect, useState } from 'react';
import { Hammer, Package, Sparkles, Ticket } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import type { CosmeticItem } from '../api/types';
import { useApp } from '../context/AppContext';
import { useBobines } from '../hooks/useBobines';
import { usePacks } from '../hooks/usePacks';
import { useSemaine } from '../hooks/useSemaine';
import { FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import {
  Bouton,
  Carte,
  CompteurBobines,
  Etiquette,
  LieuScreen,
  LigneCarte,
  Replique,
} from '../ui';
import { num } from './homeKit';
import v from './V0Screens.module.css';

export interface ShopPageProps {
  tutorialMode?: boolean;
  eligibleThemes?: string[] | null;
  onSelectTutorialTheme?: (themeCode: string) => void;
}

export function ShopPage({ tutorialMode = false }: ShopPageProps = {}) {
  const navigate = useNavigate();
  const { boosterStatus, config, refreshAll, showToast } = useApp();
  const { solde } = useBobines();
  const packs = usePacks();
  const semaine = useSemaine();

  const [cosmetics, setCosmetics] = useState<CosmeticItem[]>([]);
  const [busyCode, setBusyCode] = useState<string | null>(null);

  useEffect(() => {
    if (tutorialMode) return;
    api.getCosmetics().then(setCosmetics).catch(() => {});
  }, [tutorialMode]);

  const eco = (config.economy || {}) as Record<string, unknown>;
  const globalCost = num(eco.global_booster_cost_shards) ?? 250;
  const rechargeHours = num(eco.booster_recharge_hours) ?? 4;
  const fragments = boosterStatus?.booster_fragments ?? 0;
  const fragNeeded = boosterStatus?.fragments_per_booster ?? num(eco.fragments_per_booster) ?? 5;
  const fragFull = fragments >= fragNeeded;
  const canPayGlobal = solde >= globalCost;

  const pity = boosterStatus?.pity;
  const epicIn =
    pity && pity.thresholds?.epic ? Math.max(1, pity.thresholds.epic - pity.epic + 1) : null;

  const handleCosmetic = async (item: CosmeticItem) => {
    setBusyCode(item.code);
    sound.click(1.05);
    try {
      if (item.owned) {
        await api.equipCosmetic(item.code);
        showToast(`${item.name} équipé !`);
      } else {
        await api.buyCosmetic(item.code);
        showToast(`-${item.price_shards} ${FR.bobines} · ${item.name}`);
      }
      await refreshAll();
      setCosmetics(await api.getCosmetics());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Achat impossible pour le moment');
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <LieuScreen
      titre="COMPTOIR DES BOBINES"
      onRetour={() => navigate('/')}
      actionEntete={<CompteurBobines solde={solde} />}
      scene={
        <div className={v.sceneBloc} data-moment={semaine.moment}>
          <div className={v.sceneEntete}>
            <span className={v.sceneTitre}>GUICHET &amp; COLLECTION</span>
            <span className={v.sceneSousTitre}>
              1 pack gratuit toutes les {rechargeHours} h (max {packs.maxCharges}) · Dépense tes{' '}
              {FR.bobines} en packs ou cosmétiques
            </span>
          </div>
          <div className={v.pucesLigne}>
            <Etiquette ton={packs.disponibles > 0 ? 'succes' : 'neutre'}>
              {packs.disponibles > 0
                ? `${packs.disponibles} pack${packs.disponibles > 1 ? 's' : ''} prêt${packs.disponibles > 1 ? 's' : ''}`
                : `Prochain dans ${packs.countdownCourt}`}
            </Etiquette>
            <Etiquette ton="or">
              {solde.toLocaleString('fr-FR')} {FR.bobines}
            </Etiquette>
          </div>
        </div>
      }
      panneau={
        <>
          <Carte
            categorie="1 · PACK GRATUIT"
            action={
              <Etiquette ton={packs.disponibles > 0 ? 'succes' : 'neutre'}>
                {packs.charges}/{packs.maxCharges}
                {packs.bonus > 0 ? ` +${packs.bonus}` : ''}
              </Etiquette>
            }
          >
            <LigneCarte
              libelle={`Recharge toutes les ${rechargeHours} heures`}
              sousTexte={
                packs.disponibles > 0
                  ? 'Prêt au guichet : 5 cassettes dont 1 sticker bonus garanti.'
                  : `Prochain pack gratuit prêt dans ${packs.countdownCourt}.`
              }
              valeur={
                <Bouton
                  variante="principal"
                  compact
                  disabled={packs.disponibles <= 0}
                  onClick={() => {
                    sound.click(1.06);
                    navigate('/open?type=global&mode=auto');
                  }}
                >
                  <Ticket size={14} aria-hidden="true" />
                  Ouvrir
                </Bouton>
              }
            />
          </Carte>

          <Carte
            categorie="2 · ACHETER UN PACK EN BOBINES"
            action={<Etiquette ton="or">{globalCost} {FR.bobines}</Etiquette>}
          >
            <LigneCarte
              libelle="Pack Cinéma (5 cassettes)"
              sousTexte={
                epicIn !== null
                  ? `Toutes raretés + 1 sticker bonus garanti · Epic+ garantie dans ≤ ${epicIn} pack${epicIn > 1 ? 's' : ''}.`
                  : 'Toutes raretés + 1 sticker bonus garanti · Sans plafond quotidien.'
              }
            />
            <Bouton
              variante="principal"
              plein
              disabled={!canPayGlobal}
              onClick={() => {
                sound.click(1.08);
                navigate('/open?type=global&mode=shards');
              }}
            >
              <Package size={15} aria-hidden="true" />
              {canPayGlobal
                ? `Acheter un pack (${globalCost} ${FR.bobines})`
                : `Il manque ${(globalCost - solde).toLocaleString('fr-FR')} ${FR.bobines}`}
            </Bouton>
          </Carte>

          <Carte
            categorie="3 · FRAGMENTS D'ÉCHANGE"
            action={
              <Etiquette ton={fragFull ? 'succes' : 'neutre'}>
                {fragments}/{fragNeeded}
              </Etiquette>
            }
          >
            <LigneCarte
              libelle={`${fragments} fragment${fragments > 1 ? 's' : ''} sur ${fragNeeded}`}
              sousTexte={`Ton 1er échange du jour avec un film nouveau te rapporte +1 fragment et +50 ${FR.bobines}.`}
            />
            {fragFull && (
              <Bouton
                variante="secondaire"
                plein
                onClick={() => {
                  sound.click(1.06);
                  navigate('/open?type=global&mode=fragments');
                }}
              >
                <Sparkles size={15} aria-hidden="true" />
                Assembler 1 pack gratuit
              </Bouton>
            )}
          </Carte>

          {cosmetics.length > 0 && (
            <Carte
              categorie="4 · COSMÉTIQUES & VITRINE"
              action={<Etiquette ton="neutre">{cosmetics.length}</Etiquette>}
            >
              {cosmetics.map((item) => (
                <LigneCarte
                  key={item.code}
                  libelle={item.name}
                  sousTexte={item.description}
                  valeur={
                    item.equipped ? (
                      <Etiquette ton="succes">Équipé</Etiquette>
                    ) : item.owned ? (
                      <Bouton
                        variante="secondaire"
                        compact
                        disabled={busyCode === item.code}
                        onClick={() => void handleCosmetic(item)}
                      >
                        Équiper
                      </Bouton>
                    ) : (
                      <Bouton
                        variante="principal"
                        compact
                        disabled={busyCode === item.code || solde < item.price_shards}
                        onClick={() => void handleCosmetic(item)}
                      >
                        {item.price_shards.toLocaleString('fr-FR')} {FR.bobines}
                      </Bouton>
                    )
                  }
                />
              ))}
            </Carte>
          )}

          <Carte
            categorie="BIENTÔT EN BOBINES"
            action={<Etiquette ton="or">Bientôt</Etiquette>}
          >
            <LigneCarte
              dim
              libelle="Décoration de ton Cinéma"
              sousTexte="Fauteuils, enseignes, sols et objets du Hall à débloquer avec tes Bobines."
              valeur={<Hammer size={15} aria-hidden="true" />}
            />
          </Carte>

          <Replique
            qui="boby"
            expression="accueil"
            texte="Recycle tes doublons dans la Vidéothèque pour gagner des Bobines et chasser le prochain boîtier Gold ou sticker rare !"
          />
        </>
      }
    />
  );
}
