// Lieu village (B3) : La vitrine (Atelier de fabrication)
import React, { useMemo, useState } from 'react';
import { Hammer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { CraftFilmOption } from '../api/types';
import { rarityName } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useCraft } from '../hooks/useCraft';
import { FR } from '../i18n/fr';
import { sound } from '../poc/sound.js';
import {
  BoutonBobines,
  Carte,
  CompteurBobines,
  Etiquette,
  Feuille,
  LieuScreen,
  LigneCarte,
  PastilleBobines,
  Replique,
  Toast,
} from '../ui';
import s from './V0Screens.module.css';

export function CraftPage() {
  const navigate = useNavigate();
  const { refreshAll } = useApp();
  const craft = useCraft();

  const [rareteFiltre, setRareteFiltre] = useState<string>('toutes');
  const [recherche, setRecherche] = useState('');
  const [filmSelectionne, setFilmSelectionne] = useState<CraftFilmOption | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const solde = craft.status?.shards_balance ?? 0;

  const filmsFiltres = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return craft.films.filter((f) => {
      if (rareteFiltre !== 'toutes' && f.current_rarity !== rareteFiltre) return false;
      if (q && !f.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [craft.films, rareteFiltre, recherche]);

  const confirmerFabrication = async () => {
    if (!filmSelectionne) return;
    try {
      const res = await craft.fabriquer(filmSelectionne.film_id);
      sound.click(1.1);
      setFilmSelectionne(null);
      await refreshAll();
      setToastMsg(`Cassette ${filmSelectionne.title} fabriquée !`);
      window.setTimeout(() => navigate(`/tape/${res.card.id}`), 650);
    } catch {
      // erreur affichée dans craft.erreur
    }
  };

  return (
    <LieuScreen
      scene={
        <div className={s.bandeauSceneVideotheque}>
          <div>
            <span className={s.sceneTitre}>FABRICATION (CRAFT)</span>
            <div className={s.sceneSousTitre}>
              Films EN SALLE uniquement · Boîtier Standard · 0 sticker
            </div>
          </div>
          <CompteurBobines solde={solde} to="/shop" onClick={() => sound.click(1.05)} />
        </div>
      }
      panneau={
        <>
          <Toast message={toastMsg} />

          <Carte
            categorie="QUOTA QUOTIDIEN"
            action={
              <Etiquette ton={craft.canCraftToday ? 'succes' : 'neutre'}>
                {craft.canCraftToday ? '1 / 1 disponible' : 'Déjà utilisé aujourd’hui'}
              </Etiquette>
            }
          >
            <LigneCarte
              libelle="Rare · Epic · Legendary"
              valeur="500 · 1 000 · 2 500 Bobines"
              sousTexte="Coût = 20× le recyclage Standard. Sans sticker bonus, sans étiquette avant-sortie et sans effet sur la pity."
            />
          </Carte>

          {craft.erreur && <div className={s.alerteCarte}>{craft.erreur}</div>}

          <div className={s.pucesLigne}>
            {['toutes', 'rare', 'epic', 'legendary'].map((r) => (
              <button
                key={r}
                type="button"
                className={`${s.filtrePuce}${rareteFiltre === r ? ` ${s.filtrePuceActif}` : ''}`}
                onClick={() => {
                  sound.click(1.0);
                  setRareteFiltre(r);
                }}
              >
                {r === 'toutes' ? 'Toutes' : rarityName(r)}
              </button>
            ))}
          </div>

          <input
            type="search"
            className={s.rechercheChamp}
            placeholder="Rechercher un film EN SALLE…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            aria-label="Rechercher un film à fabriquer"
          />

          {craft.chargement ? (
            <div className={s.centreVide}>Chargement des films EN SALLE…</div>
          ) : filmsFiltres.length === 0 ? (
            <Replique
              qui="staff"
              texte="Aucun film EN SALLE (Rare, Epic ou Legendary) ne correspond à ce filtre pour le moment."
            />
          ) : (
            <div className={s.listeChoix}>
              {filmsFiltres.map((film) => {
                const abordable = solde >= film.cost_shards;
                const desactive = !craft.canCraftToday || !abordable;
                return (
                  <button
                    key={film.film_id}
                    type="button"
                    className={`${s.carteChoix}${desactive ? ` ${s.carteChoixDesactivee}` : ''}`}
                    onClick={() => {
                      sound.click(1.02);
                      setFilmSelectionne(film);
                    }}
                  >
                    <div className={s.carteChoixPosterWrap}>
                      {film.poster_path ? (
                        <img
                          src={film.poster_path}
                          alt={film.title}
                          className={s.carteChoixPoster}
                          loading="lazy"
                        />
                      ) : (
                        <span className={s.sceneSousTitre}>VHS</span>
                      )}
                    </div>
                    <div className={s.carteChoixCorps}>
                      <div className={s.carteChoixEntete}>
                        <span className={s.carteChoixTitre}>{film.title}</span>
                        <Etiquette rarete={film.current_rarity}>
                          {rarityName(film.current_rarity)}
                        </Etiquette>
                      </div>
                      <div className={s.pucesLigne}>
                        <PastilleBobines montant={film.cost_shards} danger={!abordable} />
                        <Etiquette ton="neutre">{FR.statuts.IN_THEATERS}</Etiquette>
                        {film.owned && <Etiquette ton="accent">Déjà en Vidéothèque</Etiquette>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <Feuille
            ouverte={Boolean(filmSelectionne)}
            titre={filmSelectionne ? `Fabriquer · ${filmSelectionne.title}` : 'Fabriquer'}
            onFermer={() => setFilmSelectionne(null)}
          >
            {filmSelectionne && (
              <div className={s.listeChoix}>
                <LigneCarte
                  libelle="Coût"
                  valeur={
                    <PastilleBobines
                      montant={filmSelectionne.cost_shards}
                      danger={solde < filmSelectionne.cost_shards}
                    />
                  }
                />
                <LigneCarte dim libelle="Boîtier" valeur="Standard (+0 multi)" />
                <LigneCarte dim libelle="Stickers bonus" valeur="0 sticker" />
                <LigneCarte dim libelle="Étiquette avant-sortie" valeur="Aucune" />
                {!craft.canCraftToday && (
                  <div className={s.alerteCarte}>
                    Tu as déjà fabriqué une cassette aujourd’hui (1 craft par jour maximum).
                  </div>
                )}
                {solde < filmSelectionne.cost_shards && (
                  <div className={s.alerteCarte}>
                    Solde insuffisant ({solde.toLocaleString('fr-FR')} {FR.bobines} disponibles).
                  </div>
                )}
                <BoutonBobines
                  libelle={craft.enCours ? 'Fabrication…' : 'Fabriquer'}
                  icone={<Hammer size={16} aria-hidden="true" />}
                  montant={filmSelectionne.cost_shards}
                  plein
                  ariaLabel={
                    craft.enCours
                      ? 'Fabrication en cours'
                      : `Fabriquer pour ${filmSelectionne.cost_shards.toLocaleString('fr-FR')} ${FR.bobines}`
                  }
                  disabled={
                    craft.enCours ||
                    !craft.canCraftToday ||
                    solde < filmSelectionne.cost_shards
                  }
                  onClick={confirmerFabrication}
                />
              </div>
            )}
          </Feuille>
        </>
      }
    />
  );
}
