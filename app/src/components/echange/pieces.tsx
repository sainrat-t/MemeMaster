import React, { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { api } from '../../api/api';
import { normalizeRarity } from '../../api/cardMapper';
import { ApiError } from '../../api/client';
import type { ShortMeta, UserCard } from '../../api/types';
import { useApp } from '../../context/AppContext';
import { sound } from '../../poc/sound.js';
import { Feuille, PastilleBobines } from '../../ui';
import { ExemplarImpactCard } from '../ExemplarImpactCard';
import { rarityName } from '../ui';
import s from './Comptoir.module.css';

export function Rarete({ de }: { de: string }) {
  const r = normalizeRarity(de);
  return (
    <span className="ilec-pill" style={{ background: `var(--rarity-${r})`, color: `var(--rarity-${r}-fg)` }}>
      {rarityName(r)}
    </span>
  );
}

const BONUS_VISIBLES = (c: UserCard) => (c.sticker_impacts || []).filter((st) => !st.is_decorative).length;

/** « Boîtier Gold · 2 stickers » */
export function boitier(c: UserCard): string {
  const n = BONUS_VISIBLES(c);
  return `Boîtier ${c.case_impact?.display_name || 'Standard'}${n ? ` · ${n} sticker${n > 1 ? 's' : ''}` : ''}`;
}

export function sortie(c: UserCard): string | null {
  const d = c.short.release_date ? new Date(c.short.release_date) : null;
  if (!d || Number.isNaN(d.getTime()) || d.getTime() < Date.now()) return null;
  return `sort ${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}`;
}

/** Le film en grand. Un toucher ouvre le détail de l'exemplaire (règles du boîtier et des stickers). */
export function FilmEnTete({ carte, titre, nouveau, detail }: { carte: UserCard; titre?: string; nouveau?: boolean; detail?: string }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button type="button" className={s.film} onClick={() => setOuvert(true)} aria-label={`${titre ?? carte.short.clean_title}, voir le détail de la cassette`}>
        <h2 className={s.titre}>{titre ?? carte.short.clean_title}</h2>
        <span className={s.marques}>
          <Rarete de={carte.current_rarity} />
          {nouveau && <span className={s.nouveau}>Nouveau pour toi</span>}
        </span>
        <span className={s.detail}>{detail ?? [boitier(carte), sortie(carte)].filter(Boolean).join(' · ')}</span>
      </button>
      <DetailCassette carte={ouvert ? carte : null} onFermer={() => setOuvert(false)} />
    </>
  );
}

