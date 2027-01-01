// Fiche cassette, côté film : le dos du boîtier écrit à plat, avec les stickers collés sur la ligne qu'ils changent
import React from 'react';
import type { UserCard } from '../../api/types';
import {
  formatCountryNameFr,
  formatDirectorsFull,
  formatFilmRuntime,
  formatFrenchInt,
  formatOriginalLanguage,
  formatVisaTextFr,
  resolveFilmGenres,
} from '../../poc/cinemaMeta.js';
import { LienFloydbook } from '../floydbook/Acces';
import { rarityName } from '../ui';
import { apportsStickers, dessinSticker } from './apports';
import s from './Fiche.module.css';

const PLACES: Record<string, string> = {
  cyanotype_auteur: 'Réalisation',
  marquee_cameo: 'Avec',
  visa_cnc: 'Pays',
  version_us: 'Pays',
  passeport: 'Pays',
  prime_time: 'Durée',
  director_cut: 'Durée',
  label_art_essai: 'Premier jour',
  frisson: 'Genre',
};

const date = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
};

export function Jaquette({ carte, archive }: { carte: UserCard; archive: boolean }) {
  const f = carte.short;
  const genres = resolveFilmGenres({ genres: f.genres, theme: f.theme });
  const pays = (Array.isArray(f.origin_country) ? f.origin_country : [f.origin_country]).filter((p): p is string => Boolean(p));
  const stickers = apportsStickers(carte);
  const visa = formatVisaTextFr(f.certification_fr);
  // TMDB glisse parfois des emojis dans l'accroche
  const accroche = f.tagline?.replace(/[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f]/gu, '').trim();
  const sortie = f.new_release_date || f.release_date;
  const lignes: Array<[string, React.ReactNode]> = [
    ['Réalisation', formatDirectorsFull({ directors: f.directors, director: f.director || f.channel_title })],
    ['Avec', f.cast?.length ? f.cast.slice(0, 3).map((a) => <span key={a}>{a}</span>) : null],
    ['Genre', stickers.some((a) => a.code === 'frisson') ? genres.map((g) => g.name).join(', ') : null],
    ['Pays', pays.map((p) => formatCountryNameFr(p)).join(', ')],
    ['Durée', formatFilmRuntime(f.runtime_minutes ?? null)],
    ['Sortie', sortie ? `${date(sortie)}${f.release_copies ? `, dans ${formatFrenchInt(f.release_copies)} salles` : ''}` : null],
    ['Premier jour', f.first_day_seances != null ? `${formatFrenchInt(f.first_day_seances)} séances` : null],
    ['Langue, visa', [formatOriginalLanguage(f.original_language), visa.startsWith('-') ? `${visa} ans` : visa].filter(Boolean).join(', ')],
  ];
  const origine = carte.traded_from_username?.replace(/^@/, '');
  const decors = (carte.decorative_stickers || []).filter((d) => d.label && d.code !== 'upgraded' && d.code !== 'derniere_seance');
  return (
    <>
      <div className={s.jaquette}>
        <div className={s.bandes}>
          {genres.map((g) => (
            <span key={g.code} style={{ background: `var(--genre-${g.code.toLowerCase()})`, color: `var(--genre-${g.code.toLowerCase()}-ink)` }}>{g.name}</span>
          ))}
        </div>
        <h1>{f.clean_title}</h1>
        {accroche && <p>« {accroche} »</p>}
        <dl>
          {lignes.map(([nom, valeur]) => {
            const poses = stickers.filter((a) => PLACES[a.code] === nom);
            if (!valeur && !poses.length) return null;
            return (
              <div key={nom}>
                <dt>{nom}</dt>
                <dd>
                  {valeur && <span>{valeur}</span>}
                  {poses.map((a) => <img key={a.code} src={dessinSticker(a.code, a.param)} alt={`Sticker ${a.nom} : ${a.effet}`} />)}
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
      <section className={s.histoire}>
        <h2>Ton exemplaire</h2>
        <ul>
          <li>
            {origine ? (
              <>Échangé avec <LienFloydbook pseudo={origine} /></>
            ) : carte.acquisition_source === 'craft' ? (
              `Fabriquée à l’atelier d’Émile le ${date(carte.pulled_at)}`
            ) : (
              `Tiré le ${date(carte.pulled_at)}`
            )}
          </li>
          {carte.stickers?.some((st) => st.id === 'god_pull') && <li>Tiré d’un God Pack</li>}
          {carte.is_early_pull && <li>Monté de {rarityName(carte.rarity_at_pull)} à {rarityName(carte.current_rarity)}</li>}
          {carte.pulled_before_release && <li>Tiré avant la sortie du film</li>}
          {carte.serial_number ? <li>N° {String(carte.serial_number).padStart(3, '0')}{carte.edition_max_supply ? ` sur ${carte.edition_max_supply}` : ''}</li> : null}
          {decors.map((d) => <li key={String(d.code)}>{d.label}</li>)}
          {archive && f.last_showing_date && <li>Dernière séance le {date(f.last_showing_date)}</li>}
        </ul>
      </section>
    </>
  );
}
