// Choisir les 6 cassettes de l'Album FloydBook, sur les étagères de la Vidéothèque
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api/api';
import type { UserCard } from '../api/types';
import { Cassette } from '../components/floydbook/pieces';
import { useApp } from '../context/AppContext';
import { sound } from '../poc/sound.js';
import s from './ChoixAlbum.module.css';

const PLACES = 6;

export interface ChoixAlbumEtat {
  cassettes: UserCard[];
  /** Numéro de page de chaque cassette choisie, affiché sur son dos. */
  rangs: ReadonlyMap<string, number>;
  /** Prend la cassette, ou la rend si elle y est déjà. */
  basculer: (c: UserCard) => void;
  empechement: (c: UserCard) => string | null;
  enregistrer: () => void;
  envoi: boolean;
}

export function useChoixAlbum(actif: boolean, inventaire: UserCard[], actualiser: () => Promise<void>): ChoixAlbumEtat | null {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  /** Cassette apportée depuis sa fiche : elle prend une place dans l'Album s'il en reste. */
  const apportee = params.get('carte');
  const { showToast } = useApp();
  const [ids, setIds] = useState<string[] | null>(null);
  const [envoi, setEnvoi] = useState(false);

  // On part de l'Album tel qu'il s'affiche, même quand c'est Floyd qui l'a rempli
  const [depart, setDepart] = useState<{ cartes: UserCard[]; choisi: boolean } | null>(null);
  useEffect(() => {
    if (!actif) return;
    let vivant = true;
    api.getFloydbook(null).then(
      (p) => vivant && setDepart({ cartes: p.album.cards.map((x) => x.card), choisi: p.album.chosen }),
      () => vivant && setDepart({ cartes: [], choisi: false }),
    );
    return () => {
      vivant = false;
    };
  }, [actif]);
  useEffect(() => {
    if (!depart || ids || (apportee && !inventaire.length)) return;
    const nouvelle = inventaire.find((c) => c.id === apportee);
    if (!nouvelle) {
      setIds(depart.cartes.map((c) => c.id));
      return;
    }
    // Un seul exemplaire par film ; si Floyd avait rempli l'Album, le choix du joueur commence par sa cassette
    const garde = depart.choisi ? depart.cartes.filter((c) => c.video_id !== nouvelle.video_id) : [];
    if (garde.length >= PLACES) showToast('Ton Album est plein : retire une cassette');
    setIds([...garde.map((c) => c.id), ...(garde.length < PLACES ? [nouvelle.id] : [])]);
  }, [depart, ids, apportee, inventaire, showToast]);

  const cassettes = useMemo(() => {
    const parId = new Map(inventaire.map((c) => [c.id, c]));
    return (ids ?? []).flatMap((id) => parId.get(id) ?? []);
  }, [ids, inventaire]);

  const basculer = useCallback(
    (c: UserCard) => {
      const avant = ids ?? [];
      if (avant.includes(c.id)) setIds(avant.filter((id) => id !== c.id));
      else if (cassettes.length >= PLACES) showToast('Ton Album est plein : retire une cassette');
      else setIds([...cassettes.map((x) => x.id), c.id]);
    },
    [ids, cassettes, showToast],
  );

  return useMemo(() => {
    if (!actif || !ids) return null;
    const rangs = new Map(cassettes.map((c, i) => [c.id, i + 1]));
    const films = new Set(cassettes.map((c) => c.video_id));
    return {
      cassettes,
      rangs,
      basculer,
      empechement: (c) => (c.locked_by_trade_id ? 'En échange' : films.has(c.video_id) && !rangs.has(c.id) ? 'Même film' : null),
      envoi,
      enregistrer: () => {
        setEnvoi(true);
        api.setFloydbookAlbum(cassettes.map((c) => c.id)).then(
          async () => {
            await actualiser();
            navigate('/floydbook?onglet=album', { replace: true });
          },
          (e) => {
            setEnvoi(false);
            showToast(e instanceof Error ? e.message : 'L’Album n’est pas enregistré');
          },
        );
      },
    };
  }, [actif, ids, cassettes, basculer, envoi, actualiser, navigate, showToast]);
}

export function ChoixAlbum({ album }: { album: ChoixAlbumEtat }) {
  const cadre = document.querySelector('.mm-shell');
  if (!cadre) return null;
  const n = album.cassettes.length;
  return createPortal(
    <section className={s.feuille} aria-label="Les cassettes de l’Album">
      <div className={s.titre}>
        <h2>{n} sur {PLACES}</h2>
        <span>{n > 0 ? 'Ni échange, ni recyclage' : 'Floyd montrera tes plus rares'}</span>
      </div>
      <div className={s.places}>
        {Array.from({ length: PLACES }, (_, i) => {
          const c = album.cassettes[i];
          return c ? (
            <button key={c.id} type="button" aria-label={`Retirer ${c.short.clean_title}`} onClick={() => { sound.click(0.96); album.basculer(c); }}>
              <Cassette carte={c} titre="" />
              <span aria-hidden="true"><X size={12} strokeWidth={3.4} /></span>
            </button>
          ) : (
            <div key={i} aria-label={`Emplacement ${i + 1} libre`}>{i + 1}</div>
          );
        })}
      </div>
      <button type="button" className={`ilec-btn ${s.valider}`} disabled={album.envoi} onClick={() => { sound.click(1.08); album.enregistrer(); }}>
        {n > 0 ? 'Enregistrer' : 'Laisser Floyd choisir'}
      </button>
    </section>,
    cadre,
  );
}
