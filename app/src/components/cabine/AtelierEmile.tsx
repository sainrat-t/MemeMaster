import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { normalizeRarity, userCardToPocTape } from '../../api/cardMapper';
import type { CraftCardResult, CraftFilmOption, CraftStatus, UserCard } from '../../api/types';
import { StudioStage3D } from '../StudioStage3D';
import { rarityName } from '../ui';
import { FR } from '../../i18n/fr';
import { RARITIES } from '../../poc/catalog.js';
import { resolveTmdbPosterUrl } from '../../poc/cinemaMeta.js';
import type { StudioScene } from '../../poc/scene/StudioScene.js';
import { sound } from '../../poc/sound.js';
import { BoutonBobines, BoutonFermer, Feuille, PastilleBobines } from '../../ui';
import { Rembobineur } from './Rembobineur';
import s from './AtelierEmile.module.css';

export interface AtelierSource {
  charger: () => Promise<CraftStatus>;
  fabriquer: (filmId: string) => Promise<CraftCardResult>;
}

const RARETES = ['toutes', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'iconic'] as const;
const STATUTS = [
  { id: 'tous', label: 'Tous' },
  { id: 'IN_THEATERS', label: 'En salle' },
  { id: 'UPCOMING', label: 'Mercredi prochain' },
] as const;

type Etape =
  | { nom: 'liste' }
  | { nom: 'rembobiner'; film: CraftFilmOption }
  | { nom: 'fabrication'; film: CraftFilmOption }
  | { nom: 'termine'; film: CraftFilmOption; resultat: CraftCardResult };

/**
 * Reveal 3D complet de la cassette fraîchement fabriquée à l'atelier :
 * 1. Arrivée de la cassette nue (coque de rareté)
 * 2. Fermeture du boîtier Standard
 * 3. Collage 3D du sticker promo SubBadger™ + thème sonore à l'impact, puis inspection libre 360°.
 */
