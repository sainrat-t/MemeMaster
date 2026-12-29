/** Après la séance : le score, ce qui l'a fait, le club, la collection. Tout est lisible sans animation. */
import React, { useEffect, useMemo, useState } from 'react';
import { RotateCcw, Share2 } from 'lucide-react';
import { normalizeRarity } from '../../api/cardMapper';
import type { SlotBreakdownOut, WeeklyTapeReportResponse } from '../../api/playtestApi';
import type { ClubResume } from '../../api/types';
import { vignetteCassette } from '../../monde/cassettesEchange';
import { RARITIES } from '../../poc/catalog.js';
import { resolveTmdbPosterUrl } from '../../poc/cinemaMeta.js';
import { sound } from '../../poc/sound.js';
import { Carte, Etiquette, Feuille, formatEntierFr, LigneCarte } from '../../ui';
import { dessinSticker } from '../cassette/apports';
import { ScoresClub } from '../club/ScoresClub';
import { versCarte } from './carte';
import { parametre } from './chronologie';
import { meilleursCoups, type Coup, type ScoreSemaine } from './partition';
import s from './Bilan.module.css';

interface BilanProps {
  report: WeeklyTapeReportResponse;
  score: ScoreSemaine;
  clubs: ClubResume[];
  record: number;
  partageEnCours: boolean;
  onPartager: () => void;
  onRevoir: () => void;
}

const virgule = (n: number) => String(Number(n.toFixed(2))).replace('.', ',');
const ieme = (n: number) => (n === 1 ? '1er' : `${n}e`);

function Rarete({ code }: { code: string }) {
  const id = normalizeRarity(code);
  return <span className={`ilec-pill ilec-pill--${id}`}>{(RARITIES as Record<string, { name: string }>)[id]?.name ?? code}</span>;
}

function VignetteCassette({ slot }: { slot: SlotBreakdownOut }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let actif = true;
    void vignetteCassette(versCarte(slot), 2).then((u) => {
      if (actif) setSrc(u ?? resolveTmdbPosterUrl(slot.poster_path));
    });
    return () => {
      actif = false;
    };
  }, [slot]);
  return src ? <img className={s.cassette} src={src} alt="" /> : null;
}

/** L'objet qui a rapporté les points, tel qu'on l'a vu jouer pendant la séance. */
function ObjetCoup({ objet }: { objet: Coup['objet'] }) {
  if (objet.sorte === 'sticker') {
    const { code, copied_code, reason } = objet.sticker;
    return <div className={s.objet}><img className={s.sticker} src={dessinSticker(code, copied_code ? null : parametre(reason))} alt="" /></div>;
  }
  if (objet.sorte === 'boitier') return <div className={s.objet}><VignetteCassette slot={objet.slots[0]} /></div>;
  const pas = objet.slots.length > 1 ? 38 / (objet.slots.length - 1) : 0;
  return (
    <div className={s.objet}>
      {objet.slots.map((sl, i) => {
        const affiche = resolveTmdbPosterUrl(sl.poster_path);
        return affiche ? <img key={sl.room_number} className={s.affiche} src={affiche} alt="" style={{ left: i * pas }} /> : null;
      })}
    </div>
  );
}

/** Les cassettes du joueur qui ont changé cette semaine, avec ou sans programmation. */
export function CassettesChangees({ report }: { report: WeeklyTapeReportResponse }) {
  const { upgrades, archives } = report.collection_events ?? { upgrades: [], archives: [] };
  if (upgrades.length + archives.length === 0) return null;
  return (
    <section className={s.bloc}>
      <h2 className="ilec-section">Tes cassettes</h2>
      {upgrades.map((u) => (
        <div key={u.film_id} className="ilec-row">
          <div className="ilec-row__text">
            <div className="ilec-row__title">{u.title}</div>
            <div className={s.montee}>
              <Rarete code={u.old_rarity} />
              <span aria-label="devient">→</span>
              <Rarete code={u.new_rarity} />
            </div>
          </div>
        </div>
      ))}
      {archives.map((a) => (
        <div key={a.film_id} className="ilec-row">
          <div className="ilec-row__text">
            <div className="ilec-row__title">{a.title}</div>
            <div className="ilec-row__meta">Archivée : le film a quitté l’affiche</div>
          </div>
        </div>
      ))}
    </section>
  );
}

