// Lieu village (B3) : La vitrine (Créer une offre d'échange)
import React, { useEffect, useMemo, useState } from 'react';
import { Lock } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { ShortMeta, UserCard } from '../api/types';
import { ExemplarImpactCard, isCardFrozenInProgrammation } from '../components/ExemplarImpactCard';
import { GuestLockWall } from '../components/GuestLockWall';
import { rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import { Bouton, Carte, Etiquette, LieuScreen, LigneCarte, Replique, Segment } from '../ui';
import { cfgNum } from './swapShared';
import s from './V0Screens.module.css';

export function SwapNewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user, config, refreshAll } = useApp();
  const isMember = Boolean(user && !user.is_guest);

  const [inventory, setInventory] = useState<UserCard[] | null>(null);
  const [wishlist, setWishlist] = useState<ShortMeta[]>([]);
  const [selectedId, setSelectedId] = useState<string>(params.get('cardId') || '');
  const [demandeMode, setDemandeMode] = useState<'libre' | 'souhait'>(
    params.get('want') ? 'souhait' : 'libre',
  );
  const [wishId, setWishId] = useState<string>(params.get('want') || '');
  const [recherche, setRecherche] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  useEffect(() => {
    if (!isMember) return;
    api
      .getInventory({ limit: 300 })
      .then((cards) => setInventory(cards.filter((c) => !c.is_recycled && !c.locked_by_trade_id)))
      .catch(() => setInventory([]));
    api
      .getWishlist()
      .then(setWishlist)
      .catch(() => setWishlist([]));
  }, [isMember]);

  const exemplaires = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return (inventory || []).filter(
      (c) => !q || c.short.clean_title.toLowerCase().includes(q),
    );
  }, [inventory, recherche]);

  const selected = useMemo(
    () => (inventory || []).find((c) => c.id === selectedId) || null,
    [inventory, selectedId],
  );
  const selectedFrozen = Boolean(selected && isCardFrozenInProgrammation(selected));

  const wishMatches = useMemo(() => {
    if (!selected) return [];
    const req = normalizeRarity(selected.current_rarity);
    return wishlist.filter((w) => normalizeRarity(w.current_rarity) === req);
  }, [selected, wishlist]);

  useEffect(() => {
    if (!selected) return;
    if (wishMatches.length === 0) {
      setDemandeMode('libre');
      setWishId('');
    } else if (demandeMode === 'souhait' && !wishMatches.some((w) => w.video_id === wishId)) {
      setWishId(wishMatches[0].video_id);
    }
  }, [selected, wishMatches, demandeMode, wishId]);

  if (!user || user.is_guest) {
    const cap = cfgNum(config.social_limits, 'daily_trades_limit') ?? 5;
    return (
      <GuestLockWall
        title="LIE TON COMPTE POUR ÉCHANGER"
        description={`Échanges 1 contre 1 à rareté égale. Jusqu’à ${cap} échanges par jour.`}
      />
    );
  }

  const creerOffre = async () => {
    if (!selected || selectedFrozen) return;
    setEnCours(true);
    setErreur(null);
    try {
      const trade = await api.createTrade(
        selected.id,
        demandeMode === 'souhait' && wishId ? wishId : null,
        false,
      );
      sound.click(1.08);
      await refreshAll();
      navigate(`/swap/${trade.share_code}`, { replace: true });
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de créer cette offre.');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <LieuScreen
      scene={
        <div className={s.bandeauSceneVideotheque}>
          <div>
            <span className={s.sceneTitre}>NOUVELLE OFFRE D'ÉCHANGE</span>
            <div className={s.sceneSousTitre}>
              Choisis l’exemplaire exact (boîtier + stickers) que tu proposes
            </div>
          </div>
          <Bouton variante="fantome" compact to="/swap">
            {FR.retour}
          </Bouton>
        </div>
      }
      panneau={
        <>
          {erreur && <div className={s.alerteCarte}>{erreur}</div>}

          {selected && (
            <ExemplarImpactCard card={selected} categorie="EXEMPLAIRE PROPOSÉ" />
          )}

          {selected && wishMatches.length > 0 && (
            <Carte categorie="EN RETOUR">
              <Segment
                ariaLabel="Film souhaité en retour"
                valeur={demandeMode}
                options={[
                  { value: 'libre', label: `N'importe quelle ${rarityName(selected.current_rarity)}` },
                  { value: 'souhait', label: 'Depuis mes souhaits' },
                ]}
                onChange={setDemandeMode}
              />
              {demandeMode === 'souhait' && (
                <select
                  className={s.filtreSelect}
                  value={wishId}
                  onChange={(e) => setWishId(e.target.value)}
                  aria-label="Film souhaité"
                >
                  {wishMatches.map((w) => (
                    <option key={w.video_id} value={w.video_id}>
                      {w.clean_title}
                    </option>
                  ))}
                </select>
              )}
            </Carte>
          )}

          <Bouton
            variante="principal"
            plein
            disabled={!selected || selectedFrozen || enCours}
            onClick={creerOffre}
          >
            {enCours ? 'Création du lien…' : 'Créer le lien d’échange'}
          </Bouton>

          <input
            type="search"
            className={s.rechercheChamp}
            placeholder="Filtrer mes exemplaires…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            aria-label="Filtrer mes exemplaires"
          />

          {inventory === null ? (
            <div className={s.centreVide}>Chargement de ta Vidéothèque…</div>
          ) : exemplaires.length === 0 ? (
            <Replique qui="staff" texte="Aucun exemplaire disponible pour un échange." />
          ) : (
            <div className={s.listeChoix}>
              {exemplaires.map((c) => {
                const gelee = isCardFrozenInProgrammation(c);
                const actif = c.id === selectedId;
                const nbStickers = (c.sticker_impacts || []).filter((st) => !st.is_decorative).length;
                return (
                  <button
                    key={c.id}
                    type="button"
                    disabled={gelee}
                    className={`${s.carteChoix}${actif ? ` ${s.carteChoixActuel}` : ''}${
                      gelee ? ` ${s.carteChoixDesactivee}` : ''
                    }`}
                    onClick={() => {
                      sound.click(1.0);
                      setSelectedId(c.id);
                    }}
                  >
                    <div className={s.carteChoixPosterWrap}>
                      {c.short.poster_path ? (
                        <img src={c.short.poster_path} alt={c.short.clean_title} className={s.carteChoixPoster} />
                      ) : (
                        <span className={s.sceneSousTitre}>VHS</span>
                      )}
                    </div>
                    <div className={s.carteChoixCorps}>
                      <div className={s.carteChoixEntete}>
                        <span className={s.carteChoixTitre}>{c.short.clean_title}</span>
                        <Etiquette rarete={c.current_rarity}>{rarityName(c.current_rarity)}</Etiquette>
                      </div>
                      <div className={s.pucesLigne}>
                        <Etiquette ton={c.case_tier && c.case_tier > 0 ? 'or' : 'neutre'}>
                          Boîtier {c.case_impact?.display_name || 'Standard'}
                        </Etiquette>
                        {nbStickers > 0 && (
                          <Etiquette ton="accent">{nbStickers} sticker(s)</Etiquette>
                        )}
                        {gelee && (
                          <Etiquette ton="danger">
                            <Lock size={10} aria-hidden="true" /> Gelée en programmation
                          </Etiquette>
                        )}
                      </div>
                      <LigneCarte
                        dim
                        libelle={c.case_impact?.rule_text || '+0 multi'}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      }
    />
  );
}