function DecouverteAtelier3D({
  card,
  titre,
  reduit,
  onVoirCassette,
  onAutre,
  onFermer,
}: {
  card: UserCard;
  titre: string;
  reduit: boolean;
  onVoirCassette?: () => void;
  onAutre: () => void;
  onFermer: () => void;
}) {
  const sceneRef = useRef<StudioScene | null>(null);
  const actifRef = useRef(true);
  const [revealing, setRevealing] = useState(true);
  const [bandeau, setBandeau] = useState<{ texte: string; couleur: string } | null>(null);

  useEffect(() => {
    actifRef.current = true;
    return () => {
      actifRef.current = false;
    };
  }, []);

  const lancerReveal = useCallback(
    (scene: StudioScene) => {
      sceneRef.current = scene;
      scene.setStageAmbience('village');
      scene.resize();
      const norm = normalizeRarity(card.current_rarity);
      const rMeta = (RARITIES as Record<string, { name: string; glowHex: string; rank: number }>)[norm] || RARITIES.common;
      const tape = userCardToPocTape(card, { isNew: true }) as Record<string, unknown>;
      tape.holo = 'none';
      tape.hasSubBadgerPromo = true;

      scene.showCassette(tape, {
        direction: 0,
        rarityGlow: rMeta.glowHex,
        deferStickers: true,
        hideCase: true,
      });

      void scene
        .playThreeStageReveal({
          fastMode: reduit,
          onCassetteStage: (info) => {
            if (!actifRef.current) return;
            sound.cassetteReveal(info.rank);
            setBandeau({ texte: `Cassette · ${info.name}`, couleur: info.glowHex });
          },
          onCaseApproach: (info) => {
            if (!actifRef.current) return;
            sound.caseApproach(info.rank, info.holo);
            setBandeau({ texte: 'Boîtier · Standard', couleur: info.glowHex });
          },
          onCaseClose: (info) => {
            if (!actifRef.current) return;
            sound.caseClose(info.rank, info.holo);
          },
          onStickerEnter: (st) => {
            if (!actifRef.current) return;
            sound.stickerWhoosh(st.rank);
            setBandeau({
              texte: st.isSubBadger ? 'Sticker promo · SubBadger™' : st.name,
              couleur: st.glowHex,
            });
          },
          onStickerSlap: (st) => {
            if (!actifRef.current) return;
            sound.stickerSlap(st.rank);
            if (st.isSubBadger) sound.subBadger();
          },
        })
        .finally(() => {
          if (!actifRef.current) return;
          // Centre la cassette généreusement au-dessus des boutons du bas
          const sc = scene as unknown as { targetStageOffsetY?: number; targetZoom?: number };
          sc.targetStageOffsetY = 0.28;
          sc.targetZoom = 1.08;
          setRevealing(false);
          setBandeau(null);
        });
    },
    [card, reduit],
  );

  return (
    <div
      className={s.revealStage}
      onClick={() => {
        if (revealing) sceneRef.current?.skipActiveReveal();
      }}
    >
      <div className={s.revealCanvas}>
        <StudioStage3D fullStage reducedMotion={reduit} onReady={lancerReveal} />
      </div>

      {bandeau && (
        <div
          className={s.revealBadge}
          style={{ borderColor: bandeau.couleur }}
          role="status"
          aria-live="polite"
        >
          {bandeau.texte}
        </div>
      )}

      {!revealing && (
        <div className={s.revealPied} onClick={(e) => e.stopPropagation()}>
          <h2 className={s.revealTitre}>{titre}</h2>
          <p className={s.revealNote}>
            Tourne la cassette pour l’admirer · sticker promo SubBadger™ collé par Émile.
          </p>
          <div className={s.actionsFin}>
            {onVoirCassette && (
              <button
                type="button"
                className="ilec-btn ilec-btn--s ilec-btn--gold"
                onClick={() => {
                  sound.click(1.06);
                  onVoirCassette();
                }}
              >
                Voir la fiche
              </button>
            )}
            <button
              type="button"
              className="ilec-btn ilec-btn--s ilec-btn--lagoon"
              onClick={() => {
                sound.click(1.04);
                onAutre();
              }}
            >
              Fabriquer une autre
            </button>
            <button
              type="button"
              className="ilec-btn ilec-btn--s"
              onClick={() => {
                sound.click(1.02);
                onFermer();
              }}
            >
              Retour à la cabine
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function badgeRareteStyle(r: string): React.CSSProperties {
  const k = r.toLowerCase();
  return {
    background: `var(--rarity-${k}-bg, var(--surface-sunk))`,
    color: `var(--rarity-${k}-ink, var(--ink))`,
    border: k === 'iconic' ? '1.5px solid var(--rarity-iconic-ink)' : undefined,
  };
}

/**
 * L'Atelier d'Émile, ouvert uniquement depuis son établi dans la cabine de projection (manifeste §13.4).
 * 1. Choix d'un film présent dans les packs (7 raretés, EN SALLE ou MERCREDI PROCHAIN, sans plafond quotidien).
 * 2. Rembobinage circulaire de la bande dans la cassette.
 * 3. Collage du sticker promo SubBadger™ (avec son thème sonore) et remise de la cassette.
 */
export function AtelierEmile({
  source,
  reduit = false,
  onVoirCassette,
  onFermer,
}: {
  source: AtelierSource;
  reduit?: boolean;
  onVoirCassette?: (cardId: string) => void;
  onFermer: () => void;
}) {
  const [status, setStatus] = useState<CraftStatus | null>(null);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [rareteFiltre, setRareteFiltre] = useState<(typeof RARETES)[number]>('toutes');
  const [statutFiltre, setStatutFiltre] = useState<(typeof STATUTS)[number]['id']>('tous');
  const [recherche, setRecherche] = useState('');
  const [filmConfirme, setFilmConfirme] = useState<CraftFilmOption | null>(null);
  const [etape, setEtape] = useState<Etape>({ nom: 'liste' });

  const sourceRef = React.useRef(source);
  sourceRef.current = source;

  const charger = useCallback(async () => {
    setChargement(true);
    setErreur(null);
    try {
      const data = await sourceRef.current.charger();
      setStatus(data);
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Impossible de charger l’atelier.');
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    void charger();
  }, [charger]);

  // Masque le HUD de La Place (Bobines, OPEN, téléphone) tant que l'atelier est ouvert
  useEffect(() => {
    document.documentElement.classList.add('seance');
    return () => document.documentElement.classList.remove('seance');
  }, []);

  // Fermer à Échap dans la liste
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (filmConfirme) setFilmConfirme(null);
      else if (etape.nom === 'rembobiner') setEtape({ nom: 'liste' });
      else if (etape.nom === 'liste' || etape.nom === 'termine') onFermer();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filmConfirme, etape.nom, onFermer]);

  const solde = status?.shards_balance ?? 0;

  const filmsFiltres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return (status?.films ?? []).filter((f) => {
      if (rareteFiltre !== 'toutes' && f.current_rarity.toLowerCase() !== rareteFiltre) return false;
      const st = (f.status || 'IN_THEATERS').toUpperCase();
      if (statutFiltre !== 'tous' && st !== statutFiltre) return false;
      if (q && !f.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [status?.films, rareteFiltre, statutFiltre, recherche]);

  const demarrerRembobinage = () => {
    if (!filmConfirme || solde < filmConfirme.cost_shards) return;
    sound.click(1.06);
    const choisi = filmConfirme;
    setFilmConfirme(null);
    setErreur(null);
    setEtape({ nom: 'rembobiner', film: choisi });
  };

  const finaliserFabrication = useCallback(async (film: CraftFilmOption) => {
    setEtape({ nom: 'fabrication', film });
    try {
      const resultat = await sourceRef.current.fabriquer(film.film_id);
      setStatus((prev) =>
        prev
          ? {
              ...prev,
              shards_balance: resultat.new_shards_balance,
              films: prev.films.map((f) => (f.film_id === film.film_id ? { ...f, owned: true } : f)),
            }
          : prev,
      );
      // Le thème SubBadger™ jouera à l'instant exact du collage 3D dans DecouverteAtelier3D
      setEtape({ nom: 'termine', film, resultat });
    } catch (err) {
      setErreur(err instanceof Error ? err.message : 'Fabrication impossible.');
      setEtape({ nom: 'liste' });
    }
  }, []);

  return createPortal(
    <div className={s.overlay} role="dialog" aria-modal="true" aria-label="Atelier d’Émile">
      <header className={s.entete}>
        <div className={s.enteteInterne}>
          <div className={s.enteteGauche}>
            <BoutonFermer
              float
              ariaLabel={etape.nom === 'rembobiner' ? 'Annuler le rembobinage' : 'Quitter l’atelier'}
              onClick={() => {
                if (etape.nom === 'fabrication') return;
                if (etape.nom === 'rembobiner') setEtape({ nom: 'liste' });
                else onFermer();
              }}
            />
            <div className={s.titreWrap}>
              <h1 className={s.titre}>Atelier</h1>
              <span className={s.sousTitre}>
                {etape.nom === 'rembobiner'
                  ? etape.film.title
                  : etape.nom === 'termine'
                    ? 'Cassette prête'
                    : status
                      ? `${status.films.length} films dans les packs`
                      : 'Établi d’Émile'}
              </span>
            </div>
          </div>
          <PastilleBobines montant={solde} />
        </div>
      </header>

      {etape.nom === 'liste' && (
        <div className={s.corps}>
          {erreur && (
            <div className={s.alerte} role="alert">
              {erreur}
            </div>
          )}

          <input
            type="search"
            className={s.recherche}
            placeholder="Rechercher un film…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            aria-label="Rechercher un film à fabriquer"
          />

          <div className={s.filtres} role="group" aria-label="Filtrer par statut">
            {STATUTS.map((st) => (
              <button
                key={st.id}
                type="button"
                className="ilec-chip"
                aria-pressed={statutFiltre === st.id}
                onClick={() => {
                  sound.click(1.0);
                  setStatutFiltre(st.id);
                }}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className={s.filtres} role="group" aria-label="Filtrer par rareté">
            {RARETES.map((r) => (
              <button
                key={r}
                type="button"
                className="ilec-chip"
                aria-pressed={rareteFiltre === r}
                onClick={() => {
                  sound.click(1.0);
                  setRareteFiltre(r);
                }}
              >
                {r === 'toutes' ? 'Toutes raretés' : rarityName(r)}
              </button>
            ))}
          </div>

          {chargement ? (
            <p className={s.vide}>Chargement des films…</p>
          ) : filmsFiltres.length === 0 ? (
            <p className={s.vide}>Aucun film ne correspond à ce filtre.</p>
          ) : (
            <div className={s.liste}>
              {filmsFiltres.map((film) => {
                const abordable = solde >= film.cost_shards;
                const poster = resolveTmdbPosterUrl(film.poster_path);
                const estMercredi = (film.status || '').toUpperCase() === 'UPCOMING';
                return (
                  <button
                    key={film.film_id}
                    type="button"
                    className={`${s.carteFilm}${!abordable ? ` ${s.carteFilmInabordable}` : ''}`}
                    onClick={() => {
                      sound.click(1.04);
                      setFilmConfirme(film);
                    }}
                  >
                    <div className={s.affiche}>
                      {poster ? <img src={poster} alt="" loading="lazy" /> : 'VHS'}
                    </div>
                    <div className={s.carteCorps}>
                      <span className={s.carteTitre}>{film.title}</span>
                      <div className={s.badges}>
                        <span className={s.badgeRarete} style={badgeRareteStyle(film.current_rarity)}>
                          {rarityName(film.current_rarity)}
                        </span>
                        <span className={s.badgeStatut}>
                          {estMercredi ? 'Mercredi prochain' : 'En salle'}
                        </span>
                        {film.owned && <span className={s.badgePossede}>En Vidéothèque</span>}
                      </div>
                    </div>
                    <div className={s.prixCol}>
                      <PastilleBobines montant={film.cost_shards} danger={!abordable} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <Feuille
            ouverte={Boolean(filmConfirme)}
            titre={filmConfirme ? filmConfirme.title : 'Atelier'}
            onFermer={() => setFilmConfirme(null)}
          >
            {filmConfirme && (
              <div className={s.recapLignes}>
                <div className={s.recapFilm}>
                  <div className={s.affiche}>
                    {resolveTmdbPosterUrl(filmConfirme.poster_path) ? (
                      <img src={resolveTmdbPosterUrl(filmConfirme.poster_path)!} alt="" />
                    ) : (
                      'VHS'
                    )}
                  </div>
                  <div className={s.carteCorps}>
                    <span className={s.carteTitre}>{filmConfirme.title}</span>
                    <div className={s.badges}>
                      <span className={s.badgeRarete} style={badgeRareteStyle(filmConfirme.current_rarity)}>
                        {rarityName(filmConfirme.current_rarity)}
                      </span>
                      <span className={s.badgeStatut}>
                        {(filmConfirme.status || '').toUpperCase() === 'UPCOMING'
                          ? 'Mercredi prochain'
                          : 'En salle'}
                      </span>
                    </div>
                  </div>
                </div>

                <ul className={s.recapRegles}>
                  <li>
                    <strong>Boîtier Standard</strong> (+0 multi) · <strong>0 sticker bonus</strong>
                  </li>
                  <li>
                    <strong>Sticker promo SubBadger™</strong> collé par Émile (décoratif)
                  </li>
                  <li>Sans étiquette avant-sortie et sans effet sur la pity</li>
                </ul>

                {solde < filmConfirme.cost_shards && (
                  <div className={s.alerte}>
                    Il te manque {(filmConfirme.cost_shards - solde).toLocaleString('fr-FR')} {FR.bobines}.
                  </div>
                )}

                <BoutonBobines
                  libelle="Rembobiner et fabriquer"
                  montant={filmConfirme.cost_shards}
                  plein
                  disabled={solde < filmConfirme.cost_shards}
                  ariaLabel={`Fabriquer ${filmConfirme.title} pour ${filmConfirme.cost_shards.toLocaleString('fr-FR')} ${FR.bobines}`}
                  onClick={demarrerRembobinage}
                />
              </div>
            )}
          </Feuille>
        </div>
      )}

      {etape.nom === 'rembobiner' && (
        <div className={s.etabliStage}>
          <Rembobineur
            titre={etape.film.title}
            rarete={etape.film.current_rarity}
            reduit={reduit}
            onTermine={() => void finaliserFabrication(etape.film)}
          />
        </div>
      )}

      {etape.nom === 'fabrication' && (
        <div className={s.etabliStage}>
          <p className={s.rembobineurConsigne}>Émile ferme le boîtier…</p>
        </div>
      )}

      {etape.nom === 'termine' && (
        <DecouverteAtelier3D
          key={etape.resultat.card.id}
          card={etape.resultat.card}
          titre={etape.film.title}
          reduit={reduit}
          onVoirCassette={
            onVoirCassette && etape.resultat.card.id
              ? () => onVoirCassette(etape.resultat.card.id)
              : undefined
          }
          onAutre={() => setEtape({ nom: 'liste' })}
          onFermer={onFermer}
        />
      )}
    </div>,
    document.body,
  );
}
