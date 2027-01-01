// Fiche cassette, côté jeu : ce que la cassette apporte à la programmation, et ce qu'on peut en faire
import React from 'react';
import type { UserCard } from '../../api/types';
import { formatCountryNameFr, formatFilmRuntime, formatFrenchInt, resolveFilmGenres } from '../../poc/cinemaMeta.js';
import { rarityPillProps } from '../FeuilleProgrammation';
import { Cassette } from '../floydbook/pieces';
import { finishName } from '../ui';
import { apportsStickers, dessinSticker, gainBoitier } from './apports';
import s from './Fiche.module.css';

export interface ActionFiche {
  nom: string;
  sous: string;
  icone: React.ReactNode;
  bobines?: boolean;
  bloquee?: boolean;
  onClick: () => void;
}

const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
const rang = (n: number) => `${n}${n === 1 ? 're' : 'e'} place`;

function reperes(c: UserCard, archive: boolean): Array<{ valeur: string; sous: string }> {
  const f = c.short;
  if (archive) {
    const total = f.career_total_entrees != null ? `${formatFrenchInt(f.career_total_entrees)} entrées` : f.career_total_screenings != null ? `${formatFrenchInt(f.career_total_screenings)} séances` : null;
    return [
      ...(f.career_best_rank ? [{ valeur: rang(f.career_best_rank), sous: 'son meilleur rang' }] : []),
      ...(total ? [{ valeur: total, sous: f.career_weeks ? `en ${f.career_weeks} semaine${f.career_weeks > 1 ? 's' : ''}` : 'en tout' }] : []),
    ];
  }
  if (!f.week_number || f.week_number <= 0) {
    return f.release_date ? [{ valeur: jour(f.new_release_date || f.release_date), sous: 'sortie en salle' }] : [];
  }
  const semaine = { valeur: `S${f.week_number}`, sous: 'en salle' };
  const chiffre = f.last_week_entrees != null ? `${formatFrenchInt(f.last_week_entrees)} entrées` : f.last_week_screenings != null ? `${formatFrenchInt(f.last_week_screenings)} séances` : null;
  if (!chiffre) return [semaine, { valeur: 'Pas encore de chiffres', sous: 'Ils arrivent au Tape Report' }];
  return [semaine, { valeur: chiffre, sous: f.last_week_rank ? `${rang(f.last_week_rank)} au Tape Report` : 'au dernier Tape Report' }];
}

export function Recto({ carte, copies, archive, onCopie, actions, lectureSeule = false }: {
  carte: UserCard;
  copies: UserCard[];
  archive: boolean;
  onCopie: (c: UserCard) => void;
  actions: ActionFiche[];
  lectureSeule?: boolean;
}) {
  const f = carte.short;
  const rarete = rarityPillProps(carte.current_rarity);
  const pays = Array.isArray(f.origin_country) ? f.origin_country[0] : f.origin_country;
  const meta = [...resolveFilmGenres({ genres: f.genres, theme: f.theme }).map((g) => g.name), pays && formatCountryNameFr(pays), formatFilmRuntime(f.runtime_minutes ?? null)];
  const stickers = apportsStickers(carte);
  const gain = gainBoitier(carte);
  const n = copies.findIndex((c) => c.id === carte.id);
  return (
    <>
      {copies.length > 1 && (
        <div className={s.copies}>
          <div className={s.rangee} role="group" aria-label={lectureSeule ? 'Exemplaires' : 'Tes exemplaires'}>
            {copies.map((c, i) => (
              <button key={c.id} type="button" className={s.copie} aria-pressed={c.id === carte.id} aria-label={`Exemplaire ${i + 1}, boîtier ${c.case_impact?.display_name || finishName(c.holo_variant)}`} onClick={() => onCopie(c)}>
                <Cassette carte={c} titre="" />
              </button>
            ))}
          </div>
          <span className={s.rang}>Exemplaire {n + 1} sur {copies.length}</span>
        </div>
      )}
      <div>
        <div className={s.titre}>
          <h1>{f.clean_title}</h1>
          <span className={rarete.className}>{rarete.label}</span>
        </div>
        <p className={s.meta}>{meta.filter(Boolean).join(' · ')}</p>
      </div>
      <div className={s.reperes}>
        {reperes(carte, archive).map((r) => (
          <div key={r.sous}>
            <strong>{r.valeur}</strong>
            <span>{r.sous}</span>
          </div>
        ))}
      </div>
      <ul className={s.apports}>
        <li>
          <span className={s.vignette}><Cassette carte={carte} titre="" /></span>
          <span className={s.texte}>
            <strong>Boîtier {carte.case_impact?.display_name || finishName(carte.holo_variant)}</strong>
            <span>{gain ? (lectureSeule ? 'Sur toute la programmation' : 'Sur toute ta programmation') : stickers.length ? 'Aucun multi' : 'Aucun multi, aucun sticker'}</span>
          </span>
          {gain && <b className={s.gain} data-sorte="multi">{gain}</b>}
        </li>
        {stickers.map((a) => (
          <li key={a.code}>
            <span className={s.vignette}><img src={dessinSticker(a.code, a.param)} alt="" /></span>
            <span className={s.texte}>
              <strong>{a.nom}</strong>
              <span>{a.effet}</span>
            </span>
            {a.gain && <b className={s.gain} data-sorte={a.sorte}>{a.gain}</b>}
          </li>
        ))}
      </ul>
      {actions.length > 0 && (
        <div className={s.actions}>
          {actions.map((a) => (
            <button key={a.nom} type="button" disabled={a.bloquee} onClick={a.onClick}>
              {a.icone}
              <strong>{a.nom}</strong>
              <span>{a.bobines && <img src="/ile-c/bobine.svg" alt="Bobines" />}{a.sous}</span>
            </button>
          ))}
        </div>
      )}
    </>
  );
}