export function Bilan({ report, score, clubs, record, partageEnCours, onPartager, onRevoir }: BilanProps) {
  const [detail, setDetail] = useState(false);
  const coups = useMemo(() => meilleursCoups(score), [score]);
  const mesure = score.metric_used === 'seances' ? 'séances' : 'entrées';
  const nouveauRecord = record > 0 && score.final_score > record;

  return (
    <>
      <section className={s.score} data-record={nouveauRecord || undefined}>
        <strong className={s.nombre}>{formatEntierFr(score.final_score)}</strong>
        <span className={s.formule}>{formatEntierFr(score.total_chips)} jetons ×{virgule(score.total_multi)}</span>
        <span className={s.rang}>
          {score.is_auto_renewed
            ? 'Programmation reconduite, hors classement'
            : score.rank_position != null && score.active_players_count != null
              ? `${ieme(score.rank_position)} sur ${formatEntierFr(score.active_players_count)} joueurs`
              : null}
          {nouveauRecord ? ' · Nouveau record' : ''}
        </span>
      </section>

      {(report.recalc_count ?? 0) > 0 && (
        <p className={s.note}>Score corrigé après une mise à jour du box-office.</p>
      )}

      {coups.length > 0 && (
        <section className={s.bloc}>
          <h2 className="ilec-section">Ce qui t’a fait gagner le plus</h2>
          {coups.map((c) => (
            <div key={c.cle} className="ilec-row">
              <ObjetCoup objet={c.objet} />
              <div className="ilec-row__text">
                <div className="ilec-row__title">{c.nom}</div>
                <div className={s.points}>+{formatEntierFr(c.points)} points</div>
                <div className="ilec-row__meta">{c.raison}</div>
              </div>
            </div>
          ))}
        </section>
      )}

      {clubs.map((c) => <ScoresClub key={c.club_id} club={c} />)}

      <CassettesChangees report={report} />

      <div className={s.actions}>
        <button type="button" className="ilec-btn ilec-btn--block" disabled={partageEnCours} onClick={onPartager}>
          <Share2 size={20} aria-hidden="true" />
          {partageEnCours ? 'Préparation de l’image…' : 'Partager mon score'}
        </button>
        <button type="button" className="ilec-btn ilec-btn--lagoon ilec-btn--block" onClick={onRevoir}>
          <RotateCcw size={20} aria-hidden="true" />
          Revoir la séance
        </button>
        <button
          type="button"
          className={s.detail}
          onClick={() => {
            sound.click(1);
            setDetail(true);
          }}
        >
          Détail du calcul
        </button>
      </div>

      <Feuille ouverte={detail} titre="Détail du calcul" onFermer={() => setDetail(false)}>
        <Carte categorie="Barème">
          <LigneCarte libelle="Version" valeur={score.config_version} />
          <LigneCarte libelle="Mesure" valeur={mesure} />
          <LigneCarte
            libelle="Formule"
            valeur={`${formatEntierFr(score.total_chips)} ×${virgule(score.total_multi)} = ${formatEntierFr(score.final_score)}`}
          />
        </Carte>
        {score.combos.length > 0 && (
          <Carte categorie="Combos">
            {score.combos.map((c) => (
              <LigneCarte key={c.code} libelle={c.display_name} sousTexte={c.detail} valeur={`+${virgule(c.multi_add)}`} />
            ))}
          </Carte>
        )}
        {score.breakdown.slots.map((sl) => (
          <Carte key={sl.room_number} categorie={`Salle ${sl.room_number} · ${sl.title}`} action={<Etiquette ton="accent">+{sl.slot_total_chips} jetons</Etiquette>}>
            <LigneCarte
              libelle={sl.metric_value != null ? `${formatEntierFr(sl.metric_value)} ${mesure}` : 'Hors classement'}
              valeur={`+${sl.metric_chips}`}
            />
            {sl.top20_chips > 0 && (
              <LigneCarte libelle={sl.rank != null ? `${ieme(sl.rank)} du box-office` : 'Laissez-passer'} valeur={`+${sl.top20_chips}`} />
            )}
            {sl.echo_chips > 0 && <LigneCarte libelle="Bouche-à-oreille" valeur={`+${sl.echo_chips}`} />}
            {sl.case_tier > 0 && (
              <LigneCarte
                libelle={`Boîtier ${sl.case_display_name}`}
                valeur={sl.case_multi_times > 1 ? `×${virgule(sl.case_multi_times)}` : `+${virgule(sl.case_multi_add)}`}
              />
            )}
            {sl.stickers.map((st) => (
              <LigneCarte
                key={`${sl.room_number}-${st.code}`}
                dim={!st.triggered}
                libelle={st.copied_name ? `${st.name} (copie ${st.copied_name})` : st.name}
                sousTexte={st.reason}
                valeur={
                  !st.triggered
                    ? 'Raté'
                    : st.multi_times > 1
                      ? `×${virgule(st.multi_times)}`
                      : st.multi_add > 0
                        ? `+${virgule(st.multi_add)}`
                        : st.chips_add > 0
                          ? `+${st.chips_add} jetons`
                          : 'Compté'
                }
              />
            ))}
          </Carte>
        ))}
      </Feuille>
    </>
  );
}
