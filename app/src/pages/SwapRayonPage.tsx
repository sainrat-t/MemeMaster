// Le Rayon des échanges : toutes les cassettes proposées par les autres joueurs
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, Link, Navigate, useNavigate } from 'react-router-dom';
import { api } from '../api/api';
import { normalizeRarity, RARITY_LABELS } from '../api/cardMapper';
import type { TradeAudience, TradeItem, UserCard } from '../api/types';
import { FeuilleSouhaits, Rarete, useSouhaits } from '../components/echange/pieces';
import { useApp } from '../context/AppContext';
import { vignetteCassette } from '../monde/cassettesEchange';
import { resolveTmdbPosterUrl } from '../poc/cinemaMeta.js';
import { sound } from '../poc/sound.js';
import { Avatar, EnTeteAppli, Feuille } from '../ui';
import s from '../components/echange/Comptoir.module.css';
import { resteCourt, sansArobase, secondsLeft, useNow } from './swapUtils';

type Offres = Record<TradeAudience, TradeItem[]>;

export function SwapRayonPage() {
  const navigate = useNavigate();
  // Venu du meuble du vidéoclub : la croix ramène devant, pas de détour par Erickson
  const depuisLaPlace = Boolean((useLocation().state as { depuisLaPlace?: boolean } | null)?.depuisLaPlace);
  const { user } = useApp();
  const membre = Boolean(user && !user.is_guest);
  const souhaits = useSouhaits(membre);
  const [offres, setOffres] = useState<Offres | null>(null);
  const [erreur, setErreur] = useState(false);
  const [portee, setPortee] = useState<TradeAudience>('public');
  const [rarete, setRarete] = useState('');
  const [souhaites, setSouhaites] = useState(false);
  const [feuille, setFeuille] = useState<'souhaits' | 'code' | null>(null);
  const [code, setCode] = useState('');
  const now = useNow(30_000);

  const charger = useCallback(() => {
    setErreur(false);
    Promise.all([api.getMarket('public'), api.getMarket('club')]).then(
      ([p, c]) => setOffres({ public: p, club: c }),
      () => setErreur(true),
    );
  }, []);
  useEffect(() => {
    if (membre) charger();
  }, [membre, charger]);

  const voulus = useMemo(() => new Set(souhaits.liste.map((w) => w.video_id)), [souhaits.liste]);
  if (!membre) return <Navigate to="/swap" replace />;

  const ouvertes = (l: TradeItem[]) => l.filter((t) => t.initiator_card && secondsLeft(t.expires_at, now) > 0);
  const publiques = ouvertes(offres?.public ?? []);
  const club = ouvertes(offres?.club ?? []);
  const base = portee === 'public' ? publiques : club;
  const nbSouhaits = base.filter((t) => voulus.has(t.initiator_card!.video_id)).length;
  const visibles = base.filter(
    (t) =>
      (!rarete || normalizeRarity(t.required_rarity) === rarete) &&
      (!souhaites || voulus.has(t.initiator_card!.video_id)),
  );
  const total = publiques.length + club.length;

  return (
    <div className={s.page}>
      <EnTeteAppli
        appId="videotheque"
        titre="Le Rayon"
        sousTitre={offres ? `${total} cassette${total > 1 ? 's' : ''} à échanger` : undefined}
        onRetour={depuisLaPlace ? undefined : () => navigate('/swap', { state: { comptoir: true } })}
      />
      <div className={s.filtres}>
        {(['public', 'club'] as const).map((p) => (
          <button
            key={p}
            type="button"
            className="ilec-chip"
            aria-pressed={portee === p}
            onClick={() => {
              sound.click(1);
              setPortee(p);
            }}
          >
            {p === 'public' ? `Tout le monde · ${publiques.length}` : `Ciné-Club · ${club.length}`}
          </button>
        ))}
      </div>
      <div className={s.filtres}>
        <select className="ilec-chip" aria-label="Filtrer par rareté" data-actif={Boolean(rarete)} value={rarete} onChange={(e) => setRarete(e.target.value)}>
          <option value="">Rareté</option>
          {Object.entries(RARITY_LABELS).map(([id, r]) => (
            <option key={id} value={id}>
              {r.name}
            </option>
          ))}
        </select>
        <button type="button" className="ilec-chip" aria-pressed={souhaites} onClick={() => (souhaites ? setSouhaites(false) : setFeuille('souhaits'))}>
          Souhaits · {nbSouhaits}
        </button>
        <button type="button" className="ilec-chip" onClick={() => setFeuille('code')}>
          J’ai un code
        </button>
      </div>

      <main className={s.rayon}>
        {erreur ? (
          <>
            <p className={s.message}>Le Rayon ne se charge pas.</p>
            <button type="button" className="ilec-chip" onClick={charger}>
              Réessayer
            </button>
          </>
        ) : !offres ? (
          <p className={s.message}>Chargement…</p>
        ) : visibles.length === 0 ? (
          <p className={s.message}>{base.length > 0 ? 'Aucune cassette avec ces filtres.' : 'Le Rayon est vide pour l’instant.'}</p>
        ) : (
          <div className={s.grille}>
            {visibles.map((t) => (
              <Link key={t.id} to={`/swap/${t.share_code}`} className={s.cassette} state={{ rayon: true }} onClick={() => sound.click(1.02)}>
                <Vignette carte={t.initiator_card!} />
                <strong>{t.initiator_card!.short.clean_title}</strong>
                <Rarete de={t.required_rarity} />
                <small className={s.joueur}>
                  <Avatar pseudo={t.initiator_username} avatar={t.initiator_avatar} taille="sm" />
                  <span>{sansArobase(t.initiator_username)}</span>
                </small>
                <small>encore {resteCourt(t.expires_at, now)}</small>
                {voulus.has(t.initiator_card!.video_id) && <span className={`ilec-pill ${s.souhait}`}>Souhait</span>}
              </Link>
            ))}
          </div>
        )}
      </main>

      <div className={s.pied}>
        <button type="button" className="ilec-btn" onClick={() => navigate('/swap/new')}>
          Proposer une cassette
        </button>
      </div>

      <FeuilleSouhaits
        ouverte={feuille === 'souhaits'}
        onFermer={() => setFeuille(null)}
        souhaits={souhaits}
        action={
          nbSouhaits > 0
            ? {
                label: `Voir ${nbSouhaits > 1 ? `les ${nbSouhaits} cassettes` : 'la cassette'}`,
                onClick: () => {
                  setSouhaites(true);
                  setFeuille(null);
                },
              }
            : undefined
        }
      />
      <Feuille ouverte={feuille === 'code'} titre="J’ai un code" onFermer={() => setFeuille(null)}>
        <form
          className={s.formulaire}
          onSubmit={(e) => {
            e.preventDefault();
            navigate(`/swap/${encodeURIComponent(code.trim().toUpperCase())}`);
          }}
        >
          <input className={s.champ} type="text" aria-label="Code d’échange" placeholder="AB12CD34" autoCapitalize="characters" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button type="submit" className="ilec-btn ilec-btn--block" disabled={code.trim().length < 4}>
            Voir l’offre
          </button>
        </form>
      </Feuille>
    </div>
  );
}

function Vignette({ carte }: { carte: UserCard }) {
  const [src, setSrc] = useState<string | null>(null);
  const affiche = resolveTmdbPosterUrl(carte.short.poster_path);
  useEffect(() => {
    let vivant = true;
    vignetteCassette(carte).then((u) => vivant && setSrc(u));
    return () => {
      vivant = false;
    };
  }, [carte]);
  return (
    <span className={s.image}>
      {src ? <img src={src} alt="" /> : affiche ? <img src={affiche} alt="" data-affiche="true" loading="lazy" /> : null}
    </span>
  );
}