export function CoteEchange({ legende, carte, note, nouveau }: { legende: string; carte: UserCard; note?: string | null; nouveau?: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  return (
    <>
      <button type="button" className={s.carte} onClick={() => setOuvert(true)}>
        <small>{legende}</small>
        <strong>{carte.short.clean_title}</strong>
        <Rarete de={carte.current_rarity} />
        <small>{boitier(carte)}</small>
        {nouveau ? <span className={s.nouveau}>Nouveau pour toi</span> : note && <b>{note}</b>}
      </button>
      <DetailCassette carte={ouvert ? carte : null} onFermer={() => setOuvert(false)} />
    </>
  );
}

function DetailCassette({ carte, onFermer }: { carte: UserCard | null; onFermer: () => void }) {
  return (
    <Feuille ouverte={Boolean(carte)} titre={carte?.short.clean_title ?? ''} onFermer={onFermer}>
      {carte && <ExemplarImpactCard card={carte} />}
    </Feuille>
  );
}

export function LigneBobines({ gain }: { gain: number }) {
  return (
    <div className={s.bobines}>
      <span>1er film nouveau du jour</span>
      <PastilleBobines montant={gain} signe="+" />
    </div>
  );
}

/** Aussi WISHES_MAX, côté serveur (wishlist_service.py). */
export const SOUHAITS_MAX = 4;

export interface Souhaits {
  liste: ShortMeta[];
  ajouter: (videoId: string) => Promise<void>;
  retirer: (videoId: string) => Promise<void>;
}

/** `depart` : la liste déjà connue, affichée en attendant la vraie. */
export function useSouhaits(actif: boolean, depart: ShortMeta[] = []): Souhaits {
  const { showToast } = useApp();
  const [liste, setListe] = useState<ShortMeta[]>(depart);
  useEffect(() => {
    if (!actif) return undefined;
    let vivant = true;
    api.getWishlist().then((l) => vivant && setListe(l), () => undefined);
    return () => {
      vivant = false;
    };
  }, [actif]);
  const ajouter = useCallback(
    async (videoId: string) => {
      try {
        setListe(await api.addToWishlist(videoId));
      } catch (e) {
        showToast(e instanceof ApiError && e.status === 409 ? e.detail : 'Impossible d’ajouter ce film.');
      }
    },
    [showToast],
  );
  const retirer = useCallback(
    async (videoId: string) => {
      try {
        await api.removeFromWishlist(videoId);
        setListe((l) => l.filter((w) => w.video_id !== videoId));
      } catch {
        showToast('Impossible de retirer ce film.');
      }
    },
    [showToast],
  );
  return { liste, ajouter, retirer };
}

export interface FeuilleSouhaitsProps {
  ouverte: boolean;
  onFermer: () => void;
  souhaits: Souhaits;
  /** Demander un film en retour : tout film de cette rareté se choisit, souhaité ou non. */
  choix?: { rarete: string; videoId: string | null; onChoisir: (film: ShortMeta) => void };
  action?: { label: string; onClick: () => void };
}

/** Les films que le joueur cherche : la liste, l'ajout, le retrait. */
export function FeuilleSouhaits({ ouverte, onFermer, souhaits, choix, action }: FeuilleSouhaitsProps) {
  const [q, setQ] = useState('');
  const rarete = choix?.rarete;
  const [trouves, setTrouves] = useState<ShortMeta[]>([]);
  useEffect(() => {
    const mot = q.trim();
    if (mot.length < 2) {
      setTrouves([]);
      return undefined;
    }
    let vivant = true;
    const id = window.setTimeout(() => {
      api.searchCatalog(mot).then((r) => vivant && setTrouves(r.filter((w) => !rarete || normalizeRarity(w.current_rarity) === normalizeRarity(rarete)).slice(0, 6)), () => vivant && setTrouves([]));
    }, 250);
    return () => {
      vivant = false;
      window.clearTimeout(id);
    };
  }, [q, rarete]);

  const visibles = choix
    ? souhaits.liste.filter((w) => normalizeRarity(w.current_rarity) === normalizeRarity(choix.rarete))
    : souhaits.liste;
  const dejaLa = new Set(souhaits.liste.map((w) => w.video_id));
  const plein = !choix && souhaits.liste.length >= SOUHAITS_MAX;

  return (
    <Feuille ouverte={ouverte} titre={choix ? 'Quel film en retour ?' : 'Mes souhaits'} onFermer={onFermer}>
      <div className={s.formulaire}>
        <ul className={s.souhaits}>
          {visibles.map((w) => (
            <li key={w.video_id}>
              {choix ? (
                <button
                  type="button"
                  aria-pressed={choix.videoId === w.video_id}
                  onClick={() => {
                    sound.click(1.04);
                    choix.onChoisir(w);
                  }}
                >
                  {w.clean_title}
                  <Rarete de={w.current_rarity} />
                </button>
              ) : (
                <span>
                  {w.clean_title}
                  <Rarete de={w.current_rarity} />
                </span>
              )}
              <button type="button" className="ilec-chip ilec-chip--icon" aria-label={`Retirer ${w.clean_title} de tes souhaits`} onClick={() => void souhaits.retirer(w.video_id)}>
                <Trash2 size={18} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {visibles.length === 0 && (
          <span className={s.detail}>{choix ? `Aucun film ${rarityName(choix.rarete)} dans tes souhaits.` : 'Aucun film pour l’instant.'}</span>
        )}
        {plein ? (
          <span className={s.detail}>{SOUHAITS_MAX} souhaits au maximum. Retires-en un pour en ajouter un autre.</span>
        ) : (
          <input
            type="search"
            className={s.champ}
            placeholder={choix ? 'Chercher un autre film' : 'Ajouter un film'}
            aria-label={choix ? 'Chercher un autre film' : 'Ajouter un film à tes souhaits'}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        )}
        {!plein && trouves.length > 0 && (
          <ul className={s.souhaits}>
            {trouves.map((w) => (
              <li key={w.video_id}>
                <button
                  type="button"
                  disabled={!choix && dejaLa.has(w.video_id)}
                  onClick={() => {
                    sound.click(1.04);
                    if (choix) choix.onChoisir(w);
                    else void souhaits.ajouter(w.video_id);
                    setQ('');
                  }}
                >
                  {w.clean_title}
                  <Rarete de={w.current_rarity} />
                </button>
              </li>
            ))}
          </ul>
        )}
        {action && (
          <button type="button" className="ilec-btn ilec-btn--block" onClick={action.onClick}>
            {action.label}
          </button>
        )}
      </div>
    </Feuille>
  );
}
