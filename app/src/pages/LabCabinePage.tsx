/**
 * Labo d'« En cabine ! » (`/lab/cabine`), pour jouer sans compte : `?machine=1` à `5` pour le décor, `?niveau=1` à `7` pour commencer plus loin,
 * `?carnet=1` pour le carnet d'Émile (`?carnet=0` : vide), `?avatar=souris` pour l'espèce du joueur, `?graine=…` pour rejouer la même séance, `?auto=1` pour la voir jouée toute seule (`?auto=0.05` : avec cet écart, en secondes).
 */
import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MACHINES, type Machine } from '../components/cabine/machines';
import { MiniJeuCabine, type FinDeSeance } from '../components/cabine/MiniJeuCabine';
import type { CabinLogbook } from '../api/types';
import { CarnetCabine } from './CarnetCabinePage';
import { bobinesPour, precision } from '../components/cabine/regles';

const seance = (i: number, machine: number, level: number, precision: number, bobines: number, finished = false, jammed = !finished) => ({
  id: String(i), machine, level, precision, bobines, finished, jammed, best_streak: 8 + ((i * 17) % 40), ended_at: new Date(Date.now() - i * 5.3e7).toISOString(),
});
const RECENTES = [seance(1, 2, 7, 94, 104, true), seance(2, 2, 5, 71, 38), seance(3, 4, 3, 58, 17), seance(4, 2, 7, 88, 97, true), seance(5, 1, 2, 40, 8, false, false)];
const CARNET_VIDE: CabinLogbook = { best: null, my_rank: null, total_sessions: 0, best_streak: 0, favourite: null, recent: [], hall_of_fame: [] };
const CARNET: CabinLogbook = {
  best: RECENTES[0], my_rank: 2, total_sessions: 5, best_streak: 45, favourite: { machine: 2, sessions: 3 }, recent: RECENTES,
  hall_of_fame: [['lea', 'renard', 117, 7, 100, 31], ['thibaut', 'lapin', 104, 7, 94, 5], ['noah_au_cinema', 'mouton', 61, 6, 82, 12]].map(([username, espece, bobines, level, precision, sessions_played], i) => ({
    rank: i + 1, username, avatar: { espece, fourrure: 0, tenue: 'marin', chapeau: null, accessoire: null }, bobines, level, precision, sessions_played, is_me: i === 1,
  })) as unknown as CabinLogbook['hall_of_fame'],
};

export function LabCabinePage() {
  const [q] = useSearchParams();
  const [graine, setGraine] = useState(() => Number(q.get('graine') ?? (Date.now() % 100000)));
  const [fin, setFin] = useState<FinDeSeance | null>(null);
  const machine = Math.min(5, Math.max(1, Number(q.get('machine') ?? 3))) as Machine;
  const auto = q.get('auto') === null ? undefined : Number(q.get('auto')) % 1;
  if (q.has('carnet')) {
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--page)', color: 'var(--ink)' }}>
        <main style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 560, margin: '0 auto', padding: 20 }}>
          <CarnetCabine carnet={q.get('carnet') === '0' ? CARNET_VIDE : CARNET} />
        </main>
      </div>
    );
  }
  if (fin) {
    const { perfect, excellent, good, miss } = fin.notes;
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--page)', color: 'var(--ink)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, maxWidth: 380, width: '100%', padding: 24, border: '2px solid var(--line)', borderRadius: 24, background: 'var(--surface)', textAlign: 'center' }}>
          <h2 style={{ margin: 0, font: '600 28px/1.1 var(--font-display)' }}>{fin.finie ? 'Séance réussie' : 'La cassette a bourré'}</h2>
          <strong>{MACHINES[machine].nom} · précision {Math.round(precision(fin.notes) * 100)} % · +{bobinesPour(fin.reussis, fin.notes, fin.finie)} Bobines</strong>
          <p style={{ margin: 0, font: '700 15px/1.4 var(--font-text)', color: 'var(--ink-muted)' }}>
            {perfect} Perfect · {excellent} Excellent · {good} Good · {miss} ratés · série ×{fin.serie}
          </p>
          <button type="button" className="ilec-btn ilec-btn--gold ilec-btn--block" onClick={() => { setFin(null); setGraine((g) => g + 1); }}>
            Rejouer
          </button>
        </div>
      </div>
    );
  }
  return <MiniJeuCabine key={graine} graine={graine} machine={machine} avatar={q.has('avatar') ? { espece: q.get('avatar') } : null} depart={Math.min(6, Math.max(0, Number(q.get('niveau') ?? 1) - 1))} auto={auto} reduit={false} onFin={setFin} />;
}
