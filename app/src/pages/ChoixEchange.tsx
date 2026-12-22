// Choisir une cassette pour le comptoir des échanges, sur les étagères de la Vidéothèque
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity } from '../api/cardMapper';
import type { ShortMeta, TradeItem, UserCard } from '../api/types';
import { boitier, Rarete } from '../components/echange/pieces';
import { rarityName } from '../components/ui';
import type { useProgrammation } from '../hooks/useProgrammation';
import { vignetteCassette } from '../monde/cassettesEchange';
import { sound } from '../poc/sound.js';
import s from './ChoixEchange.module.css';
import { empechement, sansArobase } from './swapUtils';

export interface ChoixEchangeEtat {
  sousTitre: string;
  vide: string;
  choisie: UserCard | null;
  choisir: (c: UserCard) => void;
  convient: (c: UserCard) => boolean;
  empechement: (c: UserCard) => string | null;
  poser: () => void;
}

/**
 * `mode` : `public` ou `club` pour une nouvelle offre, sinon le code de l'offre à laquelle on répond.
 * `voulu` : le film cherché en retour, qui impose sa rareté.
 */
export function useChoixEchange(mode: string | null, voulu: string | null, prog: ReturnType<typeof useProgrammation>): ChoixEchangeEtat | null {
  const navigate = useNavigate();
  const [choisie, setChoisie] = useState<UserCard | null>(null);
  const [offre, setOffre] = useState<TradeItem | null>(null);
  const [film, setFilm] = useState<ShortMeta | null>(null);
  const code = mode && mode !== 'public' && mode !== 'club' ? mode : null;

  useEffect(() => {
    setChoisie(null);
    setOffre(null);
    if (code) api.getTradeByCode(code).then(setOffre, () => navigate('/swap', { replace: true }));
  }, [code, navigate]);
  useEffect(() => {
    setFilm(null);
    if (voulu) api.getCatalogShort(voulu).then(setFilm, () => undefined);
  }, [voulu]);

  const programmees = useMemo(
    () => new Set([...prog.sallesProchaines, ...prog.sallesEnCours].flatMap((x) => (x.cardId ? [x.cardId] : []))),
    [prog.sallesProchaines, prog.sallesEnCours],
  );
  const rarete = offre?.required_rarity ?? film?.current_rarity ?? null;
  const convient = useCallback(
    (c: UserCard) =>
      (!code || Boolean(offre)) &&
      (!rarete || normalizeRarity(c.current_rarity) === normalizeRarity(rarete)) &&
      (!offre?.desired_video_id || offre.desired_video_id === c.video_id),
    [code, offre, rarete],
  );
  const bloque = useCallback((c: UserCard) => empechement(c, programmees), [programmees]);
  const choisir = useCallback((c: UserCard) => setChoisie(c), []);

  return useMemo(() => {
    if (!mode) return null;
    return {
      sousTitre: offre
        ? `${rarityName(offre.required_rarity)} pour @${sansArobase(offre.initiator_username)}`
        : film
          ? `Contre ${film.clean_title}`
          : mode === 'club'
            ? 'Dans ton Ciné-Club'
            : mode === 'public'
              ? 'Pour tout le monde'
              : '',
      vide: rarete ? `Tu n’as pas de ${rarityName(rarete)} à échanger.` : 'Aucune cassette ne correspond à ces filtres.',
      choisie,
      choisir,
      convient,
      empechement: bloque,
      poser: () => {
        if (!choisie) return;
        const q = new URLSearchParams({ cardId: choisie.id });
        if (code) navigate(`/swap/${code}?${q}`, { replace: true });
        else {
          q.set('pour', mode);
          if (voulu) q.set('want', voulu);
          navigate(`/swap/new?${q}`);
        }
      },
    };
  }, [mode, offre, film, rarete, choisie, choisir, convient, bloque, code, voulu, navigate]);
}

/** La cassette choisie, en bas de l'écran. */
export function ChoixEchange({ echange, exemplaires }: { echange: ChoixEchangeEtat; exemplaires: Map<string, number> }) {
  const { choisie } = echange;
  const [image, setImage] = useState<string | null>(null);
  useEffect(() => {
    let vivant = true;
    setImage(null);
    if (choisie) void vignetteCassette(choisie).then((u) => vivant && setImage(u));
    return () => {
      vivant = false;
    };
  }, [choisie]);
  const cadre = document.querySelector('.mm-shell');
  if (!choisie || !cadre) return null;
  const n = exemplaires.get(choisie.video_id) ?? 1;
  return createPortal(
    <section className={s.feuille} aria-label="Cassette choisie">
      <div className={s.film}>
        <span className={s.image}>{image && <img src={image} alt="" />}</span>
        <div>
          <h2>{choisie.short.clean_title}</h2>
          <Rarete de={choisie.current_rarity} />
          <p>
            {boitier(choisie)} · {n > 1 ? `tu en as ${n}` : 'ta seule cassette'}
          </p>
        </div>
      </div>
      <button
        type="button"
        className="ilec-btn"
        onClick={() => {
          sound.click(1.08);
          echange.poser();
        }}
      >
        Poser au comptoir
      </button>
    </section>,
    cadre,
  );
}
