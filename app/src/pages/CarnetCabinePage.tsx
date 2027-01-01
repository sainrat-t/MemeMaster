/** Le carnet de cabine, ouvert par Émile (manifeste §22.11) : la meilleure séance du joueur sur l'étiquette d'une cassette, ses dernières séances, et le classement du village. */
import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../api/api';
import type { CabinLogbook, CabinSessionLog } from '../api/types';
import { MACHINES, type Machine } from '../components/cabine/machines';
import { LigneJoueur } from '../components/floydbook/Acces';
import { sound } from '../poc/sound.js';
import { EnTeteAppli, formatEntierFr } from '../ui';
import { quand, sansArobase } from './swapUtils';
import s from './CarnetCabine.module.css';

const machine = (n: number) => MACHINES[n as Machine];
const pluriel = (n: number) => `${formatEntierFr(n)} séance${n > 1 ? 's' : ''}`;

function Prix({ montant, signe = '' }: { montant: number; signe?: '' | '+' }) {
  return (
    <span className={s.prix}>
      <img src="/ile-c/bobine.svg" alt="Bobines : " width={14} height={14} draggable={false} />
      {signe}
      {formatEntierFr(montant)}
    </span>
  );
}

const titreSeance = (q: CabinSessionLog) => (q.finished ? 'Séance réussie' : `${q.jammed ? 'Cassette bourrée' : 'Séance arrêtée'} au niveau ${q.level}`);

export function CarnetCabine({ carnet }: { carnet: CabinLogbook }) {
  const [onglet, setOnglet] = useState<'seances' | 'classement'>('seances');
  const { best, favourite } = carnet;
  const now = Date.now();
  return (
    <>
      {best && (
        <section className={s.cassette} aria-label="Ta meilleure séance">
          <div className={s.etiquette}>
            <span className={s.sur}>Meilleure séance</span>
            <strong className={s.score}>
              {formatEntierFr(best.bobines)}
              <img src="/ile-c/bobine.svg" alt="Bobines" width={30} height={30} draggable={false} />
            </strong>
            <span className={s.detail}>
              Niveau {best.level} · précision {best.precision} %
            </span>
          </div>
          <div className={s.fenetre} aria-hidden="true">
            <i />
            <i />
          </div>
          <dl className={s.stats}>
            <div>
              <dt>Au village</dt>
              <dd>{carnet.my_rank ? `n° ${formatEntierFr(carnet.my_rank)}` : '–'}</dd>
            </div>
            <div>
              <dt>Plus longue série</dt>
              <dd>×{carnet.best_streak}</dd>
            </div>
            {favourite && (
              <div>
                <dt>Machine préférée</dt>
                <dd>{machine(favourite.machine).nom}</dd>
              </div>
            )}
          </dl>
        </section>
      )}

      <div className={s.filtres}>
        {([['seances', 'Mes séances'], ['classement', 'Classement']] as const).map(([id, libelle]) => (
          <button
            key={id}
            type="button"
            className="ilec-chip"
            aria-pressed={onglet === id}
            onClick={() => {
              sound.click(1.02);
              setOnglet(id);
            }}
          >
            {libelle}
          </button>
        ))}
      </div>

      {onglet === 'seances' &&
        (carnet.recent.length ? (
          <ul className={s.liste}>
            {carnet.recent.map((q) => (
              <li key={q.id} className="ilec-row">
                <span className="ilec-row__text">
                  <span className="ilec-row__title">{titreSeance(q)}</span>
                  <span className="ilec-row__meta">
                    {quand(q.ended_at, now)}
                  </span>
                  <span className="ilec-row__meta">
                    {machine(q.machine).nom} · {q.precision} % · série ×{q.best_streak}
                  </span>
                </span>
                {q.bobines > 0 && <Prix montant={q.bobines} signe="+" />}
              </li>
            ))}
          </ul>
        ) : (
          <p className={s.message}>Aucune séance pour l’instant. Choisis une machine et lance-toi.</p>
        ))}

      {onglet === 'classement' &&
        (carnet.hall_of_fame.length ? (
          <ol className={s.liste}>
            {carnet.hall_of_fame.map((e) => (
              <li key={`${e.rank}-${e.username}`}>
                <LigneJoueur pseudo={e.username} avatar={e.avatar} rang={e.rank} className={e.is_me ? s.moi : ''}>
                  <span className="ilec-row__text">
                    <span className="ilec-row__title">@{sansArobase(e.username)}</span>
                    <span className="ilec-row__meta">
                      Niveau {e.level} · {e.precision} % · {pluriel(e.sessions_played)}
                    </span>
                  </span>
                  <Prix montant={e.bobines} />
                </LigneJoueur>
              </li>
            ))}
          </ol>
        ) : (
          <p className={s.message}>Personne n’est encore classé.</p>
        ))}
    </>
  );
}

export function CarnetCabinePage() {
  const [carnet, setCarnet] = useState<CabinLogbook | null>(null);
  const [panne, setPanne] = useState(false);
  const charger = useCallback(async () => {
    setPanne(false);
    try {
      setCarnet(await api.getCabinLogbook());
    } catch {
      setPanne(true);
    }
  }, []);
  useEffect(() => {
    void charger();
  }, [charger]);

  return (
    <div className={s.page}>
      <EnTeteAppli titre="Carnet de cabine" sousTitre={carnet?.total_sessions ? pluriel(carnet.total_sessions) : undefined} />
      <main className={s.corps}>
        {carnet ? (
          <CarnetCabine carnet={carnet} />
        ) : panne ? (
          <>
            <p className={s.message}>Le carnet ne se charge pas.</p>
            <button type="button" className="ilec-chip" onClick={() => void charger()}>
              Réessayer
            </button>
          </>
        ) : (
          <p className={s.message}>Chargement…</p>
        )}
      </main>
    </div>
  );
}
